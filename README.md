# PPT Studio

把 `pptx` skill 的排版能力从「让 AI 写脚本」变成「在页面上填表」。

```
内容（表单 / Markdown） → 版式引擎（皮肤 × 色板） → 渲染预览（PowerPoint COM / 无头 Chrome） → 网页预览 → 下载 .pptx / PDF
```

## 启动

```bash
cd D:/PI/ppt-studio
node server.js          # 或双击 start.cmd（会自动打开浏览器）
# → http://127.0.0.1:7788
```

停止：双击 `stop.cmd`（读 `.pid` 精确杀进程），或 `Ctrl+C`。

> ⚠️ 不要用 `taskkill /IM node.exe`，那会把机器上其他 node 服务（如 PI-WEB）一起杀掉。

## 页面怎么用

1. **选色板**：5 套内置（可再叠加"模板取色"）。
2. **选皮肤**：4 种版式皮肤，决定卡片和标题的性格（见下）。
3. **填内容**：封面 + 内容页；或点「导入 MD」直接贴大纲。
4. **生成预览**：`Ctrl + Enter`，约 2–8 秒（装了 PowerPoint 走 COM；否则用本机 Chrome/Edge 无头渲染），缩略图可点开大图。
5. **下载**：右上角 `.pptx` / `PDF`。

配置自动存 localStorage；「导出配置」可存 JSON 备份。

### 字段语法（所有版式通用）

| 写法 | 含义 |
|---|---|
| `值 \| 标签 \| 说明` | 一行一条，竖线分字段（中英文竖线都行） |
| `名称: 4,18,3` | 图表数据系列，逗号/顿号分隔数值 |
| 直接换行 | 一行一个条目 |

## 版式皮肤（× 色板，正交组合）

| 皮肤 | 效果 |
|---|---|
| **标准** | 白卡 + 阴影 + 顶部色条 + 38pt 标题 |
| **杂志** | 无阴影 + 发丝边框 + 无顶部色条 + 34pt 标题（更克制、留白更多） |
| **柔和** | 圆角卡片 + 柔和阴影（去顶部色条与左侧竖条） |
| **大字** | 深色卡片翻转 + 46pt 标题（视觉冲击优先，字色自动反转） |

## 版式清单

| type | 页面原型 | 适合 |
|---|---|---|
| `cover` | 封面（深色 + 声波母题） | 自动生成 |
| `stats` | 2–4 张数据卡 | 开篇立论、量化痛点 |
| `steps` | 3–5 步流程 + 底部结论条 | 方法、链路、时间线 |
| `chart` | 深色页 + 柱/折/饼 + 右侧指标卡 | 效果对比 |
| `compare` | 双栏对照 | 旧/新、A/B |
| `grid` | 2–6 张卡片（2/3 列自动；3 张走 3 列单行） | 场景、能力 |
| `bullets` | 圆点清单（>5 条自动两栏） | 文字较多时 |
| `quote` | 深色金句页 | 打断节奏 |
| `conclusion` | 深色编号结论页 | 收尾 |

深/浅寄存器固定（封面/图表/金句/结论 = 深色，其余 = 浅色），自动形成「三明治」结构。

## Markdown 导入

点「导入 MD」，贴大纲 → 实时显示识别结果 → 导入覆盖。

````markdown
# 标题                      ← 封面主标题
> 副标题                    ← 封面副标题
汇报人: 内容工程组            ← 也可写 眉标/标签/收尾/主题

## 为什么值得做 {stats}      ← {type} 强制指定版式，可省略
- 82% | 视频占内容消费 | 只有 9% 被留存
- 6.5h | 人工整理耗时 | 转写+校对+分段

## 效果 {chart}
图表: 柱状                  ← 柱状 / 折线 / 饼图
标签: 转写,校对,分段,成稿
人工: 45,120,60,105
流水线: 4,18,3,6

## 五步流水线 {steps}
1. 抽取音轨 | 统一转 16kHz 单声道
2. 语音识别 | 词级时间戳

> 用户不会说你的算法不好，他只会说这软件卡。—— 一位流失用户
````

自动识别规则（没写 `{type}` 时）：
- 只有 `>` 引用 → 金句页
- 有序列表 ≥2 条 → 流程
- `名称: 数字,数字` ≥2 行 → 图表
- 每行都有 `|` 且 2–6 行 → 卡片网格
- 2–4 个以数字开头的条目 → 数据卡
- 其余 → 要点清单
- 同一页里的 `>` 引用会自动拆成独立金句页，不会被丢弃

## 模板取色（.pptx）

点「模板」上传一个 `.pptx`，自动提取：

| 提取 | 不提取 |
|---|---|
| 主题色板（dk1/dk2/lt1/lt2/accent1-6）→ 推导出 ink/paper/accent/各级文字色 | ❌ 版式与母版布局 |
| 主题字体（majorFont/minorFont） | ❌ 图片与占位符 |
| 页面尺寸（仅提示，输出固定 16:9） | ❌ 动画与备注 |

细节：`dk2` 优先作为主深色；`lt2` 优先作为纸底色（避免卡片与背景同白）；
若模板字体是**纯西文字体**，中文会自动回退微软雅黑，只让数字用该字体——否则 PowerPoint 会乱替换字形。

## 目录结构

```
ppt-studio/
├── server.js              # 极简 HTTP：静态资源 + /api/*（无框架）
├── lib/
│   ├── themes.js          # 5 套色板（深/浅双寄存器 + 3 强调色）
│   ├── skins.js           # 4 套版式皮肤（阴影/边框/圆角/反色/标题字号）
│   ├── slides.js          # 版式引擎：9 种页面原型
│   ├── deck.js            # 文本配置 → 结构化 deck → pptxgenjs
│   ├── template.js        # pptx 解包取色 + 字体提取
│   ├── preview.js         # 预览调度：Office 探测 → COM 或浏览器渲染（串行队列）
│   ├── html-deck.js       # 无 Office 路径：同一版式引擎 → HTML（截图/PDF 源）
│   ├── browser.js         # 定位本机 Chrome / Edge
│   └── presets.js         # 内置示例（也是字段格式说明书）
├── scripts/
│   ├── export.ps1         # 有 Office 时逐页导出 PNG + PDF（先探测 ProgID）
│   ├── ui-check.js        # UI 自检：自动点生成并截图
│   └── md-check.js        # Markdown 导入 + 模板取色端到端自检
├── public/                # 页面（原生 HTML/CSS/JS，无构建）
│   ├── markdown.js        # Markdown → deck 配置解析器
│   └── app.js             # 状态机 + 表单 + 模态框
└── data/<id>/             # 每次生成：deck.pptx / deck.pdf / png/
```

## API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/themes` | 色板 |
| GET | `/api/skins` | 皮肤 |
| GET | `/api/presets` | 内置示例 |
| POST | `/api/generate` | body = 页面状态，返回 `{count, slides[], pptx, pdf}` |
| POST | `/api/template` | body = `{name, data(Base64)}`，返回色板/字体/尺寸 |
| GET | `/files/<id>/...` | 生成产物 |

```bash
curl -s http://127.0.0.1:7788/api/generate -H "Content-Type: application/json" \
  -d '{"theme":"indigo","skin":"bold","title":"测试","slides":[{"type":"stats","title":"数字","items":"82% | 指标 | 说明"}]}'
```

`theme:"custom"` 时用 `themeTokens:{...palette}` 传入模板色板。

## 自检

```bash
node scripts/ui-check.js http://127.0.0.1:7788/ .shots/ui.png   # 表单 → 生成
node scripts/md-check.js                                        # MD 导入 → 换皮肤 → 生成 → 模板取色
```

两者都会输出：状态文案、缩略图数量、console 错误，并落截图到 `.shots/`。

## 依赖

| 依赖 | 用途 |
|---|---|
| `pptxgenjs` | 生成 pptx |
| `jszip` | 解包 pptx 读主题 |
| `puppeteer-core` + 本机 Chrome/Edge | 渲染预览图（无 Office 时的主路径；装了 Office 则走 COM） |
| 本机 PowerPoint 2016+ | 可选：用它渲染更接近真实放映的预览图（COM 自动化） |

## 已知边界

- **预览不依赖 Office**：没装 PowerPoint 时用 Chrome/Edge 无头渲染同一份版式（英寸坐标一致），截图即缩略图、`print-to-PDF` 即 PDF；字体度量与图表为近似，**pptx 仍是权威产物**。装了 Office 会优先走 COM。
- **字体**：默认中文 `Microsoft YaHei`、数字 `Georgia`；模板字体若缺中文会回退。
- **模板只取风格，不套版式**：要 1:1 复刻别人的版式，需要走 pptx skill 的 unpack/pack 编辑流程。
- **输出固定 16:9**：4:3 模板会被重新排版。
- **单实例串行**：COM 与无头浏览器都不适合并发，多人同时点会排队。
- **浏览器渲染的边界**：图表刻度/折线平滑、字距为近似绘制；没有 Chrome/Edge 时给可读错误，不会抛 COM 的 `REGDB_E_CLASSNOTREG`。
- **不做自由排版**：9 种原型，位置由引擎算；要像素级控制改 `lib/slides.js`。
