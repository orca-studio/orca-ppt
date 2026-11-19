# 天际线照片没有单一主体（Vision 抠不出来）时用：天空是平滑的渐变，从顶上泛洪填出天空，剩下的就是楼；
# 只留 x0–x1 这一段（两侧羽化），底边切在水岸线 y_water。输出整幅画布大小的透明底 PNG，和原图严丝合缝。
# 用法：uv run --with numpy --with pillow --with opencv-python-headless python cutout-sky.py <照片> <输出.png> x0 x1 y_water
import sys
import cv2
import numpy as np

src, dst, x0, x1, yw = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
img = cv2.imread(src)
h, w = img.shape[:2]
mask = np.zeros((h + 2, w + 2), np.uint8)
flags = 4 | cv2.FLOODFILL_MASK_ONLY | (255 << 8)
for x in range(0, w, 24):                                    # 顶上一排种子
    if mask[1, x + 1] == 0:
        cv2.floodFill(img, mask, (x, 0), 0, (3, 3, 3), (3, 3, 3), flags)
sky = mask[1:-1, 1:-1] > 0
sky = cv2.morphologyEx(sky.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
alpha = (~sky).astype(np.float32)
alpha[yw:] = 0                                             # 水面以下不要
# 楼里被误当成天空的小洞补上：只把和顶边连通的天空当天空
n, lab = cv2.connectedComponents((~(alpha > 0)).astype(np.uint8))
keep_sky = np.isin(lab, np.unique(lab[0]))
alpha = np.where(keep_sky, 0, 1).astype(np.float32)
alpha[yw:] = 0
xs = np.arange(w, dtype=np.float32)
env = np.clip((xs - x0) / 50, 0, 1) * np.clip((x1 - xs) / 50, 0, 1)   # 两侧羽化 50px
alpha *= env[None, :]
alpha[yw - 4:yw] *= np.linspace(1, 0, 4)[:, None]           # 底边收一点
alpha = cv2.erode(alpha, np.ones((5, 5), np.uint8))               # 往里收 2px，去掉天空色的毛边
alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
out = cv2.cvtColor(img, cv2.COLOR_BGR2BGRA)
out[..., 3] = (alpha * 255).astype(np.uint8)
cv2.imwrite(dst, out)
ys, xs_ = np.nonzero(alpha > 0.03)
print('bbox', xs_.min(), ys.min(), xs_.max(), ys.max())
