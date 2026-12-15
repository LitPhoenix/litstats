/* Lit Mines: content tables. Pure data, shared by the page and the server checks. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IdleData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Ores. v = value multiplier on a break, w = drop weight, tier: 0 overworld, 1 nether, 2 end, 3 deep dark.
     hard = hits it takes with a breaking power of 1 (a better pickaxe divides it).
     Bedrock is special: it shows up rarely, pays out like nothing else and sinks back into the void after `timed` seconds. */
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
    { id: 'bedrock',  name: 'Bedrock',        v: 0,       w: 0.4,  tier: 0, hard: 400, timed: 10, c: ['#2a2a2a', '#5a5a5a', '#0e0e0e'] },
  ];
  /* Bedrock pays this many times the best ore you can currently find. */
  const BEDROCK_MUL = 50;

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

  /* The mineshaft: a minesweeper board. Dig the safe cells for ore, flag the creepers. One every `every` seconds. */
  const SHAFT = { size: 7, creepers: 8, every: 20 * 60, clearBonus: 0.5, flat: 0.55 };

  /* Upgrades: one-time buys, paid in ore. */
  const UPS = [];
  GENS.forEach((g, i) => {
    UPS.push({ id: 'g' + i + 'a', name: g.name + ' I', cost: g.cost * 12, gen: i, mul: 2, need: 5, desc: g.name + ' makes double.' });
    UPS.push({ id: 'g' + i + 'b', name: g.name + ' II', cost: g.cost * 400, gen: i, mul: 3, need: 25, desc: g.name + ' makes triple.' });
    UPS.push({ id: 'g' + i + 'c', name: g.name + ' III', cost: g.cost * 2e4, gen: i, mul: 4, need: 100, desc: g.name + ' makes 4x.' });
    UPS.push({ id: 'g' + i + 'd', name: g.name + ' IV', cost: g.cost * 1e6, gen: i, mul: 5, need: 200, desc: g.name + ' makes 5x.' });
  });

  /* Synergies (the Balatro part): src owners boost dst. +per for every owner of src. Both need 1+ to light up. */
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
  const ENCH_GROWTH = 1.6;

  /* Charms: permanent small perks, found in crates. */
  const CHARMS = [
    { id: 'clover', name: 'Lucky Clover',    all: 1.05, desc: '+5% income.' },
    { id: 'apple',  name: 'Golden Apple',    all: 1.08, desc: '+8% income.' },
    { id: 'ring',   name: 'Emerald Ring',    click: 1.25, desc: '+25% click value.' },
    { id: 'comp',   name: 'Broken Compass',  crate: 1.25, desc: '+25% crate chance.' },
    { id: 'clock',  name: 'Pocket Clock',    off: 1.15, desc: '+15% offline income.' },
    { id: 'totem',  name: 'Totem of Undying', all: 1.12, desc: '+12% income.' },
    { id: 'eye',    name: 'Eye of Ender',    all: 1.1, desc: '+10% income.' },
    { id: 'heart',  name: 'Heart of the Sea', click: 1.5, desc: '+50% click value.' },
    { id: 'trident', name: 'Trident',        crate: 1.25, desc: '+25% crate chance.' },
    { id: 'glass',  name: 'Hourglass',       off: 1.2, desc: '+20% offline income.' },
  ];

  /* Skins for the pickaxe, found in crates; members get the extra ones. */
  const SKINS = [
    { id: 'default', name: 'Plain',        free: true,  c: ['#8b5a2b', '#c9c9c9'] },
    { id: 'ember',   name: 'Ember Pick',   free: false, member: true, c: ['#4a1a0a', '#ff7a1a'] },
    { id: 'phoenix', name: 'Phoenix Pick', free: false, member: true, c: ['#7a1f10', '#ffd24a'] },
    { id: 'amethyst', name: 'Amethyst',    free: false, c: ['#5a2a8a', '#d9a3ff'] },
    { id: 'prism',   name: 'Prismarine',   free: false, c: ['#2a6a6a', '#8cf0e0'] },
    { id: 'obsid',   name: 'Obsidian',     free: false, c: ['#1a1226', '#6a4aa8'] },
    { id: 'lapis',   name: 'Lapis',        free: false, c: ['#1a2f80', '#5a8aff'] },
    { id: 'emerald', name: 'Emerald',      free: false, c: ['#0b8a3a', '#6dffa0'] },
    { id: 'diamondp', name: 'Diamond',     free: false, c: ['#1fa898', '#aaffff'] },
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
  ];

  /* Raids: send the crew out for a while. Odds are shown to the player; the server rolls them from the seed. */
  const EXPS = [
    { id: 'dungeon',    name: 'Catacombs Run',     mins: 5,   p: 0.75, win: 0.35, lose: 0.10, dust: 3 },
    { id: 'stronghold', name: 'Goblin Raid', mins: 30,  p: 0.60, win: 0.50, lose: 0.10, dust: 12 },
    { id: 'rush',       name: 'Bed Wars Rush',   mins: 120, p: 0.45, win: 0.80, lose: 0.15, dust: 30, crate: true },
  ];

  /* Prestige */
  const PRESTIGE = { min: 1e6, growth: 40, div: 1e3, exp: 0.25, perToken: 0.25, importCap: 5, tierAt: [0, 4, 8, 13], tiers: ['Overworld', 'Nether', 'The End', 'Deep Dark'] };

  /* Server and rules constants */
  const RULES = {
    clicksPerSec: 15, offlineCap: 4 * 3600, offlineCapMember: 12 * 3600, memberOffline: 1.1,
    crateBase: 0.012, jerryEvery: 30, frenzyMul: 7, frenzySecs: 30, burstSecs: 60, slack: 1.05,
    maxDerive: 60000,
  };

  /* Achievements. s = stat name, n = threshold. pre = reachable before Prestige 1 (kept when a guest links). */
  const ACH = [];
  function tiered(key, name, stat, list, desc, preMax) {
    const aps = [5, 5, 10, 15, 20, 25];
    list.forEach((n, i) => ACH.push({ id: key + i, name: name[i] || name[name.length - 1], desc: desc.replace('#', n.toLocaleString ? String(n) : n).replace(/ 1 (\w+)s\./, ' 1 $1.'), ap: aps[Math.min(i, 5)], s: stat, n, pre: n <= preMax }));
  }
  tiered('br', ['Stone Age', 'Quarry Worker', 'Strip Miner', 'Dwarven Mines Regular', 'Crystal Hollows Lifer', 'Never Dig Straight Down', 'Bedrock Bound'], 'breaks', [1, 100, 1e3, 1e4, 1e5, 1e6, 1e7], 'Break # blocks.', 1e3);
  ACH.push({ id: 'bed0', name: 'BED DESTRUCTION', desc: 'Break your bed.', ap: 5, s: 'bed', n: 1, pre: true });
  ACH.push({ id: 'bed1', name: 'Bed Wars Veteran', desc: 'Break your bed 10 times.', ap: 10, s: 'bed', n: 10, pre: true });
  ACH.push({ id: 'bed2', name: 'FINAL KILL', desc: 'Break your bed 100 times.', ap: 15, s: 'bed', n: 100, pre: false });
  tiered('li', ['Pocket Change', 'Bazaar Flipper', 'Stonks', 'Auction House Shark', 'Billionaire', 'Old Money', 'Dragon Hoard', 'Server Owner', 'Beyond Numbers'], 'all', [1e3, 1e6, 1e9, 1e12, 1e15, 1e18, 1e24, 1e30, 1e36], 'Earn # ore in total.', 1e6);
  tiered('cl', ['Warming Up', 'Butterfly Clicker', 'Jitter Click Legend'], 'clicks', [100, 2500, 50000], 'Swing the pickaxe # times.', 2500);
  tiered('pr', ['Reborn', 'Second Wind', 'We Need to Go Deeper', 'The End?', 'Sneak 100', 'Twenty Lives', 'Thirty Lives', 'Forty Lives'], 'pres', [1, 2, 4, 8, 13, 20, 30, 40], 'Reach prestige #.', 0);
  tiered('xr', ['Back From the Raid', 'Seasoned Raider', 'Raid Boss'], 'xn', [1, 10, 50], 'Complete # raids.', 1);
  tiered('ju', ['Hi Jerry', 'Jerry\'s Workshop Regular', 'Mayor Jerry\'s Favourite'], 'jerry', [1, 15, 100], 'Catch Golden Jerry # times.', 1);
  tiered('cr', ['First Crate', 'Crate Collector', 'Crate Addict'], 'opened', [1, 20, 100], 'Open # crates.', 1);
  GENS.forEach((g, i) => {
    [[1, 5], [25, 10], [100, 15]].forEach(([n, ap], k) =>
      ACH.push({ id: 'g' + i + '_' + k, name: k === 0 ? 'Hired: ' + g.name : (k === 1 ? g.name + ' x25' : g.name + ' x100'), desc: 'Own ' + n + ' ' + g.name + (n > 1 ? 's' : '') + '.', ap, s: 'g' + i, n, pre: i < 4 && n <= 25 }));
  });
  ORES.forEach((o, i) => {
    if (o.id === 'bedrock') return;
    ACH.push({ id: 'o_' + o.id, name: 'Found ' + o.name, desc: 'Mine ' + o.name + '.', ap: i < 4 ? 5 : (i < 8 ? 10 : 20), s: 'ore:' + o.id, n: 1, pre: o.tier === 0 && i < 7 });
  });
  FORGE.forEach((f, i) => { if (i) ACH.push({ id: 'pk' + i, name: ['', 'Getting an Upgrade', 'Isn\'t It Iron Pick', 'Golden Touch', 'Diamonds!', 'Serious Dedication', 'Drill Sergeant', 'Divan\'s Heir'][i], desc: 'Forge a ' + f.name + '.', ap: [0, 5, 5, 10, 10, 15, 20, 25][i], s: 'pk', n: i, pre: i <= 4 }); });
  tiered('so', ['Perfect Fit', 'Matchmaker', 'Logic Grid', 'Every Lock Has a Key'], 'known', [1, 4, 8, 14], 'Find # perfect socket matches.', 4);
  tiered('sh', ['Minesweeper', 'Shaft Foreman', 'Glacite Veteran'], 'shw', [1, 10, 50], 'Clear # mineshafts without a creeper going off.', 1);
  ACH.push({ id: 'o_bedrock2', name: 'Survival Mode? Never Heard of It', desc: 'Mine bedrock before it sinks.', ap: 25, s: 'ore:bedrock', n: 1, pre: false });
  ACH.push({ id: 'ench1', name: 'Enchanting Table', desc: 'Apply an enchantment.', ap: 5, s: 'ench', n: 1, pre: true });
  ACH.push({ id: 'ench10', name: 'Max Level', desc: 'Reach level 10 on any enchantment.', ap: 15, s: 'enchmax', n: 10, pre: false });
  ACH.push({ id: 'charm1', name: 'Trinket', desc: 'Find a charm.', ap: 10, s: 'charms', n: 1, pre: false });
  ACH.push({ id: 'charmall', name: 'Collector', desc: 'Find every charm.', ap: 25, s: 'charms', n: CHARMS.length, pre: false });
  ACH.push({ id: 'ups10', name: 'Upgrade Addict', desc: 'Buy 10 upgrades.', ap: 10, s: 'ups', n: 10, pre: false });
  ACH.push({ id: 'ups20', name: 'Fully Upgraded', desc: 'Buy 20 upgrades.', ap: 20, s: 'ups', n: 20, pre: false });
  ACH.push({ id: 'syn', name: 'Combo!', desc: 'Light up 3 synergies at once.', ap: 10, s: 'syn', n: 3, pre: true });
  ACH.push({ id: 'syn6', name: 'Perfect Chain', desc: 'Light up 6 synergies.', ap: 20, s: 'syn', n: 6, pre: false });
  ACH.push({ id: 'syn12', name: 'Grand Design', desc: 'Light up all 12 synergies.', ap: 25, s: 'syn', n: 12, pre: false });

  /* Easter eggs: hidden, a little AP each, proven only by the client saying so. */
  const EGGS = [
    { id: 'herobrine', name: 'Removed Herobrine',  desc: 'Type his name.',               ap: 5, hint: 'Some names should stay unspoken.' },
    { id: 'jeb',       name: 'jeb_',               desc: 'Find the rainbow sheep.',       ap: 5, hint: 'Sheep deserve a click.' },
    { id: 'notch',     name: 'Enchanted Golden Apple', desc: 'Catch the Notch apple.',     ap: 5, hint: 'It glows, rarely.' },
    { id: 'lobby',     name: 'Back to the Lobby',  desc: 'Type /l.',                      ap: 5, hint: 'Every Hypixel player knows it.' },
    { id: 'konami',    name: 'Up Up Down Down',    desc: 'Enter the Konami code in here.', ap: 5, hint: 'You did it once to get in.' },
    { id: 'creeper',   name: 'Aw Man',             desc: 'Stand still for five minutes.', ap: 5, hint: 'Something hisses when nobody moves.' },
    { id: 'techno',    name: 'Technoblade Never Dies', desc: 'Hear the tribute.',         ap: 10, hint: 'Jerry has a favourite line.' },
    { id: 'e404',      name: '404-ore',            desc: 'Find the missing texture.',     ap: 5, hint: 'Not every block loads.' },
    { id: 'splash',    name: 'Splash Text',        desc: 'Click the splash text 10 times.', ap: 5, hint: 'It keeps changing.' },
    { id: 'diamonds',  name: 'DIAMONDS!',          desc: 'Type diamonds.',                ap: 5, hint: 'What everyone shouts.' },
    { id: 'dinner',    name: 'Dinnerbone',         desc: 'Type dinnerbone.',              ap: 5, hint: 'A name that turns things upside down.' },
    /* easy ones: shown in plain sight */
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
    'Butterfly clicking not required!', 'Now with minesweeper!', '100% Herobrine free!', '/killdante',
  ];

  return { ORES, BEDROCK_MUL, GENS, GROWTH, MILESTONES, FORGE, EFF_BP, SOCK, SHAFT, UPS, SYN, SET, EXPS, ENCH, ENCH_GROWTH, CHARMS, SKINS, TRAILS, KARMA, PRESTIGE, RULES, ACH, EGGS, JERRY, EZ, SPLASH };
});
