// UI 自检：加载页面 → 点「生成预览」→ 等缩略图 → 截图
// 用法: node scripts/ui-check.js [url] [out.png]
const puppeteer = require("puppeteer-core");
const fs = require("fs");

const URL = process.argv[2] || "http://127.0.0.1:7788/";
const OUT = process.argv[3] || ".shots/ui-generated.png";

const CHROME = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

(async () => {
  if (!CHROME) throw new Error("找不到 Chrome/Edge");
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });

  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(URL, { waitUntil: "networkidle2" });
  await page.click("#btnGen");
  await page.waitForFunction(() => document.querySelectorAll(".thumb img").length > 0, { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 1500));

  await page.screenshot({ path: OUT });
  const info = await page.evaluate(() => ({
    status: document.querySelector("#status").textContent,
    thumbs: document.querySelectorAll(".thumb").length,
    pptx: document.querySelector("#dlPptx").getAttribute("href"),
    loaded: [...document.querySelectorAll(".thumb img")].filter((i) => i.complete && i.naturalWidth > 0).length,
  }));
  console.log(JSON.stringify({ info, errors }, null, 2));
  await browser.close();
})().catch((e) => {
  console.error("UI check failed:", e.message);
  process.exit(1);
});
