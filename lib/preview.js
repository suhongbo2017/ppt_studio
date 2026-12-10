// 用本机 PowerPoint COM 把 pptx 渲染成每页 PNG（视觉 QA / 网页预览）
// 串行执行：PowerPoint COM 同时开多个实例会互相抢焦点
const { execFile } = require("child_process");
const path = require("path");
const fs = require("fs");

const PS1 = path.join(__dirname, "..", "scripts", "export.ps1");

let queue = Promise.resolve();
function serialize(task) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

function render(pptxPath, outDir, pdfPath) {
  return serialize(
    () =>
      new Promise((resolve, reject) => {
        if (!fs.existsSync(pptxPath)) return reject(new Error("找不到 pptx：" + pptxPath));
        fs.mkdirSync(outDir, { recursive: true });
        const args = [
          "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
          "-File", PS1,
          "-In", pptxPath,
          "-Out", outDir,
          "-Pdf", pdfPath || "",
          "-W", "1600", "-H", "900",
        ];
        execFile("powershell", args, { windowsHide: true, timeout: 180000 }, (err, stdout, stderr) => {
          if (err) return reject(new Error((stderr || "").trim() || (stdout || "").trim() || err.message));
          const slides = fs
            .readdirSync(outDir)
            .filter((f) => /^slide-\d+\.png$/i.test(f))
            .sort();
          resolve(slides);
        });
      })
  );
}

module.exports = { render };
