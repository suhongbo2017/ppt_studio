// 无 Office 的预览：把同一套版式引擎（lib/slides.js 的英寸坐标）画成 HTML，
// 交给本机 Chrome/Edge 无头截图 + print-to-PDF。
// 几何与 pptx 同构；字体度量、图表为近似绘制（pptx 仍是权威产物）。
const { plan, compose } = require("./deck");

const W = 1600; // 13.333in × 120dpi
const H = 900; // 7.5in × 120dpi
const PX = 120; // 每英寸像素
const PT = PX / 72; // 每磅像素

const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const px = (v) => Math.round(Number(v || 0) * PX * 100) / 100;
const num = (v) => String(Math.round(Number(v) * 10) / 10);
const hex = (c) => "#" + String(c || "000000").replace(/^#/, "");

const FAMILY = {
  "Microsoft YaHei": "'Microsoft YaHei', '微软雅黑', 'PingFang SC', sans-serif",
  微软雅黑: "'Microsoft YaHei', '微软雅黑', sans-serif",
  Georgia: "Georgia, 'Times New Roman', serif",
  Arial: "Arial, sans-serif",
};
const fam = (f) => (f ? FAMILY[f] || `'${f}', sans-serif` : FAMILY["Microsoft YaHei"]);

function rgba(c, a) {
  let h = String(c || "000000").replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  const n = parseInt(h, 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/* ------------------------------------------------------------------ 形状 */
function shadowCss(sh) {
  if (!sh) return "";
  const rad = ((sh.angle == null ? 135 : sh.angle) * Math.PI) / 180;
  const off = (sh.offset || 0) * PT;
  return `box-shadow:${num(Math.cos(rad) * off)}px ${num(Math.sin(rad) * off)}px ${num((sh.blur || 0) * PT)}px ${rgba(
    sh.color,
    sh.opacity == null ? 0.35 : sh.opacity
  )};`;
}

function shape(item) {
  const o = item.opts || {};
  const radius = item.type === "oval" ? "50%" : o.rectRadius ? px(o.rectRadius) + "px" : "0";
  const css = [
    `left:${px(o.x)}px`,
    `top:${px(o.y)}px`,
    `width:${px(o.w)}px`,
    `height:${px(o.h)}px`,
    o.fill && o.fill.color ? `background:${hex(o.fill.color)}` : "",
    `border-radius:${radius}`,
    o.line && o.line.color ? `border:${num((o.line.width || 1) * PT)}px solid ${hex(o.line.color)}` : "",
    shadowCss(o.shadow),
  ];
  return `<div class="abs" style="${css.filter(Boolean).join(";")}"></div>`;
}

/* ------------------------------------------------------------------ 文本 */
function runStyle(o) {
  return [
    `font-family:${fam(o.fontFace)}`,
    `font-size:${num((o.fontSize || 18) * PT)}px`,
    `line-height:${num(1.2 * (o.lineSpacingMultiple || 1))}`,
    `color:${hex(o.color || "000000")}`,
    o.bold ? "font-weight:700" : "",
    o.italic ? "font-style:italic" : "",
    o.underline ? "text-decoration:underline" : "",
    o.charSpacing ? `letter-spacing:${num(o.charSpacing * PT)}px` : "",
  ]
    .filter(Boolean)
    .join(";");
}

function runs(text, o) {
  if (!Array.isArray(text)) return `<span style="${runStyle(o)}">${esc(text)}</span>`;
  return text
    .map((r) => `<span style="${runStyle({ ...o, ...(r.options || {}) })}">${esc(r.text)}</span>`)
    .join("");
}

function text(item) {
  const o = item.opts || {};
  const m = o.margin == null ? [0.05, 0.1, 0.05, 0.1] : Array.isArray(o.margin) ? o.margin : [o.margin, o.margin, o.margin, o.margin];
  const [pt, pr, pb, pl] = m.map((v) => px(v || 0));
  const valign = o.valign === "middle" ? "center" : o.valign === "bottom" ? "flex-end" : "flex-start";
  const css = [
    `left:${px(o.x)}px`,
    `top:${px(o.y)}px`,
    `width:${px(o.w)}px`,
    `height:${px(o.h)}px`,
    `padding:${pt}px ${pr}px ${pb}px ${pl}px`,
    "display:flex",
    `align-items:${valign}`,
  ];
  return (
    `<div class="abs" style="${css.join(";")}">` +
    `<div style="width:100%;text-align:${o.align || "left"};white-space:pre-wrap;overflow-wrap:break-word;">${runs(
      item.text,
      o
    )}</div></div>`
  );
}

/* ------------------------------------------------------------------ 图表 */
const HANDLED = { bar: 1, line: 1, pie: 1 };

// 粗估文字宽度：西文 0.55em，CJK 1em
function textWidth(str, pxSize) {
  let w = 0;
  for (const ch of String(str)) w += /[\u2e80-\u9fff\uff00-\uffef]/.test(ch) ? pxSize : pxSize * 0.55;
  return w;
}

function chart(item) {
  const o = item.opts || {};
  const w = px(o.w);
  const h = px(o.h);
  const series = (item.data || []).filter((s) => s && s.values);
  if (!series.length) return "";
  const labels = series[0].labels || [];
  const colors = o.chartColors && o.chartColors.length ? o.chartColors : ["4472C4"];
  const body = item.type === "pie" ? pie(o, w, h, colors, series, labels) : cartesian(item.type, o, w, h, colors, series, labels);
  return (
    `<div class="abs" style="left:${px(o.x)}px;top:${px(o.y)}px;width:${w}px;height:${h}px">` +
    `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg></div>`
  );
}

function cartesian(kind, o, w, h, colors, series, labels) {
  const legend = o.showLegend && series.length > 1;
  const legendH = legend ? 24 : 0;
  const left = 54;
  const right = 16;
  const top = 12 + legendH;
  const bottom = 34;
  const x0 = left;
  const x1 = w - right;
  const y0 = top;
  const y1 = h - bottom;
  const max = Math.max(1, ...series.flatMap((s) => s.values.map((v) => Number(v) || 0)));
  const catSize = (o.catAxisLabelFontSize || 12) * PT;
  const valSize = (o.valAxisLabelFontSize || 11) * PT;
  const catColor = hex(o.catAxisLabelColor || "999999");
  const valColor = hex(o.valAxisLabelColor || "999999");
  const gridColor = hex((o.valGridLine && o.valGridLine.color) || "DDDDDD");
  const gridW = num(((o.valGridLine && o.valGridLine.size) || 0.5) * PT);
  const yOf = (v) => y1 - ((y1 - y0) * (Number(v) || 0)) / max;

  let out = "";
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const v = (max * i) / ticks;
    const y = yOf(v);
    out += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${gridColor}" stroke-width="${gridW}"/>`;
    out += `<text x="${x0 - 10}" y="${num(y + valSize / 3)}" text-anchor="end" font-size="${num(valSize)}" fill="${valColor}" font-family="sans-serif">${num(v)}</text>`;
  }

  const n = labels.length || 1;
  const slot = (x1 - x0) / n;
  labels.forEach((l, i) => {
    out += `<text x="${num(x0 + slot * (i + 0.5))}" y="${num(y1 + catSize + 8)}" text-anchor="middle" font-size="${num(catSize)}" fill="${catColor}" font-family="sans-serif">${esc(l)}</text>`;
  });

  if (kind === "line") {
    const stroke = num((o.lineSize || 2) * PT);
    const r = num(((o.lineDataSymbolSize || 6) * PT) / 2);
    series.forEach((s, si) => {
      const color = hex(colors[si % colors.length]);
      const pts = s.values.map((v, i) => [x0 + slot * (i + 0.5), yOf(v)]);
      if (pts.length > 1) {
        const d = o.lineSmooth ? smoothPath(pts) : "M" + pts.map((p) => p.map(num).join(" ")).join(" L ");
        out += `<path d="${d}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>`;
      }
      pts.forEach((p) => {
        out += `<circle cx="${num(p[0])}" cy="${num(p[1])}" r="${r}" fill="${color}"/>`;
        if (o.showValue) {
          out += `<text x="${num(p[0])}" y="${num(p[1] - r - 6)}" text-anchor="middle" font-size="${num((o.dataLabelFontSize || 11) * PT)}" fill="${hex(o.dataLabelColor || "333333")}" font-family="sans-serif">${esc(s.values[pts.indexOf(p)])}</text>`;
        }
      });
    });
  } else {
    const bw = Math.min(72, (slot * 0.62) / series.length);
    series.forEach((s, si) => {
      const color = hex(colors[si % colors.length]);
      s.values.forEach((v, i) => {
        const val = Number(v) || 0;
        const y = yOf(val);
        const x = x0 + slot * i + slot * 0.19 + bw * si;
        out += `<rect x="${num(x)}" y="${num(Math.min(y, y1))}" width="${num(bw)}" height="${num(Math.max(0, y1 - y))}" fill="${color}"/>`;
        if (o.showValue) {
          out += `<text x="${num(x + bw / 2)}" y="${num(y - 7)}" text-anchor="middle" font-size="${num((o.dataLabelFontSize || 11) * PT)}" fill="${hex(o.dataLabelColor || "333333")}" font-family="sans-serif">${esc(v)}</text>`;
        }
      });
    });
  }

  if (legend) {
    const legendSize = (o.legendFontSize || 12) * PT;
    let x = x0;
    series.forEach((s, si) => {
      out += `<rect x="${num(x)}" y="4" width="10" height="10" fill="${hex(colors[si % colors.length])}"/>`;
      out += `<text x="${num(x + 16)}" y="${num(4 + 10)}" font-size="${num(legendSize)}" fill="${hex(o.legendColor || "999999")}" font-family="sans-serif">${esc(s.name)}</text>`;
      x += 26 + textWidth(s.name, legendSize);
    });
  }
  return out;
}

function smoothPath(pts) {
  let d = `M${pts[0].map(num).join(" ")}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` Q${num(cx)} ${num(y0)} ${num(cx)} ${num((y0 + y1) / 2)} Q${num(cx)} ${num(y1)} ${num(x1)} ${num(y1)}`;
  }
  return d;
}

function arc(cx, cy, r, a0, a1) {
  const big = a1 - a0 > Math.PI ? 1 : 0;
  const x0 = cx + r * Math.cos(a0);
  const y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1);
  const y1 = cy + r * Math.sin(a1);
  return `M${num(cx)} ${num(cy)} L${num(x0)} ${num(y0)} A${num(r)} ${num(r)} 0 ${big} 1 ${num(x1)} ${num(y1)} Z`;
}

function pie(o, w, h, colors, series, labels) {
  const values = series[0].values.map((v) => Number(v) || 0);
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const legend = o.showLegend !== false;
  const cx = legend ? w * 0.3 : w / 2;
  const cy = h / 2;
  const r = Math.min(w * 0.26, h * 0.42);
  const labelColor = hex(o.dataLabelColor || "FFFFFF");
  const labelSize = (o.dataLabelFontSize || 12) * PT;

  let a0 = -Math.PI / 2;
  let out = "";
  values.forEach((v, i) => {
    const a1 = a0 + (2 * Math.PI * v) / total;
    out += `<path d="${arc(cx, cy, r, a0, a1)}" fill="${hex(colors[i % colors.length])}"/>`;
    if (o.showPercent && v / total > 0.04) {
      const am = (a0 + a1) / 2;
      out += `<text x="${num(cx + Math.cos(am) * r * 0.65)}" y="${num(cy + Math.sin(am) * r * 0.65 + labelSize / 3)}" text-anchor="middle" font-size="${num(labelSize)}" fill="${labelColor}" font-family="sans-serif">${Math.round((v / total) * 100)}%</text>`;
    }
    a0 = a1;
  });

  if (legend) {
    const lx = w * 0.58;
    const step = Math.min(34, (h - 20) / Math.max(1, labels.length));
    const top = (h - step * labels.length) / 2;
    labels.forEach((l, i) => {
      const y = top + i * step;
      out += `<rect x="${num(lx)}" y="${num(y)}" width="10" height="10" fill="${hex(colors[i % colors.length])}"/>`;
      out += `<text x="${num(lx + 16)}" y="${num(y + 10)}" font-size="${num((o.legendFontSize || 12) * PT)}" fill="${hex(o.legendColor || "CCCCCC")}" font-family="sans-serif">${esc(l)}</text>`;
    });
  }
  return out;
}

/* ------------------------------------------------------------- presentation 代理 */
function createPresentation() {
  const pres = {
    shapes: { RECTANGLE: "rect", ROUNDED_RECTANGLE: "roundRect", OVAL: "oval" },
    charts: { BAR: "bar", LINE: "line", PIE: "pie" },
    slides: [],
    addSlide() {
      const s = {
        _items: [],
        _bg: null,
        set background(v) {
          this._bg = typeof v === "string" ? v : v && v.color;
        },
        get background() {
          return this._bg;
        },
        addShape(type, opts) {
          this._items.push({ kind: "shape", type, opts });
        },
        addText(text, opts) {
          this._items.push({ kind: "text", text, opts });
        },
        addChart(type, data, opts) {
          if (!HANDLED[type]) throw new Error("HTML 预览不支持的图表类型：" + type);
          this._items.push({ kind: "chart", type, data, opts });
        },
      };
      pres.slides.push(s);
      return s;
    },
  };
  return pres;
}

function renderItem(item) {
  if (item.kind === "shape") return shape(item);
  if (item.kind === "text") return text(item);
  return chart(item);
}

function documentHtml(pres) {
  const slides = pres.slides
    .map(
      (s) =>
        `<section class="slide" style="background:${hex(s._bg || "FFFFFF")}">${s._items.map(renderItem).join("")}</section>`
    )
    .join("");
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>deck preview</title><style>
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #0b0e14; }
.slide { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; }
.abs { position: absolute; }
@media print {
  @page { size: 13.333in 7.5in; margin: 0; }
  html, body { background: #ffffff; }
  .slide { zoom: 0.8; break-after: page; break-inside: avoid; }
  .slide:last-child { break-after: auto; }
}
</style></head>
<body>${slides}</body></html>
`;
}

function buildHtml(cfg) {
  const p = plan(cfg);
  const pres = createPresentation();
  const count = compose(pres, p, cfg.fonts);
  return { html: documentHtml(pres), count };
}

module.exports = { buildHtml, W, H };
