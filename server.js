const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const { build } = require("./lib/deck");
const { extract } = require("./lib/template");
const { SKINS } = require("./lib/skins");
const { render } = require("./lib/preview");
const { THEMES } = require("./lib/themes");
const PRESETS = require("./lib/presets");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA = path.join(ROOT, "data");
const PORT = Number(process.env.PPT_STUDIO_PORT || 7788);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".pdf": "application/pdf",
};

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
  res.end(body);
}

function sendFile(res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Content-Length": st.size,
      "Cache-Control": "no-cache",
    });
    fs.createReadStream(file).pipe(res);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > 40 * 1024 * 1024) {
        reject(new Error("请求体过大"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (e) {
        reject(new Error("JSON 解析失败"));
      }
    });
    req.on("error", reject);
  });
}

// 只允许访问 data/<id>/... 下的安全相对路径
function safeJoin(base, rel) {
  const p = path.normalize(path.join(base, decodeURIComponent(rel)));
  return p.startsWith(path.normalize(base)) ? p : null;
}

async function handleTemplate(req, res) {
  try {
    const body = await readBody(req);
    const raw = String(body.data || "").replace(/^data:[^;]+;base64,/, "");
    if (!raw) return json(res, 400, { error: "没有收到文件内容" });
    const buf = Buffer.from(raw, "base64");
    if (buf.length < 100) return json(res, 400, { error: "文件过小，可能不是 pptx" });
    const result = await extract(buf, body.name || "模板");
    json(res, 200, result);
  } catch (e) {
    console.error("[template]", e.message);
    json(res, 500, { error: e.message || "解析模板失败" });
  }
}

async function handleGenerate(req, res) {
  let cfg;
  try {
    cfg = await readBody(req);
  } catch (e) {
    return json(res, 400, { error: e.message });
  }

  const id =
    new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14) + "-" + crypto.randomBytes(3).toString("hex");
  const dir = path.join(DATA, id);
  const pptxPath = path.join(dir, "deck.pptx");
  const pdfPath = path.join(dir, "deck.pdf");
  const pngDir = path.join(dir, "png");

  try {
    fs.mkdirSync(dir, { recursive: true });
    const { pres, count } = build(cfg);
    await pres.writeFile({ fileName: pptxPath });
    const slides = await render({ cfg, pptxPath, outDir: pngDir, pdfPath });
    json(res, 200, {
      id,
      count,
      slides: slides.map((f) => `/files/${id}/png/${f}`),
      pptx: `/files/${id}/deck.pptx`,
      pdf: `/files/${id}/deck.pdf`,
    });
  } catch (e) {
    console.error("[generate]", e.message);
    json(res, 500, { error: e.message || "生成失败" });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const p = url.pathname;

  if (req.method === "GET" && p === "/api/themes") {
    return json(res, 200, {
      order: Object.keys(THEMES),
      themes: Object.fromEntries(Object.entries(THEMES).map(([k, v]) => [k, { label: v.label, colors: [v.ink, v.accent, v.accent2, v.paper] }])),
    });
  }
  if (req.method === "GET" && p === "/api/presets") return json(res, 200, PRESETS);
  if (req.method === "GET" && p === "/api/skins") return json(res, 200, SKINS);
  if (req.method === "POST" && p === "/api/generate") return handleGenerate(req, res);
  if (req.method === "POST" && p === "/api/template") return handleTemplate(req, res);

  if (req.method === "GET" && p.startsWith("/files/")) {
    const rel = p.slice("/files/".length);
    const file = safeJoin(DATA, rel);
    return file ? sendFile(res, file) : json(res, 400, { error: "bad path" });
  }

  if (req.method === "GET") {
    const rel = p === "/" ? "index.html" : p.slice(1);
    const file = safeJoin(PUBLIC, rel);
    return file ? sendFile(res, file) : json(res, 400, { error: "bad path" });
  }

  json(res, 405, { error: "method not allowed" });
});

fs.mkdirSync(DATA, { recursive: true });
const PIDFILE = path.join(ROOT, ".pid");
process.on("exit", () => { try { fs.unlinkSync(PIDFILE); } catch {} });
process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));

server.listen(PORT, "127.0.0.1", () => {
  fs.writeFileSync(PIDFILE, String(process.pid));
  console.log(`PPT Studio → http://127.0.0.1:${PORT}`);
  console.log(`输出目录：${DATA}`);
});
