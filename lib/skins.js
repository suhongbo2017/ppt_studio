// 皮肤：不改内容，只改"卡片长什么样、标题多大、有没有阴影"
// 与 themes（颜色）正交：色板 × 皮肤 = 组合
const SKINS = {
  clean: {
    label: "标准",
    desc: "白卡 + 阴影 + 顶部色条",
    titleSize: 38,
    shadow: true,
    border: false,
    round: 0,
    topBar: true,
    invert: false,
  },
  editorial: {
    label: "杂志",
    desc: "无阴影 + 发丝边框 + 更小标题、更大留白",
    titleSize: 34,
    shadow: false,
    border: true,
    round: 0,
    topBar: false,
    invert: false,
  },
  soft: {
    label: "柔和",
    desc: "圆角卡片 + 柔和阴影",
    titleSize: 38,
    shadow: true,
    border: false,
    round: 0.12,
    topBar: false,
    invert: false,
  },
  bold: {
    label: "大字",
    desc: "深色卡片 + 46pt 标题，视觉冲击优先",
    titleSize: 46,
    shadow: false,
    border: false,
    round: 0,
    topBar: true,
    invert: true,
  },
};

module.exports = { SKINS, KEYS: Object.keys(SKINS) };
