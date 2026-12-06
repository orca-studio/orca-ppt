// 同款 paper-fold 的样稿生成器：node recipes/paper-fold/build.mjs 重写同目录的 index.html。
// 每页一个「折痕」：尖 A、上折线端点 T、上纸片卷边端点 F（y=0），下折线端点 B、下纸片卷边端点 G（y=1080）。
// 几何照 RECIPE.md「几何怎么算」。清晰图一律是直边（从 x=760 起），折回去的那一角由左半层盖住。
// 翻页：上一页停住的样子原样抄一份垫在下面（硬切看不出），上一页的纸和影子 0.35 秒淡掉、新画同时淡入 ——
// 画面回到开场那样的直边；这一页的「左半层」（模糊底 + 影子 + 两片纸 + 字）编成一组，从左边整页推进来，把画折回一角。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DECK = path.dirname(fileURLToPath(import.meta.url));
const W = 1920, H = 1080;
const SLIDE = 1.2;      // 左半层推进来的秒数
const HOLD = 5;         // 停留：推进 1.2 秒 + 读字
const r = (n) => Math.round(n);
const deg = (dx, dy) => (Math.atan2(dx, -dy) * 180) / Math.PI; // 0° 朝上、顺时针

// 画：清晰图的框 left = ix（默认 760），宽到页面右边；pos 是 object-position
const ART = {
  vangogh: { src: "art/vangogh.webp", pos: "50% 30%" },
  monalisa: { src: "art/monalisa.webp", pos: "50% 18%" },
  rembrandt: { src: "art/rembrandt.webp", pos: "50% 22%" },
  vermeer: { src: "art/vermeer.webp", pos: "50% 40%", ix: 600 },
  klimt: { src: "art/klimt.webp", pos: "50% 30%" },
};

// 卷边：A → F 的二次曲线取 10 个点，控制点在 55% 处往左（朝 x 变小的那一侧）推线段长的 7%
function curl(A, P, gap) {
  const dx = P[0] - A[0], dy = P[1] - A[1], len = Math.hypot(dx, dy);
  const k = 0.07 * len * Math.min(1, gap / 250);
  let nx = dy / len, ny = -dx / len;
  if (nx > 0) { nx = -nx; ny = -ny; }
  const C = [A[0] + dx * 0.55 + nx * k, A[1] + dy * 0.55 + ny * k];
  return Array.from({ length: 10 }, (_, i) => {
    const t = (i + 1) / 10, u = 1 - t;
    return [u * u * A[0] + 2 * t * u * C[0] + t * t * P[0], u * u * A[1] + 2 * t * u * C[1] + t * t * P[1]];
  });
}
const poly = (pts) => `polygon(${pts.map(([x, y]) => `${r(x)}px ${r(y)}px`).join(", ")})`;
const vars = (A, a, b) => `--fold-x:${A[0]}px; --fold-y:${A[1]}px; --fold-a:${a.toFixed(2)}deg; --fold-b:${b.toFixed(2)}deg;`;
const FULL = `left:0px; top:0px; width:${W}px; height:${H}px;`;

// 一页的折痕：返回模糊底的 clip、影子和纸片
function fold({ A, T, F, B, G }) {
  const up = [A, ...curl(A, [F, 0], T - F), [T, 0]];
  const lo = [A, ...curl(A, [G, H], B - G), [B, H]];
  const aT = deg(T - A[0], -A[1]), aF = deg(F - A[0], -A[1]);
  const aB = deg(B - A[0], H - A[1]), aG = deg(G - A[0], H - A[1]);
  return {
    left: poly([[0, 0], [T, 0], A, [B, H], [0, H]]),
    html: (x = "") => [
      `<div class="s-fold-shade" style="${FULL} ${vars(A, aT, aT + 7)}"${x}></div>`,
      `<div class="s-fold-shade is-back" style="${FULL} ${vars(A, aB - 7, aB)}"${x}></div>`,
      `<div class="s-fold" style="${FULL} ${vars(A, aF - 3, aT)} clip-path:${poly(up)};"${x}></div>`,
      `<div class="s-fold" style="${FULL} ${vars(A, aB, aG + 3)} clip-path:${poly(lo)};"${x}></div>`,
    ],
  };
}

// 清晰图：直边从 x=760 起。框比 760 靠左的（主体偏左的画）用 inset 把 760 左边裁掉
const clear = (art, extra = "") => {
  const a = ART[art], ix = a.ix ?? 760;
  const cut = ix < 760 ? ` clip-path:inset(0px 0px 0px ${760 - ix}px);` : "";
  return `<img src="${a.src}" alt="" style="left:${ix}px; top:0px; width:${W - ix}px; height:${H}px; object-fit:cover; object-position:${a.pos};${cut}"${extra}>`;
};
const blur = (art, left) =>
  `<div class="s-group" style="${FULL} clip-path:${left};"><img class="s-blur" src="${ART[art].src}" alt="" style="left:-80px; top:-80px; width:${W + 160}px; height:${H + 160}px;"></div>`;

// 字：[类, top, 文字, 额外样式]
const text = (rows) => rows.map(([cls, top, s, more = ""]) => `<p class="${cls}" style="left:120px; top:${top}px;${more}">${s}</p>`);
function tags(top, words) {
  const w = 128, gap = 24;
  const rects = words.map((_, i) => `<rect class="l-on-glass" x="${1 + i * (w + gap)}" y="1" width="${w - 2}" height="62" rx="31" style="stroke-width:2px;"/>`).join("");
  const total = words.length * w + (words.length - 1) * gap;
  return [
    `<svg style="left:120px; top:${top}px; width:${total}px; height:64px;" viewBox="0 0 ${total} 64">${rects}</svg>`,
    ...words.map((s, i) => `<p class="t-label t-on-glass" style="left:${120 + i * (w + gap)}px; top:${top + 17}px; width:${w}px; text-align:center;">${s}</p>`),
  ];
}

// ---------- 页 ----------
const COVER = {
  note: "1 开场：清晰的图只占右边，图的左边是一条直边，左边是纯底和课题",
  art: "vangogh",
  text: text([
    ["t-label t-dim", 380, "初二美术 · 欣赏评述"],
    ["t-display", 430, "看懂名画"],
    ["t-label t-dim", 640, "第 6 课　40 分钟　美术教室"],
  ]),
};
const PAGES = [
  {
    note: "2 折开：图的左角折回去，同一张图放大模糊铺满左边，带着字从左边推进来",
    art: "vangogh",
    g: { A: [760, 500], T: 1280, F: 1030, B: 1370, G: 1180 },
    text: [
      ...text([
        ["t-label t-on-glass", 230, "这节课怎么看"],
        ["t-display t-on-glass", 280, "四个角度"],
      ]),
      ...tags(480, ["构图", "光影", "色彩", "装饰"]),
      ...text([["t-body t-on-glass", 600, "先别急着说像不像，<br>一幅画分四步慢慢看。", " width:560px;"]]),
    ],
  },
  {
    note: "3 第一看 · 构图：蒙娜丽莎",
    art: "monalisa",
    g: { A: [800, 600], T: 1360, F: 1110, B: 1300, G: 1130 },
    text: text([
      ["t-label t-on-glass", 300, "第一看 · 构图"],
      ["t-display t-on-glass", 350, "达·芬奇"],
      ["t-body t-on-glass", 560, "人坐成一个稳稳的三角，<br>背后的路一直通到远山。", " width:600px;"],
      ["t-label t-dim", 740, "《蒙娜丽莎》　约 1503—1519　卢浮宫"],
    ]),
  },
  {
    note: "4 第二看 · 光影：伦勃朗",
    art: "rembrandt",
    g: { A: [780, 420], T: 1220, F: 1000, B: 1420, G: 1210 },
    text: text([
      ["t-label t-on-glass", 260, "第二看 · 光影"],
      ["t-display t-on-glass", 310, "伦勃朗"],
      ["t-body t-on-glass", 520, "光从左上方落在脸上，<br>其余的都沉进暗里。", " width:600px;"],
      ["t-label t-dim", 700, "《63 岁的自画像》　1669　伦敦国家美术馆"],
    ]),
  },
  {
    note: "5 第三看 · 色彩：维米尔（脸偏左，图框往左多放 160px）",
    art: "vermeer",
    g: { A: [780, 540], T: 1200, F: 990, B: 1260, G: 1090 },
    text: text([
      ["t-label t-on-glass", 300, "第三看 · 色彩"],
      ["t-display t-on-glass", 350, "维米尔"],
      ["t-body t-on-glass", 560, "头巾的蓝配衣服的黄，<br>暗底子把两种颜色托亮。", " width:600px;"],
      ["t-label t-dim", 740, "《戴珍珠耳环的少女》　约 1665　海牙莫瑞泰斯"],
    ]),
  },
  {
    note: "6 第四看 · 装饰：克林姆特",
    art: "klimt",
    g: { A: [780, 480], T: 1300, F: 1060, B: 1340, G: 1150 },
    text: text([
      ["t-label t-on-glass", 280, "第四看 · 装饰"],
      ["t-display t-on-glass", 330, "克林姆特"],
      ["t-body t-on-glass", 540, "金箔和花纹铺满衣裳，<br>两个人被裹成一个整体。", " width:600px;"],
      ["t-label t-dim", 720, "《吻》　1907—1908　维也纳美景宫"],
    ]),
  },
  {
    note: "7 结尾：回到梵高，折痕上下对称地停住",
    art: "vangogh",
    g: { A: [760, 540], T: 1300, F: 1040, B: 1300, G: 1040 },
    text: text([
      ["t-label t-on-glass", 340, "课后作业"],
      ["t-display t-on-glass", 390, "轮到你了"],
      ["t-body t-on-glass", 600, "选一幅喜欢的画，<br>用四个角度写一百字。", " width:600px;"],
      ["t-label t-dim", 780, "下节课上每组分享一幅"],
    ]),
  },
];

// 一页停住时的全部元素（下一页原样垫在下面）。leaving：垫在下一页时，纸和影子淡掉
const settled = (p, leaving = false) => {
  if (!p.g) return [clear(p.art), ...p.text];
  const f = fold(p.g);
  return [clear(p.art), blur(p.art, f.left), ...f.html(leaving ? ' data-anim="out .35s"' : ""), ...p.text];
};

const ind = (lines, n) => lines.map((l) => " ".repeat(n) + l).join("\n");
const sections = [
  `  <!-- ${COVER.note} -->\n  <section data-page="cover" data-hold="2">\n${ind(settled(COVER), 4)}\n  </section>`,
];
let prev = COVER;
for (const p of PAGES) {
  const f = fold(p.g);
  sections.push(`  <!-- ${p.note} -->
  <section${prev === COVER ? ' data-page="cover"' : ""} data-hold="${HOLD}">
    <!-- 上一页停住的样子：和上一页最后一帧一模一样，硬切看不出；纸和影子 0.35 秒淡掉 -->
${ind(settled(prev, true), 4)}
    <!-- 这一页的画：直边，换了画就和纸一起淡入（同一张画不写） -->
    ${p.art === prev.art ? clear(p.art) : clear(p.art, ' data-anim="fade .35s"')}
    <!-- 左半层：模糊底 + 影子 + 两片纸 + 字，整组从左边推进来，折痕领头 -->
    <div class="s-group" data-anim="fly left ${SLIDE}s" style="${FULL}">
${ind([blur(p.art, f.left), ...f.html(), ...p.text], 6)}
    </div>
  </section>`);
  prev = p;
}

const html = `<!doctype html>
<html lang="zh-CN" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 折纸效果</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/bento-type.css">
  <link rel="stylesheet" href="../../runtime/palettes/ember.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Bento Type，配色 ember，版式 standard）
参考：抖音 @研习PPT《PPT图片太窄不够宽怎么办？折纸效果，立体展示》。
做法照原片：三角形编辑顶点做成两片翻起来的纸，白灰白渐变、去掉线条；图片复制一份，任意多边形沿折痕画、和图片相交；
另一份等比放大铺满整页，虚化半径 40、亮度 −40%，置于底层。放映时折痕从左边推进来，带出模糊的底和字，右边的画不动。
这里：清晰的图是直边（从 x=760 起）；模糊底图 .s-blur 裁在折线左边，两片纸 .s-fold、折痕的影子 .s-fold-shade，三样把画的左角盖成折回去的样子。
每页 = 上一页停住的样子（硬切；纸和影子 0.35 秒淡掉）+ 这一页的清晰图（换画时同时淡入）+ 左半层（.s-group 写 fly left，从左边整页飞进来）。
1→2  关系：同一张画，左边一角折回去，模糊放大的同一张画铺在左边
     手法：页内动画（左半层 fly left ${SLIDE} 秒：挪一整个画布宽，减速落地；PowerPoint 里就是「飞入 · 自左侧」），右边的画不动
2→3 … 6→7  关系：换一幅作品，折痕换个位置
     手法：上一页的纸 0.35 秒淡掉、新画同时淡入（回到直边），左半层照样从左边推进来，盖住上一页的模糊底和字
画是公有领域的名画（Wikimedia Commons），课程、文案是示意。由 build.mjs 生成，改这页先改脚本。
-->
<div class="slides">

${sections.join("\n\n")}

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
