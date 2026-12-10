"""
随应用附带的主题纹理（src/features/themes/textures/）的生成脚本。
所有纹理都由程序生成，可以无缝平铺（频域噪声天然是周期的，纤维越界的部分从对边接回来），没有版权问题。
用法：python3 scripts/theme-textures.py <输出目录>，再把需要的 .webp 拷进 textures/。
依赖：numpy、Pillow。
"""
import numpy as np, math, sys
from PIL import Image, ImageDraw
OUT = sys.argv[1]
rng = np.random.default_rng(7)

def fnoise(h, w, beta=2.0, lo=0.0, hi=1.0, aniso=(1.0, 1.0), seed=None):
    """周期性（可无缝平铺）的分形噪声：频域里随机相位 + 1/f^beta 衰减"""
    r = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None] * aniso[0]; fx = np.fft.fftfreq(w)[None, :] * aniso[1]
    f = np.sqrt(fx**2 + fy**2); f[0, 0] = 1
    amp = 1 / f**(beta / 2)
    amp[f < lo] = 0; amp[f > hi] = 0; amp[0, 0] = 0
    spec = amp * np.exp(2j * np.pi * r.random((h, w)))
    n = np.real(np.fft.ifft2(spec))
    n -= n.mean(); n /= (n.std() + 1e-9)
    return n

def pblur(a, sigma):
    """周期性高斯模糊（不在边上留接缝）"""
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-2 * (np.pi * sigma)**2 * (fx**2 + fy**2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))

def fibers(size, n, lmin, lmax, wmin, wmax, curl=0.012, seed=1, ss=2, bias=None):
    """画纤维：弯曲的细线，越界的部分从另一边接回来（无缝）"""
    r = np.random.default_rng(seed)
    S = size * ss
    im = Image.new("F", (S, S), 0.0)
    d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = r.random() * S, r.random() * S
        a = r.random() * math.pi * 2 if bias is None else bias + r.normal(0, .35)
        L = r.uniform(lmin, lmax) * ss
        wd = r.uniform(wmin, wmax) * ss
        k = r.normal(0, curl)
        inten = r.uniform(.35, 1.0)
        pts = [(x, y)]
        steps = max(3, int(L / (4 * ss)))
        for _ in range(steps):
            a += k * L / steps + r.normal(0, .02)
            x += math.cos(a) * L / steps; y += math.sin(a) * L / steps
            pts.append((x, y))
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                q = [(px + ox, py + oy) for px, py in pts]
                xs = [p[0] for p in q]; ys = [p[1] for p in q]
                if max(xs) < -10 or min(xs) > S + 10 or max(ys) < -10 or min(ys) > S + 10: continue
                d.line(q, fill=inten, width=max(1, int(round(wd))), joint="curve")
    a = np.asarray(im, dtype=np.float32)
    a = a.reshape(size, ss, size, ss).mean(axis=(1, 3))
    return a

def specks(size, n, rmin, rmax, seed=3):
    r = np.random.default_rng(seed)
    im = Image.new("F", (size, size), 0.0); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = r.random() * size, r.random() * size; rr = r.uniform(rmin, rmax)
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                d.ellipse([x + ox - rr, y + oy - rr * r.uniform(.6, 1), x + ox + rr, y + oy + rr], fill=r.uniform(.4, 1))
    return pblur(np.asarray(im, dtype=np.float32), .5)

def save(name, rgb, q=88):
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
    im.save(f"{OUT}/{name}.webp", "WEBP", quality=q, method=6)
    im.save(f"{OUT}/{name}.png")

def tint(L, base, warm):
    """亮度场 → 颜色：base 是底色，warm 是变暗时偏向的颜色"""
    base = np.array(base, np.float32); warm = np.array(warm, np.float32)
    L = L[..., None]
    dn = (base - warm) / max(1e-3, float(np.mean(base - warm)))
    return np.where(L >= 0, base + 255 * L, base + 255 * L * dn)

# ---------- 宣纸（浅）：云絮 + 长纤维 + 细纤维 + 杂点 ----------
def xuan(size, base, warm, dark=False, seed=11):
    cloud = fnoise(size, size, 2.6, hi=.08, seed=seed) * .55 + fnoise(size, size, 1.6, lo=.01, hi=.25, seed=seed + 1) * .45
    cloud = pblur(cloud, 2.0)
    fl = pblur(fibers(size, 1300, 40, 260, .6, 1.5, curl=.004, seed=seed + 2), .8)       # 长纤维（亮），只微微弯
    fs = pblur(fibers(size, 4500, 6, 36, .45, 1.0, curl=.01, seed=seed + 3), .5)  # 短绒
    fd = pblur(fibers(size, 420, 30, 180, .5, 1.1, curl=.004, seed=seed + 4), .9)        # 少量偏暗的纤维
    fb = pblur(fibers(size, 160, 120, 380, 2.5, 5, curl=.002, seed=seed + 7), 2.2)  # 成束的纤维，柔和的亮带
    sp = specks(size, 70, .5, 1.6, seed=seed + 5)
    grain = fnoise(size, size, .3, lo=.2, seed=seed + 6)
    if not dark:
        L = -.038 * cloud + .05 * fl + .035 * fs + .025 * fb - .04 * fd - .16 * sp + .008 * grain
    else:
        L = -.022 * cloud + .028 * fl + .018 * fs + .014 * fb - .018 * fd - .07 * sp + .006 * grain
    return tint(L, base, warm)

S = 1024
save("xuan", xuan(S, (238, 232, 218), (196, 178, 140)))
save("xuan-dark", xuan(S, (40, 35, 29), (10, 8, 5), dark=True, seed=21))

# ---------- 素笺纸页：细纸纹 ----------
def paper(size, base, warm, amt=1.0, seed=31):
    g = fnoise(size, size, .6, lo=.08, seed=seed)
    c = pblur(fnoise(size, size, 2.4, hi=.05, seed=seed + 1), 3)
    f = pblur(fibers(size, 1600, 6, 30, .5, .9, curl=.04, seed=seed + 2), .5)
    L = amt * (.014 * g - .012 * c + .03 * f)
    return tint(L, base, warm)
save("paper", paper(512, (255, 254, 250), (228, 218, 196)))
save("paper-dark", paper(512, (41, 35, 29), (16, 12, 8), amt=1.0, seed=41))

# ---------- 亚麻桌面：经纬线 ----------
def linen(size, base, warm, seed=51):
    r = np.random.default_rng(seed)
    T = 4  # 每根线 4px
    n = size // T
    rows = pblur(r.normal(0, 1, (n, size)).astype(np.float32), 1.2)  # 每根纬线沿长度慢慢变
    rows = np.repeat(rows, T, axis=0)
    cols = pblur(r.normal(0, 1, (size, n)).astype(np.float32), 1.2)
    cols = np.repeat(cols, T, axis=1)
    yy = (np.arange(size) % T)[:, None]; xx = (np.arange(size) % T)[None, :]
    prof_r = np.sin(np.pi * (yy + .5) / T); prof_c = np.sin(np.pi * (xx + .5) / T)
    checker = (((np.arange(size)[:, None] // T) + (np.arange(size)[None, :] // T)) % 2).astype(np.float32)
    weave = checker * rows * prof_r + (1 - checker) * cols * prof_c
    slub = pblur(fnoise(size, size, 1.2, lo=.02, hi=.3, aniso=(1, 6), seed=seed + 1), 1)
    cloud = pblur(fnoise(size, size, 2.4, hi=.03, seed=seed + 2), 4)
    L = .018 * weave - .022 * (1 - prof_r * prof_c) + .01 * slub - .012 * cloud
    return tint(L, base, warm)
save("linen", linen(512, (234, 230, 222), (190, 176, 150)))

# ---------- 胡桃木：顺着竖向的木纹 ----------
def walnut(size, seed=61):
    warp = fnoise(size, size, 2.4, hi=.2, aniso=(7, 1), seed=seed)       # 沿竖向慢慢变的扭曲
    fine = fnoise(size, size, 1.2, lo=.02, aniso=(14, 1), seed=seed + 1)    # 顺纹的细丝
    x = np.arange(size)[None, :] / size
    rings = np.sin(2 * np.pi * (x * 11 + warp * .45)) * .5 + .5
    rings = rings ** 4 + .35 * (np.sin(2 * np.pi * (x * 37 + warp * .9)) * .5 + .5) ** 6
    pores = pblur((np.random.default_rng(seed + 2).random((size, size)) > .996).astype(np.float32), .6)
    pores = pblur(np.repeat(pores[::8, :], 8, axis=0) if False else pores, .3)
    cloud = pblur(fnoise(size, size, 2.5, hi=.04, seed=seed + 3), 6)
    L = .07 * rings + .035 * fine - .025 * cloud - .25 * pores
    base = np.array((44, 33, 25), np.float32); hi = np.array((92, 66, 45), np.float32); lo = np.array((20, 14, 10), np.float32)
    L = L[..., None]
    rgb = np.where(L >= 0, base + (hi - base) * L * 3, base + (base - lo) * L * 3)
    return rgb
save("walnut", walnut(1024))


# ---------- 暮色壁纸：雾面主题默认的背景，中等偏暗、低饱和 ----------
def dusk(w, h, seed=81):
    r = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    xx /= w; yy /= h
    rgb = np.zeros((h, w, 3), np.float32) + np.array((52, 60, 78), np.float32)
    blobs = [((.20, .25), (.45, .55), (96, 120, 168)), ((.85, .80), (.42, .50), (138, 104, 140)), ((.70, .12), (.36, .40), (84, 132, 124)),
             ((.30, .95), (.34, .36), (150, 118, 96)), ((.55, .50), (.40, .40), (70, 78, 100))]
    for (cx, cy), (sx, sy), col in blobs:
        g = np.exp(-(((xx - cx) / sx) ** 2 + ((yy - cy) / sy) ** 2) * 2.2)[..., None]
        rgb = rgb * (1 - g * .8) + np.array(col, np.float32) * g * .8
    return rgb + r.normal(0, 1.8, (h, w, 1)).astype(np.float32)
save("dusk", dusk(2400, 1500), q=86)
print("done")
