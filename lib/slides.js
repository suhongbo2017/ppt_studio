// 版式引擎：每种页面 = 一个函数 (pres, data, T, idx, skin)
// 几何以英寸为单位，画布 13.333 x 7.5 (16:9)
const { SKINS } = require("./skins");

const W = 13.333;
const H = 7.5;
const M = 0.9;
const CW = W - M * 2;
const DEFAULT_FONTS = { head: "Microsoft YaHei", body: "Microsoft YaHei", num: "Georgia" };

// 可被模板覆盖的字体表
const F = { ...DEFAULT_FONTS };
function setFonts(f = {}) {
  F.head = f.head || DEFAULT_FONTS.head;
  F.body = f.body || DEFAULT_FONTS.body;
  F.num = f.num || DEFAULT_FONTS.num;
}
function resetFonts() {
  Object.assign(F, DEFAULT_FONTS);
}

const shadow = (T) => ({ type: "outer", color: T.ink, blur: 8, offset: 2, angle: 135, opacity: 0.1 });

/* ---------------------------------------------------------------- helpers */
function cardBox(s, ctx, o) {
  const { T, skin } = ctx;
  const base = { ...o, fill: { color: skin.invert ? T.ink : T.card } };
  if (skin.round > 0) base.rectRadius = skin.round;
  if (skin.shadow) base.shadow = shadow(T);
  if (skin.border) base.line = { color: skin.lineLight || T.lineLight, width: 1 };
  return s.addShape(skin.round > 0 ? ctx.pres.shapes.ROUNDED_RECTANGLE : ctx.pres.shapes.RECTANGLE, base);
}

// 卡内文字颜色（深色卡翻转）
function ink(ctx) {
  const { T, skin } = ctx;
  return skin.invert
    ? { strong: T.onDark, mid: T.subDark, weak: T.muteDark }
    : { strong: T.onLight, mid: T.subLight, weak: T.muteLight };
}

function footer(s, ctx, idx, dark) {
  s.addText(String(idx).padStart(2, "0"), {
    x: W - M - 0.8, y: 6.95, w: 0.8, h: 0.3, margin: 0,
    fontSize: 10, fontFace: F.num, color: dark ? ctx.T.accent : ctx.T.muteLight, align: "right",
  });
}

function titleBlock(s, ctx, d) {
  const { T, skin } = ctx;
  s.addText(d.title || "", {
    x: M, y: 0.62, w: 10.4, h: 0.7, margin: 0,
    fontSize: skin.titleSize, fontFace: F.head, bold: true, color: T.onLight, valign: "top",
  });
  if (d.subtitle) {
    s.addText(d.subtitle, {
      x: M, y: skin.titleSize > 40 ? 1.52 : 1.3, w: 10.6, h: 0.42, margin: 0,
      fontSize: 15, fontFace: F.body, color: T.muteLight, valign: "top",
    });
  }
}

/* ---------------------------------------------------------------- cover */
function cover(pres, d, ctx) {
  const { T } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.ink };
  s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 0.42, h: H, fill: { color: T.accent } });

  if (d.eyebrow) {
    s.addText(d.eyebrow, {
      x: 1.5, y: 1.5, w: 9, h: 0.34, margin: 0,
      fontSize: 13, fontFace: F.body, color: T.accent2, charSpacing: 3,
    });
  }

  const len = (d.title || "").length;
  const fs = len <= 8 ? 54 : len <= 13 ? 46 : 38;
  const charW = fs * 0.0139;
  const perLine = Math.max(6, Math.floor(9.0 / charW) - 1);
  const titleLines = Math.max(1, Math.ceil(len / perLine));
  const lineH = charW * 1.15;
  s.addText(d.title || "", {
    x: 1.5, y: 1.95, w: 9.0, h: lineH * titleLines + 0.25, margin: 0,
    fontSize: fs, fontFace: F.head, bold: true, color: T.onDark, valign: "top",
  });

  const subY = 1.95 + lineH * titleLines + 0.3;
  if (d.subtitle) {
    s.addText(d.subtitle, {
      x: 1.5, y: subY, w: 8.4, h: 0.5, margin: 0,
      fontSize: 20, fontFace: F.body, color: T.subDark, valign: "top",
    });
  }

  const chips = (d.chips || []).slice(0, 3);
  if (chips.length) {
    const chipW = Math.min(1.9, (8.6 - 0.25 * (chips.length - 1)) / chips.length);
    chips.forEach((t, i) => {
      const x = 1.5 + i * (chipW + 0.25);
      s.addShape(pres.shapes.RECTANGLE, { x, y: subY + 1.05, w: chipW, h: 0.46, fill: { color: T.ink2 } });
      s.addText(t, {
        x, y: subY + 1.05, w: chipW, h: 0.46, margin: 0,
        fontSize: 12, fontFace: F.body, color: T.subDark, align: "center", valign: "middle",
      });
    });
  }

  if (d.presenter) {
    s.addText([
      { text: "汇报人  ", options: { color: T.muteDark } },
      { text: d.presenter, options: { color: T.subDark, bold: true } },
    ], { x: 1.5, y: 6.35, w: 6, h: 0.35, margin: 0, fontSize: 13, fontFace: F.body });
  }

  [0.55, 1.15, 1.95, 2.6, 1.95, 1.15, 0.55].forEach((h, i) => {
    s.addShape(pres.shapes.RECTANGLE, {
      x: 10.85 + i * 0.25, y: 3.62 - h / 2, w: 0.12, h,
      fill: { color: i === 3 ? T.accent : T.ink2 },
    });
  });
}

/* ---------------------------------------------------------------- stats */
function stats(pres, d, ctx, idx) {
  const { T, skin } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.paper };
  titleBlock(s, ctx, d);

  const C = ink(ctx);
  const items = (d.items || []).slice(0, 4);
  const n = Math.max(1, items.length);
  const gap = 0.52;
  const cw = (CW - gap * (n - 1)) / n;
  const fs = n <= 2 ? 56 : n === 3 ? 52 : 42;
  const accents = [T.accent, T.accent2, T.accent3, T.accent2];
  const top = skin.titleSize > 40 ? 2.35 : 2.25;
  const ch = 6.1 - top;

  items.forEach((it, i) => {
    const x = M + i * (cw + gap);
    cardBox(s, ctx, { x, y: top, w: cw, h: ch });
    if (skin.topBar) {
      s.addShape(pres.shapes.RECTANGLE, { x, y: top, w: cw, h: 0.09, fill: { color: accents[i % 4] } });
    }
    s.addText(it.value || "", {
      x: x + 0.35, y: top + 0.42, w: cw - 0.7, h: 1.0, margin: 0,
      fontSize: fs, fontFace: F.num, bold: true, color: C.strong, valign: "top",
    });
    s.addText(it.label || "", {
      x: x + 0.35, y: top + 1.55, w: cw - 0.7, h: 0.85, margin: 0,
      fontSize: 15, fontFace: F.body, bold: true, color: C.mid, valign: "top",
    });
    if (it.note) {
      s.addText(it.note, {
        x: x + 0.35, y: top + 2.55, w: cw - 0.7, h: 0.9, margin: 0,
        fontSize: 12, fontFace: F.body, color: C.weak, valign: "top", lineSpacingMultiple: 1.25,
      });
    }
  });
  footer(s, ctx, idx, false);
}

/* ---------------------------------------------------------------- steps */
function steps(pres, d, ctx, idx) {
  const { T } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.paper };
  titleBlock(s, ctx, d);

  const items = (d.items || []).slice(0, 5);
  const n = Math.max(1, items.length);
  const gap = 0.383;
  const cw = (CW - gap * (n - 1)) / n;
  const cy = 2.73;

  if (n > 1) {
    s.addShape(pres.shapes.RECTANGLE, {
      x: M + cw / 2, y: cy + 0.27, w: (n - 1) * (cw + gap), h: 0.04, fill: { color: T.lineLight },
    });
  }

  items.forEach((it, i) => {
    const x = M + i * (cw + gap);
    const last = i === n - 1;
    s.addShape(pres.shapes.OVAL, {
      x: x + cw / 2 - 0.29, y: cy, w: 0.58, h: 0.58,
      fill: { color: last ? T.accent : T.ink }, line: { color: T.paper, width: 3 },
    });
    s.addText(String(i + 1), {
      x: x + cw / 2 - 0.29, y: cy, w: 0.58, h: 0.58, margin: 0,
      fontSize: 16, fontFace: F.num, bold: true, color: last ? T.ink : T.onDark,
      align: "center", valign: "middle",
    });
    s.addText(it.title || "", {
      x, y: cy + 0.87, w: cw, h: 0.35, margin: 0,
      fontSize: 16, fontFace: F.head, bold: true, color: T.onLight, align: "center", valign: "top",
    });
    if (it.desc) {
      s.addText(it.desc, {
        x, y: cy + 1.25, w: cw, h: 0.95, margin: 0,
        fontSize: 11.5, fontFace: F.body, color: T.muteLight, align: "center",
        valign: "top", lineSpacingMultiple: 1.2,
      });
    }
  });

  const c = d.callout || {};
  if (c.text) {
    s.addShape(pres.shapes.RECTANGLE, { x: M, y: 5.35, w: CW, h: 1.05, fill: { color: T.ink } });
    s.addShape(pres.shapes.RECTANGLE, { x: M, y: 5.35, w: 0.1, h: 1.05, fill: { color: T.accent } });
    s.addText([
      { text: (c.label || "关键取舍：") + " ", options: { bold: true, color: T.accent } },
      { text: c.text, options: { color: T.subDark } },
    ], {
      x: M + 0.45, y: 5.35, w: CW - 0.9, h: 1.05, margin: 0,
      fontSize: 14, fontFace: F.body, valign: "middle",
    });
  }
  footer(s, ctx, idx, false);
}

/* ---------------------------------------------------------------- chart */
function chart(pres, d, ctx, idx) {
  const { T } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.ink };
  s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 0.42, h: H, fill: { color: T.accent } });

  s.addText(d.title || "", {
    x: 1.35, y: 0.62, w: 9.4, h: 0.62, margin: 0,
    fontSize: 36, fontFace: F.head, bold: true, color: T.onDark, valign: "top",
  });
  if (d.subtitle) {
    s.addText(d.subtitle, {
      x: 1.35, y: 1.3, w: 9.4, h: 0.4, margin: 0,
      fontSize: 15, fontFace: F.body, color: T.muteDark, valign: "top",
    });
  }

  const insights = (d.insights || []).slice(0, 3);
  const hasIns = insights.length > 0;
  const kind = (d.chartType || "bar").toLowerCase();
  const type = kind === "line" ? pres.charts.LINE : kind === "pie" ? pres.charts.PIE : pres.charts.BAR;

  const series = (d.series || []).map((sr) => ({ name: sr.name, labels: d.labels || [], values: sr.values || [] }));
  const colors = [T.accent3, T.accent, T.accent2];

  const opts = {
    x: 1.1, y: 1.95, w: hasIns ? 7.6 : 11.2, h: hasIns ? 4.2 : 4.1,
    chartColors: colors,
    chartArea: { fill: { color: T.ink }, border: { color: T.ink } },
    plotArea: { fill: { color: T.ink } },
    catAxisLabelColor: T.muteDark, catAxisLabelFontSize: 12,
    valAxisLabelColor: T.muteDark, valAxisLabelFontSize: 11,
    valGridLine: { color: T.lineDark, size: 0.5 },
    catGridLine: { style: "none" },
    valAxisLineShow: false, catAxisLineShow: false,
    showLegend: series.length > 1,
    legendPos: "t", legendColor: T.subDark, legendFontSize: 12,
    showTitle: false,
  };

  if (kind === "pie") {
    Object.assign(opts, {
      showPercent: true, showValue: false, showLegend: true, legendPos: "r",
      dataLabelColor: T.onDark, dataLabelFontSize: 12,
    });
  } else if (kind === "line") {
    Object.assign(opts, {
      lineSize: 3, lineSmooth: true, lineDataSymbol: "circle", lineDataSymbolSize: 7,
      showValue: false,
    });
  } else {
    Object.assign(opts, {
      barDir: "col", barGapWidthPct: 55,
      showValue: true, dataLabelColor: T.subDark, dataLabelFontSize: 11,
      dataLabelPosition: "outEnd",
    });
  }

  s.addChart(type, series, opts);

  if (hasIns) {
    insights.forEach((it, i) => {
      const y = 2.1 + i * 1.3;
      s.addShape(pres.shapes.RECTANGLE, { x: 9.3, y, w: 3.05, h: 1.1, fill: { color: T.ink2 } });
      s.addShape(pres.shapes.RECTANGLE, { x: 9.3, y, w: 0.07, h: 1.1, fill: { color: T.accent2 } });
      s.addText(it.k || "", { x: 9.6, y: y + 0.17, w: 2.6, h: 0.3, margin: 0, fontSize: 11.5, fontFace: F.body, color: T.muteDark });
      s.addText(it.v || "", { x: 9.6, y: y + 0.5, w: 2.6, h: 0.42, margin: 0, fontSize: 15, fontFace: F.body, bold: true, color: T.onDark, valign: "top" });
    });
  }
  footer(s, ctx, idx, true);
}

/* ---------------------------------------------------------------- compare */
function compare(pres, d, ctx, idx) {
  const { T, skin } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.paper };
  titleBlock(s, ctx, d);

  const C = ink(ctx);
  const left = d.left || {};
  const right = d.right || {};
  const cols = [
    { head: left.head || "改造前", items: (left.items || []).slice(0, 5), headBg: T.lineLight, headColor: T.subLight, bar: T.muteLight },
    { head: right.head || "改造后", items: (right.items || []).slice(0, 5), headBg: T.ink, headColor: T.onDark, bar: T.accent },
  ];
  const colW = (CW - 0.53) / 2;
  const maxItems = Math.max(cols[0].items.length, cols[1].items.length, 1);
  const rowH = Math.min(0.8, 3.2 / maxItems);
  const cardH = Math.max(2.4, 0.55 + rowH * maxItems + 0.2);

  cols.forEach((c, ci) => {
    const x = M + ci * (colW + 0.53);
    s.addShape(pres.shapes.RECTANGLE, { x, y: 2.2, w: colW, h: 0.62, fill: { color: c.headBg } });
    s.addText(c.head, {
      x: x + 0.35, y: 2.2, w: colW - 0.7, h: 0.62, margin: 0,
      fontSize: 18, fontFace: F.head, bold: true, color: c.headColor, valign: "middle",
    });
    cardBox(s, ctx, { x, y: 2.82, w: colW, h: cardH });
    if (skin.round === 0) {
      s.addShape(pres.shapes.RECTANGLE, { x, y: 2.82, w: 0.08, h: cardH, fill: { color: c.bar } });
    }

    c.items.forEach((t, i) => {
      const y = 3.05 + i * rowH;
      s.addShape(pres.shapes.OVAL, { x: x + 0.42, y: y + rowH / 2 - 0.065, w: 0.13, h: 0.13, fill: { color: c.bar } });
      s.addText(t, {
        x: x + 0.72, y, w: colW - 1.1, h: rowH, margin: 0,
        fontSize: 14, fontFace: F.body, color: C.mid, valign: "middle",
      });
    });
  });
  footer(s, ctx, idx, false);
}

/* ---------------------------------------------------------------- grid */
function grid(pres, d, ctx, idx) {
  const { T, skin } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.paper };
  titleBlock(s, ctx, d);

  const C = ink(ctx);
  const items = (d.items || []).slice(0, 6);
  const n = Math.max(1, items.length);
  const cols = n === 1 ? 1 : n === 2 ? 2 : n === 3 ? 3 : n === 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const gapX = cols === 2 ? 0.53 : 0.4;
  const gapY = 0.35;
  const cw = (CW - gapX * (cols - 1)) / cols;

  const areaTop = skin.titleSize > 40 ? 2.45 : 2.2;
  const avail = 6.4 - areaTop;
  const ch = rows === 1 ? Math.min(3.6, avail) : (avail - gapY * (rows - 1)) / rows;

  items.forEach((it, i) => {
    const x = M + (i % cols) * (cw + gapX);
    const y = areaTop + Math.floor(i / cols) * (ch + gapY);
    cardBox(s, ctx, { x, y, w: cw, h: ch });

    const d0 = Math.min(cols === 3 ? 0.58 : 0.68, ch - 0.6);
    const titleY = rows === 1 ? y + ch / 2 - 0.5 : ch > 1.5 ? y + 0.44 : y + 0.2;
    const fs = ch > 1.5 ? 19 : 16;

    const circleFill = skin.invert ? (i % 2 === 0 ? T.accent : T.accent2) : i % 2 === 0 ? T.ink : T.accent2;
    const circleText = skin.invert ? T.ink : T.onDark;

    s.addShape(pres.shapes.OVAL, {
      x: x + 0.35, y: titleY + fs / 72 / 2 - d0 / 2, w: d0, h: d0,
      fill: { color: circleFill },
    });
    s.addText(String(i + 1).padStart(2, "0"), {
      x: x + 0.35, y: titleY + fs / 72 / 2 - d0 / 2, w: d0, h: d0, margin: 0,
      fontSize: Math.round(d0 * 21), fontFace: F.num, bold: true, color: circleText,
      align: "center", valign: "middle",
    });

    const tx = x + 0.35 + d0 + 0.25;
    const tw = x + cw - 0.35 - tx;
    s.addText(it.title || "", {
      x: tx, y: titleY, w: tw, h: 0.4, margin: 0,
      fontSize: fs, fontFace: F.head, bold: true, color: C.strong, valign: "top",
    });
    if (it.desc) {
      s.addText(it.desc, {
        x: tx, y: titleY + 0.46, w: tw, h: Math.max(0.4, y + ch - titleY - 0.62), margin: 0,
        fontSize: ch > 1.5 ? 13 : 12, fontFace: F.body, color: C.weak, valign: "top", lineSpacingMultiple: 1.25,
      });
    }
  });
  footer(s, ctx, idx, false);
}

/* ---------------------------------------------------------------- bullets */
function bullets(pres, d, ctx, idx) {
  const { T, skin } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.paper };
  titleBlock(s, ctx, d);

  const C = ink(ctx);
  const items = (d.items || []).slice(0, 8);
  const twoCol = items.length > 5;
  const cols = twoCol ? 2 : 1;
  const gap = twoCol ? 0.5 : 0;
  const cw = (CW - gap * (cols - 1)) / cols;
  const perCol = Math.ceil(items.length / cols) || 1;
  const top = skin.titleSize > 40 ? 2.35 : 2.2;
  const cardH = Math.min(4.3, 6.4 - top);
  const rowH = Math.min(1.0, (cardH - 0.5) / perCol);

  for (let c = 0; c < cols; c++) {
    const x = M + c * (cw + gap);
    cardBox(s, ctx, { x, y: top, w: cw, h: cardH });
    if (skin.round === 0) {
      s.addShape(pres.shapes.RECTANGLE, { x, y: top, w: 0.08, h: cardH, fill: { color: c === 0 ? T.accent : T.accent2 } });
    }

    items.slice(c * perCol, c * perCol + perCol).forEach((t, i) => {
      const y = top + 0.25 + i * rowH;
      s.addShape(pres.shapes.OVAL, { x: x + 0.42, y: y + rowH / 2 - 0.065, w: 0.13, h: 0.13, fill: { color: c === 0 ? T.accent : T.accent2 } });
      s.addText(t, {
        x: x + 0.72, y, w: cw - 1.1, h: rowH, margin: 0,
        fontSize: 14.5, fontFace: F.body, color: C.mid, valign: "middle",
      });
    });
  }
  footer(s, ctx, idx, false);
}

/* ---------------------------------------------------------------- quote */
function quote(pres, d, ctx, idx) {
  const { T } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.ink };
  s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 0.42, h: H, fill: { color: T.accent } });

  s.addText("“", {
    x: 1.3, y: 1.2, w: 2, h: 1.6, margin: 0,
    fontSize: 130, fontFace: F.num, bold: true, color: T.ink2, valign: "top",
  });
  s.addText(d.text || "", {
    x: 1.5, y: 2.35, w: 9.2, h: 2.3, margin: 0,
    fontSize: 30, fontFace: F.head, bold: true, color: T.onDark, valign: "top", lineSpacingMultiple: 1.35,
  });
  if (d.by) {
    s.addText("— " + d.by, {
      x: 1.5, y: 4.95, w: 8, h: 0.4, margin: 0,
      fontSize: 15, fontFace: F.body, color: T.accent2,
    });
  }
  [0.5, 0.95, 1.45, 1.75, 1.45, 0.95, 0.5].forEach((h, i) => {
    s.addShape(pres.shapes.RECTANGLE, {
      x: 11.4 + i * 0.24, y: 5.4 - h / 2, w: 0.11, h,
      fill: { color: i === 3 ? T.accent2 : T.ink2 },
    });
  });
  footer(s, ctx, idx, true);
}

/* ---------------------------------------------------------------- conclusion */
function conclusion(pres, d, ctx, idx) {
  const { T, skin } = ctx;
  const s = pres.addSlide();
  s.background = { color: T.ink };
  s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 0.42, h: H, fill: { color: T.accent } });

  s.addText(d.title || "结论", {
    x: 1.35, y: 0.7, w: 9, h: 0.75, margin: 0,
    fontSize: Math.min(46, skin.titleSize + 2), fontFace: F.head, bold: true, color: T.onDark, valign: "top",
  });

  const items = (d.items || []).slice(0, 4);
  const step = items.length >= 4 ? 1.2 : 1.55;
  items.forEach((it, i) => {
    const y = 1.95 + i * step;
    s.addText(String(i + 1).padStart(2, "0"), {
      x: 1.35, y, w: 0.9, h: 0.6, margin: 0,
      fontSize: 26, fontFace: F.num, bold: true, color: T.accent,
    });
    s.addText(it.title || "", {
      x: 2.35, y: y - 0.03, w: 3.6, h: 0.55, margin: 0,
      fontSize: 21, fontFace: F.head, bold: true, color: T.onDark,
    });
    if (it.desc) {
      s.addText(it.desc, {
        x: 2.35, y: y + 0.64, w: 8.4, h: 0.6, margin: 0,
        fontSize: 14, fontFace: F.body, color: T.muteDark, valign: "top",
      });
    }
  });

  if (d.closing) {
    s.addText(d.closing, {
      x: 1.35, y: 6.32, w: 6, h: 0.4, margin: 0,
      fontSize: 14, fontFace: F.body, color: T.accent2, charSpacing: 2,
    });
  }
  [0.5, 0.95, 1.45, 1.75, 1.45, 0.95, 0.5].forEach((h, i) => {
    s.addShape(pres.shapes.RECTANGLE, {
      x: 11.25 + i * 0.24, y: 5.0 - h / 2, w: 0.11, h,
      fill: { color: i === 3 ? T.accent2 : T.ink2 },
    });
  });
  footer(s, ctx, idx, true);
}

module.exports = {
  cover, stats, steps, chart, compare, grid, bullets, quote, conclusion,
  setFonts, resetFonts,
  SKINS,
};
