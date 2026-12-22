/* Lit Mines: content tables. Pure data, shared by the page and the server checks.
   Rules for editing (so saves keep working after an update):
   - ORES, GENS and FORGE only ever get new rows at the END. Never reorder or delete a row.
   - Every other id (achievements, items, recipes, quests...) is permanent. To rename one, add the old id to ALIAS.
   - To remove an achievement, move it to RETIRED so players who earned it keep its AP. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IdleData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Ores. v = value multiplier on a break, w = drop weight, tier: 0 overworld, 1 nether, 2 end, 3 deep dark.
     hard = hits it takes with a breaking power of 1 (a better pickaxe divides it).
     Bedrock is special: it only shows up from Prestige 1 (minPres), needs a breaking power of minBp,
     pays out like nothing else and sinks back into the void after `timed` seconds. */
  const ORES = [
    { id: 'stone',    name: 'Stone',          v: 1,       w: 600,  tier: 0, hard: 3,  c: ['#8b8b8b', '#6d6d6d', '#a4a4a4'] },
    { id: 'coal',     name: 'Coal',           v: 2,       w: 200,  tier: 0, hard: 3,  c: ['#8b8b8b', '#2a2a2a', '#444'] },
    { id: 'iron',     name: 'Iron Ore',       v: 5,       w: 100,  tier: 0, hard: 4,  c: ['#8b8b8b', '#d8af93', '#b98a6a'] },
    { id: 'gold',     name: 'Gold Ore',       v: 12,      w: 50,   tier: 0, hard: 4,  c: ['#8b8b8b', '#fcee4b', '#d4a017'] },
    { id: 'redstone', name: 'Redstone',       v: 25,      w: 25,   tier: 0, hard: 4,  c: ['#8b8b8b', '#e0211c', '#8a0f0c'] },
    { id: 'lapis',    name: 'Lapis Lazuli',   v: 40,      w: 15,   tier: 0, hard: 4,  c: ['#8b8b8b', '#2f54c4', '#1a2f80'] },
    { id: 'diamond',  name: 'Diamond',        v: 120,     w: 8,    tier: 0, hard: 6,  c: ['#8b8b8b', '#4aedd9', '#1fa898'] },
    { id: 'emerald',  name: 'Emerald',        v: 400,     w: 2,    tier: 0, hard: 6,  c: ['#8b8b8b', '#17dd62', '#0b8a3a'] },
    { id: 'quartz',   name: 'Nether Quartz',  v: 1200,    w: 3,    tier: 1, hard: 5,  c: ['#6b2a2a', '#ece6e0', '#c9bfb4'] },
    { id: 'debris',   name: 'Ancient Debris', v: 6000,    w: 0.5,  tier: 1, hard: 14, c: ['#5a3a30', '#8c5a48', '#3b2620'] },
    { id: 'chorus',   name: 'Chorus Fruit',   v: 25000,   w: 0.2,  tier: 2, hard: 8,  c: ['#d9d9a8', '#8a5fa8', '#5a3a78'] },
    { id: 'dragon',   name: 'Dragon Scale',   v: 150000,  w: 0.03, tier: 2, hard: 12, c: ['#1a1226', '#c85cff', '#7a1fb0'] },
    { id: 'sculk',    name: 'Sculk Catalyst', v: 900000,  w: 0.3,  tier: 3, hard: 9,  c: ['#0b1c24', '#2fd6c8', '#0f6f78'] },
    { id: 'echo',     name: 'Echo Shard',     v: 5e6,     w: 0.06, tier: 3, hard: 12, c: ['#0b1c24', '#6fb7ff', '#2f6fbf'] },
    { id: 'star',     name: 'Nether Star',    v: 4e7,     w: 0.008, tier: 3, hard: 16, c: ['#0b1c24', '#fff7b0', '#e8c840'] },
    { id: 'bedrock',  name: 'Bedrock',        v: 0,       w: 0.4,  tier: 0, hard: 700, timed: 10, minBp: 7, minPres: 1, c: ['#2a2a2a', '#5a5a5a', '#0e0e0e'] },
  ];
  /* Bedrock pays this many times the best ore you can currently find. */
  const BEDROCK_MUL = 50;
  /* A click also pays a share of your generators' income (the golden picks and drills). That share follows how rare
     the ore is for its realm: an average block pays the share once, a rare one many times. Bedrock counts as this
     many average blocks. */
  const BEDROCK_BLOCKS = 15000;

  /* Generators. cost grows 1.15 per owner. fav = the ore that fits its socket perfectly; the flavor line is the clue. */
  const GENS = [
    { id: 'pick',   name: 'Wooden Pickaxe',      cost: 15,     rate: 0.1,    fav: 'lapis',    flavor: 'Steve swings it for you. Dreams of an enchanting table.' },
    { id: 'vill',   name: 'Villager Miner',      cost: 100,    rate: 1,      fav: 'emerald',  flavor: 'Hrmm. Only works for the green stuff.' },
    { id: 'cart',   name: 'Minecart Line',       cost: 1100,   rate: 8,      fav: 'redstone', flavor: 'The rails are laid. They just need power.' },
    { id: 'golem',  name: 'Iron Golem',          cost: 12000,  rate: 47,     fav: 'iron',     flavor: 'Hands out poppies. Patches itself up with what it is made of.' },
    { id: 'tnt',    name: 'TNT Blaster',         cost: 130000, rate: 260,    fav: 'gold',     flavor: 'In Bed Wars you buy it with the yellow currency.' },
    { id: 'beacon', name: 'Beacon Drill',        cost: 1.4e6,  rate: 1400,   fav: 'diamond',  flavor: 'Maniac Miner, permanently. The team upgrade shop takes one kind of gem.' },
    { id: 'wither', name: 'Wither Excavator',    cost: 2e7,    rate: 7800,   fav: 'coal',     flavor: 'Three skulls, four soul sand. Its skeleton cousins drop black lumps.' },
    { id: 'build',  name: 'Hypixel Build Team',  cost: 3.3e8,  rate: 44000,  fav: 'stone',    flavor: 'Built every lobby you have AFKed in. Goes through stone bricks by the million.' },
    { id: 'ender',  name: 'Ender Chest Network', cost: 5.1e9,  rate: 260000, fav: 'chorus',   flavor: 'Every ender chest is the same chest. Fond of fruit that teleports you.' },
    { id: 'warden', name: 'Warden Excavator',    cost: 7.5e10, rate: 1.6e6,  fav: 'sculk',    flavor: 'Blind and furious. Born where the shriekers grow.' },
    { id: 'portal', name: 'End Portal Quarry',   cost: 1.2e12, rate: 1e7,    fav: 'dragon',   flavor: 'Twelve eyes, one big hole. Something guarded the other side.' },
    { id: 'forge',  name: 'Dragon Forge',        cost: 2.1e13, rate: 6.5e7,  fav: 'debris',   flavor: 'Four scrap and four gold make netherite. It wants the scrap.' },
    { id: 'island', name: 'Skyblock Island',     cost: 4e14,   rate: 4.3e8,  fav: 'quartz',   flavor: 'A wall of minions and a Jerry in the corner. Every floor ends up white and shiny.' },
    { id: 'net',    name: 'The Hypixel Network', cost: 7e15,   rate: 3e9,    fav: 'echo',     flavor: 'Always online. A million voices, one big echo.' },
  ];
  const GROWTH = 1.15;
  const MILESTONES = [10, 25, 50, 100, 150, 200, 250, 300];

  /* The forge: your actual pickaxe. Paid in ores you mined, kept through prestige. bp = breaking power. */
  const FORGE = [
    { id: 'wood',    name: 'Wooden Pickaxe',    bp: 1,  click: 1,   cost: {},                                     realm: 0, tip: 'Punch a tree, make a pick.' },
    { id: 'stone',   name: 'Stone Pickaxe',     bp: 2,  click: 2,   cost: { stone: 32 },                          realm: 0, tip: 'Getting an Upgrade.' },
    { id: 'iron',    name: 'Iron Pickaxe',      bp: 3,  click: 4,   cost: { iron: 20, coal: 16 },                 realm: 0, tip: 'Smelted with coal. Isn\'t It Iron Pick.' },
    { id: 'gold',    name: 'Golden Pickaxe',    bp: 3,  click: 10,  cost: { gold: 16 }, frac: 0.01,               realm: 0, tip: 'The fastest tool in the game and no stronger than iron.' },
    { id: 'diamond', name: 'Diamond Pickaxe',   bp: 5,  click: 20,  cost: { diamond: 6, redstone: 12 },           realm: 0, tip: 'Diamonds! Breaks rare ores in half the swings.' },
    { id: 'nether',  name: 'Netherite Pickaxe', bp: 7,  click: 40,  cost: { debris: 4, gold: 64 }, frac: 0.01,    realm: 1, tip: 'Four scrap, four gold, one smithing table. Serious Dedication.' },
    { id: 'titan',   name: 'Titanium Drill',    bp: 9,  click: 80,  cost: { chorus: 6, quartz: 48 },              realm: 2, tip: 'A SkyBlock mining drill. Loud, fast, fuel not included.' },
    { id: 'divan',   name: "Divan's Drill",     bp: 12, click: 160, cost: { echo: 3, sculk: 10, dragon: 2 }, frac: 0.02, realm: 3, tip: 'The best drill in the Crystal Hollows. Bedrock fears it.' },
  ];
  /* Each Efficiency level adds this much breaking power. */
  const EFF_BP = 0.25;

  /* Sockets: put a stack of ore into a generator for this run. The right ore triples it; any other helps a little; bedrock fits anything. */
  const SOCK = {
    match: 3, any: 1.15, bedrock: 5,
    cost: { stone: 64, coal: 40, iron: 20, gold: 12, redstone: 10, lapis: 8, diamond: 3, emerald: 2, quartz: 20, debris: 2, chorus: 3, dragon: 1, sculk: 4, echo: 1, star: 1, bedrock: 1 },
  };

  /* The mineshaft: a minesweeper board. Dig the safe cells for ore, flag the creepers. ups: bought once each (Game Menu,
     kept through prestige), each from its prestige, every one a bigger board with more creepers, so more cells and more loot. */
  const SHAFT = { size: 7, creepers: 8, clearBonus: 0.5, flat: 0.55,
    ups: [
      { size: 8,  creepers: 10, name: 'Wider Shaft',   pres: 1, cost: { torch: 16, iron_ingot: 8 } },
      { size: 9,  creepers: 13, name: 'Deep Shaft',    pres: 2, cost: { torch: 32, gold_ingot: 16, redstone: 32 } },
      { size: 10, creepers: 16, name: 'Grand Shaft',   pres: 3, cost: { torch: 64, diamond: 8, ancient_coin: 1 } },
    ] };

  /* Upgrades: one-time buys, paid in ore. Each needs a number of that generator owned and costs UP_PRICE times the
     price of that unit, so the late ones cost what the generators around them cost. Ids are permanent; tiers e, f, g
     came later, so they sort by need rather than by letter. */
  const UPS = [], UP_PRICE = 3;
  const ROMAN = ['1', '2', '3', '4', '5', '6', '7'];   // plain numbers, not Roman numerals
  GENS.forEach((g, i) => {
    [['a', 5, 2], ['b', 25, 3], ['e', 50, 2], ['c', 100, 4], ['f', 150, 2], ['d', 200, 5], ['g', 250, 3]].forEach(([t, need, mul], k) => {
      UPS.push({ id: 'g' + i + t, name: g.name + ' ' + ROMAN[k], cost: Math.round(g.cost * Math.pow(GROWTH, need) * UP_PRICE), gen: i, mul, need, desc: g.name + ' makes ' + (mul === 2 ? 'double' : mul === 3 ? 'triple' : mul + 'x') + '.' });
    });
  });

  /* Synergies: src owners boost dst. +per for every owner of src. Both need 1+ to light up. */
  const SYN = [
    { id: 'rails',  name: 'Powered Rails',   src: 1, dst: 2, per: 0.01, hint: 'Villagers push the carts.' },
    { id: 'iron',   name: 'Iron Supply',     src: 2, dst: 3, per: 0.01, hint: 'Carts bring the iron.' },
    { id: 'fuse',   name: 'Chain Reaction',  src: 3, dst: 4, per: 0.015, hint: 'Golems stand guard at the blast.' },
    { id: 'haste',  name: 'Haste Stacking',  src: 4, dst: 5, per: 0.015, hint: 'Blasts clear the beacon path.' },
    { id: 'wither', name: 'Soul Sand',       src: 5, dst: 6, per: 0.02, hint: 'Beacons feed the Wither.' },
    { id: 'staff',  name: 'Staff Meeting',   src: 6, dst: 7, per: 0.02, hint: 'The build team is thrilled.' },
    { id: 'enderx', name: 'Chest Sorting',   src: 7, dst: 8, per: 0.025, hint: 'The team organises every chest.' },
    { id: 'quiet',  name: 'Sneak Mode',      src: 8, dst: 9, per: 0.025, hint: 'Quiet shipping keeps it calm.' },
    { id: 'eyes',   name: 'Eye of Ender',    src: 9, dst: 10, per: 0.03, hint: 'The warden finds the stronghold.' },
    { id: 'egg',    name: 'Dragon Breath',   src: 10, dst: 11, per: 0.03, hint: 'The quarry feeds the forge.' },
    { id: 'minion', name: 'Minion Upgrade',  src: 11, dst: 12, per: 0.035, hint: 'Slag powers the minions.' },
    { id: 'lobby',  name: 'Network Boost',   src: 12, dst: 13, per: 0.04, hint: 'More islands, more players.' },
  ];
  const SET = { id: 'set', name: 'Full Set', need: 25, mul: 1.5, hint: 'Every generator at 25 or more.' };

  /* Enchantments, bought with Mystery Dust. */
  const ENCH = [
    { id: 'eff',  name: 'Efficiency',  base: 4,  max: 20, desc: '+10% click value and +0.25 breaking power per level.' },
    { id: 'fort', name: 'Fortune',     base: 6,  max: 20, desc: '+5% ore value per level.' },
    { id: 'unb',  name: 'Unbreaking',  base: 8,  max: 20, desc: '+3% income per level.' },
    { id: 'loot', name: 'Looting',     base: 10, max: 20, desc: '+8% crate chance per level.' },
  ];
  const ENCH_GROWTH = 1.3;

  /* What a crate holds: the share of each kind. Charms and skins are then picked by weight (w),
     so the common ones come up again and again and the last few are rare. A repeat turns into dd dust.
     A steady player opens about 1,300 crates by P7 and 13,000 by P30: the rarest skin (w 0.25) takes about 11,000
     crates on average and the rarest charm (w 0.25) about 7,700, so the last of each is a long hunt. */
  const CRATE = { dust: 0.53, frenzy: 0.22, burst: 0.16, charm: 0.06, skin: 0.03 };
  const CHARMS = [
    { id: 'clover', name: 'Lucky Clover',    all: 1.05, w: 30, dd: 3, desc: '+5% income.' },
    { id: 'apple',  name: 'Golden Apple',    all: 1.08, w: 24, dd: 3, desc: '+8% income.' },
    { id: 'ring',   name: 'Emerald Ring',    click: 1.25, w: 18, dd: 4, desc: '+25% click value.' },
    { id: 'comp',   name: 'Broken Compass',  crate: 1.25, w: 14, dd: 4, desc: '+25% crate chance.' },
    { id: 'clock',  name: 'Pocket Clock',    off: 1.15, w: 12, dd: 5, desc: '+15% offline income.' },
    { id: 'glass',  name: 'Hourglass',       off: 1.2, w: 8, dd: 6, desc: '+20% offline income.' },
    { id: 'eye',    name: 'Eye of Ender',    all: 1.1, w: 6, dd: 8, desc: '+10% income.' },
    { id: 'totem',  name: 'Totem of Undying', all: 1.12, w: 2, dd: 12, desc: '+12% income.' },
    { id: 'trident', name: 'Trident',        crate: 1.4, w: 0.8, dd: 20, desc: '+40% crate chance.' },
    { id: 'heart',  name: 'Heart of the Sea', click: 1.5, w: 0.25, dd: 40, desc: '+50% click value.' },
  ];

  /* Skins for the pickaxe; crate skins are picked by weight like charms. Members get the extra ones. */
  const SKINS = [
    { id: 'default', name: 'Plain',        free: true,  c: ['#8b5a2b', '#c9c9c9'] },
    { id: 'ember',   name: 'Ember Pick',   free: false, member: true, c: ['#4a1a0a', '#ff7a1a'] },
    { id: 'phoenix', name: 'Phoenix Pick', free: false, member: true, c: ['#7a1f10', '#ffd24a'] },
    { id: 'amethyst', name: 'Amethyst',    free: false, w: 6, dd: 18, c: ['#5a2a8a', '#d9a3ff'] },
    { id: 'prism',   name: 'Prismarine',   free: false, w: 14, dd: 14, c: ['#2a6a6a', '#8cf0e0'] },
    { id: 'obsid',   name: 'Obsidian',     free: false, w: 1.5, dd: 25, c: ['#1a1226', '#6a4aa8'] },
    { id: 'lapis',   name: 'Lapis',        free: false, w: 40, dd: 10, c: ['#1a2f80', '#5a8aff'] },
    { id: 'emerald', name: 'Emerald',      free: false, w: 25, dd: 12, c: ['#0b8a3a', '#6dffa0'] },
    { id: 'diamondp', name: 'Diamond',     free: false, w: 0.25, dd: 40, c: ['#1fa898', '#aaffff'] },
  ];
  const TRAILS = [
    { id: 'none',   name: 'None',        free: true },
    { id: 'dust',   name: 'Stone Dust',  free: true },
    { id: 'spark',  name: 'Sparks',      free: false, member: true, c: '#ffd24a' },
    { id: 'ember',  name: 'Embers',      free: false, member: true, c: '#ff7a1a' },
    { id: 'heart',  name: 'Hearts',      free: false, member: true, c: '#ff5a7a' },
  ];

  /* Karma tree (one point per prestige number: P1 gives 1, P2 gives 2, ...). */
  const KARMA = [
    { id: 'k_head',  name: 'Head Start',    cost: 1, desc: 'Begin every run with 1,000 ore.' },
    { id: 'k_click', name: 'Strong Arms',   cost: 2, desc: 'Click value x1.5.' },
    { id: 'k_all',   name: 'Good Karma',    cost: 3, desc: 'Income x1.1.' },
    { id: 'k_crate', name: 'Treasure Sense', cost: 3, desc: '+30% crate chance.' },
    { id: 'k_jerry', name: 'Jerry Friend',  cost: 2, desc: 'Golden Jerry visits more often.' },
    { id: 'k_off',   name: 'Night Shift',   cost: 4, desc: '+2 hours of offline time.' },
    { id: 'k_head2', name: 'Silver Spoon',  cost: 6, desc: 'Begin every run with 1,000,000 ore.' },
    { id: 'k_click2', name: 'Iron Grip',    cost: 8, desc: 'Click value x2.' },
    { id: 'k_all2',  name: 'Good Vibes',    cost: 10, desc: 'Income x1.2.' },
    { id: 'k_crate2', name: 'Lucky Day',    cost: 12, desc: '+30% crate chance.' },
    { id: 'k_raid',  name: 'War Chest',     cost: 12, desc: 'Raids pay 30% more.' },
    { id: 'k_off2',  name: 'Double Shift',  cost: 16, desc: '+4 hours of offline time.' },
    /* the long road: something to save up for all the way to Prestige 40 */
    { id: 'k_haste1', name: 'Haste 1',        cost: 8,   desc: 'Holding Space or Enter swings 5 times a second instead of 4.' },
    { id: 'k_raid2', name: 'Veteran Crew',    cost: 10,  desc: 'Raids are won 15% more often.' },
    { id: 'k_dust',  name: 'Dust Collector',  cost: 15,  desc: '+50% dust from crates, Jerry and raids.' },
    { id: 'k_haste2', name: 'Haste 2',        cost: 20,  desc: 'A held key swings 6 times a second.' },
    { id: 'k_tok',   name: 'Token Magnet',    cost: 25,  desc: '+25% tokens when you prestige.' },
    { id: 'k_all3',  name: 'Beacon Power',    cost: 30,  desc: 'Income x1.5.' },
    { id: 'k_off3',  name: 'Overtime',        cost: 35,  desc: '+4 hours of offline time.' },
    { id: 'k_raid3', name: 'Ender Pearls',    cost: 40,  desc: 'Raids come back 25% sooner.' },
    { id: 'k_haste3', name: 'Haste 3',      cost: 45,  desc: 'A held key swings 8 times a second.' },
    { id: 'k_click3', name: 'Diamond Grip',   cost: 50,  desc: 'Click value x3.' },
    { id: 'k_all4',  name: 'Conduit Power',   cost: 60,  desc: 'Income x2.' },
    { id: 'k_crate3', name: 'Treasure Map',   cost: 60,  desc: '+30% crate chance.' },
    { id: 'k_head3', name: 'Trust Fund',      cost: 70,  desc: 'Begin every run with 1e12 ore.' },
    { id: 'k_tok2',  name: 'Token Vault',     cost: 80,  desc: '+25% tokens when you prestige.' },
    { id: 'k_all5',  name: 'Heart of the Mine', cost: 100, desc: 'Income x2.5.' },
    { id: 'k_raid4', name: 'War Banner',      cost: 100, desc: 'Raids bring back twice the ore and dust.' },
  ];

  /* Raids: send the crew out for a while; this is how an idle player gets dust, crates and ores.
     win / lose = ore, as that many times the income of the raid's length. dust, crates and ores (rolls from your realm,
     rare ones tilted up by RAID_FLAT) on a win; a loss brings a quarter of the dust and a third of the ores.
     Odds are shown to the player; the server rolls them from the seed. */
  const EXPS = [
    { id: 'dungeon',    name: 'Catacombs Run',     mins: 5,   p: 0.75, win: 0.5,  lose: 0.15, dust: 4,   crates: 0, ores: 3 },
    { id: 'stronghold', name: 'Goblin Raid',       mins: 30,  p: 0.60, win: 0.75, lose: 0.2,  dust: 15,  crates: 1, ores: 8 },
    { id: 'rush',       name: 'Bed Wars Rush',     mins: 120, p: 0.45, win: 1.0,  lose: 0.25, dust: 50,  crates: 2, ores: 20 },
    { id: 'dragon',     name: 'Ender Dragon Hunt', pres: 1, mins: 480, p: 0.40, win: 1.25, lose: 0.3,  dust: 150, crates: 5, ores: 50 },
  ];
  const RAID_FLAT = 0.3;

  /* Prestige */
  /* need[k]: lifetime ore this run must reach to go from Prestige k to k+1, as a power of ten (11 means 1e11).
     Past the end of the list each prestige asks for `late` more powers of ten. Tuned (Dec 2026) on the real engine
     with an active player: 8 hits a second, buys everything, opens every crate, catches Jerry, buys karma, keeps
     charms, but never leaves the tab and holds only the tokens this table guarantees. Run k takes them about
     1 + 0.5k hours (the first one about an hour), so Prestige 20 is about 115 hours of play and Prestige 40 about
     430, before the trials below. The old table let real players reach Prestige 40 in one day. The steps are then
     evened out so no prestige asks for a bigger jump than the one before it.
     Lower numbers make prestiges easier. min and growth are the old rule, kept for old pages. */
  const PRESTIGE = { min: 1e6, growth: 40, div: 1e3, exp: 0.25, perToken: 0.25, importCap: 5, tierAt: [0, 4, 8, 13], tiers: ['Overworld', 'Nether', 'The End', 'Deep Dark'],
    need: [9.8, 16, 21.2, 23.55, 24.95, 25.7, 26.15, 26.5, 26.85, 27.2, 27.55, 27.8, 28.05, 28.23, 28.4,
      28.58, 28.76, 28.93, 29.11, 29.29, 29.46, 29.64, 29.81, 29.99, 30.17, 30.34, 30.52, 30.7, 30.87, 31.05,
      31.18, 31.32, 31.45, 31.58, 31.72, 31.85, 31.98, 32.12, 32.25, 32.35, 32.42, 32.48, 32.55, 32.6, 32.65], late: 0.1 };

  /* Dev notes (take these out before release):
     - LM.dev.unlock('gamemode1') opens the creative inventory on test servers.
     - Mega Points: LM.dev.mega(n) sets them for testing. They come with the season pass later (RULES.megaPer each).
     - LM.dev.render(false) turns drawing off, for speed runs and for bots testing the economy.
     TODO: the server does not check a staff flag for these yet. */

  /* Server and rules constants */
  const RULES = {
    megaPer: 0.02,           // Mega Points: income each (season reward, not out yet)
    clicksPerSec: 15,        // the server's ceiling for swings a second
    clickLimit: 12,          // the page never sends more than this many a second
    keyRepeatMs: 250,        // holding Space or Enter mines at most once per this many ms
    offlineCap: 4 * 3600, offlineCapMember: 12 * 3600, memberOffline: 1.25,
    offlineShopFree: 0.5,    // the prestige shop's offline hours count half for everyone but supporters
    crateBatch: 10, crateBatchCd: 60, // without the supporter perk: at most this many crates at once, a batch a minute
    crateBase: 0.012, jerryEvery: 30, frenzyMul: 7, frenzySecs: 30, burstSecs: 60, slack: 1.05,
    maxDerive: 60000,
    bedEvery: 15,            // a broken bed grows back after this many seconds
    reelMs: 8000,            // a crate's reel lands within this long of the open (5.6 s, plus slack)
    skewMs: 60000,           // clock difference allowed between the page and the server
    pokeRate: 3,             // world clicks a second that count
    maxCraft: 500,           // crafts a save can carry
    maxNewSecrets: 5, maxNewEggs: 10,
    hardMul: 1.5,            // a claim above the limit by more than this is a strike; less is quietly fixed
    grossMul: 10,            // this far above the limit always counts
    strikeGapMs: 600000,     // one cause gives one strike: strikes closer than this are merged
    memberTtl: 600000,
  };

  /* The daily reward: one claim a day (UTC), a 7 day cycle that ends on a big chest. Missing a day starts it again;
     supporters keep their streak through one missed day. */
  const DAILY = [
    { crates: 1, dust: 10 }, { crates: 1, dust: 25 }, { crates: 2, dust: 25 }, { crates: 2, dust: 50 },
    { crates: 3, dust: 50 }, { crates: 3, dust: 100 }, { crates: 5, dust: 200 },
  ];

  /* ---------- the world: items, recipes, things you can click ---------- */
  /* kind: mat (crafting material), tool (dur = uses before it breaks), food/potion (used up), trophy. */
  const ITEMS = [
    { id: 'log',            name: 'Oak Log',            kind: 'mat',   desc: 'Punch a tree for these.' },
    { id: 'planks',         name: 'Oak Planks',         kind: 'mat',   desc: 'One log makes four.' },
    { id: 'stick',          name: 'Stick',              kind: 'mat',   desc: 'Two planks, stacked.' },
    { id: 'crafting_table', name: 'Crafting Table',     kind: 'tool',  desc: 'Opens the 3 by 3 grid.' },
    { id: 'furnace',        name: 'Furnace',            kind: 'tool',  desc: 'Smelts ore from your chest into ingots.' },
    { id: 'iron_ingot',     name: 'Iron Ingot',         kind: 'mat',   desc: 'Smelted from iron ore.' },
    { id: 'gold_ingot',     name: 'Gold Ingot',         kind: 'mat',   desc: 'Smelted from gold ore.' },
    { id: 'shears',         name: 'Shears',             kind: 'tool',  dur: 64, desc: 'Hold them and click a sheep, or a tree.' },
    { id: 'fishing_rod',    name: 'Fishing Rod',        kind: 'tool',  dur: 64, desc: 'For the Underground Lake.' },
    { id: 'flint_steel',    name: 'Flint and Steel',    kind: 'tool',  dur: 16, desc: 'Lights things. Some things more than others.' },
    { id: 'compass',        name: 'Compass',            kind: 'tool',  desc: 'Hold it to see how far the next landmark is.' },
    { id: 'clock',          name: 'Clock',              kind: 'tool',  desc: 'Hold it to see when the next game is ready.' },
    { id: 'name_tag',       name: 'Name Tag',           kind: 'mat',   desc: 'Hold it and click a sheep to name it.' },
    { id: 'string',         name: 'String',             kind: 'mat',   desc: 'From dungeons and the lake.' },
    { id: 'leaves',         name: 'Oak Leaves',         kind: 'mat',   desc: 'Sheared from a tree.' },
    { id: 'apple',          name: 'Apple',              kind: 'mat',   desc: 'Falls out of sheared leaves, sometimes.' },
    { id: 'wool',           name: 'White Wool',         kind: 'mat',   desc: 'Sheared from a sheep. It grows back.' },
    { id: 'flint',          name: 'Flint',              kind: 'mat',   desc: 'From dungeons and the lake.' },
    { id: 'leather',        name: 'Leather',            kind: 'mat',   desc: 'Usually an old boot.' },
    { id: 'golden_apple',   name: 'Golden Apple',       kind: 'food',  desc: 'Eat it for a Frenzy.' },
    { id: 'notch_apple',    name: 'Enchanted Golden Apple', kind: 'food', desc: 'Eat it for three Frenzies.' },
    { id: 'potion',         name: 'Potion of Haste',    kind: 'potion', desc: 'Drink it for a Frenzy.' },
    { id: 'cod',            name: 'Raw Cod',            kind: 'trophy', desc: 'A fish.' },
    { id: 'salmon',         name: 'Raw Salmon',         kind: 'trophy', desc: 'A pink fish.' },
    { id: 'pufferfish',     name: 'Pufferfish',         kind: 'trophy', desc: 'Do not eat.' },
    { id: 'tropical',       name: 'Tropical Fish',      kind: 'trophy', desc: 'Very far from home.' },
    { id: 'torch',          name: 'Torch',              kind: 'mat',   desc: 'Coal on a stick. Adventures eat these.' },
    { id: 'map_scrap',      name: 'Map Scrap',          kind: 'mat',   desc: 'A corner of somebody\'s map. Brought back from adventures.' },
    { id: 'ancient_coin',   name: 'Ancient Coin',       kind: 'mat',   desc: 'Nobody has minted these in a thousand years.' },
    { id: 'void_pearl',     name: 'Void Pearl',         kind: 'mat',   desc: 'Cold, heavy, and it hums. From the far adventures.' },
  ];

  /* Crafting. grid rows use single letters from key, _ is an empty cell.
     small: fits the 2 by 2 grid you always have; the rest need a Crafting Table. mirror: the flipped shape works too.
     station 'furnace': a batch smelt, needs a Furnace. */
  const RECIPES = [
    { id: 'planks',         grid: ['L'],                 key: { L: 'log' },                         out: { planks: 4 }, small: true },
    { id: 'stick',          grid: ['P', 'P'],            key: { P: 'planks' },                      out: { stick: 4 }, small: true },
    { id: 'crafting_table', grid: ['PP', 'PP'],          key: { P: 'planks' },                      out: { crafting_table: 1 }, small: true },
    { id: 'shears',         grid: ['_I', 'I_'],          key: { I: 'iron_ingot' },                  out: { shears: 1 }, small: true, mirror: true },
    { id: 'flint_steel',    grid: ['I_', '_F'],          key: { I: 'iron_ingot', F: 'flint' },      out: { flint_steel: 1 }, small: true, mirror: true },
    { id: 'furnace',        grid: ['SSS', 'S_S', 'SSS'], key: { S: 'stone' },                       out: { furnace: 1 } },
    { id: 'fishing_rod',    grid: ['__T', '_TS', 'T_S'], key: { T: 'stick', S: 'string' },         out: { fishing_rod: 1 }, mirror: true },
    { id: 'compass',        grid: ['_I_', 'IRI', '_I_'], key: { I: 'iron_ingot', R: 'redstone' },   out: { compass: 1 } },
    { id: 'clock',          grid: ['_G_', 'GRG', '_G_'], key: { G: 'gold_ingot', R: 'redstone' },   out: { clock: 1 } },
    { id: 'golden_apple',   grid: ['GGG', 'GAG', 'GGG'], key: { G: 'gold_ingot', A: 'apple' },      out: { golden_apple: 1 } },
    { id: 'torch',          grid: ['C', 'S'],            key: { C: 'coal', S: 'stick' },            out: { torch: 4 }, small: true },
    { id: 'smelt_iron',     station: 'furnace', in: { iron: 8, coal: 1 },                           out: { iron_ingot: 8 } },
    { id: 'smelt_gold',     station: 'furnace', in: { gold: 8, coal: 1 },                           out: { gold_ingot: 8 } },
  ];
  /* Trading down: any ore into any cheaper one, on the Forge page. You give at least 2, and at least three times the
     drop weight of what you get, so it is always a loss, never a shortcut. */
  ORES.forEach((hi) => ORES.forEach((lo) => {
    if (hi.timed || lo.timed || lo.v >= hi.v) return;
    const k = Math.max(2, Math.ceil(3 * hi.w / lo.w));
    RECIPES.push({ id: 'down_' + hi.id + '_' + lo.id, station: 'down', in: { [hi.id]: k }, out: { [lo.id]: 1 } });
  }));

  /* Things in the world you can click, alone or holding something. every = seconds before it works again.
     tool = held and worn down; consume = used up. once = an encounter you only get one time. fz = Frenzies it gives. */
  const ACTS = [
    { id: 'punch_tree',   target: 'tree',  every: 2,  loot: 'log',    name: 'Punch the tree' },
    { id: 'shear_tree',   target: 'tree',  every: 15, loot: 'leaves', tool: 'shears', name: 'Shear the leaves' },
    { id: 'shear_sheep',  target: 'sheep', every: 30, loot: 'wool',   tool: 'shears', name: 'Shear the sheep' },
    { id: 'tag_sheep',    target: 'sheep', every: 20, consume: { name_tag: 1 }, name: 'Name the sheep' },
    { id: 'ignite_tnt',   target: 'tnt',   every: 60, tool: 'flint_steel', name: 'Light the TNT' },
    { id: 'eat_golden',   target: 'me',    every: 30, consume: { golden_apple: 1 }, fz: 1, name: 'Eat a Golden Apple' },
    { id: 'eat_notch',    target: 'me',    every: 60, consume: { notch_apple: 1 }, fz: 3, name: 'Eat an Enchanted Golden Apple' },
    { id: 'drink_potion', target: 'me',    every: 30, consume: { potion: 1 }, fz: 1, name: 'Drink a Potion of Haste' },
    { id: 'enc_lake',     mark: 'lake',    once: true, loot: { fishing_rod: 1, string: 2 }, lore: 'l_lake', name: 'Search the shore' },
    { id: 'enc_dungeon',  mark: 'dungeon', once: true, loot: { string: 6, name_tag: 1, flint: 2 }, dust: 5, lore: 'l_dungeon', name: 'Open the dungeon chest' },
    { id: 'enc_temple',   mark: 'temple',  once: true, loot: { redstone: 32 }, dust: 5, lore: 'l_temple', name: 'Pull the temple lever' },
    { id: 'enc_hut',      mark: 'hut',     once: true, loot: { potion: 2 }, dust: 5, lore: 'l_hut', name: 'Read the cauldron notes' },
    { id: 'enc_geode',    mark: 'geode',   once: true, loot: {}, dust: 15, lore: 'l_geode', name: 'Ring the crystals' },
    { id: 'enc_city',     mark: 'city',    once: true, loot: { echo: 1 }, dust: 25, lore: 'l_city', name: 'Walk the ancient halls' },
    { id: 'enc_hold',     mark: 'hold',    once: true, loot: {}, dust: 50, lore: 'l_hold', name: 'Step up to the portal' },
    { id: 'enc_ruin',     mark: 'ruin',    once: true, loot: { gold_ingot: 6, flint: 3, golden_apple: 1 }, dust: 8, lore: 'l_ruin', name: 'Open the portal chest' },
    { id: 'enc_fortress', mark: 'fortress', once: true, loot: { quartz: 48, gold_ingot: 8, potion: 1 }, dust: 20, lore: 'l_fortress', name: 'Cross the fortress bridge' },
    { id: 'enc_endship',  mark: 'endship', once: true, loot: { void_pearl: 1, chorus: 12, golden_apple: 1 }, dust: 30, lore: 'l_endship', name: 'Board the End Ship' },
    { id: 'enc_shrieker', mark: 'shrieker', once: true, loot: { echo: 1, sculk: 12, wool: 8 }, dust: 40, lore: 'l_shrieker', name: 'Sneak past the shrieker' },
    /* after the first visit, each realm landmark gives something again and again: click it holding what it asks for */
    { id: 'barter',       target: 'fortress', mark: 'fortress', every: 20,  consume: { gold_ingot: 1 }, loot: 'barter',  name: 'Barter with the piglin' },
    { id: 'shulker',      target: 'endship',  mark: 'endship',  every: 120, loot: 'shulker', name: 'Open a shulker box' },
    { id: 'muffle',       target: 'shrieker', mark: 'shrieker', every: 300, consume: { wool: 4 }, loot: 'sculk', name: 'Muffle the shrieker' },
  ];
  /* Loot tables: [weight, item ('dust' and 'page' are special), min, max]. A string loot on an act names one of these. */
  const LOOT = {
    log:    [[100, 'log', 1, 1]],
    leaves: [[85, 'leaves', 1, 2], [15, 'apple', 1, 1]],
    wool:   [[100, 'wool', 1, 3]],
    fish:   [[40, 'cod', 1, 1], [22, 'salmon', 1, 1], [4, 'pufferfish', 1, 1], [1.5, 'tropical', 1, 1], [9, 'string', 1, 2], [6, 'leather', 1, 1],
             [4, 'flint', 1, 1], [3, 'name_tag', 1, 1], [3, 'page', 1, 1], [3, 'dust', 3, 6]],
  };
  const FISH = ['cod', 'salmon', 'pufferfish', 'tropical'];
  /* the realm landmarks' repeat finds (items only: dust from a world action is its fixed `dust`, never a loot roll) */
  LOOT.barter = [[30, 'quartz', 4, 12], [16, 'string', 2, 6], [12, 'leather', 1, 3], [12, 'flint', 2, 5], [10, 'potion', 1, 1], [8, 'gold_ingot', 2, 6], [6, 'debris', 1, 1], [4, 'ancient_coin', 1, 1]];
  LOOT.shulker = [[30, 'chorus', 2, 6], [18, 'string', 3, 8], [14, 'potion', 1, 2], [12, 'map_scrap', 1, 1], [10, 'golden_apple', 1, 1], [8, 'void_pearl', 1, 1], [4, 'dragon', 1, 1]];
  LOOT.sculk = [[34, 'sculk', 2, 5], [18, 'wool', 2, 6], [14, 'ancient_coin', 1, 2], [12, 'void_pearl', 1, 1], [10, 'echo', 1, 1], [6, 'notch_apple', 1, 1]];

  /* Landmarks: found as your lifetime blocks broken goes up. Each one has a one-time encounter and some open a game. */
  const MARKS = [
    { id: 'lake',    name: 'Underground Lake',  at: 1000,   desc: 'Still water, a long way down. Someone left a rod on the shore.' },
    { id: 'dungeon', name: 'Dungeon',           at: 5000,   desc: 'Mossy cobblestone, a cage that is still spinning, and a chest.' },
    { id: 'temple',  name: 'Jungle Temple',     at: 20000,  desc: 'Levers on the wall and lamps in a grid. A puzzle, left on purpose.' },
    { id: 'hut',     name: 'Swamp Hut Cellar',  at: 40000,  desc: 'A cauldron, a brewing stand and somebody\'s notes.' },
    { id: 'geode',   name: 'Amethyst Geode',    at: 80000,  desc: 'Purple crystals that ring when you touch them. Each one a note.' },
    { id: 'city',    name: 'Ancient City',      at: 150000, desc: 'Deepslate halls built by nobody you have met. Do not make a sound.' },
    { id: 'hold',    name: 'Stronghold',        at: 300000, desc: 'Twelve frames around a hole in the world.' },
    /* one landmark for each realm: the first in the Overworld, then one that only shows up once you mine in that realm */
    { id: 'ruin',     name: 'Ruined Portal',     at: 10000,           desc: 'Crying obsidian in a broken frame, and a chest someone forgot.' },
    { id: 'fortress', name: 'Nether Fortress',   at: 60000,  tier: 1, desc: 'Dark brick bridges over the lava. A piglin trades gold for whatever it has on it.' },
    { id: 'endship',  name: 'End Ship',          at: 120000, tier: 2, desc: 'A ship floating in the void, its hold full of shulker boxes.' },
    { id: 'shrieker', name: 'Sculk Shrieker',    at: 200000, tier: 3, desc: 'It screams at every sound. Wool on the floor keeps it quiet long enough to loot.' },
  ];

  /* The game menu. every = seconds between rounds. mark = the landmark that opens it, tool = needed to play. */
  const GAMES = [
    { id: 'shaft', name: 'Mineshaft',   every: 1200, icon: 'tnt',       desc: 'Minesweeper in the stone. Dig the safe cells, flag the creepers.' },
    { id: 'fish',  name: 'Fishing',     every: 600,  icon: 'i_rod',     mark: 'lake', tool: 'fishing_rod', casts: 5, window: 700, desc: 'Cast, wait, and pull when the bobber dips.' },
    { id: 'lamps', name: 'Redstone',    every: 900,  icon: 'i_lamp',    mark: 'temple', size: 5, desc: 'Every lever flips its lamp and the four next to it. Turn them all off.' },
    { id: 'brew',  name: 'Brewing',     every: 1800, icon: 'i_potion',  mark: 'hut', pegs: 4, colors: 6, tries: 8, desc: 'Guess the four ingredients. The stand tells you how close you are.' },
    { id: 'notes', name: 'Note Blocks', every: 900,  icon: 'i_note',    mark: 'geode', len: 16, desc: 'The crystals play a tune. Play it back, one note longer each time.' },
    /* silver: whack the silverfish as they pop out of the stone (gold ones count 3); len = the best score kept */
    { id: 'silver', name: 'Silverfish', every: 600, icon: 'silverfish', mark: 'dungeon', pres: 1, secs: 20, holes: 9, pops: 34, len: 99, unit: 'points', desc: 'Silverfish pop out of the stone. Smack them before they hide again.' },
    /* pairs: turn two cards at a time and find the eight matching ores, in as few turns as you can */
    { id: 'pairs', name: 'Ore Memory', every: 900, icon: 'mk_ruin', mark: 'ruin', pres: 2, pairs: 8, par: 12, desc: 'Sixteen blocks, eight matching ores under them. Find every pair in as few turns as you can.' },
  ];

  /* Adventures: one at a time, in real time (closing the game does not stop the clock, nothing speeds it up but the
     Lodestone Compass). pres = the prestige that opens it, after = the adventure you must have finished first.
     Supplies are used up when you set off. At the end there is a puzzle (rail: turn the track so the cart reaches
     the chest; pix: fill the picture from the numbers) made fresh by the server, and the reward waits until it is
     solved. size = how big the puzzle is. */
  const ADVS = [
    { id: 'a_well',     name: 'The Old Well',         pres: 1,  mins: 20,  icon: 'mk_lake',    puz: 'rail', size: 4,
      supplies: { torch: 4, cod: 2 },                                     reward: { map_scrap: 1, string: 2 },              dust: 10,
      go: 'A rope goes down the old well. Something glints at the bottom.', end: 'A cart and a chest, and the track between them in pieces.' },
    { id: 'a_ravine',   name: 'Ravine Crossing',      pres: 2,  mins: 40,  after: 'a_well',   icon: 'cave',     puz: 'rail', size: 5,
      supplies: { torch: 6, string: 4, apple: 2 },                        reward: { map_scrap: 2, ancient_coin: 1 },        dust: 15,
      go: 'Your scrap of map shows a way across the ravine. Bring rope.', end: 'An old minecart line spans the gap. Most of it.' },
    { id: 'a_ruins',    name: 'Sunken Ruins',         pres: 3,  mins: 75,  after: 'a_ravine', icon: 'mk_temple', puz: 'pix', size: 5,
      supplies: { salmon: 2, potion: 1, torch: 8 },                       reward: { ancient_coin: 2, map_scrap: 1, name_tag: 1 }, dust: 25,
      go: 'Ruins under the lake. Hold your breath and take a potion.', end: 'A stone door with a picture lock. The numbers tell you which tiles.' },
    { id: 'a_mansion',  name: 'Woodland Mansion',     pres: 5,  mins: 120, after: 'a_ruins',  icon: 'mk_dungeon', puz: 'rail', size: 6,
      supplies: { wool: 8, iron_ingot: 16, golden_apple: 1, map_scrap: 3 }, reward: { ancient_coin: 3, map_scrap: 2 },       dust: 40,
      go: 'Three map scraps make one map, and it points into the dark forest.', end: 'The vault is behind a rail maze in the basement.' },
    { id: 'a_fortress', name: 'Nether Fortress',      pres: 6,  mins: 180, after: 'a_mansion', icon: 'bg_nether', puz: 'pix', size: 7,
      supplies: { gold_ingot: 16, potion: 2, torch: 12, quartz: 64 },     reward: { void_pearl: 1, ancient_coin: 2 },       dust: 60,
      go: 'Through the portal, across the lava, past the blazes. Gold keeps the piglins calm.', end: 'A sealed chest with a picture lock, warm to the touch.' },
    { id: 'a_bastion',  name: 'Bastion Remnant',      pres: 7,  mins: 240, after: 'a_fortress', icon: 'ore_debris', puz: 'rail', size: 7,
      supplies: { gold_ingot: 32, leather: 4, ancient_coin: 2, debris: 4 }, reward: { void_pearl: 2, ancient_coin: 5, gold_ingot: 24 }, dust: 100,
      go: 'The piglins took the treasure room. Pay them, or sneak.', end: 'The treasure room cart track, shaken apart by a hoglin.' },
    { id: 'a_endcity',  name: 'End City',             pres: 9,  mins: 360, after: 'a_bastion', icon: 'bg_end',  puz: 'pix', size: 8,
      supplies: { void_pearl: 2, golden_apple: 2, chorus: 32, torch: 16 },  reward: { void_pearl: 2, ancient_coin: 5, dragon: 1 }, dust: 120,
      go: 'Two pearls open the gateway. Eat a golden apple before the shulkers find you.', end: 'The ship\'s vault answers only to the right picture.' },
    { id: 'a_deep',     name: 'Deep Dark Expedition', pres: 14, mins: 480, after: 'a_endcity', icon: 'bg_deep', puz: 'pix', size: 10,
      supplies: { wool: 32, potion: 3, void_pearl: 3, sculk: 16 },        reward: { echo: 2, void_pearl: 3, ancient_coin: 8 }, dust: 200,
      go: 'Wool on your boots so the sculk never hears you. Eight hours down, and back.', end: 'An ancient door. A picture lock, larger than any before it.' },
  ];

  /* Relics: legit upgrades made from every part of the game. Bought once, kept forever (prestige does not take them).
     Effects: all (income), click, crate (crate chance), off (offline income), cap (extra offline seconds),
     adv (adventure time), dust. pres = the prestige you need to make it. */
  const RELICS = [
    { id: 'r_lantern',   name: 'Miner\'s Lantern',  pres: 2,  icon: 'i_torch',         all: 1.1,    desc: '+10% income.',
      cost: { torch: 32, iron_ingot: 8, map_scrap: 1 } },
    { id: 'r_net',       name: 'Fisher\'s Net',     pres: 3,  icon: 'it_string',       crate: 1.1,  desc: '+10% crate chance.',
      cost: { string: 12, cod: 10, salmon: 6, pufferfish: 1 } },
    { id: 'r_bedroll',   name: 'Woolen Bedroll',    pres: 3,  icon: 'it_wool',         cap: 3600,   desc: '+1 hour of offline time.',
      cost: { wool: 24, leather: 4 } },
    { id: 'r_still',     name: 'Alchemist\'s Still', pres: 4, icon: 'it_potion',       off: 1.2,    desc: '+20% offline income.',
      cost: { potion: 3, gold_ingot: 16, redstone: 64 } },
    { id: 'r_lodestone', name: 'Lodestone Compass', pres: 5,  icon: 'i_compass',       adv: 0.85,   desc: 'Adventures take 15% less time.',
      cost: { compass: 1, ancient_coin: 2, map_scrap: 4 } },
    { id: 'r_beacon',    name: 'Redstone Beacon',   pres: 6,  icon: 'lamp_on',         click: 1.3,  desc: '+30% click value.',
      cost: { redstone: 256, iron_ingot: 32, ancient_coin: 3 } },
    { id: 'r_crown',     name: 'Ancient Crown',     pres: 8,  icon: 'it_ancient_coin', all: 1.2,    desc: '+20% income.',
      cost: { ancient_coin: 10, gold_ingot: 64, golden_apple: 2 } },
    { id: 'r_lens',      name: 'Void Lens',         pres: 10, icon: 'it_void_pearl',   dust: 1.25,  desc: '+25% dust.',
      cost: { void_pearl: 4, ancient_coin: 6, quartz: 128 } },
    { id: 'r_ear',       name: 'Warden\'s Ear',     pres: 15, icon: 'ore_sculk',       all: 1.25,   desc: '+25% income.',
      cost: { echo: 3, void_pearl: 5, wool: 32 } },
  ];

  /* Trials: what each prestige asks for besides ore. TRIALS[p] is the list for reaching Prestige p.
     s = a progress number (the same names achievements use), n = how much; give = items handed over when you prestige.
     Everything up to the next prestige must be done (so a player who skipped ahead catches up), but hand-ins are only
     asked for the prestige they belong to. Past the end of the list, TRIAL_LATE adds more each prestige. */
  const TRIALS = [
    [], [],
    /* 2 */ [{ s: 'pk', n: 2, txt: 'Forge an Iron Pickaxe' }, { s: 'made:furnace', n: 1, txt: 'Craft a Furnace' }, { s: 'advs', n: 1, txt: 'Finish an adventure' }],
    /* 3 */ [{ s: 'g:fish:w', n: 2, txt: 'Win Fishing twice' }, { s: 'adv:a_ravine', n: 1, txt: 'Cross the ravine' }, { give: 'cod', n: 5, txt: 'Hand in 5 Raw Cod' }],
    /* 4 */ [{ s: 'mark:temple', n: 1, txt: 'Find the Jungle Temple' }, { s: 'g:lamps:w', n: 1, txt: 'Solve the Redstone lamps' }, { s: 'rl', n: 1, txt: 'Make a relic' }, { s: 'advs', n: 3, txt: 'Finish 3 adventures' }],
    /* 5 */ [{ s: 'adv:a_ruins', n: 1, txt: 'Explore the Sunken Ruins' }, { s: 'g:shaft:w', n: 3, txt: 'Clear 3 mineshafts' }, { s: 'pk', n: 4, txt: 'Forge a Diamond Pickaxe' }, { give: 'wool', n: 16, txt: 'Hand in 16 White Wool' }],
    /* 6 */ [{ s: 'mark:hut', n: 1, txt: 'Find the Swamp Hut Cellar' }, { s: 'g:brew:w', n: 1, txt: 'Brew a potion' }, { s: 'advs', n: 5, txt: 'Finish 5 adventures' }, { s: 'rl', n: 2, txt: 'Make 2 relics' }],
    /* 7 */ [{ s: 'adv:a_mansion', n: 1, txt: 'Raid the Woodland Mansion' }, { s: 'pk', n: 5, txt: 'Forge a Netherite Pickaxe' }, { s: 'g:notes:w', n: 1, txt: 'Play back a Note Block tune' }, { give: 'golden_apple', n: 1, txt: 'Hand in a Golden Apple' }],
    /* 8 */ [{ s: 'adv:a_fortress', n: 1, txt: 'Survive the Nether Fortress' }, { s: 'advs', n: 8, txt: 'Finish 8 adventures' }, { s: 'rl', n: 3, txt: 'Make 3 relics' }],
    /* 9 */ [{ s: 'adv:a_bastion', n: 1, txt: 'Loot the Bastion Remnant' }, { s: 'wins', n: 20, txt: 'Win 20 minigames' }, { give: 'ancient_coin', n: 3, txt: 'Hand in 3 Ancient Coins' }],
    /* 10 */ [{ s: 'mark:city', n: 1, txt: 'Find the Ancient City' }, { s: 'advs', n: 12, txt: 'Finish 12 adventures' }, { s: 'rl', n: 4, txt: 'Make 4 relics' }, { s: 'loren', n: 6, txt: 'Find 6 lore pages' }],
    /* 11 */ [{ s: 'adv:a_endcity', n: 1, txt: 'Reach the End City' }, { s: 'pk', n: 6, txt: 'Forge a Titanium Drill' }, { give: 'void_pearl', n: 1, txt: 'Hand in a Void Pearl' }],
    /* 12 */ [{ s: 'advs', n: 16, txt: 'Finish 16 adventures' }, { s: 'wins', n: 35, txt: 'Win 35 minigames' }, { s: 'rl', n: 5, txt: 'Make 5 relics' }],
    /* 13 */ [{ s: 'adv:a_endcity', n: 2, txt: 'Reach the End City twice' }, { s: 'g:lamps:w', n: 5, txt: 'Solve the Redstone lamps 5 times' }, { give: 'potion', n: 3, txt: 'Hand in 3 Potions of Haste' }],
    /* 14 */ [{ s: 'mark:hold', n: 1, txt: 'Find the Stronghold' }, { s: 'advs', n: 20, txt: 'Finish 20 adventures' }, { s: 'rl', n: 6, txt: 'Make 6 relics' }],
    /* 15 */ [{ s: 'adv:a_deep', n: 1, txt: 'Survive the Deep Dark Expedition' }, { s: 'wins', n: 50, txt: 'Win 50 minigames' }, { give: 'ancient_coin', n: 6, txt: 'Hand in 6 Ancient Coins' }],
    /* 16 */ [{ s: 'advs', n: 25, txt: 'Finish 25 adventures' }, { s: 'rl', n: 7, txt: 'Make 7 relics' }, { s: 'g:brew:w', n: 5, txt: 'Brew 5 potions' }],
    /* 17 */ [{ s: 'adv:a_deep', n: 2, txt: 'Survive the Deep Dark twice' }, { s: 'pk', n: 7, txt: 'Forge Divan\'s Drill' }, { give: 'void_pearl', n: 3, txt: 'Hand in 3 Void Pearls' }],
    /* 18 */ [{ s: 'advs', n: 30, txt: 'Finish 30 adventures' }, { s: 'wins', n: 70, txt: 'Win 70 minigames' }, { s: 'g:notes:w', n: 5, txt: 'Play back 5 Note Block tunes' }],
    /* 19 */ [{ s: 'rl', n: 8, txt: 'Make 8 relics' }, { s: 'adv:a_deep', n: 3, txt: 'Survive the Deep Dark 3 times' }, { give: 'echo', n: 2, txt: 'Hand in 2 Echo Shards' }],
    /* 20 */ [{ s: 'advs', n: 36, txt: 'Finish 36 adventures' }, { s: 'rl', n: 9, txt: 'Make every relic' }, { s: 'wins', n: 90, txt: 'Win 90 minigames' }, { give: 'ancient_coin', n: 8, txt: 'Hand in 8 Ancient Coins' }],
  ];
  /* Each prestige past the list: 4 more adventures, 6 more minigame wins, a Deep Dark trip every 3, coins and pearls to hand in. */
  const TRIAL_LATE = { advs: [36, 4], wins: [90, 6], deep: [3, 1 / 3], coin: [8, 0.5], pearl: [1, 0.2] };

  /* Missions. Steps: made (crafted), act (world action used), stat, mark, game (wins), give (hand over items),
     secret (found by a hidden trigger; its text stays hidden until then). */
  const QUESTS = [
    { id: 'q_tools', name: 'Tools of the Trade', giver: 'The Hermit',
      steps: [{ t: 'made', id: 'crafting_table', n: 1, txt: 'Craft a Crafting Table from planks.' }, { t: 'made', id: 'furnace', n: 1, txt: 'Build a Furnace out of 8 stone.' },
              { t: 'made', id: 'smelt_iron', n: 1, txt: 'Smelt a batch of iron.' }, { t: 'made', id: 'shears', n: 1, txt: 'Craft a pair of Shears.' }],
      reward: { dust: 10, lore: 'l_hermit' } },
    { id: 'q_wool', name: 'Wool Over Their Eyes', giver: 'The Hermit',
      steps: [{ t: 'act', id: 'shear_sheep', n: 1, txt: 'Shear a sheep.' }, { t: 'give', item: 'wool', n: 16, txt: 'Bring the Hermit 16 wool.' }],
      reward: { dust: 8, items: { name_tag: 1 } } },
    { id: 'q_fish', name: 'Gone Fishing', giver: 'The Hermit',
      steps: [{ t: 'mark', id: 'lake', txt: 'Find the Underground Lake.' }, { t: 'game', id: 'fish', n: 3, txt: 'Fish three times.' }, { t: 'give', item: 'cod', n: 5, txt: 'Bring the Hermit 5 cod.' }],
      reward: { dust: 15, items: { string: 4 }, lore: 'l_fish' } },
    { id: 'q_sign', name: 'Signs in the Stone', giver: 'A note in the dungeon',
      steps: [{ t: 'mark', id: 'dungeon', txt: 'Find the dungeon.' }, { t: 'secret', txt: 'Say his name.' }, { t: 'secret', txt: 'Find what he left in the Swamp Hut.' }],
      reward: { dust: 25, lore: 'l_sign' } },
    { id: 'q_jerry', name: 'Jerry\'s Secret', giver: 'Golden Jerry',
      steps: [{ t: 'stat', id: 'jerry', n: 50, txt: 'Catch Golden Jerry 50 times.' }, { t: 'give', item: 'golden_apple', n: 1, txt: 'Give Jerry a Golden Apple.' }, { t: 'secret', txt: 'Hear his favourite line.' }],
      reward: { dust: 30, lore: 'l_jerry' } },
    { id: 'q_pest', name: 'Pest Control', giver: 'The Hermit',
      steps: [{ t: 'mark', id: 'dungeon', txt: 'Find the dungeon.' }, { t: 'game', id: 'silver', n: 5, txt: 'Play Silverfish five times.' }, { t: 'stat', id: 'g:silver:best', n: 20, txt: 'Score 20 in one round of Silverfish.' }],
      reward: { dust: 20, items: { name_tag: 1, torch: 8 } } },
    { id: 'q_ruin', name: 'A Way Out', giver: 'A note in the portal chest',
      steps: [{ t: 'mark', id: 'ruin', txt: 'Find the Ruined Portal.' }, { t: 'act', id: 'enc_ruin', n: 1, txt: 'Open the portal chest.' }, { t: 'game', id: 'pairs', n: 3, txt: 'Play Ore Memory three times.' }, { t: 'give', item: 'gold_ingot', n: 4, txt: 'Leave 4 gold ingots in the frame.' }],
      reward: { dust: 15, items: { golden_apple: 1 } } },
    { id: 'q_dig', name: 'Room to Dig', giver: 'The Hermit',
      steps: [{ t: 'stat', id: 'shL', n: 1, txt: 'Widen the mineshaft (Game Menu).' }, { t: 'stat', id: 'shw', n: 10, txt: 'Clear 10 mineshafts.' }, { t: 'give', item: 'torch', n: 16, txt: 'Bring 16 torches to light the new tunnels.' }],
      reward: { dust: 25, items: { ancient_coin: 1 } } },
    { id: 'q_collect', name: 'The Collector', giver: 'The Hermit',
      steps: [{ t: 'stat', id: 'fishtypes', n: 4, txt: 'Catch all four kinds of fish.' }, { t: 'stat', id: 'loren', n: 12, txt: 'Collect 12 lore pages.' }, { t: 'stat', id: 'charms', n: 5, txt: 'Collect 5 charms.' }, { t: 'stat', id: 'wins', n: 40, txt: 'Win 40 minigames.' }],
      reward: { dust: 40, items: { notch_apple: 1 } } },
    { id: 'q_piglin', name: 'Gold for Grunts', giver: 'A piglin',
      steps: [{ t: 'mark', id: 'fortress', txt: 'Find the Nether Fortress.' }, { t: 'act', id: 'barter', n: 10, txt: 'Barter 10 times.' }, { t: 'give', item: 'quartz', n: 64, txt: 'Bring the piglin 64 quartz.' }],
      reward: { dust: 30, items: { debris: 1 } } },
    { id: 'q_ship', name: 'Shipwright', giver: 'The End Ship',
      steps: [{ t: 'mark', id: 'endship', txt: 'Find the End Ship.' }, { t: 'act', id: 'shulker', n: 5, txt: 'Open 5 shulker boxes.' }, { t: 'give', item: 'chorus', n: 32, txt: 'Stock the hold with 32 chorus fruit.' }],
      reward: { dust: 40, items: { void_pearl: 1 } } },
    { id: 'q_hush', name: 'Silent Steps', giver: 'The Hermit',
      steps: [{ t: 'mark', id: 'shrieker', txt: 'Find the Sculk Shrieker.' }, { t: 'act', id: 'muffle', n: 3, txt: 'Muffle the shrieker 3 times.' }, { t: 'give', item: 'sculk', n: 32, txt: 'Bring back 32 sculk.' }],
      reward: { dust: 50, items: { echo: 1 } } },
    { id: 'q_deep', name: 'Into the Deep Dark', giver: 'The Hermit',
      steps: [{ t: 'mark', id: 'city', txt: 'Reach the Ancient City.' }, { t: 'stat', id: 'g:notes:best', n: 12, txt: 'Play a 12 note melody back.' }, { t: 'stat', id: 'g:lamps:w', n: 10, txt: 'Solve 10 redstone boards.' }],
      reward: { dust: 40, lore: 'l_deep' } },
  ];

  /* Lore pages. src says where each one comes from: an encounter, a mission, or fishing ('fish:2' = the second page the lake gives). */
  const LORE = [
    { id: 'l_lake',    title: 'A Rod on the Shore',    src: 'act:enc_lake',    text: 'The rod is old but the line is good. Scratched into the handle: "The fish here never sleep. Neither do I."' },
    { id: 'l_hermit',  title: 'The Hermit Talks',      src: 'quest:q_tools',   text: 'He dug this mine before you were born. He says the deeper you go, the more the stone remembers. He will not say what it remembers.' },
    { id: 'l_fish',    title: 'A Wet Letter',          src: 'quest:q_fish',    text: 'Found in a cod. "If you are reading this, the lake gave it back. It gives everything back, in the end."' },
    { id: 'l_page1',   title: 'Torn Page, One',        src: 'fish:1',          text: 'Day 3. Found iron. Found more iron. Lost my pickaxe in the lake. The lake did not give it back.' },
    { id: 'l_page2',   title: 'Torn Page, Two',        src: 'fish:2',          text: 'Day 40. There is someone else down here. I see torches I did not place.' },
    { id: 'l_page3',   title: 'Torn Page, Three',      src: 'fish:3',          text: 'Day 112. The torches are gone. The tunnels are two by one now. I did not dig them like that.' },
    { id: 'l_dungeon', title: 'The Spawner Cage',      src: 'act:enc_dungeon', text: 'The cage spins with nothing inside. Under the chest, a note: "Do not say his name down here. He listens for it."' },
    { id: 'l_sign',    title: 'Removed',               src: 'quest:q_sign',    text: 'Every patch note says the same thing. Removed. Removed. Removed. And still the torches keep moving.' },
    { id: 'l_temple',  title: 'Temple Wiring',         src: 'act:enc_temple',  text: 'Whoever built the lamp puzzle used repeaters nobody has invented yet. The levers are warm.' },
    { id: 'l_hut',     title: 'Cauldron Notes',        src: 'act:enc_hut',     text: 'Four ingredients. Order matters. The stand glows gold for right, grey for close. "She always got it in three," the notes say.' },
    { id: 'l_jerry',   title: 'Jerry\'s Island',       src: 'quest:q_jerry',   text: 'Jerry has been on every island. He has seen every minion, every bazaar crash, every mayor. He still pays no rent.' },
    { id: 'l_geode',   title: 'Crystal Song',          src: 'act:enc_geode',   text: 'Each crystal hums one note. Together they play something old. You have heard it before, on a loading screen, long ago.' },
    { id: 'l_city',    title: 'The Quiet Halls',       src: 'act:enc_city',    text: 'Wool on the floors, so nobody makes a sound. Something here was built to be listened to, not looked at.' },
    { id: 'l_deep',    title: 'Below the Warden',      src: 'quest:q_deep',    text: 'The hermit stops at the city gate. "This is as far as I went," he says. "You keep going. Tell me what is down there."' },
    { id: 'l_hold',    title: 'Twelve Eyes',           src: 'act:enc_hold',    text: 'The frames are full. The portal is open. The hermit\'s torches lead right up to it, and then they stop.' },
    { id: 'l_ruin',     title: 'Half a Portal',         src: 'act:enc_ruin',     text: 'Somebody built a way out and never finished it. Their chest still has the gold they meant to bring.' },
    { id: 'l_fortress', title: 'The Piglin\'s Price',   src: 'act:enc_fortress', text: 'It will not talk, it will not fight, but hold up a gold ingot and it will always trade. Never the same thing twice.' },
    { id: 'l_endship',  title: 'Captain\'s Log',        src: 'act:enc_endship',  text: 'The ship never sailed. It was built here, in the void, by something that wanted visitors. The boxes refill.' },
    { id: 'l_shrieker', title: 'Quiet Feet',            src: 'act:enc_shrieker', text: 'Four wool on the floor and it sleeps. The hermit\'s note: "It is not guarding the treasure. It is guarding you from it."' },
  ];

  /* Achievements. s = stat, n = threshold, f = frame (t task, g goal, c challenge), i = icon,
     pre = reachable before Prestige 1 (kept when a guest links). Ids are permanent. */
  const A = (id, name, desc, ap, s, n, f, i, pre) => ({ id, name, desc, ap, s, n, f, i, pre: !!pre });
  const ACH = [
    A('br0', 'Stone Age', 'Break a block.', 5, 'breaks', 1, 't', 'ore_stone', 1),
    A('br1', 'Quarry Worker', 'Break 500 blocks.', 5, 'breaks', 500, 't', 'ore_coal', 1),
    A('br2', 'Strip Miner', 'Break 5,000 blocks.', 10, 'breaks', 5000, 't', 'ore_iron'),
    A('br3', 'Dwarven Mines Regular', 'Break 25,000 blocks.', 15, 'breaks', 25000, 'g', 'ore_gold'),
    A('br4', 'Crystal Hollows Lifer', 'Break 150,000 blocks.', 20, 'breaks', 150000, 'g', 'ore_diamond'),
    A('br5', 'Never Dig Straight Down', 'Break 300,000 blocks.', 30, 'breaks', 300000, 'c', 'ore_emerald'),
    A('br6', 'Bedrock Bound', 'Break 1,000,000 blocks.', 40, 'breaks', 1e6, 'c', 'ore_bedrock'),
    A('bed0', 'BED DESTRUCTION', 'Break your bed.', 5, 'bed', 1, 't', 'bed', 1),
    A('bed1', 'Bed Wars Veteran', 'Break your bed 10 times.', 10, 'bed', 10, 't', 'bed', 1),
    A('bed2', 'FINAL KILL', 'Break your bed 100 times.', 15, 'bed', 100, 'g', 'bedx'),
    A('li0', 'Pocket Change', 'Earn 10,000 ore in total.', 5, 'all', 1e4, 't', 'i_xp', 1),
    A('li1', 'Bazaar Flipper', 'Earn 10 million ore in total.', 5, 'all', 1e7, 't', 'i_xp'),
    A('li2', 'Stonks', 'Earn 10 billion ore in total.', 10, 'all', 1e10, 't', 'i_xp'),
    A('li3', 'Auction House Shark', 'Earn 10 trillion ore in total.', 15, 'all', 1e13, 'g', 'i_xp'),
    A('li4', 'Billionaire', 'Earn 1e16 ore in total.', 20, 'all', 1e16, 'g', 'i_xp'),
    A('li5', 'Old Money', 'Earn 1e20 ore in total.', 25, 'all', 1e20, 'g', 'i_xp'),
    A('li6', 'Dragon Hoard', 'Earn 1e25 ore in total.', 30, 'all', 1e25, 'c', 'i_xp'),
    A('li7', 'Server Owner', 'Earn 1e30 ore in total.', 35, 'all', 1e30, 'c', 'i_xp'),
    A('li8', 'Beyond Numbers', 'Earn 1e36 ore in total.', 40, 'all', 1e36, 'c', 'i_xp'),
    A('cl0', 'Warming Up', 'Swing the pickaxe 500 times.', 5, 'clicks', 500, 't', 'fk_wood', 1),
    A('cl1', 'Butterfly Clicker', 'Swing the pickaxe 10,000 times.', 10, 'clicks', 1e4, 't', 'fk_stone'),
    A('cl2', 'Jitter Click Legend', 'Swing the pickaxe 100,000 times.', 20, 'clicks', 1e5, 'g', 'fk_iron'),
    A('cl3', 'Carpal Tunnel', 'Swing the pickaxe 500,000 times.', 30, 'clicks', 5e5, 'c', 'fk_diamond'),
    A('pr0', 'Reborn', 'Reach prestige 1.', 10, 'pres', 1, 't', 'i_star'),
    A('pr1', 'Second Wind', 'Reach prestige 2.', 10, 'pres', 2, 't', 'i_star'),
    A('pr2', 'We Need to Go Deeper', 'Reach prestige 4 and open the Nether.', 15, 'pres', 4, 'g', 'ore_quartz'),
    A('pr3', 'The End?', 'Reach prestige 8 and open the End.', 20, 'pres', 8, 'g', 'ore_chorus'),
    A('pr4', 'Sneak 100', 'Reach prestige 13 and open the Deep Dark.', 25, 'pres', 13, 'g', 'ore_sculk'),
    A('pr5', 'Twenty Lives', 'Reach prestige 20.', 30, 'pres', 20, 'c', 'i_star'),
    A('pr6', 'Thirty Lives', 'Reach prestige 30.', 35, 'pres', 30, 'c', 'i_star'),
    A('pr7', 'Forty Lives', 'Reach prestige 40.', 50, 'pres', 40, 'c', 'i_star'),
    A('xr0', 'Back From the Raid', 'Complete a raid.', 5, 'xn', 1, 't', 'i_compass', 1),
    A('xr1', 'Seasoned Raider', 'Complete 25 raids.', 10, 'xn', 25, 't', 'i_compass'),
    A('xr2', 'Raid Boss', 'Complete 150 raids.', 20, 'xn', 150, 'g', 'i_compass'),
    A('xrush', 'Survive the Rush', 'Win the two hour Bed Wars Rush.', 20, 'xw:rush', 1, 'c', 'bed'),
    A('xrush10', 'Bed Wars Legend', 'Win the Bed Wars Rush 10 times.', 40, 'xw:rush', 10, 'c', 'bed'),
    A('av1', 'Adventure Time', 'Finish an adventure.', 5, 'advs', 1, 't', 'mk_lake'),
    A('av10', 'Seasoned Explorer', 'Finish 10 adventures.', 15, 'advs', 10, 'g', 'mk_dungeon'),
    A('av50', 'Cartographer', 'Finish 50 adventures.', 40, 'advs', 50, 'c', 'it_map_scrap'),
    A('avdeep', 'Into the Deep Dark', 'Come back from the Deep Dark Expedition.', 30, 'adv:a_deep', 1, 'c', 'bg_deep'),
    A('rl1', 'Relic Hunter', 'Make a relic.', 5, 'rl', 1, 't', 'it_ancient_coin'),
    A('rl5', 'Collector', 'Make 5 relics.', 15, 'rl', 5, 'g', 'it_ancient_coin'),
    A('rlall', 'Museum Curator', 'Make every relic.', 40, 'rlall', 1, 'c', 'it_void_pearl'),
    A('xdragon', 'Free the End', 'Win the eight hour Ender Dragon Hunt.', 25, 'xw:dragon', 1, 'c', 'ore_dragon'),
    A('bif1', 'Overcharged', 'Get an Ore Burst while a Frenzy is running.', 15, 'bif', 1, 'g', 'i_burst'),
    A('ju0', 'Hi Jerry', 'Catch Golden Jerry.', 5, 'jerry', 1, 't', 'jerry', 1),
    A('ju1', 'Jerry\'s Workshop Regular', 'Catch Golden Jerry 50 times.', 10, 'jerry', 50, 't', 'jerry'),
    A('ju2', 'Mayor Jerry\'s Favourite', 'Catch Golden Jerry 300 times.', 20, 'jerry', 300, 'g', 'jerry'),
    A('ju3', 'Jerry\'s Best Friend', 'Catch Golden Jerry 1,000 times.', 35, 'jerry', 1000, 'c', 'jerry'),
    A('cr0', 'First Crate', 'Open a crate.', 5, 'opened', 1, 't', 'chest', 1),
    A('cr1', 'Crate Collector', 'Open 50 crates.', 10, 'opened', 50, 't', 'chest'),
    A('cr2', 'Crate Addict', 'Open 300 crates.', 20, 'opened', 300, 'g', 'chest'),
    A('cr3', 'Gacha Brain', 'Open 1,500 crates.', 30, 'opened', 1500, 'c', 'chest'),
    A('g0_0', 'Hired: Wooden Pickaxe', 'Own a Wooden Pickaxe.', 5, 'g0', 1, 't', 'pick', 1),
  ];
  GENS.forEach((g, i) => {
    ACH.push(A('g' + i + '_1', g.name + ' x25', 'Own 25 ' + g.name + 's.', 5, 'g' + i, 25, 't', ['pick', 'vill', 'cart', 'golem', 'tnt', 'beacon', 'wither', 'build', 'ender', 'warden', 'portal', 'forge', 'island', 'net'][i], i < 3));
    ACH.push(A('g' + i + '_2', g.name + ' x100', 'Own 100 ' + g.name + 's.', 10, 'g' + i, 100, i < 10 ? 't' : 'g', ['pick', 'vill', 'cart', 'golem', 'tnt', 'beacon', 'wither', 'build', 'ender', 'warden', 'portal', 'forge', 'island', 'net'][i]));
  });
  ACH.push(A('gall25', 'Full Set', 'Own 25 of every generator at once.', 30, 'gmin', 25, 'c', 'i_anvil'));
  ACH.push(A('gall100', 'Monopoly', 'Own 100 of every generator at once.', 50, 'gmin', 100, 'c', 'i_anvil'));
  /* overworld ores ask for a pile (about 2,500 breaks each); deeper ores ask for one */
  const ORE_GOAL = { stone: [1000, 'Stone Cold'], coal: [500, 'Coal Miner'], iron: [250, 'Acquire Hardware'], gold: [100, 'Gold Rush'],
    redstone: [64, 'Redstone Engineer'], lapis: [32, 'Feeling Blue'], diamond: [16, 'Shiny!'], emerald: [4, 'Village Wealth'] };
  ORES.forEach((o, i) => {
    if (o.id === 'bedrock') return;
    const g = ORE_GOAL[o.id] || [1, 'Found ' + o.name];
    ACH.push(A('o_' + o.id, g[1], g[0] > 1 ? 'Mine ' + g[0].toLocaleString('en-US') + ' ' + o.name + '.' : 'Mine ' + o.name + '.', i < 4 ? 5 : (i < 8 ? 10 : 20), 'ore:' + o.id, g[0], i < 8 ? 't' : 'g', 'ore_' + o.id, o.tier === 0 && i < 7));
  });
  ACH.push(A('o_bedrock2', 'Survival Mode? Never Heard of It', 'Mine bedrock before it sinks.', 25, 'ore:bedrock', 1, 'g', 'ore_bedrock'));
  ACH.push(A('o_bedrock10', 'Bedrock Breaker', 'Mine bedrock 10 times.', 40, 'ore:bedrock', 10, 'c', 'ore_bedrock'));
  [['pk1', 'Getting an Upgrade', 5, 't'], ['pk2', 'Isn\'t It Iron Pick', 5, 't'], ['pk3', 'Golden Touch', 10, 't'], ['pk4', 'Diamonds!', 10, 't'],
   ['pk5', 'Serious Dedication', 15, 'g'], ['pk6', 'Drill Sergeant', 20, 'g'], ['pk7', 'Divan\'s Heir', 40, 'c']].forEach(([id, name, ap, f], k) => {
    const fr = FORGE[k + 1]; ACH.push(A(id, name, 'Forge a ' + fr.name + '.', ap, 'pk', k + 1, f, 'fk_' + fr.id, k + 1 <= 4));
  });
  ACH.push(
    A('so0', 'Perfect Fit', 'Find a perfect socket match.', 5, 'known', 1, 't', 'i_slot', 1),
    A('so1', 'Matchmaker', 'Find 5 perfect socket matches.', 10, 'known', 5, 't', 'i_slot'),
    A('so2', 'Logic Grid', 'Find 10 perfect socket matches.', 15, 'known', 10, 'g', 'i_slot'),
    A('so3', 'Every Lock Has a Key', 'Find all 14 perfect socket matches.', 30, 'known', 14, 'c', 'i_slot'),
    A('sh0', 'Minesweeper', 'Clear a mineshaft without a creeper going off.', 5, 'g:shaft:w', 1, 't', 'tnt', 1),
    A('sh1', 'Shaft Foreman', 'Clear 10 mineshafts.', 15, 'g:shaft:w', 10, 'g', 'tnt'),
    A('sh2', 'Glacite Veteran', 'Clear 50 mineshafts.', 30, 'g:shaft:w', 50, 'c', 'tnt'),
    A('shnf', 'Who Needs Flags', 'Clear a mineshaft without placing a single flag.', 20, 'g:shaft:x', 1, 'c', 'creeper'),
    A('quarry', 'Quarry', 'Clear the biggest mineshaft there is.', 30, 'g:shaft:big', 1, 'c', 'tnt'),
    A('ench1', 'Enchanting Table', 'Apply an enchantment.', 5, 'ench', 1, 't', 'i_book', 1),
    A('ench10', 'Max Level', 'Reach level 10 on any enchantment.', 15, 'enchmax', 10, 'g', 'i_book'),
    A('ench20', 'Maxed Out', 'Reach level 20 on any enchantment.', 30, 'enchmax', 20, 'c', 'i_book'),
    A('charm1', 'Trinket', 'Find a charm.', 10, 'charms', 1, 't', 'i_charm'),
    A('charm5', 'Lucky Pockets', 'Find 5 different charms.', 15, 'charms', 5, 'g', 'i_charm'),
    A('charmall', 'Collector', 'Find every charm. The last ones are rare.', 40, 'charms', CHARMS.length, 'c', 'i_charm'),
    A('ups10', 'Upgrade Addict', 'Buy 10 upgrades.', 10, 'ups', 10, 't', 'i_xp'),
    A('ups30', 'Tinkerer', 'Buy 30 upgrades.', 20, 'ups', 30, 'g', 'i_xp'),
    A('ups56', 'Fully Upgraded', 'Buy every upgrade in one run.', 40, 'ups', UPS.length, 'c', 'i_xp'),
    A('syn', 'Combo!', 'Light up 3 synergies at once.', 10, 'syn', 3, 't', 'i_burst', 1),
    A('syn6', 'Perfect Chain', 'Light up 6 synergies.', 20, 'syn', 6, 'g', 'i_burst'),
    A('syn12', 'Grand Design', 'Light up all 12 synergies.', 25, 'syn', 12, 'g', 'i_burst'),
    A('synall', 'Clockwork', 'Light all 12 synergies with every socket a perfect fit.', 50, 'perfect', 1, 'c', 'i_burst'),
    /* the world */
    A('mk_lake', 'Still Waters', 'Find the Underground Lake.', 5, 'mark:lake', 1, 't', 'i_rod', 1),
    A('mk_dungeon', 'Monster Spawner', 'Find a Dungeon.', 10, 'mark:dungeon', 1, 't', 'creeper'),
    A('mk_temple', 'Temple Run', 'Find the Jungle Temple.', 10, 'mark:temple', 1, 't', 'i_lamp'),
    A('mk_hut', 'Something in the Swamp', 'Find the Swamp Hut Cellar.', 15, 'mark:hut', 1, 'g', 'i_potion'),
    A('mk_geode', 'Hidden Gem', 'Find the Amethyst Geode.', 15, 'mark:geode', 1, 'g', 'i_note'),
    A('mk_city', 'Shh', 'Reach the Ancient City.', 25, 'mark:city', 1, 'c', 'ore_sculk'),
    A('mk_hold', 'Eye Spy', 'Reach the Stronghold.', 30, 'mark:hold', 1, 'c', 'i_eye'),
    A('mk_ruin', 'Half Built', 'Find the Ruined Portal.', 10, 'mark:ruin', 1, 't', 'mk_ruin'),
    A('mk_fortress', 'A Terrible Fortress', 'Find the Nether Fortress.', 15, 'mark:fortress', 1, 'g', 'mk_fortress'),
    A('mk_endship', 'Ship Ahoy', 'Find the End Ship.', 20, 'mark:endship', 1, 'g', 'mk_endship'),
    A('mk_shrieker', 'Hush', 'Find the Sculk Shrieker.', 25, 'mark:shrieker', 1, 'c', 'mk_shrieker'),
    A('barter25', 'Oh Shiny', 'Barter with the piglin 25 times.', 15, 'uses:barter', 25, 'g', 'it_gold_ingot'),
    A('shulker10', 'Box Hoarder', 'Open 10 shulker boxes on the End Ship.', 15, 'uses:shulker', 10, 'g', 'mk_endship'),
    A('muffle5', 'Sneaky', 'Muffle the shrieker 5 times.', 20, 'uses:muffle', 5, 'c', 'it_wool'),
    A('shL1', 'Room to Dig', 'Widen the mineshaft.', 5, 'shL', 1, 't', 'tnt'),
    A('sil1', 'Whack', 'Play a round of Silverfish.', 5, 'g:silver:b', 1, 't', 'silverfish'),
    A('sil25', 'Exterminator', 'Score 25 in one round of Silverfish.', 15, 'g:silver:best', 25, 'g', 'silverfish'),
    A('silx5', 'Not One Got Away', 'Hit 85% of the silverfish in a round, 5 times.', 25, 'g:silver:x', 5, 'c', 'silverfish'),
    A('om1', 'Good Memory', 'Finish a round of Ore Memory.', 5, 'g:pairs:w', 1, 't', 'mk_ruin'),
    A('omx', 'Photographic', 'Finish Ore Memory in 10 turns or fewer.', 15, 'g:pairs:x', 1, 'g', 'mk_ruin'),
    A('omx10', 'Never Forget', 'Finish Ore Memory in 10 turns or fewer, 10 times.', 25, 'g:pairs:x', 10, 'c', 'mk_ruin'),
    A('q10', 'Odd Jobs', 'Finish 10 missions.', 20, 'quests', 10, 'g', 'i_book'),
    A('shL3', 'Grand Excavation', 'Build the Grand Shaft.', 20, 'shL', 3, 'g', 'tnt'),
    A('cf0', 'Benchmarking', 'Craft a Crafting Table.', 5, 'made:crafting_table', 1, 't', 'i_table', 1),
    A('cf1', 'Hot Topic', 'Build a Furnace.', 5, 'made:furnace', 1, 't', 'i_furnace', 1),
    A('cf2', 'Shear Genius', 'Craft a pair of Shears.', 5, 'made:shears', 1, 't', 'i_shears', 1),
    A('cfall', 'Master Crafter', 'Craft every recipe in the book.', 25, 'madeall', 1, 'c', 'i_table'),
    A('eat1', 'Apple a Day', 'Eat a Golden Apple.', 5, 'uses:eat_golden', 1, 't', 'i_gapple'),
    A('sheep1', 'Sheep Shearer', 'Shear a sheep.', 5, 'uses:shear_sheep', 1, 't', 'i_wool'),
    A('sheep50', 'Wool Merchant', 'Shear sheep 50 times.', 15, 'uses:shear_sheep', 50, 'g', 'i_wool'),
    A('fi0', 'Gone Fishing', 'Bank a fishing trip.', 5, 'g:fish:b', 1, 't', 'i_rod'),
    A('fi1', 'Lake Regular', 'Bank 50 fishing trips.', 15, 'g:fish:b', 50, 'g', 'i_fish'),
    A('fiall', 'Angler', 'Catch every kind of fish.', 25, 'fishtypes', FISH.length, 'c', 'i_fish'),
    A('rs0', 'Redstone Engineer', 'Solve a redstone board.', 5, 'g:lamps:w', 1, 't', 'i_lamp'),
    A('rspar', 'Par for the Course', 'Solve a redstone board in par or better.', 15, 'g:lamps:x', 1, 'g', 'i_lamp'),
    A('rs25', 'Lamp Lighter', 'Solve 25 redstone boards.', 25, 'g:lamps:w', 25, 'c', 'i_lamp'),
    A('bw0', 'Local Brewery', 'Brew a potion.', 5, 'g:brew:w', 1, 't', 'i_potion'),
    A('bw3', 'She Always Got It in Three', 'Brew a potion in 3 tries or fewer.', 25, 'g:brew:x', 1, 'c', 'i_potion'),
    A('bw20', 'Potion Master', 'Brew 20 potions.', 15, 'g:brew:w', 20, 'g', 'i_potion'),
    A('nb4', 'Note Block Rookie', 'Play a 4 note melody back.', 5, 'g:notes:best', 4, 't', 'i_note'),
    A('nb8', 'Good Ear', 'Play an 8 note melody back.', 10, 'g:notes:best', 8, 'g', 'i_note'),
    A('nb16', 'Perfect Pitch', 'Play the whole 16 note melody back.', 30, 'g:notes:best', 16, 'c', 'i_note'),
    A('lore1', 'Bookworm', 'Find a lore page.', 5, 'lore', 1, 't', 'i_page'),
    A('loreall', 'The Whole Story', 'Find every lore page.', 40, 'lore', LORE.length, 'c', 'i_page'),
    A('q1', 'Odd Jobs', 'Finish a mission.', 5, 'quests', 1, 't', 'i_sign'),
    A('qall', 'Questline Complete', 'Finish every mission.', 30, 'quests', QUESTS.length, 'c', 'i_sign'),
  );

  /* Removed achievements keep their AP for whoever earned them: { id, name, ap }. */
  const RETIRED = [];
  /* Renamed ids: old id -> new id, by list. */
  const ALIAS = { ach: {}, ups: {}, charms: {}, skins: {}, items: {}, eggs: {}, karma: {} };

  /* Fun achievements in plain sight. The hidden ones live, encrypted, in idle-secrets.js. pres: the village gains
     something new at that prestige (the campfire, bats, the cat, fireflies), so the egg waits for it. */
  const EGGS = [
    { id: 'moon',      name: 'Moon Watcher',       desc: 'Click the moon.',               ap: 5, easy: true },
    { id: 'lunar',     name: 'Lunar Cycle',        desc: 'Click through all 8 moon phases.', ap: 5, easy: true },
    { id: 'grass',     name: 'Touch Grass',        desc: 'Click the grass. Finally.',     ap: 5, easy: true },
    { id: 'tree',      name: 'Getting Wood',       desc: 'Punch a tree.',                 ap: 5, easy: true },
    { id: 'cloud',     name: 'Head in the Clouds', desc: 'Click a cloud.',                ap: 5, easy: true },
    { id: 'cabin',     name: 'Home Sweet Home',    desc: 'Knock on the cabin.',           ap: 5, easy: true },
    { id: 'sheep',     name: 'Baa',                desc: 'Pet a sheep.',                  ap: 5, easy: true },
    { id: 'gg',        name: 'Good Game',          desc: 'Type gg.',                      ap: 5, easy: true },
    { id: 'ez',        name: 'Wait, That Is Not What I Typed', desc: 'Type ez.',          ap: 5, easy: true },
    { id: 'f3',        name: 'Debug Screen',       desc: 'Press F3.',                     ap: 5, easy: true },
    { id: 'hotbar',    name: 'Hotbar Hero',        desc: 'Switch tabs with the number keys.', ap: 5, easy: true },
    { id: 'dressed',   name: 'Dressed to Mine',    desc: 'Change your pickaxe skin.',     ap: 5, easy: true },
    { id: 'night',     name: 'Night Owl',          desc: 'Mine between midnight and 5 AM.', ap: 5, easy: true },
    { id: 'soclose',   name: 'So Close',           desc: 'Let a bedrock block sink back into the void.', ap: 5, easy: true },
    { id: 'boom',      name: 'Creeper? Aw Man',    desc: 'Set off a creeper in the mineshaft.', ap: 5, easy: true },
    { id: 'cat',       name: 'Here, Kitty',        desc: 'Pet the cat by the campfire.',   ap: 5, easy: true, pres: 3 },
    { id: 'chicken',   name: 'Why Did It Cross',   desc: 'Click the chicken.',            ap: 5, easy: true },
    { id: 'bat',       name: 'Batty',              desc: 'Click a bat in the mine.',      ap: 5, easy: true, pres: 2 },
    { id: 'campfire',  name: 'Campfire Stories',   desc: 'Sit by the campfire.',          ap: 5, easy: true, pres: 1 },
    { id: 'bamboozled', name: 'Baaamboozled',      desc: 'Click one sheep 50 times before it walks off the screen.', ap: 10, easy: true },
    { id: 'bamboozled2', name: 'Baaaaamboozled', desc: 'Click one sheep 100 times before it walks off the screen.', ap: 15, easy: true },
    { id: 'aim',       name: 'Aim Training',       desc: 'Click one bat 10 times before it flies off the screen.',   ap: 10, easy: true, pres: 2 },
    { id: 'firefly',   name: 'Glow Catcher',       desc: 'Catch a firefly at night.',     ap: 5, easy: true, pres: 5 },
  ];

  const JERRY = [
    'Hi! I live on your island. Rent free.', 'Mayor Jerry here. Perkpocalypse is coming.', 'Did you check the Bazaar first?',
    'Never dig straight down. Unless I am watching.', 'Watchdog says hi. Watchdog is not me.', 'King Yolkar wants his goblin eggs back.',
    'A Golden Goblin ran past. It was me.', 'Have you heard of Mithril Powder? Me neither.', 'Gift from Jerry\'s Workshop. Open it in December.',
    'The walls have fallen!', 'Your bed was destroyed. Just kidding. Or am I?', 'gg ez. Wait, that is not what I typed!',
    'I am not AFK, I am idle. Big difference.', 'Stonks only go up. Like this number.', 'Bedrock can be mined here. Allegedly.',
    'Technoblade never dies.', 'Rank up to MVP++ and I still would not share.', 'One more prestige. Just one.', 'Hrmm. Wrong villager.',
    'Commissions done? Go see the Emissary.',
  ];
  /* Hypixel swaps "ez" for lines like these. */
  const EZ = [
    'Wait... This isn\'t what I typed!', 'Anyone else really like Rick Astley?', 'Hey helper, how play game?',
    'Please go easy on me, this is my first game!', 'Why can\'t the Ender Dragon read a book? Because he always starts at the End.',
    'Your clicks per second are godly. :O', 'When nothing is going right, go left.', 'I like long walks on the beach and playing Hypixel',
  ];
  const SPLASH = [
    'Also try Terraria!', 'Exploding creepers!', 'That\'s no moon!', 'Never dig straight down!', 'Bedrock is breakable here!',
    '/l to escape!', 'Watchdog approved!', 'Powder grinding simulator!', 'Press 1 to 9 like a hotbar!', 'Touch grass, it\'s an achievement!',
    'Contains Jerry!', 'FINAL KILL!', 'The walls have fallen!', 'Bazaar crash incoming!', 'Made of blocks!', 'Number go up!',
    'Butterfly clicking not required!', 'Now with minesweeper!', '100% Herobrine free!', '/killdante', 'Now with fishing!', 'Ask the Hermit!',
  ];

  return { DAILY, ORES, BEDROCK_MUL, BEDROCK_BLOCKS, RAID_FLAT, GENS, GROWTH, MILESTONES, FORGE, EFF_BP, SOCK, SHAFT, UPS, SYN, SET, EXPS, ENCH, ENCH_GROWTH, CRATE, CHARMS, SKINS, TRAILS, KARMA, PRESTIGE, RULES,
    ITEMS, RECIPES, ACTS, LOOT, FISH, MARKS, GAMES, ADVS, RELICS, TRIALS, TRIAL_LATE, QUESTS, LORE, ACH, RETIRED, ALIAS, EGGS, JERRY, EZ, SPLASH };
});