// 把页面里的"原始文本"配置规范化成结构化 deck，并生成 pptx
const pptxgen = require("pptxgenjs");
const S = require("./slides");
const { THEMES } = require("./themes");
const { SKINS } = require("./skins");

const lines = (s) => String(s || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const cells = (l) => String(l).split(/\s*[|｜]\s*/).map((c) => c.trim());
const listOf = (s) => String(s || "").split(/[,，、]/).map((v) => v.trim()).filter(Boolean);
const numsOf = (s) => listOf(s).map((v) => Number(String(v).replace(/[^\d.\-]/g, "")) || 0);
const rowsOf = (s) => lines(s).map(cells);

function resolveTheme(cfg) {
  if (cfg.themeTokens && typeof cfg.themeTokens === "object") {
    // 模板取色：以色板为底，缺失项用 indigo 兜底
    return { ...THEMES.indigo, ...cfg.themeTokens, label: cfg.themeTokens.label || "自定义模板" };
  }
  return THEMES[cfg.theme] || THEMES.indigo;
}

function normalize(cfg) {
  const d = {
    theme: cfg.theme || "indigo",
    skin: SKINS[cfg.skin] ? cfg.skin : "clean",
    title: (cfg.title || "").trim(),
    subtitle: (cfg.subtitle || "").trim(),
    eyebrow: (cfg.eyebrow || "").trim(),
    presenter: (cfg.presenter || "").trim(),
    closing: (cfg.closing || "").trim(),
    chips: Array.isArray(cfg.chips) ? cfg.chips.filter(Boolean) : listOf(cfg.chips),
    slides: [],
  };

  for (const raw of cfg.slides || []) {
    const t = raw.type;
    if (!S[t] || t === "cover") continue;
    const s = { type: t, title: (raw.title || "").trim(), subtitle: (raw.subtitle || "").trim() };

    if (t === "stats") {
      s.items = rowsOf(raw.items).map(([value = "", label = "", note = ""]) => ({ value, label, note }));
    } else if (t === "steps") {
      s.items = rowsOf(raw.items).map(([title = "", desc = ""]) => ({ title, desc }));
      if ((raw.callout || "").trim()) {
        const [label, ...rest] = cells(lines(raw.callout)[0] || "");
        const clean = String(label || "").replace(/\s*[:：]\s*$/, "");
        s.callout = { label: rest.length && clean ? clean + "：" : "关键取舍：", text: rest.join(" | ") };
      }
    } else if (t === "chart") {
      s.chartType = raw.chartType || "bar";
      s.labels = listOf(raw.labels);
      s.series = lines(raw.series).map((line) => {
        const m = line.match(/^([^:：]+)[:：](.*)$/);
        return m ? { name: m[1].trim(), values: numsOf(m[2]) } : { name: "系列 1", values: numsOf(line) };
      });
      s.insights = rowsOf(raw.insights || "").map(([k = "", v = ""]) => ({ k, v }));
    } else if (t === "compare") {
      s.left = { head: raw.leftHead || "改造前", items: lines(raw.left || "") };
      s.right = { head: raw.rightHead || "改造后", items: lines(raw.right || "") };
    } else if (t === "grid") {
      s.items = rowsOf(raw.items).map(([title = "", desc = ""]) => ({ title, desc }));
    } else if (t === "bullets") {
      s.items = lines(raw.items);
    } else if (t === "quote") {
      s.text = (raw.text || "").trim();
      s.by = (raw.by || "").trim();
    } else if (t === "conclusion") {
      s.items = rowsOf(raw.items).map(([title = "", desc = ""]) => ({ title, desc }));
      s.closing = (raw.closing || cfg.closing || "").trim();
    }
    d.slides.push(s);
  }
  return d;
}

// 配置 → 结构化 deck + 主题 + 皮肤（pptx 与 HTML 预览共用同一份排版输入）
function plan(cfg) {
  const deck = normalize(cfg);
  return { deck, theme: resolveTheme(cfg), skin: SKINS[deck.skin] };
}

// 把 deck 画到任意 presentation-like 对象上（pptxgenjs 实例或 HTML 代理）
function compose(pres, p, fonts) {
  S.setFonts(fonts || {});
  const ctx = { pres, T: p.theme, skin: p.skin };

  let idx = 1;
  S.cover(pres, p.deck, ctx, idx++);
  for (const s of p.deck.slides) S[s.type](pres, s, ctx, idx++);

  return idx - 1;
}

function build(cfg) {
  const p = plan(cfg);
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE";
  pres.author = p.deck.presenter || "ppt-studio";
  pres.title = p.deck.title || "Presentation";

  const count = compose(pres, p, cfg.fonts);
  return { pres, deck: p.deck, theme: p.theme, skin: p.deck.skin, count };
}

module.exports = { build, plan, compose, normalize, resolveTheme };
