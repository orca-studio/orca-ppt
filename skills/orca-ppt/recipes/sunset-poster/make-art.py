# 杀死比尔转场的素材（除了实景照片和楼群抠图）。随机种子固定，重跑结果不变。
#   sky.png、sun.png                    落日海报的天空（上半屏橙黄渐变）和落日（红到黄的大圆）
#   water-loop.webp                     黑水面，细碎的闪光一闪一闪（循环动图）
#   birds-far.webp / birds-near.webp    飞鸟两层，1920×560 左右无缝，30fps 扇翅膀（循环动图，平移交给 .s-drift）
#   title-<城市>.png                    金属质感的城市英文名（Impact、宽字距）
#   reflection-<城市>.webp              楼群倒影，水波一直荡（循环动图），由 tower-<城市>.webp 翻转得到
# 用法：uv run --with numpy --with pillow python make-art.py art chongqing:CHONGQING shanghai:SHANGHAI guangzhou:GUANGZHOU
#   每个城市要先有 art/tower-<城市>.webp：整幅画布大小的透明底抠图（cutout.swift 或 cutout-sky.py 抠出 PNG 再转 WebP）。
#   抠图存 WebP 不存 PNG：官网构建会把 300KB 以上的 PNG 当照片转成 JPEG，透明底就没了。
import math
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps

ART = sys.argv[1]
CITIES = [a.split(':') for a in sys.argv[2:]]
W, H, HZ = 1920, 1080, 560          # 地平线 y=560
rng = np.random.default_rng(3)
SS = 3


def save_anim(frames, path, ms, quality=78):
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=ms, loop=0,
                   lossless=False, quality=quality, alpha_quality=90, method=5)


def grad(h, w, stops):
    ys = np.linspace(0, 1, h)
    out = np.zeros((h, w, 3))
    for c in range(3):
        out[:, :, c] = np.interp(ys, [s for s, _ in stops], [col[c] for _, col in stops])[:, None]
    return out


hexc = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))

# —— 天空、落日 ——
sky = grad(HZ, W, [(0, hexc('#EE7A06')), (0.55, hexc('#F3A11A')), (0.92, hexc('#F7BE34')), (1, hexc('#F9CB4A'))])
Image.fromarray(sky.astype(np.uint8)).save(f'{ART}/sky.png')
D = 900
yy, xx = np.mgrid[0:D, 0:D] / (D - 1)
t = np.clip((xx * 0.55 + yy * 0.75) / 1.3, 0, 1)
stops = [(0, hexc('#E3141B')), (0.45, hexc('#EE5A22')), (0.75, hexc('#F3A33A')), (1, hexc('#F6D54C'))]
sun = np.zeros((D, D, 4))
for c in range(3):
    sun[..., c] = np.interp(t, [s for s, _ in stops], [col[c] for _, col in stops])
sun[..., 3] = np.clip((D / 2 - np.hypot(xx - 0.5, yy - 0.5) * D) * 1.5, 0, 1) * 255
Image.fromarray(sun.astype(np.uint8), 'RGBA').save(f'{ART}/sun.png')

# —— 水面闪光 ——
WH = H - HZ
glints = []
for _ in range(320):
    y = abs(rng.normal(0, 70))
    if y >= WH - 4:
        continue
    near = max(0.08, 1 - y / 300)
    glints.append(dict(x=rng.uniform(0, W), y=y, L=rng.uniform(6, 60) * near, a=150 * near,
                       ph=rng.uniform(0, 2 * math.pi), sway=rng.uniform(2, 6) * near))
frames = []
for f in range(16):
    tt = 2 * math.pi * f / 16
    img = Image.new('RGBA', (W, WH), (0, 0, 0, 255))
    d = ImageDraw.Draw(img)
    for g in glints:
        a = int(g['a'] * (0.25 + 0.75 * (0.5 + 0.5 * math.sin(tt + g['ph']))))
        x = g['x'] + g['sway'] * math.sin(tt + g['ph'] * 1.7)
        if a > 6 and g['L'] > 2:
            d.line([(x, g['y']), (x + g['L'], g['y'])], fill=(245, 170, 50, a), width=1 + (g['y'] < 20))
    frames.append(img)
save_anim(frames, f'{ART}/water-loop.webp', 100, quality=85)

# —— 飞鸟 ——
# 30fps，一圈 120 帧（4 秒）。每只鸟的扇翅周期取能整除 120 的帧数，循环接缝不跳。
# 翅膀分两节（翅根、翅尖），翅尖晚一拍跟上；下扑占 40%、快，上收慢；身体跟着起伏；
# 每只鸟在队形里前后小幅游动，近处的鸟有的会滑翔一拍不扇。
LOOP = 120


def stroke(p):
    up, down = 0.75, -0.55
    if p < 0.4:
        k = p / 0.4
        return up + (down - up) * (1 - math.cos(math.pi * k)) / 2
    k = (p - 0.4) / 0.6
    return down + (up - down) * (1 - math.cos(math.pi * k)) / 2


def bird_poly(cx, cy, s, a_arm, a_hand):
    wings = []
    for side in (-1, 1):
        sh = np.array([cx + side * 0.04 * s, cy])
        wr = sh + 0.21 * s * np.array([side * math.cos(a_arm), -math.sin(a_arm)])
        tip = wr + 0.29 * s * np.array([side * math.cos(a_hand), -math.sin(a_hand)])
        mid_a = (sh + wr) / 2 + np.array([0, -0.02 * s])
        mid_h = (wr + tip) / 2 + np.array([0, -0.012 * s])
        chord = lambda w: np.array([0, w * s])
        lead = [sh, mid_a, wr, mid_h, tip]
        trail = [tip + chord(0.012) - np.array([side * 0.03 * s, 0]), mid_h + chord(0.05), wr + chord(0.075),
                 mid_a + chord(0.085), sh + chord(0.09)]
        wings.append([tuple(p) for p in lead + trail])
    return wings


def make_flock(n, size_range, y_range, periods, glide, alpha, clusters, wander):
    BH = HZ
    centres = [(rng.uniform(0, W), rng.uniform(*y_range)) for _ in range(clusters)]
    birds = []
    for i in range(n):
        cx, cy = centres[i % clusters]
        P = int(rng.choice(periods))
        cycles = LOOP // P
        birds.append(dict(x=(cx + rng.normal(0, 150)) % W, y=float(np.clip(cy + rng.normal(0, 55), 30, BH - 30)),
                          size=rng.uniform(*size_range), P=P, ph=rng.integers(0, P),
                          glide=(rng.random() < glide and cycles >= 2), gcyc=int(rng.integers(0, cycles)),
                          wx=rng.uniform(*wander), wph=rng.uniform(0, 2 * math.pi), wk=int(rng.choice([1, 2]))))
    out = []
    for f in range(LOOP):
        img = Image.new('RGBA', (W * SS, BH * SS), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        for b in birds:
            g = (f + b['ph']) % LOOP
            cyc, p = divmod(g, b['P'])
            p /= b['P']
            if b['glide'] and cyc == b['gcyc']:
                a_arm, a_hand, bob = 0.10, 0.04, 0.0
            else:
                a_arm = stroke(p)
                a_hand = stroke((p - 0.08) % 1) * 1.15
                bob = 0.05 * math.cos(2 * math.pi * (p - 0.25))
            s = b['size'] * SS
            tt = 2 * math.pi * f / LOOP
            x = (b['x'] + b['wx'] * math.sin(b['wk'] * tt + b['wph'])) * SS
            y = (b['y'] + 4 * math.sin(tt + b['wph'])) * SS - bob * s
            for dx in (-W * SS, 0, W * SS):
                if -100 * SS < x + dx < (W + 100) * SS:
                    for wing in bird_poly(x + dx, y, s, a_arm, a_hand):
                        d.polygon(wing, fill=(14, 9, 6, alpha))
                    r = 0.045 * s
                    d.ellipse((x + dx - r, y - r * 0.5, x + dx + r, y + r * 1.9), fill=(14, 9, 6, alpha))
        out.append(img.resize((W, BH), Image.LANCZOS))
    return out


save_anim(make_flock(44, (14, 26), (50, 340), (15, 20, 24), 0.0, 210, 4, (4, 12)), f'{ART}/birds-far.webp', 33, 72)
save_anim(make_flock(20, (42, 86), (80, 460), (30, 40, 60), 0.5, 255, 3, (10, 28)), f'{ART}/birds-near.webp', 33, 72)

# —— 每座城市：金属字、倒影 ——
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Impact.ttf', 170)
for cid, word in CITIES:
    track = 38
    widths = [font.getbbox(ch)[2] - font.getbbox(ch)[0] for ch in word]
    TW = sum(widths) + track * (len(word) - 1) + 40
    mask = Image.new('L', (TW, 220), 0)
    md = ImageDraw.Draw(mask)
    x = 20
    for ch, cw in zip(word, widths):
        md.text((x - font.getbbox(ch)[0], 10), ch, font=font, fill=255)
        x += cw + track
    mb = mask.getbbox()
    mask = mask.crop((mb[0] - 8, mb[1] - 8, mb[2] + 8, mb[3] + 8))
    tw, th = mask.size
    g = grad(th, tw, [(0, (255, 255, 255)), (0.30, (225, 228, 232)), (0.48, (120, 124, 130)), (0.52, (70, 72, 78)),
                      (0.62, (200, 204, 210)), (0.85, (250, 250, 252)), (1, (160, 162, 168))])
    chrome = Image.fromarray(g.astype(np.uint8)).convert('RGBA')
    chrome.putalpha(mask)
    shadow = Image.new('RGBA', (tw, th), (30, 30, 34, 255))
    shadow.putalpha(mask.filter(ImageFilter.MaxFilter(5)))
    title = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
    title.alpha_composite(shadow)
    title.alpha_composite(chrome)
    title.save(f'{ART}/title-{cid}.png')

    tower = Image.open(f'{ART}/tower-{cid}.webp').convert('RGBA')
    box = tower.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    tower = tower.crop(box)
    tower = tower.resize((480, round(tower.height * 480 / tower.width)), Image.LANCZOS)
    a0 = np.array(ImageOps.flip(tower)).astype(float)
    h, w = a0.shape[:2]
    frames = []
    for f in range(18):
        tt = 2 * math.pi * f / 18
        out = np.zeros_like(a0)
        for y in range(h):
            dpt = y / h
            shift = int(round(math.sin(y * 0.11 + tt) * (0.5 + 2.1 * dpt) + math.sin(y * 0.038 - tt) * 1.3 * dpt))
            out[y] = np.roll(a0[y], shift, axis=0)
        for y in range(h):
            if (y + f // 2) % 7 == 0:
                out[y, :, 3] *= 0.2
        fade = np.clip(1.0 - (np.arange(h) / h) ** 1.4 * 0.95, 0, 1) * 0.9
        out[..., 3] *= fade[:, None]
        out[..., :3] *= 0.92
        frames.append(Image.fromarray(out.astype(np.uint8), 'RGBA'))
    save_anim(frames, f'{ART}/reflection-{cid}.webp', 90, quality=72)
    print(cid, 'tower box', box, 'title', title.size)
