// 生成 fly-in 的样稿 index.html：node recipes/fly-in/build.mjs
// 四块菱形的几何、飞入的方向和时长、每页的字都在这里，改样稿先改这里再跑一遍。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// 四块拼一个大菱形：大菱形中心 (cx, cy)、半对角线 R。每块是半对角线 h 的小菱形，
// 中心离大菱形中心 d（上下左右四个方向），斜向相邻两块之间的缝宽 = (d − h)·√2。
// 原片缝约 12px：d − h = 9。
const GAP = 9;
const tiles = (cx, cy, R) => {
  const h = (R - GAP) / 2, d = (R + GAP) / 2;
  return {
    up: { x: cx, y: cy - d, h },
    left: { x: cx - d, y: cy, h },
    right: { x: cx + d, y: cy, h },
    down: { x: cx, y: cy + d, h },
  };
};

// 原片的飞入：每块从自己那一侧飞进来，持续时间各不一样，都带「弹跳结束 0.6 秒」。
// 左 1.0、右 1.1、上 1.2、下 1.3（原片调持续时间那一步屏幕上标的数），同时开始 —— 先到的先弹，四块错着落定。
const FLY = { left: 1.0, right: 1.1, up: 1.2, down: 1.3 };
const BOUNCE = 0.6;
const LAND = Math.max(...Object.values(FLY)); // 最后一块落定
// 右侧文字在四块落定后约 0.3 秒「淡化」进来：三条几乎一起，上面那条领先一点（原片每条只错 0.1 秒左右）
const FADE_AT = LAND + 0.3, FADE_STEP = 0.12, FADE_DUR = 0.5;

const r = (n) => Math.round(n);
const facet = (dir, t, img, base) =>
  `    <div class="s-facet" data-anim="fly ${dir} ${FLY[dir]}s bounce ${BOUNCE}s @${base}" style="left:${r(t.x - t.h)}px; top:${r(t.y - t.h)}px; width:${r(2 * t.h)}px; height:${r(2 * t.h)}px; background-image:url(art/${img}.webp);"></div>`;

const cluster = (c, imgs, base = 0) => {
  const t = tiles(c.x, c.y, c.R);
  return ['up', 'left', 'right', 'down'].map((dir) => facet(dir, t[dir], imgs[dir], base)).join('\n');
};

// 小图标：96 的 viewBox 画成 56×56，一个最多 3 条线
const ICONS = {
  site: ['<circle class="l-text" cx="48" cy="48" r="34"/>', '<path class="l-text" d="M48 22 L58 48 L48 74 L38 48 Z"/>'],
  model: ['<path class="l-text" d="M48 14 L80 30 V66 L48 82 L16 66 V30 Z"/>', '<path class="l-text" d="M16 30 L48 46 L80 30"/>', '<path class="l-text" d="M48 46 V82"/>'],
  layers: ['<path class="l-text" d="M48 16 L84 34 L48 52 L12 34 Z"/>', '<path class="l-text" d="M12 52 L48 70 L84 52"/>', '<path class="l-text" d="M12 68 L48 86 L84 68"/>'],
  pin: ['<path class="l-text" d="M48 86 C48 86 20 58 20 38 A28 28 0 0 1 76 38 C76 58 48 86 48 86 Z"/>', '<circle class="l-text" cx="48" cy="38" r="10"/>'],
  area: ['<path class="l-text" d="M16 16 H80 V80 H16 Z"/>', '<path class="l-text" d="M16 44 H44 V16"/>'],
  sun: ['<circle class="l-text" cx="48" cy="48" r="16"/>', '<path class="l-text" d="M48 10 V20 M48 76 V86 M10 48 H20 M76 48 H86 M21 21 L28 28 M68 68 L75 75 M21 75 L28 68 M68 28 L75 21"/>'],
  tree: ['<path class="l-text" d="M48 12 L76 54 H20 Z"/>', '<path class="l-text" d="M48 54 V84"/>'],
  book: ['<path class="l-text" d="M12 22 H38 A10 10 0 0 1 48 32 V82 A10 10 0 0 0 38 72 H12 Z"/>', '<path class="l-text" d="M84 22 H58 A10 10 0 0 0 48 32 V82 A10 10 0 0 1 58 72 H84 Z"/>'],
  brick: ['<path class="l-text" d="M12 22 H84 V74 H12 Z"/>', '<path class="l-text" d="M12 48 H84"/>', '<path class="l-text" d="M40 22 V48 M60 48 V74"/>'],
};
const icon = (name, x, y, anim) =>
  `    <svg viewBox="0 0 96 96"${anim} style="left:${x}px; top:${y}px; width:56px; height:56px;">${ICONS[name].join('')}</svg>`;

// 一条要点：图标 + 小标题 + 一两行正文，整条一起淡入
const item = (it, x, y, w, i) => {
  const anim = ` data-anim="fade ${FADE_DUR}s @${(FADE_AT + i * FADE_STEP).toFixed(1)}"`;
  return [
    icon(it.icon, x, y + 4, anim),
    `    <p class="t-h2"${anim} style="left:${x + 88}px; top:${y}px;">${it.title}</p>`,
    `    <p class="t-body"${anim} style="left:${x + 88}px; top:${y + 72}px; width:${w}px;">${it.body}</p>`,
  ].join('\n');
};

// 左边的大标题：三行 h1，下面一道柠檬黄短线（原片的「浩浩乎如冯虚御风」那一组）
const bigTitle = (lines, x, y) => [
  `    <p class="t-h1" style="left:${x}px; top:${y}px;">${lines.join('<br>')}</p>`,
  `    <div class="s-accent" style="left:${x}px; top:${y + lines.length * 80 + 28}px; width:120px; height:8px;"></div>`,
].join('\n');

// 原片版式：标题在左，大菱形居中，三条要点在右边顺着菱形的右上、右下两条斜边排成一个「>」
const original = (p) => {
  const c = { x: 860, y: 540, R: 360 };
  return [
    bigTitle(p.title, 120, 400),
    cluster(c, p.imgs),
    item(p.items[0], 1120, 170, 560, 0),
    item(p.items[1], 1320, 450, 380, 1),
    item(p.items[2], 1120, 730, 560, 2),
  ].join('\n');
};

const PAGES = [
  {
    note: '1　封面：四块菱形拼在右边，各从自己那一侧弹跳飞入；左边事务所名不动，副标题在四块落定后淡入',
    html: () => {
      const c = { x: 1340, y: 540, R: 420 };
      const sub = ` data-anim="fade ${FADE_DUR}s @${FADE_AT.toFixed(1)}"`;
      return [
        `    <p class="t-label t-dim" style="left:120px; top:330px;">MOUNTAIN &amp; LIGHT ARCHITECTS</p>`,
        `    <p class="t-display" style="left:120px; top:390px;">山与光</p>`,
        `    <div class="s-accent" style="left:120px; top:590px; width:120px; height:8px;"></div>`,
        `    <p class="t-h2"${sub} style="left:120px; top:640px;">建筑事务所作品集</p>`,
        `    <p class="t-label t-accent"${sub} style="left:120px; top:730px;">2020 – 2026</p>`,
        cluster(c, { up: 'cliff-ext', left: 'tea-ext', right: 'lib-ext', down: 'lib-court' }),
      ].join('\n');
    },
  },
  {
    note: '2　关于我们：原片版式 —— 标题在左，大菱形居中，三条做法在右边顺着斜边排开、逐条淡入',
    html: () => original({
      title: ['先读场地', '再画房子'],
      imgs: { up: 'studio-desk', left: 'studio-sketch', right: 'studio-material', down: 'studio-model' },
      items: [
        { icon: 'site', title: '读场地', body: '每个项目先在现场住三天，<br>看光、看风、看人怎么走。' },
        { icon: 'model', title: '做模型', body: '草图之后马上<br>做实体模型，<br>拿在手里转着看。' },
        { icon: 'layers', title: '选材料', body: '只用两三种材料，<br>让它们自己慢慢老去。' },
      ],
    }),
  },
  {
    note: '3　项目一：原片第二种入场 —— 圆形图从上面掉下来、落地弹一下；后面压暗的宽照片带、左边竖排标题、右边两条从上往下擦出来',
    html: () => {
      // 圆在 0.4 秒落地：落地那一刻标题和两条要点一起「擦除 · 自顶部」，一行一行往下露；后面的照片带淡入
      const wipe = ` data-anim="wipe up .4s @.4"`;
      return [
        `    <div class="s-group" data-anim="fade .4s @.4" style="left:290px; top:280px; width:1340px; height:420px;"><img src="art/cliff-hall.webp" alt="" style="left:0px; top:0px; width:1340px; height:420px; object-fit:cover; opacity:0.22;"></div>`,
        `    <div class="s-facet is-round" data-anim="fly up .8s bounce .4s @0" style="left:690px; top:255px; width:540px; height:540px; background-image:url(art/cliff-terrace.webp);"></div>`,
        `    <p class="t-label t-accent"${wipe} style="left:420px; top:330px;">PROJECT 01</p>`,
        `    <p class="t-h1"${wipe} style="left:420px; top:380px;">悬在<br>海上的<br>美术馆</p>`,
        `    <p class="t-h2"${wipe} style="left:1270px; top:320px;">#01. 东海海岬</p>`,
        `    <p class="t-body"${wipe} style="left:1270px; top:392px; width:380px;">悬挑在礁石上方，<br>展厅朝向开阔的海面。</p>`,
        `    <p class="t-h2"${wipe} style="left:1270px; top:520px;">#02. 清水混凝土</p>`,
        `    <p class="t-body"${wipe} style="left:1270px; top:592px; width:380px;">木模板浇筑，<br>留下每一块板的纹理。</p>`,
      ].join('\n');
    },
  },
  {
    note: '4　项目二：原片第三种入场 —— 竖图从左边滑进来停住，黄框横着从宽「压缩」到位，图上的标题、右边的字和后面压暗的照片淡入',
    html: () => [
      // 淡入写在外面一层：fade 会把元素自己的 opacity 推到 1，压暗的那张图要套一层组
      `    <div class="s-group" data-anim="fade .4s @.1" style="left:960px; top:315px; width:645px; height:420px;"><img src="art/tea-room.webp" alt="" style="left:0px; top:0px; width:645px; height:420px; object-fit:cover; opacity:0.22;"></div>`,
      `    <div class="s-facet is-rect" data-anim="fly left 1.1s @0" style="left:490px; top:246px; width:470px; height:554px; background-image:url(art/tea-ext.webp);"></div>`,
      `    <div class="s-frame" data-anim="compress .7s @.5" style="left:848px; top:362px; width:330px; height:330px;"></div>`,
      // 竖图停稳前，图上的标题很快地「淡化」出来；黄框收完后，右边的字「擦除 · 自顶部」一行一行出来
      `    <p class="t-h1" data-anim="fade .2s @.75" style="left:540px; top:300px;">杉林里<br>的一间<br>茶室</p>`,
      `    <p class="t-label t-accent" data-anim="wipe up .5s @1" style="left:1015px; top:400px;">PROJECT 02 · 86 ㎡</p>`,
      `    <p class="t-body" data-anim="wipe up .5s @1.1" style="left:1015px; top:450px; width:520px;">一棵树没砍，<br>房子在树之间找位置，<br>屋檐的木构不用一颗钉子。</p>`,
    ].join('\n'),
  },
  {
    note: '5　项目三：回到原片版式，旧厂房改的图书馆',
    html: () => original({
      title: ['旧厂房里', '的图书馆'],
      imgs: { up: 'lib-ext', left: 'lib-court', right: 'lib-hall', down: 'lib-stair' },
      items: [
        { icon: 'brick', title: '留下红砖', body: '六十年的砖墙一块不拆，<br>新加的部分只用钢和玻璃。' },
        { icon: 'book', title: '十二万册', body: '桁架下是阅览大厅，<br>书架顺着<br>旧柱网排开。' },
        { icon: 'sun', title: '引进天光', body: '原来的高侧窗全部打开，<br>白天不用开灯。' },
      ],
    }),
  },
  {
    note: '6　结尾：大菱形居中、小一号，四块各取一个项目的一张；落定后下面的字淡入',
    html: () => {
      const c = { x: 960, y: 450, R: 320 };
      const sub = (i) => ` data-anim="fade ${FADE_DUR}s @${(FADE_AT + i * FADE_STEP).toFixed(1)}"`;
      return [
        cluster(c, { up: 'cliff-stair', left: 'tea-path', right: 'lib-hall', down: 'tea-joint' }),
        `    <p class="t-h1"${sub(0)} style="left:560px; top:820px; width:800px; text-align:center;">谢谢观看</p>`,
        `    <p class="t-label t-accent"${sub(1)} style="left:560px; top:930px; width:800px; text-align:center;">MOUNTAIN &amp; LIGHT ARCHITECTS</p>`,
      ].join('\n');
    },
  },
];

const HOLD = Math.ceil(FADE_AT + 2 * FADE_STEP + FADE_DUR + 0.8);

const sections = PAGES.map((p, i) => `  <!-- ${p.note} -->
  <section data-hold="${HOLD}"${i === 0 ? ' data-page="cover"' : ' data-st="push" data-st-direction="up"'}>
${p.html()}
  </section>`).join('\n\n');

const html = `<!doctype html>
<html lang="zh-CN" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>山与光建筑事务所 · 作品集</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/clearing.css">
  <link rel="stylesheet" href="../../runtime/palettes/harbor.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Clearing，配色 harbor，版式 standard）
参考：抖音 @RonniePPT《飞入动画》。
做法照原片：菱形和图片「合并形状 → 相交」裁成菱形图块，加白色细线和向内的阴影（.s-facet）；四块拼成一个大菱形，缝宽一致。
翻页是「推入」（data-st="push"，旧页往上走、新页从下面推上来，0.7 秒），推完后页内入场。
菱形页：四块各从自己那一侧「飞入」，持续 左 1.0 / 右 1.1 / 上 1.2 / 下 1.3 秒，都带「弹跳结束 0.6 秒」，
同时开始、错着落定（data-anim="fly left 1s bounce .6s"）；落定后右侧三条几乎一起「淡化」进来，标题随页面推进来、不加动画。
大菱形中心 (cx, cy)、半对角线 R：每块半对角线 h = (R − 9)/2，中心离大菱形中心 d = (R + 9)/2，缝约 12。
原片一共演示三种入场，样稿都用上：
  菱形四宫格（1、2、5、6 页）：四块各从一侧弹跳飞入，右侧文字逐条淡化；
  圆形图（3 页）：圆从上面飞入、弹跳结束 0.4 秒，落地时标题和要点「擦除 · 自顶部」，后面的宽照片带淡化；
  竖图 + 黄框（4 页）：竖图从左飞入减速停住，图上标题快速淡化，黄框「压缩」到位，右边的字「擦除 · 自顶部」。
1 封面菱形在右 → 2 原片版式（关于我们）→ 3 圆形图 → 4 竖图 + 黄框 → 5 原片版式 → 6 居中收尾。
1→2 … 5→6  关系：换一个项目，同一套手法换一种排法            手法：推入 + 页内弹跳飞入 / 擦除 / 压缩 + 文字淡化 / 擦除
示例内容：事务所、项目和数字都是虚构的占位，照片是 codex-imagegen 生成的。
由 build.mjs 生成，改样稿先改 build.mjs。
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
console.log(`wrote index.html · ${PAGES.length} pages · hold ${HOLD}s`);
