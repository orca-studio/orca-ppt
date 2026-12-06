// 同款 curve-ribbon 的样稿生成器：node recipes/curve-ribbon/build.mjs 重写同目录的 index.html。
//
// 飘带是一条绕竖轴盘上去的带子（螺旋），从正前方稍高一点看：
//   转角 φ（0 = 正对镜头），圈数 u = n + φ/2π。正面一折 φ∈[-90°, 90°]（从左往右、往下鼓），背面一折 φ∈[90°, 270°]（从右往左、往上鼓）。
//   越往上越远：缩放 s(u) = e^(-K·u)，轴心高度 y(u) 按 s 积分（越远两圈挨得越近），轴心左右 x(u) 走一条缓 S。
//   带子竖着立：每一点的上下边 = 中线 ± 带高/2。左右两头是竖边，就是带子翻过去的那道折。
// 每一折是一个元素：整页大小、形状全在 clip-path 上（px 多边形，上边 STEPS+1 点、下边 STEPS+1 点），
// 图写在 .s-ribbon 行内的 background-image 上，--bx/--by/--bw/--bh 是图在画布上的框，跟着那一折走。
// 翻页 = 整条带子往下流一圈：第 i 折在第 q 页的圈数是 u = i − q。焦点（最大、整段在画里的那一折）永远在 u = 0。
// 叠放：所有背面在下、正面在上；同一面里远的先画。整条带子一起平移圈数，顺序每页都一样。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DECK = path.dirname(fileURLToPath(import.meta.url));
const W = 1920, H = 1080;
const STEPS = 16;             // 一折上下边各取 STEPS+1 个点
const EDGE = 3;               // 描边：外扩 3px（原片「白色线条 3 磅」）
const K = 0.3;               // 每往上一圈缩小多少（透视）
const PITCH = 420;            // 焦点那一圈到上一圈的高度差（px，近大远小按 s 积分）
const Y0 = 720;               // 焦点那一折中线（正对镜头那点）的高度
const RX = 420;               // 焦点那一圈的半径（半宽）
const BULGE = 0.3;           // 中线上下鼓的幅度 = 半径 × BULGE（俯视角，越大看得越「从上往下」）
const BAND = 270;             // 焦点那一折的带高
const FLOW = 1.4;             // 往下流一圈的秒数
const GROW = 1.1;             // 收尾每一折收回去的秒数
const WIPE_START = 0.8;       // 封面：字先出，飘带从这一秒起擦
const r1 = (n) => Math.round(n * 10) / 10;

const s = (u) => Math.exp(-K * u);
const yAxis = (u) => Y0 - (PITCH * (1 - Math.exp(-K * u))) / K;
const xAxis = (u) => 1350 + 60 * Math.sin(1.1 * u + 0.5);

// 带子上一点：返回 [x, 上边 y, 下边 y]
function pt(u) {
  const phi = 2 * Math.PI * u;
  const sc = s(u);
  const x = xAxis(u) + RX * sc * Math.sin(phi);
  const y = yAxis(u) + RX * sc * BULGE * Math.cos(phi);
  const h = BAND * sc;
  return [x, y - h / 2, y + h / 2];
}

// 一折：front 的圈心在整数 u，back 在半整数 u。返回 { top: [[x,y]…], bot: [[x,y]…] }（都按 φ 从小到大）
function fold(uc) {
  const top = [], bot = [];
  for (let k = 0; k <= STEPS; k++) {
    const u = uc - 0.25 + (0.5 * k) / STEPS;
    const [x, yt, yb] = pt(u);
    top.push([x, yt]);
    bot.push([x, yb]);
  }
  return { top, bot };
}

// 外扩：每个顶点沿两条邻边法线的平均方向推 d（按多边形绕向判断朝外）
function offset(pts, d) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    area += x1 * y2 - x2 * y1;
  }
  const sign = area > 0 ? 1 : -1; // 屏幕坐标 y 朝下：area>0 是顺时针
  const nrm = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [(dy / l) * sign * -1, (-dx / l) * sign * -1];
  };
  return pts.map((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
    const n1 = nrm(a, p), n2 = nrm(p, b);
    let nx = n1[0] + n2[0], ny = n1[1] + n2[1];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l; ny /= l;
    const cos = Math.max(0.5, nx * n1[0] + ny * n1[1]); // 斜接，尖角处最多推 2 倍
    return [p[0] + (nx * d) / cos, p[1] + (ny * d) / cos];
  });
}

const poly = (pts) => `polygon(${pts.map(([x, y]) => `${Math.round(x)}px ${Math.round(y)}px`).join(", ")})`;
// 每页只写 u 在这个范围里的折：-2 和 3.5 都在画外，翻页时从画外流进来、流到画外去，配对不丢
const U_MIN = -2, U_MAX = 3.5;

// 一折在某一页的形状。collapse：整折压回它起头的那道竖边（圈数小的那头，收尾时这一折已经收回去）
function shapes(uc, collapse) {
  const { top, bot } = fold(uc);
  const ring = [...top, ...bot.slice().reverse()];
  const edge = offset(ring, EDGE);
  const n = top.length;
  const flat = (r) => r.map((_, i) => (i < n ? r[0] : r[2 * n - 1]));
  // 图的框：这一折展开时的外接框，按 3:2 铺满
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let bw = x1 - x0, bh = y1 - y0;
  if (bw / bh > 1.5) bh = bw / 1.5; else bw = bh * 1.5;
  const img = { bx: (x0 + x1) / 2 - bw / 2, by: (y0 + y1) / 2 - bh / 2, bw, bh };
  return { panel: poly(collapse ? flat(ring) : ring), edge: poly(collapse ? flat(edge) : edge), img, box: [x0, y0, x1, y1] };
}

// ---------- 图 ----------
const SITES = ["feitian", "mogao", "mingsha", "yueya", "yangguan", "yadan"];
const BACK = "silk";
// 正面第 i 折放哪张：按 SITES 循环，i = 0 是封面焦点（飞天），1–5 是五处
const frontArt = (i) => SITES[((i % SITES.length) + SITES.length) % SITES.length];
const FRONTS = [];
for (let i = -1; i <= 9; i++) FRONTS.push(i);

// ---------- 字 ----------
const seal = (left, top, extra = "") => [
  `<div data-id="seal" class="s-accent"${extra} style="left:${left}px; top:${top}px; width:64px; height:64px;"></div>`,
  `<p data-id="seal-text" class="t-label t-on-accent"${extra} style="left:${left}px; top:${top + 6}px; width:64px; height:52px; text-align:center; letter-spacing:0.05em; white-space:normal; line-height:1.1;">敦<br>煌</p>`,
];
const tag = (top, text, delay) => [
  `<div class="s-accent-soft" data-auto-animate-delay="${delay}" data-enter="grow-right" style="left:120px; top:${top}px; width:360px; height:52px; border-radius:0px 26px 26px 0px;"></div>`,
  `<p class="t-label t-on-accent" data-auto-animate-delay="${delay + 0.1}" style="left:144px; top:${top + 14}px;">${text}</p>`,
];

// 内容页：英文名、四字标题、印章、标签条、两行正文、一行出处
function sitePage({ en, title, tagText, body, note }, d = 0.7) {
  return [
    `<p class="t-label t-dim" data-auto-animate-delay="${d}" style="left:124px; top:250px;">${en}</p>`,
    `<p class="t-display" data-auto-animate-delay="${d + 0.05}" style="left:120px; top:300px;">${title}</p>`,
    ...seal(850, 300),
    ...tag(520, tagText, d + 0.15),
    ...body.map((line, k) => `<p class="t-body" data-auto-animate-delay="${r1(d + 0.25 + k * 0.08)}" style="left:120px; top:${620 + k * 56}px;">${line}</p>`),
    `<p class="t-label t-dim" data-auto-animate-delay="${r1(d + 0.45)}" style="left:124px; top:${640 + body.length * 56}px;">${note}</p>`,
  ];
}

// 页：q 是飘带流到第几圈；wipe：封面，每一折按飘带走向依次擦出来；grow: 1：收尾，每一折倒着收回它起头的竖边
const PAGES = [
  {
    note: "1 封面：字先出，飘带从页底那一折起一折一折擦出来（原片「擦除 · 上一动画之后」）",
    q: 0, cover: true, wipe: true, hold: 5,
    text: [
      `<p class="t-label t-dim" data-anim="fade .5s @.2" style="left:124px; top:250px;">THE SILK ROAD · DUNHUANG</p>`,
      `<p class="t-display" data-anim="wipe left .6s" style="left:120px; top:300px;">千年敦煌</p>`,
      ...seal(850, 300, ' data-anim="zoom .4s @.5"'),
      `<div class="s-accent-soft" data-anim="wipe left .4s @.3" style="left:120px; top:520px; width:360px; height:52px; border-radius:0px 26px 26px 0px;"></div>`,
      `<p class="t-label t-on-accent" data-anim="fade .3s @.5" style="left:144px; top:534px;">丝路明珠 · 五处必去</p>`,
      `<p class="t-body" data-anim="fade .5s @.5" style="left:120px; top:620px;">从石窟里的壁画走到风蚀的古城，</p>`,
      `<p class="t-body" data-anim="fade .5s @.6" style="left:120px; top:676px;">沿着丝路，把河西走廊走到尽头。</p>`,
    ],
  },
  {
    note: "2 第一站 · 莫高窟",
    q: 1,
    text: sitePage({ en: "MOGAO CAVES", title: "莫高石窟", tagText: "第一站 · 千年壁画", body: ["一面崖壁凿了七百多个洞窟，", "从北凉一直画到元代。"], note: "九层楼　敦煌城东南 25 公里" }),
  },
  {
    note: "3 第二站 · 鸣沙山",
    q: 2,
    text: sitePage({ en: "ECHOING-SAND MOUNTAIN", title: "鸣沙晴岭", tagText: "第二站 · 沙岭晴鸣", body: ["顺着沙脊往下滑，", "脚下的沙会闷闷地响。"], note: "傍晚上山　看沙脊上的落日" }),
  },
  {
    note: "4 第三站 · 月牙泉",
    q: 3,
    text: sitePage({ en: "CRESCENT MOON SPRING", title: "月牙清泉", tagText: "第三站 · 沙漠一泓", body: ["四面都是沙山，", "这一弯泉水千百年没被埋掉。"], note: "就在鸣沙山脚下　一张门票" }),
  },
  {
    note: "5 第四站 · 阳关",
    q: 4,
    text: sitePage({ en: "YANGGUAN PASS", title: "西出阳关", tagText: "第四站 · 丝路古道", body: ["劝君更尽一杯酒，", "西出阳关无故人。"], note: "王维《送元二使安西》" }),
  },
  {
    note: "6 第五站 · 雅丹",
    q: 5,
    text: sitePage({ en: "YARDANG LANDFORMS", title: "雅丹魔城", tagText: "第五站 · 风蚀古城", body: ["风把古湖底削成一支船队，", "入夜风过，呜呜作响。"], note: "敦煌城西北　来回一整天" }),
  },
  {
    note: "7 收尾：飘带从上往下一折一折倒着收回去，留一句",
    q: 5, grow: 1, hold: 3,
    text: [
      `<p class="t-label t-dim" data-auto-animate-delay="2" style="left:120px; top:300px; width:1680px; text-align:center;">THE SILK ROAD · DUNHUANG</p>`,
      `<p class="t-display" data-auto-animate-delay="2.1" style="left:120px; top:360px; width:1680px; text-align:center;">敦煌见</p>`,
      `<p class="t-body" data-auto-animate-delay="2.25" style="left:120px; top:600px; width:1680px; text-align:center;">五处走完，正好一周</p>`,
    ],
  },
];

// 一页的飘带：背面在下、正面在上，同一面里远的（i 大的）先画；每折先画描边再画图
function ribbon(p) {
  const items = [];
  const one = (id, uc, art, back) => {
    const u = uc - p.q;
    if (u < U_MIN || u > U_MAX) return;
    const { panel, edge, img, box } = shapes(u, p.grow === 1);
    items.push({ id, u, art, back, panel, edge, img, box });
  };
  for (const i of [...FRONTS].reverse()) one(`back-${i + 1}`, i + 0.5, BACK, true);
  for (const i of [...FRONTS].reverse()) one(`front-${i + 1}`, i, frontArt(i), false);
  // 封面：画面里看得见的折，按圈数从小到大（从页底顺着带子往上）排成一串擦除，
  // 正面从左往右走、背面从右往左走；每折时长按它的宽度算，下一折在上一折擦到 85% 时接上
  const wipeOf = new Map();
  if (p.wipe) {
    let t = WIPE_START;
    const seen = items.filter((it) => it.box[2] > 0 && it.box[0] < W && it.box[3] > 0 && it.box[1] < H).sort((a, b) => a.u - b.u);
    for (const it of seen) {
      // 大半在画外的那一折（页底流出去的那折）只露一个角：0.15 秒带过，别让开场空等
      const shown = Math.min(H, it.box[3]) - Math.max(0, it.box[1]);
      const dur = shown < 120 ? 0.15 : Math.min(0.45, Math.max(0.2, (it.box[2] - it.box[0]) / 2000));
      wipeOf.set(it.id, ` data-anim="wipe ${it.back ? "right" : "left"} ${+dur.toFixed(2)}s @${+t.toFixed(2)}"`);
      t += dur * 0.8;
    }
  }
  return items.flatMap((it) => {
    // 收尾从上往下错开
    const delay = p.grow === 1 ? Math.max(0, (3.5 - it.u) * 0.22) : 0;
    const dl = (delay ? ` data-auto-animate-delay="${r1(delay)}"` : "") + (wipeOf.get(it.id) ?? "");
    const vars = `background-image:url(art/${it.art}.webp); --bx:${Math.round(it.img.bx)}px; --by:${Math.round(it.img.by)}px; --bw:${Math.round(it.img.bw)}px; --bh:${Math.round(it.img.bh)}px;`;
    const box = `left:0px; top:0px; width:${W}px; height:${H}px;`;
    return [
      `<div data-id="${it.id}-edge" class="s-ribbon-edge"${dl} style="${box} clip-path:${it.edge};"></div>`,
      `<div data-id="${it.id}" class="s-ribbon${it.back ? " is-back" : ""}"${dl} style="${box} ${vars} clip-path:${it.panel};"></div>`,
    ];
  });
}

const ind = (lines, n) => lines.map((l) => " ".repeat(n) + l).join("\n");
const sections = PAGES.map((p) => {
  const dur = p.grow ? GROW : FLOW;
  const attrs = [
    p.cover ? ' data-page="cover"' : "",
    " data-auto-animate",
    ` data-auto-animate-duration="${dur}"`,
    ` data-hold="${p.hold ?? 4}"`,
  ].join("");
  return `  <!-- ${p.note} -->
  <section${attrs}>
    <img data-id="paper" src="art/paper.webp" alt="" style="left:0px; top:0px; width:${W}px; height:${H}px; object-fit:cover;">
${ind(ribbon(p), 4)}
${ind(p.text, 4)}
  </section>`;
});

const html = `<!doctype html>
<html lang="zh-CN" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 曲线飘带</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/ink-wash.css">
  <link rel="stylesheet" href="../../runtime/palettes/washi.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Ink Wash，配色 washi，版式 standard）
参考：抖音 @做什么PPT《PPT飘带图文展示，太高级》。
做法照原片：一条来回拐弯的曲线闭合成形状，每个拐角用矩形「合并形状 · 相交」切出一折、外面再「剪除」，
每一折填一张图（图片或纹理填充，图片源自剪贴板），线条白色 3 磅，放上背景、加文案。
这里：飘带算成一条绕竖轴盘上去的螺旋带子（build.mjs），每一折一个 .s-ribbon（整页大小，形状在 clip-path 上，图在背景变量上），
下面垫一个外扩 3px、填页面底色的 .s-ribbon-edge 当描边。正面一折一处景点，背面统一是丝绸纹样（.is-back 压暗）。
1    封面（页内动画）：字先出（标题擦除、其余淡入），${WIPE_START} 秒起飘带从页底那一折开始，顺着带子一折接一折擦出来：
     正面一折从左往右擦、背面一折从右往左擦，每折时长按宽度算（0.2–0.45 秒），擦到 80% 接下一折，整条约 2.5 秒 —— 原片每一块「擦除 · 上一动画之后」
1→2 … 5→6  关系：换下一处景点：整条飘带往下流一圈，下一折转到最前面变成最大的那一段
     手法：共享元素（每一折的 clip-path 和图框变量逐点插值到下一圈的位置；最下面那折流出画外，最上面流进来一折）  时长 ${FLOW}
     旧字让开，新字 0.7 秒起进场
6→7  关系：收尾：飘带从上往下一折一折倒着收回去，留一句
     手法：共享元素（每一折压回它起头的那道竖边，从上往下错开 0.22 秒）  时长 ${GROW}；收尾的字等飘带收完（2 秒起）再出
插画由 codex-imagegen 生成，文案是示意。由 build.mjs 生成，改这份样稿先改脚本。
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
