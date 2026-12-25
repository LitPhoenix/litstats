"""scripts/art/flags.py: the country flags sold in the shop, drawn as pixel art from the public flag pictures at flagcdn.com.
     python scripts/art/flags.py <folder> [code ...]     (needs Pillow; <folder> holds the downloaded <code>.png files)
   For every country in assets/js/flags.js it writes img/cosmetics/flags/<code>.png (badge, 16x16), <code>-row.png
   (leaderboard rows, 160x28 saved 4x) and <code>-card.png (profile cards, 128x56 saved 4x), plus the list
   img/cosmetics/flags.json: { code: [name, row colour] }."""
import json, math, os, re, sys, urllib.request
from collections import Counter
from multiprocessing import Pool
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'img', 'cosmetics', 'flags')
SMALL = {'and', 'of', 'the'}
NAMES = {'uk': 'United Kingdom', 'usa': 'United States', 'the netherlands': 'Netherlands', 'curacao': 'Curaçao', 'reunion': 'Réunion', 'dr congo': 'DR Congo', 'guinea-bissau': 'Guinea-Bissau', 'timor-leste': 'Timor-Leste'}

def countries():
    text = open(os.path.join(ROOT, 'assets', 'js', 'flags.js'), encoding='utf-8').read()
    out = {}
    for name, code in re.findall(r'"([^"]+)": "([a-z]{2}(?:-[a-z]{3})?)"', text):
        if code not in out:                                       # the first name is the main one, later ones are aliases
            out[code] = NAMES.get(name) or ' '.join(w if w in SMALL and i else w[:1].upper() + w[1:] for i, w in enumerate(name.split()))
    return out

def source(folder, code):
    p = os.path.join(folder, code + '.png')
    if not os.path.exists(p):
        with urllib.request.urlopen(f'https://flagcdn.com/w640/{code}.png') as r, open(p, 'wb') as f: f.write(r.read())
    return Image.open(p).convert('RGBA')

def flatten(im, colours=10):
    """The flag in its few real colours, so cells never pick a blurry in-between shade."""
    a = im.getchannel('A'); rgb = Image.new('RGB', im.size, (255, 255, 255)); rgb.paste(im, mask=a)
    q = rgb.quantize(colours, dither=Image.Dither.NONE).convert('RGB')
    return q, a

def cells(flag, w, h):
    """w x h pixels: each takes the colour that covers most of its area. On a plain field (one colour over most of the
    flag) thin lettering would vanish, so there anything covering a quarter of a pixel is kept."""
    q, a = flag; W, H = q.size; px, al = q.load(), a.load(); out = [[None] * w for _ in range(h)]
    top, n = max(q.getcolors(1 << 20))[::-1]; field = top if n > W * H * .8 else None
    for y in range(h):
        for x in range(w):
            c = Counter()
            for j in range(6):
                for i in range(6):
                    X, Y = int((x + (i + .5) / 6) * W / w), int((y + (j + .5) / 6) * H / h)
                    c[px[X, Y] if al[X, Y] > 127 else None] += 1
            best = c.most_common(2)
            out[y][x] = best[1][0] if len(best) > 1 and field and best[0][0] == field and best[1][1] >= 9 else best[0][0]
    return out

def shade(c, k):
    """k above 0 lightens towards warm white, below 0 darkens towards deep blue."""
    t = (255, 252, 240) if k > 0 else (14, 10, 34)
    return tuple(round(v + (u - v) * abs(k)) for v, u in zip(c, t))

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
def us(w, h):
    """13 stripes can't fit in 10 rows, so this one is laid out by hand."""
    R, W, B = (191, 32, 52), (255, 255, 255), (44, 56, 110)
    return [[(W if (x + y) % 2 and 0 < x < 6 and 0 < y < 5 else B) if x < 7 and y < 6 else (R if y % 2 == 0 else W) for x in range(w)] for y in range(h)]

def badge(flag, code):
    w, h = 14, 10
    if code == 'np':                                              # Nepal's is the one that isn't a rectangle
        w = 10
    grid = us(w, h) if code == 'us' else cells(flag, w, h)
    wave = [0, 0, 0, -1, -1, -1, -1, 0, 0, 0, 0, -1, -1, -1]
    img = Image.new('RGBA', (16, 16)); px = img.load(); x0 = (16 - w) // 2; solid = {}
    for x in range(w):
        for y in range(h):
            c = grid[y][x]
            if c is None: continue
            k = .22 if wave[x] and x in (3, 11) else -.2 if x in (7, 8) else -.1 if x in (0,) else 0
            solid[(x0 + x, 4 + y + wave[x])] = shade(c, k - (.12 if y == h - 1 else 0))
    for (x, y) in list(solid):
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            p = (x + dx, y + dy)
            if p not in solid and 0 <= p[0] < 16 and 0 <= p[1] < 16: px[p] = (24, 18, 36, 255)
    for p, c in solid.items(): px[p] = (*c, 255)
    return img

def cloth(flag, code, w, h, scale=4):
    """The whole flag hanging at the right end, its left edge carried on across the rest, with folds in the cloth."""
    W, H = flag[0].size; fw = min(w, round(h * min(2, max(1.25, W / H)))); amp = h / 28
    grid = cells(flag, fw, h); x0 = w - fw; plain = (0, 56, 147) if code == 'np' else None; edge = plain or (232, 226, 214); img = Image.new('RGB', (w, h)); px = img.load()
    for x in range(w):
        a = x * 2 * math.pi / (30 * amp) + .6
        for y in range(h):
            f = a + y * .05 / amp
            Y = min(h - 1, max(0, y + round(amp * math.sin(f))))
            c = grid[Y][max(0, x - x0)] or edge
            if x < x0 and plain: c = plain
            s = math.cos(f) * 1.5 + (BAYER[y % 4][x % 4] / 16 - .5) * .9
            px[x, y] = shade(c, .16 if s > 1.05 else 0 if s > -.2 else -.16 if s > -1.05 else -.3)
    return img.resize((w * scale, h * scale), Image.Resampling.NEAREST)

def vivid(flag):
    q, _ = flag; c = Counter(q.resize((60, 40), Image.Resampling.NEAREST).get_flattened_data()); best = max(c, key=lambda p: (max(p) - min(p) + 8) * c[p] ** .5 * (max(p) / 255 + .15))
    lift = max(0, .55 - max(best) / 255); return '#%02x%02x%02x' % shade(best, lift)

def save(im, name, colours=48):
    im = im.quantize(colours, method=Image.Quantize.FASTOCTREE if im.mode == 'RGBA' else Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) if len(im.getcolors(1 << 20)) > colours else im.quantize(len(im.getcolors(1 << 20)), method=Image.Quantize.FASTOCTREE) if im.mode != 'RGBA' else im
    im.save(os.path.join(OUT, name), optimize=True)

def draw(job):
    flag, code = job
    save(badge(flag, code), code + '.png'); save(cloth(flag, code, 160, 28), code + '-row.png'); save(cloth(flag, code, 128, 56), code + '-card.png')

if __name__ == '__main__':
    folder, only = sys.argv[1], sys.argv[2:]
    os.makedirs(OUT, exist_ok=True); listed = {}; todo = []
    for code, name in sorted(countries().items(), key=lambda kv: kv[1]):
        im = source(folder, code); flag = flatten(im); listed[code] = [name, vivid(flag)]
        if not only or code in only: todo.append((flag, code))
    with Pool(4) as pool: pool.map(draw, todo)
    with open(os.path.join(ROOT, 'img', 'cosmetics', 'flags.json'), 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(c)}: {json.dumps(v, ensure_ascii=False)}' for c, v in listed.items()) + '\n}\n')
    print(len(listed), 'countries')
