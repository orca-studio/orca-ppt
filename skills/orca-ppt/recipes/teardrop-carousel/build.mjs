// 生成 teardrop-carousel 的样稿 index.html：node recipes/teardrop-carousel/build.mjs
// 花的几何、每页的角度和字都在这里，改样稿先改这里再跑一遍。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const r = (n) => Math.round(n);

// 花：四片泪滴尖角朝里拼成一朵，花心 C 落在画面下沿外面，只露出上面整片和左右两片的上半截。
const C = { x: 960, y: 1184 };
const R = 380;                        // 泪滴的圆半径：框边长 2R
const GAP = 16;                       // 尖角离花心多远：四片之间留一道细十字缝
const D = GAP + R * Math.SQRT2;       // 花心到每片圆心的距离（尖角到圆心是 R·√2）
const S = 1900;                       // 组的框：以花心为中心的正方形，四片都装得下
const G = { left: C.x - S / 2, top: C.y - S / 2 };
const PHOTO = r(2 * R * 1.42);        // 照片边长：反着转到哪个角度都盖满泪滴

// 四片：arm 是组里朝哪边，turn 是组转到多少度时它落到正上方（一直顺时针，左边那片先上来）。
// 泪滴默认尖角在框的右下，转 45° 尖朝下；四片分别再加 90°，尖角都朝花心。
const PETALS = [
  { key: 'suxiu',    dx: 0,  dy: -1, rot: 45,  turn: 0 },    // 上
  { key: 'xiangxiu', dx: -1, dy: 0,  rot: 315, turn: 90 },   // 左
  { key: 'yuexiu',   dx: 0,  dy: 1,  rot: 225, turn: 180 },  // 下
  { key: 'shuxiu',   dx: 1,  dy: 0,  rot: 135, turn: 270 },  // 右
];

const PAGES = [
  {
    note: '1　封面：花停在 -90°，正上方是蜀绣那片，左边写总题',
    rotate: -90, cover: true,
    label: 'SI DA MING XIU · 非遗', title: '四大<br>名绣',
    body: ['苏湘粤蜀，四种针法，', '一根丝线绣出四方。'],
    foot: '中国传统刺绣 · 导览手册',
  },
  {
    note: '2　苏绣：花顺时针转 90°，苏绣那片从左边转上来',
    rotate: 0,
    label: 'SU XIU · 江苏苏州', title: '苏绣',
    body: ['针细如发，丝线劈细了绣，以精雅著称。', '双面绣最见功夫：一块底料，两面都是画。'],
  },
  {
    note: '3　湘绣：再转 90°，湘绣转上来',
    rotate: 90,
    label: 'XIANG XIU · 湖南长沙', title: '湘绣',
    body: ['最擅长绣狮虎，鬅毛针一层层铺出毛的走向。', '远看是画，近看虎毛根根立起来。'],
  },
  {
    note: '4　粤绣：再转 90°，粤绣转上来',
    rotate: 180,
    label: 'YUE XIU · 广东广州', title: '粤绣',
    body: ['广绣和潮绣合称粤绣，构图饱满，色彩浓艳。', '金线垫高钉牢，凤羽一层层浮在缎面上。'],
  },
  {
    note: '5　蜀绣：再转 90°，蜀绣转上来',
    rotate: 270,
    label: 'SHU XIU · 四川成都', title: '蜀绣',
    body: ['又称川绣，针法严谨，线片平整，光亮如缎。', '熊猫、芙蓉、鲤鱼都是常见的题材。'],
  },
  {
    note: '6　结尾：转满一圈（360°），又回到苏绣',
    rotate: 360,
    label: 'YI ZHEN YI XIAN', title: '一针<br>一线',
    body: ['四种针法，绣的都是各自的山水和日子。', '下一站，去绣坊看一针怎么落下。'],
    foot: '中国传统刺绣 · 导览手册',
  },
];

// 左栏写名字，右栏写两段介绍：上面那片在 y=631 处最宽，到 x=1340；右栏从 1400 起。
const LX = 160;
const RX = 1400;
const RW = 400;

function flower(rotate) {
  const petals = PETALS.map((p) => {
    const cx = S / 2 + p.dx * D;
    const cy = S / 2 + p.dy * D;
    const off = r(R - PHOTO / 2);
    return `        <div class="s-petal" style="left:${r(cx - R)}px; top:${r(cy - R)}px; width:${2 * R}px; height:${2 * R}px; rotate:${p.rot}deg;">
          <div data-upright style="left:${off}px; top:${off}px; width:${PHOTO}px; height:${PHOTO}px; background-image:url(art/${p.key}.webp); rotate:${-(rotate + p.rot)}deg;"></div>
        </div>`;
  }).join('\n');
  return `    <div class="s-group" data-id="flower" style="left:${G.left}px; top:${G.top}px; width:${S}px; height:${S}px; rotate:${rotate}deg;">
${petals}
      </div>`;
}

function text(p) {
  const d = (i) => (0.8 + i * 0.08).toFixed(2);
  const out = [];
  let i = 0;
  const lines = (p.title.match(/<br>/g) || []).length + 1;
  if (!p.cover && p.foot === undefined) {
    // 内容页顶上一行总题，四页一模一样：翻页时原地不动
    out.push(`    <p class="t-h2 t-accent" style="left:660px; top:96px; width:600px; text-align:center;">四大名绣</p>`);
    out.push(`    <div class="s-accent" style="left:930px; top:170px; width:60px; height:4px;"></div>`);
  }
  out.push(`    <p class="t-display t-accent" data-auto-animate-delay="${d(i++)}" style="left:${LX}px; top:300px;">${p.title}</p>`);
  const below = 300 + lines * 176 + 24;
  out.push(`    <p class="t-label t-accent" data-auto-animate-delay="${d(i++)}" style="left:${LX + 8}px; top:${below}px;">${p.label}</p>`);
  let y = 300;
  for (const b of p.body) {
    out.push(`    <p class="t-body" data-auto-animate-delay="${d(i++)}" style="left:${RX}px; top:${y}px; width:${RW}px;">${b}</p>`);
    y += Math.ceil(b.length / 10) * 65 + 36;  // 400 宽一行 10 个字（36px 宋体加字距），行高 65
  }
  if (p.foot) out.push(`    <p class="t-label t-dim" data-auto-animate-delay="${d(i++)}" style="left:${RX}px; top:${y + 20}px;">${p.foot}</p>`);
  return out.join('\n');
}

const sections = PAGES.map((p) => `  <!-- ${p.note} -->
  <section data-auto-animate data-auto-animate-duration="1.2" data-hold="3"${p.cover ? ' data-page="cover"' : ''}>
    <img data-id="damask" src="art/damask.webp" alt="" style="left:0px; top:0px; width:1920px; height:1080px; object-fit:cover;">
${flower(p.rotate)}
${text(p)}
  </section>`).join('\n\n');

const html = `<!doctype html>
<html lang="zh-CN" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 泪滴轮播</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/ink-wash.css">
  <link rel="stylesheet" href="../../runtime/palettes/cinnabar.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Ink Wash，配色 cinnabar，版式 standard）
样稿：一份「四大名绣」导览手册。照片由 codex-imagegen 生成，文案是示意。
参考的做法：一个泪滴形，向上复制、垂直翻转，编组再复制一组转 90°，拼成尖角朝里的四瓣花；每瓣「图片或纹理填充 → 剪贴板」，去掉「与形状一起旋转」。
复制几页，每页把花转 90°，切换选平滑：下一张照片从左边转到正上方，左边的名字和右边的介绍换成这一种。
花是一个 .s-group（data-id="flower"），盒子 ${S}×${S}、中心就是花心 (${C.x}, ${C.y})，每页只改 rotate：-90 → 0 → 90 → 180 → 270 → 360，一直顺时针。
四片 .s-petal 在组里各占一边，尖角朝花心；照片是花瓣里写了 data-upright 的子元素，行内 rotate = -(组的角度 + 花瓣的角度)，停稳时是正的，转场途中引擎每帧反着转回去。
1→2 … 5→6  关系：同一朵花顺时针转一格，下一张照片转到正上方   手法：共享元素（绕圆心转，flower）
左右两栏的字不做共享元素：旧的上移淡出，新的 0.8 秒起上浮，依次加 0.08。顶上一行「四大名绣」内容页一模一样，原地不动。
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
