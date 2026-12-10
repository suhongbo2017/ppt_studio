// 找本机 Chromium 内核浏览器：预览渲染不依赖 Office
const fs = require("fs");
const path = require("path");

function candidates() {
  const roots = [
    process.env.PROGRAMFILES || "C:\\Program Files",
    process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)",
    process.env.LOCALAPPDATA,
  ].filter(Boolean);
  const apps = [
    ["Google", "Chrome", "Application", "chrome.exe"],
    ["Microsoft", "Edge", "Application", "msedge.exe"],
  ];
  return [...new Set(roots)].flatMap((root) => apps.map((parts) => path.join(root, ...parts)));
}

function findBrowser() {
  const all = candidates();
  const hit = all.find((p) => {
    try {
      return fs.statSync(p).isFile();
    } catch {
      return false;
    }
  });
  if (!hit) {
    throw new Error("没有找到 Chrome / Edge，无法渲染预览图。已查找：\n- " + all.join("\n- ") + "\n装一个 Chrome 或 Edge 即可（不需要 Office）。");
  }
  return hit;
}

module.exports = { findBrowser, candidates };
