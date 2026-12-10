// 主题色板：一套 = 深色寄存器 + 浅色寄存器 + 3 个强调色
// 规则来自 pptx skill：一个主色占 60-70%，1-2 个辅助色，1 个锋利强调色
const THEMES = {
  indigo: {
    label: "靛蓝 · 琥珀",
    ink: "0F1A33", ink2: "1B2A52", paper: "F5F6FA", card: "FFFFFF",
    accent: "F2B33D", accent2: "2BB3A3", accent3: "6C7BA8",
    onDark: "FFFFFF", subDark: "C3CCE6", muteDark: "9BA6C4", lineDark: "26335C",
    onLight: "0F1A33", subLight: "2A3555", muteLight: "6B7590", lineLight: "DCE1EC",
  },
  forest: {
    label: "森林 · 苔绿",
    ink: "1B2E1E", ink2: "27402A", paper: "F6F7F2", card: "FFFFFF",
    accent: "C8D96F", accent2: "97BC62", accent3: "5C7A5E",
    onDark: "FFFFFF", subDark: "CFDCC6", muteDark: "9DB09A", lineDark: "33492F",
    onLight: "1B2E1E", subLight: "2C4430", muteLight: "6E7F68", lineLight: "DDE3D6",
  },
  terracotta: {
    label: "赭石 · 沙",
    ink: "3A241F", ink2: "4E332C", paper: "F7F4EE", card: "FFFFFF",
    accent: "E0A35C", accent2: "A7BEAE", accent3: "B85042",
    onDark: "F7F1E8", subDark: "DCCFC2", muteDark: "B09E8F", lineDark: "5A3C33",
    onLight: "3A241F", subLight: "4E332C", muteLight: "7C6A60", lineLight: "E3DACD",
  },
  ocean: {
    label: "深海 · 薄荷",
    ink: "08243A", ink2: "0E3A55", paper: "F2F6F8", card: "FFFFFF",
    accent: "5FD3C4", accent2: "1C7293", accent3: "7FA0B5",
    onDark: "FFFFFF", subDark: "BFD8E4", muteDark: "8AA9BC", lineDark: "1B4661",
    onLight: "08243A", subLight: "12405F", muteLight: "637F94", lineLight: "D7E3EA",
  },
  charcoal: {
    label: "石墨 · 黄铜",
    ink: "1F2429", ink2: "2C3339", paper: "F4F4F2", card: "FFFFFF",
    accent: "D8B370", accent2: "8FA6A0", accent3: "5B676F",
    onDark: "FFFFFF", subDark: "D2D6D8", muteDark: "9AA2A7", lineDark: "39434A",
    onLight: "1F2429", subLight: "333B41", muteLight: "71797F", lineLight: "DFE1DE",
  },
};

module.exports = { THEMES, KEYS: Object.keys(THEMES) };
