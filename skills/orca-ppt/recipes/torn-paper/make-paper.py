# 生成撕边（torn-edges.png）和纸卷（torn-roll.png），打印填色多边形的百分比坐标。
# 画布坐标：撕开的区域占 box = (0,0) 起、宽 1060、高 1080（整高，check-deck 不按安全区量）。
# 撕边在 RX 处钻进纸卷；纸卷的上下两头正好接住上下两条撕边。
# 全部按 SS 倍画，最后缩小，边缘自然抗锯齿。随机种子固定，重跑结果不变。
#
# 只在要改撕边形状时跑（样稿的 art/ 里已经是它的输出）：
#   uv run --with numpy --with pillow python make-paper.py art [揭开位置% ...]
# 打印三样：填色多边形的 clip-path（抄进每页 tear 组里的 .s-surface-2）、
# 以及每个揭开位置（tear 组 clip-path 右边两点的 %）对应的纸卷 left / top / height。
import sys
import numpy as np
from PIL import Image, ImageFilter

OUT = sys.argv[1]
SS = 2
rng = np.random.default_rng(11)
BW, BH = 1060, 1080
RX = 1010                     # 撕边进纸卷的 x
ROLL_W = 110                  # 纸卷直径


def fbm(n, octaves):
    """1D 分形噪声，octaves = [(波长px, 振幅px)]，按画布 px 给，内部乘 SS。"""
    out = np.zeros(n)
    for step, amp in octaves:
        step *= SS
        k = int(n // step) + 3
        pts = rng.normal(0, 1, k)
        out += amp * SS * np.interp(np.arange(n) / step, np.arange(k), pts)
    return out


def noise2d(h, w, scale, seed):
    """平滑 2D 噪声：低分辨率随机场放大。"""
    r = np.random.default_rng(seed)
    small = r.random((max(2, h // scale), max(2, w // scale)))
    return np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255


W, H = BW * SS, BH * SS
xs = np.arange(W)
X = xs / SS
meander = [(160, 10), (55, 6), (16, 3), (6, 1.2)]
top_c = (200 + (391 - 200) * X / RX) * SS + fbm(W, meander)
bot_c = (900 + (826 - 900) * X / RX) * SS + fbm(W, meander)
wid = lambda: (13 + np.abs(fbm(W, [(90, 7), (25, 4), (7, 2)])))
w_top, w_bot = wid() * SS, wid() * SS

yy = np.arange(H)[:, None].astype(float)
fib = noise2d(H, W, 3 * SS, 1) - 0.5                       # 细纤维感的毛边
fib2 = noise2d(H, W, 9 * SS, 2) - 0.5


def band(c, w, outward):
    """outward=-1：白边往上长（上边）；+1：往下长（下边）。白边往纸面里多压 4px，盖住填色的边。
    返回 alpha 和深度（0 在外缘最白，1 在靠纸面那侧）。"""
    rough = (fib * 9 + fib2 * 7) * SS
    if outward < 0:
        lo, hi = c[None, :] - w[None, :], c[None, :] + 4 * SS
        a = np.clip((yy - lo + rough) / (2.5 * SS), 0, 1) * np.clip((hi - yy + 1) / SS, 0, 1)
        depth = np.clip((yy - lo) / (hi - lo), 0, 1)
    else:
        lo, hi = c[None, :] - 4 * SS, c[None, :] + w[None, :]
        a = np.clip((yy - lo + 1) / SS, 0, 1) * np.clip((hi - yy + rough) / (2.5 * SS), 0, 1)
        depth = np.clip((hi - yy) / (hi - lo), 0, 1)
    return a, depth


a_t, dep_t = band(top_c, w_top, -1)
a_b, dep_b = band(bot_c, w_bot, +1)
alpha = np.maximum(a_t, a_b)
depth = np.where(a_t >= a_b, dep_t, dep_b)

# 散在外缘的纤维丝：从外缘往外伸的短细线
fibers = np.zeros((H, W))
for c, w, outward in ((top_c, w_top, -1), (bot_c, w_bot, 1)):
    for _ in range(int(BW / 2.2)):
        x0 = rng.uniform(0, W - 1)
        y0 = c[int(x0)] + outward * w[int(x0)] * rng.uniform(0.7, 1.05)
        ang = np.deg2rad(rng.normal(0, 38)) + (np.pi / 2 if outward > 0 else -np.pi / 2)
        L = rng.uniform(4, 15) * SS
        bend = rng.normal(0, 0.03)
        a0 = rng.uniform(0.35, 0.85)
        for t in np.linspace(0, 1, int(L)):
            th = ang + bend * t * L
            px = int(x0 + np.cos(th) * t * L)
            py = int(y0 + np.sin(th) * t * L)
            if 0 <= px < W and 0 <= py < H:
                fibers[py, px] = max(fibers[py, px], a0 * (1 - 0.6 * t))
alpha = np.maximum(alpha, fibers)
alpha[:, int((RX + 30) * SS):] = 0                         # 纸卷正中以右不用画（纸卷柱面 990–1100）

# 颜色：外缘最白，靠纸面一侧略灰（纸的断面厚度），加一点纸纹
grain = noise2d(H, W, 2 * SS, 3) * 10
tone = 250 - 16 * depth + grain - 5
rgb = np.stack([tone + 2, tone + 1, tone - 3], -1)
edge = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
edge = Image.fromarray(edge, 'RGBA')

# 投影：落在背景上，往下偏一点
sh_a = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5 * SS))
shadow = Image.new('RGBA', (W, H), (45, 40, 25, 0))
shadow.putalpha(sh_a.point(lambda v: int(v * 0.38)))
canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
canvas.alpha_composite(shadow, (0, 3 * SS))
canvas.alpha_composite(edge)
canvas.resize((BW, BH), Image.LANCZOS).save(f'{OUT}/torn-edges.png')

# 填色多边形：沿撕边中线密取点，压在白边下面
n = 40
px = np.linspace(0, RX + 20, n)
idx = np.clip((px * SS).astype(int), 0, W - 1)
pts = [(x, top_c[i] / SS + 2) for x, i in zip(px, idx)] + \
      [(x, bot_c[i] / SS - 2) for x, i in zip(px[::-1], idx[::-1])]
print('clip-path: polygon(' + ', '.join(f'{x / BW * 100:.2f}% {y / BH * 100:.2f}%' for x, y in pts) + ')')

# —— 纸卷：竖着的圆柱，上下两头是撕边绕在柱面上的斜弧 ——
PAD = 30
y_top = top_c[int(RX * SS)] / SS
y_bot = bot_c[int(RX * SS)] / SS
RH = int(y_bot - y_top) + 2 * PAD + 40
RWc = ROLL_W + 2 * PAD
rw, rh = RWc * SS, RH * SS
u = np.linspace(-1, 1, ROLL_W * SS)                       # 柱面横坐标
# 光从左上来：左侧亮、右侧渐暗，靠左一道高光，最右一条暗边
light = 0.80 + 0.16 * np.cos((u + 0.35) * 1.4) + 0.07 * np.exp(-((u + 0.5) / 0.10) ** 2) \
    - 0.20 * np.clip(u - 0.55, 0, 1) / 0.45
col = np.clip(light * 252, 0, 255)
slope = (391 - 200) / RX                                   # 撕边在这里的斜率，绕到柱面上就是斜弧
arc = 10 * np.sqrt(np.clip(1 - u ** 2, 0, 1))              # 柱面上的弧，正中最低
top_y = PAD + 20 + (u + 1) / 2 * ROLL_W * slope * 0.6 - arc + 0
bot_y = PAD + 20 + (y_bot - y_top) + (u + 1) / 2 * ROLL_W * -0.08 * 0.6 + arc
rough_t = fbm(ROLL_W * SS, [(18, 2.5), (5, 1.5)]) / SS
rough_b = fbm(ROLL_W * SS, [(18, 2.5), (5, 1.5)]) / SS
img = np.zeros((rh, rw, 4))
Y = np.arange(rh)[:, None] / SS
x0 = PAD * SS
grain = noise2d(rh, ROLL_W * SS, 2 * SS, 4) * 8
a = np.clip((Y - (top_y + rough_t)[None, :]) * SS / 1.5, 0, 1) * np.clip(((bot_y + rough_b)[None, :] - Y) * SS / 1.5, 0, 1)
c = col[None, :] + grain - 4
img[:, x0:x0 + ROLL_W * SS, 0] = c + 1
img[:, x0:x0 + ROLL_W * SS, 1] = c
img[:, x0:x0 + ROLL_W * SS, 2] = c - 5
img[:, x0:x0 + ROLL_W * SS, 3] = a * 255
# 两头的断面：沿着上下弧一道略灰的窄边，看得出纸卷是卷起来的一层层
for yb, sgn in ((top_y + rough_t, 1), (bot_y + rough_b, -1)):
    for j in range(ROLL_W * SS):
        y_edge = yb[j] * SS
        for k in range(int(5 * SS)):
            yy_ = int(y_edge + sgn * k)
            if 0 <= yy_ < rh and img[yy_, x0 + j, 3] > 0:
                img[yy_, x0 + j, :3] *= 0.90 + 0.10 * (k / (5 * SS))
roll = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), 'RGBA')
ra = roll.getchannel('A').filter(ImageFilter.GaussianBlur(8 * SS))
rs = Image.new('RGBA', (rw, rh), (35, 30, 20, 0))
rs.putalpha(ra.point(lambda v: int(v * 0.5)))
out = Image.new('RGBA', (rw, rh), (0, 0, 0, 0))
out.alpha_composite(rs, (9 * SS, 5 * SS))
out.alpha_composite(roll)
out.resize((RWc, RH), Image.LANCZOS).save(f'{OUT}/torn-roll.png')
# 纸卷要卡在揭开的那条边上：圆心 = 揭开位置 − 15px，柱面上下两头 = 那里的上下撕边。
# 画外（x < 0）的撕边按直线延长。纸卷图竖向缩放，宽度不变。
def edge_at(x):
    if 0 <= x < W / SS:
        return top_c[int(x * SS)] / SS, bot_c[int(x * SS)] / SS
    return 200 + (391 - 200) * x / RX, 900 + (826 - 900) * x / RX

stops = [float(a) for a in sys.argv[2:]] or [-12, 83, 100]
print(f'纸卷图 {RWc}×{RH}')
for f in stops:
    front = f / 100 * BW
    centre = front - 15
    yt, yb = (391, 826) if f == 100 else edge_at(centre)
    k = (yb - yt) / (y_bot - y_top)
    print(f'揭开 {f:g}%：left:{front - 15 - ROLL_W / 2 - PAD:.0f}px; top:{yt - (PAD + 20) * k:.0f}px; width:{RWc}px; height:{RH * k:.0f}px;')
