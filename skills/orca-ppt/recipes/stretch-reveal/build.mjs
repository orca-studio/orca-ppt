// 同款 stretch-reveal 的样稿生成器：node recipes/stretch-reveal/build.mjs 重写同目录的 index.html。
// 四栏是四个 .s-group（竖条 + 竖排章名 + 藏在条后面的照片），每页只改组的 left / width。
// 照片画在组自己的背景上：从条的右边起，固定 1000 宽（按像素，不随组变）。
// 组写 data-flip：前后两页内容一样就不翻，引擎直接补间 left / width（不用 transform 缩放），
// 组拉宽，照片就从竖条右边一截截露出来，不变形。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DECK = path.dirname(fileURLToPath(import.meta.url));

// ---------- 几何 ----------
const TOP = 260;      // 竖条上边
const H = 560;        // 竖条高
const BAR = 140;      // 竖条宽，整份不变
const GAP = 40;       // 栏间距
const PHOTO = 1000;   // 展开时露出的照片宽：4 × 140 + 3 × 40 + 1000 = 1680，正好铺满安全区
const LEFT = 120;
const D = 1.2;        // 展开那栏一次横跨上千像素：位移超过半屏，按规范写 1.2 秒

const CH = [
  { num: "壹", photo: "grassland", place: "那拉提草原", line: "雪山压在草原尽头，马群沿着河湾慢慢吃草。" },
  { num: "贰", photo: "terraces", place: "元阳梯田", line: "清早的雾还没散，一层层水田接住了光。" },
  { num: "叁", photo: "river", place: "漓江", line: "竹筏顺水漂下去，两岸的山一座接一座。" },
  { num: "肆", photo: "forest", place: "雾中松林", line: "最后一天进山，松林泡在雾里，很安静。" },
];

// 每页四栏的 [left, width]：open = 展开第几栏（0 = 不展开），ending = 四栏等宽、各露一截照片
function layout(open, ending = false) {
  if (ending) {
    const w = (1680 - 3 * GAP) / 4;
    return CH.map((_, i) => [LEFT + i * (w + GAP), w]);
  }
  if (!open) {
    const total = 4 * BAR + 3 * GAP;
    const x0 = (1920 - total) / 2;
    return CH.map((_, i) => [x0 + i * (BAR + GAP), BAR]);
  }
  let x = LEFT;
  return CH.map((_, i) => {
    const w = i + 1 === open ? BAR + PHOTO : BAR;
    const r = [x, w];
    x += w + GAP;
    return r;
  });
}

const col = (c, i, [x, w]) => `    <div class="s-group" data-flip="col-${i + 1}" data-duration="${D}" style="left:${x}px; top:${TOP}px; width:${w}px; height:${H}px; background:url(art/${c.photo}.webp) ${BAR}px 50% / ${PHOTO}px auto no-repeat;">
      <div class="s-surface" style="left:0px; top:0px; width:${BAR}px; height:${H}px; border-radius:0;"></div>
      <p class="t-h2 t-on-surface" style="left:0px; top:${(H - 174) / 2}px; width:${BAR}px; text-align:center; line-height:1.2;">第<br>${c.num}<br>章</p>
    </div>`;

const header = `    <p class="t-h1" style="left:120px; top:84px; width:1680px; text-align:center; letter-spacing:0.04em;">TRAVEL JOURNAL</p>
    <div class="s-surface" style="left:920px; top:180px; width:80px; height:4px; border-radius:0;"></div>
    <p class="t-label t-dim" style="left:120px; top:204px; width:1680px; text-align:center;">四个地方，一段会一直记得的路</p>`;

function page({ note, attrs = "", open = 0, ending = false, extra = "" }) {
  const cols = layout(open, ending).map((g, i) => col(CH[i], i, g)).join("\n");
  return `  <!-- ${note} -->
  <section data-auto-animate data-auto-animate-duration="${D}"${attrs}>
${header}
${cols}
${extra}
  </section>`;
}

// 展开那栏下面的地名和一句话：等照片拉开再上浮
const caption = (k) => {
  const [x] = layout(k)[k - 1];
  const c = CH[k - 1];
  return `    <p class="t-h2" data-auto-animate-delay="0.8" style="left:${x + BAR}px; top:852px; width:${PHOTO}px;">${c.place}</p>
    <p class="t-body" data-auto-animate-delay="0.9" style="left:${x + BAR}px; top:920px; width:${PHOTO}px;">${c.line}</p>`;
};

const pages = [
  page({
    note: "1　封面：四根竖条居中排开，照片都藏在各自的条后面（组只有条那么宽）",
    attrs: ` data-hold="2.5" data-page="cover"`,
    extra: `    <p class="t-label t-dim" style="left:120px; top:872px; width:1680px; text-align:center;">旅行手记 · 2026 春</p>`,
  }),
  ...CH.map((c, i) => page({
    note: `${i + 2}　第${c.num}章：第 ${i + 1} 栏拉宽，${c.place}的照片从条的右边拉出来；${i ? "上一栏收回成条，" : ""}后面的栏被推到右边`,
    attrs: ` data-hold="3"`,
    open: i + 1,
    extra: caption(i + 1),
  })),
  page({
    note: "6　结尾：四栏一起拉开成等宽，每栏都露出一截自己的照片",
    attrs: ` data-hold="3"`,
    ending: true,
    extra: `    <p class="t-h2" data-auto-animate-delay="0.8" style="left:120px; top:852px; width:1680px; text-align:center;">谢谢观看</p>
    <p class="t-body" data-auto-animate-delay="0.9" style="left:120px; top:920px; width:1680px; text-align:center;">下一段路，再一起出发。</p>`,
  }),
];

const html = `<!doctype html>
<html lang="zh-CN" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 拉伸展开</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/clearing.css">
  <link rel="stylesheet" href="../../runtime/palettes/meadow.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Clearing，配色 meadow，版式 standard）
参考：抖音 @感觉鹿PPT《PPT超简单实用的拉伸切换动画！》。
做法照原片：四根深绿竖条写竖排章名，每根条后面藏着一张照片；讲到哪一章，那张照片从条的右边拉宽，后面的条被推开。
每栏是一个 .s-group（条 + 章名），照片画在组的背景上、从条的右边起、按像素定宽；组写 data-flip，每页只改组的 left / width，
引擎直接补间宽度，组的边把照片一截截裁出来，照片本身不缩放（原片是把照片压扁再拉回去）。
1→2  关系：讲第一章，第 1 栏拉宽露出照片，其余三栏推到右边          手法：翻面（内容不变，只补间位置和宽度）
2→3 … 4→5  关系：上一栏收回成条，下一栏拉宽                        手法：同上，四栏同时动，不错开
5→6  关系：讲完了，四栏一起拉成等宽，各露一截照片                    手法：同上
地名和一句话是新元素，等照片拉开（0.8 秒）再上浮。
示例内容：一份旅行手记，四个地方，照片是生成的示意图。
-->
<div class="slides">

${pages.join("\n\n")}

</div>
</div>
<script src="../../node_modules/reveal.js/dist/reveal.js"></script>
<script src="../../node_modules/gsap/dist/gsap.min.js"></script>
<script src="../../runtime/engine.js"></script>
</body>
</html>
`;

fs.writeFileSync(path.join(DECK, "index.html"), html);
console.log("wrote", path.join(DECK, "index.html"));
