"""Lit Mines round 3 art: items, tools, food, fish, brewing ingredients, landmarks, game blocks and advancement frames.
Imported by build.py. Same house rules: 16x16 cells, light from the top-left, the shared dark outline, no anti-aliasing."""
import random

from pixelstudio import Sprite


def make(K, from_map):
    """Returns { sprite name: Sprite }. K is the shared outline colour, from_map turns a character map into a Sprite."""
    out = {}

    # ------------------------------------------------------------ wood
    LOG = [
        "................",
        "..kkkkkkkkkkkk..",
        "..kPPPPPPPPPPk..",
        "..kPwwwwwwwwPk..",
        "..kPwPPPPPPwPk..",
        "..kBBBBBBBBBBk..",
        "..kWbBWbBWbBbk..",
        "..kWbBWbBWbBbk..",
        "..kWbBWbbWbBbk..",
        "..kWbBWbBWbBbk..",
        "..kWbBbbBWbBbk..",
        "..kWbBWbBWbbbk..",
        "..kWbBWbBWbBbk..",
        "..kBBBBBBBBBBk..",
        "..kkkkkkkkkkkk..",
        "................",
    ]
    WOOD = {"k": K, "P": "#c8965f", "w": "#a8794f", "B": "#4a3022", "b": "#6b4630", "W": "#8a5f3f"}
    out["it_log"] = from_map(LOG, WOOD)
    PLANKS = [
        "................",
        ".kkkkkkkkkkkkkk.",
        ".kPPPPPPPPPPPPk.",
        ".kwwwwwwwwwwwwk.",
        ".kbbbbbbbbbbbbk.",
        ".kPPPPPkPPPPPPk.",
        ".kwwwwwkwwwwwwk.",
        ".kbbbbbkbbbbbbk.",
        ".kPPPPPPPPPkPPk.",
        ".kwwwwwwwwwkwwk.",
        ".kbbbbbbbbbkbbk.",
        ".kPPkPPPPPPPPPk.",
        ".kwwkwwwwwwwwwk.",
        ".kbbkbbbbbbbbbk.",
        ".kkkkkkkkkkkkkk.",
        "................",
    ]
    out["it_planks"] = from_map(PLANKS, WOOD)
    STICK = [
        "................",
        "............kk..",
        "...........kPwk.",
        "..........kPwk..",
        ".........kPwk...",
        "........kPwk....",
        ".......kPwk.....",
        "......kPwk......",
        ".....kPwk.......",
        "....kPwk........",
        "...kPwk.........",
        "..kPwk..........",
        ".kwBk...........",
        ".kkk............",
        "................",
        "................",
    ]
    out["it_stick"] = from_map(STICK, WOOD)
    TABLE = [
        "................",
        ".kkkkkkkkkkkkkk.",
        ".kPPPkPPPkPPPPk.",
        ".kkkkkkkkkkkkkk.",
        ".kPPPkPPPkPPPPk.",
        ".kBBBBBBBBBBBBk.",
        ".kWwwwwwwwwwwwk.",
        ".kWHHHHwwwSSSwk.",
        ".kWHhHhwwwSSSwk.",
        ".kWwwBwwwwwBwwk.",
        ".kWwwBwwwwwBwwk.",
        ".kWwwwwwwwwwwwk.",
        ".kbbbbbbbbbbbbk.",
        ".kkkkkkkkkkkkkk.",
        "................",
        "................",
    ]
    out["it_crafting_table"] = from_map(TABLE, {**WOOD, "H": "#b4bacb", "h": "#6b7083", "S": "#8d93a6"})

    # ------------------------------------------------------------ stone and metal
    FURNACE = [
        "................",
        ".kkkkkkkkkkkkkk.",
        ".klllllllllllhk.",
        ".klhhhhhhhhhhDk.",
        ".klhDDDDDDDDhDk.",
        ".klhhhhhhhhhhDk.",
        ".klhkkkkkkkkhDk.",
        ".klhkNNNNNNkhDk.",
        ".klhkNoyyoNkhDk.",
        ".klhkoyYYyokhDk.",
        ".klhkkkkkkkkhDk.",
        ".klhhhhhhhhhhDk.",
        ".kDDDDDDDDDDDDk.",
        ".kkkkkkkkkkkkkk.",
        "................",
        "................",
    ]
    out["it_furnace"] = from_map(FURNACE, {"k": K, "l": "#b4bacb", "h": "#8d93a6", "D": "#4a4e5e", "N": "#2b2d3a", "o": "#e86a1a", "y": "#ffb02a", "Y": "#fff0a0"})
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
    out["it_iron_ingot"] = from_map(INGOT, {"k": K, "Y": "#f0f2f8", "y": "#c9d0e0", "O": "#8d93a6"})
    out["it_gold_ingot"] = from_map(INGOT, {"k": K, "Y": "#fff3a0", "y": "#f2c230", "O": "#a8761a"})
    SHEARS = [
        "................",
        "................",
        "...........kk...",
        "..........kWhk..",
        "...kk....kWhk...",
        "..kWhk..kWhk....",
        "...kWhkkWhk.....",
        "....kWhWhk......",
        ".....kNNk.......",
        "....kHkkHk......",
        "...kHk..kHk.....",
        "..kHHk..kHHk....",
        "..kHDk..kHDk....",
        "...kk....kk.....",
        "................",
        "................",
    ]
    out["it_shears"] = from_map(SHEARS, {"k": K, "W": "#f0f2f8", "h": "#b4bacb", "N": "#4a4e5e", "H": "#c02a2a", "D": "#7a1a1a"})
    ROD = [
        "................",
        "..........kk....",
        ".........kPwk...",
        "........kPwkW...",
        ".......kPwk.W...",
        "......kPwk..W...",
        ".....kPwk...W...",
        "....kPwk....W...",
        "...kPwk.....W...",
        "..kPwk......W...",
        ".kbBk.......W...",
        ".kkk.......kHk..",
        "...........kHHk.",
        "............kk..",
        "................",
        "................",
    ]
    out["it_fishing_rod"] = from_map(ROD, {**WOOD, "W": "#e8e4dc", "H": "#8d93a6"})
    FLINTSTEEL = [
        "................",
        "................",
        "..kkkkkk........",
        ".khhhhhhk.......",
        ".khkkkkhk.......",
        ".khk..khk.......",
        ".khk...kk.......",
        ".khk............",
        ".khk.....kkkk...",
        ".khkkkk.kNDDDk..",
        ".khHHHHkkNDDDDk.",
        "..kkkkkkNDDDDDk.",
        "........kNDDDk..",
        ".........kkkk...",
        "................",
        "................",
    ]
    out["it_flint_steel"] = from_map(FLINTSTEEL, {"k": K, "h": "#c9d0e0", "H": "#8d93a6", "N": "#6b7083", "D": "#3a3c48"})
    FLINT = [
        "................",
        "................",
        "................",
        "......kkk.......",
        ".....kNNDk......",
        "....kNNDDDk.....",
        "....kNDDDDk.....",
        "...kNDDDDDDk....",
        "...kNDDDDDDk....",
        "..kNDDDDDDDdk...",
        "..kDDDDDDDddk...",
        "...kDDDDDddk....",
        "....kkkkkkk.....",
        "................",
        "................",
        "................",
    ]
    out["it_flint"] = from_map(FLINT, {"k": K, "N": "#6b7083", "D": "#3a3c48", "d": "#26272f"})

    # ------------------------------------------------------------ gadgets
    CLOCK = [
        "................",
        ".....kkkkkk.....",
        "...kkYYYYYYkk...",
        "..kYYlllllllOk..",
        "..kYllYYllllOk..",
        ".kYlllYYlllllOk.",
        ".kYllllllllllOk.",
        ".kYlllllkllllOk.",
        ".kYGGGGGkGGGGOk.",
        ".kYGgGGGGGGgGOk.",
        "..kYGGGGGGGGOk..",
        "..kOOGGGGGGOOk..",
        "...kkOOOOOOkk...",
        ".....kkkkkk.....",
        "................",
        "................",
    ]
    out["it_clock"] = from_map(CLOCK, {"k": K, "Y": "#fff3a0", "O": "#a8761a", "l": "#6aa8f0", "G": "#4aa23c", "g": "#78c84a"})
    NAMETAG = [
        "................",
        "................",
        "................",
        "...kkk..........",
        "..kSSSk.........",
        "..kSkkSk........",
        "...kk.kSk.......",
        "....kkkkSkkkkk..",
        "...kWWWkSkWWWWk.",
        "..kWwwwwkwwwwwwk",
        "..kWwwwwwwwwwwdk",
        "...kwwwwwwwwwdk.",
        "....kkkkkkkkkk..",
        "................",
        "................",
        "................",
    ]
    out["it_name_tag"] = from_map(NAMETAG, {"k": K, "W": "#f4f0ea", "w": "#d8c8a8", "d": "#a8946a", "S": "#c9d0e0"})
    STRING = [
        "................",
        "................",
        "................",
        "..........kk....",
        ".........kWWk...",
        "........kWkkWk..",
        "....kk..kWk.kk..",
        "...kWWk.kWk.....",
        "..kWkkWkWk......",
        "..kWk.kWWk......",
        "...kk..kk.......",
        "................",
        "................",
        "................",
        "................",
        "................",
    ]
    out["it_string"] = from_map(STRING, {"k": K, "W": "#f0ece4"})
    PAGE = [
        "................",
        "..kkkkkkkkkk....",
        "..kWWWWWWWWwk...",
        "..kWNNNNNNWwwk..",
        "..kWWWWWWWWWWk..",
        "..kWNNNNNNNNWk..",
        "..kWWWWWWWWWWk..",
        "..kWNNNNNWWWWk..",
        "..kWWWWWWWWWWk..",
        "..kWNNNNNNNNWk..",
        "..kWWWWWWWWWWk..",
        "..kWNNNNNNWWWk..",
        "..kWWWWWWWWWwk..",
        "..kwwwwwwwwwwk..",
        "..kkkkkkkkkkkk..",
        "................",
    ]
    out["it_page"] = from_map(PAGE, {"k": K, "W": "#f0e6c8", "w": "#c8b48a", "N": "#8a7450"})
    # adventure finds: a torn map corner, a worn gold coin, a pearl from the void
    MAP_SCRAP = [
        "................",
        "..kkkkkkkk......",
        "..kWWWWWWWkk....",
        "..kWwNNwWWWWk...",
        "..kWWWWNwWWWWk..",
        "..kWWWWWNWWWwk..",
        "..kWwWWWWNWWWk..",
        "..kWWWRWRWNWkk..",
        "..kWWWWRWWWWk...",
        "..kWwWRWRWWWWk..",
        "..kWWWWWWWwWWk..",
        "..kWWWWWWWWWwk..",
        "..kwwkkWWWwwk...",
        "..kkk..kwwkk....",
        "........kk......",
        "................",
    ]
    out["it_map_scrap"] = from_map(MAP_SCRAP, {"k": K, "W": "#e8dcb0", "w": "#b8a478", "N": "#8a7450", "R": "#c02a2a"})
    COIN = [
        "................",
        "................",
        ".....kkkkkk.....",
        "....kYYYYyyk....",
        "...kYyyyyyyOk...",
        "..kYyyOOOOyyOk..",
        "..kYyOyyyyOyOk..",
        "..kYyOyYYyOyOk..",
        "..kYyOyYyyOyOk..",
        "..kyyOyyyyOyOk..",
        "..kyyyOOOOyyOk..",
        "...kyyyyyyyOk...",
        "....kOOyyOOk....",
        ".....kkkkkk.....",
        "................",
        "................",
    ]
    out["it_ancient_coin"] = from_map(COIN, {"k": K, "Y": "#fff3a0", "y": "#d8a830", "O": "#8a6418"})
    PEARL = [
        "................",
        "................",
        "................",
        "......kkkk......",
        "....kkPPppkk....",
        "...kPWPpppppk...",
        "...kPPpppVppk...",
        "..kPpppVVVpppk..",
        "..kppppVNVpppk..",
        "..kpppVVVppppk..",
        "...kpppVpppDk...",
        "...kpppppppDk...",
        "....kkpDDDkk....",
        "......kkkk......",
        "................",
        "................",
    ]
    out["it_void_pearl"] = from_map(PEARL, {"k": K, "W": "#f4e8ff", "P": "#9a62d8", "p": "#5a2a8a", "V": "#2a1046", "N": "#0a0612", "D": "#3a1a5a"})
    # Something you have not found yet: a stone-grey question mark with the game's drop shadow.
    QMARK = [
        "................",
        "................",
        ".....QQQQQQ.....",
        "....QQssssQQs...",
        "....QQs...QQs...",
        ".....ss...QQs...",
        "..........QQs...",
        "........QQQss...",
        ".......QQsss....",
        ".......QQs......",
        "........ss......",
        "................",
        ".......QQ.......",
        ".......QQs......",
        "........ss......",
        "................",
    ]
    out["i_q"] = from_map(QMARK, {"Q": "#a8a8a8", "s": "#3f3f3f"})
    BOOK = [
        "................",
        "...kkkkkkkkkk...",
        "..kRRRRRRRRRWk..",
        "..kRrrrrrrrRWk..",
        "..kRrYYYYYrRWk..",
        "..kRrrrrrrrRWk..",
        "..kRrrrrrrrRWk..",
        "..kRrrrrrrrRWk..",
        "..kRrrrrrrrRWk..",
        "..kRrrrrrrrRWk..",
        "..kRrrrrrrrRWk..",
        "..kRRRRRRRRRWk..",
        "..kDDDDDDDDDwk..",
        "...kkkkkkkkkk...",
        "................",
        "................",
    ]
    out["i_book"] = from_map(BOOK, {"k": K, "R": "#6b2a1a", "r": "#8a3a22", "Y": "#f2c230", "W": "#f0e6c8", "w": "#c8b48a", "D": "#3a1a10"})
    EYE = [
        "................",
        "................",
        ".....kkkkkk.....",
        "....kGGggggk....",
        "...kGgGggggCk...",
        "..kGgGggggggCk..",
        "..kGggkkkkggCk..",
        "..kggkNNNNkgCk..",
        "..kggkNNNNkgCk..",
        "..kGggkkkkggCk..",
        "..kGgggggggCCk..",
        "...kGgggggCCk...",
        "....kCCCCCCk....",
        ".....kkkkkk.....",
        "................",
        "................",
    ]
    out["i_eye"] = from_map(EYE, {"k": K, "G": "#8cfff0", "g": "#33d6c8", "C": "#127a78", "N": "#2a6a1a"})

    # ------------------------------------------------------------ food and drops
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
    out["it_apple"] = from_map(APPLE, {"k": K, "L": "#4aa23c", "Y": "#ff8a74", "y": "#d8231e", "O": "#8a1010"})
    out["it_golden_apple"] = from_map(APPLE, {"k": K, "L": "#4aa23c", "Y": "#fff3a0", "y": "#f2c230", "O": "#c88a14"})
    out["it_notch_apple"] = from_map(APPLE, {"k": K, "L": "#4aa23c", "Y": "#f0d0ff", "y": "#f2c230", "O": "#a24cf0"})
    POTION = [
        "................",
        "......kkkk......",
        "......kBbk......",
        "......kWWk......",
        "......kWWk......",
        ".....kWWWWk.....",
        "....kWppppWk....",
        "...kWpPpppppk...",
        "...kWpPpppppk...",
        "...kWpppppppk...",
        "...kWppppppdk...",
        "....kppppddk....",
        ".....kkkkkk.....",
        "................",
        "................",
        "................",
    ]
    out["it_potion"] = from_map(POTION, {"k": K, "B": "#4a3022", "b": "#8a5f3f", "W": "#d8e8f8", "p": "#e04a8a", "P": "#ffb0d0", "d": "#a0285a"})
    LEATHER = [
        "................",
        "................",
        "...kk......kk...",
        "..kLLkkkkkkLLk..",
        "..kLlllllllllk..",
        "...klllllllllk..",
        "...kLllllllllk..",
        "..kLllllllllk...",
        "..kLllllllllk...",
        "...kLllllllldk..",
        "...kLlllllldk...",
        "..kLlllllldddk..",
        "..kddkkkkkkddk..",
        "...kk......kk...",
        "................",
        "................",
    ]
    out["it_leather"] = from_map(LEATHER, {"k": K, "L": "#c8865a", "l": "#a0603a", "d": "#6a3a1a"})
    FISH = [
        "................",
        "................",
        "................",
        "................",
        ".......kkkkk....",
        ".kk..kkAAAAAkk..",
        ".kAkkAaaaaaaAAk.",
        ".kAAAaaaaaaaaWkk",
        ".kAAaaaaaaaaaaak",
        ".kAkkdaaaaaaaddk",
        ".kk..kkddddddkk.",
        ".......kkkkkk...",
        "................",
        "................",
        "................",
        "................",
    ]
    out["it_cod"] = from_map(FISH, {"k": K, "A": "#8a7450", "a": "#c8b48a", "d": "#a8946a", "W": "#2a2230"})
    out["it_salmon"] = from_map(FISH, {"k": K, "A": "#7a2a1a", "a": "#d8604e", "d": "#a83a2a", "W": "#2a2230"})
    out["it_tropical"] = from_map(FISH, {"k": K, "A": "#c8601a", "a": "#ff9a3a", "d": "#f2c230", "W": "#2a2230"})
    PUFFER = [
        "................",
        "................",
        "...k..k..k......",
        "....kkkkkk.k....",
        "..kkYYYYYYkk....",
        ".kYYyyyyyyYYk...",
        "kkYyyyyyyWyyYkk.",
        ".kYyyyyyyyyyYk..",
        "kkYyyyyyyyyyYkk.",
        ".kYyGyyyGyyyYk..",
        "..kYyyyyyyyOk...",
        "...kkkkkkkkk.k..",
        "...k..k..k......",
        "................",
        "................",
        "................",
    ]
    out["it_pufferfish"] = from_map(PUFFER, {"k": K, "Y": "#fff3a0", "y": "#f2c230", "O": "#a8761a", "G": "#c8a020", "W": "#2a2230"})

    # ------------------------------------------------------------ blocks drawn as faces
    def face(ramp, seed, speck=(0.18, 0.12)):
        s = Sprite(16, 16)
        s.rect(0, 0, 15, 15, ramp[2])
        s.noise(0, 0, 15, 15, ramp[1], density=speck[0], seed=seed)
        s.noise(0, 0, 15, 15, ramp[3], density=speck[1], seed=seed + 7)
        s.rect(0, 0, 15, 0, ramp[3]); s.rect(0, 0, 0, 15, ramp[3])
        s.rect(0, 15, 15, 15, ramp[0]); s.rect(15, 0, 15, 15, ramp[0])
        s.px(0, 0, ramp[4])
        return s

    wool = face(["#8a8a9a", "#b4b4c4", "#dcdce6", "#f4f4f8", "#f4f4f8"], 3)
    for y in range(2, 15, 4):  # soft woven rows
        for x in range(1 + (y // 4) % 2, 15, 3):
            wool.px(x, y, "#b4b4c4")
    out["it_wool"] = wool
    leaves = face(["#1f4a2a", "#2f7a35", "#4aa23c", "#78c84a", "#b6ee78"], 5, (0.28, 0.16))
    rng = random.Random(8)
    for _ in range(9):  # gaps you can see through
        x, y = rng.randint(1, 14), rng.randint(1, 14)
        leaves.px(x, y, "#14301c")
    out["it_leaves"] = leaves

    def lamp(on):
        r = ["#5a2a10", "#a8501a", "#ffb02a", "#ffe070", "#fff8d0"] if on else ["#1e120c", "#3a2416", "#5a3a22", "#7a5434", "#9a7048"]
        s = Sprite(16, 16)
        s.rect(0, 0, 15, 15, r[2])
        for i in (4, 11):  # the frame lines of a redstone lamp
            s.rect(i, 1, i, 14, r[1]); s.rect(1, i, 14, i, r[1])
        s.rect(5, 5, 10, 10, r[3] if on else r[2])
        if on:
            s.rect(6, 6, 9, 9, r[4])
        s.rect(0, 0, 15, 0, r[3]); s.rect(0, 0, 0, 15, r[3]); s.rect(0, 15, 15, 15, r[0]); s.rect(15, 0, 15, 15, r[0])
        s.px(0, 0, r[4])
        return s

    out["lamp_on"] = lamp(True)
    out["lamp_off"] = lamp(False)
    note = face(["#2e1f18", "#4a3022", "#6b4630", "#8a5f3f", "#a8794f"], 12)
    NOTE = [(9, 3), (10, 3), (11, 4), (9, 4), (9, 5), (9, 6), (9, 7), (9, 8), (9, 9), (8, 9), (7, 9), (6, 10), (7, 10), (8, 10), (9, 10), (6, 11), (7, 11), (8, 11), (12, 5)]
    note.rect(3, 2, 12, 12, "#2e1f18")
    for (x, y) in NOTE:
        note.px(x, y, "#f4f0ea")
    note.px(12, 5, "#2e1f18")
    out["i_note"] = note

    # ------------------------------------------------------------ brewing ingredients (one colour each, so they read at a glance)
    PILE = [
        "................",
        "................",
        "................",
        "................",
        "................",
        "......kkkk......",
        ".....kPPppk.....",
        "....kPpppppk....",
        "...kPpppPpppk...",
        "..kPpppppppppk..",
        "..kpppppppppdk..",
        "...kkkkkkkkkk...",
        "................",
        "................",
        "................",
        "................",
    ]
    for i, (hi, mid, lo) in enumerate([("#ffffff", "#e8e4dc", "#a8a49c"),   # sugar
                                       ("#fff3a0", "#f2c230", "#a8761a"),   # glowstone dust
                                       ("#ff8a74", "#d8231e", "#7a1010"),   # redstone
                                       ("#ffe070", "#ff8a1a", "#a84010"),   # blaze powder
                                       ("#e0b8ff", "#a24cf0", "#5a2a9a"),   # dragon's breath dust
                                       ("#b8ffd0", "#1fd25f", "#0a6a32")]):  # slime
        out["ing" + str(i)] = from_map(PILE, {"k": K, "P": hi, "p": mid, "d": lo})

    # ------------------------------------------------------------ landmarks
    lake = face(["#0a1f4a", "#16318a", "#2f57d6", "#5a8af0", "#9ab8ff"], 21, (0.10, 0.06))
    for (x0, y) in ((2, 4), (8, 8), (3, 12)):
        lake.rect(x0, y, x0 + 4, y, "#9ab8ff"); lake.px(x0 + 5, y + 1, "#9ab8ff")
    out["mk_lake"] = lake
    cage = Sprite(16, 16)
    cage.rect(0, 0, 15, 15, "#14121f")
    for i in range(0, 16, 3):
        cage.rect(i, 0, i, 15, "#4a4e5e"); cage.rect(0, i, 15, i, "#4a4e5e")
    cage.rect(0, 0, 15, 0, "#8d93a6"); cage.rect(0, 0, 0, 15, "#8d93a6")
    cage.rect(7, 7, 8, 9, "#ffb02a"); cage.px(7, 6, "#fff0a0"); cage.px(8, 10, "#e86a1a")
    out["mk_dungeon"] = cage
    temple = face(["#2b2d3a", "#4a4e5e", "#6b7083", "#8d93a6", "#b4bacb"], 31)
    temple.rect(4, 4, 11, 11, "#4a4e5e"); temple.rect(5, 5, 10, 10, "#6b7083"); temple.rect(6, 6, 9, 9, "#2b2d3a")
    for (x, y) in ((1, 13), (2, 13), (2, 14), (1, 12), (13, 2), (14, 2), (14, 3), (12, 14), (13, 14), (13, 13)):
        temple.px(x, y, "#4aa23c")
    out["mk_temple"] = temple
    CAULDRON = [
        "................",
        "................",
        "................",
        "..kk.......kk...",
        "..kDkkkkkkkHk...",
        "..kDWWWWWWWHk...",
        "..kDwWwWWwWHk...",
        "..kDDDDDDDDHk...",
        "..kDHHHHHHHHk...",
        "..kDHHHHHHHNk...",
        "..kDHHHHHHHNk...",
        "...kDHHHHHNk....",
        "...kDk...kNk....",
        "...kkk...kkk....",
        "................",
        "................",
    ]
    out["mk_hut"] = from_map(CAULDRON, {"k": K, "D": "#6b7083", "H": "#4a4e5e", "N": "#2b2d3a", "W": "#5a8af0", "w": "#9ab8ff"})
    GEODE = [
        "................",
        "................",
        "......k.........",
        ".....kPk....k...",
        ".....kPpk..kPk..",
        "..k..kPpk..kPpk.",
        ".kPk.kPpk.kPppk.",
        ".kPpkkPppkkPpdk.",
        ".kPpdkPppdkPpdk.",
        "..kPpkPppdkPdk..",
        "..kPpdPppdPpdk..",
        "...kkPPppdpdk...",
        "...kGGGGGGGGk...",
        "...kggggggggk...",
        "....kkkkkkkk....",
        "................",
    ]
    out["mk_geode"] = from_map(GEODE, {"k": K, "P": "#e0b8ff", "p": "#a24cf0", "d": "#5a2a9a", "G": "#6b7083", "g": "#4a4e5e"})
    sculk = face(["#05090c", "#0b1c24", "#173440", "#26505e", "#36707d"], 41, (0.25, 0.10))
    rng = random.Random(4)
    for _ in range(7):
        x, y = rng.randint(2, 13), rng.randint(2, 13)
        sculk.px(x, y, "#2fd6c8")
    sculk.rect(6, 6, 9, 9, "#0f6f78"); sculk.rect(7, 7, 8, 8, "#8cfff0")
    out["mk_city"] = sculk
    FRAME = [
        "................",
        "................",
        "..kkkkkkkkkkkk..",
        ".kEEEEEEEEEEEek.",
        ".kEeGGGGGGGGeek.",
        ".kEGgkkkkkkgGek.",
        ".kEGkCCCCCCkGek.",
        ".kEGkCNNNNCkGek.",
        ".kEGkCNNNNCkGek.",
        ".kEGkCCCCCCkGek.",
        ".kEGgkkkkkkgGek.",
        ".kEeGGGGGGGGeek.",
        ".kFFFFFFFFFFFFk.",
        ".kffffffffffffk.",
        "..kkkkkkkkkkkk..",
        "................",
    ]
    out["mk_hold"] = from_map(FRAME, {"k": K, "E": "#efe6bf", "e": "#b8ab7e", "G": "#3f6a4a", "g": "#6a9a6a", "C": "#33d6c8", "N": "#2a6a1a", "F": "#8a7f5e", "f": "#5a5240"})
    # the realm landmarks: a ruined portal, a fortress bridge, an End ship, a sculk shrieker
    RUIN = [
        "................",
        "....kkkkkk......",
        "...kOOOPOOk.....",
        "...kO....Ok.....",
        "...kP....Ok.....",
        "...kO.....k.....",
        "...kO...........",
        "...kP....kk.....",
        "...kO...kOk.....",
        "...kO...kPk.....",
        "...kOOOPOOk.kkk.",
        "..kSSSSSSSSkCGCk",
        "..kssssssssskcck",
        "...kkkkkkkkk.kk.",
        "................",
        "................",
    ]
    out["mk_ruin"] = from_map(RUIN, {"k": K, "O": "#2a1a3e", "P": "#8a3ad8", "S": "#8d93a6", "s": "#6b7083", "C": "#8a5f3f", "c": "#6b4630", "G": "#f2c230"})
    FORT = [
        "................",
        "..kk..kk..kk....",
        "..kBkkBBkkBk....",
        "..kBBBBBBBBk....",
        "..kBbBBbBBbk....",
        "..kBBBBBBBBk....",
        "kkkBBBBBBBBkkkkk",
        "kBBBBBBBBBBBBBBk",
        "kbbbbbbbbbbbbbbk",
        "kkkBk....kBkkkkk",
        "..kBk....kBk....",
        "..kBk....kBk....",
        "LLLLLLLLLLLLLLLL",
        "lLLlLLLlLLLlLLLl",
        "LLlLLLLLLlLLLLLL",
        "LLLLLlLLLLLLlLLL",
    ]
    out["mk_fortress"] = from_map(FORT, {"k": K, "B": "#4a1e22", "b": "#2e1014", "L": "#ff7a1a", "l": "#ffd24a"})
    SHIP = [
        ".......k........",
        "......kWk.......",
        "......kWWk......",
        "......kWWWk.....",
        "......kWWWWk....",
        "......kkkkkkk...",
        ".......kP.......",
        "..kkkkkkPkkkkkk.",
        "..kEEEEEEEEEEEk.",
        "...kEESSEESSEk..",
        "...kEESSEESSEk..",
        "....kEEEEEEEk...",
        ".....kkkkkkk....",
        "................",
        "................",
        "................",
    ]
    out["mk_endship"] = from_map(SHIP, {"k": K, "W": "#e8d8ff", "P": "#5a3a78", "E": "#b48ad8", "S": "#7a4aa8"})
    SHRIEK = [
        "................",
        "...k........k...",
        "..kWk..kk..kWk..",
        "..kWk.kWWk.kWk..",
        "..kWWkkWWkkWWk..",
        "...kWWWWWWWWk...",
        "....kWWWWWWk....",
        "...kTTTTTTTTk...",
        "..kTtCCCCCCtTk..",
        "..kTCCcccCCCTk..",
        "..kTCcCCCcCCTk..",
        "..kTCCCcccCCTk..",
        "..kTtCCCCCCtTk..",
        "..kTTTTTTTTTTk..",
        "..kkkkkkkkkkkk..",
        "................",
    ]
    out["mk_shrieker"] = from_map(SHRIEK, {"k": K, "W": "#e8e0c8", "T": "#0b2a32", "t": "#173440", "C": "#0f6f78", "c": "#6ff6e6"})

    # ------------------------------------------------------------ village life: cat, chicken, bat, campfire, silverfish
    CAT = [
        "................",
        "................",
        "................",
        "................",
        "................",
        "................",
        "..k.k...........",
        ".kOkOk..........",
        ".kOOOk......k...",
        ".kgOgkkkkkkkOk..",
        ".kOpOOOOOOOOOk..",
        "..kOOOWOOOOOk...",
        "...kWWWOOOOOk...",
        "...kOk.kOk.kOk..",
        "...kk..kk...kk..",
        "................",
    ]
    out["cat"] = from_map(CAT, {"k": K, "O": "#e08a3a", "W": "#f6e6cc", "g": "#7ad04a", "p": "#ff9ab0"})
    CHICK = [
        "................",
        "................",
        "................",
        "................",
        "......kkk.......",
        ".....kWWWk......",
        ".....kWkWk......",
        "....kYYWWk......",
        ".....kRWWkkkk...",
        "......kWWWWWWk..",
        "......kWWWWWWk..",
        "......kWWWWWk...",
        ".......kkkkk....",
        "........kY.kY...",
        "........kY.kY...",
        "................",
    ]
    out["chicken"] = from_map(CHICK, {"k": K, "W": "#f4f4f4", "Y": "#f2b030", "R": "#d82a2a"})
    BAT0 = [
        "................",
        "................",
        "................",
        "................",
        "kk...........kk.",
        "kBk...k.k...kBk.",
        ".kBk..kkk..kBk..",
        ".kBBkkBBBkkBBk..",
        "..kBBBBrBrBBk...",
        "...kkkBBBBkk....",
        "......kBk.......",
        ".......k........",
        "................",
        "................",
        "................",
        "................",
    ]
    out["bat0"] = from_map(BAT0, {"k": K, "B": "#4a3a2a", "r": "#ff4040"})
    BAT1 = [
        "................",
        "................",
        "................",
        "................",
        "................",
        "......k.k.......",
        "......kkk.......",
        "....kkBBBkk.....",
        "..kkBBBrBrBkk...",
        ".kBBkkBBBBkBBk..",
        ".kBk..kBk..kBk..",
        ".kk....k....kk..",
        "................",
        "................",
        "................",
        "................",
    ]
    out["bat1"] = from_map(BAT1, {"k": K, "B": "#4a3a2a", "r": "#ff4040"})
    FIRE0 = [
        "................",
        "................",
        "................",
        "................",
        "................",
        ".......Y........",
        "......YOY.......",
        ".....YOROY..Y...",
        "....YORRROY.....",
        "....OORRROO.....",
        ".....ORRRO......",
        "..LLLLOROLLLL...",
        "..lLLLLLLLLLl...",
        "...kLLkkkLLk....",
        "..LLLLLLLLLLL...",
        "..lllllllllll...",
    ]
    FIRE1 = [
        "................",
        "................",
        "................",
        "................",
        "......Y.........",
        "......OY........",
        ".....YROY.......",
        "..Y..ORRO.......",
        "....YORRROY.....",
        "....ORRRRRO.....",
        ".....ORRRO......",
        "..LLLLOROLLLL...",
        "..lLLLLLLLLLl...",
        "...kLLkkkLLk....",
        "..LLLLLLLLLLL...",
        "..lllllllllll...",
    ]
    fc = {"k": K, "Y": "#ffe060", "O": "#ff9a2a", "R": "#ff4a1a", "L": "#7a5030", "l": "#4a3020"}
    out["fire0"] = from_map(FIRE0, fc)
    out["fire1"] = from_map(FIRE1, fc)
    SILVER = [
        "................",
        "................",
        "................",
        "................",
        "................",
        "....kkkkkk......",
        "..kkSsSsSskk....",
        ".kSsSsSsSsSskk..",
        "kESsSsSsSsSsSsk.",
        "kSSsSsSsSsSsSk..",
        ".kkSsSsSsSskk...",
        "...kkkkkkkk.....",
        "..k..k..k..k....",
        "................",
        "................",
        "................",
    ]
    out["silverfish"] = from_map(SILVER, {"k": K, "S": "#b8bcc8", "s": "#8a8e9a", "E": "#202020"})

    # ------------------------------------------------------------ small bits for the scene and games
    RTORCH = [
        "................",
        "................",
        "......kkkk......",
        "......krRk......",
        ".....krRRrk.....",
        "......kDDk......",
        "......kkkk......",
        "......kbBk......",
        "......kbBk......",
        "......kbBk......",
        "......kbBk......",
        "......kbBk......",
        "......kbBk......",
        "......kkkk......",
        "................",
        "................",
    ]
    out["it_rtorch"] = from_map(RTORCH, {"k": K, "r": "#ff8a74", "R": "#ff2a1a", "D": "#7a1010", "b": "#6b4630", "B": "#a8794f"})
    BOBBER = [
        "................",
        "................",
        "................",
        "................",
        ".......kk.......",
        "......kRRk......",
        ".....kRrRRk.....",
        ".....kRRRRk.....",
        ".....kWWWWk.....",
        ".....kWWWwk.....",
        "......kWwk......",
        ".......kk.......",
        "................",
        "................",
        "................",
        "................",
    ]
    out["bobber"] = from_map(BOBBER, {"k": K, "R": "#d8231e", "r": "#ff8a74", "W": "#f4f0ea", "w": "#b4b4c4"})
    return out


def frames(K):
    """Advancement frames, 24x24: task (square), goal (rounded), challenge (spiked); each earned (gold) or not (grey)."""
    import math
    out = {}
    pals = {"on": ("#fff3a0", "#f2c230", "#a8761a", "#c89a2a"), "off": ("#f0f2f8", "#c6c8d2", "#6b7083", "#9a9eae")}

    def mask(kind):
        m = set()
        for y in range(24):
            for x in range(24):
                if kind == "task":
                    ok = 1 <= x <= 22 and 1 <= y <= 22
                elif kind == "goal":
                    ok = 1 <= x <= 22 and 1 <= y <= 22
                    for cx, cy in ((6, 6), (17, 6), (6, 17), (17, 17)):
                        if (x < 6 if cx == 6 else x > 17) and (y < 6 if cy == 6 else y > 17):
                            ok = ok and math.hypot(x - cx, y - cy) <= 5.4
                else:  # challenge: a body with four points on the corners and a notch on each side
                    ok = 3 <= x <= 20 and 3 <= y <= 20
                    for cx, cy in ((0, 0), (23, 0), (0, 23), (23, 23)):
                        dx, dy = abs(x - cx), abs(y - cy)
                        if dx <= 5 and dy <= 5 and abs(dx - dy) <= 1:
                            ok = True
                    if (10 <= x <= 13 and y in (2, 21)) or (10 <= y <= 13 and x in (2, 21)):
                        ok = True
                if ok:
                    m.add((x, y))
        return m

    for kind in ("task", "goal", "challenge"):
        m = mask(kind)
        edge = {(x, y) for (x, y) in m if any((x + dx, y + dy) not in m for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
        inside = m - edge
        rim = {(x, y) for (x, y) in inside if any((x + dx, y + dy) in edge for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)))}
        for state, (light, mid, dark, inner) in pals.items():
            s = Sprite(24, 24)
            for (x, y) in edge:
                s.px(x, y, K)
            for (x, y) in inside:
                lit = (x, y - 1) in edge or (x - 1, y) in edge
                shade = (x, y + 1) in edge or (x + 1, y) in edge
                if (x, y) in rim:
                    s.px(x, y, light if lit and not shade else dark if shade and not lit else mid)
                else:
                    s.px(x, y, inner if 5 <= x <= 18 and 5 <= y <= 18 else mid)
            out["fr_" + kind + "_" + state] = s
    return out
