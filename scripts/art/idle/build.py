"""Draws every pixel of the Lit Mines art and packs it into img/idle/atlas.png, img/idle/scene.png and
assets/js/idle-art.js. Run from the repo root:  python scripts/art/idle/build.py
Needs Pillow and the pixel helper library (set PIXEL_LIB to the folder holding pixelstudio.py).

House rules: 16x16 cells, hue-shifted ramps (cool shadows, warm lights), light from the top-left,
one shared dark outline colour, no anti-aliasing, everything drawn at 1x and only ever scaled by whole numbers."""
import json
import os
import random
import sys

sys.path.insert(0, os.environ.get("PIXEL_LIB", os.path.join(os.path.dirname(__file__), "lib")))
from pixelstudio import Sprite  # noqa: E402
from PIL import Image  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "img", "idle")
os.makedirs(OUT, exist_ok=True)
K = "#14121f"  # shared darkest / outline colour

# ---------------------------------------------------------------- materials (dark -> light)
RAMPS = {
    "stone": ["#2b2d3a", "#4a4e5e", "#6b7083", "#8d93a6", "#b4bacb"],
    "nether": ["#2d0f16", "#561a22", "#7d2a2e", "#a23c38", "#c9554a"],
    "end": ["#5a5240", "#8a7f5e", "#b8ab7e", "#d9cc9d", "#efe6bf"],
    "deep": ["#080f14", "#10222b", "#193541", "#26505e", "#36707d"],
    "cave": ["#0a0912", "#12111c", "#1a1927", "#232136", "#2c2a44"],
    "dirt": ["#2e1f18", "#4a3022", "#6b4630", "#8a5f3f", "#a8794f"],
    "grass": ["#1f4a2a", "#2f7a35", "#4aa23c", "#78c84a", "#b6ee78"],
}


def block(name, seed):
    """A 16x16 block face: mid colour, speckle, bevel (lit top-left, shaded bottom-right)."""
    r = RAMPS[name]
    s = Sprite(16, 16)
    s.rect(0, 0, 15, 15, r[2])
    s.noise(0, 0, 15, 15, r[1], density=0.20, seed=seed)
    s.noise(0, 0, 15, 15, r[3], density=0.15, seed=seed + 11)
    rng = random.Random(seed)
    for _ in range(3):  # a few 2x2 chunks so the face has clusters, not just noise
        x, y = rng.randint(1, 12), rng.randint(1, 12)
        s.rect(x, y, x + 1, y + 1, r[1] if rng.random() < .6 else r[3])
    s.rect(0, 0, 15, 0, r[3]); s.rect(0, 0, 0, 15, r[3])      # lit edges
    s.rect(0, 15, 15, 15, r[0]); s.rect(15, 0, 15, 15, r[0])   # shaded edges
    s.px(0, 15, r[0]); s.px(15, 0, r[3]); s.px(0, 0, r[4])
    return s


SHAPES = [
    [(0, 0), (1, 0), (0, 1), (1, 1)],
    [(0, 0), (1, 0), (2, 0), (1, 1)],
    [(0, 0), (0, 1), (1, 1), (1, 2), (0, 2)],
    [(0, 0), (1, 0), (1, 1), (2, 1)],
    [(0, 0), (1, 0), (2, 0), (0, 1), (1, 1)],
]


def blobs(s, seed, cols, count=6, shapes=None):
    """Ore clusters: dark body, mid fill, light top-left pixel."""
    rng = random.Random(seed)
    placed = []
    tries = 0
    while len(placed) < count and tries < 200:
        tries += 1
        sh = rng.choice(shapes or SHAPES)
        x, y = rng.randint(1, 11), rng.randint(1, 11)
        if any(abs(x - px) < 4 and abs(y - py) < 4 for px, py in placed):
            continue
        placed.append((x, y))
        for dx, dy in sh:
            s.px(x + dx, y + dy, cols[1])
        for dx, dy in sh:
            if (dx + 1, dy + 1) not in sh and (dx, dy + 1) not in sh and (dx + 1, dy) not in sh:
                s.px(x + dx, y + dy, cols[0])
        dx, dy = sh[0]
        s.px(x + dx, y + dy, cols[2])
    return s


# name: (base, [dark, mid, light], seed, count, style)
ORES = {
    "stone": ("stone", None, 1, 0, None),
    "coal": ("stone", ["#0d0d16", "#24242f", "#4a4a5e"], 2, 6, None),
    "iron": ("stone", ["#8a5a44", "#d8a98a", "#f6dcc4"], 3, 6, None),
    "gold": ("stone", ["#a8761a", "#f2c230", "#fff3a0"], 4, 5, None),
    "redstone": ("stone", ["#6a0a10", "#d8231e", "#ff8a74"], 5, 7, None),
    "lapis": ("stone", ["#16318a", "#2f57d6", "#9ab8ff"], 6, 6, None),
    "diamond": ("stone", ["#127a78", "#33d6c8", "#c8fffa"], 7, 5, None),
    "emerald": ("stone", ["#0a6a32", "#1fd25f", "#b8ffd0"], 8, 5, None),
    "quartz": ("nether", ["#b8aca0", "#ece6e0", "#ffffff"], 9, 6, None),
    "debris": ("nether", ["#2a1812", "#6a4436", "#c8906a"], 10, 0, "debris"),
    "chorus": ("end", ["#5a3a78", "#9a6fc0", "#f0dcff"], 11, 6, None),
    "dragon": ("end", ["#4a1a7a", "#a24cf0", "#f6c8ff"], 12, 0, "scale"),
    "sculk": ("deep", ["#0a4a52", "#1fb8a8", "#b8fff0"], 13, 7, None),
    "echo": ("deep", ["#1c4a8a", "#4a9aff", "#e0f2ff"], 14, 0, "shard"),
    "star": ("deep", ["#a8801a", "#ffe070", "#ffffff"], 15, 0, "star"),
}


def ore_tile(name):
    base, cols, seed, count, style = ORES[name]
    s = block(base, seed * 7)
    if style is None:
        if cols:
            blobs(s, seed, cols, count)
    elif style == "debris":  # horizontal ancient-debris bands with gold flecks
        for y, x0, x1 in [(3, 2, 12), (6, 3, 13), (9, 1, 11), (12, 3, 14)]:
            s.rect(x0, y, x1, y + 1, cols[1]); s.rect(x0, y + 1, x1, y + 1, cols[0]); s.rect(x0, y, x1, y, cols[2] if y % 2 else cols[1])
        for x, y in [(5, 3), (10, 9), (7, 12)]:
            s.px(x, y, "#f2c230")
    elif style == "scale":  # dragon scales: stacked chevrons
        for y in (2, 7, 12):
            for x in (1, 6, 11):
                xo = x + (2 if (y // 5) % 2 else 0)
                s.px(xo, y, cols[2]); s.px(xo + 1, y + 1, cols[1]); s.px(xo + 2, y + 1, cols[1]); s.px(xo + 3, y, cols[2])
                s.px(xo + 1, y + 2, cols[0]); s.px(xo + 2, y + 2, cols[0])
    elif style == "shard":  # echo shards: diagonal crystals
        for x, y in [(2, 2), (8, 4), (4, 9), (11, 11)]:
            for i in range(4):
                s.px(x + i, y + 3 - i, cols[1]); s.px(x + i + 1, y + 3 - i, cols[0])
            s.px(x + 3, y, cols[2])
    elif style == "star":  # a nether star on the face
        star = ["...y....", "...y....", "yyyyyyy.", ".yyyyy..", "..yyy...", ".yy.yy..", "yy...yy."]
        s2 = ["......y.......", ]
        pts = [(7, 2), (7, 3), (6, 4), (7, 4), (8, 4), (3, 5), (4, 5), (5, 5), (6, 5), (7, 5), (8, 5), (9, 5), (10, 5), (11, 5),
               (4, 6), (5, 6), (6, 6), (7, 6), (8, 6), (9, 6), (10, 6), (5, 7), (6, 7), (7, 7), (8, 7), (9, 7), (5, 8), (6, 8),
               (8, 8), (9, 8), (4, 9), (5, 9), (9, 9), (10, 9)]
        for x, y in pts:
            s.px(x, y, cols[1])
        for x, y in [(7, 3), (7, 4), (6, 5), (7, 5), (8, 5), (7, 6)]:
            s.px(x, y, cols[2])
        for x, y in [(4, 9), (10, 9), (5, 8), (9, 8)]:
            s.px(x, y, cols[0])
    return s


def cave_tile(seed=21):
    r = RAMPS["cave"]
    s = Sprite(16, 16)
    s.rect(0, 0, 15, 15, r[1])
    s.noise(0, 0, 15, 15, r[0], density=0.22, seed=seed)
    s.noise(0, 0, 15, 15, r[2], density=0.08, seed=seed + 3)
    s.rect(0, 0, 15, 0, r[0]); s.rect(0, 0, 0, 15, r[0])        # shadow falls from the top-left edges
    return s


def crack_tile(stage):
    s = Sprite(16, 16)
    paths = [
        [(7, 4), (7, 5), (8, 6), (8, 7), (7, 8), (6, 9)],
        [(7, 3), (7, 4), (6, 5), (6, 6), (7, 7), (8, 8), (9, 9), (9, 10), (8, 11), (5, 7), (4, 7), (10, 7), (11, 6), (11, 5)],
        [(7, 2), (7, 3), (6, 4), (5, 5), (5, 6), (6, 7), (7, 8), (8, 8), (9, 9), (10, 10), (10, 11), (9, 12), (4, 7), (3, 8), (9, 6), (10, 5),
         (11, 5), (12, 4), (8, 9), (7, 10), (6, 11), (5, 12), (11, 8), (12, 8), (12, 9)],
    ]
    for x, y in paths[stage]:
        s.px(x, y, "#0a0912")
    return s


def selector():
    """Animated-in-code corner brackets that mark the block you are mining."""
    s = Sprite(16, 16)
    c = "#fff3c4"
    for (x, y, dx, dy) in [(0, 0, 1, 1), (15, 0, -1, 1), (0, 15, 1, -1), (15, 15, -1, -1)]:
        for i in range(4):
            s.px(x + dx * i, y, c); s.px(x, y + dy * i, c)
    return s


def missing_tile():
    s = Sprite(16, 16)
    for y in range(16):
        for x in range(16):
            s.px(x, y, "#f0a" if ((x >> 3) + (y >> 3)) % 2 == 0 else "#14121f")
    return s


# ---------------------------------------------------------------- hand-drawn sprites (character maps)
def from_map(rows, pal, w=16, h=16):
    assert len(rows) == h, (len(rows), h)
    s = Sprite(w, h)
    for y, row in enumerate(rows):
        assert len(row) == w, (y, len(row), row)
        for x, ch in enumerate(row):
            if ch != "." and ch in pal:
                s.px(x, y, pal[ch])
            elif ch != ".":
                raise KeyError(ch)
    return s


SK = {"k": K, "S": "#c68e6a", "s": "#9c6a4c", "h": "#e2b08a", "n": "#a8704f", "B": "#4a3424", "w": "#f0ece4", "g": "#3a8a4a"}
VILL = [
    "................",
    "..kkkkkkkkkkkk..",
    ".khhhhhhhhhhhhk.",
    ".kSSSSSSSSSSSSk.",
    ".kBBBBBBBBBBBBk.",
    ".kSwgSSSSSSgwSk.",
    ".kSSSSSnnSSSSSk.",
    ".kSSSSnnnnSSSSk.",
    ".kSSSSnnnnSSSSk.",
    ".kSSSSSnnSSSSSk.",
    ".kssSSSSSSSSssk.",
    ".kRRRRRRRRRRRRk.",
    ".kRrRrRrRrRrRRk.",
    ".kRRRRRRRRRRRRk.",
    "..kkkkkkkkkkkk..",
    "................",
]
VP = {**SK, "R": "#4c3220", "r": "#6b4a2c"}

PICK = [
    "................",
    "....kkkkkkkk....",
    "..kkHHHHHHHHkk..",
    ".kHHhhhhhhhhHHk.",
    ".kHhkkkkkkkkhHk.",
    "kHhk...kWk..kHHk",
    "kHk...kWwk...kHk",
    "kk...kWwk....kHk",
    "......kWwk...kk.",
    ".....kWwk.......",
    "....kWwk........",
    "...kWwk.........",
    "..kWwk..........",
    ".kWwk...........",
    ".kkk............",
    "................",
]
PICKP = {"k": K, "H": "#8d93a6", "h": "#c9d0e0", "W": "#6b4630", "w": "#a8794f"}

CART = [
    "................",
    "................",
    "....yyyyyyyy....",
    "...yYyyYyyyYy...",
    "..kkkkkkkkkkkk..",
    ".kGgGGGGGGGGgGk.",
    ".kGGGGGGGGGGGGk.",
    ".kGGGdGGGGdGGGk.",
    ".kDDDDDDDDDDDDk.",
    "..kkkkkkkkkkkk..",
    "...kWk....kWk...",
    "..kWwWk..kWwWk..",
    "..kWwWk..kWwWk..",
    "...kkk....kkk...",
    "rrrrrrrrrrrrrrrr",
    "................",
]
CARTP = {"k": K, "G": "#8d93a6", "g": "#b4bacb", "d": "#6b7083", "D": "#4a4e5e", "W": "#2b2d3a", "w": "#6b7083", "y": "#f2c230", "Y": "#fff3a0", "r": "#6b4630"}

GOLEM = [  # iron golem bust: small head, heavy brow, red eyes, the long nose, broad shoulders with vines
    "................",
    "....kkkkkkkk....",
    "...kiiiiiiiik...",
    "...kiiiiiiiIk...",
    "...kDDDDDDDDk...",
    "...kIRDIIDRIk...",
    "...kIIINdIIIk...",
    "...kIIINdIIIk...",
    "...kIIINdIIIk...",
    "..kkkIINdIIkkk..",
    ".kiiiIIkkIIiiik.",
    "kiIVIIIIIIIIIIIk",
    "kIVvIIIIIIIIVIIk",
    "kIIvIIIIIIIIvVDk",
    ".kkkkkkkkkkkkkk.",
    "................",
]
GOLEMP = {"k": K, "i": "#d8d0c2", "I": "#a9a194", "D": "#5c5449", "N": "#c4bcad", "d": "#857d70", "R": "#c02a2a", "V": "#2f6a32", "v": "#5aa84a"}

TNT = [  # the label has a white margin all round and five-row letters, so it reads at 2x
    "................",
    "kkkkkkkkkkkkkkkk",
    "kRrRrRrRrRrRrRRk",
    "kRrRrRrRrRrRrRRk",
    "kwwwwwwwwwwwwwwk",
    "kwTTTwNwwNwTTTwk",
    "kwwTwwNNwNwwTwwk",
    "kwwTwwNwNNwwTwwk",
    "kwwTwwNwwNwwTwwk",
    "kwwTwwNwwNwwTwwk",
    "kwwwwwwwwwwwwwwk",
    "kRrRrRrRrRrRrRRk",
    "kRrRrRrRrRrRrRRk",
    "kDDDDDDDDDDDDDDk",
    "kkkkkkkkkkkkkkkk",
    "................",
]
TNTP = {"k": K, "R": "#a82a2a", "r": "#d8483e", "D": "#6a1414", "w": "#ece6e0", "T": "#2a2230", "N": "#2a2230"}

BEACON = [
    "................",
    "....kkkkkkkk....",
    "...kGgggggggk...",
    "..kGgWWWWWWgGk..",
    "..kGWcccccWgGk..",
    "..kGWcwwwcWgGk..",
    "..kGWcwCwcWgGk..",
    "..kGWcwwwcWgGk..",
    "..kGWcccccWgGk..",
    "..kGgWWWWWWgGk..",
    "...kGGGGGGGGk...",
    "..kOOOOOOOOOOk..",
    ".kOoOOOOOOOOoOk.",
    ".kOOOOOOOOOOOOk.",
    "..kkkkkkkkkkkk..",
    "................",
]
BEACONP = {"k": K, "G": "#6aa8c8", "g": "#a8e0f0", "W": "#d8f6ff", "c": "#33d6c8", "w": "#c8fffa", "C": "#ffffff", "O": "#2a1f46", "o": "#4a3a7a"}

WITHER = [
    "................",
    "...kkkkkkkkkk...",
    "..kDdddddddddk..",
    ".kDdddddddddddk.",
    ".kDddddddddddDk.",
    ".kDdkkkddkkkdDk.",
    ".kDdkWkddkWkdDk.",
    ".kDdkkkddkkkdDk.",
    ".kDddddkkdddDDk.",
    ".kDDdddkkdddDDk.",
    "..kDDddddddDDk..",
    "..kkDkDkDkDkkk..",
    "...kDkDkDkDkk...",
    "....kkkkkkkk....",
    "................",
    "................",
]
WITHERP = {"k": K, "D": "#2f2f3a", "d": "#4a4a5e", "W": "#e8e4dc"}

BUILD = [
    "................",
    ".kkkkkkkkkkkkkk.",
    ".kYyyyyyyyyyyyk.",
    ".kYyyyyyyyyyyOk.",
    ".kYyHHyyyyHHyOk.",
    ".kYyHHyyyyHHyOk.",
    ".kYyHHyyyyHHyOk.",
    ".kYyHHHHHHHHyOk.",
    ".kYyHHHHHHHHyOk.",
    ".kYyHHyyyyHHyOk.",
    ".kYyHHyyyyHHyOk.",
    ".kYyHHyyyyHHyOk.",
    ".kYyyyyyyyyyyOk.",
    ".kOOOOOOOOOOOOk.",
    ".kkkkkkkkkkkkkk.",
    "................",
]
BUILDP = {"k": K, "Y": "#fff3a0", "y": "#f2c230", "O": "#a8761a", "H": "#4a3000"}

ENDER = [
    "................",
    "..kkkkkkkkkkkk..",
    ".kBbbbbbbbbbbBk.",
    ".kBbbbbbbbbbbBk.",
    ".kBbbbbbbbbbbBk.",
    ".kBBBBBBBBBBBBk.",
    ".kBBBBPPPPBBBBk.",
    ".kBBBPppppPBBBk.",
    ".kBBBPppEppPBBk.",
    ".kBBBBPppPBBBBk.",
    ".kBBBBBBBBBBBBk.",
    ".kBbBbBbBbBbBBk.",
    ".kBBBBBBBBBBBBk.",
    "..kkkkkkkkkkkk..",
    "................",
    "................",
]
ENDERP = {"k": K, "B": "#0f2a2a", "b": "#1d4a46", "P": "#5a2a9a", "p": "#a24cf0", "E": "#e8fff0"}

WARDEN = [
    "................",
    "..kk........kk..",
    ".kcck......kcck.",
    ".kckkkkkkkkkkck.",
    ".kkTTTTTTTTTTkk.",
    "..kTTTTTTTTTTk..",
    "..kTTkkTTkkTTk..",
    "..kTTkkTTkkTTk..",
    "..kTTTTTTTTTTk..",
    "..kTTTttttTTTk..",
    "..kTTtgGGgtTTk..",
    "..kTTtGgGGtTTk..",
    "..kTTTttttTTTk..",
    "...kkTTTTTTkk...",
    "....kkkkkkkk....",
    "................",
]
WARDENP = {"k": K, "T": "#10222b", "t": "#26505e", "c": "#33d6c8", "g": "#1fb8a8", "G": "#b8fff0"}

PORTAL = [
    "................",
    ".kkkkkkkkkkkkkk.",
    ".kFfffffffffffk.",
    ".kFFFFFFFFFFFFk.",
    ".kFfFFFFFFFFfFk.",
    ".kFFFFkkkkFFFFk.",
    ".kFFFkEEEEkFFFk.",
    ".kFFkEeGGeEkFFk.",
    ".kFFkEGkkGEkFFk.",
    ".kFFkEeGGeEkFFk.",
    ".kFFFkEEEEkFFFk.",
    ".kFFFFkkkkFFFFk.",
    ".kFfFFFFFFFFfFk.",
    ".kFFFFFFFFFFFFk.",
    ".kkkkkkkkkkkkkk.",
    "................",
]
PORTALP = {"k": K, "F": "#3f6a4a", "f": "#6a9a6a", "E": "#e8e4a8", "e": "#c8c070", "G": "#3ad46a"}

FORGE = [
    "................",
    ".....p..p.......",
    "....pPp.pP......",
    "...pPPpPPpp.....",
    "..kkkkkkkkkkkk..",
    ".kGgGGGGGGGGgGk.",
    ".kGGGGGGGGGGGGk.",
    ".kGGkkkkkkkkGGk.",
    ".kGGkOoooooOkGk.",
    ".kGGkOyyyyyokGk.",
    ".kGGkOyYYyyokGk.",
    ".kGGkkkkkkkkGGk.",
    ".kDDDDDDDDDDDDk.",
    ".kDDDDDDDDDDDDk.",
    "..kkkkkkkkkkkk..",
    "................",
]
FORGEP = {"k": K, "G": "#6b7083", "g": "#8d93a6", "D": "#4a4e5e", "O": "#a8401a", "o": "#e86a1a", "y": "#ffb02a", "Y": "#fff0a0", "p": "#a24cf0", "P": "#d89aff"}

ISLAND = [
    "................",
    "....gggg........",
    "...gGGGGg.......",
    "..ggGGGGgg.l.l..",
    "..gGGGGGGgllLl..",
    ".kgGGGGGGGklLLk.",
    ".kGGGGGGGGGkkkk.",
    ".kkkkkkkkkkkkk..",
    ".kDDdDDDdDDDDk..",
    "..kDDdDDDDDdk...",
    "..kDdDDDdDDDk...",
    "...kDDDDdDDk....",
    "....kDdDDDk.....",
    ".....kDDDk......",
    "......kDk.......",
    ".......k........",
]
ISLANDP = {"k": K, "g": "#78c84a", "G": "#4aa23c", "D": "#6b4630", "d": "#8a5f3f", "l": "#2f7a35", "L": "#1f4a2a"}

NET = [
    "................",
    "....kkkkkkkk....",
    "...kBBbbbbBBk...",
    "..kBbbBbbBbbBk..",
    ".kBbWbBbbBbWbBk.",
    ".kBbbBBBBBBbbBk.",
    ".kbBbBwBBwBbBbk.",
    ".kbbBBBWWBBBbbk.",
    ".kbbBBBWWBBBbbk.",
    ".kbBbBwBBwBbBbk.",
    ".kBbbBBBBBBbbBk.",
    ".kBbWbBbbBbWbBk.",
    "..kBbbBbbBbbBk..",
    "...kBBbbbbBBk...",
    "....kkkkkkkk....",
    "................",
]
NETP = {"k": K, "B": "#2a4aa8", "b": "#4a7ae8", "W": "#d8f0ff", "w": "#8ab8ff"}

JERRY_P = {**SK, "S": "#ffd24a", "s": "#c88a14", "h": "#fff0a0", "n": "#e8a820", "B": "#7a4a00", "R": "#a8761a", "r": "#f2c230", "g": "#b83a1a"}

CHEST = [
    "................",
    "..kkkkkkkkkkkk..",
    ".kHhhhhhhhhhhHk.",
    ".kHWWWWWWWWWWHk.",
    ".kHWWWWWWWWWWHk.",
    ".kkkkkkYYkkkkkk.",
    ".kHWWWWYyWWWWHk.",
    ".kHWWWWYyWWWWHk.",
    ".kHWWWWWWWWWWHk.",
    ".kHWWWWWWWWWWHk.",
    ".kHHHHHHHHHHHHk.",
    "..kkkkkkkkkkkk..",
    "................",
    "................",
    "................",
    "................",
]
CHESTP = {"k": K, "H": "#6b4630", "h": "#8a5f3f", "W": "#a8794f", "Y": "#fff3a0", "y": "#f2c230"}

CREEPER = [
    "gGggGgggGggGgggg",
    "gggGggGgggGggGgg",
    "gGgggGggGgggGggg",
    "gggGgggggGgggGgg",
    "gggkkkgggggkkkgg",
    "gggkkkgggggkkkgg",
    "gggkkkgggggkkkgg",
    "ggggggkkkkggggGg",
    "gGgggkkkkkkgggGg",
    "gggggkkkkkkgggGg",
    "gggggkkggkkggggg",
    "gGggGkkggkkgGggg",
    "gggGgggGggggggGg",
    "gGggggGggGggGggg",
    "gggGgggggGgggGgg",
    "gGgggggggggGgggg",
]
CREEP = {"g": "#4aa63a", "G": "#6cc04a", "k": "#0e1a0c"}

SHEEP = [
    "................",
    "...wwwwwww......",
    "..wWWWWWWWwk.kk.",
    ".wWWWWWWWWWkSSk.",
    ".wWWWWWWWWWkSkk.",
    ".wWWWWWWWWWwSSk.",
    ".wWWWWWWWWWwkk..",
    "..wWWWWWWWWw....",
    "...wwwwwwww.....",
    "...kS.kS.kS.kS..",
    "...kS.kS.kS.kS..",
    "................",
    "................",
    "................",
    "................",
    "................",
]
SHEEPP = {"k": K, "w": "#c8c8d8", "W": "#f4f0ea", "S": "#a89080"}

MOON = [
    "................",
    "......kkkk......",
    "....kkmmmmkk....",
    "...kmmmMMMmmk...",
    "..kmmMmmmmMmmk..",
    "..kmmmmmmmmmmk..",
    ".kmmmmmmMmmmmmk.",
    ".kmMmmmmmmmmMmk.",
    ".kmmmmmmmmmmmmk.",
    ".kmmmmMmmmmmmmk.",
    "..kmmmmmmmMmmk..",
    "..kmMmmmmmmmmk..",
    "...kmmmmmmmmk...",
    "....kkmmmmkk....",
    "......kkkk......",
    "................",
]
MOONP = {"k": "#5a5a78", "m": "#f4f1d0", "M": "#d0cc9a"}

APPLE = [
    "................",
    ".......kk.......",
    "......kLLk......",
    "....kkkkLkkk....",
    "...kYyyyyyyyk...",
    "..kYyyyyyyyyyk..",
    "..kYyYyyyyyyyk..",
    "..kYyyyyyyyyyk..",
    "..kyyyyyyyyyOk..",
    "..kyyyyyyyyOOk..",
    "...kyyyyyyOOk...",
    "....kkyyyOkk....",
    ".....kkkkkk.....",
    "................",
    "................",
    "................",
]
APPLEP = {"k": K, "L": "#4aa23c", "Y": "#fff3a0", "y": "#f2c230", "O": "#c88a14"}

BED = [
    "................",
    "................",
    "................",
    "................",
    "................",
    "kkkkkkkkkkkkkkkk",
    "kWWWkRRRRRRRRRRk",
    "kWWWkRrRrRrRrRRk",
    "kRRRRRRRRRRRRRRk",
    "kwwwwwwwwwwwwwwk",
    "kBBBBBBBBBBBBBBk",
    "kBkBBBBBBBBBBkBk",
    "kkk..........kkk",
    "................",
    "................",
    "................",
]
BEDP = {"k": K, "W": "#f4f0ea", "R": "#c02a2a", "r": "#e8483e", "w": "#8a5f3f", "B": "#6b4630"}
BEDX = [row.replace("R", "w") if i in (8,) else row for i, row in enumerate(BED)]
BEDX = [
    "................",
    "................",
    "................",
    "................",
    "..k....k..k.....",
    "kk.kk.kk.kkk.kk.",
    "kWWk.kR.k.RRk.k.",
    "k.WWk.rRk.k..Rk.",
    "k.RRR...RRk.Rk..",
    "kw.wwwwwwwwwwwk.",
    "kBBBBBBBBBBBBBk.",
    "kBkBBBB.BBBBkBk.",
    "kkk........kkk..",
    "................",
    "................",
    "................",
]

MINER0 = [
    "................",
    ".....kkkkk......",
    "....kHHHHHk.....",
    "....kSSSSSk.....",
    "....kSkSkSk.....",
    "....kSSSSSk.....",
    ".....kkkkk......",
    "...kkBBBBBkk....",
    "..kSkBBBBBkSk...",
    "..kSkBBBBBk.....",
    "...kkBBBBBk.....",
    "....kLLkLLk.....",
    "....kLLkLLk.....",
    "....kkkkkkk.....",
    "................",
    "................",
]
MINER1 = list(MINER0)
MINER1[11] = "....kLLkkLk.....".replace("kk", "k.")
MINER1[11] = "...kLLk.kLLk....".ljust(16, ".")[:16]
MINER1[12] = "...kLLk..kLLk...".ljust(16, ".")[:16]
MINER1[13] = "...kkkk...kkk...".ljust(16, ".")[:16]
MINERP = {"k": K, "H": "#f2c230", "S": "#c68e6a", "B": "#3a7ad8", "L": "#2a3a78"}

DUST = [
    "................",
    "................",
    "......p.........",
    ".....pPp...p....",
    "......p...pPp...",
    "..p.......p.....",
    ".pPp...kkkk.....",
    "..p...kPPppk....",
    "....kkPpppppkk..",
    "...kPPpppPpppPk.",
    "..kPpppppppppppk",
    "..kpppppppppppk.",
    "...kkkkkkkkkkk..",
    "................",
    "................",
    "................",
]
DUSTP = {"k": K, "p": "#a24cf0", "P": "#e0b8ff"}
BOLT = [
    "................",
    "........kkkk....",
    ".......kYyyk....",
    "......kYyyk.....",
    ".....kYyyk......",
    "....kYyyyyk.....",
    "...kYyyyyyyk....",
    "....kkkyyyk.....",
    "......kyyk......",
    ".....kyyk.......",
    ".....kyk........",
    "....kyk.........",
    "....kk..........",
    "................",
    "................",
    "................",
]
BOLTP = {"k": K, "Y": "#fff3a0", "y": "#ffb02a"}
INGOT = [
    "................",
    "................",
    "................",
    "......kkkkkk....",
    ".....kYYyyyyk...",
    "....kYyyyyyOk...",
    "...kkkkkkkkOk...",
    "..kYYyyyyyOOk...",
    ".kYyyyyyyyOk....",
    ".kkkkkkkkkk.....",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
]
INGOTP = {"k": K, "Y": "#fff3a0", "y": "#f2c230", "O": "#a8761a"}
CHARM = [
    "................",
    ".....kkkkkk.....",
    "....kBbbbbBk....",
    "...kB......Bk...",
    "...kB......Bk...",
    "....kB....Bk....",
    ".....kBBBBk.....",
    "......kYYk......",
    ".....kYCCYk.....",
    "....kYCcmCYk....",
    "....kYCmmCYk....",
    ".....kYCCYk.....",
    "......kYYk......",
    ".......kk.......",
    "................",
    "................",
]
CHARMP = {"k": K, "B": "#8a5f3f", "b": "#a8794f", "Y": "#f2c230", "C": "#33d6c8", "c": "#8cfff0", "m": "#0a6a6a"}


def make_pick(h, hh, w, ww, hd=None):
    """Diagonal pickaxe: the head is an arc around the grip, the handle runs corner to centre. Bounding box 1..14."""
    import math
    s = Sprite(16, 16)
    cx, cy = 1.5, 13.5
    head, edge = set(), set()
    for y in range(16):
        for x in range(16):
            dx, dy = x - cx, cy - y
            d = math.hypot(dx, dy)
            a = math.degrees(math.atan2(dy, dx))
            if 9.9 <= d <= 12.3 and 8 <= a <= 82:
                head.add((x, y))
                if d >= 11.4:
                    edge.add((x, y))
    handle = {(x, 15 - x) for x in range(2, 10)} | {(x, 16 - x) for x in range(3, 10)}
    handle -= head
    shape = head | handle
    for (x, y) in shape:  # outline
        for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            q = (x + ox, y + oy)
            if 0 <= q[0] < 16 and 0 <= q[1] < 16 and q not in shape:
                s.px(q[0], q[1], K)
    for (x, y) in handle:
        s.px(x, y, ww if (x + y) == 15 else w)
    for (x, y) in head:
        s.px(x, y, hh if (x, y) in edge else (hd or h))
    for (x, y) in head:  # mid tone between the light rim and the dark inside
        if (x, y) not in edge and any((x + ox, y + oy) in edge for ox, oy in ((1, 0), (0, -1))):
            s.px(x, y, h)
    return s


# ---------------------------------------------------------------- the atlas
SKINS = {"default": ("#8d93a6", "#c9d0e0", "#6b4630", "#a8794f"), "ember": ("#a8401a", "#ff9a3a", "#4a1a0a", "#7a2a10"),
         "phoenix": ("#c8801a", "#ffe070", "#7a1f10", "#b8401a"), "amethyst": ("#8a4ad0", "#e0b8ff", "#3a1a6a", "#5a2a8a"),
         "prism": ("#2a9a8a", "#a8fff0", "#1a4a4a", "#2a6a6a"), "obsid": ("#4a3a7a", "#9a82e0", "#1a1226", "#2a1f46"),
         "lapis": ("#2f57d6", "#9ab8ff", "#16318a", "#2a46b0"), "emerald": ("#1fd25f", "#b8ffd0", "#0a6a32", "#168a44"),
         "diamondp": ("#33d6c8", "#c8fffa", "#127a78", "#1fa8a0")}

GENS = ["pick", "vill", "cart", "golem", "tnt", "beacon", "wither", "build", "ender", "warden", "portal", "forge", "island", "net"]
SPRITES = {
    "pick": from_map(PICK, PICKP), "vill": from_map(VILL, VP), "cart": from_map(CART, CARTP), "golem": from_map(GOLEM, GOLEMP),
    "tnt": from_map(TNT, TNTP), "beacon": from_map(BEACON, BEACONP), "wither": from_map(WITHER, WITHERP), "build": from_map(BUILD, BUILDP),
    "ender": from_map(ENDER, ENDERP), "warden": from_map(WARDEN, WARDENP), "portal": from_map(PORTAL, PORTALP), "forge": from_map(FORGE, FORGEP),
    "island": from_map(ISLAND, ISLANDP), "net": from_map(NET, NETP),
    "jerry": from_map(VILL, JERRY_P), "chest": from_map(CHEST, CHESTP), "creeper": from_map(CREEPER, CREEP), "sheep": from_map(SHEEP, SHEEPP),
    "moon": from_map(MOON, MOONP), "apple": from_map(APPLE, APPLEP), "bed": from_map(BED, BEDP), "bedx": from_map(BEDX, BEDP),
    "miner0": from_map(MINER0, MINERP), "miner1": from_map(MINER1, MINERP),
    "i_dust": from_map(DUST, DUSTP), "i_frenzy": from_map(BOLT, BOLTP), "i_burst": from_map(INGOT, INGOTP), "i_charm": from_map(CHARM, CHARMP),
    "cave": cave_tile(), "crack0": crack_tile(0), "crack1": crack_tile(1), "crack2": crack_tile(2), "sel": selector(), "missing": missing_tile(),
}
for sid, p in SKINS.items():
    SPRITES["pick_" + sid] = make_pick(*p)
for ore in ORES:
    SPRITES["ore_" + ore] = ore_tile(ore)
for _n, _b in (("bg_stone", "stone"), ("bg_nether", "nether"), ("bg_end", "end"), ("bg_deep", "deep")):
    SPRITES[_n] = block(_b, 90 + len(_n))

# the forge's pickaxes (material colours), head dark / mid / light, handle dark / light
TIERS = {"wood": ("#8a5f3f", "#c8965f", "#4a3022", "#a8794f", "#6b4630"), "stone": ("#6b7083", "#b4bacb", "#4a3022", "#8a5f3f", "#4a4e5e"),
         "iron": ("#b4bacb", "#f0f2f8", "#4a3022", "#8a5f3f", "#8d93a6"), "gold": ("#f2c230", "#fff3a0", "#4a3022", "#8a5f3f", "#a8761a"),
         "diamond": ("#33d6c8", "#c8fffa", "#4a3022", "#8a5f3f", "#127a78"), "nether": ("#4a3a4e", "#8a7a8e", "#2a1a14", "#4a3022", "#2a2030"),
         "titan": ("#9ab0c8", "#e8f4ff", "#2b2d3a", "#6b7083", "#5a6a82"), "divan": ("#33d6c8", "#ffe070", "#7a4a00", "#f2c230", "#a8761a")}
for _k, (_h, _hh, _w, _ww, _hd) in TIERS.items():
    SPRITES["fk_" + _k] = make_pick(_h, _hh, _w, _ww, _hd)
SPRITES["pick"] = SPRITES["fk_wood"]

# the pickaxe the miner carries in the world: 8x8, drawn by hand (a halved 16px pick turns to mush), one per forge tier and skin
HELD = [
    ".kkkkk..",
    "kHhhhHk.",
    "kk.kWHHk",
    "..kWk.Hk",
    ".kWk..kk",
    "kWk.....",
    "wk......",
    "k.......",
]


def make_held(h, hh, w, ww, hd=None):
    return from_map(HELD, {"k": K, "H": hd or h, "h": hh, "W": w, "w": ww}, 8, 8)


for _k, (_h, _hh, _w, _ww, _hd) in TIERS.items():
    SPRITES["held_" + _k] = make_held(_h, _hh, _w, _ww, _hd)
for _sid, _p in SKINS.items():
    if _sid != "default":
        SPRITES["held_" + _sid] = make_held(*_p)


def bedrock_tile():
    s = Sprite(16, 16)
    s.rect(0, 0, 15, 15, "#3a3a3a")
    s.noise(0, 0, 15, 15, "#0e0e0e", density=0.34, seed=77)
    s.noise(0, 0, 15, 15, "#6a6a6a", density=0.16, seed=78)
    s.noise(0, 0, 15, 15, "#1e1e1e", density=0.2, seed=79)
    rng = random.Random(80)
    for _ in range(5):
        x, y = rng.randint(0, 13), rng.randint(0, 13)
        s.rect(x, y, x + 1, y + 1, "#0a0a0a")
    s.rect(0, 0, 15, 0, "#5a5a5a"); s.rect(0, 15, 15, 15, "#0a0a0a")
    return s


SPRITES["ore_bedrock"] = bedrock_tile()


def moon_phase(p):
    """p: 0 full, 1 waning gibbous, 2 last quarter, 3 waning crescent, 4 new, 5 waxing crescent, 6 first quarter, 7 waxing gibbous."""
    import math
    f = [1, .75, .5, .25, 0, .25, .5, .75][p]
    side = -1 if p in (1, 2, 3) else 1
    s = Sprite(16, 16)
    c, r = 7.5, 6.6
    for y in range(16):
        for x in range(16):
            dx, dy = (x - c) / r, (y - c) / r
            if dx * dx + dy * dy > 1:
                continue
            w = math.sqrt(max(0.0, 1 - dy * dy))
            lit = side * dx > w * (1 - 2 * f)
            s.px(x, y, ("#f4f1d0" if lit else "#2e2e4a"))
    for (x, y) in ((5, 5), (9, 8), (6, 10), (10, 4)):
        if s.composite().getpixel((x, y))[:3] == (0xf4, 0xf1, 0xd0):
            s.px(x, y, "#d0cc9a")
    return s


for _p in range(8):
    SPRITES["moon" + str(_p)] = moon_phase(_p)

ICON_P = {"k": K, "H": "#6b7083", "h": "#b4bacb", "D": "#4a4e5e", "R": "#d8231e", "r": "#ff8a74", "W": "#f0f2f8", "Y": "#f2c230",
          "y": "#fff3a0", "O": "#a8761a", "B": "#6b4630", "b": "#a8794f", "G": "#1fd25f", "g": "#b8ffd0", "P": "#a24cf0", "p": "#e0b8ff",
          "C": "#33d6c8", "c": "#c8fffa", "L": "#2f57d6", "l": "#9ab8ff", "N": "#2b2d3a"}
ICONS = {
    "i_anvil": ["................", "................", "................", ".kkkkkkkkkkkkk..", "khhhhhhhhhhhhhk.", "kHHHHHHHHHHHHHk.",
                ".kkkkHHHHHkkkk..", "....kHHHHHk.....", "....kDHHHDk.....", "...kHHHHHHHk....", "..kHHHHHHHHHk...", "..kDDDDDDDDDk...",
                "..kkkkkkkkkkk...", "................", "................", "................"],
    "i_compass": ["................", ".....kkkkkk.....", "...kkWWWWWWkk...", "..kWWHhhhhHWWk..", "..kWhhhhRhhhWk..", ".kWHhhhRRhhhHWk.",
                  ".kWhhhRRrhhhhWk.", ".kWhhhhNNhhhhWk.", ".kWhhhhNNhhhhWk.", ".kWhhhhNhhhhhWk.", "..kWhhhhhhhhWk..", "..kWWHhhhhHWWk..",
                  "...kkWWWWWWkk...", ".....kkkkkk.....", "................", "................"],
    "i_star": ["................", ".......kk.......", "......kyyk......", "......kyyk......", ".kkkkkyWWykkkkk.", "kyyyyyyWWyyyyyyk",
               ".kyyyyyWWyyyyyk.", "..kyyyyyyyyyyk..", "...kyyyyyyyyk...", "...kyyyykyyyyk..", "..kyyyykkyyyyk..", "..kyyyk..kyyyk..",
               ".kyyyk....kyyyk.", ".kkkk......kkkk.", "................", "................"],
    "i_medal": ["................", "...kkk....kkk...", "...kRk....kLk...", "....kRk..kLk....", ".....kRkkLk.....", "......kRLk......",
                ".....kkkkkk.....", "....kYYYYYYk....", "...kYyyyyyYOk...", "...kYyYYYyYOk...", "...kYyYOYyYOk...", "...kYyyyyyYOk...",
                "....kYOOOOOk....", ".....kkkkkk.....", "................", "................"],
    "i_sign": ["................", ".kkkkkkkkkkkkkk.", ".kbbbbbbbbbbbbk.", ".kbBBBBBBBBBBbk.", ".kbbbbbbbbbbbbk.", ".kbBBBBBBBBbbbk.",
               ".kbbbbbbbbbbbbk.", ".kbBBBBBBbbbbbk.", ".kbbbbbbbbbbbbk.", ".kkkkkkBBkkkkkk.", "......kBBk......", "......kBBk......",
               "......kBBk......", "......kBBk......", "......kkkk......", "................"],
    "i_banner": ["................", "..kkkkkkkkkkkk..", "..kNNNNNNNNNNk..", "...kRRRRRRRRk...", "...kRRRRRRRRk...", "...kRRRRRRRRk...",
                 "...kGGGGGGGGk...", "...kGGGGGGGGk...", "...kGGGGGGGGk...", "...kLLLLLLLLk...", "...kLLLLLLLLk...", "...kLLLLLLLLk...",
                 "...kLLLkkLLLk...", "...kLLk..kLLk...", "...kkk....kkk...", "................"],
    "i_xp": ["................", "......kkkk......", "......kBBk......", ".....kkkkkk.....", "......kWWk......", ".....kWggWk.....",
             "....kWgGGgWk....", "...kWgGgGGgWk...", "...kWGGgGgGWk...", "...kWgGGgGGWk...", "...kWGgGGgGWk...", "...kWgGGGGgWk...",
             "....kWGGGGWk....", ".....kkkkkk.....", "................", "................"],
    "i_torch": ["................", "................", "......kkkk......", "......kyYk......", ".....kyYYyk.....", "......kRRk......",
                "......kkkk......", "......kbBk......", "......kbBk......", "......kbBk......", "......kbBk......", "......kbBk......",
                "......kbBk......", "......kkkk......", "................", "................"],
    "i_slot": ["................", "................", "..kkkkkkkkkkkk..", "..kNNNNNNNNNNk..", "..kN........hk..", "..kN........hk..",
               "..kN........hk..", "..kN........hk..", "..kN........hk..", "..kN........hk..", "..kN........hk..", "..kN........hk..",
               "..khhhhhhhhhhk..", "..kkkkkkkkkkkk..", "................", "................"],
}
for _k, _rows in ICONS.items():
    SPRITES[_k] = from_map(_rows, ICON_P)

# round 3: items, tools, food, fish, brewing, landmarks, game blocks, advancement frames (scripts/art/idle/items.py)
import items as _items  # noqa: E402
SPRITES.update(_items.make(K, from_map))
SPRITES.update(_items.frames(K))
# other names for the same picture (one copy in the atlas)
ALIAS = {"i_rod": "it_fishing_rod", "i_potion": "it_potion", "i_gapple": "it_golden_apple", "i_wool": "it_wool", "i_fish": "it_cod",
         "i_page": "it_page", "i_shears": "it_shears", "i_table": "it_crafting_table", "i_furnace": "it_furnace", "i_lamp": "lamp_on",
         "it_compass": "i_compass", "it_diamond": "ore_diamond", "it_torch": "i_torch"}


def build_scene():
    """192x64 backdrop: dusk sky, stars, two ranges of hills, oaks, a cabin, a mine headframe, grass and the dirt cut."""
    W, H = 192, 64
    s = Sprite(W, H)
    s.gradient_dither(0, 0, W - 1, 46, ["#0c1030", "#161a46", "#2a2260", "#4e2f7a", "#8a4278", "#d0705c"], axis="v", pattern="bayer4")
    rng = random.Random(5)
    for _ in range(26):
        x, y = rng.randint(1, W - 2), rng.randint(1, 24)
        s.px(x, y, "#f4f0e0" if rng.random() < .6 else "#a8b0e8")
    # far hills
    for x in range(W):
        h = 9 + int(5 * (0.5 + 0.5 * __import__("math").sin(x / 17.0)) + 3 * __import__("math").sin(x / 6.0 + 1))
        s.rect(x, 44 - h, x, 47, "#2b2358")
        s.px(x, 44 - h, "#3d3178")
    # near hills
    for x in range(W):
        h = 5 + int(3 * (0.5 + 0.5 * __import__("math").sin(x / 11.0 + 2)))
        s.rect(x, 46 - h, x, 47, "#1c3a3a")
        s.px(x, 46 - h, "#2d5a48")
    # ground: grass then the dirt cut
    s.rect(0, 46, W - 1, 47, "#78c84a")
    s.rect(0, 48, W - 1, 48, "#4aa23c")
    s.rect(0, 49, W - 1, 63, "#6b4630")
    s.noise(0, 49, W - 1, 63, "#4a3022", density=0.20, seed=31)
    s.noise(0, 49, W - 1, 63, "#8a5f3f", density=0.14, seed=32)
    s.noise(0, 46, W - 1, 46, "#b6ee78", density=0.35, seed=33)
    for x in range(0, W, 3):
        if rng.random() < .5:
            s.px(x, 45, "#4aa23c")
    # oak trees
    def oak(x, y):
        s.rect(x, y - 7, x + 1, y, "#4a3022"); s.px(x, y - 7, "#6b4630"); s.rect(x, y - 7, x, y, "#6b4630")
        s.circle(x + 1, y - 11, 6, "#1f4a2a", fill=True)
        s.circle(x, y - 12, 5, "#2f7a35", fill=True)
        s.circle(x - 1, y - 13, 3, "#4aa23c", fill=True)
        s.noise(x - 5, y - 17, x + 6, y - 6, "#78c84a", density=0.10, seed=x, only="#4aa23c")
    oak(156, 46); oak(178, 46); oak(130, 46)
    # cabin (the bed lives in the doorway)
    s.rect(10, 34, 36, 46, "#8a5f3f"); s.rect(10, 34, 36, 34, "#a8794f")
    for y in range(35, 46, 3):
        s.rect(10, y, 36, y, "#6b4630")
    s.polygon([(7, 34), (23, 21), (39, 34)], "#7a2a2a")
    s.polygon([(10, 34), (23, 24), (36, 34)], "#a83a38")
    s.line(7, 34, 23, 21, "#d8604e"); s.rect(7, 34, 39, 35, "#4a1a1a")
    s.rect(14, 38, 19, 42, "#2a1a14"); s.rect(15, 39, 18, 41, "#f2c230"); s.px(16, 40, "#fff3a0")  # lit window
    s.rect(24, 37, 33, 46, "#2a1a14")  # doorway
    s.rect(10, 34, 10, 46, K); s.rect(36, 34, 36, 46, K)
    # mine headframe, centred on x = 96 so it stands right over the block
    s.rect(86, 26, 87, 46, "#6b4630"); s.rect(104, 26, 105, 46, "#6b4630")
    s.rect(84, 24, 107, 25, "#4a3022"); s.rect(86, 26, 86, 46, "#8a5f3f"); s.rect(104, 26, 104, 46, "#8a5f3f")
    s.line(87, 46, 95, 25, "#4a3022"); s.line(104, 46, 96, 25, "#4a3022")
    s.circle(95, 28, 4, "#4a4e5e", fill=True); s.circle(95, 28, 3, "#8d93a6", fill=True); s.circle(95, 28, 1, "#2b2d3a", fill=True)
    s.rect(92, 32, 99, 36, "#2b2d3a"); s.rect(93, 32, 98, 35, "#6b7083")
    s.rect(88, 38, 103, 46, "#14121f")                       # shaft mouth
    s.rect(56, 47, 80, 47, "#4a3022"); s.rect(112, 47, 136, 47, "#4a3022")  # rails
    for x in range(56, 81, 4):
        s.px(x, 48, "#2b2d3a")
    for x in range(112, 137, 4):
        s.px(x, 48, "#2b2d3a")
    return s


def build_clouds():
    c = Sprite(32, 12)
    for (cx, cy, r) in [(8, 7, 4), (14, 5, 5), (21, 7, 4), (26, 8, 3)]:
        c.circle(cx, cy, r, "#7a6aa8", fill=True)
    for (cx, cy, r) in [(8, 6, 3), (14, 4, 4), (21, 6, 3)]:
        c.circle(cx, cy, r, "#a898d0", fill=True)
    c.rect(4, 9, 28, 11, None)
    return c


def pack():
    atlas_w = 256
    x = y = 0
    row_h = 0
    items = {}
    all_sprites = dict(SPRITES)
    all_sprites["cloud"] = build_clouds()
    placed = []
    for name, spr in all_sprites.items():
        w, h = spr.w, spr.h
        if x + w > atlas_w:
            x, y = 0, y + row_h
            row_h = 0
        placed.append((name, spr, x, y))
        items[name] = [x, y, w, h]
        x += w
        row_h = max(row_h, h)
    atlas_h = y + row_h
    for a, b in ALIAS.items():
        items[a] = items[b]
    img = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    for name, spr, px, py in placed:
        img.alpha_composite(spr.composite(), (px, py))
    img.save(os.path.join(OUT, "atlas.png"))
    scene = build_scene()
    scene.save_png(os.path.join(OUT, "scene.png"))
    import hashlib
    v = "".join(hashlib.sha1(open(os.path.join(OUT, n), "rb").read()).hexdigest()[:k] for n, k in (("atlas.png", 8), ("scene.png", 4)))
    art = {"atlas": "img/idle/atlas.png", "scene": "img/idle/scene.png", "v": v, "aw": atlas_w, "ah": atlas_h, "map": items, "gens": GENS}
    with open(os.path.join(ROOT, "assets", "js", "idle-art.js"), "w", encoding="utf8", newline="\n") as f:
        f.write("/* Generated by scripts/art/idle/build.py. Do not edit by hand. */\nwindow.IdleArt = " + json.dumps(art, separators=(",", ":")) + ";\n")
    return img, scene


if __name__ == "__main__":
    img, scene = pack()
    prev = os.environ.get("PREVIEW")
    if prev:  # working copies at whole-number scale for looking at
        img.resize((img.width * 4, img.height * 4), Image.NEAREST).save(os.path.join(prev, "atlas4x.png"))
        scene.save_png(os.path.join(prev, "scene3x.png"), scale=3)
    print("atlas", img.size, "sprites", len(SPRITES) + 1)
