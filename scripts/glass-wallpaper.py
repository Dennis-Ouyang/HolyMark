"""
液态玻璃主题的壁纸（src/features/themes/textures/glass-*.webp）的生成脚本。
清透的玻璃要「后面有东西可折射」：大片柔和的色域打底，上面叠几条边缘清楚的弧形色带，
玻璃按钮从上面经过时能看出弯折和色散。全部由程序生成，没有版权问题。
用法：python3 scripts/glass-wallpaper.py <输出目录>
依赖：numpy、Pillow。
"""
import numpy as np, sys
from PIL import Image
OUT = sys.argv[1]
W, H = 2400, 1500
y, x = np.mgrid[0:H, 0:W].astype(np.float32)
u, v = x / W, y / H

def blob(cx, cy, rx, ry):
    return np.exp(-(((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2))

def smoothstep(e0, e1, a):
    t = np.clip((a - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def band(cx, cy, r, width, soft=0.004):
    """以 (cx, cy) 为圆心、半径 r 的弧形色带，边缘只柔化几个像素"""
    d = np.sqrt(((u - cx) * W / H) ** 2 + (v - cy) ** 2)
    return smoothstep(r - width / 2 - soft, r - width / 2 + soft, d) * (1 - smoothstep(r + width / 2 - soft, r + width / 2 + soft, d))

def render(base, blobs, bands, name, grain=1.2):
    img = np.ones((H, W, 3), np.float32) * np.array(base, np.float32)
    for (cx, cy, rx, ry, col, a) in blobs:
        m = blob(cx, cy, rx, ry)[..., None] * a
        img = img * (1 - m) + np.array(col, np.float32) * m
    for (cx, cy, r, wd, col, a) in bands:
        m = band(cx, cy, r, wd)[..., None] * a
        img = img * (1 - m) + np.array(col, np.float32) * m
    img += np.random.default_rng(3).normal(0, grain, img.shape[:2])[..., None]  # 一点颗粒，免得大片渐变出色阶
    Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(f"{OUT}/{name}.webp", quality=82, method=6)

# 晨：浅色玻璃用。奶白底上的珊瑚、杏黄、天蓝、薄荷
render((246, 243, 240), [
    (0.12, 0.18, 0.42, 0.55, (255, 170, 150), .85),
    (0.88, 0.12, 0.38, 0.45, (150, 200, 255), .9),
    (0.70, 0.92, 0.45, 0.50, (160, 230, 205), .8),
    (0.30, 0.95, 0.35, 0.40, (255, 215, 140), .75),
    (0.52, 0.45, 0.30, 0.35, (205, 180, 255), .55),
], [
    (0.05, 1.25, 0.95, 0.10, (255, 140, 120), .55),
    (0.05, 1.25, 0.80, 0.05, (255, 200, 110), .5),
    (1.05, -0.3, 0.85, 0.08, (110, 160, 255), .45),
    (1.05, -0.3, 0.72, 0.04, (120, 220, 200), .45),
], "glass-dawn")

# 夜：深色玻璃用。深靛底上的紫、洋红、青、橙
render((14, 16, 34), [
    (0.15, 0.20, 0.40, 0.55, (110, 60, 200), .9),
    (0.85, 0.15, 0.38, 0.45, (20, 120, 200), .9),
    (0.75, 0.90, 0.45, 0.50, (200, 50, 140), .75),
    (0.25, 0.95, 0.35, 0.40, (230, 120, 50), .6),
    (0.50, 0.50, 0.30, 0.30, (40, 160, 170), .45),
], [
    (0.05, 1.25, 0.95, 0.10, (240, 90, 160), .55),
    (0.05, 1.25, 0.80, 0.05, (255, 170, 80), .45),
    (1.05, -0.3, 0.85, 0.08, (80, 140, 255), .5),
    (1.05, -0.3, 0.72, 0.04, (60, 220, 200), .45),
], "glass-night", grain=1.6)
