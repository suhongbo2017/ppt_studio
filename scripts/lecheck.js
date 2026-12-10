// 临时 QA：乐橙 deck 逐页截图 + 溢出 + 导航（用完即删）
const puppeteer = require("puppeteer-core");
const fs = require("fs");
const path = require("path");

const CHROME = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

const OUT = path.join(__dirname, "..", ".shots");
const FILE = path.join(__dirname, "..", "lechange-device-sharing.html");

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 940, deviceScaleFactor: 1 });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto("file:///" + FILE.replace(/\\/g, "/"), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 300));

  const total = await page.evaluate(() => document.querySelectorAll(".slide").length);
  const report = [];
  for (let i = 0; i < total; i++) {
    await page.evaluate((i) => {
      document.querySelectorAll(".slide").forEach((s, k) => s.classList.toggle("is-active", k === i));
    }, i);
    await new Promise((r) => setTimeout(r, 400));
    const info = await page.evaluate(() => {
      const s = document.querySelector(".slide.is-active");
      const r = s.getBoundingClientRect();
      const cs = getComputedStyle(s);
      const bottom = r.bottom - parseFloat(cs.paddingBottom);
      const right = r.right - parseFloat(cs.paddingRight);
      const bad = [];
      s.querySelectorAll("*").forEach((el) => {
        if (el.matches(".ghost,.rings") || el.closest(".cover-visual") === el) return;
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height) return;
        if (b.bottom > bottom + 1.5) bad.push((el.className || el.tagName) + " +" + Math.round(b.bottom - bottom) + "px");
        if (b.right > right + 1.5) bad.push((el.className || el.tagName) + " right+" + Math.round(b.right - right) + "px");
      });
      const screen = s.querySelector(".screen");
      let screenOver = null;
      if (screen) {
        const sr = screen.getBoundingClientRect();
        const kids = [...screen.querySelectorAll(".mini, .tabbar")];
        const kb = Math.max(...kids.map((k) => k.getBoundingClientRect().bottom));
        screenOver = Math.round(kb - sr.bottom);
      }
      const mini = s.querySelector(".mini");
      let miniOver = null;
      if (mini && screen) {
        miniOver = Math.round(mini.getBoundingClientRect().bottom - screen.getBoundingClientRect().bottom);
      }
      return {
        slide: Math.round(r.width) + "x" + Math.round(r.height),
        phone: s.querySelector(".phone") ? Math.round(s.querySelector(".phone").getBoundingClientRect().height) : null,
        screenOver, miniOver,
        overflow: [...new Set(bad)].slice(0, 12),
      };
    });
    report.push(info);
    await page.screenshot({ path: path.join(OUT, "lc-" + (i + 1) + ".png") });
  }

  await page.evaluate(() => document.querySelectorAll(".slide").forEach((s, k) => s.classList.toggle("is-active", k === 0)));
  await new Promise((r) => setTimeout(r, 300));
  await page.click("#next");
  const afterClick = await page.evaluate(() => ({
    counter: document.getElementById("counter").textContent,
    active: [...document.querySelectorAll(".slide")].findIndex((s) => s.classList.contains("is-active")),
  }));
  await page.keyboard.press("ArrowLeft");
  const afterKey = await page.evaluate(() => ({
    counter: document.getElementById("counter").textContent,
    active: [...document.querySelectorAll(".slide")].findIndex((s) => s.classList.contains("is-active")),
  }));

  console.log(JSON.stringify({ errors, afterClick, afterKey, report }, null, 2));
  await browser.close();
})().catch((e) => { console.error("check failed:", e.message); process.exit(1); });
