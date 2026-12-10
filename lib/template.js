// 从 .pptx 模板里"取风格"：主题色板 + 字体 + 页面尺寸
// 注意：只提取设计令牌，不做版式搬运（版式仍由本引擎生成）
const JSZip = require("jszip");

const hex2rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (a) => a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("").toUpperCase();
const mix = (a, b, t) => rgb2hex(hex2rgb(a).map((v, i) => v * (1 - t) + hex2rgb(b)[i] * t));
const lum = (h) => {
  const [r, g, b] = hex2rgb(h).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

function schemeColor(scheme, name) {
  const block = scheme.match(new RegExp("<a:" + name + ">([\\s\\S]*?)</a:" + name + ">"));
  if (!block) return null;
  const srgb = block[1].match(/srgbClr\s+val="([0-9A-Fa-f]{6})"/);
  if (srgb) return srgb[1].toUpperCase();
  const sys = block[1].match(/sysClr[^>]*lastClr="([0-9A-Fa-f]{6})"/);
  return sys ? sys[1].toUpperCase() : null;
}

function paletteFrom({ dk1, dk2, lt1, lt2, accents }) {
  // 深色主色优先取 dk2（Office 主题里 dk2 才是"主品牌深色"，dk1 常是纯黑）
  let ink = dk2 && lum(dk2) < 0.5 ? dk2 : null;
  if (!ink) {
    const pool = [dk1, ...accents].filter(Boolean).filter((c) => lum(c) < 0.45);
    ink = pool.sort((a, b) => lum(a) - lum(b))[0] || "0F1A33";
  }
  ink = ink.toUpperCase();
  if (lum(ink) < 0.05) ink = mix(ink, accents.find(Boolean) || "1B2A52", 0.22);

  // 纸底色优先取"不刺眼的那层浅色"，纯白会让卡片消失
  const lights = [lt2, lt1].filter(Boolean).filter((c) => lum(c) > 0.88).map((c) => c.toUpperCase());
  const paper = lights.find((c) => lum(c) < 0.99) || lights[0] || "F5F6FA";
  const card = "FFFFFF";

  const acc = accents.filter(Boolean);
  // 强调色要跟 ink 有足够亮度差，否则换下一个
  const accent = acc.find((c) => Math.abs(lum(c) - lum(ink)) > 0.2) || acc[0] || "F2B33D";
  const accent2 = acc.find((c) => c !== accent && Math.abs(lum(c) - lum(ink)) > 0.18) || mix(accent, "2BB3A3", 0.6);
  const accent3 = acc.filter((c) => c !== accent && c !== accent2)[0] || mix(accent, ink, 0.55);

  return {
    ink,
    ink2: mix(ink, "FFFFFF", 0.12),
    paper,
    card: card === "FFFFFF" ? "FFFFFF" : "FFFFFF",
    accent,
    accent2,
    accent3,
    onDark: "FFFFFF",
    subDark: mix(ink, "FFFFFF", 0.8),
    muteDark: mix(ink, "FFFFFF", 0.62),
    lineDark: mix(ink, "FFFFFF", 0.18),
    onLight: ink,
    subLight: mix(ink, "FFFFFF", 0.1),
    muteLight: mix(ink, "FFFFFF", 0.55),
    lineLight: mix(ink, "FFFFFF", 0.87),
  };
}

async function extract(buffer, name) {
  const zip = await JSZip.loadAsync(buffer);

  const themePath = Object.keys(zip.files).find((f) => /^ppt\/theme\/theme\d+\.xml$/.test(f));
  if (!themePath) throw new Error("这不是一个有效的 pptx（找不到 ppt/theme）");
  const xml = await zip.file(themePath).async("string");

  const schemeBlock = xml.match(/<a:clrScheme[\s\S]*?<\/a:clrScheme>/);
  const scheme = schemeBlock ? schemeBlock[0] : "";
  const accents = [1, 2, 3, 4, 5, 6].map((i) => schemeColor(scheme, "accent" + i));

  const major = xml.match(/<a:majorFont>[\s\S]*?<a:latin\s+typeface="([^"]*)"/);
  const minor = xml.match(/<a:minorFont>[\s\S]*?<a:latin\s+typeface="([^"]*)"/);

  let size = null;
  const presFile = zip.file("ppt/presentation.xml");
  if (presFile) {
    const pres = await presFile.async("string");
    const m = pres.match(/<p:sldSz[^>]*cx="(\d+)"[^>]*cy="(\d+)"/);
    if (m) size = { w: Math.round(Number(m[1]) / 914400 * 100) / 100, h: Math.round(Number(m[2]) / 914400 * 100) / 100 };
  }

  const palette = paletteFrom({
    dk1: schemeColor(scheme, "dk1"),
    dk2: schemeColor(scheme, "dk2"),
    lt1: schemeColor(scheme, "lt1"),
    lt2: schemeColor(scheme, "lt2"),
    accents,
  });

  // 西文字体不含中文字形：只让它管数字，中文继续用雅黑，避免 PowerPoint 乱回退
  const CJK = /yahei|pingfang|hei|song|kai|sim|dengxian|source han|noto.*(cjk|sc)|harmony|misans|alibaba|方正|思源/i;
  const headFont = (major && major[1]) || "";
  const bodyFont = (minor && minor[1]) || "";
  const headCJK = CJK.test(headFont);
  const bodyCJK = CJK.test(bodyFont);

  return {
    label: "模板 · " + String(name || "自定义").replace(/\.pptx$/i, "").slice(0, 18),
    palette,
    fonts: {
      head: headCJK ? headFont : "",
      body: bodyCJK ? bodyFont : "",
      num: !headCJK && headFont ? headFont : "",
    },
    note: !headCJK && headFont ? `模板标题字体是西文字体（${headFont}），中文已回退到微软雅黑，数字仍用它。` : "",
    size,
    raw: { accents, theme: themePath },
  };
}

module.exports = { extract, paletteFrom, mix };
