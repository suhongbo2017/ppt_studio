// Markdown → deck 配置（纯前端，无依赖）
// 约定见 README「Markdown 导入」一节
(function (global) {
  const TYPE_ALIAS = {
    stats: ["stats", "数据", "数据卡", "数字"],
    steps: ["steps", "步骤", "流程"],
    chart: ["chart", "图表"],
    compare: ["compare", "对比"],
    grid: ["grid", "卡片", "网格"],
    bullets: ["bullets", "要点", "列表"],
    quote: ["quote", "金句", "引用"],
    conclusion: ["conclusion", "结论"],
  };
  const ALIAS_TO_TYPE = {};
  Object.entries(TYPE_ALIAS).forEach(([t, list]) => list.forEach((a) => (ALIAS_TO_TYPE[a.toLowerCase()] = t)));

  const NUMISH = /^[\d.]+\s*(%|％|x|X|倍|万|亿|h|H|小时|分钟|min|秒|s|天|年|k|K|M|G|元|人|次|处)?$/;
  const SERIES = /^([^:：]+)[:：]\s*[\d.]+(\s*[,，、]\s*[\d.]+)+$/;

  const stripBullet = (l) => l.replace(/^\s*[-*+]\s+/, "").trim();
  const isOrdered = (l) => /^\s*\d+[.)]\s+/.test(l);
  const stripOrdered = (l) => l.replace(/^\s*\d+[.)]\s+/, "").trim();

  function detectType(page) {
    if (page.explicit) return page.explicit;
    if (page.quote && page.quote.length && !page.items.length) return "quote";
    if (page.ordered.length >= 2) return "steps";
    if (page.series.length >= 2) return "chart";
    if (page.rows.length >= 2 && page.rows.every((r) => r.length >= 2)) return "grid";
    if (page.items.length >= 2 && page.items.length <= 4 && page.items.every((i) => NUMISH.test(i.split("|")[0].trim()))) {
      return "stats";
    }
    return "bullets";
  }

  function parse(md) {
    const out = { theme: "indigo", eyebrow: "", title: "", subtitle: "", presenter: "", closing: "", chips: "", slides: [] };
    const meta = { 汇报人: "presenter", 作者: "presenter", 收尾: "closing", 标签: "chips", 眉标: "eyebrow", 主题: "theme" };

    const raw = String(md || "").replace(/\r\n?/g, "\n").split("\n");
    let page = null;
    let sawH2 = false;

    const flush = () => {
      if (!page) return;
      const type = detectType(page);
      const slide = { type };
      if (type !== "quote") slide.title = page.title;
      if (page.subtitle) slide.subtitle = page.subtitle;

      if (type === "stats") slide.items = page.items.join("\n");
      else if (type === "steps") {
        slide.items = page.ordered.concat(page.items).join("\n");
        if (page.callout) slide.callout = page.callout;
      } else if (type === "chart") {
        slide.chartType = page.chartType || "bar";
        slide.labels = page.labels || "";
        slide.series = page.series.join("\n");
        slide.insights = page.insights.join("\n");
      } else if (type === "compare") {
        slide.leftHead = page.leftHead || "改造前";
        slide.rightHead = page.rightHead || "改造后";
        slide.left = page.left.join("\n");
        slide.right = page.right.join("\n");
      } else if (type === "grid") {
        slide.items = page.items.join("\n") || page.rows.map((r) => r.join(" | ")).join("\n");
      } else if (type === "bullets") {
        slide.items = page.ordered.concat(page.items).join("\n");
      } else if (type === "quote") {
        slide.text = page.quote.join(" ");
        slide.by = page.quoteBy || "";
      } else if (type === "conclusion") {
        slide.items = page.items.join("\n");
        slide.closing = page.closing || out.closing;
      }
      out.slides.push(slide);
      // 同一页里的引用句：单独拆成一页金句，避免被丢弃
      if (type !== "quote" && page.quote.length) {
        out.slides.push({ type: "quote", text: page.quote.join(" "), by: page.quoteBy || "" });
      }
      page = null;
    };

    for (const line of raw) {
      const t = line.trim();
      if (!t) continue;

      // 一级标题
      let m = t.match(/^#\s+(.+)$/);
      if (m && !sawH2) {
        out.title = m[1].trim();
        continue;
      }

      // 二级标题 = 新页，可带 {type}
      m = t.match(/^##\s+(.+)$/);
      if (m) {
        flush();
        sawH2 = true;
        let title = m[1].trim();
        let explicit = null;
        const tag = title.match(/[{\[（(]\s*([^\s}\])）]+)\s*[}\]）)]\s*$/);
        if (tag) {
          explicit = ALIAS_TO_TYPE[tag[1].toLowerCase()] || null;
          title = title.slice(0, tag.index).trim();
        }
        page = { title, explicit, subtitle: "", items: [], ordered: [], rows: [], series: [], insights: [], quote: [], left: [], right: [] };
        continue;
      }

      // 封面前的元信息
      if (!sawH2) {
        m = t.match(/^(汇报人|作者|收尾|标签|眉标|主题)\s*[:：]\s*(.+)$/);
        if (m) {
          out[meta[m[1]]] = m[2].trim();
          continue;
        }
        if (t.startsWith(">")) {
          out.subtitle = out.subtitle || t.replace(/^>\s?/, "").trim();
          continue;
        }
        continue;
      }

      if (!page) continue;

      // 页级指令
      m = t.match(/^(图表|类型|chart|type)\s*[:：]\s*(.+)$/i);
      if (m) {
        const v = m[2].trim().toLowerCase();
        if (/折线|line/.test(v)) page.chartType = "line";
        else if (/饼|pie|环/.test(v)) page.chartType = "pie";
        else if (/柱|bar/.test(v)) page.chartType = "bar";
        const alias = ALIAS_TO_TYPE[v];
        if (alias) page.explicit = alias;
        continue;
      }
      m = t.match(/^标签\s*[:：]\s*(.+)$/);
      if (m) {
        page.labels = m[1].trim();
        continue;
      }
      m = t.match(/^(结论|收尾语)\s*[:：]\s*(.+)$/);
      if (m) {
        page.closing = m[2].trim();
        continue;
      }
      m = t.match(/^(左|右)\s*[:：]\s*(.+)$/);
      if (m) {
        const side = m[1] === "左" ? "left" : "right";
        m[2].split(/[,，、]/).forEach((v) => v.trim() && page[side].push(v.trim()));
        continue;
      }

      // 引用
      if (t.startsWith(">")) {
        const q = t.replace(/^>\s?/, "").trim();
        const by = q.match(/^(.+?)\s*[—–-]{1,2}\s*(.+)$/);
        if (by) {
          page.quote.push(by[1].trim());
          page.quoteBy = by[2].trim();
        } else page.quote.push(q);
        continue;
      }

      // 图表数据行
      if (SERIES.test(t)) {
        page.series.push(t);
        continue;
      }

      // 指标行（右侧卡片）以 " → " 或 "=" 结尾的行不特殊处理

      // 有序列表
      if (isOrdered(t)) {
        page.ordered.push(stripOrdered(t).replace(/\s*\|\s*/g, " | "));
        continue;
      }

      // 无序列表
      if (/^\s*[-*+]\s+/.test(t)) {
        const v = stripBullet(t);
        if (v.includes("|")) page.rows.push(v.split(/\s*[|｜]\s*/));
        page.items.push(v);
        continue;
      }

      // 普通文本行：第一行当页副标题，其余当条目
      if (!page.items.length && !page.ordered.length && !page.subtitle && !page.rows.length) {
        page.subtitle = t;
        continue;
      }
      if (t.includes("|")) page.rows.push(t.split(/\s*[|｜]\s*/));
      page.items.push(t);
    }
    flush();
    return out;
  }

  function describe(cfg) {
    const names = {
      stats: "数据卡", steps: "流程", chart: "图表", compare: "对比",
      grid: "卡片", bullets: "要点", quote: "金句", conclusion: "结论",
    };
    const pages = (cfg.slides || []).map((s, i) => `${i + 1}. ${names[s.type] || s.type}${s.title ? "「" + s.title + "」" : ""}`);
    return `${cfg.title ? "封面：" + cfg.title : "无封面"}　共 ${cfg.slides.length + 1} 页\n` + pages.join("\n");
  }

  global.MD = { parse, describe };
})(window);
