// Markdown 导入 + 模板取色 的端到端自检
const puppeteer = require("puppeteer-core");
const fs = require("fs");

const URL = process.argv[2] || "http://127.0.0.1:7788/";
const MD = `# 用页面做 PPT
> 从填表到成品的一次流程验证
汇报人: 内容工程组
收尾: 谢谢

## 为什么需要它 {stats}
- 82% | 视频占内容消费时长 | 只有 9% 被结构化留存
- 6.5h | 人工整理一条访谈 | 转写+校对+分段+成稿
- 12min | 流水线目标耗时 | 人只做最后审核

## 五步流水线 {steps}
每一步都能单独重跑，失败只回滚单步
1. 抽取音轨 | 统一转 16kHz 单声道
2. 语音识别 | 词级时间戳 + 说话人分离
3. 时间轴对齐 | 映射回字幕行
4. 语义分块 | 按话题切段
5. 生成笔记 | 摘要 + 要点 + 时间码

## 效果对比 {chart}
图表: 柱状
标签: 转写,校对,分段,成稿
人工: 45,120,60,105
流水线: 4,18,3,6

## 四个场景 {grid}
- 会议纪要 | 按发言人聚合，决议单独成块
- 课程切片 | 按知识点切段
- 客服质检 | 只复核被标记的 12%
- 内容检索 | 时间码写进向量库

> 用户不会说你的算法不好，他只会说这软件卡。—— 一位流失用户

## 三个结论 {conclusion}
- 确定性来自可观测 | 拆成可观察的步骤，比换更强模型更划算
- 时间码是资产 | 每句话都能跳转，下游只剩排版问题
- 人只做判断 | 流水线负责一致性，人负责取舍
`;

const CHROME = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => fs.existsSync(p));

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto(URL, { waitUntil: "networkidle2" });

  // 1. 导入 Markdown
  await page.click("#btnMd");
  await page.waitForSelector("#modalBody textarea");
  await page.type("#modalBody textarea", MD);
  await new Promise((r) => setTimeout(r, 300));
  const summary = await page.$eval("#modalBody pre", (el) => el.textContent);
  await page.screenshot({ path: ".shots/md-modal.png" });
  await page.click("#modalOk");

  // 2. 切皮肤
  await page.evaluate(() => {
    const skins = [...document.querySelectorAll(".skin")];
    const soft = skins.find((s) => s.textContent.includes("柔和"));
    if (soft) soft.click();
  });

  // 3. 生成
  await page.click("#btnGen");
  await page.waitForFunction(() => document.querySelectorAll(".thumb img").length > 0, { timeout: 120000 });
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: ".shots/md-result.png" });

  const info = await page.evaluate(() => ({
    status: document.querySelector("#status").textContent,
    thumbs: document.querySelectorAll(".thumb").length,
    blocks: document.querySelectorAll(".block").length,
    title: document.querySelector('[data-k="title"]').value,
  }));

  // 4. 模板取色（上传 pptx）
  let tplInfo = "";
  const demo = "D:/PI/subtitle/ppt-test/demo.pptx";
  if (fs.existsSync(demo)) {
    const input = await page.$("#tplFile");
    await input.uploadFile(demo);
    await page.waitForFunction(
      () => !document.querySelector("#modal").classList.contains("hidden") &&
            document.querySelector("#modalTitle").textContent.includes("模板"),
      { timeout: 60000 }
    );
    tplInfo = await page.$eval("#modalBody pre", (el) => el.textContent);
    await page.screenshot({ path: ".shots/tpl-modal.png" });
    await page.click("#modalOk");
  }

  console.log(JSON.stringify({ summary, info, tplInfo, errors }, null, 1));
  await browser.close();
})().catch((e) => {
  console.error("md-check failed:", e.message);
  process.exit(1);
});
