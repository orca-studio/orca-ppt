// 生成 bloom-contents 的样稿 index.html：node recipes/bloom-contents/build.mjs
// 花的几何、每页花开到多大、字都在这里，改样稿先改这里再跑一遍。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const r = (n) => Math.round(n);

// 花瓣：.s-petal.is-lens，边长 S 的正方形框，转 45° 后是一片长 S·√2、最宽 S·0.586 的柳叶，下面的尖是花心。
// 五片放在同一个框位置（尖都落在花心 tip 上），各自绕尖转：rotate = 45° + 张开的角度。
const S = 340;
const LEN = r(S * Math.SQRT2);   // 481：花瓣从花心到尖的长度
// 花瓣里不放自己的图，是一扇窗：<img data-fill="slide">（PowerPoint「幻灯片背景填充」），透出整页那张水彩在这个位置的那一块。
// 整页铺的是同一张图、上面压一层 90% 的白，所以花瓣里是鲜艳的、底上是淡的。

// 五片的身份（data-id）和叠放次序：两边最外的两片先画，中间那片压在最上面。
// spread 里按同样的次序写每片张开多少度（负的往左）。
const PETALS = [
  { id: 'petal-l2' },
  { id: 'petal-r2' },
  { id: 'petal-l1' },
  { id: 'petal-r1' },
  { id: 'petal-c' },
];
const BUD = [-12, 12, -6, 6, 0];          // 花苞：五片收拢，只露一点层次
const BLOOM = [-60, 60, -30, 30, 0];      // 盛开：原片的 -60 / -30 / 0 / 30 / 60
const FULL = [-75, 75, -38, 38, 0];       // 结尾：开到最大

// 目录四条：左右两栏，各两条。封面上它们等在画布外（同一个 data-id），翻到目录页飞进来。
const TOC = [
  { n: '01', t: 'Our Story', d: 'A small studio that follows the seasons.' },
  { n: '02', t: 'Workshops', d: 'Six weekends of hands-on floristry.' },
  { n: '03', t: 'Bouquets', d: 'What we arrange, month by month.' },
  { n: '04', t: 'Join Us', d: 'Dates, fees and how to sign up.' },
];
const COL = 380;                          // 一栏宽
const TOC_Y = [330, 640];                 // 每栏两条的 top
const TOC_X = { l: 150, r: 1920 - 150 - COL };
const OFF = { l: -COL - 120, r: 1920 + 120 };   // 封面上等在画布外的 left

const CHAPTERS = [
  { n: '01', t: 'Our Story', body: ['Founded in a former greenhouse, we arrange only what is in season.', 'Every class starts at the flower market at seven.'] },
  { n: '02', t: 'Workshops', body: ['Six weekend sessions, from hand-tied posies to large installations.', 'Groups of eight; tools and flowers included.'] },
  { n: '03', t: 'Seasonal Bouquets', body: ['Peonies in May, garden roses in June, dahlias through September.', 'Each bouquet follows what the growers bring in.'] },
  { n: '04', t: 'Join Us', body: ['The spring term opens in March and runs six weekends.', 'Sign up at the studio front desk.'] },
];

function flower(tip, spread, tilt = 0) {
  return PETALS.map((p, i) => `    <div class="s-petal is-lens" data-id="${p.id}" style="left:${tip.x - S}px; top:${tip.y - S}px; width:${S}px; height:${S}px; transform-origin:100% 100%; rotate:${45 + spread[i] + tilt}deg; --petal-line:var(--surface);">
      <img data-fill="slide" src="art/watercolor.webp" alt="">
    </div>`).join('\n');
}

const backdrop = `    <img data-id="wash" src="art/watercolor.webp" alt="" style="left:0px; top:0px; width:1920px; height:1080px; object-fit:cover;">
    <div data-id="veil" style="left:0px; top:0px; width:1920px; height:1080px; background:var(--surface); opacity:0.9;"></div>`;

// 目录的一条：一个 .s-group，序号、名字、一句说明在组里；右栏右对齐
function tocItem(i, onstage) {
  const it = TOC[i];
  const side = i < 2 ? 'l' : 'r';
  const x = onstage ? TOC_X[side] : OFF[side];
  const y = TOC_Y[i % 2];
  const align = side === 'r' ? ' text-align:right;' : '';
  const delay = onstage ? ` data-auto-animate-delay="${(0.35 + i * 0.08).toFixed(2)}"` : '';
  return `    <div class="s-group" data-id="toc-${it.n}"${delay} style="left:${x}px; top:${y}px; width:${COL}px; height:260px;">
      <p class="t-h1 t-accent" style="left:0px; top:0px; width:${COL}px;${align}">${it.n}</p>
      <p class="t-h2" style="left:0px; top:90px; width:${COL}px;${align}">${it.t}</p>
      <p class="t-body" style="left:0px; top:160px; width:${COL}px;${align}">${it.d}</p>
    </div>`;
}
const toc = (onstage) => TOC.map((_, i) => tocItem(i, onstage)).join('\n');

const d = (i) => `data-auto-animate-delay="${(0.7 + i * 0.08).toFixed(2)}"`;

const PAGES = [];

PAGES.push({
  note: '1　封面：五片收成花苞，大标题压在上面；目录四条等在画布左右两边外面',
  duration: 1.2,
  body: `${flower({ x: 960, y: 1000 }, BUD)}
    <p class="t-label t-accent" style="left:460px; top:196px; width:1000px; text-align:center;">FLORAL DESIGN · COURSE BOOK 2027</p>
    <p class="t-display" style="left:260px; top:250px; width:1400px; text-align:center;">Spring Atelier</p>
    <p class="t-body" style="left:260px; top:420px; width:1400px; text-align:center;">Seasonal flower arranging in a greenhouse studio</p>
${toc(false)}`,
});

PAGES.push({
  note: '2　目录：花苞开成一朵（-60 / -30 / 0 / 30 / 60），四条目录从两边飞进来',
  duration: 1.6,
  body: `${flower({ x: 960, y: 950 }, BLOOM)}
    <p class="t-h1" ${d(0)} style="left:660px; top:96px; width:600px; text-align:center;">Contents</p>
    <div class="s-accent" ${d(1)} style="left:930px; top:196px; width:60px; height:4px;"></div>
${toc(true)}`,
});

CHAPTERS.forEach((c, k) => {
  const lines = c.body.map((b, j) => `    <p class="t-body" ${d(j + 3)} style="left:1060px; top:${480 + j * 170}px; width:700px;">${b}</p>`).join('\n');
  PAGES.push({
    note: `${k + 3}　第 ${c.n} 章：花挪到左下${k ? `，整朵绕花心再顺时针转 8°（共 ${k * 8}°）` : '，开着不收'}；右栏换章名和两段话`,
    duration: 1.2,
    body: `${flower({ x: 540, y: 920 }, BLOOM, k * 8)}
    <p class="t-label t-dim" style="left:150px; top:96px;">SPRING ATELIER · 2027</p>
    <p class="t-display t-accent" ${d(0)} style="left:150px; top:170px;">${c.n}</p>
    <p class="t-label t-accent" ${d(1)} style="left:1060px; top:280px;">CHAPTER ${c.n}</p>
    <p class="t-h1" ${d(2)} style="left:1060px; top:326px;">${c.t}</p>
    <div class="s-accent" ${d(2)} style="left:1060px; top:430px; width:60px; height:4px;"></div>
${lines}`,
  });
});

PAGES.push({
  note: '7　结尾：花回到正中，开到最大（-75 / -38 / 0 / 38 / 75），上面一句收尾',
  duration: 1.4,
  body: `${flower({ x: 960, y: 960 }, FULL)}
    <p class="t-label t-accent" ${d(0)} style="left:460px; top:196px; width:1000px; text-align:center;">SEE YOU IN THE GARDEN</p>
    <p class="t-display" ${d(1)} style="left:260px; top:250px; width:1400px; text-align:center;">Thank You</p>
    <p class="t-body" ${d(2)} style="left:460px; top:430px; width:1000px; text-align:center;">Spring term opens in March · Spring Atelier</p>`,
});

const sections = PAGES.map((p, i) => `  <!-- ${p.note} -->
  <section data-auto-animate data-auto-animate-duration="${p.duration}" data-hold="3"${i === 0 ? ' data-page="cover"' : ''}>
${backdrop}
${p.body}
  </section>`).join('\n\n');

const html = `<!doctype html>
<html lang="en" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 花开目录</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/soft-editorial.css">
  <link rel="stylesheet" href="../../runtime/palettes/rosewater.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Soft Editorial，配色 rosewater，版式 standard）
样稿：一份花艺工作室「Spring Atelier」的课程册。水彩花卉图由 codex-imagegen 生成，文案是示意。
参考的做法：两个圆相交得到一片花瓣，水彩图「图片或纹理填充」进去，加白边、柔阴影；底图同一张水彩，盖一块透明度 10% 的白矩形；复制成五片，转 -60 / -30 / 0 / 30 / 60 拼成一朵花，四周放目录。
复制这一页，第一页把目录移到画布外、花瓣收成花苞、加大标题；第二页切换选平滑：花苞开成花，目录飞进来。
花瓣是五个 .s-petal.is-lens（data-id petal-l2 / r2 / l1 / r1 / c），框 ${S}×${S}、都放在同一个位置，行内 transform-origin: 100% 100%（下面的尖），
每页只改 left/top（花心挪到哪）和 rotate（45° + 张开的角度 + 整朵的倾角）。
1→2  关系：花苞开成花，目录从画外归位   手法：共享元素（五片绕花心张开；目录四组 data-id 从画外飞进来）
2→3  关系：目录进第一章                 手法：共享元素（整朵花挪到左下，开着不收）
3→4 … 5→6  关系：章接章                 手法：共享元素（花绕花心顺时针转 8°，一直往一个方向）
6→7  关系：收尾                         手法：共享元素（花回到正中，开到最大）
字不做共享元素：旧的淡出，新的 0.7 秒起依次浮上来；章节页左上角一行页眉每页一样，原地不动。
-->
<div class="slides">

${sections}

</div>
</div>
<script src="../../node_modules/reveal.js/dist/reveal.js"></script>
<script src="../../node_modules/gsap/dist/gsap.min.js"></script>
<script src="../../runtime/engine.js"></script>
</body>
</html>
`;

writeFileSync(join(here, 'index.html'), html);
console.log('wrote', join(here, 'index.html'));
