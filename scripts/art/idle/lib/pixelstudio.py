"""A small stand-in for the private pixelstudio helper: just the drawing calls Lit Mines' art scripts use.
A Sprite is a grid of RGBA pixels. All coordinates are whole pixels and all rectangles are inclusive."""
import math
import random
from PIL import Image


def _rgba(c):
    if c is None:
        return (0, 0, 0, 0)
    if isinstance(c, tuple):
        return c if len(c) == 4 else c + (255,)
    c = c.lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    v = [int(c[i:i + 2], 16) for i in (0, 2, 4)]
    return (v[0], v[1], v[2], int(c[6:8], 16) if len(c) == 8 else 255)


BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


class Sprite:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.p = [[(0, 0, 0, 0)] * w for _ in range(h)]

    def _in(self, x, y):
        return 0 <= x < self.w and 0 <= y < self.h

    def px(self, x, y, color):
        if self._in(x, y):
            self.p[y][x] = _rgba(color)

    def rect(self, x1, y1, x2, y2, color):
        if x2 < x1:
            x1, x2 = x2, x1
        if y2 < y1:
            y1, y2 = y2, y1
        for y in range(y1, y2 + 1):
            for x in range(x1, x2 + 1):
                self.px(x, y, color)

    def noise(self, x1, y1, x2, y2, color, density=0.2, seed=0, only=None):
        """Scatter `color` over a box: each pixel is hit with chance `density`. With only=, just pixels that already have that colour."""
        rng = random.Random(seed)
        want = _rgba(only) if only else None
        for y in range(y1, y2 + 1):
            for x in range(x1, x2 + 1):
                if rng.random() < density and self._in(x, y) and (want is None or self.p[y][x] == want):
                    self.px(x, y, color)

    def circle(self, cx, cy, r, color, fill=False):
        for y in range(cy - r - 1, cy + r + 2):
            for x in range(cx - r - 1, cx + r + 2):
                d = math.hypot(x - cx, y - cy)
                if (fill and d <= r + 0.35) or (not fill and abs(d - r) <= 0.5):
                    self.px(x, y, color)

    def line(self, x1, y1, x2, y2, color):
        n = max(abs(x2 - x1), abs(y2 - y1), 1)
        for i in range(n + 1):
            self.px(round(x1 + (x2 - x1) * i / n), round(y1 + (y2 - y1) * i / n), color)

    def polygon(self, pts, color):
        ys = [p[1] for p in pts]
        for y in range(min(ys), max(ys) + 1):
            xs = []
            for i in range(len(pts)):
                (ax, ay), (bx, by) = pts[i], pts[(i + 1) % len(pts)]
                if ay == by:
                    continue
                if min(ay, by) <= y <= max(ay, by):
                    xs.append(ax + (bx - ax) * (y - ay) / (by - ay))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(math.floor(xs[i] + 0.5), math.floor(xs[i + 1] + 0.5) + 1):
                    self.px(x, y, color)
        for i in range(len(pts)):
            self.line(*pts[i], *pts[(i + 1) % len(pts)], color)

    def gradient_dither(self, x1, y1, x2, y2, colors, axis="v", pattern="bayer4"):
        """Blend through `colors` in dithered bands (a pixel-art gradient: no in-between colours)."""
        n = len(colors) - 1
        for y in range(y1, y2 + 1):
            for x in range(x1, x2 + 1):
                t = ((y - y1) / max(1, y2 - y1) if axis == "v" else (x - x1) / max(1, x2 - x1)) * n
                i = min(n - 1, int(t))
                f = t - i
                thr = (BAYER4[y % 4][x % 4] + 0.5) / 16
                self.px(x, y, colors[i + 1] if f > thr else colors[i])

    def composite(self):
        img = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        img.putdata([c for row in self.p for c in row])
        return img

    def save_png(self, path, scale=1):
        img = self.composite()
        if scale != 1:
            img = img.resize((self.w * scale, self.h * scale), Image.NEAREST)
        img.save(path)
