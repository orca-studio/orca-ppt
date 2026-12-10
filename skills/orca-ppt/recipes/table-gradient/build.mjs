// 生成 table-gradient 的样稿 index.html：node recipes/table-gradient/build.mjs
// 每页的表格（位置、方向、格数、颜色）和字都在这里，改样稿先改这里再跑一遍。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// 一张表格渐变：side 是实的那一头（left / right 是一行 N 列的竖条，top / bottom 是 N 行一列的横条）。
// 原片的规则：实的那一格透明度 0，往透明那头每格加 10%，最后一格 90% —— 十格正好走完。
// 擦除从实的那一头擦起：先盖住放字的地方，再往照片那边淡开。
function strips({ side, x, y, w, h, n = 10, color }) {
  const alpha = Array.from({ length: n }, (_, i) => +(1 - i / n).toFixed(2)); // 1, 0.9 … 0.1
  const vertical = side === 'left' || side === 'right';
  const order = side === 'right' || side === 'bottom' ? [...alpha].reverse() : alpha;
  const td = (a, extra = '') => `<td style="opacity:${a};${extra}"></td>`;
  const body = vertical
    ? `<tr>${order.map((a) => td(a)).join('')}</tr>`
    : order.map((a) => `<tr>${td(a, ` height:${h / n}px;`)}</tr>`).join('');
  const wipe = { left: 'left', right: 'right', top: 'up', bottom: 'down' }[side];
  const strip = color ? ` --strip:var(${color});` : '';
  return `    <table class="s-strips" data-anim="wipe ${wipe} .9s" style="left:${x}px; top:${y}px; width:${w}px; height:${h}px;${strip}">${body}</table>`;
}

// 字：标签、短线、大标题、正文，从 top 往下排。on 是字压在什么上（深色表格写 surface）
function words({ x, top, width, label, title, body, on, align = 'left' }) {
  const lines = (title.match(/<br>/g) || []).length + 1;
  const tone = on === 'surface' ? ' t-on-surface' : '';
  const dim = on === 'surface' ? ' t-on-surface' : ' t-dim';
  const ta = align === 'left' ? '' : ` text-align:${align};`;
  const dashX = align === 'right' ? x + width - 120 : x;
  // 一页只用一种入场：字也是擦除，从字对齐的那一边擦起，跟在表格后面依次出来
  const from = align === 'right' ? 'right' : 'left';
  const titleTop = top + 64;
  const bodyTop = titleTop + lines * 148 + 40;
  return [
    `    <p class="t-label${dim}" data-anim="wipe ${from} .6s @.6" style="left:${x}px; top:${top}px; width:${width}px;${ta}">${label}</p>`,
    `    <div class="s-accent" data-anim="wipe ${from} .4s @.75" style="left:${dashX}px; top:${top + 44}px; width:120px; height:5px;"></div>`,
    `    <p class="t-display${tone}" data-anim="wipe ${from} .7s @.85" style="left:${x}px; top:${titleTop}px; width:${width}px;${ta}">${title}</p>`,
    `    <p class="t-body${tone}" data-anim="wipe ${from} .7s @1.1" style="left:${x}px; top:${bodyTop}px; width:${width}px;${ta}">${body}</p>`,
  ].join('\n');
}

const PAGES = [
  {
    note: '1　封面：原片的样子。花田背影，左边 1 行 10 列的白表格，实的一头在左，字压在上面',
    photo: 'meadow', cover: true,
    table: { side: 'left', x: 0, y: 0, w: 1120, h: 1080 },
    text: { x: 140, top: 250, width: 620, label: 'Summer Journal · 2026', title: 'HOLIDAY<br>TIME',
      body: 'It was a slow and sunny holiday. I wandered the fields all day, and in the evening we shared a candlelit dinner and a little wine.' },
  },
  {
    note: '2　海边：整张表格翻到右边，实的一头在右，人在左边',
    photo: 'seaside',
    table: { side: 'right', x: 880, y: 0, w: 1040, h: 1080 },
    text: { x: 1160, top: 250, width: 620, align: 'right', label: '02 · The Coast', title: 'SALT<br>&amp; SUN',
      body: 'Mornings began at the waterline: bare feet, warm sand, and a sea so clear you could count the pebbles.' },
  },
  {
    note: '3　草地：原片结尾的变体，格子换成暖棕（--strip: --surface），字换浅色',
    photo: 'grass',
    table: { side: 'right', x: 840, y: 0, w: 1080, h: 1080, color: '--surface' },
    text: { x: 1160, top: 250, width: 620, align: 'right', on: 'surface', label: '03 · The Prairie', title: 'QUIET<br>DAYS',
      body: 'Long grass, a felt hat and nowhere to be. Some afternoons are only for looking out.' },
  },
  {
    note: '4　麦田：表格转成 10 行 1 列的横条，实的一头在下，字排成底下一条',
    photo: 'wheat',
    table: { side: 'bottom', x: 0, y: 480, w: 1920, h: 600 },
    text: { x: 140, top: 700, width: 1640, label: '04 · The Farm', title: 'GOLDEN HOUR',
      body: 'By six in the evening the wheat turned to honey. We walked until the light ran out.' },
  },
  {
    note: '5　湖边：横条翻到上面，实的一头在上，天空那一截放字',
    photo: 'pier',
    table: { side: 'top', x: 0, y: 0, w: 1920, h: 600 },
    text: { x: 140, top: 90, width: 1640, label: '05 · The Lake', title: 'STILL WATER',
      body: 'A wooden pier, cold green water, and the mountains hanging upside down in it.' },
  },
  {
    note: '6　结尾：表格拉满整页宽，右边几格淡到只剩一层薄纱，竖条本身成了装饰',
    photo: 'sunset',
    table: { side: 'left', x: 0, y: 0, w: 1920, h: 1080 },
    text: { x: 140, top: 250, width: 900, label: 'Summer Journal · The End', title: 'SEE YOU<br>NEXT SUMMER',
      body: 'Thanks for coming along. Pack light, stay curious.' },
  },
];

const sections = PAGES.map((p) => `  <!-- ${p.note} -->
  <section data-hold="11"${p.cover ? ' data-page="cover"' : ''}>
    <img src="art/${p.photo}.webp" alt="" data-anim="grow 110% 10s" style="left:0px; top:0px; width:1920px; height:1080px; object-fit:cover;">
${strips(p.table)}
${words(p.text.on ? p.text : { ...p.text, on: p.table.color ? 'surface' : null })}
  </section>`).join('\n\n');

const html = `<!doctype html>
<html lang="en" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 表格渐变</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/holiday.css">
  <link rel="stylesheet" href="../../runtime/palettes/linen.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Holiday，配色 linen，版式 standard）
参考：抖音 @感觉鹿PPT《PPT创意表格渐变，太高级了！》。
做法照原片：满版照片上插一张 1 行 10 列的表格，无边框、填白，上下拉满画布、宽度盖住放字的那一半；
最右一格透明度 90%，往左每格减 10（80、70 … 0），左边实白、右边透明，分段的竖条渐变；字置于顶层压在实的那一头。
这里是 .s-strips：真的 <table>，每格的 opacity 写在 <td> 上，导出 PPTX 也是真表格、每格自己的透明度。
每页换一张照片、换一种摆法：左竖条 → 右竖条 → 暖棕右竖条 → 底横条 → 顶横条 → 整页宽。
1→2 … 5→6  关系：同一本手记翻到下一处，同一个手法换一种摆法   手法：直切 + 页内入场
页内：照片缓慢放大（grow 110% 10s）；表格从实的那一头擦出来（wipe .9s），标签、短线、标题、正文跟着依次擦出来 —— 入场只用擦除一种。
示例内容：文案是示意，照片是 codex-imagegen 生成的。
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
