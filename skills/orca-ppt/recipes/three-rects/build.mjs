// 生成 three-rects 的样稿 index.html：node recipes/three-rects/build.mjs
// 三个矩形（中间的 core、两侧的 side）、两块折面（wing）、两块卡片（card）整份都是同一批元素，
// 每页只改它们的位置、尺寸和折面的多边形 —— 版式在折屏、紧贴条、左偏、右偏之间变。改样稿先改这里再跑一遍。
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

const DARK = 'background:color-mix(in oklch, var(--surface) 55%, var(--text));';
const SHADOW = 'box-shadow:0 24px 60px color-mix(in oklch, var(--surface) 18%, transparent);';
const TOP_ROUND = 'border-radius:var(--radius-l) var(--radius-l) 0 0;';
const TOP_ROUND_S = 'border-radius:var(--radius-s) var(--radius-s) 0 0;';
const box = (x, y, w, h) => `left:${x}px; top:${y}px; width:${w}px; height:${h}px;`;
// 新元素的延迟按这一页的转场时长等比放大（visual 规则：第一个 ≈ 时长 × 2/3），形状没落位字不出来
let K = 1;
const dl = (t) => `data-auto-animate-delay="${+(t * K).toFixed(2)}"`;
const pct = (n) => `${+n.toFixed(3)}%`;

// 折面：一个梯形，竖的那条长边贴着 core，短边落在侧面板边上（t 是侧面板比 core 缩进的高度，h 是框高）。
// 每页都是这同一个梯形，只改框的位置和宽度：折屏页宽 80 全露出来；紧贴条、左偏、右偏页宽 40，
// 中段被白面板盖住（折面排在卡片前面、画在它底下），只露出上下两个小三角 —— 原片四个角上的小三角就是这么来的。
// 不让多边形自己从梯形变成两个三角：网页里能逐点插值，导出 PPTX 后 PowerPoint 的平滑会重新取点，翻页途中折面锯齿状地抖。
// side = 'l' 时长边在框的右边，'r' 时在左边。
function wing(side, t, h) {
  const a = pct((t / h) * 100), b = pct(100 - (t / h) * 100);
  const near = side === 'l' ? '100%' : '0%';  // 长边（贴 core）
  const far = side === 'l' ? '0%' : '100%';   // 外边
  return `clip-path: polygon(${near} 0%, ${far} ${a}, ${far} ${b}, ${near} 100%);`;
}

// 图标：viewBox 96，画成 48×48，线宽 6，最多 3 条 path
const ICONS = {
  factory: ['M14 80V44l20 12V44l20 12V28h14v52Z', 'M14 80h68'],
  health: ['M48 20v56', 'M20 48h56', 'M48 86c22-10 34-24 34-44V20L48 10 14 20v22c0 20 12 34 34 44Z'],
  cart: ['M12 18h12l10 44h40l8-30H28', 'M38 80a4 4 0 1 0 0.1 0', 'M70 80a4 4 0 1 0 0.1 0'],
  book: ['M48 26C38 18 24 18 14 22v54c10-4 24-4 34 4 10-8 24-8 34-4V22c-10-4-24-4-34 4Z', 'M48 26v54'],
  leaf: ['M20 78C20 42 42 20 80 18c0 38-22 60-58 60Z', 'M20 78l34-34'],
  heart: ['M48 80 18 50a16 16 0 0 1 30-22 16 16 0 0 1 30 22Z'],
  chip: ['M28 28h40v40H28Z', 'M40 14v14M56 14v14M40 68v14M56 68v14', 'M14 40h14M14 56h14M68 40h14M68 56h14'],
  bolt: ['M54 10 22 54h24l-6 32 34-46H50Z'],
  coin: ['M48 14a34 34 0 1 0 0.1 0', 'M36 40h24M36 56h24', 'M48 40v28'],
  layers: ['M48 14 14 32l34 18 34-18Z', 'M14 50l34 18 34-18', 'M14 66l34 18 34-18'],
  sparkle: ['M48 12c4 20 16 32 36 36-20 4-32 16-36 36-4-20-16-32-36-36 20-4 32-16 36-36Z'],
  link: ['M40 56 56 40', 'M34 46l-8 8a12 12 0 0 0 16 16l8-8', 'M62 50l8-8a12 12 0 0 0-16-16l-8 8'],
  scan: ['M14 30V14h16M66 14h16v16M82 66v16H66M30 82H14V66', 'M30 48h36'],
  car: ['M16 64V48l10-20h44l10 20v16Z', 'M16 48h64', 'M28 72v6M68 72v6'],
  chat: ['M16 18h64v46H42L24 80V64h-8Z', 'M32 40h32'],
  shield: ['M48 10 16 22v24c0 20 14 34 32 40 18-6 32-20 32-40V22Z', 'M34 48l10 10 20-20'],
  eye: ['M8 48s14-26 40-26 40 26 40 26-14 26-40 26S8 48 8 48Z', 'M48 38a10 10 0 1 0 0.1 0'],
  doc: ['M24 10h32l18 18v58H24Z', 'M36 48h26M36 64h26'],
  tag: ['M14 14h34l36 36-34 34-36-36Z', 'M34 34a2 2 0 1 0 0.1 0'],
  lock: ['M22 44h52v40H22Z', 'M32 44V32a16 16 0 0 1 32 0v12', 'M48 60v10'],
  scale: ['M48 14v68M28 82h40', 'M16 30h64', 'M16 30 8 54h16Zm64 0-8 24h16Z'],
  eyeglass: ['M14 60a14 14 0 1 0 0.1 0M82 60a14 14 0 1 0 0.1 0', 'M28 60c6-6 34-6 40 0', 'M14 60 22 24M82 60 74 24'],
  robot: ['M22 36h52v40H22Z', 'M48 36V20', 'M38 56h0M58 56h0'],
  team: ['M34 40a12 12 0 1 0 0.1 0M66 40a12 12 0 1 0 0.1 0', 'M12 80c2-14 12-22 22-22s20 8 22 22', 'M48 80c2-14 8-22 18-22s20 8 22 22'],
};

function item({ x, y, icon, title, desc, on }) {
  const titleTone = on === 'soft' ? ' t-on-accent' : '';
  const descTone = on === 'soft' ? ' t-on-accent' : ' t-dim';
  const paths = ICONS[icon].map((d) => `<path class="l-on-surface" d="${d}"/>`).join('');
  return [
    `    <div class="s-surface" ${dl(0.8)} style="${box(x, y, 64, 64)} border-radius:50%;"></div>`,
    `    <svg viewBox="0 0 96 96" ${dl(0.8)} style="${box(x + 8, y + 8, 48, 48)}">${paths}</svg>`,
    `    <p class="t-body${titleTone}" ${dl(0.8)} style="left:${x + 88}px; top:${y - 4}px; width:280px;">${title}</p>`,
    `    <p class="t-label${descTone}" ${dl(0.88)} style="left:${x + 88}px; top:${y + 48}px; width:280px;${on === 'soft' ? ' opacity:0.75;' : ''}">${desc}</p>`,
  ].join('\n');
}

// 一栏的抬头：标题 + 一行小字，按栏居中
function head({ x, w, top, title, sub, on }) {
  const tone = on === 'surface' ? ' t-on-surface' : '';
  const subTone = on === 'surface' ? ' t-on-surface' : ' t-dim';
  return [
    `    <p class="t-h2${tone}" ${dl(0.7)} style="left:${x}px; top:${top}px; width:${w}px; text-align:center;">${title}</p>`,
    `    <p class="t-label${subTone}" ${dl(0.7)} style="left:${x}px; top:${top + 72}px; width:${w}px; text-align:center;${on === 'surface' ? ' opacity:0.75;' : ''}">${sub}</p>`,
    `    <div class="${on === 'surface' ? 's-surface-2' : 's-surface'}" ${dl(0.7)} style="left:${x + w / 2 - 20}px; top:${top + 120}px; width:40px; height:4px; border-radius:0;"></div>`,
  ].join('\n');
}

// core 里的数字：两个小数字 + 一个大数字 + 出处
// 文本框都写宽度：导出 PPTX 时中文落到微软雅黑，比苹方宽，按网页量的宽度导会把「万亿」挤成两行
function stats({ x, top, small, big, title }) {
  // 出处每页写上这一栏的名字：一模一样的字会被 reveal 自动配对，从上一页飞过来
  const source = `示例数据 · ${title}`;
  const out = [];
  small.forEach(([n, unit, label], i) => {
    const sx = x + i * 232;
    out.push(`    <p class="t-h1 t-on-surface" ${dl(0.8)} style="left:${sx}px; top:${top}px; width:216px;">${n}<span class="t-h2 t-on-surface">${unit}</span></p>`);
    out.push(`    <p class="t-label t-on-surface" ${dl(0.88)} style="left:${sx}px; top:${top + 92}px; width:216px; opacity:0.75;">${label}</p>`);
  });
  const [n, unit, label] = big;
  // 四位数的 t-display 已经占满 core 的宽度：单位挪到下面那行说明前面
  const wide = n.length >= 4;
  const tail = wide ? '' : `<span class="t-h2 t-on-surface">${unit}</span>`;
  out.push(`    <p class="t-display t-on-surface" ${dl(0.88)} style="left:${x}px; top:${top + 172}px; width:432px;">${n}${tail}</p>`);
  out.push(`    <p class="t-label t-on-surface" ${dl(0.96)} style="left:${x}px; top:${top + 352}px; width:432px; opacity:0.75;">${wide ? `${unit} · ` : ''}${label}</p>`);
  out.push(`    <p class="t-label t-on-surface" ${dl(0.96)} style="left:${x}px; top:${top + 400}px; width:432px; opacity:0.5;">${source}</p>`);
  return out.join('\n');
}

// —— 几何：每种版式下 9 个形状的位置。y 方向 core 240–1000，侧面板缩进 40（280–960）
const T = 40, CORE_Y = 240, CORE_H = 760, SIDE_Y = 280, SIDE_H = 680;
const LAYOUTS = {
  // 封面 / 结尾：三个普通矩形，中间高、两边矮，隔开；折面是完整的梯形，藏在 core 底下（core 排在它后面，盖住它）。
  // 不压成一条线：面积为 0 的多边形网页里插值没问题，PowerPoint 的平滑会重新取点，翻页途中折面歪成一条发浅的薄片
  plain: {
    core: [680, 160, 560, 760],
    side: { l: [160, 240, 400, 600], r: [1360, 240, 400, 600] },
    wing: { l: [680, 160, 80, 760], r: [1160, 160, 80, 760] },
  },
  // 折屏：三块用深色梯形连起来（原片第一段）
  fold: {
    core: [680, CORE_Y, 560, CORE_H],
    side: { l: [120, SIDE_Y, 480, SIDE_H], r: [1320, SIDE_Y, 480, SIDE_H] },
    wing: { l: [600, CORE_Y, 80, CORE_H], r: [1240, CORE_Y, 80, CORE_H] },
    card: { l: [160, 480, 400, 440, 'soft'], r: [1360, 480, 400, 440, 'soft'] },
  },
  // 紧贴条：两边白面板贴住 core，折面收成四角的小三角，紫色侧面板缩成后面露出来的半圆角标签（原片第二段）
  band: {
    core: [680, CORE_Y, 560, CORE_H],
    side: { l: [120, 400, 80, 440], r: [1720, 400, 80, 440] },
    wing: { l: [640, CORE_Y, 40, CORE_H], r: [1240, CORE_Y, 40, CORE_H] },
    card: { l: [160, SIDE_Y, 520, SIDE_H, 'white'], r: [1240, SIDE_Y, 520, SIDE_H, 'white'] },
  },
  // 左偏：core 挪到左边，左白面板缩成 core 外沿的一条，右白面板拉宽（原片第三段）
  left: {
    core: [160, CORE_Y, 560, CORE_H],
    side: { l: [160, 400, 80, 440], r: [1720, 400, 80, 440] },
    wing: { l: [120, CORE_Y, 40, CORE_H], r: [720, CORE_Y, 40, CORE_H] },
    card: { l: [120, SIDE_Y, 40, SIDE_H, 'white'], r: [720, SIDE_Y, 1040, SIDE_H, 'white'] },
  },
  // 右偏：左偏的镜像
  right: {
    core: [1200, CORE_Y, 560, CORE_H],
    side: { l: [120, 400, 80, 440], r: [1680, 400, 80, 440] },
    wing: { l: [1160, CORE_Y, 40, CORE_H], r: [1760, CORE_Y, 40, CORE_H] },
    card: { l: [160, SIDE_Y, 1040, SIDE_H, 'white'], r: [1760, SIDE_Y, 40, SIDE_H, 'white'] },
  },
};

function shapes(name) {
  const L = LAYOUTS[name];
  const out = [];
  for (const s of ['l', 'r']) {
    const [x, y, w, h] = L.side[s];
    // 侧面板整份都是直角：缩成白面板后面的标签时也不圆角。导出 PPTX 后直角矩形 ↔ 圆角矩形
    // PowerPoint 的平滑变不好，顶上会卷出一个歪的弧；都是直角就只是缩放
    out.push(`    <div class="s-surface" data-id="side-${s}" style="${box(x, y, w, h)} border-radius:0;"></div>`);
  }
  // 折面排在卡片前面（画在卡片底下）：紧贴条页白面板盖住折面的中段，只露出上下两个小三角
  for (const s of ['l', 'r']) {
    const [x, y, w, h] = L.wing[s];
    out.push(`    <div class="s-surface" data-id="wing-${s}" style="${box(x, y, w, h)} border-radius:0; ${DARK} ${wing(s, T, h)}"></div>`);
  }
  if (L.card) {
    for (const s of ['l', 'r']) {
      const [x, y, w, h, tone] = L.card[s];
      const cls = tone === 'soft' ? 's-accent-soft' : 's-surface-2';
      // 白面板也只圆上面两个角（主题最小的圆角，看不出来）：和浅色卡片是同一种形状，
      // 导出 PPTX 都是「同侧圆角矩形」，平滑只改圆角大小；一边圆角一边直角，PowerPoint 在两种形状之间变会扭
      const look = tone === 'soft' ? TOP_ROUND : `${TOP_ROUND_S} ${SHADOW}`;
      const delay = name === 'fold' ? ` ${dl(0.6)}` : '';
      out.push(`    <div class="${cls}" data-id="card-${s}"${delay} style="${box(x, y, w, h)} ${look}"></div>`);
    }
  }
  const [x, y, w, h] = L.core;
  out.push(`    <div class="s-surface" data-id="core" style="${box(x, y, w, h)} border-radius:0;"></div>`);
  if (name !== 'plain') {
    out.push(`    <img src="art/skyline.webp" alt="" data-id="skyline" style="${box(x, y + h - 300, w, 300)} object-fit:cover; object-position:50% 100%;">`);
  }
  return out.join('\n');
}

// 页眉：标题 + 一行小字，两角的网络装饰整份不动
function header(title, sub) {
  return [
    `    <img src="art/network.webp" alt="" data-id="net-l" style="${box(120, 80, 160, 160)}">`,
    `    <img src="art/network.webp" alt="" data-id="net-r" style="${box(1640, 80, 160, 160)} scale:-1 1;">`,
    `    <p class="t-h1 t-accent" ${dl(0.6)} style="left:320px; top:84px; width:1280px; text-align:center;">${title}</p>`,
    `    <p class="t-label t-dim" ${dl(0.7)} style="left:320px; top:184px; width:1280px; text-align:center;">${sub}</p>`,
  ].join('\n');
}

// 折屏和紧贴条：一总两分。左右两栏各 3 条，中间是数字
function triptych(layout, d) {
  const L = LAYOUTS[layout];
  const on = layout === 'fold' ? 'soft' : 'white';
  const sideOn = layout === 'fold' ? 'surface' : 'bg';
  const out = [header(d.title, d.sub), shapes(layout)];
  for (const s of ['l', 'r']) {
    const col = d[s];
    const [cx, , cw] = layout === 'fold' ? L.side[s] : L.card[s];
    out.push(head({ x: cx, w: cw, top: 316, title: col.title, sub: col.sub, on: sideOn }));
    const [kx] = L.card[s];
    const ix = layout === 'fold' ? kx + 32 : kx + 64;
    col.items.forEach((it, i) => out.push(item({ x: ix, y: 528 + i * 136, ...it, on })));
  }
  const [cx, , cw] = L.core;
  out.push(head({ x: cx, w: cw, top: 286, title: d.c.title, sub: d.c.sub, on: 'surface' }));
  out.push(stats({ x: cx + 64, top: 470, ...d.c }));
  return out.join('\n');
}

// 左偏 / 右偏：core 一栏数字，宽白面板两列 × 3 条
function offset(layout, d) {
  const L = LAYOUTS[layout];
  const wide = layout === 'left' ? L.card.r : L.card.l;
  const out = [header(d.title, d.sub), shapes(layout)];
  const [cx, , cw] = L.core;
  out.push(head({ x: cx, w: cw, top: 286, title: d.c.title, sub: d.c.sub, on: 'surface' }));
  out.push(stats({ x: cx + 64, top: 470, ...d.c }));
  const [wx, , ww] = wide;
  out.push(head({ x: wx, w: ww, top: 316, title: d.w.title, sub: d.w.sub, on: 'bg' }));
  d.w.items.forEach((it, i) => {
    const colX = wx + 80 + (i % 2) * 480;
    out.push(item({ x: colX, y: 528 + Math.floor(i / 2) * 136, ...it, on: 'white' }));
  });
  return out.join('\n');
}

function plain({ kicker, title, sub }) {
  const [x, y, w] = LAYOUTS.plain.core;
  return [
    shapes('plain'),
    `    <p class="t-label t-on-surface" ${dl(0.6)} style="left:${x}px; top:${y + 200}px; width:${w}px; text-align:center; opacity:0.75;">${kicker}</p>`,
    `    <p class="t-h1 t-on-surface" ${dl(0.7)} style="left:${x}px; top:${y + 270}px; width:${w}px; text-align:center;">${title[0]}</p>`,
    `    <p class="t-h1 t-on-surface" ${dl(0.78)} style="left:${x}px; top:${y + 370}px; width:${w}px; text-align:center;">${title[1]}</p>`,
    `    <div class="s-surface-2" ${dl(0.86)} style="left:${x + w / 2 - 20}px; top:${y + 492}px; width:40px; height:4px; border-radius:0;"></div>`,
    `    <p class="t-label t-on-surface" ${dl(0.86)} style="left:${x}px; top:${y + 536}px; width:${w}px; text-align:center; opacity:0.75;">${sub}</p>`,
  ].join('\n');
}


const PAGES = [
  {
    note: '1　封面：三个普普通通的矩形，中间高、两边矮，隔开放；标题写在中间那块上',
    attrs: 'data-hold="3" data-page="cover"',
    body: () => plain({ kicker: 'ANNUAL REPORT · 2026', title: ['AI 产业', '年度报告'], sub: '人工智能产业研究组' }),
  },
  {
    note: '2　折屏 · 一总两分：两边挪过来贴住，深色梯形从 core 的边上折出来；两边垫上浅色半圆角卡片，接缝处一道光',
    attrs: 'data-hold="4"',
    body: () => triptych('fold', {
      title: 'AI：开启智能时代的新篇章', sub: '人工智能正以前所未有的速度，重塑产业格局、改变社会生活',
      l: { title: '产业机遇', sub: 'AI 赋能千行百业', items: [
        { icon: 'factory', title: '智能制造', desc: '推动工业智能化转型' },
        { icon: 'health', title: '智慧医疗', desc: '加速诊疗与新药研发' },
        { icon: 'cart', title: '智慧零售', desc: '重塑消费与服务体验' },
      ] },
      c: { title: '目前发展', sub: 'AI 引领社会进步', small: [['88', '%', '组织已采用 AI'], ['53', '%', '生成式 AI 渗透']], big: ['9527', '亿美元', '全球企业 AI 投资'] },
      r: { title: '社会影响', sub: '让科技更有温度', items: [
        { icon: 'book', title: '教育普惠', desc: '优质资源共享共建' },
        { icon: 'leaf', title: '绿色发展', desc: '优化能源利用效率' },
        { icon: 'heart', title: '民生福祉', desc: '让服务触手可及' },
      ] },
    }),
  },
  {
    note: '3　紧贴条：折面收成四角的小三角，浅色卡片撑成贴住 core 的白面板，紫色侧面板缩到白面板后面，只露出一截半圆角',
    attrs: 'data-hold="4"',
    body: () => triptych('band', {
      title: '技术突破：三块底座同时升级', sub: '算力、模型、数据，一个都不能少',
      l: { title: '算力', sub: '从训练走向推理', items: [
        { icon: 'chip', title: '智算中心', desc: '集群规模持续扩大' },
        { icon: 'bolt', title: '国产芯片', desc: '适配生态逐步完善' },
        { icon: 'coin', title: '推理成本', desc: '单位成本快速下降' },
      ] },
      c: { title: '大模型', sub: '能力边界不断外扩', small: [['300', '+', '已发布大模型'], ['10', '×', '推理效率提升']], big: ['4.2', '万亿', '日均 Token 调用量'] },
      r: { title: '数据', sub: '高质量数据集', items: [
        { icon: 'layers', title: '数据标注', desc: '产业链日趋成熟' },
        { icon: 'sparkle', title: '合成数据', desc: '补足长尾场景' },
        { icon: 'link', title: '数据流通', desc: '确权与交易试点' },
      ] },
    }),
  },
  {
    note: '4　左偏：core 挪到左边，左白面板缩成 core 外沿的一条，右白面板拉宽成两列',
    attrs: 'data-hold="4" data-auto-animate-duration="1.2"',
    body: () => offset('left', {
      title: '应用落地：从试点走向规模化', sub: '六大场景率先跑通商业闭环',
      c: { title: '规模化元年', sub: '应用开始赚钱', small: [['62', '%', '企业已上线应用'], ['35', '%', '平均降本幅度']], big: ['4800', '亿元', 'AI 应用市场规模'] },
      w: { title: '六大场景', sub: '先在高频、可量化的环节落地', items: [
        { icon: 'scan', title: '工业质检', desc: '缺陷识别替代人眼' },
        { icon: 'health', title: '辅助诊断', desc: '影像初筛提速' },
        { icon: 'book', title: '个性化教学', desc: '一人一份学习路径' },
        { icon: 'shield', title: '智能风控', desc: '实时识别异常交易' },
        { icon: 'car', title: '自动驾驶', desc: '干线物流先行' },
        { icon: 'chat', title: '智能客服', desc: '七成咨询自动解决' },
      ] },
    }),
  },
  {
    note: '5　右偏：core 横穿整页挪到右边，左右两块白面板换位',
    attrs: 'data-hold="4" data-auto-animate-duration="1.2"',
    body: () => offset('right', {
      title: '风险与治理：发展和安全并重', sub: '规则跟上技术，产业才走得远',
      c: { title: '治理进展', sub: '从原则走向细则', small: [['40', '+', '国家和地区立法'], ['76', '%', '企业设专职岗位']], big: ['12', '项', '国家标准发布'] },
      w: { title: '治理框架', sub: '六条底线贯穿模型全生命周期', items: [
        { icon: 'lock', title: '数据安全', desc: '分级分类保护' },
        { icon: 'eye', title: '算法透明', desc: '关键决策可解释' },
        { icon: 'doc', title: '版权保护', desc: '训练数据合规授权' },
        { icon: 'tag', title: '内容标识', desc: '生成内容显式标注' },
        { icon: 'shield', title: '隐私保护', desc: '最小必要采集' },
        { icon: 'scale', title: '伦理审查', desc: '高风险场景先评估' },
      ] },
    }),
  },
  {
    note: '6　回到折屏：core 挪回中间，白面板缩回浅色卡片，四角的小三角重新展开成折面',
    attrs: 'data-hold="4" data-auto-animate-duration="1.2"',
    body: () => triptych('fold', {
      title: '未来展望：迈向通用智能', sub: '技术和产业两条线一起往前走',
      l: { title: '技术方向', sub: '更聪明，也更便宜', items: [
        { icon: 'layers', title: '多模态融合', desc: '看、听、说一体' },
        { icon: 'chip', title: '端侧部署', desc: '手机电脑本地运行' },
        { icon: 'robot', title: '具身智能', desc: '走进工厂和家庭' },
      ] },
      c: { title: '三个判断', sub: '未来三年的关键变量', small: [['2', '×', '算力需求年增'], ['1/10', '', '推理成本降至']], big: ['1', '万亿', '全球市场规模（美元）'] },
      r: { title: '产业方向', sub: '从工具走向伙伴', items: [
        { icon: 'sparkle', title: 'AI 原生应用', desc: '重写软件形态' },
        { icon: 'team', title: '智能体协作', desc: '多个 Agent 分工' },
        { icon: 'eyeglass', title: '人机共创', desc: '人定方向，AI 执行' },
      ] },
    }),
  },
  {
    note: '7　结尾：卡片退场，折面缩回 core 底下，三块矩形分开，回到封面的样子',
    attrs: 'data-hold="3"',
    body: () => plain({ kicker: 'THANK YOU', title: ['谢谢', '观看'], sub: '人工智能产业研究组 · 2026' }),
  },
];

const plan = `<!-- 转场计划（主题 Clearing，配色 violet，版式 standard）
参考：抖音 @PPT了个T《PPT排版用三个矩形也能排出花样来？！》。
做法照原片：一个矩形，左右各放一个稍小的矩形，中间用深色梯形连起来，就有了分区和立体感（折屏）；
两边垫浅色半圆角矩形放内容，接缝处垫光线，一总两分。还是这三个矩形，紧挨在一起、中间深两边白、四角插小三角、
两边各插一个半圆角矩形（紧贴条）；再把中间那块往一边挪（左偏、右偏）。
整份是同一批形状：core、side-l/r、wing-l/r、card-l/r 每页都在，只改位置、尺寸和折面的多边形。
折面整份是同一个梯形 clip-path，只改框：折屏页宽 80 全露；紧贴条、偏移页宽 40，中段被白面板盖住，只露出上下两个小三角；封面、结尾藏在 core 底下。
1→2  关系：三个普通矩形拼成屏风          手法：形态变换（两边挪过来，折面从 core 底下滑出来；卡片和字等形状落位再上浮）
2→3  关系：同一组矩形换一种排版风格      手法：形态变换（折面收成小三角，浅色卡片撑成白面板，紫色侧面板缩成后面的标签）
3→4  关系：中间那块往左挪                手法：形态变换（整组重排，白面板一次拉宽 500 多，1.2 秒）
4→5  关系：中间那块挪到另一边            手法：形态变换（横穿整页，1.2 秒）
5→6  关系：收回折屏                      手法：形态变换（1.2 秒）
6→7  关系：讲完了，拆回三个矩形          手法：形态变换
示例内容：一份 AI 产业年度报告，数字是示例，标了「示例数据」；两张装饰图（科技城市光效、网络节点）是 codex-imagegen 生成的。
-->`;

const sections = PAGES.map((p) => {
  const dur = +(p.attrs.match(/data-auto-animate-duration="([0-9.]+)"/)?.[1] ?? 0.9);
  // 1.2 秒的页 core 要横穿半屏，字等它基本停稳再出：延迟放大 1.4 倍（最后一个 1.34，仍在 时长 + 0.3 以内）
  K = dur > 0.9 ? 1.4 : 1;
  return `  <!-- ${p.note} -->
  <section data-auto-animate ${p.attrs}>
${p.body()}
  </section>`;
}).join('\n\n');

const html = `<!doctype html>
<html lang="zh-CN" data-layout="standard">
<head>
  <meta charset="utf-8">
  <title>同款 · 三矩形排版</title>
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reset.css">
  <link rel="stylesheet" href="../../node_modules/reveal.js/dist/reveal.css">
  <link rel="stylesheet" href="../../runtime/tokens.css">
  <link rel="stylesheet" href="../../runtime/themes/clearing.css">
  <link rel="stylesheet" href="../../runtime/palettes/violet.css">
</head>
<body>
<div class="reveal">
${plan}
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
