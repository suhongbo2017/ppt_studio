const $ = (s, r = document) => r.querySelector(s);

const BLOCK_TYPES = {
  stats: {
    name: "数据卡",
    fields: [
      { k: "title", label: "页面标题", ph: "为什么值得做" },
      { k: "subtitle", label: "副标题（可选）", ph: "一句话说明这组数字的来源" },
      { k: "items", type: "area", rows: 3, label: "条目：值 | 标签 | 说明", ph: "82% | 视频占团队内容消费时长 | 其中只有 9% 被结构化留存" },
    ],
    defaults: { title: "一组数字", items: "82% | 指标 A | 补充说明\n6.5h | 指标 B | 补充说明\n12min | 指标 C | 补充说明" },
  },
  steps: {
    name: "流程步骤",
    fields: [
      { k: "title", label: "页面标题", ph: "五步流水线" },
      { k: "subtitle", label: "副标题（可选）" },
      { k: "items", type: "area", rows: 5, label: "步骤：标题 | 描述", ph: "抽取音轨 | 统一转 16kHz 单声道，去背景音乐" },
      { k: "callout", label: "底部结论条（可选）：标签 | 正文", ph: "关键取舍： | 先保证每一步都能被观察，再谈速度。" },
    ],
    defaults: { title: "流程", items: "第一步 | 做什么\n第二步 | 做什么\n第三步 | 做什么" },
  },
  chart: {
    name: "图表",
    fields: [
      { k: "title", label: "页面标题", ph: "效果对比" },
      { k: "subtitle", label: "副标题（可选）", ph: "端到端耗时（分钟）" },
      { k: "chartType", type: "select", label: "图表类型", options: [["bar", "柱状图"], ["line", "折线图"], ["pie", "饼图"]] },
      { k: "labels", label: "分类标签（逗号分隔）", ph: "转写,校对,分段,成稿" },
      { k: "series", type: "area", rows: 2, label: "数据系列：名称: 数值,数值", ph: "人工: 45,120,60,105" },
      { k: "insights", type: "area", rows: 3, label: "右侧指标卡（可选）：指标 | 值", ph: "总耗时 | 6.5h → 31min" },
    ],
    defaults: { title: "数据对比", chartType: "bar", labels: "A,B,C", series: "人工: 45,120,60\n自动化: 4,18,3" },
  },
  compare: {
    name: "左右对比",
    fields: [
      { k: "title", label: "页面标题", ph: "改造前后" },
      { k: "subtitle", label: "副标题（可选）" },
      { k: "leftHead", label: "左栏标题", ph: "旧流程" },
      { k: "left", type: "area", rows: 4, label: "左栏条目（一行一条）" },
      { k: "rightHead", label: "右栏标题", ph: "新流程" },
      { k: "right", type: "area", rows: 4, label: "右栏条目（一行一条）" },
    ],
    defaults: { title: "对比", leftHead: "旧方案", left: "第一条\n第二条\n第三条", rightHead: "新方案", right: "第一条\n第二条\n第三条" },
  },
  grid: {
    name: "卡片网格",
    fields: [
      { k: "title", label: "页面标题", ph: "四个可复用场景" },
      { k: "subtitle", label: "副标题（可选）" },
      { k: "items", type: "area", rows: 4, label: "卡片：标题 | 描述", ph: "会议纪要 | 按发言人聚合，决议单独成块" },
    ],
    defaults: { title: "要点", items: "要点一 | 说明文字\n要点二 | 说明文字\n要点三 | 说明文字\n要点四 | 说明文字" },
  },
  bullets: {
    name: "要点清单",
    fields: [
      { k: "title", label: "页面标题", ph: "关键结论" },
      { k: "subtitle", label: "副标题（可选）" },
      { k: "items", type: "area", rows: 5, label: "条目（一行一条）" },
    ],
    defaults: { title: "要点", items: "第一点\n第二点\n第三点\n第四点" },
  },
  quote: {
    name: "金句页",
    fields: [
      { k: "text", type: "area", rows: 2, label: "引文", ph: "用户不会说你的算法不好，他只会说这软件卡。" },
      { k: "by", label: "出处（可选）", ph: "一位流失用户，第 7 次访谈" },
    ],
    defaults: { text: "一句能代表核心矛盾的原话。", by: "" },
  },
  conclusion: {
    name: "结论页",
    fields: [
      { k: "title", label: "页面标题", ph: "三个结论" },
      { k: "items", type: "area", rows: 3, label: "结论：标题 | 描述", ph: "时间码是资产 | 一旦每句话都带可跳转的时间码，下游就只剩排版问题。" },
      { k: "closing", label: "收尾语（可选）", ph: "问题与讨论" },
    ],
    defaults: { title: "结论", items: "结论一 | 说明\n结论二 | 说明" },
  },
};

const EMPTY = { theme: "indigo", skin: "clean", eyebrow: "", title: "", subtitle: "", presenter: "", closing: "", chips: "", slides: [] };

let state = { ...EMPTY };
let presets = [];
let themeOrder = [];
let skins = {};
let hasPreview = false;

const clone = (o) => JSON.parse(JSON.stringify(o));

/* ------------------------------------------------------------------ boot */
async function boot() {
  const [themes, sk, ps] = await Promise.all([
    fetch("/api/themes").then((r) => r.json()),
    fetch("/api/skins").then((r) => r.json()),
    fetch("/api/presets").then((r) => r.json()),
  ]);
  themeOrder = themes.order;
  window.__themes = themes.themes;
  skins = sk;
  presets = ps;

  renderSwatches();
  renderSkins();
  renderPresetOptions();
  renderAddTypeOptions();

  const saved = localStorage.getItem("ppt-studio:v1");
  state = saved ? JSON.parse(saved) : clone(presets[0]);
  if (!skins[state.skin]) state.skin = "clean";
  syncBasic();
  renderBlocks();
  updateCount();
  if (state.themeTokens) setStatus("当前使用模板配色：" + (state.themeTokens.label || "自定义"), "");
}

/* --------------------------------------------------------------- swatches */
function renderSwatches() {
  const box = $("#swatches");
  box.innerHTML = "";
  const add = (key, t, isCustom) => {
    const el = document.createElement("button");
    el.className = "swatch" + (state.theme === key ? " active" : "");
    el.dataset.theme = key;
    el.innerHTML =
      `<span class="bars">${t.colors.map((c) => `<i style="background:#${c}"></i>`).join("")}</span>` +
      `<b>${t.label}</b>` +
      (state.theme === key ? ` <span class="active-mark">●</span>` : "");
    el.addEventListener("click", () => {
      state.theme = key;
      if (!isCustom) {
        delete state.themeTokens;
        delete state.fonts;
      }
      renderSwatches();
      save();
    });
    box.appendChild(el);
  };

  themeOrder.forEach((key) => add(key, window.__themes[key], false));
  if (state.themeTokens) {
    const p = state.themeTokens;
    add("custom", { label: p.label || "模板", colors: [p.ink, p.accent, p.accent2, p.paper] }, true);
  }
}

/* ----------------------------------------------------------------- skins */
function renderSkins() {
  const box = $("#skins");
  box.innerHTML = "";
  Object.entries(skins).forEach(([key, sk]) => {
    const el = document.createElement("button");
    el.className = "skin" + (state.skin === key ? " active" : "");
    el.innerHTML = `<b>${sk.label}</b><small>${sk.desc}</small>`;
    el.addEventListener("click", () => {
      state.skin = key;
      renderSkins();
      save();
    });
    box.appendChild(el);
  });
}

function renderPresetOptions() {
  const sel = $("#presetSelect");
  sel.innerHTML = `<option value="">载入示例…</option>`;
  presets.forEach((p, i) => sel.add(new Option(p.name, String(i))));
  sel.addEventListener("change", () => {
    if (sel.value === "") return;
    const theme = state.theme;
    const skin = state.skin;
    state = clone(presets[Number(sel.value)]);
    if (state.theme === undefined) state.theme = theme;
    if (state.skin === undefined) state.skin = skin;
    sel.value = "";
    renderSwatches();
    renderSkins();
    syncBasic();
    renderBlocks();
    updateCount();
    save();
  });
}

function renderAddTypeOptions() {
  const sel = $("#addType");
  sel.innerHTML = `<option value="">+ 添加内容页</option>`;
  Object.entries(BLOCK_TYPES).forEach(([k, v]) => sel.add(new Option(v.name, k)));
  sel.addEventListener("change", () => {
    const t = sel.value;
    if (!t) return;
    state.slides.push({ type: t, ...clone(BLOCK_TYPES[t].defaults) });
    sel.value = "";
    renderBlocks();
    updateCount();
    save();
    $("#blocks").lastElementChild?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

/* ------------------------------------------------------------ basic fields */
function syncBasic() {
  document.querySelectorAll("[data-k]").forEach((el) => {
    el.value = state[el.dataset.k] ?? "";
  });
}

document.querySelectorAll("[data-k]").forEach((el) => {
  el.addEventListener("input", () => {
    state[el.dataset.k] = el.value;
    save();
  });
});

/* ----------------------------------------------------------------- blocks */
function renderBlocks() {
  const box = $("#blocks");
  box.innerHTML = "";
  state.slides.forEach((b, i) => box.appendChild(blockEl(b, i)));
}

function blockEl(b, i) {
  const def = BLOCK_TYPES[b.type] || BLOCK_TYPES.bullets;
  const el = document.createElement("div");
  el.className = "block";

  const head = document.createElement("div");
  head.className = "block-head";
  head.innerHTML = `<span class="bnum">${String(i + 1).padStart(2, "0")}</span><span class="bname">${def.name}</span><span class="bspace"></span>`;

  const mk = (label, act, cls = "") => {
    const btn = document.createElement("button");
    btn.className = "icon-btn " + cls;
    btn.textContent = label;
    btn.title = { up: "上移", down: "下移", del: "删除" }[act];
    btn.addEventListener("click", () => {
      if (act === "del") state.slides.splice(i, 1);
      if (act === "up" && i > 0) [state.slides[i - 1], state.slides[i]] = [state.slides[i], state.slides[i - 1]];
      if (act === "down" && i < state.slides.length - 1) [state.slides[i + 1], state.slides[i]] = [state.slides[i], state.slides[i + 1]];
      renderBlocks();
      updateCount();
      save();
    });
    return btn;
  };
  head.append(mk("▲", "up"), mk("▼", "down"), mk("✕", "del", "danger"));
  el.appendChild(head);

  def.fields.forEach((f) => {
    const wrap = document.createElement("label");
    wrap.className = "field";
    const cap = document.createElement("span");
    cap.textContent = f.label || f.k;
    wrap.appendChild(cap);

    let input;
    if (f.type === "area") {
      input = document.createElement("textarea");
      input.rows = f.rows || 3;
    } else if (f.type === "select") {
      input = document.createElement("select");
      f.options.forEach(([v, l]) => input.add(new Option(l, v)));
    } else {
      input = document.createElement("input");
    }
    input.value = b[f.k] ?? "";
    if (f.ph) input.placeholder = f.ph;
    const ev = f.type === "select" ? "change" : "input";
    input.addEventListener(ev, () => {
      b[f.k] = input.value;
      if (f.type === "area") autoGrow(input);
      save();
    });
    wrap.appendChild(input);
    if (f.type === "area") requestAnimationFrame(() => autoGrow(input));
    el.appendChild(wrap);
  });

  return el;
}

function autoGrow(el) {
  el.style.height = "auto";
  el.style.height = Math.min(el.scrollHeight + 2, 260) + "px";
}

function updateCount() {
  $("#count").textContent = `${state.slides.length} 段`;
}

/* ---------------------------------------------------------------- persist */
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    localStorage.setItem("ppt-studio:v1", JSON.stringify(state));
    if (hasPreview) setStatus("内容已修改 · 重新生成以更新预览", "busy");
  }, 200);
}

/* --------------------------------------------------------------- generate */
async function generate() {
  const btn = $("#btnGen");
  btn.disabled = true;
  setStatus("正在生成幻灯片…", "busy");
  $("#empty").classList.add("hidden");
  $("#thumbs").classList.add("hidden");

  try {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "生成失败");
    renderThumbs(data);
    hasPreview = true;
    setStatus(`已生成 ${data.count} 页 · ${new Date().toLocaleTimeString("zh-CN", { hour12: false })}`, "ok");
  } catch (e) {
    setStatus(e.message, "err");
    $("#empty").classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

function renderThumbs(data) {
  const box = $("#thumbs");
  box.innerHTML = "";
  box.classList.remove("hidden");

  data.slides.forEach((src, i) => {
    const fig = document.createElement("figure");
    fig.className = "thumb";
    const img = document.createElement("img");
    img.src = src;
    img.loading = "lazy";
    img.alt = `第 ${i + 1} 页`;
    const cap = document.createElement("figcaption");
    cap.textContent = String(i + 1).padStart(2, "0");
    fig.append(img, cap);
    fig.addEventListener("click", () => openLightbox(src));
    box.appendChild(fig);
  });

  const name = (state.title || "deck").replace(/[\\/:*?"<>|]/g, "_");
  const pptx = $("#dlPptx");
  pptx.href = data.pptx;
  pptx.setAttribute("download", `${name}.pptx`);
  pptx.classList.remove("disabled");
  const pdf = $("#dlPdf");
  pdf.href = data.pdf;
  pdf.setAttribute("download", `${name}.pdf`);
  pdf.classList.remove("disabled");

  $(".stage").scrollTo({ top: 0, behavior: "smooth" });
}

function setStatus(text, cls) {
  const el = $("#status");
  el.className = "status" + (cls ? " " + cls : "");
  el.textContent = text;
}

/* --------------------------------------------------------------- lightbox */
function openLightbox(src) {
  const lb = $("#lightbox");
  lb.querySelector("img").src = src;
  lb.classList.remove("hidden");
}
$("#lightbox").addEventListener("click", (e) => e.target.id === "lightbox" && e.currentTarget.classList.add("hidden"));

/* ------------------------------------------------------------------ modal */
function openModal({ title, body, hint, ok = "确定", onOk }) {
  $("#modalTitle").textContent = title;
  const bodyBox = $("#modalBody");
  bodyBox.innerHTML = "";
  if (typeof body === "string") bodyBox.innerHTML = body;
  else if (body) bodyBox.appendChild(body);
  $("#modalHint").innerHTML = hint || "";
  const okBtn = $("#modalOk");
  okBtn.textContent = ok;
  okBtn.classList.toggle("hidden", !onOk);
  okBtn.onclick = onOk ? () => onOk() : null;
  $("#modal").classList.remove("hidden");
}
function closeModal() {
  $("#modal").classList.add("hidden");
}
$("#modalClose").addEventListener("click", closeModal);
$("#modal").addEventListener("click", (e) => e.target.id === "modal" && closeModal());

/* ------------------------------------------------------- markdown import */
function openMarkdown() {
  const wrap = document.createElement("div");
  const ta = document.createElement("textarea");
  ta.placeholder =
    "# 标题\n> 副标题\n汇报人: 内容工程组\n\n## 为什么值得做 {stats}\n- 82% | 视频占内容消费 | 只有 9% 被留存\n- 6.5h | 人工整理耗时 | 转写+校对+分段\n\n## 效果 {chart}\n图表: 柱状\n标签: 转写,校对,分段,成稿\n人工: 45,120,60,105\n流水线: 4,18,3,6";
  const sum = document.createElement("pre");
  sum.textContent = "等待解析…";
  wrap.append(ta, sum);

  const update = () => {
    try {
      const cfg = window.MD.parse(ta.value);
      sum.textContent = window.MD.describe(cfg);
    } catch (e) {
      sum.textContent = "解析失败：" + e.message;
    }
  };
  ta.addEventListener("input", update);

  openModal({
    title: "导入 Markdown 大纲",
    body: wrap,
    hint: "规则：<code># 标题</code> 封面 · <code>## 页面 {type}</code> 分页 · <code>- 一行一条</code> · <code>1. 有序 = 流程</code> · <code>&gt; 引用 = 金句</code>",
    ok: "导入并覆盖",
    onOk: () => {
      const cfg = window.MD.parse(ta.value);
      if (!cfg.slides.length && !cfg.title) return;
      state.title = cfg.title || state.title;
      state.subtitle = cfg.subtitle || state.subtitle;
      state.presenter = cfg.presenter || state.presenter;
      state.closing = cfg.closing || state.closing;
      state.chips = cfg.chips || state.chips;
      state.eyebrow = cfg.eyebrow || state.eyebrow;
      state.slides = cfg.slides;
      closeModal();
      syncBasic();
      renderBlocks();
      updateCount();
      save();
      setStatus("已导入 Markdown · 点生成预览", "ok");
    },
  });
  setTimeout(() => {
    ta.focus();
    update();
  }, 30);
}

/* ------------------------------------------------------ template (pptx) */
async function handleTemplate(file) {
  if (!file) return;
  setStatus("正在读取模板风格…", "busy");
  try {
    const buf = await file.arrayBuffer();
    // 分块转 base64，避免大文件爆栈
    let binary = "";
    const bytes = new Uint8Array(buf);
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    const data = btoa(binary);

    const res = await fetch("/api/template", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: file.name, data }),
    });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || "解析失败");

    state.themeTokens = { ...out.palette, label: out.label };
    state.theme = "custom";
    if (out.fonts && (out.fonts.head || out.fonts.body)) {
      state.fonts = { head: out.fonts.head || undefined, body: out.fonts.body || undefined };
    }
    renderSwatches();
    save();

    const info = [
      `配色：ink #${out.palette.ink} / accent #${out.palette.accent} / accent2 #${out.palette.accent2} / paper #${out.palette.paper}`,
      `字体：标题 ${out.fonts.head || out.fonts.num || "（未声明）"} · 正文 ${out.fonts.body || "（未声明）"}`,
      out.note || "",
      out.size ? `模板尺寸：${out.size.w} × ${out.size.h} 英寸（本工具固定输出 16:9）` : "",
    ].filter(Boolean).join("\n");
    openModal({ title: "已提取模板风格", body: `<pre>${info}</pre>`, ok: "知道了", onOk: closeModal });
    setStatus("已套用模板配色 · 点生成预览", "ok");
  } catch (e) {
    setStatus(e.message, "err");
  }
}

/* ----------------------------------------------------------------- actions */
$("#btnGen").addEventListener("click", generate);
$("#btnMd").addEventListener("click", openMarkdown);
$("#btnTpl").addEventListener("click", () => $("#tplFile").click());
$("#tplFile").addEventListener("change", (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  handleTemplate(f);
});

$("#btnReset").addEventListener("click", () => {
  if (!confirm("清空当前内容？")) return;
  state = clone(EMPTY);
  renderSwatches();
  renderSkins();
  syncBasic();
  renderBlocks();
  updateCount();
  save();
});

$("#btnExportCfg").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${(state.title || "deck").replace(/[\\/:*?"<>|]/g, "_")}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    if (!$("#btnGen").disabled && $("#modal").classList.contains("hidden")) generate();
  }
  if (e.key === "Escape") {
    $("#lightbox").classList.add("hidden");
    closeModal();
  }
});

boot();
