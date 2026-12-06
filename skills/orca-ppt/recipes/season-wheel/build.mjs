// 生成 season-wheel 的样稿 index.html：node recipes/season-wheel/build.mjs
// 转盘的几何、每页的角度和字都在这里，改样稿先改这里再跑一遍。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

// 转盘：圆心钉在画布左上角 (0, 0)，半径 R。盒子是 2R 的正方形，只改 rotate。
const R = 1100;
// 四个象限放四张照片。每张预先反着转好：转盘转到 turn 度时，这一格落在右下角（画面里唯一露出来的那格），照片正好是正的。
const QUADS = [
  { key: 'spring', left: R, top: R, turn: 0 },     // 右下
  { key: 'summer', left: R, top: 0, turn: 90 },    // 右上：顺时针转 90° 落到右下
  { key: 'autumn', left: 0, top: 0, turn: 180 },   // 左上
  { key: 'winter', left: 0, top: R, turn: 270 },   // 左下
];

const PAGES = [
  {
    note: '1　封面：转盘停在 -90°，露出左下那格的冬景（冬尽），右边写园名和总题',
    rotate: -90, cover: true, hold: 3,
    label: 'TINGYUN GARDEN · 江南', title: '一园四时',
    tags: [],
    body: ['粉墙黛瓦，一方池水，一座九曲桥。', '同一座园子，春夏秋冬各是一副模样。'],
    foot: '停云园 · 四季游览手册',
  },
  {
    note: '2　春：转盘顺时针转 90°，春景从画面上方转下来',
    rotate: 0, hold: 3,
    label: 'CHUN · 三月至五月', title: '花信',
    tags: ['桃花', '新柳', '晨雾'],
    body: ['三月，桃花和白梅压过粉墙，新柳垂到水面上。', '清晨起一层薄雾，从月洞门里望出去，像一幅没干的水彩。'],
  },
  {
    note: '3　夏：再转 90°，夏景转进来',
    rotate: 90, hold: 3,
    label: 'XIA · 六月至八月', title: '荷风',
    tags: ['荷花', '浓荫', '晴空'],
    body: ['六月，荷叶铺满半个池塘，粉荷一朵朵从叶间冒出来。', '九曲桥上风最凉，在亭子里坐一下午也不嫌热。'],
  },
  {
    note: '4　秋：再转 90°，秋景转进来',
    rotate: 180, hold: 3,
    label: 'QIU · 九月至十一月', title: '霜枫',
    tags: ['红枫', '银杏', '落叶'],
    body: ['十月，亭边的红枫和银杏一起变色，落叶漂满池面。', '傍晚的斜阳最好看，整座园子像镀了一层金。'],
  },
  {
    note: '5　冬：再转 90°，冬景转进来',
    rotate: 270, hold: 3,
    label: 'DONG · 十二月至二月', title: '雪庭',
    tags: ['初雪', '腊梅', '冰池'],
    body: ['一场雪后，瓦顶、假山和石桥都白了，池子结了半面薄冰。', '腊梅和红梅这时开，雪里的一点红隔着月洞门也看得见。'],
  },
  {
    note: '6　结尾：转满一圈（360°），又回到春天',
    rotate: 360, hold: 3,
    label: 'SI SHI LUN ZHUAN · 四时轮转', title: '春又来',
    tags: [],
    body: ['转完一圈，园子又回到了春天。', '下一个花信，停云园见。'],
    foot: '停云园 · 四季游览手册',
  },
];

// 右栏：圆弧在 y=200 处 x≈1080，字从 1120 起，宽 640。
const X = 1120;
const TOP = 230;

function wheel(rotate) {
  const imgs = QUADS.map(q =>
    `        <img src="art/${q.key}.webp" alt="" style="left:${q.left}px; top:${q.top}px; width:${R}px; height:${R}px; object-fit:cover; rotate:${-q.turn}deg;">`
  ).join('\n');
  return `    <div class="s-group" data-id="wheel" style="left:${-R}px; top:${-R}px; width:${2 * R}px; height:${2 * R}px; border-radius:50%; overflow:hidden; rotate:${rotate}deg;">
${imgs}
        <div style="left:0px; top:0px; width:${2 * R}px; height:${2 * R}px; background:radial-gradient(circle at 50% 50%, var(--accent-soft) 0px, var(--accent) 118px, transparent 120px);"></div>
      </div>`;
}

function text(p) {
  const d = (i) => (0.8 + i * 0.08).toFixed(2);
  const out = [];
  let y = TOP;
  let i = 0;
  out.push(`    <p class="t-label t-accent" data-auto-animate-delay="${d(i++)}" style="left:${X}px; top:${y}px;">${p.label}</p>`);
  y += 56;
  out.push(`    <p class="t-display" data-auto-animate-delay="${d(i++)}" style="left:${X}px; top:${y}px;">${p.title}</p>`);
  y += 200;
  if (p.tags.length) {
    const di = d(i++);
    p.tags.forEach((t, k) => {
      const left = X + k * 150;
      out.push(`    <div class="s-accent-soft" data-auto-animate-delay="${di}" style="left:${left}px; top:${y}px; width:128px; height:48px; border-radius:24px;"></div>`);
      out.push(`    <p class="t-label t-on-accent" data-auto-animate-delay="${di}" style="left:${left}px; top:${y + 9}px; width:128px; text-align:center;">${t}</p>`);
    });
    y += 96;
  }
  for (const b of p.body) {
    out.push(`    <p class="t-body" data-auto-animate-delay="${d(i++)}" style="left:${X}px; top:${y}px; width:640px;">${b}</p>`);
    y += b.length > 17 ? 150 : 84;  // 一行 17 个字左右；两行留 150，一行留 84
  }
  if (p.foot) out.push(`    <p class="t-label t-dim" data-auto-animate-delay="${d(i++)}" style="left:${X}px; top:880px;">${p.foot}</p>`);
  return out.join('\n');
}

const sections = PAGES.map((p, n) => `  <!-- ${p.note} -->
  <section data-auto-animate data-auto-animate-duration="1.2" data-hold="${p.hold}"${p.cover ? ' data-page="cover"' : ''}>
    <img data-id="mist" src="art/mist.webp" alt="" style="left:0px; top:0px; width:1920px; height:1080px; object-fit:cover;">
${wheel(p.rotate)}
${text(p)}
  </section>`).join('\n\n');

const html = `<!doctype html>
<html lang="zh-CN" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 四季转盘</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/ink-wash.css">
  <link rel="stylesheet" href="../../runtime/palettes/celadon.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Ink Wash，配色 celadon，版式 standard）
样稿：一座虚构的江南园林「停云园」的四季游览手册。照片由 codex-imagegen 生成，文案是示意。
参考的做法：一个大圆和一横一竖两根长条「合并形状 → 拆分」成四瓣，每瓣填一张照片；圆心钉在页面左上角，只露出右下那一瓣。
每页把圆转 90°，切换选平滑：下一张照片从画面上方转下来，右边的字换成这一季的。
转盘是一个 .s-group（data-id="wheel"），盒子 ${2 * R}×${2 * R}、圆心 (0, 0)，每页只改 rotate：-90 → 0 → 90 → 180 → 270 → 360，一直顺时针。
四张照片在组里各占一个象限，预先反着转好（夏 -90°、秋 -180°、冬 -270°），转到右下那格时正好是正的。圆心的小圆点是组里最上面一层整盘大小的径向渐变，跟着组转。
1→2 … 5→6  关系：同一个转盘顺时针转一格，下一季转进来   手法：共享元素（绕圆心转，wheel）
右栏的字不做共享元素：旧的上移淡出，新的 0.8 秒起上浮，依次加 0.08。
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
