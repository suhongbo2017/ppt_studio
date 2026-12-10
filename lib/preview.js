// 预览渲染：优先用本机 PowerPoint（COM，真正的 pptx 渲染）；没有 Office 时用本机
// Chrome/Edge 无头渲染同一份版式（lib/html-deck.js）的 HTML，再截图 + print-to-PDF。
// 串行执行：COM 与浏览器都不适合并发抢资源。
const { execFile } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { pathToFileURL } = require("url");

const { buildHtml, W, H } = require("./html-deck");
const { findBrowser } = require("./browser");

const PS1 = path.join(__dirname, "..", "scripts", "export.ps1");
const SLIDE = /^slide-\d+\.png$/i;

let queue = Promise.resolve();
function serialize(task) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

let probe = null;
// Office 探测：只查 ProgID 是否注册，不实例化 COM
function hasPowerPoint() {
  if (!probe) {
    probe = new Promise((resolve) => {
      if (process.platform !== "win32") return resolve(false);
      const code = "$t=[type]::GetTypeFromProgID('PowerPoint.Application'); if($t){'1'}else{'0'}";
      execFile(
        "powershell",
        ["-NoProfile", "-NonInteractive", "-Command", code],
        { windowsHide: true, timeout: 20000 },
        (err, stdout) => resolve(!err && String(stdout).trim() === "1")
      );
    });
  }
  return probe;
}

function listSlides(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => SLIDE.test(f))
    .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));
}

function renderOffice(pptxPath, outDir, pdfPath) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(pptxPath)) return reject(new Error("找不到 pptx：" + pptxPath));
    const args = [
      "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
      "-File", PS1,
      "-In", pptxPath,
      "-Out", outDir,
      "-Pdf", pdfPath || "",
      "-W", String(W), "-H", String(H),
    ];
    execFile("powershell", args, { windowsHide: true, timeout: 180000 }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || "").trim() || (stdout || "").trim() || err.message));
      resolve(listSlides(outDir));
    });
  });
}

async function renderBrowser(cfg, outDir, pdfPath) {
  const { html, count } = buildHtml(cfg);
  const tmp = path.join(os.tmpdir(), `ppt-studio-${process.pid}-${Date.now()}.html`);
  fs.writeFileSync(tmp, html, "utf8");

  const puppeteer = require("puppeteer-core");
  let browser = null;
  try {
    browser = await puppeteer.launch({
      executablePath: findBrowser(),
      headless: true,
      args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars"],
      defaultViewport: { width: W, height: H, deviceScaleFactor: 1 },
    });
    const page = await browser.newPage();
    await page.goto(pathToFileURL(tmp).href, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);

    const files = [];
    for (let i = 0; i < count; i++) {
      const name = `slide-${String(i + 1).padStart(2, "0")}.png`;
      await page.screenshot({
        path: path.join(outDir, name),
        clip: { x: 0, y: i * H, width: W, height: H },
        captureBeyondViewport: true,
      });
      files.push(name);
    }
    if (pdfPath) {
      await page.pdf({ path: pdfPath, printBackground: true, preferCSSPageSize: true });
    }
    return files;
  } finally {
    if (browser) await browser.close();
    try {
      fs.unlinkSync(tmp);
    } catch {}
  }
}

/**
 * 生成预览图 + PDF。
 * @param {{cfg: object, pptxPath: string, outDir: string, pdfPath?: string}} opts
 * @returns {Promise<string[]>} slide-NN.png 文件名
 */
function render({ cfg, pptxPath, outDir, pdfPath }) {
  return serialize(async () => {
    if (!cfg) throw new Error("缺少配置：预览需要 deck 配置（cfg）");
    fs.mkdirSync(outDir, { recursive: true });
    for (const f of listSlides(outDir)) fs.unlinkSync(path.join(outDir, f));

    if (await hasPowerPoint()) {
      try {
        return await renderOffice(pptxPath, outDir, pdfPath);
      } catch (e) {
        console.warn("[preview] PowerPoint 导出失败，改用浏览器渲染：" + e.message);
        for (const f of listSlides(outDir)) fs.unlinkSync(path.join(outDir, f));
      }
    }
    return renderBrowser(cfg, outDir, pdfPath);
  });
}

module.exports = { render, hasPowerPoint };
