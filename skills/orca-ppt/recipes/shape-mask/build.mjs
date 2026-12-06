// 同款 shape-mask 的样稿生成器：node recipes/shape-mask/build.mjs 重写同目录的 index.html。
// 全稿同一组键（c0–c8 形状、b0–b6 融球桥），翻页时 data-flip-mode="cross" 逐点插值 —— 任何形状都能变成任何形状。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DECK = path.dirname(fileURLToPath(import.meta.url));
const N = 64;
const KEYS = [..."012345678"].map((i) => "c" + i).concat([..."0123456"].map((i) => "b" + i));
const f = (n) => +n.toFixed(1);

// ---------- 轮廓 ----------
const arc = (cx, cy, r, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
const D = Math.PI / 180;
function rrect(x, y, w, h, [tl, tr, br, bl]) {
  return [
    ...arc(x + tl, y + tl, tl, 180 * D, 270 * D),
    ...arc(x + w - tr, y + tr, tr, 270 * D, 360 * D),
    ...arc(x + w - br, y + h - br, br, 0, 90 * D),
    ...arc(x + bl, y + h - bl, bl, 90 * D, 180 * D),
  ];
}
const circle = (cx, cy, r) => rrect(cx - r, cy - r, 2 * r, 2 * r, [r, r, r, r]);
const rotate = (pts, cx, cy, deg) => pts.map(([x, y]) => {
  const a = deg * D, dx = x - cx, dy = y - cy;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
});
const cubic = (p0, p1, p2, p3, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
});
// 融球桥（Hiroyuki Sato 的做法），轮廓：p1 →曲线→ p3 → p4 →曲线→ p2
function bridge([x1, y1, r1], [x2, y2, r2], v = 0.55, handle = 2.4) {
  const d = Math.hypot(x2 - x1, y2 - y1);
  let u1 = 0, u2 = 0;
  if (d < r1 + r2) {
    u1 = Math.acos((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d));
    u2 = Math.acos((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d));
  }
  const a = Math.atan2(y2 - y1, x2 - x1), spread = Math.acos((r1 - r2) / d);
  const a1 = a + u1 + (spread - u1) * v, a2 = a - u1 - (spread - u1) * v;
  const a3 = a + Math.PI - u2 - (Math.PI - u2 - spread) * v, a4 = a - Math.PI + u2 + (Math.PI - u2 - spread) * v;
  const P = ([cx, cy], ang, r) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
  const p1 = P([x1, y1], a1, r1), p2 = P([x1, y1], a2, r1), p3 = P([x2, y2], a3, r2), p4 = P([x2, y2], a4, r2);
  const k = Math.min(v * handle, Math.hypot(p1[0] - p3[0], p1[1] - p3[1]) / (r1 + r2)) * Math.min(1, (d * 2) / (r1 + r2));
  const h1 = P(p1, a1 - Math.PI / 2, r1 * k), h2 = P(p2, a2 + Math.PI / 2, r1 * k);
  const h3 = P(p3, a3 + Math.PI / 2, r2 * k), h4 = P(p4, a4 - Math.PI / 2, r2 * k);
  return [...cubic(p1, h1, h3, p3), ...cubic(p4, h4, h2, p2)];
}
// 凸多边形按半平面裁（Sutherland–Hodgman）：保留 a·x + b·y + c >= 0 的一侧
function clipHalf(poly, a, b, c) {
  const out = [], side = ([x, y]) => a * x + b * y + c;
  for (let i = 0; i < poly.length; i++) {
    const P = poly[i], Q = poly[(i + 1) % poly.length], sp = side(P), sq = side(Q);
    if (sp >= 0) out.push(P);
    if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
  }
  return out;
}
// 一条竖向的边 x = edge(y) 右边、y 在 [ya, yb] 之间的那一块（到画布右边外）
const sliceRight = (edge, ya, yb, n = 40) => [
  ...Array.from({ length: n + 1 }, (_, i) => { const y = ya + ((yb - ya) * i) / n; return [edge(y), y]; }),
  [2600, yb], [2600, ya],
];
// 两条竖向的边之间的带：左边从上到下，右边从下到上
const band = (eL, eR, ya = -30, yb = 1110, n = 40) => [
  ...Array.from({ length: n + 1 }, (_, i) => { const y = ya + ((yb - ya) * i) / n; return [eL(y), y]; }),
  ...Array.from({ length: n + 1 }, (_, i) => { const y = yb - ((yb - ya) * i) / n; return [eR(y), y]; }),
];

// 统一成 N 个点：顺时针、沿周长等距、从左上那个点起（x + y 最小）—— 前后两页的第 i 个点才对得上
function norm(pts, { orient = true, n: N = 64 } = {}) {
  let p = pts.slice();
  if (orient) {
    let A = 0;
    for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; A += x1 * y2 - x2 * y1; }
    if (A < 0) p.reverse();
  }
  const seg = p.map((q, i) => Math.hypot(p[(i + 1) % p.length][0] - q[0], p[(i + 1) % p.length][1] - q[1]));
  const L = seg.reduce((s, v) => s + v, 0);
  const out = [];
  let i = 0, acc = 0;
  for (let k = 0; k < N; k++) {
    const target = (L * k) / N;
    while (acc + seg[i] < target && i < p.length - 1) acc += seg[i++];
    const t = seg[i] ? (target - acc) / seg[i] : 0, a = p[i], b = p[(i + 1) % p.length];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  let s = 0;
  out.forEach(([x, y], j) => { if (x + y < out[s][0] + out[s][1]) s = j; });
  return [...out.slice(s), ...out.slice(0, s)];
}
const centroid = (pts) => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
const point = ([x, y]) => Array.from({ length: N }, () => [x, y]);
const clip = (pts, [bx, by] = [0, 0]) => `clip-path:polygon(${pts.map(([x, y]) => `${f(x - bx)}px ${f(y - by)}px`).join(", ")});`;

// ---------- 每页的形状 ----------
// 一页 = { shapes: {键: 轮廓}, ... }；没写的键收成一个点，落在离它上一页位置最近的那块形状中心 —— 看起来是并进了那块
const pages = [];

// 1　形状格栅
{
  const s = 210, g = 16, X = 1140, Y = 96, R = s / 2;
  const cell = (c, r, cs, rs, k) => rrect(X + c * (s + g), Y + r * (s + g), cs * s + (cs - 1) * g, rs * s + (rs - 1) * g, k.map((v) => v * R));
  pages.push({
    photo: "look-grid.webp", // 这张已经按 1460×973 摆在画布 (547,123) 处拼成整页：脸落在右上那格，照片层就能铺满画布
    shapes: {
      c0: cell(0, 0, 1, 2, [1, 1, 0, 1]), c1: cell(1, 0, 1, 1, [1, 1, 0, 0]), c2: cell(2, 0, 1, 1, [1, 1, 1, 0]),
      c3: cell(1, 1, 1, 1, [0, 1, 0, 1]), c4: cell(2, 1, 1, 2, [0, 0, 1, 1]), c5: cell(1, 2, 1, 1, [1, 0, 1, 0]),
      c6: cell(0, 3, 1, 1, [1, 0, 1, 1]), c7: cell(1, 3, 1, 1, [0, 0, 1, 1]), c8: cell(2, 3, 1, 1, [1, 1, 1, 0]),
    },
    extra: `
    <div data-id="mark" class="s-surface" style="left:${X}px; top:${Y + 2 * (s + g)}px; width:${s}px; height:${s}px; border-radius:50%;"></div>
    <p class="t-h2 t-on-surface" style="font-weight:700; letter-spacing:-0.04em; left:${X}px; top:${Y + 2 * (s + g) + 72}px; width:${s}px; text-align:center;">SE</p>
    <p class="t-label t-dim" style="left:120px; top:200px;">SS27 · THE SHAPE EDIT</p>
    <p class="t-display" style="letter-spacing:-0.045em; left:112px; top:262px;">Shape</p>
    <p class="t-display" style="letter-spacing:-0.045em; left:112px; top:420px;">Grid.</p>
    <p class="t-body" style="left:120px; top:640px; width:760px;">Every cell has only two kinds of corners: square, or round. The grid does the rest.</p>
    <p class="t-h2" style="left:120px; top:900px; width:900px;">Typography / Minimalism / Creative</p>`,
  });
}

// 2　融球：3×3 的圆和胶囊，相邻的黏起来
{
  const s = 272, g = 26, X = 960, Y = 82, r = s / 2;
  const C = (c, rr) => [X + c * (s + g) + r, Y + rr * (s + g) + r, r];
  const pill = (c, r0, rs) => rrect(X + c * (s + g), Y + r0 * (s + g), s, rs * s + (rs - 1) * g, [r, r, r, r]);
  pages.push({
    photo: "bw-portrait.webp", pos: "50% 35%", grad: true,
    shapes: {
      c0: circle(...C(0, 0)), c6: pill(0, 1, 2), c1: circle(...C(1, 0)), c3: circle(...C(1, 1)), c5: circle(...C(1, 2)),
      c4: pill(2, 0, 2), c8: circle(...C(2, 2)),
      // 只在两圆之间、或者沿胶囊的轴接：从直边上接出去会折出硬角
      b0: bridge(C(0, 0), C(1, 0)), b1: bridge(C(0, 0), C(0, 1)), b2: bridge(C(1, 1), C(1, 2)),
      b3: bridge(C(1, 2), C(2, 2)), b4: bridge(C(2, 1), C(2, 2)),
    },
    extra: `
    <p class="t-label t-on-glass" style="left:120px; top:140px;">02 — METABALL</p>
    <p class="t-body t-on-glass" style="left:120px; top:220px; width:640px;">Neighbouring circles reach for each other until they melt into one.</p>
    <p class="t-display t-on-glass" style="letter-spacing:-0.045em; left:112px; top:740px; --type-display:200px;">metaball</p>`,
  });
}

// 3　融球窗 + 空心字
{
  const balls = [[700, 170, 190], [980, 320, 250], [1250, 250, 170], [1500, 470, 230], [1120, 650, 210], [820, 830, 180], [1420, 870, 150]];
  const pairs = [[0, 1], [1, 2], [2, 3], [1, 4], [3, 4], [4, 5], [3, 6]];
  const keyOf = ["c0", "c3", "c1", "c4", "c8", "c6", "c5"]; // 上一页哪块走到哪个圆
  const shapes = {};
  balls.forEach((b, i) => { shapes[keyOf[i]] = circle(...b); });
  pairs.forEach(([a, b], i) => { shapes["b" + i] = bridge(balls[a], balls[b], 0.6); });
  const rows = ["NEW", "ARRIVALS", "NEW", "ARRIVALS", "NEW"].map((w, i) =>
    `<p class="t-outline is-clear" data-auto-animate-delay="${(0.7 + i * 0.06).toFixed(2)}" style="font-family:'Anton', sans-serif; letter-spacing:0.01em; left:0px; width:1920px; text-indent:${i % 2 ? 60 : 120}px; top:${-40 + i * 232}px; --type-outline:250px;">${w}</p>`).join("\n    ");
  pages.push({
    photo: "earring.webp", pos: "40% 40%",
    under: `<svg data-id="sage" data-auto-animate-delay="0.6" viewBox="0 0 1920 1080" style="left:0px; top:0px; width:1920px; height:1080px; pointer-events:none;">${[[240, 1010, 250], [1850, 330, 170], [1760, 990, 230]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:var(--accent-soft)"/>`).join("")}</svg>`,
    shapes,
    extra: `
    ${rows}
    <p class="t-label t-accent" data-auto-animate-delay="1.1" style="left:1420px; top:90px;">EARRINGS · SPRING DROP</p>`,
  });
}

// 4–7　照片铺满整页、压一层半透明的白，四块形状里照片是满的
const look = (n, name, line) => `
    <p class="t-display t-accent" style="--type-display:150px; font-family:'Instrument Serif', serif; font-style:italic; font-weight:400; letter-spacing:0; left:120px; top:250px;">Summer Edit</p>
    <p class="t-label t-dim" style="left:124px; top:430px;">LOOK 0${n}</p>
    <p class="t-h1" style="left:120px; top:480px;">${name}</p>
    <p class="t-body" style="left:120px; top:600px; width:560px;">${line}</p>`;

// 4　斜带交叉：朝左的尖角，被两道斜带切成四块
{
  const region = [[700, 540], [1240, 0], [1960, 0], [1960, 1080], [1240, 1080]];
  const w = 15; // 半个带宽
  // 带 1：(1060,1080)→(1920,220)；带 2：(1180,0)→(1920,740)
  const line = ([x1, y1], [x2, y2]) => { const a = y2 - y1, b = x1 - x2, n = Math.hypot(a, b); return [a / n, b / n, -(a * x1 + b * y1) / n]; };
  const [a1, b1, c1] = line([1060, 1080], [1920, 220]), [a2, b2, c2] = line([1180, 0], [1920, 740]);
  const piece = (s1, s2) => clipHalf(clipHalf(region, s1 * a1, s1 * b1, s1 * c1 - w), s2 * a2, s2 * b2, s2 * c2 - w);
  const pcs = [piece(1, 1), piece(1, -1), piece(-1, 1), piece(-1, -1)].sort((p, q) => centroid(p)[0] - centroid(q)[0]);
  pages.push({ photo: "look-grass.webp", pos: "50% 40%", veil: true, shapes: { c0: pcs[0], c1: pcs[1], c3: pcs[2], c4: pcs[3] }, extra: look(1, "Tall Grass", "A straw hat, white cotton, and a field nobody has cut all summer.") });
}

// 5　斜胶囊
{
  const ux = Math.cos(40 * D), uy = Math.sin(40 * D), ax = uy, ay = -ux;
  const spec = [[150, 620, -60], [210, 980, 120], [150, 760, -40], [120, 560, 160]];
  let o = 0;
  const pills = spec.map(([w, h, sh]) => {
    const k = o + w / 2; o += w + 46;
    const cx = 1120 + k * ux + sh * ax, cy = 300 + k * uy + sh * ay;
    return rotate(rrect(cx - w / 2, cy - h / 2, w, h, [w / 2, w / 2, w / 2, w / 2]), cx, cy, 40);
  });
  pages.push({ photo: "look-meadow.webp", pos: "50% 45%", veil: true, shapes: { c0: pills[0], c1: pills[1], c3: pills[2], c4: pills[3] }, extra: look(2, "Wildflower", "Sage linen that moves with the wind, and a meadow that moves with it.") });
}

// 6　S 形弧边：照片占右边；四块横条拼成一整块，看不出缝
const sEdge = (() => {
  const pts = [...cubic([1180, -30], [990, 250], [1060, 420], [1180, 560], 60), ...cubic([1180, 560], [1300, 700], [1260, 900], [1060, 1110], 60)];
  return (y) => { for (let i = 1; i < pts.length; i++) if (pts[i][1] >= y) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0 || 1); } return pts.at(-1)[0]; };
})();
const cuts = [-30, 270, 540, 810, 1110];
// 相邻两条上下各叠 20px、右边伸到画外：变形途中点对不齐也不会裂开缝（同一张照片，叠了看不出来）
const slices = (edge) => cuts.slice(0, 4).map((ya, i) => sliceRight(edge, ya - (i ? 20 : 0), cuts[i + 1] + (i < 3 ? 20 : 0)));
{
  const sl = slices(sEdge);
  pages.push({ photo: "look-tree.webp", pos: "50% 40%", veil: true, shapes: { c0: sl[0], c1: sl[1], c3: sl[2], c4: sl[3] },
    bands: { g0: band(sEdge, sEdge), g1: band(sEdge, sEdge), g2: band(sEdge, sEdge) },
    extra: look(3, "Under the Oak", "Dappled light, a white shirt, and nowhere else to be.") });
}

// 7　层叠波浪：照片和白之间夹三层绿纸
{
  const wv = (base) => (y) => base + 90 * Math.sin(y / 170 + 0.6) + 40 * Math.sin(y / 63 + 2) - 0.32 * y;
  const e0 = wv(1150), e1 = wv(1186), e2 = wv(1222), e3 = wv(1258);
  const sl = slices(e1); // 照片从中间那层纸底下开始：和最外层纸同一条边会抗锯齿出一道暗线
  pages.push({ photo: "look-forest.webp", pos: "50% 40%", veil: true, solidVeil: true, shapes: { c0: sl[0], c1: sl[1], c3: sl[2], c4: sl[3] },
    bands: { g0: band(e0, e1), g1: band(e1, e2), g2: band(e2, e3) },
    extra: look(4, "Pine &amp; Silk", "Emerald silk in the fog — the last look of the season.") });
}

// ---------- 没写的键收成点 ----------
const outline = pages.map(() => ({}));
pages.forEach((pg, i) => { for (const [k, v] of Object.entries(pg.shapes)) outline[i][k] = norm(v); });
const cents = (i) => Object.entries(pages[i].shapes).map(([k]) => [k, centroid(outline[i][k])]);
for (let i = 0; i < pages.length; i++) {
  for (const k of KEYS) {
    if (outline[i][k]) continue;
    // 参考位置：上一页这个键在哪（第一页看下一页）
    const ref = i > 0 ? centroid(outline[i - 1][k]) : centroid(outline[1][k] ?? outline[1].c0);
    let best = null, bd = Infinity;
    for (const [, c] of cents(i)) { const d = Math.hypot(c[0] - ref[0], c[1] - ref[1]); if (d < bd) { bd = d; best = c; } }
    outline[i][k] = point(best);
  }
}

// ---------- 写页面 ----------
const sections = pages.map((pg, i) => {
  const [bx, by, bw, bh] = pg.box ?? [0, 0, 1920, 1080];
  const layers = KEYS.map((k) =>
    `<img data-flip="${k}" data-flip-mode="cross" src="art/${pg.photo}" alt="" style="left:${bx}px; top:${by}px; width:${bw}px; height:${bh}px; object-fit:cover; object-position:${pg.pos ?? "50% 50%"}; ${clip(outline[i][k], [bx, by])}">`).join("\n    ");
  const bands = pg.bands ? Object.entries(pg.bands).map(([k, v], j) =>
    `<div data-flip="${k}" data-flip-mode="cross" class="${["s-accent-soft", "s-accent", "s-surface"][j]}" style="border-radius:0; left:0px; top:0px; width:1920px; height:1080px; ${clip(norm(v, { orient: false, n: 240 }))}"></div>`).join("\n    ") : "";
  return `
  <!-- ${i + 1} -->
  <section data-auto-animate data-auto-animate-duration="1.2" data-hold="3"${i === 0 ? ' data-page="cover"' : ""}>
    <div data-id="grad" class="s-wash" style="left:0px; top:0px; width:1920px; height:1080px; opacity:${pg.grad ? 1 : 0};"></div>
    ${pages[i + 1]?.veil && !pg.veil ? `<img data-flip="base" data-flip-mode="cross" src="art/${pg.photo}" alt="" style="left:0px; top:0px; width:1920px; height:1080px; object-fit:cover; opacity:0;">
    <div data-id="veil" style="background:var(--bg); pointer-events:none; left:0px; top:0px; width:1920px; height:1080px; opacity:0;"></div>` : ""}
    ${pg.veil ? `<img data-flip="base" data-flip-mode="cross" src="art/${pg.photo}" alt="" style="left:0px; top:0px; width:1920px; height:1080px; object-fit:cover; object-position:${pg.pos};">
    <div data-id="veil" style="background:var(--bg); pointer-events:none; left:0px; top:0px; width:1920px; height:1080px; opacity:${pg.solidVeil ? 0.94 : 0.84};"></div>` : ""}
    ${pg.under ?? ""}
    ${layers}
    ${bands}
    <div data-id="grain" class="s-grain" style="left:0px; top:0px; width:1920px; height:1080px; opacity:${pg.grad ? 0.22 : 0};"></div>${pg.extra}
  </section>`;
});

const SK = "../..";
const html = `<!doctype html>
<html lang="en" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 形状蒙版</title>
  <link rel="stylesheet" href="${SK}/node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="${SK}/node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="${SK}/runtime/tokens.css">
  <link rel="stylesheet" href="${SK}/runtime/themes/clearing.css">
  <link rel="stylesheet" href="${SK}/runtime/palettes/meadow.css">
</head>
<body>
<div class="reveal">
<!-- 转场计划（主题 Clearing，配色 meadow，版式 standard）
参考：Pinterest 上欧美时尚杂志的形状蒙版版式（方格格栅、融球、斜带切块、斜胶囊、弧边、波浪），每种做一页，形状之间全部用形态变换接起来。
做法：每个形状是一层铺满画布的照片（data-flip-mode="cross"），用 64 个点的 clip-path 裁出来；整份稿子同一组键
c0–c8（形状）、b0–b6（融球桥）、g0–g2（绿纸带）。哪一页用不到的键收成一个点，藏在离它最近的那块形状中心 ——
翻页时看起来是从那块里长出来、或者并进那块。点数一样，引擎逐点插值。
1→2  格栅 → 融球：九格的角变圆、并成三个胶囊和四个圆，桥从缝里长出来；底色渐变淡入，照片换成黑白
2→3  融球 → 融球窗：格子散开成一串大小不一的圆，桥重新接；空心字和绿圆后出
3→4  融球窗 → 斜带：圆和桥收拢成被两道斜带切开的尖角；照片铺满、压一层白
4→5  斜带 → 斜胶囊：四块拉长、倒圆，变成四根胶囊
5→6  斜胶囊 → 弧边：四根胶囊横过来、拼成一整块 S 形弧边
6→7  弧边 → 波浪：弧边起伏成波浪，三层绿纸从边上长出来
-->
<div class="slides">
${sections.join("\n")}
</div>
</div>
<script src="${SK}/node_modules/reveal.js/dist/reveal.js"></script>
<script src="${SK}/node_modules/gsap/dist/gsap.min.js"></script>
<script src="${SK}/runtime/engine.js"></script>
</body>
</html>
`;
fs.writeFileSync(path.join(DECK, "index.html"), html);
console.log("wrote", path.join(DECK, "index.html"));
