/* mw-classes.js: static Mega Walls data (prestige rules, tag colours, class kit info, API field map).
   Edit freely. Anything left '' shows as "Not added yet" in the UI. */

/* Prestige costs: `coins` is the price of that prestige, `cp` the class points you need to reach it. */
const MW_PRESTIGE = [null,
  { coins: 250000,  cp: 250,  perk: '+2 Hearts Permanently.' },
  { coins: 500000,  cp: 500,  perk: 'Skill Aura (pick a particle effect) and 4x coins from Warcries.' },
  { coins: 500000,  cp: 1000, perk: 'Prestige 3 skin for the class and the Class Points Showcase setting.' },
  { coins: 750000,  cp: 2000, perk: '+1 base coin from all sources. Class Tag colours unlocked with class points.' },
  { coins: 1000000, cp: 5000, perk: '+2 base coins from all sources, +1 Ender Chest row and the Master Skin.' }
];

/* Class tag colours (Prestige IV+). [name, class points, swatch hex, Minecraft colour name]. The API stores the pick as
   classes.<class>.prestige_tag.type (e.g. "GOLD"); an empty prestige_tag means the best colour the class points unlock
   (the Mega Walls Enhancements mod reads it the same way). The Chroma and Custom type names are a guess. */
const MW_TAGS = [
  ['Default', 0, '#aaaaaa', 'GRAY'], ['Dark Gray', 2000, '#555555', 'DARK_GRAY'], ['White', 2000, '#ffffff', 'WHITE'], ['Gold', 2000, '#ffaa00', 'GOLD'],
  ['Green', 4000, '#55ff55', 'GREEN'], ['Aqua', 6000, '#55ffff', 'AQUA'], ['Light Purple', 8000, '#ff55ff', 'LIGHT_PURPLE'], ['Red', 10000, '#ff5555', 'RED'],
  ['Blue', 12000, '#5555ff', 'BLUE'], ['Yellow', 14000, '#ffff55', 'YELLOW'], ['Dark Green', 16000, '#00aa00', 'DARK_GREEN'], ['Dark Aqua', 18000, '#00aaaa', 'DARK_AQUA'],
  ['Dark Blue', 20000, '#0000aa', 'DARK_BLUE'], ['Dark Purple', 25000, '#aa00aa', 'DARK_PURPLE'], ['Dark Red', 30000, '#aa0000', 'DARK_RED'], ['Black', 40000, '#000000', 'BLACK'],
  ['Chroma', 50000, 'chroma', 'CHROMA'], ['Custom', 100000, 'custom', 'CUSTOM']
];
/* The tag text the game shows for each class, e.g. [PHX]. */
const MW_TAG_ABBR = {
  Angel: 'ANG', Arcanist: 'ARC', Assassin: 'ASN', Automaton: 'ATN', Blaze: 'BLA', Cow: 'COW', Creeper: 'CRE', Dragon: 'DRG',
  Dreadlord: 'DRE', Enderman: 'END', Golem: 'GOL', Herobrine: 'HBR', Hunter: 'HUN', Moleman: 'MOL', Phoenix: 'PHX', Pigman: 'PIG',
  Pirate: 'PIR', Renegade: 'REN', Shaman: 'SHA', Shark: 'SRK', Sheep: 'SHP', Skeleton: 'SKE', Snowman: 'SNO', Spider: 'SPI',
  Squid: 'SQU', Werewolf: 'WER', Zombie: 'ZOM'
};

/* Where the upgrade levels / prestige / class points live in the Walls3 API object.
   The loader tries each key on classes.<class> and also as <class>_<key> / <key>_<class> on the flat object.
   Open the page with ?debug to see the real keys and adjust these lists. */
const MW_FIELDS = {
  prestige: ['prestige', 'prestige_level'],
  classPoints: ['class_points'],
  enderchest: ['enderchest_rows'],
  /* Upgrade levels are classes.<class>.skill_level_<letter> (d = Kit, a = Ability, b = Passive 1, c = Passive 2,
     g = Gathering). Kit and Ability go to V (5), the rest to III (3): a fully upgraded class is exactly 5/5/3/3/3.
     A missing key on a class that has others means the base level (I). Angel and Dragon have no classes.* entry at
     all; any class at Prestige I+ has max upgrades (prestiging requires them), so megawalls.js fills those in.
     (The flat <class>_<letter>_infused keys are something else and are not upgrade levels.) */
  slots: {
    kit:     { label: 'Kit',       max: 5, keys: ['skill_level_d'] },
    ability: { label: 'Ability',   max: 5, keys: ['skill_level_a'] },
    p1:      { label: 'Passive 1', max: 3, keys: ['skill_level_b'] },
    p2:      { label: 'Passive 2', max: 3, keys: ['skill_level_c'] },
    gt:      { label: 'Gathering', max: 3, keys: ['skill_level_g'] }
  }
};

/* Upgrade prices, for tiers II up to the max (Kit and Ability go to V, the passives and Gathering to III).
   coins[i] = price of tier i + 2. need[i] = [Finals/Final assists, wins] on that class (mythic only).
   Mythic max tiers can be bought with Mythic Favor instead of coins and stats: one favor per upgrade still to buy
   (mf = the full count, from tier I). Default classes (Cow, Hunter, Shark; free to play) are cheaper.
   Source: "The Complete Mega Walls Guide" on hypixel.net. Edit here if Hypixel changes them. */
const MW_UPGRADES = {
  default: { kit: { coins: [200, 600, 2000, 5000] }, ability: { coins: [500, 1000, 2000, 3000] }, passive: { coins: [1000, 3500] } },
  regular: { kit: { coins: [500, 2000, 7000, 15000] }, ability: { coins: [1000, 2000, 4000, 7500] }, passive: { coins: [2000, 5000] } },
  mythic: {
    kit:     { coins: [200, 600, 2000, 5000], need: [[10, 1], [25, 5], [75, 10], [250, 25]], mf: 4 },
    ability: { coins: [500, 1000, 2000, 3000], need: [[10, 1], [40, 10], [100, 20], [175, 40]], mf: 4 },
    passive: { coins: [1000, 3500], need: [[50, 7], [200, 30]], mf: 2 }
  }
};

/* Class kit info.
   type: Default (free starter classes) | Regular | Mythic.
   ability / p1 / p2 / gt: Skill, Passive I, Passive II and Gathering names ('' shows "Not added yet").
   energy: [per melee hit, per bow shot].
   kit: the Kit V items in hotbar order, each [item, name, count, enchantments]. item is a texture id (megawalls.js
   KIT_ART maps the potions and salmon; anything else is img/blitz/items/<item>.png).
   Sources: "The Complete Mega Walls Guide" (hypixel.net), and the June 2024 Mega Walls patch for Dragon and Sheep
   energy, the Shark helmet and Skeleton's Power III bow. Angel, Dragon and Sheep kits aren't covered there yet. */
const UX = 'Unbreaking X';
const MW_KIT = {
  Angel:     { type: 'Mythic',  ability: 'Divine Intervention', p1: 'Halo', p2: 'Retribution', gt: 'Leniency', energy: [12, 12], kit: [] },
  Arcanist:  { type: 'Regular', ability: 'Arcane Beam', p1: 'Tempest', p2: 'Arcane Explosion', gt: 'Arcane Mining', energy: [34, 34],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Blast Protection II, Protection II`]] },
  Assassin:  { type: 'Mythic',  ability: 'Shadow Cloak', p1: 'Shadow Step', p2: 'Master Alchemist', gt: 'Arrow Catch', energy: [10, 10],
    kit: [['diamond_sword', 'Diamond Sword', 1, `${UX}, Sharpness I`], ['bow', 'Bow'], ['potion_regen', 'Potion of Regen III & Speed II (0:06)', 5], ['cooked_beef', 'Steak', 3], ['iron_boots', 'Iron Boots', 1, `${UX}, Projectile Protection II, Feather Falling II`]] },
  Automaton: { type: 'Mythic',  ability: 'EMP', p1: 'Power Storage', p2: 'Calculus', gt: 'Consumption', energy: [4, 4],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 6.5❤', 3], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Protection II`], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection II`]] },
  Blaze:     { type: 'Regular', ability: 'Immolating Burst', p1: 'Call of the Blazes', p2: 'Melting Core', gt: 'Fossil Fuels', energy: [8, 4],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow', 1, 'Power II'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['arrow', 'Arrow', 64], ['arrow', 'Arrow', 64], ['cooked_beef', 'Steak', 3], ['iron_leggings', 'Iron Leggings', 1, `${UX}, Protection III, Fire Protection II, Projectile Protection II`]] },
  Cow:       { type: 'Default', ability: 'Soothing Moo', p1: 'Bucket Barrier', p2: 'Refreshing Sip', gt: 'Ultra Pasteurized', energy: [20, 20],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 10❤', 1], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['milk_bucket', 'Milk Bucket', 3], ['bread', 'Bread', 6], ['diamond_chestplate', 'Diamond Chestplate', 1, `${UX}, Protection I`]] },
  Creeper:   { type: 'Regular', ability: 'Detonate', p1: 'Fission Heart', p2: 'Willpower', gt: 'TNT Mining', energy: [30, 20],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['tnt', 'TNT', 5], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Blast Protection V, Protection II`]] },
  Dragon:    { type: 'Mythic',  ability: 'Scorching Breath', p1: 'Hellfire', p2: 'Frenzied Flames', gt: 'Dwarven Gold', energy: [12, 8], kit: [] },
  Dreadlord: { type: 'Regular', ability: 'Shadow Burst', p1: 'Soul Eater', p2: 'Soul Siphon', gt: 'Dark Matter', energy: [10, 10],
    kit: [['diamond_sword', 'Diamond Sword', 1, `${UX}, Smite I`], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_helmet', 'Diamond Helmet', 1, `${UX}, Fire Protection I, Blast Protection II`]] },
  Enderman:  { type: 'Regular', ability: 'Teleport', p1: 'Ender Heart', p2: 'Soul Charge', gt: 'Enderblocks', energy: [20, 20],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection I`]] },
  Golem:     { type: 'Regular', ability: 'Iron Punch', p1: 'Iron Heart', p2: 'Iron Constitution', gt: 'Momentum', energy: [10, 10],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_regen', 'Potion of Regen III (0:12)', 2], ['splash_slow', 'Splash Potion of Slowness I & Weakness IV', 2], ['iron_axe', 'Iron Axe'], ['cooked_beef', 'Steak', 3], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection I`], ['diamond_chestplate', 'Diamond Chestplate', 1, `${UX}, Protection I`]] },
  Herobrine: { type: 'Regular', ability: 'Wrath', p1: 'Power', p2: 'Flurry', gt: 'Treasure Hunter', energy: [25, 25],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 7❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['iron_helmet', 'Iron Helmet', 1, `${UX}, Protection II, Aqua Affinity I`]] },
  Hunter:    { type: 'Default', ability: "Eagle's Eye", p1: 'Animal Companion', p2: 'Force of Nature', gt: 'Golden Glasses', energy: [4, 8],
    kit: [['iron_sword', 'Iron Sword', 1, `${UX}, Sharpness I`], ['bow', 'Bow', 1, 'Infinity I, Power I'], ['golden_apple', 'Golden Apple', 5], ['arrow', 'Arrow', 1], ['cooked_beef', 'Steak', 1], ['carrot_on_a_stick', 'Carrot on a Stick'], ['diamond_helmet', 'Diamond Helmet', 1, `${UX}, Projectile Protection II, Protection II`], ['iron_boots', 'Iron Boots', 1, `${UX}, Protection II`]] },
  Moleman:   { type: 'Mythic',  ability: 'Dig', p1: 'Shortcut', p2: 'Junk Food', gt: 'Stockpile', energy: [10, 10],
    kit: [['diamond_shovel', 'Diamond Shovel', 1, `${UX}, Efficiency II, Sharpness III`], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 9❤', 2], ['cooked_beef', 'Steak', 3], ['golden_helmet', 'Golden Helmet', 1, `${UX}, Protection I`], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Protection III`]] },
  Phoenix:   { type: 'Mythic',  ability: 'Spirit Bond', p1: 'Sun Ray', p2: 'Resurrection', gt: 'Phoenix Tear', energy: [8, 16],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow', 1, 'Infinity I, Power II'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_salmon', 'Cooked Salmon', 6], ['iron_chestplate', 'Iron Chestplate', 1, `${UX}, Protection II, Projectile Protection I`], ['iron_leggings', 'Iron Leggings', 1, `${UX}, Protection II, Projectile Protection I`]] },
  Pigman:    { type: 'Regular', ability: 'Burning Soul', p1: 'Valor', p2: 'Endurance', gt: 'Resourcefulness', energy: [10, 10],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 10❤', 1], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_chestplate', 'Diamond Chestplate', 1, `${UX}, Protection II`]] },
  Pirate:    { type: 'Regular', ability: 'Cannon Fire', p1: 'Angry Birds', p2: 'Sea Legs', gt: 'Treasure Looter', energy: [12, 12],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_regen', 'Potion of Regen III & Absorption I (0:09)', 2], ['cooked_beef', 'Steak', 3], ['diamond_helmet', 'Diamond Helmet', 1, `${UX}, Protection I`], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection I`]] },
  Renegade:  { type: 'Mythic',  ability: 'Rend', p1: 'Grappling Hook', p2: 'Looting', gt: 'Ammo Bin', energy: [13, 17],
    kit: [['iron_sword', 'Iron Sword', 1, `${UX}, Sharpness I`], ['bow', 'Bow', 1, 'Power I'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['arrow', 'Arrow', 48], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Feather Falling II, Protection II`]] },
  Shaman:    { type: 'Regular', ability: 'Tornado', p1: 'Heroism', p2: 'Wolf Pack', gt: 'Spirit Gathering', energy: [10, 10],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection II, Feather Falling II`]] },
  Shark:     { type: 'Default', ability: 'From the Depths', p1: 'Blood Rage', p2: 'Food Hunt', gt: 'Sea Treasure', energy: [18, 18],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed (0:15)', 2], ['cooked_cod', 'Cooked Fish', 6], ['iron_helmet', 'Iron Helmet', 1, 'Aqua Affinity I, Respiration II, Protection I'], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Depth Strider III, Protection II`]] },
  Sheep:     { type: 'Regular', ability: '', p1: 'Dyed Disguise', p2: 'Thick Coat', gt: 'Magical Wool', energy: [10, 5], kit: [] },
  Skeleton:  { type: 'Regular', ability: 'Explosive Arrow', p1: 'Salvaging', p2: 'Agile', gt: 'Efficiency', energy: [0, 25],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow', 1, 'Power III'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['arrow', 'Arrow', 64], ['cooked_beef', 'Steak', 3], ['iron_axe', 'Iron Axe', 1, `${UX}, Efficiency I`], ['diamond_helmet', 'Diamond Helmet', 1, `${UX}, Projectile Protection III`]] },
  Snowman:   { type: 'Mythic',  ability: 'Ice Bolts', p1: 'Blizzard', p2: 'Snowman Companion', gt: 'Winter Treasure', energy: [8, 8],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II & Absorption II (0:15)', 2], ['diamond_shovel', 'Diamond Shovel', 1, UX], ['cooked_beef', 'Steak', 3], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Protection III`]] },
  Spider:    { type: 'Regular', ability: 'Leap', p1: 'Venom Strike', p2: 'Skitter', gt: 'Iron Rush', energy: [8, 8],
    kit: [['diamond_sword', 'Diamond Sword', 1, `${UX}, Bane of Arthropods IV`], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['iron_shovel', 'Iron Shovel', 1, `${UX}, Efficiency I`], ['cooked_beef', 'Steak', 3], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Feather Falling I, Protection I`]] },
  Squid:     { type: 'Regular', ability: 'Squid Splash', p1: 'Inner Ink', p2: 'Rejuvenate', gt: 'Luck of the Sea', energy: [10, 10],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 6❤', 3], ['potion_speed', 'Potion of Speed II (0:15)', 1], ['cooked_salmon', 'Cooked Salmon', 6], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection III, Depth Strider II`]] },
  Werewolf:  { type: 'Mythic',  ability: 'Lycanthropy', p1: 'Blood Lust', p2: 'Devour', gt: 'Carnivore', energy: [8, 8],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 1], ['potion_speed', 'Potion of Speed II & Jump V (0:15)', 3], ['cooked_beef', 'Steak', 5], ['diamond_chestplate', 'Diamond Chestplate', 1, UX]] },
  Zombie:    { type: 'Regular', ability: 'Circle of Healing', p1: 'Toughness', p2: 'Berserk', gt: 'Well Trained', energy: [12, 12],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 10❤', 1], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_chestplate', 'Diamond Chestplate', 1, `${UX}, Protection III`]] }
};

/* ---------- Skin metadata for the Skins tab ----------
   Achievement skins and Legendary skins are detected automatically from mw-data.js.
   This table covers the skins that are NOT achievements. Key = "Class/Skin name".
     type: 'p3' (Prestige III skin) | 'p5' (Master skin, Prestige V) | 'comp' (Completionist) | 'buy' (shop)
     price: coins for 'buy' skins (optional)
   Confirmed from the Hypixel API: Dark Herobrine, Baby Chick and Ender Dragon are shop purchases.
   Skins left unlisted show as "Special skin" until you add them here. */
const MW_SKIN_META = {
  'Herobrine/Dark Herobrine': { type: 'buy' },
  'Phoenix/Baby Chick':       { type: 'buy' },
  'Dragon/Ender Dragon':      { type: 'buy' },
  'Enderman/Baron':      { type: 'p3' },
  'Enderman/Follower':      { type: 'p5' },
  'Enderman/Jumper':      { type: 'buy' },
  'Enderman/Entity_303':      { type: 'buy' },
  'Enderman/Warden':      { type: 'comp' },
};

/* Display names whose manifest spelling lost a space. Key = normalised name. */
const MW_SKIN_RENAME = { sheepinwolfsclothing: "Sheep in Wolf's Clothing", wolfinsheepsclothing: "Wolf in Sheep's Clothing" };

/* Textures that can't be found by name (backtick / accent in the file name). Files live in img/megawalls/skins/. */
const MW_TEX_OVERRIDE = {
  sheepinwolfsclothing: 'Sheep in Wolf`s Clothing.png',
  wolfinsheepsclothing: 'Wolf in Sheep`s Clothing.png',
  ktulu: 'K`Tulu.png',
  kingdainn: 'King Dáinn.png'
};
/* Ender Chest rows per class: 3 by default, 4 and 5 bought with coins.
   null = price not added yet (shows "Cost: not added yet"). Fill these in from the Mega Walls shop. */
const MW_ENDERCHEST = { rows: [3, 4, 5], coins: [10000, 25000] };   // 3 rows is the default; coins = [price of 4 rows, price of 5 rows]
