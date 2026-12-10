"""
生成「平滑圆角」（曲率连续，接近 Figma 的 corner smoothing）的九宫格遮罩 SVG，用在主题卡片的小样上。

普通的 border-radius 是一段圆弧直接接直线，曲率在接口处从 0 跳到 1/R，看上去有一道折；
平滑圆角在圆弧两头各加一段贝塞尔过渡，曲线从直线部分就开始慢慢弯，四角和四边衔接自然。

CSS 画不出这种形状，所以生成一张 SVG，用 -webkit-mask-box-image（九宫格）铺到任意宽高：
四角按原样画，四边和中间拉伸。输出三张：实心（裁切小样）、1px 描边、2px 描边（边框和选中框）。

用法：python3 scripts/squircle.py        # 打印三段 CSS 的 url("data:…")，贴进 features.css
"""
import math
from urllib.parse import quote

R = 14          # 圆角半径（px），和原来的 border-radius 一样
SMOOTH = 0.6    # 平滑度，0 是普通圆角；Figma / iOS 的观感大约 0.6
SIZE = 56       # SVG 画布边长；四角各占 P，中间留几 px 直线供拉伸


def corner(r: float, s: float):
    """Figma 平滑圆角的参数（figma-squircle 的公式）：返回一个角从直线起点到终点的采样点（右上角，顺时针）"""
    p = (1 + s) * r
    arc = 90 * (1 - s)
    arc_len = math.sin(math.radians(arc / 2)) * r * math.sqrt(2)
    alpha = (90 - arc) / 2
    p3p4 = r * math.tan(math.radians(alpha / 2))
    beta = 45 * s
    c = p3p4 * math.cos(math.radians(beta))
    d = c * math.tan(math.radians(beta))
    b = (p - arc_len - c - d) / 3
    a = 2 * b
    return p, a, b, c, d, arc_len


def corner_points(w: float, h: float, r: float, s: float, n=24):
    """右上角那一段，从 (w - p, 0) 到 (w, p)，按贝塞尔—圆弧—贝塞尔采样"""
    p, a, b, c, d, arc_len = corner(r, s)
    x0 = w - p
    pts = []

    def bez(p0, p1, p2, p3):
        for i in range(1, n + 1):
            t = i / n
            mt = 1 - t
            pts.append(tuple(mt**3 * p0[k] + 3 * mt * mt * t * p1[k] + 3 * mt * t * t * p2[k] + t**3 * p3[k] for k in range(2)))

    s0 = (x0, 0)
    s1 = (x0 + a, 0)
    s2 = (x0 + a + b, 0)
    s3 = (x0 + a + b + c, d)
    bez(s0, s1, s2, s3)
    # 中间一段圆弧：圆心在 (w - r, r)
    cx, cy = w - r, r
    a0 = math.atan2(s3[1] - cy, s3[0] - cx)
    e = (w - d, p - (a + b + c))
    a1 = math.atan2(e[1] - cy, e[0] - cx)
    for i in range(1, n + 1):
        t = a0 + (a1 - a0) * i / n
        pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    bez(e, (w, p - (a + b)), (w, p - a), (w, p))
    return pts


def shape(x: float, y: float, w: float, h: float, r: float, s: float) -> str:
    """整个圆角矩形的路径：右上角算出来，其余三个角镜像"""
    tr = corner_points(w, h, r, s)
    br = [(px, h - py) for px, py in reversed(tr)]
    bl = [(w - px, h - py) for px, py in tr]
    tl = [(w - px, py) for px, py in reversed(tr)]
    p = corner(r, s)[0]
    pts = [(p, 0)] + tr + br + bl + tl
    return "M" + " L".join(f"{x + px:.3f} {y + py:.3f}" for px, py in pts) + "Z"


def svg(body: str) -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{SIZE}" height="{SIZE}" viewBox="0 0 {SIZE} {SIZE}">{body}</svg>'


def ring(wd: float) -> str:
    outer = shape(0, 0, SIZE, SIZE, R, SMOOTH)
    inner = shape(wd, wd, SIZE - 2 * wd, SIZE - 2 * wd, R - wd, SMOOTH)
    return svg(f'<path fill-rule="evenodd" d="{outer} {inner}"/>')


def data(s: str) -> str:
    return 'url("data:image/svg+xml,' + quote(s, safe=" =:/,") + '")'


if __name__ == "__main__":
    slice_ = math.ceil(corner(R, SMOOTH)[0])
    print(f"/* 九宫格切 {slice_}px（四角的范围 {corner(R, SMOOTH)[0]:.1f}px） */")
    print("--sq-fill:", data(svg(f'<path d="{shape(0, 0, SIZE, SIZE, R, SMOOTH)}"/>')) + ";")
    print("--sq-1:", data(ring(1)) + ";")
    print("--sq-2:", data(ring(2)) + ";")
