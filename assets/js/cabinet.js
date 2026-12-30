let globalPlayerData = null;
let activeGameFilters = new Set();
let searchQuery = '';
let apChartInstance = null;
let comparisonPlayers = [];
let localAPDataCache = null;
let historicalArchiveData = {};

let isCompExcluded = localStorage.getItem('litstats_excludeComp') === 'true';
let isMultiSelect = localStorage.getItem('litstats_multiSelect') === 'true';
let isMultiExclude = localStorage.getItem('litstats_multiExclude') === 'true';
let isHighestTierOnly = localStorage.getItem('litstats_highestTier') === 'true';
let isHistoryHidden = localStorage.getItem('litstats_historyHidden') === 'true';
let isMaxesHidden = localStorage.getItem('litstats_maxesHidden') === 'true';
let isGoldApEnabled = localStorage.getItem('litstats_gold_ap') === 'true';
const DEFAULT_DENSITY = 'list';   // set to 'list' to make the streamlined list the default for new visitors
let uiDensity = localStorage.getItem('litstats_density') || DEFAULT_DENSITY;   // 'comfortable' | 'compact' | 'list'
let uiFilterStyle = localStorage.getItem('litstats_filterStyle') || 'auto';  // 'auto' (compact chips in list layout) | 'grid' | 'chips'
if (!['auto', 'grid', 'chips'].includes(uiFilterStyle)) uiFilterStyle = 'auto';
const DISPLAY_DEFAULTS = { tips: true, heroPct: true, cardAp: true, tierPct: false, chalPct: false, rarity: true };
let uiTierStyle = localStorage.getItem('litstats_tierStyle') !== 'chip' ? 'dots' : 'chip';   // List layout: numbered chip or colour dots
let displayPrefs = { ...DISPLAY_DEFAULTS };
try { Object.assign(displayPrefs, JSON.parse(localStorage.getItem('litstats_display') || '{}')); } catch (e) {}

// The three sort menus keep the visitor's choice between visits.
const SORTS_KEY = 'litstats_sorts', SORT_IDS = ['sortTiered', 'sortChallenge', 'sortRecent'];
try {
  const saved = JSON.parse(localStorage.getItem(SORTS_KEY) || '{}');
  SORT_IDS.forEach(id => { const s = document.getElementById(id); if (s && [...s.options].some(o => o.value === saved[id])) s.value = saved[id]; });
} catch (e) {}
document.addEventListener('change', e => {
  if (!SORT_IDS.includes(e.target.id)) return;
  try { localStorage.setItem(SORTS_KEY, JSON.stringify(Object.fromEntries(SORT_IDS.map(id => [id, document.getElementById(id)?.value])))); } catch (err) {}
});
let showSecretTags = localStorage.getItem('litstats_showSecret') !== 'false';
let showBrokenTags = localStorage.getItem('litstats_showBroken') !== 'false';

let progressDisplayMode = localStorage.getItem('litstats_progressMode') || 'points';
let filterLabelMode = localStorage.getItem('litstats_filterLabelMode') || 'percent';   // numbers in the game list: 'done' (925 / 970) | 'percent' | 'none'. They count progressDisplayMode
if (filterLabelMode === 'points' || filterLabelMode === 'achs') {   // the older setting held both choices in one: keep what the player had picked
  progressDisplayMode = filterLabelMode; filterLabelMode = 'done';
  localStorage.setItem('litstats_progressMode', progressDisplayMode); localStorage.setItem('litstats_filterLabelMode', filterLabelMode);
}

let isShowCompleted = localStorage.getItem('litstats_showCompleted') === 'true';
let isLegacyMode = false;

let activeMwClass = null;
let activeArcadeGame = null;
let activeTntGame = null;
let activeWoolGame = null;

const mwClassesList = ["Angel", "Arcanist", "Assassin", "Automaton", "Blaze", "Cow", "Creeper", "Dragon", "Dreadlord", "Enderman", "Golem", "Herobrine", "Hunter", "Moleman", "Phoenix", "Pigman", "Pirate", "Renegade", "Shaman", "Shark", "Sheep", "Skeleton", "Snowman", "Spider", "Squid", "Werewolf", "Zombie", "Legendary", "Other"];
const arcadeGamesList = ["Blocking Dead", "Bounty Hunters", "Creeper Attack", "Disasters", "Dragon Wars", "Dropper", "Ender Spleef", "Farm Hunt", "Football", "Galaxy Wars", "Hide and Seek", "Hole in the Wall", "Hypixel Says", "Mini Walls", "Party Games", "Pixel Painters", "Pixel Party", "Throw Out", "Zombies", "Other"];
const tntGamesList = ["Bow Spleef", "PVP Run", "TNT Run", "TNT Tag", "TNT Wizards", "Other"];
const woolGamesList = ["Capture the Wool", "Sheep Wars", "Wool Wars", "Other"];

// Display game name -> the rawStats key that holds that game's coins, for colouring coin-cost tags by affordability.
const COIN_GAME_KEY = { 'Arena Brawl': 'Arena', 'Blitz': 'HungerGames', 'Warlords': 'Battleground', 'Smash Heroes': 'SuperSmash', 'TNT Games': 'TNTGames', 'Quake': 'Quake', 'VampireZ': 'VampireZ', 'Cops and Crims': 'MCGO', 'Mega Walls': 'Walls3', 'Paintball': 'Paintball', 'Build Battle': 'BuildBattle', 'Murder Mystery': 'MurderMystery', 'Duels': 'Duels', 'SkyWars': 'SkyWars', 'Bed Wars': 'Bedwars', 'UHC': 'UHC', 'Speed UHC': 'SpeedUHC', 'Wool Games': 'WoolGames', 'TKR': 'GingerBread', 'Walls': 'Walls' };

// The searched player's current spendable shop currency for a game: coins for most, but The Pit spends gold (profile.cash).
// Lets a cost tag colour by whether the player can actually afford it.
function gameCurrency(cleanGame) {
  const rs = globalPlayerData && globalPlayerData.rawStats;
  if (!rs) return undefined;
  if (cleanGame === 'Pit' || cleanGame === 'The Pit') return rs.Pit && rs.Pit.profile ? rs.Pit.profile.cash : undefined;
  const key = COIN_GAME_KEY[cleanGame];
  return key && rs[key] ? rs[key].coins : undefined;
}

// Multi-part purchase costs: an achievement that needs several cosmetics. Each part is [name, package id, price]. The
// tag shows the REMAINING cost (parts the player does not already own, read from `pkg`), and the breakdown lists each.
const QK_PKG = ["rawStats", "Quake", "packages"];
const MULTI_COST = {
  "[Quake] Joined the dark side": { pkg: QK_PKG, parts: [["Large barrel", "barrel.large_ball", 9000], ["Polished marbled case", "case.shiny_stone_hoe", 2000], ["Black laser", "sight.black", 500000], ["Obsidian muzzle", "muzzle.obsidian", 50000]] },
  "[Quake] Love is in the air": { pkg: QK_PKG, parts: [["Star barrel", "barrel.star", 9000], ["Polished plated case", "case.shiny_gold_hoe", 14000], ["Red laser", "sight.red", 5000], ["Redstone muzzle", "muzzle.redstone", 7500]] },
  "[Quake] Going up in life": { pkg: QK_PKG, parts: [["Burst barrel", "barrel.burst", 9000], ["Reinforced case", "case.iron_hoe", 2500], ["Red laser", "sight.red", 5000]] },
  "[Quake] It's soo Shiny!": { pkg: QK_PKG, parts: [["Star barrel", "barrel.star", 9000], ["Plated case", "case.gold_hoe", 4000], ["Yellow laser", "sight.yellow", 0]] },
  "[Quake] Lookin' good!": { pkg: QK_PKG, parts: [["Star barrel", "barrel.star", 9000], ["Polished bling case", "case.shiny_diamond_hoe", 100000], ["Diamond laser", "sight.diamond", 50000], ["Prismarine muzzle", "muzzle.prismarine", 100000]] },
  "[Quake] Diamonds to you!": { pkg: QK_PKG, parts: [["Creeper barrel", "barrel.creeper", 9000], ["Bling case", "case.diamond_hoe", 7000], ["Green laser", "sight.green", 4000]] },
  "[Quake] Tubular": { pkg: QK_PKG, parts: [["Disco hat", "discohat", 75000], ["Disco chestplate", "discokit", 75000], ["Disco leggings", "disco_leggings", 75000], ["Disco boots", "disco_boots", 75000]] },
  "[Quake] My precioussss": { pkg: QK_PKG, parts: [["Large barrel", "barrel.large_ball", 9000], ["Polished marbled case", "case.shiny_stone_hoe", 2000], ["Blue laser", "sight.blue", 7000]] },
  "[Quake] Presidential!": { pkg: QK_PKG, parts: [["Large barrel", "barrel.large_ball", 9000], ["Polished bling case", "case.shiny_diamond_hoe", 100000], ["Purple laser", "sight.purple", 8000], ["Diamond muzzle", "muzzle.diamond", 9000]] },
  "[Quake] wat": { pkg: QK_PKG, parts: [["Polished bling case", "case.shiny_diamond_hoe", 100000], ["Orange laser", "sight.orange", 100000], ["Lapis muzzle", "muzzle.lapis", 25000]] },
  "[Quake] Thanks, Grandma!": { pkg: QK_PKG, parts: [["Burst barrel", "barrel.burst", 9000], ["Plated case", "case.gold_hoe", 4000], ["Emerald laser", "sight.emerald", 50000], ["Command block muzzle", "muzzle.command_block", 100000]] },
  "[Quake] I liek turtles": { pkg: QK_PKG, parts: [["Large barrel", "barrel.large_ball", 9000], ["Reinforced case", "case.iron_hoe", 2500], ["Green laser", "sight.green", 4000], ["Iron muzzle", "muzzle.iron", 8200]] },
  "[Quake] Squish": { pkg: QK_PKG, parts: [["Marbled case", "case.stone_hoe", 1000], ["Green laser", "sight.green", 4000]] },
  "[Quake] Grab it all": { pkg: QK_PKG, parts: [["Marbled case", "case.stone_hoe", 1000], ["Green laser", "sight.green", 4000], ["Melon muzzle", "muzzle.melon", 125000]] },
  "[Quake] I only use Apple sorry": { pkg: QK_PKG, parts: [["Star barrel", "barrel.star", 9000], ["Polished reinforced case", "case.shiny_iron_hoe", 200000], ["Gold laser", "sight.gold", 50000], ["Obsidian muzzle", "muzzle.obsidian", 50000]] },
  "[Quake] Bubbly, isn't it?": { pkg: QK_PKG, parts: [["Burst barrel", "barrel.burst", 9000], ["Bling case", "case.diamond_hoe", 7000], ["Blue laser", "sight.blue", 7000], ["Prismarine muzzle", "muzzle.prismarine", 100000]] },
  "[Quake] Redstoner": { pkg: QK_PKG, parts: [["Burst barrel", "barrel.burst", 9000], ["Varnished wood case", "case.shiny_wood_hoe", 2000], ["Red laser", "sight.red", 5000], ["Redstone muzzle", "muzzle.redstone", 7500]] },
  "[Quake] Show me the money!": { pkg: QK_PKG, parts: [["Polished bling case", "case.shiny_diamond_hoe", 100000]] },
  "[Quake] R. I. P.": { pkg: QK_PKG, parts: [["Large barrel", "barrel.large_ball", 9000], ["Polished bling case", "case.shiny_diamond_hoe", 100000], ["Black laser", "sight.black", 500000], ["Soul sand muzzle", "muzzle.soul_sand", 500000]] },
  "[Quake] Platinum plated": { pkg: QK_PKG, parts: [["Burst barrel", "barrel.burst", 9000], ["Polished reinforced case", "case.shiny_iron_hoe", 200000], ["Silver laser", "sight.silver", 250000], ["Iron muzzle", "muzzle.iron", 8200]] },
};

// Every Quake gun and its parts [package id, price], for the Weapon Arsenal hover (guns owned + the cheapest you're missing).
const QUAKE_GUNS = {
  "Basic Railgun": [["sight.yellow", 0]],
  "BFG": [["barrel.large_ball", 9000], ["case.shiny_stone_hoe", 2000], ["sight.blue", 7000]],
  "Bling Bling Thing": [["barrel.large_ball", 9000], ["case.shiny_diamond_hoe", 100000], ["sight.purple", 8000], ["muzzle.diamond", 9000]],
  "The Turtle": [["barrel.large_ball", 9000], ["case.iron_hoe", 2500], ["sight.green", 4000], ["muzzle.iron", 8200]],
  "Railgun of Darkness": [["barrel.large_ball", 9000], ["case.shiny_stone_hoe", 2000], ["sight.black", 500000], ["muzzle.obsidian", 50000]],
  "The Reaper": [["barrel.large_ball", 9000], ["case.shiny_diamond_hoe", 100000], ["sight.black", 500000], ["muzzle.soul_sand", 500000]],
  "Creeper Railgun": [["barrel.creeper", 9000], ["case.diamond_hoe", 7000], ["sight.green", 4000]],
  "The Snail": [["barrel.creeper", 9000], ["sight.red", 5000], ["muzzle.wood", 5000]],
  "Superior Railgun": [["barrel.burst", 9000], ["case.iron_hoe", 2500], ["sight.red", 5000]],
  "Redstoner": [["barrel.burst", 9000], ["case.shiny_wood_hoe", 2000], ["sight.red", 5000], ["muzzle.redstone", 7500]],
  "Cookie Cannon": [["barrel.burst", 9000], ["case.gold_hoe", 4000], ["sight.emerald", 50000], ["muzzle.command_block", 100000]],
  "Platinum Smelter": [["barrel.burst", 9000], ["case.shiny_iron_hoe", 200000], ["sight.silver", 250000], ["muzzle.iron", 8200]],
  "Blue Lagoon": [["barrel.burst", 9000], ["case.diamond_hoe", 7000], ["sight.blue", 7000], ["muzzle.prismarine", 100000]],
  "Hyper Beam Railgun": [["barrel.star", 9000], ["case.gold_hoe", 4000], ["sight.yellow", 0]],
  "Apple Corer": [["barrel.star", 9000], ["case.shiny_iron_hoe", 200000], ["sight.gold", 50000], ["muzzle.obsidian", 50000]],
  "Lovegun": [["barrel.star", 9000], ["case.shiny_gold_hoe", 14000], ["sight.red", 5000], ["muzzle.redstone", 7500]],
  "Fabled Railgun": [["barrel.star", 9000], ["case.shiny_diamond_hoe", 100000], ["sight.diamond", 50000], ["muzzle.prismarine", 100000]],
  "The Worm": [["case.stone_hoe", 1000], ["sight.green", 4000]],
  "The Harvester": [["case.stone_hoe", 1000], ["sight.green", 4000], ["muzzle.melon", 125000]],
  "Le Bizarre": [["case.shiny_diamond_hoe", 100000], ["sight.orange", 100000], ["muzzle.lapis", 25000]],
  "Budder Slapper": [["case.shiny_gold_hoe", 14000], ["sight.yellow", 0], ["muzzle.gold", 7500]],
};

// Dynamic single-value coin costs: an achievement whose REMAINING cost is computed from the player's live progress
// (a perk you level up, kits / classes / clips / hats you still have to buy), not a fixed set of parts. Keyed
// `[Game] Title` where Title is exactly the Hypixel achievement name; each returns { remaining, done, rows, note,
// label?, doneLabel? } from globalPlayerData. The tag shows "X left" (or the done label), or `label` when set. `rows`
// are only the things still to BUY (unowned, cheapest first); a row may carry { favor } for a Mythic Favor price.
// Targets/tiers below are taken from the live Hypixel achievements resource, not guessed.
const DYNAMIC_COST = {
  // Paintball killstreak perks (one-time, unlock level 30). Each level L costs step*L. Godfather +5k, Endurance +7.5k.
  // Full totals (level 1..30) are 2,325,000 and 3,487,500; "X left" = cost of the levels still to buy to reach 30.
  "[Paintball] Godfather": d => paintballPerkCost(d, "godfather", 5000, 30),
  "[Paintball] Endurance": d => paintballPerkCost(d, "endurance", 7500, 30),
  // Paintball hats: Hat Collector V = collect 21 hats; The Originals = Hypixel + Rezzus; Mad Hatter = any one hat.
  "[Paintball] Hat Collector": d => pbHatCollectorCost(d),
  "[Paintball] The Originals": d => purchaseGate(d, PB_PKG, [["Hypixel Hat", "vip_hypixel_hat", 75000], ["Rezzus Hat", "vip_rezzus_hat", 75000]]),
  "[Paintball] Mad Hatter":    d => pbMadHatterCost(d),
  // Paintball hat-ability achievements: each needs you to own that specific hat first (price from PB_HATS).
  "[Paintball] Now you see me":      d => purchaseGate(d, PB_PKG, [["Ender Hat", "ender_hat", 4200]]),
  "[Paintball] Explosive Death":     d => purchaseGate(d, PB_PKG, [["TNT Hat", "tnt_hat", 4200]]),
  "[Paintball] Go home, you're drunk": d => purchaseGate(d, PB_PKG, [["Drunk Hat", "drunk_hat", 4200]]),
  "[Paintball] Cheating Death":      d => purchaseGate(d, PB_PKG, [["Ghost Hat", "vip_ghost_hat", 50000]]),
  "[Paintball] Espionage":           d => purchaseGate(d, PB_PKG, [["Agent K Hat", "vip_agentk_hat", 75000]]),
  "[Paintball] Undercover Sloth":    d => purchaseGate(d, PB_PKG, [["Hypixel Hat", "vip_hypixel_hat", 75000]]),
  // Arena Brawl combat specializations (one-time): one upgrade per tree, levels 1..9 at fixed prices (full set 250,800).
  "[Arena Brawl] Melee Specialization":    d => arenaSpecCost(d, "lvl_damage"),
  "[Arena Brawl] Health Specialization":   d => arenaSpecCost(d, "lvl_health"),
  "[Arena Brawl] Energy Specialization":   d => arenaSpecCost(d, "lvl_energy"),
  "[Arena Brawl] Cooldown Specialization": d => arenaSpecCost(d, "lvl_cooldown"),
  // Arena Brawl Magical Box V = use the Magical Box 3,000 times; boxes buy in 100 / 10 / 1 bundles.
  "[Arena Brawl] Magical Box": d => arenaMagicalBoxCost(d),
  "[Arena Brawl] Runic Enhancements": d => arenaRuneUnlockCost(d),               // unlock any one rune (500 each)
  "[Arena Brawl] Disco Star": d => purchaseGate(d, ARENA_PKG, [["Disco Hat", "disco", 1000000]]),   // needs 3,000 wins + all combat upgrades first (see tip)
  "[Arena Brawl] Magical Shenanigans": d => arenaFirstBoxCost(d),                // open the Magical Box once (500)
  "[Arena Brawl] Maximum Runic Magic": d => arenaMaxRuneCost(d),                 // max any one rune (500 unlock + ladder = 296,250)
  // Blitz kit unlocks: advanced kits cost coins, ultimate kits unlock via achievements (no coins), basic kits don't count.
  "[Blitz] Kit Collector":      d => blitzKitCollectorCost(d, 20),   // Kit Collector V = 20 advanced-or-ultimate kits
  "[Blitz] Jack of All Trades": d => blitzJackCost(d),               // unlock every kit (ultimates keep their own reqs)
  // Blitz TACTICAL NUKE INCOMING = kill with the Nuke Blitz Star, which you must buy first (15,000 coins).
  "[Blitz] TACTICAL NUKE INCOMING": d => purchaseGate(d, BLITZ_PKG, [["Nuke Blitz Star", "nuke", 15000]]),
  "[Blitz] Can't Decide!":            d => blitzCantDecideCost(d, 7),
  "[Blitz] Lucky #7":                 d => blitzKitLevelCost(d, 7),
  "[Blitz] Finally":                  d => blitzKitLevelCost(d, 10),
  "[Blitz] Collector":                d => blitzLevelXKitsCost(d, 3),
  "[Blitz] Blitz Maniac":             d => blitzStarsBoughtCost(d, 10),
  "[Blitz] So Shiny":                 d => blitzPrestigeCost(d, 1, false),
  "[Blitz] Even Shinier":             d => blitzPrestigeCost(d, 2, false),
  "[Blitz] Ultimate Prestiger":       d => blitzPrestigeCost(d, 1, true),
  "[Blitz] Raised by Wolves":         d => purchaseGate(d, BLITZ_PKG, [["Wolf Tamer Kit", "wolftamer", 40000]]),
  "[Blitz] HORSEEEYYY":               d => purchaseGate(d, BLITZ_PKG, [["Horse Tamer Kit", "horsetamer", 100000]]),
  "[Blitz] Unfortunate":              d => purchaseGate(d, BLITZ_PKG, [["Roulette Blitz Star", "roulette", 10000]]),
  "[Blitz] Are you not entertained?": d => purchaseGate(d, BLITZ_PKG, [["Gladiator Blitz Star", "gladiator", 10000]]),
  "[Blitz] Experimentation":          d => purchaseGate(d, BLITZ_PKG, [["Regeneration Kill Effect", "regeneration", 5000], ["Resistance Kill Effect", "resistance", 5000], ["Rapid Fire Kill Effect", "rapid_fire", 5000], ["Level Up Kill Effect", "level_up", 5000], ["Gravedigger Kill Effect", "gravedigger", 5000]]),
  "[Blitz] #pigrider77":              d => blitzKitToLevel(d, "meatmaster", 10),   // Meatmaster X gives the pig spawn egg
  // Cops and Crims Armed and Dangerous = buy an Ammo Clip for 3 different weapons (any weapon counts).
  "[Cops and Crims] Armed and Dangerous": d => cvcArmedCost(d),
  "[Cops and Crims] umadbro?":        d => cvcEquipAny(d, "taunt_",  null,            200,   "Any Taunt"),
  "[Cops and Crims] Snazzy":          d => cvcEquipAny(d, "emblem_", "active_emblem", 50000, "Cheapest Emblem"),
  "[Cops and Crims] Rubbing It In":   d => cvcEquipAny(d, "glyph_",  "active_glyph",  50000, "Cheapest Glyph"),
  "[Cops and Crims] Stylistic":       d => cvcEquipAny(d, "scheme_", "active_scheme", 50000, "Cheapest Scheme"),
  "[Cops and Crims] Is it good now?": d => cvcGunAllUpgrades(d),   // all upgrades on the Pistol (cheapest gun to max)
  "[Cops and Crims] Better Version Of Yourself": d => cvcCharUpgradesCost(d),   // max Pocket Change + Strength Training + Bounty Hunter
  "[Cops and Crims] Grafitti King": d => cvcSprayAny(d),                        // own any spray
  "[Cops and Crims] Street Artist": d => cvcStreetArtist(d),                    // 2 sprays + 5 callouts
  "[Cops and Crims] Warfare Stylist": d => cvcArmorVariations(d),               // own 4 armor variations
  // Mega Walls Jack of all Trades V = collect 24 classes (3 defaults are free). Coins for regular classes, Mythic Favor
  // for the mythics; buy coins first, cheapest first.
  "[Mega Walls] Jack of all Trades": d => mwJackCost(d),
  "[Mega Walls] The Gatherer":                   d => mwFirstUpgrade(d, 'gather'),
  "[Mega Walls] Going to the Gym":               d => mwFirstUpgrade(d, 'skill'),
  "[Mega Walls] Save your stuff":                d => mwEnderchestFirst(d),
  "[Mega Walls] This Is Not Even My Final Form": d => mwMaxAnyNonStarter(d),
  "[Mega Walls] This is my final form!":         d => mwReachPrestige(d, 1),
  "[Mega Walls] Veteran":                        d => mwVeteranCost(d),
  "[Mega Walls] Wunderbar":                      d => mwReachPrestige(d, 3),
  "[Mega Walls] Magnate":                        d => mwReachPrestige(d, 4),
  "[Mega Walls] Completionist":                  d => mwReachPrestige(d, 5),
  "[Mega Walls] Moctezuma":                      d => mwPrestigeCount(d, 16),
  "[Mega Walls] Zombie Leader":                  d => mwMaxClass(d, 'zombie'),
  "[Mega Walls] Herobrine Super Saiyan":         d => mwMaxClass(d, 'herobrine'),
  "[Mega Walls] Skeleton Supremacy":             d => mwMaxClass(d, 'skeleton'),
  // Quake Looking Fancy: unlock any hat (cheapest 350).
  "[Quake] Looking Fancy": d => quakeFirstHat(d),
  "[Quake] Billy Talent": d => quakeBillyTalent(d),   // swap one default part for any purchased part (cheapest 1,000)
  // Seasonal achievements that gate on another game's purchase.
  "[Halloween] Howl-o-ween": d => purchaseGate(d, BLITZ_PKG, [["Wolf Tamer Kit", "wolftamer", 40000]]),   // Blitz kit
  "[Halloween] See Through": d => purchaseGate(d, PB_PKG, [["Ghost Hat", "vip_ghost_hat", 50000]]),         // Paintball hat
  // Smash Heroes: challenges gated on owning the hero, plus hero count / prestige / master skin.
  "[Smash Heroes] Tinman Challenge":       d => smashHeroGate(d, "TINMAN", "Tinman", 10000),
  "[Smash Heroes] Marauder Challenge":     d => smashHeroGate(d, "MARAUDER", "Marauder", 10000),
  "[Smash Heroes] Get Over Here!":         d => smashHeroGate(d, "MARAUDER", "Marauder", 10000),
  "[Smash Heroes] Spooderman Challenge":   d => smashHeroGate(d, "SPODERMAN", "Spooderman", 25000),
  "[Smash Heroes] Pug Challenge":          d => smashHeroGate(d, "PUG", "Pug", 25000),
  "[Smash Heroes] Cryomancer Challenge":   d => smashHeroGate(d, "FROSTY", "Cryomancer", 25000),
  "[Smash Heroes] Karakot Challenge":      d => smashHeroGate(d, "GOKU", "Karakot", 50000),
  "[Smash Heroes] Skullfire Challenge":    d => smashHeroGate(d, "SKULLFIRE", "Skullfire", 50000),
  "[Smash Heroes] Void Crawler Challenge": d => smashHeroGate(d, "DUSK_CRAWLER", "Void Crawler", 100000),
  "[Smash Heroes] Shoop Challenge":        d => smashHeroGate(d, "SHOOP_DA_WHOOP", "Shoop", 150000),
  "[Smash Heroes] Handyman":               d => smashHandyman(d),
  "[Smash Heroes] Reaching the Sky":       d => smashReachSky(d),
  "[Smash Heroes] Reaching the Stars":     d => smashReachStars(d),
  "[Smash Heroes] Young Apprentice, You are not": d => smashMasterSkin(d),
  // The Pit: a gold threshold and the per-prestige El Gato gold upgrade.
  "[Pit] Gold Magnate": d => pitGoldMagnate(d),
  "[Pit] Maximizado":   d => pitMaximizado(d),
  // TNT Games cosmetics (Grand Master also needs 150 wins per mode first, shown by its tracker and tip).
  "[TNT Games] Grand Master": d => purchaseGate(d, TNT_PKG, [["Grand Master Hat", "grand_master", 1000000]]),
  "[TNT Games] Spooky...":    d => purchaseGate(d, TNT_PKG, [["Halloween Hat", "halloween_hat", 1000]]),
  "[TNT Games] 2fancy4me":    d => tntAltEffect(d),
  "[Christmas] Winter Runner": d => purchaseGate(d, TNT_PKG, [["Winter Hat", "winter_hat", 900]]),   // a TNT Run cosmetic
  "[Build Battle] The Hat Master": d => bbHatMaster(d),
  "[Build Battle] Fancy":          d => bbFancyHat(d),
  "[Duels] Express Yourself":      d => duelsFirstGlyph(d),
  "[Speed UHC] Feels Good Man":    d => speedUhcFirstKit(d),
  "[Speed UHC] Master of Masters": d => speedUhcPrestigeMastery(d),
  // Turbo Kart Racers: win a gold trophy wearing D. Goggles (a 25,000-coin shop cosmetic).
  "[TKR] Show Off": d => ({ remaining: 25000, done: false, rows: [{ name: 'D. Goggles', price: 25000 }], ownedRows: [], note: 'Win a gold trophy wearing D. Goggles' }),
  // VampireZ / Walls perk ladders (stat is 0-indexed) and Walls starter kits.
  "[VampireZ] Robbed!":              d => perkLadderCost(d, "VampireZ", "loot_drops", VZ_LOOT_DROPS, "Loot Drops Survivor"),
  "[Walls] Conan the Barbarian":     d => perkLadderCost(d, "Walls", "berserk", WALLS_BERSERK, "Berserk"),
  "[Walls] This isn't VampireZ...":  d => perkLadderCost(d, "Walls", "vampirism", WALLS_VAMPIRISM, "Vampirism"),
  "[Walls] MOAR!!":                  d => wallsStarterKits(d, 15),
  // Warlords: reach Lv90 with any class (fully upgrade the closest); per-class tiers top out at Lv80.
  "[Warlords] Warlord":                   d => warlordMaxCost(d),
  "[Warlords] Icy Hot":                   d => warlordClassLevelCost(d, "mage", 80),
  "[Warlords] Anger Management":          d => warlordClassLevelCost(d, "warrior", 80),
  "[Warlords] Knight of Justice":         d => warlordClassLevelCost(d, "paladin", 80),
  "[Warlords] Master of the Elements":    d => warlordClassLevelCost(d, "shaman", 80),
  "[Warlords] Mad Skills, Yo!":         d => warlordUpgradeGroupCost(d, "skill", "Skill Upgrades"),
  "[Warlords] Extensive Training":    d => warlordUpgradeGroupCost(d, "combat", "Combat Upgrades"),
  "[Warlords] Giddy Up!":             d => warlordMountCost(d),
  "[Pit] Big Time":                   d => pitRenownShopCost(d),   // renown left to max the renown shop
  // UHC: profession / kit / prestige / extra-ultimate achievements (subtract what the player has already maxed).
  "[UHC] Wealthy Champion":          d => uhcWealthyChampion(d),
  "[UHC] Prestigious!":              d => uhcCheapestPrestige(d, false),
  "[UHC] Elite Prestige":            d => uhcCheapestPrestige(d, true),
  "[UHC] Kit Mastery":               d => uhcKitMastery(d),
  "[UHC] Ace Kit":                   d => uhcAceKit(d),
  "[UHC] This is only the first one": d => uhcFirstCraft(d),
  "[UHC] Treasure Hunter":           d => uhcTreasureHunter(d),
  "[UHC] Accidental Summoning":      d => uhcAccidentalSummoning(d),
  "[UHC] Dice of God":               uhcUltimate("Dice of God"),
  "[UHC] Chest of Fate":             uhcUltimate("Chest of Fate"),
  "[UHC] Death's Scythe":            uhcUltimate("Death's Scythe"),
  "[UHC] Ghost Rider":               uhcUltimate("Daredevil"),
  "[UHC] Axe of Perun":              uhcUltimate("Axe of Perun"),
  "[UHC] Deux Ex Machina":           uhcUltimate("Deus Ex Machina"),
  "[UHC] Tablets of Destiny":        uhcUltimate("Tablets of Destiny"),
  "[UHC] Exodus":                    uhcUltimate("Exodus"),
  "[UHC] Dragon Warrior":            d => uhcDragonWarrior(d),
  "[UHC] Extra Powerful":            uhcManyUltimates(3, "Cheapest 3"),
  "[UHC] Ultimately Wealthy":        uhcManyUltimates(10, "Cheapest 10"),
  // Build Battle: unlock 25 songs (any).
  "[Build Battle] Musician":         d => bbMusician(d),
};

// Run a DYNAMIC_COST entry safely. A missing helper (ReferenceError) or odd player data must never break the whole
// achievement list; the tag is simply skipped and the problem is logged once per achievement.
const _dynWarned = new Set();
function runDynamicCost(key, data) {
  const fn = DYNAMIC_COST[key];
  if (typeof fn !== 'function') return null;
  try {
    const r = fn(data);
    return r && typeof r === 'object' ? r : null;
  } catch (e) {
    if (!_dynWarned.has(key)) { _dynWarned.add(key); console.warn(`[cabinet] cost tracker failed for ${key}:`, e); }
    return null;
  }
}

const BLITZ_PKG = ["rawStats", "HungerGames", "packages"];
const PB_PKG = ["rawStats", "Paintball", "packages"];
const ARENA_PKG = ["rawStats", "Arena", "packages"];
const TNT_PKG = ["rawStats", "TNTGames", "packages"];

// Own a set of packages. Each part is [name, package id, price]; "done" when every part is owned, else "X left" is the
// cost of the ones still missing. Covers "buy this to unlock it" achievements (Blitz stars, admin hats, ...).
function purchaseGate(data, pkgPath, parts) {
  const owned = new Set(getPathValue(data, pkgPath) || []);
  const rows = [], ownedRows = []; let remaining = 0, have = 0;
  parts.forEach(([name, id, price]) => { if (owned.has(id)) { have++; ownedRows.push({ name, price }); } else { remaining += price; rows.push({ name, price }); } });
  return { remaining, done: have === parts.length, rows, ownedRows, note: have === parts.length ? 'Owned' : `${have} / ${parts.length} owned` };
}

function paintballPerkCost(data, key, step, maxLvl) {
  // The godfather/endurance stat is 0-indexed (0 = level 1) and the killstreak runs to 50, but the "XXX"
  // achievement only needs level 30, so a player at the achievement reads 29. Interpret as stat + 1, capped at 30.
  let stat = getPathValue(data, ["rawStats", "Paintball", key]);
  let lvl = typeof stat === 'number' ? Math.min(maxLvl, stat + 1) : 0;
  const rows = [], ownedRows = []; let remaining = 0;
  for (let L = 1; L <= lvl; L++) ownedRows.push({ name: `Level ${L}`, price: step * L });
  for (let L = lvl + 1; L <= maxLvl; L++) { const price = step * L; remaining += price; rows.push({ name: `Level ${L}`, price }); }
  return { remaining, done: lvl >= maxLvl, doneLabel: 'Maxed', rows, ownedRows, note: lvl >= maxLvl ? `Level ${maxLvl} reached` : `Level ${lvl} / ${maxLvl}` };
}
function pbPerkBar(data, key) {   // progress-bar current for the 0-indexed Godfather/Endurance stat (level 30 = stat 29)
  const stat = getPathValue(data, ["rawStats", "Paintball", key]);
  return { current: typeof stat === 'number' ? Math.min(30, stat + 1) : 0 };
}

// Paintball hats, cheapest first. The 21 here are the Hat Collector V set; ownership is a package id in Paintball.
const PB_HATS = [
  ["normal_hat", 2000, "Normal"], ["speed_hat", 3000, "Speed"], ["tnt_hat", 4200, "TNT"], ["snow_hat", 4200, "Snow"],
  ["hard_hat", 4200, "Hard"], ["ender_hat", 4200, "Ender"], ["hat_of_darkness", 4200, "Darkness"], ["trololol_hat", 4200, "Trololol"],
  ["drunk_hat", 4200, "Drunk"], ["squid_hat", 4200, "Squid"], ["spider_hat", 4200, "Spider"], ["shaky_hat", 4200, "Shaky"],
  ["vip_ghost_hat", 50000, "Ghost"], ["vip_noxyd_hat", 50000, "NoxyD"], ["vip_agentk_hat", 75000, "Agent K"], ["vip_rezzus_hat", 75000, "Rezzus"],
  ["vip_hypixel_hat", 75000, "Hypixel"], ["vip_codename_b_hat", 75000, "codename_B"], ["vip_kevinkool_hat", 75000, "KevinKool"],
  ["vip_paintballkitty_hat", 75000, "PaintballKitty"], ["vip_neonmaster_hat", 75000, "NeonMaster"]
];
function pbHatCollectorCost(data) {                          // Hat Collector V: collect 21 hats
  const owned = new Set(getPathValue(data, PB_PKG) || []);
  const rows = [], ownedRows = []; let remaining = 0, have = 0;
  PB_HATS.forEach(([id, price, name]) => { if (owned.has(id)) { have++; ownedRows.push({ name: `${name} Hat`, price }); } else { remaining += price; rows.push({ name: `${name} Hat`, price }); } });
  return { remaining, done: have >= PB_HATS.length, rows, ownedRows, note: have >= PB_HATS.length ? `All ${PB_HATS.length} hats owned` : `${have} / ${PB_HATS.length} hats` };
}
function pbMadHatterCost(data) {                             // Mad Hatter: unlock any one hat
  const owned = new Set(getPathValue(data, PB_PKG) || []);
  const ownedRows = PB_HATS.filter(([id]) => owned.has(id)).map(([, price, name]) => ({ name: `${name} Hat`, price }));
  if (ownedRows.length) return { remaining: 0, done: true, rows: [], ownedRows, note: 'A hat is owned' };
  const [id, price, name] = PB_HATS[0];
  return { remaining: price, done: false, rows: [{ name: `${name} Hat`, price }], note: 'Buy any hat, cheapest shown' };
}

const ARENA_SPEC_PRICES = [880, 3520, 7920, 14080, 22000, 31680, 43120, 56320, 71280];   // levels 1..9, full set 250,800
function arenaSpecCost(data, statKey) {
  let lvl = getPathValue(data, ["rawStats", "Arena", statKey]);
  lvl = typeof lvl === 'number' ? Math.max(0, Math.min(9, lvl)) : 0;
  const rows = [], ownedRows = []; let remaining = 0;
  for (let L = 1; L <= lvl; L++) ownedRows.push({ name: `Level ${L}`, price: ARENA_SPEC_PRICES[L - 1] });
  for (let L = lvl + 1; L <= 9; L++) { const price = ARENA_SPEC_PRICES[L - 1]; remaining += price; rows.push({ name: `Level ${L}`, price }); }
  return { remaining, done: lvl >= 9, doneLabel: 'Maxed', rows, ownedRows, note: lvl >= 9 ? 'All 9 upgrades bought' : `Level ${lvl} / 9` };
}
function arenaMagicalBoxCost(data) {                         // Magical Box V: use the box 3,000 times
  const cur = getPathValue(data, ["rawStats", "Arena", "magical_chest"]);
  const have = typeof cur === 'number' ? cur : 0, target = 3000;
  const need = Math.max(0, target - have);
  const b100 = Math.floor(need / 100), b10 = Math.floor((need % 100) / 10), b1 = need % 10;   // biggest bundles first
  const remaining = b100 * 45000 + b10 * 4750 + b1 * 500;
  const rows = [];
  if (b100) rows.push({ name: `${b100} x 100-box bundle`, price: b100 * 45000 });
  if (b10) rows.push({ name: `${b10} x 10-box bundle`, price: b10 * 4750 });
  if (b1) rows.push({ name: `${b1} x single box`, price: b1 * 500 });
  return { remaining, done: have >= target, rows, note: have >= target ? `${have} boxes used` : `${have} / ${target} boxes used` };
}
const ARENA_RUNES = [
  ["rune_damage", "Rune of Damage"], ["rune_energy", "Rune of Energy"], ["rune_slowing", "Rune of Slowing"],
  ["rune_speed", "Rune of Speed"], ["rune_tank", "Rune of Defence"]
];   // each unlocks for 500 coins in the shop
function arenaRuneUnlockCost(data) {                         // Runic Enhancements: unlock any one rune (500 each)
  const owned = new Set(getPathValue(data, ARENA_PKG) || []);
  const ownedRows = ARENA_RUNES.filter(([id]) => owned.has(id)).map(([, name]) => ({ name, price: 500 }));
  if (ownedRows.length) return { remaining: 0, done: true, rows: [], ownedRows, note: 'A rune is unlocked' };
  return { remaining: 500, done: false, rows: [{ name: ARENA_RUNES[0][1], price: 500 }], ownedRows: [], note: 'Unlock any rune' };
}
const ARENA_RUNE_UP = [3250, 13000, 29250, 52000, 81250, 117000];   // cost from rune level i to i+1 (API level 0..5); max 6
function arenaMaxRuneCost(data) {                            // Maximum Runic Magic: max any rune (500 unlock + ladder = 296,250)
  const base = ["rawStats", "Arena"];
  const owned = new Set(getPathValue(data, [...base, "packages"]) || []);
  const ownedRows = []; let best = null;
  ARENA_RUNES.forEach(([id, name]) => {
    const unlocked = owned.has(id);
    let lvl = getPathValue(data, [...base, "rune_level_" + id.slice(5)]);
    lvl = typeof lvl === 'number' ? Math.max(0, Math.min(6, lvl)) : 0;
    if (unlocked) { let inv = 500; for (let L = 0; L < lvl; L++) inv += ARENA_RUNE_UP[L]; ownedRows.push({ name: `${name} (level ${lvl + 1})`, price: inv }); }
    let cost = unlocked ? 0 : 500;
    for (let L = lvl; L < 6; L++) cost += ARENA_RUNE_UP[L];
    if (!best || cost < best.cost) best = { name, cost, lvl, unlocked };
  });
  if (best.cost === 0) return { remaining: 0, done: true, doneLabel: 'Maxed', rows: [], ownedRows, note: 'A rune is maxed' };
  const rows = [];
  if (!best.unlocked) rows.push({ name: `Unlock ${best.name}`, price: 500 });
  for (let L = best.lvl; L < 6; L++) rows.push({ name: `${best.name} to level ${L + 2}`, price: ARENA_RUNE_UP[L] });
  return { remaining: best.cost, done: false, doneLabel: 'Maxed', rows, ownedRows, note: `Cheapest: ${best.name} at level ${best.lvl + 1} / 7` };
}
function quakeFirstHat(data) {                               // Looking Fancy: unlock any Quake hat (cheapest 350)
  const owned = getPathValue(data, QK_PKG) || [];
  if (owned.some(p => typeof p === 'string' && p.endsWith('hat'))) return { remaining: 0, done: true, rows: [], note: 'A hat is unlocked' };
  return { remaining: 350, done: false, rows: [{ name: 'Cheapest hat', price: 350 }], note: 'Unlock any hat' };
}
function quakeBillyTalent(data) {                            // Billy Talent: own any purchased gun part (cheapest Marbled case 1,000)
  const owned = new Set(getPathValue(data, QK_PKG) || []);
  const priced = new Set();
  Object.values(QUAKE_GUNS).forEach(parts => parts.forEach(([id, price]) => { if (price > 0) priced.add(id); }));
  if ([...priced].some(id => owned.has(id))) return { remaining: 0, done: true, rows: [], note: 'A custom part is owned' };
  return { remaining: 1000, done: false, rows: [{ name: 'Marbled case', price: 1000 }], note: 'Buy any custom gun part' };
}

// Smash Heroes: 12 purchasable heroes [dataKey, display, coins], cheapest first. The 4 default heroes are free and never
// appear in rawStats.SuperSmash.classes. Prices from the Hypixel wiki (match the site's static tips). Cheapest 9 = 295,000.
const SMASH_HEROES = [
  ["TINMAN", "Tinman", 10000], ["MARAUDER", "Marauder", 10000], ["SPODERMAN", "Spooderman", 25000],
  ["PUG", "Pug", 25000], ["FROSTY", "Cryomancer", 25000], ["SERGEANT_SHIELD", "Sergeant Shield", 25000],
  ["GOKU", "Karakot", 50000], ["SKULLFIRE", "Skullfire", 50000], ["SANIC", "Sanic", 75000],
  ["DUSK_CRAWLER", "Void Crawler", 100000], ["SHOOP_DA_WHOOP", "Shoop", 150000], ["GREEN_HOOD", "Green Hood", 200000]
];
const smashHeroName = h => (SMASH_HEROES.find(x => x[0] === h) || [, { THE_BULK: "Bulk", BOTMUN: "Botmon", GENERAL_CLUCK: "General Cluck", CAKE_MONSTER: "Cake Monster" }[h] || h])[1];
const SMASH_PRESTIGE_COSTS = [50000, 120000, 250000, 400000, 750000];   // P0->P1 .. P4->P5; full ladder 1,570,000
function smashHeroGate(d, heroKey, name, price) {            // challenges that need you to own that hero
  const owned = getPathValue(d, ["rawStats", "SuperSmash", "classes", heroKey]) === true;
  return owned ? { remaining: 0, done: true, rows: [], ownedRows: [{ name, price }], note: `${name} owned` }
               : { remaining: price, done: false, rows: [{ name, price }], note: `Unlock ${name}` };
}
function smashBestPrestigeHero(ss) {                         // hero with the highest prestige (tiebreak level)
  let best = null;
  Object.keys(ss).forEach(k => {
    if (!k.startsWith("lastLevel_")) return;
    const hero = k.slice(10), pg = ss["pg_" + hero] || 0, lv = ss[k] || 0;
    if (!best || pg > best.pg || (pg === best.pg && lv > best.lv)) best = { hero, pg, lv };
  });
  return best;
}
// owned rows for the prestige achievements: every hero at Prestige 1+, with the coins spent to reach it.
function smashPrestigedRows(ss) {
  const rows = [];
  Object.keys(ss).forEach(k => {
    if (!k.startsWith("pg_")) return;
    const pg = Math.min(5, ss[k] || 0); if (pg < 1) return;
    let c = 0; for (let i = 0; i < pg; i++) c += SMASH_PRESTIGE_COSTS[i];
    rows.push({ name: `${smashHeroName(k.slice(3))} (Prestige ${pg})`, price: c });
  });
  return rows;
}
function smashHandyman(d) {                                  // Handyman: purchase and unlock 9 heroes
  const classes = getPathValue(d, ["rawStats", "SuperSmash", "classes"]) || {};
  const ownedSet = new Set(Object.keys(classes).filter(k => classes[k] === true).map(k => k.toUpperCase()));
  const target = 9, owned = SMASH_HEROES.filter(([k]) => ownedSet.has(k)).length;
  const buy = SMASH_HEROES.filter(([k]) => !ownedSet.has(k)).slice(0, Math.max(0, target - owned));
  return { remaining: buy.reduce((s, [, , p]) => s + p, 0), done: owned >= target, rows: buy.map(([, n, p]) => ({ name: n, price: p })),
    ownedRows: SMASH_HEROES.filter(([k]) => ownedSet.has(k)).map(([, n, p]) => ({ name: n, price: p })),
    note: owned >= target ? `${owned} heroes owned` : `${owned} / ${target} heroes` };
}
function smashReachSky(d) {                                  // Reaching the Sky: prestige any hero once (50,000)
  const ss = getPathValue(d, ["rawStats", "SuperSmash"]) || {};
  const best = smashBestPrestigeHero(ss);
  if (best && best.pg >= 1) return { remaining: 0, done: true, rows: [], ownedRows: smashPrestigedRows(ss), note: "A hero is prestiged" };
  return { remaining: 50000, done: false, rows: [{ name: "First prestige", price: 50000 }], ownedRows: [], note: "Prestige any Level 20 hero" };
}
function smashReachStars(d) {                                // Reaching the Stars: prestige a hero 5 times (ladder 1,570,000)
  const ss = getPathValue(d, ["rawStats", "SuperSmash"]) || {};
  const best = smashBestPrestigeHero(ss);
  const pg = best ? Math.min(5, best.pg) : 0;
  if (pg >= 5) return { remaining: 0, done: true, rows: [], ownedRows: smashPrestigedRows(ss), note: "A hero reached Prestige 5" };
  const rows = []; let remaining = 0;
  for (let P = pg; P < 5; P++) { const price = SMASH_PRESTIGE_COSTS[P]; remaining += price; rows.push({ name: `Prestige ${P + 1}`, price }); }
  return { remaining, done: false, rows, ownedRows: smashPrestigedRows(ss), note: best ? `Closest: ${smashHeroName(best.hero)} (Prestige ${best.pg})` : "Prestige a hero to 5" };
}
function smashMasterSkin(d) {                                // Young Apprentice: unlock a Master Skin (P5 L20 + 250,000)
  const ss = getPathValue(d, ["rawStats", "SuperSmash"]) || {};
  if (Object.keys(ss).some(k => k.startsWith("masterArmor_") && ss[k] === true)) return { remaining: 0, done: true, rows: [], ownedRows: smashPrestigedRows(ss), note: "A Master Skin is unlocked" };
  const best = smashBestPrestigeHero(ss);
  const pg = best ? Math.min(5, best.pg) : 0;
  const rows = []; let remaining = 0;
  for (let P = pg; P < 5; P++) { const price = SMASH_PRESTIGE_COSTS[P]; remaining += price; rows.push({ name: `Prestige ${P + 1}`, price }); }
  remaining += 250000; rows.push({ name: "Master Skin", price: 250000 });
  return { remaining, done: false, rows, ownedRows: smashPrestigedRows(ss), note: best ? `Closest: ${smashHeroName(best.hero)} (Prestige ${best.pg}, Lv ${best.lv} / 20)` : "Need a Prestige 5, Level 20 hero" };
}

function pitGoldMagnate(d) {                                 // Gold Magnate: have 250,000 gold (current cash snapshot)
  const cash = getPathValue(d, ["rawStats", "Pit", "profile", "cash"]);
  const have = typeof cash === "number" ? cash : 0, target = 250000;
  const remaining = Math.max(0, Math.round(target - have));
  return { remaining, done: have >= target, rows: remaining ? [{ name: "Gold to reach 250,000", price: remaining }] : [],
    note: have >= target ? "You have 250,000g" : `${Math.round(have).toLocaleString()} / 250,000g` };
}
function pitCurrentPrestige(d) {
  const prof = getPathValue(d, ["rawStats", "Pit", "profile"]) || {};
  if (Array.isArray(prof.prestiges) && prof.prestiges.length) return prof.prestiges.length;
  let best = 0; Object.keys(prof).forEach(k => { const m = /^unlocks_(\d+)$/.exec(k); if (m) best = Math.max(best, +m[1]); });
  return best;
}
function pitMaximizado(d) {                                  // Maximizado: max out El Gato this prestige (15,000 total)
  const prof = getPathValue(d, ["rawStats", "Pit", "profile"]) || {};
  const p = pitCurrentPrestige(d);
  const unlocks = (p > 0 ? prof["unlocks_" + p] : prof["unlocks"]) || prof["unlocks"] || [];
  const tier = unlocks.filter(u => u && u.key === "el_gato").reduce((m, u) => Math.max(m, u.tier || 0), -1);
  if (tier >= 5) return { remaining: 0, done: true, doneLabel: "Maxed", rows: [], ownedRows: [{ name: "El Gato", price: 15000 }], note: "El Gato maxed this prestige" };
  return { remaining: 15000, done: false, doneLabel: "Maxed", rows: [{ name: "Max El Gato", price: 15000 }], ownedRows: [],
    note: tier < 0 ? "El Gato not bought this prestige" : `El Gato tier ${tier + 1} / 6` };
}
function arenaFirstBoxCost(data) {                           // Magical Shenanigans: open the Magical Box once (500/box)
  const have = getPathValue(data, ["rawStats", "Arena", "magical_chest"]);
  const n = typeof have === 'number' ? have : 0;
  return { remaining: n >= 1 ? 0 : 500, done: n >= 1, rows: n >= 1 ? [] : [{ name: 'Open the Magical Box', price: 500 }], note: n >= 1 ? 'Box opened' : 'Buy and open one box' };
}

// Blitz advanced (coin-bought) kits -> unlock price. Mirrors BASE_UNLOCKS in blitz.js; keys match data.blitzKits
// (kit name with spaces stripped). Ultimate kits unlock through achievements, so they count toward the achievements
// but add no coins. Basic/free kits count toward neither achievement.
const BLITZ_ADV_KITS = {
  horsetamer: 100000, astronaut: 30000, troll: 35000, reaper: 10000, shark: 30000, reddragon: 50000,
  toxicologist: 30000, rogue: 30000, warlock: 20000, slimeyslime: 20000, jockey: 5000, golem: 25000,
  viking: 10000, shadowknight: 15000, pigman: 10000, paladin: 20000, necromancer: 30000, florist: 10000,
  diver: 10000, arachnologist: 30000, blaze: 20000, wolftamer: 40000, tim: 40000, farmer: 10000,
  creepertamer: 30000, snowman: 385000
};   // full set = 1,045,000
// Ultimate kits unlock from a tier-V achievement, NOT coins. Their blitzKits level is force-set to >=1 by the API
// (api/player.js: ranger/rambo are default kits, the others get level 1 whenever an exp_ field exists), so the level
// is NOT an ownership signal. Detect ownership by the achievement stat reaching tier V (verified vs the resource).
const BLITZ_ULT_REQS = {
  ranger:      { stat: "blitz_ranged_combat",            need: 1000,  ach: "Ranged Combat V" },
  warrior:     { stat: "blitz_fighting_expert",          need: 1000,  ach: "Fighting Expert V" },
  donkeytamer: { stat: "blitz_mob_master",               need: 1000,  ach: "Mob Master V" },
  phoenix:     { stat: "blitz_kit_collector",            need: 20,    ach: "Kit Collector V" },
  milkman:     { stat: "blitz_kit_experience_collector", need: 25000, ach: "Kit Experience Collector V" },
};
const blitzUltOwned = (data, k) => (((data && data.rawAchievements) || {})[BLITZ_ULT_REQS[k].stat] || 0) >= BLITZ_ULT_REQS[k].need;
const BLITZ_KIT_NAMES = { reddragon: "Red Dragon", slimeyslime: "Slimey Slime", shadowknight: "Shadow Knight", horsetamer: "Horse Tamer", wolftamer: "Wolf Tamer", creepertamer: "Creeper Tamer" };
const blitzKitName = k => BLITZ_KIT_NAMES[k] || k.charAt(0).toUpperCase() + k.slice(1);
const blitzOwns = (kits, k) => (kits[k] || 0) >= 1;
function blitzJackCost(data) {                               // Jack of All Trades (one-time): unlock every kit
  const kits = (data && data.blitzKits) || {};
  const rows = [], ownedRows = []; let remaining = 0, owned = 0;
  Object.entries(BLITZ_ADV_KITS).sort((a, b) => a[1] - b[1]).forEach(([k, price]) => {
    if (blitzOwns(kits, k)) { owned++; ownedRows.push({ name: blitzKitName(k), price }); } else { remaining += price; rows.push({ name: blitzKitName(k), price }); }
  });
  // ultimate kits unlock through a tier-V achievement (no coins); ownership is the achievement stat, not the level
  let ultOwned = 0;
  Object.keys(BLITZ_ULT_REQS).forEach(k => { const has = blitzUltOwned(data, k); if (has) ultOwned++; (has ? ownedRows : rows).push({ name: blitzKitName(k), req: BLITZ_ULT_REQS[k].ach }); });
  const advTotal = Object.keys(BLITZ_ADV_KITS).length, ultTotal = Object.keys(BLITZ_ULT_REQS).length;
  const done = owned >= advTotal && ultOwned >= ultTotal;
  return { remaining, done, rows, ownedRows, note: done ? 'Every kit unlocked' : `${owned} / ${advTotal} advanced kits · ${ultOwned} / ${ultTotal} ultimate kits (achievement-unlocked)` };
}
function blitzKitCollectorCost(data, target) {               // Kit Collector: own `target` advanced-or-ultimate kits
  const kits = (data && data.blitzKits) || {};
  const ownedAdv = Object.keys(BLITZ_ADV_KITS).filter(k => blitzOwns(kits, k)).length;
  const ownedUlt = Object.keys(BLITZ_ULT_REQS).filter(k => blitzUltOwned(data, k)).length;
  const ownedCount = ownedAdv + ownedUlt;
  const need = Math.max(0, target - ownedCount);
  const buy = Object.entries(BLITZ_ADV_KITS).filter(([k]) => !blitzOwns(kits, k)).sort((a, b) => a[1] - b[1]).slice(0, need);
  const remaining = buy.reduce((s, [, p]) => s + p, 0);
  const ownedRows = Object.entries(BLITZ_ADV_KITS).filter(([k]) => blitzOwns(kits, k)).map(([k, p]) => ({ name: blitzKitName(k), price: p }));
  return { remaining, done: ownedCount >= target, rows: buy.map(([k, p]) => ({ name: blitzKitName(k), price: p })), ownedRows, note: ownedCount >= target ? `${ownedCount} kits owned` : `${ownedCount} / ${target} advanced-or-ultimate kits` };
}

// Blitz level / prestige / star cost model. BLITZ_UP_COSTS mirrors UPGRADE_COSTS in blitz.js (level L -> L+1); sum
// L1..6 = 66,480 and L1..9 = 1,416,480, matching the Lucky #7 / Finally achievement costs. Prestige fees: +2,000,000
// to reach Prestige I (at level X), +500,000 for Prestige II (confirmed by the site's own So Shiny / Even Shinier tips).
const BLITZ_UP_COSTS = [0, 80, 400, 1000, 3000, 12000, 50000, 100000, 250000, 1000000];
const BLITZ_PRESTIGE_STEPS = [0, 2000000, 500000];
const BLITZ_DEFAULT_KITS = ["armorer", "meatmaster", "archer", "baker", "fisherman", "hunter", "knight", "ranger", "scout", "speleologist", "rambo", "guardian", "hypetrain"];
const BLITZ_ULTIMATE_SET = ["phoenix", "warrior", "donkeytamer", "milkman", "ranger", "rambo"];   // leveled by free XP, not coins
function blitzUpTo(L, target) { let c = 0; for (let i = Math.max(1, L); i < target; i++) c += BLITZ_UP_COSTS[i]; return c; }
function blitzKitToLevel(data, kit, target) {                // a specific kit to a level (Meatmaster X gives the pig egg = #pigrider77)
  const kits = (data && data.blitzKits) || {};
  const L = Math.min(target, Number(kits[kit]) || 1);
  const rows = [], ownedRows = []; let remaining = 0;
  for (let i = 1; i < L; i++) ownedRows.push({ name: `${blitzKitName(kit)} level ${i} to ${i + 1}`, price: BLITZ_UP_COSTS[i] });
  for (let i = L; i < target; i++) { remaining += BLITZ_UP_COSTS[i]; rows.push({ name: `${blitzKitName(kit)} level ${i} to ${i + 1}`, price: BLITZ_UP_COSTS[i] }); }
  return { remaining, done: L >= target, doneLabel: 'Maxed', rows, ownedRows, note: L >= target ? `${blitzKitName(kit)} at level X` : `${blitzKitName(kit)} at level ${L} / ${target}` };
}
function blitzKitLevelCost(data, target) {                   // Lucky #7 (7) / Finally (10): level the player's best kit up
  const kits = (data && data.blitzKits) || {};
  let best = 1, bestKey = null;
  Object.entries(kits).forEach(([k, v]) => { const L = Math.min(target, Number(v) || 0); if (L > best) { best = L; bestKey = k; } });
  const name = bestKey ? blitzKitName(bestKey) : 'Best kit';
  const rows = [], ownedRows = []; let remaining = 0;
  for (let L = 1; L < best; L++) ownedRows.push({ name: `${name} level ${L} to ${L + 1}`, price: BLITZ_UP_COSTS[L] });
  for (let L = best; L < target; L++) { remaining += BLITZ_UP_COSTS[L]; rows.push({ name: `${name} level ${L} to ${L + 1}`, price: BLITZ_UP_COSTS[L] }); }
  return { remaining, done: best >= target, doneLabel: 'Maxed', rows, ownedRows, note: best >= target ? `${name} at level ${target}` : `${name} at level ${best} / ${target}` };
}
function blitzLevelXKitsCost(data, target) {                 // Collector: own `target` kits at level X (10)
  const kits = (data && data.blitzKits) || {};
  const ownedRows = Object.entries(kits).filter(([, v]) => (Number(v) || 0) >= 10).map(([k]) => ({ name: blitzKitName(k), price: blitzUpTo(1, 10) }));
  const atX = ownedRows.length;
  const need = Math.max(0, target - atX);
  // closest kits still below level 10, cheapest-to-finish first, named so the hover reads e.g. "Reaper (7/10)"
  const partial = Object.entries(kits).map(([k, v]) => ({ k, L: Math.min(10, Number(v) || 0) })).filter(o => o.L >= 1 && o.L < 10).sort((a, b) => blitzUpTo(a.L, 10) - blitzUpTo(b.L, 10));
  const rows = []; let remaining = 0;
  for (let i = 0; i < need; i++) {
    const o = partial[i];
    if (o) { const c = blitzUpTo(o.L, 10); remaining += c; rows.push({ name: `${blitzKitName(o.k)} (${o.L}/10)`, price: c }); }
    else { const c = blitzUpTo(1, 10); remaining += c; rows.push({ name: 'A new kit to level X', price: c }); }
  }
  return { remaining, done: atX >= target, rows, ownedRows, note: atX >= target ? `${atX} level X kits` : `${atX} / ${target} level X kits` };
}
function blitzCantDecideCost(data, target) {                 // Can't Decide!: purchase one level on at least `target` kits
  const kits = (data && data.blitzKits) || {};
  const isDefault = k => BLITZ_DEFAULT_KITS.includes(k);
  let have = 0, freeDefaults = 0; const ownedRows = [];
  Object.entries(kits).forEach(([k, v]) => {
    const L = Number(v) || 0;
    if (isDefault(k) ? L >= 2 : L >= 1) { have++; ownedRows.push({ name: blitzKitName(k), price: isDefault(k) ? 80 : (BLITZ_ADV_KITS[k] || 80) }); }
    else if (isDefault(k) && L >= 1) freeDefaults++;
  });
  const need = Math.max(0, target - have);
  const rows = []; let remaining = 0;
  const viaDefault = Math.min(need, freeDefaults);
  for (let i = 0; i < viaDefault; i++) { remaining += 80; rows.push({ name: 'Upgrade a kit one level', price: 80 }); }
  const advNeed = need - viaDefault;
  if (advNeed > 0) {
    Object.entries(BLITZ_ADV_KITS).filter(([k]) => (Number(kits[k]) || 0) < 1).sort((a, b) => a[1] - b[1]).slice(0, advNeed)
      .forEach(([k, p]) => { remaining += p; rows.push({ name: `Unlock ${blitzKitName(k)}`, price: p }); });
  }
  return { remaining, done: have >= target, rows, ownedRows, note: have >= target ? `${have} kits with a purchased level` : `${have} / ${target} kits with a purchased level` };
}
const BLITZ_STAR_PRICES = {   // keyed by package id; mirrors starCosts in api/player.js
  assassin: 10000, wobbuffet: 20000, vaulthunter: 15000, witherwarrior: 10000,
  gremlin: 5000, roulette: 10000, invoker: 10000, ironman: 10000,
  nuke: 15000, ninja: 5000, robinhood: 10000, supplies: 10000,
  shotgun: 20000, koolmove: 20000, lockdown: 5000, time_warp: 10000,
  acid_rain: 15000, infection: 15000, pickpocket: 5000, ragnarok: 10000,
  gladiator: 10000, zookeeper: 10000, switcheroo: 10000, imprison: 20000
};
const BLITZ_STAR_NAMES = {
  assassin: 'Assassin', wobbuffet: 'Iron Man', vaulthunter: 'Vault Hunter', witherwarrior: 'Wither Warrior',
  gremlin: 'Gremlin', roulette: 'Roulette', invoker: 'Invoker', ironman: 'Iron Man',
  nuke: 'Nuke', ninja: 'Ninja', robinhood: 'Robin Hood', supplies: 'Supplies',
  shotgun: 'No Country For Old Men', koolmove: 'Kool Move', lockdown: 'Lockdown', time_warp: 'Time Warp',
  acid_rain: 'Acid Rain', infection: 'Infection', pickpocket: 'Pickpocket', ragnarok: 'Ragnarok',
  gladiator: 'Gladiator', zookeeper: 'Zookeeper', switcheroo: 'Switcheroo', imprison: 'Stasis'
};
function blitzStarsBoughtCost(data, target) {                // Blitz Maniac: purchase `target` Blitz Stars
  const owned = new Set(getPathValue(data, BLITZ_PKG) || []);
  const have = Object.keys(BLITZ_STAR_PRICES).filter(id => owned.has(id)).length;
  const need = Math.max(0, target - have);
  const buy = Object.entries(BLITZ_STAR_PRICES).filter(([id]) => !owned.has(id)).sort((a, b) => a[1] - b[1]).slice(0, need);
  const remaining = buy.reduce((s, [, p]) => s + p, 0);
  const ownedRows = Object.entries(BLITZ_STAR_PRICES).filter(([id]) => owned.has(id)).map(([id, p]) => ({ name: BLITZ_STAR_NAMES[id] || id, price: p }));
  return { remaining, done: have >= target, rows: buy.map(([id, p]) => ({ name: BLITZ_STAR_NAMES[id] || id, price: p })), ownedRows, note: have >= target ? `${have} Blitz Stars owned` : `${have} / ${target} Blitz Stars` };
}
// So Shiny (any kit, Prestige I) / Even Shinier (any kit, Prestige II) / Ultimate Prestiger (ultimate kit, Prestige I).
// Prestige needs a level X kit first: coins for a standard kit, but free XP leveling for ultimate kits (so the cheapest
// route is usually an ultimate), then a flat prestige fee. Picks the cheapest eligible kit.
function blitzPrestigeCost(data, targetP, ultimateOnly) {
  const kits = (data && data.blitzKits) || {};
  const pres = (data && data.blitzPrestiges) || {};
  const keys = ultimateOnly ? BLITZ_ULTIMATE_SET : Object.keys(kits).filter(k => (Number(kits[k]) || 0) >= 1);
  const roman = ['', 'I', 'II'];
  const ownedRows = Object.entries(pres).filter(([, p]) => (Number(p) || 0) >= 1).map(([k, p]) => {
    const pp = Math.min(2, Number(p)); let c = 0; for (let i = 1; i <= pp; i++) c += BLITZ_PRESTIGE_STEPS[i];
    return { name: `${blitzKitName(k)} Prestige ${roman[pp]}`, price: c };
  });
  if (keys.some(k => (Number(pres[k]) || 0) >= targetP))
    return { remaining: 0, done: true, rows: [], ownedRows, note: `Prestige ${roman[targetP]} kit owned` };
  const pool = keys.length ? keys : [null];
  let best = Infinity, bestRows = [];
  pool.forEach(k => {
    const isUlt = ultimateOnly || (k && BLITZ_ULTIMATE_SET.includes(k));
    const p = k ? (Number(pres[k]) || 0) : 0;
    const L = k ? Math.min(10, Number(kits[k]) || 1) : 1;
    const rows = []; let cost = 0;
    if (!isUlt && p === 0 && L < 10) { const up = blitzUpTo(L, 10); cost += up; rows.push({ name: `Reach level X (from level ${L})`, price: up }); }
    for (let i = p + 1; i <= targetP; i++) { cost += BLITZ_PRESTIGE_STEPS[i]; rows.push({ name: `Prestige ${roman[i]}`, price: BLITZ_PRESTIGE_STEPS[i] }); }
    if (cost < best) { best = cost; bestRows = rows; }
  });
  return { remaining: best, done: false, rows: bestRows, ownedRows, note: `Prestige ${roman[targetP]} not yet unlocked` };
}

// Cops and Crims Armed and Dangerous: buy an Ammo Clip for 3 different weapons. Any weapon's clip (`<gun>_clip` in
// rawStats.MCGO.packages) counts; the cheapest way to finish is the 3 secondaries, each maxed + clipped (these totals).
const CVC_SECONDARIES = [
  { name: "Pistol",  total: 419725, clip: "pistol_clip" },
  { name: "Handgun", total: 571300, clip: "handgun_clip" },
  { name: "Magnum",  total: 834448, clip: "magnum_clip" },
];
function cvcArmedCost(data) {
  const pkgs = getPathValue(data, ["rawStats", "MCGO", "packages"]) || [];
  const owned = new Set(pkgs);
  const clips = pkgs.filter(p => typeof p === 'string' && p.endsWith('_clip')).length;
  const need = Math.max(0, 3 - clips);
  const buy = CVC_SECONDARIES.filter(g => !owned.has(g.clip)).sort((a, b) => a.total - b.total).slice(0, need);
  const remaining = buy.reduce((s, g) => s + g.total, 0);
  const ownedRows = pkgs.filter(p => typeof p === 'string' && p.endsWith('_clip')).map(id => {
    const sec = CVC_SECONDARIES.find(g => g.clip === id);
    return sec ? { name: `${sec.name} (max + clip)`, price: sec.total } : { name: `${id.replace(/_clip$/, '').replace(/_/g, ' ')} clip` };
  });
  return { remaining, done: clips >= 3, rows: buy.map(g => ({ name: `${g.name} (max + clip)`, price: g.total })), ownedRows, note: clips >= 3 ? `${clips} ammo clips owned` : `${clips} / 3 ammo clips` };
}
// Cops and Crims "equip a X" achievements: owning any item of a cosmetic category is the gate. Done if any package
// with the prefix is owned (or the active_* slot is set); else the cheapest coin purchase.
function cvcEquipAny(data, prefix, activeKey, price, label) {
  const owned = getPathValue(data, ["rawStats", "MCGO", "packages"]) || [];
  const active = activeKey ? getPathValue(data, ["rawStats", "MCGO", activeKey]) : null;
  const ownedList = owned.filter(p => typeof p === 'string' && p.startsWith(prefix));
  const has = ownedList.length > 0 || (typeof active === 'string' && active.length > 0);
  if (has) {
    const nm = id => id.slice(prefix.length).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim() || id;
    return { remaining: 0, done: true, rows: [], ownedRows: ownedList.map(id => ({ name: nm(id) })), note: `${ownedList.length || 1} owned` };
  }
  return { remaining: price, done: false, rows: [{ name: label, price }], ownedRows: [], note: 'Buy the cheapest, shown' };
}
// Is it good now? = acquire all upgrades on a gun. The Pistol is the cheapest gun to fully upgrade: 3 tracks (it has
// no cost-reduction track) on this tier schedule plus the Ammo Clip. 3 x 131,575 + 25,000 = 419,725.
const PISTOL_TIER = [50, 100, 250, 625, 1550, 4000, 10000, 25000, 90000];   // tiers 1..9, same for damage/recoil/reload
// Any gun counts: a gun is "done" when it has 3+ upgrade tracks (<gun>_<track> in rawStats.MCGO) all at level 9 and its
// Ammo Clip. Only if no gun is finished do we price the Pistol, the cheapest to complete.
const CVC_TRACK_RE = /^(.+?)_(damage_increase|recoil_reduction|reload_speed_reduction|cost_reduction|[a-z_]+_reduction|[a-z_]+_increase)$/;
function cvcFinishedGun(data) {
  const mcgo = getPathValue(data, ["rawStats", "MCGO"]) || {};
  const owned = new Set(getPathValue(data, ["rawStats", "MCGO", "packages"]) || []);
  const guns = {};
  Object.keys(mcgo).forEach(k => {
    const m = CVC_TRACK_RE.exec(k);
    if (m && typeof mcgo[k] === 'number') (guns[m[1]] = guns[m[1]] || []).push(mcgo[k]);
  });
  const done = Object.keys(guns).find(g => guns[g].length >= 3 && guns[g].every(l => l >= 9) && owned.has(g + "_clip"));
  return done || null;
}
function cvcGunAllUpgrades(data) {
  const finished = cvcFinishedGun(data);
  if (finished) {
    const name = finished.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    // show what they own on the finished gun (the tracks they maxed + clip, and the gun's full-upgrade total when known)
    const mcgo = getPathValue(data, ["rawStats", "MCGO"]) || {};
    const TR = [["damage_increase", "Damage"], ["recoil_reduction", "Recoil"], ["reload_speed_reduction", "Reload"], ["cost_reduction", "Cost Reduction"]];
    const ownedRows = [];
    TR.forEach(([suf, lbl]) => { const lvl = mcgo[finished + "_" + suf]; if (typeof lvl === 'number' && lvl >= 1) ownedRows.push({ name: `${name} ${lbl} (lvl ${Math.min(9, lvl)})` }); });
    ownedRows.push({ name: `${name} Ammo Clip` });
    const sec = CVC_SECONDARIES.find(g => g.clip === finished + "_clip");
    if (sec) ownedRows.push({ name: `${name} full upgrade`, price: sec.total });
    return { remaining: 0, done: true, doneLabel: 'Maxed', rows: [], ownedRows, note: `${name} fully upgraded` };
  }
  const base = ["rawStats", "MCGO"];
  const owned = new Set(getPathValue(data, [...base, "packages"]) || []);
  const TRACKS = [["pistol_damage_increase", "Damage"], ["pistol_recoil_reduction", "Recoil"], ["pistol_reload_speed_reduction", "Reload"]];
  const rows = [], ownedRows = []; let remaining = 0, lvlTotal = 0;
  TRACKS.forEach(([key, lbl]) => {
    let lvl = getPathValue(data, [...base, key]);
    lvl = typeof lvl === 'number' ? Math.max(0, Math.min(9, lvl)) : 0;
    lvlTotal += lvl;
    for (let L = 1; L <= lvl; L++) ownedRows.push({ name: `${lbl} ${L}`, price: PISTOL_TIER[L - 1] });
    for (let L = lvl + 1; L <= 9; L++) { remaining += PISTOL_TIER[L - 1]; rows.push({ name: `${lbl} ${L}`, price: PISTOL_TIER[L - 1] }); }
  });
  const haveClip = owned.has("pistol_clip");
  if (!haveClip) { remaining += 25000; rows.push({ name: "Ammo Clip", price: 25000 }); } else ownedRows.push({ name: "Ammo Clip", price: 25000 });
  rows.sort((a, b) => a.price - b.price);
  const done = lvlTotal >= 27 && haveClip;
  return { remaining, done, doneLabel: 'Maxed', rows, ownedRows, note: done ? 'Pistol fully upgraded' : `Pistol ${lvlTotal} / 27 upgrades${haveClip ? ' plus clip' : ', clip left'}` };
}

// Better Version Of Yourself: max all 3 character upgrades (Pocket Change, Strength Training, Bounty Hunter). Each has
// 9 levels on this schedule (full track 263,150; three tracks 789,450). Body Armor is NOT a character upgrade here.
const CVC_CHAR_TIER = [100, 200, 500, 1250, 3100, 8000, 20000, 50000, 180000];
const CVC_CHAR_TRACKS = [["pocket_change", "Pocket Change"], ["strength_training", "Strength Training"], ["bounty_hunter", "Bounty Hunter"]];
function cvcCharUpgradesCost(data) {
  const base = ["rawStats", "MCGO"];
  const rows = [], ownedRows = []; let remaining = 0, maxed = 0;
  CVC_CHAR_TRACKS.forEach(([key, lbl]) => {
    let lvl = getPathValue(data, [...base, key]);
    lvl = typeof lvl === 'number' ? Math.max(0, Math.min(9, lvl)) : 0;
    if (lvl >= 9) maxed++;
    for (let L = 1; L <= lvl; L++) ownedRows.push({ name: `${lbl} ${L}`, price: CVC_CHAR_TIER[L - 1] });
    for (let L = lvl + 1; L <= 9; L++) { remaining += CVC_CHAR_TIER[L - 1]; rows.push({ name: `${lbl} ${L}`, price: CVC_CHAR_TIER[L - 1] }); }
  });
  rows.sort((a, b) => a.price - b.price);
  return { remaining, done: maxed === CVC_CHAR_TRACKS.length, doneLabel: 'Maxed', rows, ownedRows, note: maxed === CVC_CHAR_TRACKS.length ? 'All 3 upgrades maxed' : `${maxed} / 3 character upgrades maxed` };
}
// Sprays (bare package ids). Ocelot and Creeper need no rank; the other three need MVP+. Any spray is 300 coins.
const CVC_SPRAYS = [["ocelot", "Blue Ocelot"], ["creeper", "Red Creeper"], ["mvp", "MVP+ FTW"], ["headshot", "Headshot"], ["rekt", "#REKT"]];
function cvcSprayAny(data) {                                 // Grafitti King: own any spray
  const owned = new Set(getPathValue(data, ["rawStats", "MCGO", "packages"]) || []);
  const ownedRows = CVC_SPRAYS.filter(([id]) => owned.has(id)).map(([, name]) => ({ name, price: 300 }));
  if (ownedRows.length) return { remaining: 0, done: true, rows: [], ownedRows, note: 'A spray is owned' };
  return { remaining: 300, done: false, rows: [{ name: 'Blue Ocelot spray', price: 300 }], ownedRows: [], note: 'Buy any spray' };
}
function cvcStreetArtist(data) {                             // Street Artist: own 2 sprays and 5 callouts (300 / 100 each)
  const owned = getPathValue(data, ["rawStats", "MCGO", "packages"]) || [];
  const sprays = CVC_SPRAYS.filter(([id]) => owned.includes(id)).length;
  const callouts = owned.filter(p => typeof p === 'string' && p.startsWith("callout_")).length;
  const needS = Math.max(0, 2 - sprays), needC = Math.max(0, 5 - callouts);
  const rows = []; let remaining = 0;
  if (needS) { remaining += needS * 300; rows.push({ name: `${needS} spray${needS > 1 ? 's' : ''}`, price: needS * 300 }); }
  if (needC) { remaining += needC * 100; rows.push({ name: `${needC} callout${needC > 1 ? 's' : ''}`, price: needC * 100 }); }
  const ownedRows = CVC_SPRAYS.filter(([id]) => owned.includes(id)).map(([, name]) => ({ name, price: 300 }));
  if (callouts) ownedRows.push({ name: `${callouts} callout${callouts > 1 ? 's' : ''}`, price: callouts * 100 });
  return { remaining, done: sprays >= 2 && callouts >= 5, rows, ownedRows, note: sprays >= 2 && callouts >= 5 ? '2 sprays and 5 callouts owned' : `${sprays} / 2 sprays, ${callouts} / 5 callouts` };
}
// Warfare Stylist: unlock 4 armor variations. The armor packages are <tier>_<ocelot|creeper>_<helmet|armor> (ocelot=Cop,
// creeper=Crim); helmets cost 350, vests 650, so the cheapest 4 are helmets.
function cvcArmorVariations(data) {
  const owned = getPathValue(data, ["rawStats", "MCGO", "packages"]) || [];
  const pieces = owned.filter(p => typeof p === 'string' && /ocelot|creeper/.test(p) && /helmet|armor/.test(p));
  const have = pieces.length;
  const need = Math.max(0, 4 - have);
  const rows = []; let remaining = 0;
  for (let i = 0; i < need; i++) { remaining += 350; rows.push({ name: 'Armor helmet variation', price: 350 }); }
  // owned pieces: helmets 350, vests (armor) 650. ocelot = Cop, creeper = Crim.
  const pretty = id => (/ocelot/.test(id) ? 'Cop ' : 'Crim ') + (/helmet/.test(id) ? 'Helmet' : 'Vest') + (/^mvp/.test(id) ? ' (MVP+)' : /^vip/.test(id) ? ' (VIP)' : '');
  const ownedRows = pieces.map(id => ({ name: pretty(id), price: /helmet/.test(id) ? 350 : 650 }));
  return { remaining, done: have >= 4, rows, ownedRows, note: have >= 4 ? `${have} armor variations owned` : `${have} / 4 armor variations` };
}

// Mega Walls Jack of all Trades V = collect 24 classes. The 3 default classes are free and always collected, so 21
// must be bought: regular classes cost coins, the 9 mythics cost Mythic Favor. Buy coins first, cheapest first.
// Owned = rawStats.Walls3.classes.<id>.unlocked === true.
const MW_DEFAULT_CLASSES = ["cow", "hunter", "shark"];
const MW_COIN_CLASSES = { arcanist: 5000, golem: 5000, shaman: 5000, dreadlord: 15000, pigman: 15000, zombie: 15000, blaze: 15000, sheep: 15000, herobrine: 25000, enderman: 25000, squid: 25000, creeper: 25000, spider: 25000, pirate: 40000, skeleton: 40000 };
const MW_MYTHIC_CLASSES = { werewolf: 5, angel: 7, assassin: 7, automaton: 7, moleman: 7, phoenix: 7, dragon: 9, renegade: 9, snowman: 9 };
const mwClassName = id => id.charAt(0).toUpperCase() + id.slice(1);
const mwOwnsClass = (data, id) => getPathValue(data, ["rawStats", "Walls3", "classes", id, "unlocked"]) === true;
function mwJackCost(data) {
  const ownedPurch = [...Object.keys(MW_COIN_CLASSES), ...Object.keys(MW_MYTHIC_CLASSES)].filter(id => mwOwnsClass(data, id)).length;
  const ownedTotal = MW_DEFAULT_CLASSES.length + ownedPurch;    // 3 defaults are free and always collected
  const target = 24, need = Math.max(0, target - ownedTotal);
  const coinCand = Object.entries(MW_COIN_CLASSES).filter(([id]) => !mwOwnsClass(data, id)).sort((a, b) => a[1] - b[1]).map(([id, price]) => ({ name: mwClassName(id), price }));
  const mythCand = Object.entries(MW_MYTHIC_CLASSES).filter(([id]) => !mwOwnsClass(data, id)).sort((a, b) => a[1] - b[1]).map(([id, favor]) => ({ name: mwClassName(id), price: 0, favor }));
  const rows = [...coinCand, ...mythCand].slice(0, need);      // coins first, then favor; cheapest within each
  let remaining = 0, favorLeft = 0;
  rows.forEach(c => { if (c.favor) favorLeft += c.favor; else remaining += c.price; });
  const done = ownedTotal >= target;
  const fmtC = n => n >= 1000000 ? (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
  let label;
  if (!done && remaining > 0 && favorLeft > 0) label = `${fmtC(remaining)} + ${favorLeft} MF`;
  else if (!done && remaining === 0 && favorLeft > 0) label = `${favorLeft} MF left`;
  const ownedRows = [...Object.entries(MW_COIN_CLASSES).filter(([id]) => mwOwnsClass(data, id)).map(([id, price]) => ({ name: mwClassName(id), price })),
                     ...Object.entries(MW_MYTHIC_CLASSES).filter(([id]) => mwOwnsClass(data, id)).map(([id, favor]) => ({ name: mwClassName(id), price: 0, favor }))];
  return { remaining, done, rows, ownedRows, label, note: done ? `${ownedTotal} / ${target} classes` : `${ownedTotal} / ${target} classes${favorLeft ? ` · ${favorLeft} Mythic Favor` : ''}` };
}

// ---- Mega Walls skill / prestige cost model (ap.html does not load mw-classes.js, so the ladders are inlined). ----
// Coin ladders by class type, copied verbatim from MW_UPGRADES in mw-classes.js: kit/ability = tiers II..V, passives
// (Passive 1, Passive 2, Gathering) = tiers II..III. Starter passive is [1000,3500], regular passive [2000,5000], so a
// maxed starter class = 27,800 coins and a maxed regular class = 60,000.
const MW_UP = {
  default: { kit: [200, 600, 2000, 5000], ability: [500, 1000, 2000, 3000], passive: [1000, 3500] },
  regular: { kit: [500, 2000, 7000, 15000], ability: [1000, 2000, 4000, 7500], passive: [2000, 5000] },
  mythic:  { kit: [200, 600, 2000, 5000], ability: [500, 1000, 2000, 3000], passive: [1000, 3500] },
};
const MW_PRESTIGE_COINS = [0, 250000, 500000, 500000, 750000, 1000000];   // coins for the k-th prestige
const MW_PRESTIGE_CP    = [0, 250, 500, 1000, 2000, 5000];                 // class points to reach prestige k
const MW_ROM = ['', 'I', 'II', 'III', 'IV', 'V'];
const MW_CLASS_TYPE = {
  cow: 'default', hunter: 'default', shark: 'default',
  arcanist: 'regular', blaze: 'regular', creeper: 'regular', dreadlord: 'regular', enderman: 'regular', golem: 'regular',
  herobrine: 'regular', pigman: 'regular', pirate: 'regular', shaman: 'regular', sheep: 'regular', skeleton: 'regular',
  spider: 'regular', squid: 'regular', zombie: 'regular',
  angel: 'mythic', assassin: 'mythic', automaton: 'mythic', dragon: 'mythic', moleman: 'mythic', phoenix: 'mythic',
  renegade: 'mythic', snowman: 'mythic', werewolf: 'mythic',
};
const MW_ALL_CLASSES = Object.keys(MW_CLASS_TYPE);
const MW_NON_DEFAULT = MW_ALL_CLASSES.filter(id => MW_CLASS_TYPE[id] !== 'default');
const MW_SKILLS = [
  { key: 'skill_level_d', slot: 'kit',     max: 5, label: 'Kit' },
  { key: 'skill_level_a', slot: 'ability', max: 5, label: 'Ability' },
  { key: 'skill_level_b', slot: 'passive', max: 3, label: 'Passive 1' },
  { key: 'skill_level_c', slot: 'passive', max: 3, label: 'Passive 2' },
  { key: 'skill_level_g', slot: 'passive', max: 3, label: 'Gathering' },
];
const mwFmtCoins = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
const mwPrestige = (data, id) => getPathValue(data, ['rawStats', 'Walls3', 'classes', id, 'prestige']) || 0;
const mwSkillLvl = (data, id, key) => { const v = getPathValue(data, ['rawStats', 'Walls3', 'classes', id, key]); return typeof v === 'number' ? v : null; };
// Coins to max every skill of one class. Prestige I+ => already fully maxed. A missing skill key => tier I.
function mwClassMaxCost(data, id) {
  const type = MW_CLASS_TYPE[id] || 'regular';
  const prestiged = mwPrestige(data, id) >= 1;   // a prestiged class is always fully maxed
  let remaining = 0, maxed = 0; const rows = [], ownedRows = [];
  MW_SKILLS.forEach(s => {
    const ladder = MW_UP[type][s.slot];
    const full = ladder.reduce((a, b) => a + b, 0);
    const cur = prestiged ? s.max : (mwSkillLvl(data, id, s.key) ?? 1);
    if (cur >= s.max) { maxed++; ownedRows.push({ name: `${mwClassName(id)} ${s.label}`, price: full }); return; }
    let sub = 0; for (let t = cur + 1; t <= s.max; t++) sub += ladder[t - 2];
    remaining += sub;
    rows.push({ name: `${mwClassName(id)} ${s.label} ${MW_ROM[cur + 1]} to ${MW_ROM[s.max]}`, price: sub });
  });
  return { remaining, done: maxed === MW_SKILLS.length, rows, ownedRows, maxed };
}
// Max all skills of ONE specific class (Zombie Leader etc.). Includes the class unlock cost if not yet owned.
function mwMaxClass(data, id) {
  const r = mwClassMaxCost(data, id);
  const owns = mwOwnsClass(data, id);
  let remaining = r.remaining; const rows = r.rows.slice(); const ownedRows = r.ownedRows.slice();
  if (!owns) { const u = MW_COIN_CLASSES[id] || 0; remaining += u; rows.unshift({ name: `Unlock ${mwClassName(id)}`, price: u }); }
  else ownedRows.unshift({ name: `${mwClassName(id)} unlocked`, price: MW_COIN_CLASSES[id] || 0 });
  const done = owns && r.done;
  return { remaining, done, doneLabel: 'Maxed', rows, ownedRows,
    note: done ? `All ${MW_SKILLS.length} skills maxed` : (owns ? `${r.maxed} / ${MW_SKILLS.length} skills maxed` : `${mwClassName(id)} not unlocked`) };
}
// Max all skills on any ONE non-starter class. Cheapest coin path = a Regular class (unlock if needed, then max it).
// Mythic maxing also needs Finals/wins or Mythic Favor, so mythics are excluded from the coin estimate (done covers them).
function mwMaxAnyNonStarter(data) {
  const doneId = MW_NON_DEFAULT.find(id => (mwOwnsClass(data, id) && mwClassMaxCost(data, id).done));
  if (doneId) return { remaining: 0, done: true, doneLabel: 'Maxed', rows: [], ownedRows: mwMaxClass(data, doneId).ownedRows, note: `${mwClassName(doneId)} is fully upgraded` };
  let best = null;
  MW_NON_DEFAULT.filter(id => MW_CLASS_TYPE[id] === 'regular').forEach(id => {
    const m = mwClassMaxCost(data, id); const rows = m.rows.slice(); let coins = m.remaining;
    if (!mwOwnsClass(data, id)) { const u = MW_COIN_CLASSES[id] || 0; coins += u; rows.unshift({ name: `Unlock ${mwClassName(id)}`, price: u }); }
    if (!best || coins < best.coins) best = { id, coins, rows, ownedRows: m.ownedRows, maxed: m.maxed };
  });
  return { remaining: best.coins, done: false, rows: best.rows, ownedRows: best.ownedRows, note: `Cheapest: ${mwClassName(best.id)} (${best.maxed} / 5 skills maxed)` };
}
// Cheapest coins to reach Prestige `target` on any one class (max it first if at Prestige 0). Class points gate each
// step (play-earned) and are only noted. Mythics skipped for the coin estimate; done-detection covers every class.
// owned rows for the prestige achievements: every class already at Prestige 1+, with the coins spent to reach it.
function mwPrestigedRows(data) {
  return MW_ALL_CLASSES.filter(id => mwPrestige(data, id) >= 1).map(id => {
    const p = Math.min(5, mwPrestige(data, id)); let c = 0; for (let k = 1; k <= p; k++) c += MW_PRESTIGE_COINS[k];
    return { name: `${mwClassName(id)} Prestige ${MW_ROM[p]}`, price: c };
  });
}
function mwReachPrestige(data, target) {
  const ownedRows = mwPrestigedRows(data);
  if (MW_ALL_CLASSES.some(id => mwPrestige(data, id) >= target))
    return { remaining: 0, done: true, doneLabel: 'Owned', rows: [], ownedRows, note: `Prestige ${MW_ROM[target]} reached` };
  let best = null;
  MW_ALL_CLASSES.forEach(id => {
    if (MW_CLASS_TYPE[id] === 'mythic') return;
    const p = mwPrestige(data, id); if (p >= target) return;
    const rows = []; let coins = 0;
    if (p === 0) { const m = mwClassMaxCost(data, id); if (!m.done) { coins += m.remaining; rows.push(...m.rows); } }
    for (let k = p + 1; k <= target; k++) { coins += MW_PRESTIGE_COINS[k]; rows.push({ name: `${mwClassName(id)} Prestige ${MW_ROM[k]}`, price: MW_PRESTIGE_COINS[k] }); }
    if (!best || coins < best.coins) best = { id, coins, rows };
  });
  return { remaining: best.coins, done: false, rows: best.rows, ownedRows, note: `Cheapest via ${mwClassName(best.id)} · needs ${MW_PRESTIGE_CP[target].toLocaleString()} class points` };
}
// Moctezuma: unlock `target` Prestige upgrades in total (sum of every class's prestige). Cheapest extra = a Prestige I
// on an un-prestiged class (own + max it first if needed). Class points still gate each step (noted).
function mwPrestigeCount(data, target) {
  let count = 0; MW_ALL_CLASSES.forEach(id => count += mwPrestige(data, id));
  if (count >= target) return { remaining: 0, done: true, doneLabel: 'Owned', rows: [], ownedRows: mwPrestigedRows(data), note: `${count} Prestige upgrades unlocked` };
  const need = target - count, steps = [];
  MW_ALL_CLASSES.forEach(id => {
    const p = mwPrestige(data, id); if (p >= 5) return;
    let cost = MW_PRESTIGE_COINS[p + 1];
    if (p === 0) {
      if (MW_CLASS_TYPE[id] === 'mythic') return;
      const m = mwClassMaxCost(data, id); if (!m.done) cost += m.remaining;
      if (!mwOwnsClass(data, id)) cost += (MW_COIN_CLASSES[id] || 0);
    }
    steps.push({ id, cost, to: p + 1 });
  });
  steps.sort((a, b) => a.cost - b.cost);
  const take = steps.slice(0, need);
  return { remaining: take.reduce((s, x) => s + x.cost, 0), done: false, rows: take.map(x => ({ name: `${mwClassName(x.id)} Prestige ${MW_ROM[x.to]}`, price: x.cost })), ownedRows: mwPrestigedRows(data),
    note: `${count} / ${target} Prestige upgrades · each step also needs class points` };
}
// Veteran: unlock 12 classes (3 defaults free, so the 9 cheapest coin classes). Same shape as mwJackCost, target 12.
function mwVeteranCost(data) {
  const ownedPurch = [...Object.keys(MW_COIN_CLASSES), ...Object.keys(MW_MYTHIC_CLASSES)].filter(id => mwOwnsClass(data, id)).length;
  const ownedTotal = MW_DEFAULT_CLASSES.length + ownedPurch, target = 12, need = Math.max(0, target - ownedTotal);
  const coinCand = Object.entries(MW_COIN_CLASSES).filter(([id]) => !mwOwnsClass(data, id)).sort((a, b) => a[1] - b[1]).map(([id, price]) => ({ name: mwClassName(id), price }));
  const mythCand = Object.entries(MW_MYTHIC_CLASSES).filter(([id]) => !mwOwnsClass(data, id)).sort((a, b) => a[1] - b[1]).map(([id, favor]) => ({ name: mwClassName(id), price: 0, favor }));
  const rows = [...coinCand, ...mythCand].slice(0, need);
  let remaining = 0, favorLeft = 0; rows.forEach(c => { if (c.favor) favorLeft += c.favor; else remaining += c.price; });
  const ownedRows = [...Object.entries(MW_COIN_CLASSES).filter(([id]) => mwOwnsClass(data, id)).map(([id, price]) => ({ name: mwClassName(id), price })),
                     ...Object.entries(MW_MYTHIC_CLASSES).filter(([id]) => mwOwnsClass(data, id)).map(([id, favor]) => ({ name: mwClassName(id), favor }))];
  const done = ownedTotal >= target; let label;
  if (!done && remaining > 0 && favorLeft > 0) label = `${mwFmtCoins(remaining)} + ${favorLeft} MF`;
  else if (!done && remaining === 0 && favorLeft > 0) label = `${favorLeft} MF left`;
  return { remaining, done, rows, ownedRows, label, note: `${ownedTotal} / ${target} classes` };
}
// The Gatherer / Going to the Gym: unlock your first (Gathering) skill upgrade on any class. Cheapest on a Default class.
function mwFirstUpgrade(data, which) {
  const keys = which === 'gather' ? ['skill_level_g'] : MW_SKILLS.map(s => s.key);
  const done = MW_ALL_CLASSES.some(id => mwPrestige(data, id) >= 1 || keys.some(k => (mwSkillLvl(data, id, k) || 1) >= 2));
  if (done) return { remaining: 0, done: true, doneLabel: 'Owned', rows: [], note: which === 'gather' ? 'A Gathering upgrade is unlocked' : 'A skill upgrade is unlocked' };
  const price = which === 'gather' ? MW_UP.default.passive[0] : MW_UP.default.kit[0];   // 1,000 / 200
  const name = which === 'gather' ? 'First Gathering upgrade (Default class)' : 'First Kit upgrade (Default class)';
  return { remaining: price, done: false, rows: [{ name, price }], note: 'Cheapest on a Default class' };
}
// Save your stuff: buy an Ender Chest upgrade (row 4 = 10,000, row 5 = 25,000). Done once any class has 4+ rows.
const MW_ENDERCHEST = [10000, 25000];   // coins for the 4th and 5th rows
function mwEnderchestFirst(data) {
  const ownedRows = [];
  MW_ALL_CLASSES.forEach(id => {
    const r = getPathValue(data, ['rawStats', 'Walls3', 'classes', id, 'enderchest_rows']) || 3;
    if (r >= 4) { let c = 0; for (let i = 4; i <= Math.min(5, r); i++) c += MW_ENDERCHEST[i - 4]; ownedRows.push({ name: `${mwClassName(id)} Ender Chest (${r} rows)`, price: c }); }
  });
  const done = ownedRows.length > 0 || (getPathValue(data, ['rawStats', 'Walls3', 'new_echest']) || 3) >= 4;
  if (done) return { remaining: 0, done: true, doneLabel: 'Owned', rows: [], ownedRows, note: ownedRows.length ? `Ender Chest upgraded on ${ownedRows.length} class${ownedRows.length === 1 ? '' : 'es'}` : 'An Ender Chest upgrade is owned' };
  return { remaining: 10000, done: false, rows: [{ name: 'Ender Chest row 4', price: 10000 }], ownedRows: [], note: 'Buy a 4th Ender Chest row' };
}

// Bed Wars Dreamfeast "main path": 21 items, bought with Ticket Tarts at 1, 5, 10, 15 ... 95, 100 (1,051 total).
// The 21 apiKeys in path order (cheapest first), taken from menuConfig on the Bed Wars page.
const BW_MAIN_PATH_KEYS = [
  "appetizer_boon", "first_dream_of_wood_skins", "dream_of_animals", "first_nightmare_of_challenges", "first_course_boon",
  "dream_of_prestige_stars", "first_dream_of_shopkeeper_skins", "second_nightmare_of_challenges", "second_course_boon", "second_dream_of_wood_skins",
  "dream_of_prestige_brackets", "third_nightmare_of_challenges", "third_course_boon", "team_color_selector", "dream_of_prestige_formatting",
  "dream_of_kill_messages", "fourth_course_boon", "second_dream_of_shopkeeper_skins", "dream_of_prestige", "golden_starting_sword", "dessert_boon"
];   // costs 1, 5, 10, 15 ... 95, 100 tarts
const bwTartCost = i => i === 0 ? 1 : i * 5;                 // 1, 5, 10, ... 100
const BW_MAIN_PATH_TOTAL = 1051;
const BW_TART_TICKETS = 750;                                 // a Ticket Tart is baked from 750 Slumber tickets

function bwDreamfeastMainPath(data) {
  if (BW_MAIN_PATH_KEYS.length !== 21) return null;           // not configured yet: card falls back to a plain challenge
  const bw = getPathValue(data, ["rawStats", "Bedwars"]) || (data && data.bedwars) || {};
  const boon = bw.boon || {}, feast = bw.dreamfeast || {}, toggles = bw.toggles || {}, slumb = bw.slumber || {};
  const owned = key => {                                      // same unlock test the Dreamfeast page uses
    const lower = key.toLowerCase();
    return Boolean(boon[key] || boon[lower] || boon[key.replace('_boon', '')] || feast[key] || feast[lower] || feast[`${key}_boon`] || toggles[key] || toggles[lower]);
  };
  let spent = 0;                                              // Tarts already spent reaching the main-path items owned
  BW_MAIN_PATH_KEYS.forEach((key, i) => { if (owned(key)) spent += bwTartCost(i); });
  const bag = (slumb.quest && slumb.quest.item) || slumb.item || {};
  const have = bag.slumber_item_ticket_tart || 0;   // Tarts baked but not yet spent, in inventory
  const tickets = slumb.slumber_ticket !== undefined ? slumb.slumber_ticket : (slumb.tickets || 0);
  const ready = Math.floor(tickets / BW_TART_TICKETS);        // more Tarts they could bake right now (750 tickets each)
  const total = spent + have + ready;
  return {
    current: spent,
    note: `${spent.toLocaleString()} spent · ${have.toLocaleString()} owned · ${ready.toLocaleString()} ready to bake = ${total.toLocaleString()} total Tarts`
  };
}

const CustomChallengeTrackers = {
  "bedwars:luciddreamsoffeastfood": { compute: bwDreamfeastMainPath, max: BW_MAIN_PATH_TOTAL, unit: "Tarts" },
  "blitz:brutalwarrior": { path: ["rawStats", "HungerGames", "exp_warrior"], max: 10000 },
  "donkeytamermaster": { path: ["rawStats", "HungerGames", "exp_donkeytamer"], max: 10000 },
  "firstranger": { path: ["rawStats", "HungerGames", "exp_ranger"], max: 10000 },
  "phoenixmaster": { path: ["rawStats", "HungerGames", "exp_phoenix"], max: 10000 },
  "iveseenitall": {
  paths: [
    { path: ["rawStats", "GingerBread", "gold_trophy_canyon"], req: 1, label: "Canyon" },
    { path: ["rawStats", "GingerBread", "gold_trophy_olympus"], req: 1, label: "Olympus" },
    { path: ["rawStats", "GingerBread", "gold_trophy_junglerush"], req: 1, label: "Jungle Rush" },
    { path: ["rawStats", "GingerBread", "gold_trophy_retro"], req: 1, label: "Retro" },
    { path: ["rawStats", "GingerBread", "gold_trophy_hypixelgp"], req: 1, label: "Hypixel GP" }
  ],
  max: 5
},
"veteran": { path: ["rawAchievements", "walls3_jack_of_all_trades"], max: 12 },
"blitz:jackofalltrades": { path: ["rawAchievements", "blitz_kit_collector"], max: 31 },
// Exact "Game:Title" keys (punctuation kept) win over the stripped keys above. UHC has a tiered "Champion" (wins) and the
// challenge "Champion!" (Champion rank) that both strip to "champion", so this one needs the exact key.
"UHC:Champion!": { path: ["rawStats", "UHC", "score"], max: 10210 },   // Champion rank = 10,210 score (change if wrong)

// Pit (rawStats.Pit.pit_stats_ptl)
"pit:bountyhunter":      { path: ["rawStats", "Pit", "pit_stats_ptl", "bounties_of_500g_with_bh"], max: 30 },
"pit:ingotscollector":   { path: ["rawStats", "Pit", "pit_stats_ptl", "ingots_picked_up"], max: 2000 },
"pit:goldentreat":       { path: ["rawStats", "Pit", "pit_stats_ptl", "ghead_eaten"], max: 1000 },
"pit:goldenage":         { path: ["rawStats", "Pit", "pit_stats_ptl", "extra_from_trickle_down"], max: 1000 },
"pit:infinitequiver":    { path: ["rawStats", "Pit", "pit_stats_ptl", "endless_quiver_arrows"], max: 1500 },
"pit:luckydiamond":      { path: ["rawStats", "Pit", "pit_stats_ptl", "lucky_diamond_pieces"], max: 50 },
"pit:immininghere":        { path: ["rawStats", "Pit", "pit_stats_ptl", "obsidian_broken"], max: 100 },
"pit:nosferatu":         { path: ["rawStats", "Pit", "pit_stats_ptl", "vampire_healed_hp"], max: 15000 },
"pit:raginghunger":      { path: ["rawStats", "Pit", "pit_stats_ptl", "rage_potatoes_eaten"], max: 100 },


// Blitz: closest Ultimate kit to 10,000 kit XP
"blitz:ultimatecompletist": { compute: blitzUltimateProgress, max: 10000, unit: "XP" },

// Challenge progress trackers added from the achievement list.
"arenabrawl:discostar":      { path: ["rawStats", "Arena", "wins"], max: 3000, unit: "wins" },     // Disco Hat: 3,000 Arena Brawl wins
"paintball:godfather":       { compute: d => pbPerkBar(d, "godfather"), max: 30 },                 // Godfather XXX: killstreak level 30 (stat is 0-indexed)
"paintball:endurance":       { compute: d => pbPerkBar(d, "endurance"), max: 30 },                 // Endurance XXX: killstreak level 30 (stat is 0-indexed)
"easter:springhero":         { path: ["rawStats", "Walls3", "shaman_b_activations_deathmatch"], max: 100, unit: "triggers" },  // Shaman Heroism (passive 1 = skill b) in Deathmatch
"blitz:ultimateprestiger":   { compute: blitzUltimateProgress, max: 10000, unit: "XP", gated: true },   // closest Ultimate kit to 10k XP (prestiging it is the unlock)
"blitz:evenshinier":         { compute: blitzEvenShinierProgress, max: 100, gated: true },          // closest kit toward a Prestige II (buying it is the unlock)
"tntgames:jackofallwizards": { compute: tntWizardsProgress, max: 9, unit: "classes" },             // 250 kills with each of 9 Wizard classes
"tntgames:grandmaster":      { compute: tntGrandMasterProgress, max: 5, unit: "modes" },            // Grand Master hat: 150 wins in each of the 5 modes
"tntgames:2fancy4me":        { compute: tntFancyProgress, max: 5000, unit: "kills", gated: true },  // highest-kill Wizards class toward 5,000 kills (buying the alternate effect is the unlock)
"smashheroes:reachingthestars": { compute: smashPrestigeProgress, max: 5 },                        // prestige a hero 5 times (pg_<HERO>)
"smashheroes:youngapprenticeyouarenot": { compute: smashYoungApprenticeProgress, max: 6, unit: "steps" },  // 5 prestiges + the Master Skin
"warlords:warlord":          { compute: warlordsClosestProgress, max: 90, unit: "level" },         // closest class to Lv90
"warlords:itshines":         { compute: warlordsItShinesProgress, max: 250, unit: "wins" },
"megawalls:completionist":   { compute: mwCompletionistProgress, max: 5000, unit: "CP", gated: true },  // closest class to Prestige V (prestiging it is the unlock)
"megawalls:magnate":         { compute: mwMagnateProgress, max: 2000, unit: "CP", gated: true },        // closest class to Prestige IV
"megawalls:wunderbar":       { compute: mwWunderbarProgress, max: 1000, unit: "CP", gated: true },      // closest class to Prestige III
"blitz:collector":           { compute: blitzCollectorProgress, max: 3, unit: "kits" },                // 3 kits at max level (10)
"speeduhc:masterofmasters":  { compute: suhcMasterProgress, max: 2000, unit: "kills", gated: true },    // closest Mastery to its 2,000-kill prestige requirement
"skywars:kitconnoisseur":    { compute: swKitConnoisseurProgress, max: 38, unit: "kits" },               // win a solo game with every standard kit
"skywars:diggingthroughthedescent": { compute: swDiggingProgress, max: 78, unit: "opals" },              // Archeologist kit: opals on the Angel's Descent route
"skywars:blasphemous":       { compute: swBlasphemousProgress, max: 149, unit: "opals" },                // Fallen Angel kit: opals on the Angel's Descent route
"murdermystery:murdererspinnacle": { compute: mmMurdererProgress, max: 19, unit: "challenges" },         // all Classic Descent challenges
"murdermystery:alphaspinnacle":    { compute: mmAlphaProgress, max: 17, unit: "challenges" },            // all Infection Descent challenges
"murdermystery:assassinspinnacle": { compute: mmAssassinProgress, max: 15, unit: "challenges" },         // all Assassins Descent challenges
}
mergeAdminAchData();

// Progress bars and text added on the admin page (assets/js/achievement-data.js, loaded before this file). They win over
// the built-in tips (TAG_DB) and trackers. A bar adds up its parts: a number counts as itself, a list as its length,
// true as 1; upTo caps a part, and an unfinished labelled part is listed under the bar.
function adminValue(data, dotPath) {
  const v = getPathValue(data, String(dotPath).split('.'));
  return typeof v === 'number' ? v : Array.isArray(v) ? v.length : v === true ? 1 : (v && typeof v === 'object') ? Object.keys(v).length : 0;
}
function adminBarProgress(data, bar) {
  let current = 0; const missing = [];
  bar.parts.forEach(p => {
    const v = adminValue(data, p.path), counted = p.upTo ? Math.min(v, p.upTo) : v;
    current += counted;
    if (p.label && p.upTo && v < p.upTo) missing.push(p.upTo > 1 ? `${p.label} (${v.toLocaleString()}/${p.upTo.toLocaleString()})` : p.label);
  });
  return { current, note: missing.length ? 'Missing: ' + missing.join(', ') : undefined };
}
function mergeAdminAchData() {
  const D = window.LS_ACH_DATA;
  if (!D || !Array.isArray(D.entries)) return;
  D.entries.forEach(e => {
    if (!e || !e.game || !e.title) return;
    const k = `[${e.game}] ${e.title}`;
    if (e.desc || e.tip || e.secret) {
      const t = Object.assign({}, TAG_DB[k] || TAG_DB[e.title] || {});
      if (e.desc) t.desc = e.desc;
      if (e.tip) t.tip = e.tip;
      if (e.secret && ![].concat(t.type || []).includes('Secret')) t.type = [].concat(t.type || [], 'Secret');
      TAG_DB[k] = t;
    }
    if (e.bar && Array.isArray(e.bar.parts) && e.bar.parts.length && e.bar.target > 0) {
      const bar = e.bar;
      CustomChallengeTrackers[`${e.game}:${e.title}`] = { compute: d => adminBarProgress(d, bar), max: bar.target, unit: bar.unit || '' };
    }
  });
}

// Case-insensitive object walk, so "uhc" / "UHC" style key mistakes cannot silently give 0.
function getPathValue(obj, path) {
  let val = obj;
  for (const key of path) {
    if (val === undefined || val === null || typeof val !== 'object') return undefined;
    if (key in val) { val = val[key]; continue; }
    const hit = Object.keys(val).find(k => k.toLowerCase() === String(key).toLowerCase());
    val = hit === undefined ? undefined : val[hit];
  }
  return val;
}


const BLITZ_ULTIMATES = [
  { stat: "exp_warrior", name: "Warrior" }, { stat: "exp_donkeytamer", name: "Donkeytamer" },
  { stat: "exp_ranger", name: "Ranger" }, { stat: "exp_phoenix", name: "Phoenix" }, { stat: "exp_milkman", name: "Milkman" }
];
function blitzUltimateProgress(data) {
  let best = { name: null, xp: 0 };
  BLITZ_ULTIMATES.forEach(k => {
    const xp = getPathValue(data, ["rawStats", "HungerGames", k.stat]);
    if (typeof xp === 'number' && xp >= best.xp) best = { name: k.name, xp };
  });
  const closest = best.name || "Warrior";
  return { current: best.xp, note: `Closest: ${closest}` };
}

const TNT_WIZARD_CLASSES = [
  ["new_firewizard_kills", "Fire"], ["new_icewizard_kills", "Ice"], ["new_witherwizard_kills", "Wither"],
  ["new_kineticwizard_kills", "Kinetic"], ["new_bloodwizard_kills", "Blood"], ["new_toxicwizard_kills", "Toxic"],
  ["new_hydrowizard_kills", "Hydro"], ["new_ancientwizard_kills", "Ancient"], ["new_stormwizard_kills", "Storm"]
];
function tntWizardsProgress(data) {                    // Jack-of-all-Wizards: 250 kills with each Wizard class
  let done = 0; const missing = [];
  TNT_WIZARD_CLASSES.forEach(([stat, name]) => {
    const k = getPathValue(data, ["rawStats", "TNTGames", stat]) || 0;
    if (k >= 250) done++; else missing.push(`${name} (${k}/250)`);
  });
  return { current: done, note: missing.length ? `Need: ${missing.join(", ")}` : `All ${TNT_WIZARD_CLASSES.length} classes done` };
}

function tntFancyProgress(data) {                       // 2fancy4me: closest Wizards class to 5,000 kills (that unlocks its alternate effect)
  let best = { name: null, k: -1 };
  TNT_WIZARD_CLASSES.forEach(([stat, name]) => { const k = getPathValue(data, ["rawStats", "TNTGames", stat]); if (typeof k === 'number' && k > best.k) best = { name, k }; });
  if (!best.name) return { current: 0 };
  return { current: Math.min(best.k, 5000), note: `Closest: ${best.name} (${best.k.toLocaleString()} kills)` };
}

const TNT_GM_MODES = [
  ["wins_tntrun", "TNT Run"], ["wins_pvprun", "PVP Run"], ["wins_bowspleef", "Bow Spleef"],
  ["wins_tntag", "TNT Tag"], ["wins_capture", "TNT Wizards"]
];
function tntGrandMasterProgress(data) {                 // Grand Master: 150 wins in each of the 5 TNT Games modes
  let done = 0; const missing = [];
  TNT_GM_MODES.forEach(([stat, name]) => {
    const w = getPathValue(data, ["rawStats", "TNTGames", stat]) || 0;
    if (w >= 150) done++; else missing.push(`${name} (${w}/150)`);
  });
  return { current: done, note: missing.length ? `Missing: ${missing.join(", ")}` : `All 5 modes done` };
}

function smashPrestigeProgress(data) {                 // Reaching the Stars: prestige a hero 5 times (pg_<HERO>, level 20 lets you prestige)
  const ss = getPathValue(data, ["rawStats", "SuperSmash"]) || {};
  let best = { hero: null, pg: -1, lv: 0 };
  Object.keys(ss).forEach(k => {
    if (!k.startsWith("lastLevel_")) return;
    const hero = k.slice(10), pg = ss["pg_" + hero] || 0, lv = ss[k] || 0;
    if (pg > best.pg || (pg === best.pg && lv > best.lv)) best = { hero, pg, lv };
  });
  if (!best.hero) return { current: 0 };
  const disp = best.hero.toLowerCase().split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return { current: best.pg, note: `Closest: ${disp} (Prestige ${best.pg}, Lv ${best.lv}/20)` };
}
function smashYoungApprenticeProgress(data) {          // Young Apprentice: 5 prestiges on a hero, then the Master Skin = 6 steps
  const ss = getPathValue(data, ["rawStats", "SuperSmash"]) || {};
  const best = smashBestPrestigeHero(ss);
  const pg = best ? Math.min(5, best.pg) : 0;
  const hasSkin = Object.keys(ss).some(k => k.startsWith("masterArmor_") && ss[k] === true);
  const disp = best ? smashHeroName(best.hero) : null;
  return { current: pg + (hasSkin ? 1 : 0), note: hasSkin ? "Master Skin unlocked" : disp ? `Closest: ${disp} (Prestige ${pg}/5)` : "Prestige a hero 5 times, then buy its Master Skin" };
}

const WARLORDS_SPECS = [["warlords_mage_level", "Mage"], ["warlords_warrior_level", "Warrior"], ["warlords_paladin_level", "Paladin"], ["warlords_shaman_level", "Shaman"]];
function warlordsClosestProgress(data) {               // Warlord: Lv90 with any class (spec levels live in the tiered achievements)
  let best = { name: null, lv: -1 };
  WARLORDS_SPECS.forEach(([key, name]) => {
    const lv = getPathValue(data, ["rawAchievements", key]) || 0;
    if (lv > best.lv) best = { name, lv };
  });
  if (!best.name) return { current: 0 };
  return { current: best.lv, note: `Closest: ${best.name} (Lv ${best.lv})` };
}

function warlordsItShinesProgress(data) {
  const bg = getPathValue(data, ["rawStats", "Battleground"]) || {};
  let best = { name: null, wins: 0 };
  WARLORDS_CLASSES.forEach(cls => {
    const w = typeof bg["wins_" + cls] === "number" ? bg["wins_" + cls] : 0;
    if (w > best.wins) best = { name: cls.charAt(0).toUpperCase() + cls.slice(1), wins: w };
  });
  return {
    current: Math.min(best.wins, 250),
    note: best.name ? `Best class: ${best.name} (${best.wins.toLocaleString()} wins)` : "No Warlords class wins yet"
  };
}

const MW_CP_CLASSES = ["angel", "arcanist", "assassin", "automaton", "blaze", "cow", "creeper", "dragon", "dreadlord", "enderman", "golem", "herobrine", "hunter", "moleman", "phoenix", "pigman", "pirate", "renegade", "shaman", "shark", "sheep", "skeleton", "snowman", "spider", "squid", "werewolf", "zombie"];
function mwClosestToCp(data, target, pres) {           // closest class to a prestige's class-point cost (rawStats.Walls3.<class>_class_points)
  const w = getPathValue(data, ["rawStats", "Walls3"]) || {};
  let best = { name: null, cp: -1 };
  MW_CP_CLASSES.forEach(c => { const cp = w[c + "_class_points"] || 0; if (cp > best.cp) best = { name: c, cp }; });
  if (!best.name) return { current: 0 };
  const disp = best.name.charAt(0).toUpperCase() + best.name.slice(1);
  return { current: Math.min(best.cp, target), note: best.cp >= target ? `${disp} ready for Prestige ${pres} (${best.cp.toLocaleString()} CP)` : `Closest: ${disp} (${best.cp.toLocaleString()} CP)` };
}
function mwCompletionistProgress(data) { return mwClosestToCp(data, 5000, "V"); }    // Completionist: Prestige V (5,000 CP)
function mwMagnateProgress(data) { return mwClosestToCp(data, 2000, "IV"); }         // Magnate: Prestige IV (2,000 CP)
function mwWunderbarProgress(data) { return mwClosestToCp(data, 1000, "III"); }      // Wunderbar: Prestige III (1,000 CP)
function blitzCollectorProgress(data) {                // Collector: unlock 3 max-level (10) kits
  const bk = data.blitzKits || {}, done = Object.values(bk).filter(l => typeof l === "number" && l >= 10).length;
  return { current: Math.min(done, 3), note: done >= 3 ? `${done} kits at level 10` : `${done} / 3 kits at level 10` };
}
function suhcMasterProgress(data) {                     // Master of Masters: prestige a Mastery (2,000 kills with it is the requirement)
  const s = getPathValue(data, ["rawStats", "SpeedUHC"]) || {};
  let best = { name: null, k: -1 };
  Object.keys(s).forEach(key => { const m = /^kills_mastery_(.+)$/.exec(key); if (m && typeof s[key] === 'number' && s[key] > best.k) best = { name: m[1], k: s[key] }; });
  if (!best.name) return { current: 0 };
  const disp = best.name.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return { current: Math.min(best.k, 2000), note: `Closest: ${disp} (${best.k.toLocaleString()} kills)` };
}
// Wave 2 cosmetic / kit / prestige gates (TNT Games, Build Battle, Duels, Speed UHC). Each returns rows (to buy) and
// ownedRows (owned) like the other cost fns. An "own any one of a category" gate lists no owned rows (no priced table
// for the whole category), so the note carries the owned state; prices are the maintainer's figures from tips.js.
function speedUhcFirstKit(data) {                            // Feels Good Man: unlock any kit (cheapest 2,500)
  const owned = getPathValue(data, ["rawStats", "SpeedUHC", "packages"]) || [];
  const has = owned.some(p => typeof p === 'string' && p.startsWith("kit_basic_"));
  return has ? { remaining: 0, done: true, rows: [], ownedRows: [], note: 'A kit is unlocked' }
             : { remaining: 2500, done: false, rows: [{ name: 'Cheapest kit', price: 2500 }], ownedRows: [], note: 'Unlock any kit, cheapest shown' };
}
function speedUhcPrestigeMastery(data) {                     // Master of Masters: prestige a Mastery (250,000 plus 2,000 kills)
  const owned = getPathValue(data, ["rawStats", "SpeedUHC", "packages"]) || [];
  const has = owned.some(p => typeof p === 'string' && p.startsWith("mastery_") && p.endsWith("_prestige"));
  return has ? { remaining: 0, done: true, rows: [], ownedRows: [], note: 'A Mastery has been prestiged' }
             : { remaining: 250000, done: false, rows: [{ name: 'Prestige a Mastery', price: 250000 }], ownedRows: [], note: 'Needs 2,000 kills with that Mastery first' };
}
const TNT_FANCY_KEY = "[TNT Games] 2fancy4me";
function tntAltEffect(data) {                                // 2fancy4me: own an alternative effect for TNT Wizards (100,000)
  // Ownership comes from the achievement itself: the *_alternate_effects_status stats read true without an effect owned.
  const has = isTagObtained(TNT_FANCY_KEY);
  return has ? { remaining: 0, done: true, rows: [], ownedRows: [{ name: 'Alternative effect', price: 100000 }], note: 'An alternate effect is owned' }
             : { remaining: 100000, done: false, rows: [{ name: 'Alternative effect', price: 100000 }], ownedRows: [], note: 'Needs 5,000 kills with that wizard class first' };
}
// Build Battle hats [package id, name, coin price]. The Master Builder Hat needs every one of these unlocked first.
const BB_HATS = [
  ["summer_hat", "Summer Hat", 900], ["winter_hat", "Winter Hat", 900], ["scholars_cap", "Scholar's Cap", 900],
  ["builder_hat", "Builder Hat", 1000], ["creeper_head", "Creeper Head Hat", 1200], ["zombie_skull", "Zombie Skull Hat", 1200],
  ["skeleton_skull", "Skeleton Skull Hat", 1200], ["wither_skull", "Wither Skull Hat", 1200],
  ["luminous_hat", "Luminous Hat", 1200], ["bakers_hat", "Baker's Hat", 1200],
  ["scotland_hat", "Scotland Hat", 1500], ["canada_hat", "Canada Hat", 1500], ["miners_hat", "Miner's Hat", 1500],
  ["desert_hat", "Desert Hat", 1500], ["lumberjack_hat", "Lumberjack Hat", 1500], ["goldigger", "Goldigger Hat", 1500],
  ["bankers_draught", "Banker's Draught Hat", 1500],
  ["batters_helmet", "Batter's Helmet", 1800], ["the_milkman", "The Milkman Hat", 1800], ["the_superfan", "The Superfan Hat", 1800],
  ["the_attendant", "The Attendant Hat", 1800],
  ["over_the_rainbow", "Over The Rainbow Hat", 2000], ["frying_pan", "Frying Pan Hat", 2000], ["spaceman_helmet", "Spaceman Helmet", 2000],
  ["forester_hat", "Forest Hat", 5000], ["treasure_hat", "Treasure Hat", 10000], ["bounty_hat", "Bounty Hat", 10000],
  ["jumpman_hat", "Jumpman Hat", 10000], ["gnome_hat", "Gnome Hat", 20000], ["let_there_be_light_hat", "Let There Be Light Hat", 30000],
  ["shocked_hat", ":o Hat", 50000], ["shiny_hat", "Shiny Hat", 75000], ["hardcore_hat", "Hardcore Hat", 75000],
  ["boogie_woogie_hat", "Boogie Woogie Hat", 100000], ["musician_hat", "Musician Hat", 100000]
];
const bbOwnsHat = (owned, id) => owned.has(id) || owned.has("hats_" + id);
function bbHatMaster(data) {                                 // The Hat Master: unlock the Master Builder Hat (needs every prior hat)
  const owned = new Set(getPathValue(data, ["rawStats", "BuildBattle", "packages"]) || []);
  const ownedRows = [], rows = []; let remaining = 0;
  BB_HATS.forEach(([id, name, price]) => { if (bbOwnsHat(owned, id)) ownedRows.push({ name, price }); else { remaining += price; rows.push({ name, price }); } });
  const hasMaster = bbOwnsHat(owned, "master_builder_hat");
  if (hasMaster) ownedRows.push({ name: "Master Builder Hat", price: 133337 }); else { remaining += 133337; rows.push({ name: "Master Builder Hat", price: 133337 }); }
  return { remaining, done: hasMaster, doneLabel: 'Owned', rows, ownedRows,
    note: hasMaster ? 'Master Builder Hat owned' : `${ownedRows.length} / ${BB_HATS.length} hats owned, then the Master Builder Hat` };
}
const BB_LEGACY_HATS = ["summer_hat", "winter_hat", "scholars_cap", "builder_hat", "creeper_head", "zombie_skull", "skeleton_skull", "wither_skull", "scotland_hat", "canada_hat", "miners_hat", "desert_hat", "lumberjack_hat", "batters_helmet", "the_milkman", "the_superfan", "the_attendant", "luminous_hat", "bakers_hat", "goldigger", "bankers_draught", "over_the_rainbow", "frying_pan", "spaceman_helmet", "forester_hat", "treasure_hat", "bounty_hat", "jumpman_hat", "gnome_hat", "let_there_be_light_hat", "shocked_hat", "shiny_hat", "hardcore_hat", "boogie_woogie_hat", "musician_hat", "master_builder_hat", "tnt_hat", "emerald_hat", "ancient_hat"];
function bbFancyHat(data) {                                  // Fancy: buy and equip any hat (cheapest 900)
  const owned = getPathValue(data, ["rawStats", "BuildBattle", "packages"]) || [];
  const has = owned.some(p => typeof p === 'string' && (p.startsWith("hats_") || BB_LEGACY_HATS.includes(p)));
  return has ? { remaining: 0, done: true, rows: [], ownedRows: [], note: 'A hat is owned' }
             : { remaining: 900, done: false, rows: [{ name: 'Summer hat', price: 900 }], ownedRows: [], note: 'Buy and equip any hat, cheapest shown' };
}
function duelsFirstGlyph(data) {                             // Express Yourself: own a Bridge glyph (cheapest 5,000)
  const owned = getPathValue(data, ["rawStats", "Duels", "packages"]) || [];
  const has = owned.some(p => typeof p === 'string' && p.startsWith("glyph_"));
  return has ? { remaining: 0, done: true, rows: [], ownedRows: [], note: 'A glyph is owned' }
             : { remaining: 5000, done: false, rows: [{ name: 'Cheapest glyph', price: 5000 }], ownedRows: [], note: 'Buy any Bridge glyph, cheapest shown' };
}

// ---- Perk ladders: the raw stat is the 0-indexed highest tier owned (stat 2 = level III), so level = stat + 1. ----
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
function perkLadderCost(data, game, key, ladder, label) {
  const stat = getPathValue(data, ["rawStats", game, key]);
  const maxT = ladder.length;
  const lvl = typeof stat === 'number' ? Math.min(maxT, stat + 1) : 0;   // tiers owned
  const rows = [], ownedRows = []; let remaining = 0;
  for (let t = 1; t <= lvl; t++) ownedRows.push({ name: `${label} ${ROMAN[t]}`, price: ladder[t - 1] });
  for (let t = lvl + 1; t <= maxT; t++) { remaining += ladder[t - 1]; rows.push({ name: `${label} ${ROMAN[t]}`, price: ladder[t - 1] }); }
  return { remaining, done: lvl >= maxT, doneLabel: 'Maxed', rows, ownedRows, note: lvl >= maxT ? `${label} maxed` : `${label} ${ROMAN[lvl] || 0} / ${ROMAN[maxT]}` };
}
const VZ_LOOT_DROPS = [2500, 5000, 10000, 20000, 40000, 100000, 120000, 140000, 160000, 180000, 200000];   // Loot Drops Survivor I..XI
const WALLS_BERSERK = [4600, 5500, 8500];       // Berserk I..III (Conan the Barbarian)
const WALLS_VAMPIRISM = [4600, 5500, 6500];     // Vampirism I..III (This isn't VampireZ...)

// Walls classic starter kits: [package id, name, tier-1 unlock price]. "MOAR!!" = unlock 15 of them.
const WALLS_STARTERS = [
  ["chef", "Chef", 350], ["redstone_expert", "Redstone Expert", 350], ["snack_lover", "Snack Lover", 350],
  ["guitarist", "Guitarist", 350], ["necromancer", "Necromancer", 350], ["farmer", "Farmer", 350],
  ["step", "Watch Your Step!", 350], ["trap_engineer", "Trap Engineer", 350], ["escapist", "Escapist", 350],
  ["hunter", "Hunter", 1350], ["bacon", "Bacon", 1350], ["cats_eye", "Cat's Eye", 1350],
  ["sage", "Sage", 1450], ["artisan", "Artisan", 1590], ["fisherman", "Fisherman", 2900],
  ["bomberman", "Bomberman", 2900], ["smart_boy", "Smart Boy", 2900], ["ready", "Ready For Anything", 2900],
  ["blacksmith", "Blacksmith", 2900], ["chemist", "Chemist", 2900], ["master_troll", "Master Troll", 3000],
  ["fireproof", "Fireproof", 3300], ["ecologist", "Ecologist", 3500], ["lazyman", "Lazy Man", 5400]
];
function wallsStarterKits(data, target) {   // MOAR!!: unlock `target` (15) starter kits (buying tier 1 unlocks one)
  const owned = new Set(getPathValue(data, ["rawStats", "Walls", "packages"]) || []);
  const ownedRows = [], unowned = [];
  WALLS_STARTERS.forEach(([id, name, price]) => { (owned.has(id) ? ownedRows : unowned).push({ name, price }); });
  const have = ownedRows.length, need = Math.max(0, target - have);
  const buy = unowned.sort((a, b) => a.price - b.price).slice(0, need);
  const remaining = buy.reduce((s, r) => s + r.price, 0);
  return { remaining, done: have >= target, rows: buy, ownedRows, note: have >= target ? `${have} starter kits unlocked` : `${have} / ${target} starter kits` };
}

// Warlords (internal game key "Battleground"): class level = the sum of its 10 upgrade lines (5 skill + 5 combat), each
// tier I..IX, so Lv90 = every line maxed. Skill/combat upgrade tiers have their own coin ladders.
const WARLORDS_CLASSES = ["warrior", "mage", "paladin", "shaman"];
const WL_SKILL_LADDER = [1560, 2350, 3750, 6400, 11500, 21900, 43750, 91900, 202500];   // skill upgrade tiers I..IX
const WL_COMBAT_LADDER = [780, 1175, 1875, 3200, 5750, 10950, 21875, 45950, 101250];     // combat upgrade tiers I..IX
const WL_SKILL_LINES = ["skill1", "skill2", "skill3", "skill4", "skill5"];
const WL_COMBAT_LINES = [["health", "Health"], ["energy", "Energy"], ["cooldown", "Cooldown"], ["critchance", "Crit Chance"], ["critmultiplier", "Crit Multiplier"]];
function wlClassLevel(bg, cls) {
  let s = 0;
  WL_SKILL_LINES.forEach(l => { s += Math.min(9, Math.max(0, bg[cls + "_" + l] || 0)); });
  WL_COMBAT_LINES.forEach(([l]) => { s += Math.min(9, Math.max(0, bg[cls + "_" + l] || 0)); });
  return s;
}
function warlordMaxCost(data) {   // Warlord: reach Lv90 with any class = fully upgrade the closest class
  const bg = getPathValue(data, ["rawStats", "Battleground"]) || {};
  let best = null;
  WARLORDS_CLASSES.forEach(cls => {
    const lv = getPathValue(data, ["rawAchievements", "warlords_" + cls + "_level"]) || wlClassLevel(bg, cls);
    if (!best || lv > best.lv) best = { cls, lv };
  });
  const cls = best.cls, disp = cls.charAt(0).toUpperCase() + cls.slice(1);
  const rows = [], ownedRows = []; let remaining = 0;
  const addLine = (line, ladder, lname) => {
    const t = Math.min(9, Math.max(0, bg[cls + "_" + line] || 0));
    for (let i = 1; i <= t; i++) ownedRows.push({ name: `${disp} ${lname} ${ROMAN[i]}`, price: ladder[i - 1] });
    for (let i = t + 1; i <= 9; i++) { remaining += ladder[i - 1]; rows.push({ name: `${disp} ${lname} ${ROMAN[i]}`, price: ladder[i - 1] }); }
  };
  WL_SKILL_LINES.forEach((l, idx) => addLine(l, WL_SKILL_LADDER, "Skill " + (idx + 1)));
  WL_COMBAT_LINES.forEach(([l, nm]) => addLine(l, WL_COMBAT_LADDER, nm));
  return { remaining, done: best.lv >= 90, doneLabel: 'Maxed', rows, ownedRows, note: best.lv >= 90 ? `${disp} at Lv90` : `Closest: ${disp} (Lv ${best.lv} / 90)` };
}
// Mad Skills, Yo! / Extensive Training: every skill (or combat) upgrade of one class at IX. Shows the cheapest class to finish.
function warlordUpgradeGroupCost(data, group, groupLabel) {
  const bg = getPathValue(data, ["rawStats", "Battleground"]) || {};
  const isSkill = group === "skill";
  const ladder = isSkill ? WL_SKILL_LADDER : WL_COMBAT_LADDER;
  const lines = isSkill ? WL_SKILL_LINES.map((l, idx) => [l, "Skill " + (idx + 1)]) : WL_COMBAT_LINES;
  let best = null;
  for (const cls of WARLORDS_CLASSES) {
    const disp = cls.charAt(0).toUpperCase() + cls.slice(1);
    let remaining = 0, maxedLines = 0;
    const rows = [], ownedRows = [];
    for (const [line, lname] of lines) {
      const t = Math.min(9, Math.max(0, bg[cls + "_" + line] || 0));
      if (t >= 9) maxedLines++;
      for (let i = 1; i <= t; i++) ownedRows.push({ name: `${disp} ${lname} ${ROMAN[i]}`, price: ladder[i - 1] });
      for (let i = t + 1; i <= 9; i++) { remaining += ladder[i - 1]; rows.push({ name: `${disp} ${lname} ${ROMAN[i]}`, price: ladder[i - 1] }); }
    }
    if (maxedLines === lines.length) return { remaining: 0, done: true, doneLabel: "Maxed", rows: [], ownedRows, note: `${disp} ${groupLabel} maxed` };
    if (!best || remaining < best.remaining) best = { disp, remaining, rows, ownedRows, maxedLines };
  }
  return { remaining: best.remaining, done: false, doneLabel: "Maxed", rows: best.rows, ownedRows: best.ownedRows,
    note: `Cheapest: ${best.disp} (${best.maxedLines} / ${lines.length} ${groupLabel.toLowerCase()} maxed)` };
}
// Giddy Up!: buy a mount variation (Undying Mare or Corpse Mare, 5,000 coins each).
const WL_MOUNTS = [["undying_mare", "Undying Mare", 5000], ["corpse_mare", "Corpse Mare", 5000]];
function warlordMountCost(data) {
  const owned = new Set(getPathValue(data, ["rawStats", "Battleground", "packages"]) || []);
  const ownedRows = WL_MOUNTS.filter(([id]) => owned.has(id) || owned.has("mount_" + id)).map(([, name, price]) => ({ name, price }));
  if (ownedRows.length) return { remaining: 0, done: true, rows: [], ownedRows, note: "Mount variation owned" };
  return { remaining: 5000, done: false, rows: [{ name: "Undying Mare or Corpse Mare", price: 5000 }], ownedRows: [], note: "5,000 coins for Undying Mare or Corpse Mare" };
}
// Big Time (Pit): max out the renown shop. Every upgrade with its renown cost per tier (pit.wiki/Renown). The keys and
// tier counts are exactly what a maxed player (oJakey) has in Pit.profile.renown_unlocks: one entry per bought tier,
// tiers counted from 0. Total 3,420 renown.
const PIT_RENOWN_SHOP = [
  ["tenacity", "Tenacity", [10, 50]], ["scam_artist", "Scam Artist", [10, 20, 30, 40, 50]],
  ["renown_gold_boost", "Renown Gold Boost", [5, 10, 10, 10, 10, 10, 10, 10, 10, 10]],
  ["xp_bump", "Renown XP Bump", [5, 10, 10, 10, 10, 10, 20, 40, 80, 160]],
  ["mysticism", "Mysticism", [10, 5, 5, 10, 5, 10, 10, 15, 20, 25]], ["contractor", "Contractor", [5, 5, 10, 15, 15]],
  ["fish_maxxing", "Fish Maxxing", [5, 5, 5, 5]], ["fishing_club", "Fishing Club", [5, 5, 5, 5, 10]],
  ["extra_hearts", "Extra Hearts", [20, 100]], ["armory", "Armory", [5, 5, 5, 5]], ["heresy", "Heresy", [10, 20, 50]],
  ["divine_intervention", "Divine Intervention", [50, 50, 50]], ["echest_space", "Inventory Management", [50, 100, 150]],
  ...[
    [5, "autobuy|Autobuy", "unlock_iron_pack|Iron Pack", "unlock_obsidian_stack|Obsidian Stack", "own_carpentry|Do Your Own Carpentry"],
    [10, "unlock_perk_overheal|Overheal", "unlock_perk_barbarian|Barbarian", "impatient|Impatient", "unlock_combat_spade|Combat Spade",
      "beastmode_bundle|Beastmode", "unlock_bounty_solvent|Bounty Solvent", "fancy_hat|Fancy Hat", "unlock_perk_coop_cat|Co-op Cat",
      "cool_conclave|Cool Conclave", "launch_trail_superb|Superb Launch Trail"],
    [15, "unlock_perk_dirty|Dirty", "unlock_perk_rambo|Rambo", "unlock_perk_assistant_streaker|Assistant Streaker", "unlock_first_aid_egg|First-Aid Egg", "yummy|Yummy"],
    [20, "unlock_diamond_leggings|Diamond Leggings", "unlock_perk_olympus|Olympus", "hermit_bundle|Hermit", "unlock_perk_marathon|Marathon",
      "unlock_perk_recon|Recon", "unlock_jump_boost_potion|Jump Boost IV", "very_yummy|Very Yummy", "unlock_tactical_insertion|Tactical Insertion",
      "unlock_Pants Bundle|Pants Bundle"],
    [25, "unlock_perk_first_strike|First Strike", "apollo|Apollo"],
    [30, "launch_trail_blazing|Blazing Launch Trail", "unlock_perk_soup|Soup", "promotion|Promotion"],
    [35, "pure_rage|Pure Rage"],
    [40, "extra_perk_slot|Extra Perk Slot", "highlander_bundle|Highlander", "unlock_perk_conglomerate|Conglomerate",
      "unlock_perk_kung_fu_knowledge|Kung Fu Knowledge", "raw_numbers|Raw Numbers", "one_upper|One Upper"],
    [45, "unlock_perk_thick|Thick"],
    [50, "extra_killstreak_slot|Extra Killstreak Slot", "the_way|The Way", "self_confidence|Self-Confidence", "launch_trail_bang|Bang Launch Trail", "uberstreak_bundle|Uberstreak"],
    [60, "grand_finale_bundle|Magnum Opus"], [80, "xp_industrial|Experience-Industrial Complex"],
    [100, "fast_pass|Fast Pass", "bounty_cloak|Bounty Cloak"], [150, "to_the_moon_bundle|To the Moon"], [300, "celebrity|Celebrity"]
  ].flatMap(([cost, ...items]) => items.map(s => [...s.split("|"), [cost]]))
];
function pitRenownShopCost(data) {
  const prof = getPathValue(data, ["rawStats", "Pit", "profile"]) || {};
  const bought = {};   // key -> set of tiers bought
  (prof.renown_unlocks || []).forEach(u => { if (u && u.key != null) (bought[u.key] = bought[u.key] || new Set()).add(u.tier || 0); });
  const rows = [], ownedRows = []; let remaining = 0;
  PIT_RENOWN_SHOP.forEach(([key, name, costs]) => costs.forEach((price, t) => {
    const label = costs.length > 1 ? `${name} ${ROMAN[t + 1]}` : name;
    if (bought[key] && bought[key].has(t)) ownedRows.push({ name: label, price });
    else { remaining += price; rows.push({ name: label, price }); }
  }));
  const have = typeof prof.renown === 'number' ? prof.renown : undefined;
  return { remaining, done: remaining === 0, doneLabel: 'Maxed', unit: 'Renown', have, rows, ownedRows,
    label: `${remaining.toLocaleString()} Renown left`,
    note: remaining === 0 ? 'Renown shop maxed' : `${ownedRows.length} / ${rows.length + ownedRows.length} upgrades bought${have !== undefined ? ` · ${have.toLocaleString()} renown to spend` : ''}` };
}
function warlordClassLevelCost(data, cls, target) {   // per-class tiered achievement: cheapest upgrades to reach Lv`target`
  const bg = getPathValue(data, ["rawStats", "Battleground"]) || {}, disp = cls.charAt(0).toUpperCase() + cls.slice(1);
  const bgLv = wlClassLevel(bg, cls);
  const rawAch = getPathValue(data, ["rawAchievements", "warlords_" + cls + "_level"]) || 0;
  const lv = bgLv > 0 ? bgLv : (rawAch >= target ? rawAch : 0);
  const steps = [];
  WL_SKILL_LINES.forEach((l, i) => { const t = Math.min(9, Math.max(0, bg[cls + "_" + l] || 0)); for (let x = t + 1; x <= 9; x++) steps.push({ name: `${disp} Skill ${i + 1} ${ROMAN[x]}`, price: WL_SKILL_LADDER[x - 1] }); });
  WL_COMBAT_LINES.forEach(([l, nm]) => { const t = Math.min(9, Math.max(0, bg[cls + "_" + l] || 0)); for (let x = t + 1; x <= 9; x++) steps.push({ name: `${disp} ${nm} ${ROMAN[x]}`, price: WL_COMBAT_LADDER[x - 1] }); });
  steps.sort((a, b) => a.price - b.price);
  const take = steps.slice(0, Math.max(0, target - lv));
  return { remaining: take.reduce((s, x) => s + x.price, 0), done: lv >= target, doneLabel: 'Maxed', rows: take, ownedRows: [], note: lv >= target ? `${disp} at Lv${target}` : `${disp} Lv ${lv} / ${target}` };
}

// ---- UHC: profession perk trees + recipes, kits, and extra-ultimate crafts. "max" is the shop's full perks+recipes
// total per profession; a profession is maxed when its three perk lines are full (a>=1, b>=3, c>=3) and all 4 recipes
// are owned. p1/p2 are the Prestige 1 / Prestige 2 fees. Recipe package ids double as the extra-ultimate cost source.
const UHC_PROF = {
  apprentice:   { max: 50924,  p1: 0,      p2: 0,      crafts: ["apprentice_helmet", "apprentice_sword", "apprentice_bow"] },
  survivalism:  { max: 51937,  p1: 25000,  p2: 150000, crafts: ["apples", "eight_steaks", "resist_pot", "seven_league_boots"] },
  engineering:  { max: 51937,  p1: 25000,  p2: 150000, crafts: ["iron_ingots", "obsidian", "tarnhelm", "philosopher_pick"] },
  alchemy:      { max: 77906,  p1: 37500,  p2: 150000, crafts: ["nether_wart", "regen_potion", "blaze_rod", "panacea"] },
  enchanting:   { max: 77906,  p1: 37500,  p2: 150000, crafts: ["enchant_bottles", "light_enchanting", "light_anvil", "book_of_thoth"] },
  toolsmithing: { max: 107625, p1: 25000,  p2: 150000, crafts: ["forge", "efficiency_pickaxe", "lumberjack_axe", "quick_pick"] },
  weaponsmith:  { max: 107625, p1: 50000,  p2: 200000, crafts: ["vorpal_sword", "power_one_book", "sharp_one_book", "dragon_sword"] },
  armorsmith:   { max: 107625, p1: 50000,  p2: 200000, crafts: ["eight_leather", "prot_book", "proj_prot_book", "dragon_armor"] },
  cooking:      { max: 107625, p1: 50000,  p2: 200000, crafts: ["melon", "eight_glowstone", "light_apple", "holy_water"] },
  hunter:       { max: 207750, p1: 100000, p2: 500000, crafts: ["arrows_economy", "saddle", "fenrir", "fate_call_craft"] },
  bloodcraft:   { max: 207750, p1: 100000, p2: 500000, crafts: ["golden_head", "pandoras_box", "cupids_bow", "fenrir"] },
  invention:    { max: 207750, p1: 100000, p2: 500000, crafts: ["backpack", "masters_compass", "enhancement_book", "lucky_shears"] },
  strategist:   { max: 225250, p1: 100000, p2: 500000, crafts: ["gold_pack", "potion_of_velocity", "the_deep", "el_dorado"] },
};
const UHC_PROF_NAME = { apprentice: "Apprentice", survivalism: "Survivalism", engineering: "Engineering", alchemy: "Alchemy", enchanting: "Enchanting", toolsmithing: "Toolsmithing", weaponsmith: "Weaponsmithing", armorsmith: "Armorsmithing", cooking: "Cooking", hunter: "Hunter", bloodcraft: "Bloodcraft", invention: "Invention", strategist: "Strategist" };
function uhcProfMaxed(u, owned, p) {
  // The perk tree (lines a/b/c full) is the reliable maxed signal; recipe ids vary, so they are not required here.
  const la = u["perk_" + p + "_line_a"] || 0, lb = u["perk_" + p + "_line_b"] || 0, lc = u["perk_" + p + "_line_c"] || 0;
  return la >= 1 && lb >= 3 && lc >= 3;
}
const uhcProfRemaining = (u, owned, p) => uhcProfMaxed(u, owned, p) ? 0 : UHC_PROF[p].max;
function uhcWealthyChampion(data) {   // Wealthy Champion: max 7 professions (the 7 cheapest to finish)
  const u = getPathValue(data, ["rawStats", "UHC"]) || {}, owned = new Set(u.packages || []);
  const profs = Object.keys(UHC_PROF).map(p => ({ p, maxed: uhcProfMaxed(u, owned, p), max: UHC_PROF[p].max }));
  const maxedCount = profs.filter(x => x.maxed).length, need = Math.max(0, 7 - maxedCount);
  const toMax = profs.filter(x => !x.maxed).sort((a, b) => a.max - b.max).slice(0, need);
  return { remaining: toMax.reduce((s, x) => s + x.max, 0), done: maxedCount >= 7,
    rows: toMax.map(x => ({ name: "Max " + UHC_PROF_NAME[x.p], price: x.max })),
    ownedRows: profs.filter(x => x.maxed).map(x => ({ name: UHC_PROF_NAME[x.p], price: x.max })),
    note: maxedCount >= 7 ? `${maxedCount} professions maxed` : `${maxedCount} / 7 professions maxed` };
}
function uhcCheapestPrestige(data, upToP2) {   // Prestigious! / Elite Prestige: cheapest profession to prestige (P1, or P1+P2)
  const u = getPathValue(data, ["rawStats", "UHC"]) || {}, owned = new Set(u.packages || []);
  const target = upToP2 ? 2 : 1;
  const already = Object.keys(UHC_PROF).some(p => (u["perk_" + p + "_prestige"] || 0) >= target);
  let best = null;
  Object.keys(UHC_PROF).forEach(p => {
    if (!UHC_PROF[p].p1) return;   // Apprentice has no prestige
    const fee = UHC_PROF[p].p1 + (upToP2 ? UHC_PROF[p].p2 : 0);
    const c = uhcProfRemaining(u, owned, p) + fee;
    // Engineering wins ties over the equally-priced Survivalism (its perks are more useful to keep prestiged).
    if (!best || c < best.c || (c === best.c && p === "engineering")) best = { p, c, fee };
  });
  if (already || !best) return { remaining: 0, done: already, rows: [], ownedRows: [], note: already ? (upToP2 ? "A profession has Prestige 1 and 2" : "A profession is prestiged") : "" };
  const p = best.p, rem = uhcProfRemaining(u, owned, p), rows = [], ownedRows = [];
  if (rem) rows.push({ name: "Max " + UHC_PROF_NAME[p], price: rem }); else ownedRows.push({ name: UHC_PROF_NAME[p], price: UHC_PROF[p].max });
  rows.push({ name: UHC_PROF_NAME[p] + " Prestige 1", price: UHC_PROF[p].p1 });
  if (upToP2) rows.push({ name: UHC_PROF_NAME[p] + " Prestige 2", price: UHC_PROF[p].p2 });
  return { remaining: best.c, done: false, rows, ownedRows, note: `Cheapest: ${UHC_PROF_NAME[p]}` };
}
const UHC_KIT_TIERS = [2500, 7500, 15000];   // kit Tier I, II, III (25,000 to tier 3)
function uhcClosestKit(u) {
  let best = null;
  Object.keys(u).forEach(k => { const m = /^kit_(.+)$/.exec(k); if (m && typeof u[k] === 'number' && (!best || u[k] > best.t)) best = { kit: m[1], t: u[k] }; });
  return best;
}
const uhcKitName = k => k.toLowerCase().split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
function uhcKitMastery(data) {   // Kit Mastery: take a kit to Tier III
  const u = getPathValue(data, ["rawStats", "UHC"]) || {};
  const best = uhcClosestKit(u), t = best ? Math.min(3, best.t) : 0, name = best ? uhcKitName(best.kit) : 'a kit';
  const rows = [], ownedRows = []; let remaining = 0;
  for (let i = 1; i <= t; i++) ownedRows.push({ name: `${name} Tier ${ROMAN[i]}`, price: UHC_KIT_TIERS[i - 1] });
  for (let i = t + 1; i <= 3; i++) { remaining += UHC_KIT_TIERS[i - 1]; rows.push({ name: `${name} Tier ${ROMAN[i]}`, price: UHC_KIT_TIERS[i - 1] }); }
  return { remaining, done: t >= 3, doneLabel: 'Maxed', rows, ownedRows, note: t >= 3 ? `${name} at Tier III` : `Closest: ${name} (Tier ${t} / 3)` };
}
function uhcAceKit(data) {   // Ace Kit: prestige a kit (Tier III + 250,000)
  const km = uhcKitMastery(data);
  return { remaining: km.remaining + 250000, done: false, rows: [...km.rows, { name: "Kit Prestige", price: 250000 }], ownedRows: km.ownedRows, note: `${km.note} + prestige` };
}
function uhcFirstCraft(data) {   // This is only the first one: unlock any Ultimate Crafting (cheapest recipe 50)
  const u = getPathValue(data, ["rawStats", "UHC"]) || {}, owned = new Set(u.packages || []);
  const any = Object.values(UHC_PROF).some(c => c.crafts.some(x => owned.has(x)));
  return any ? { remaining: 0, done: true, rows: [], ownedRows: [{ name: "Apprentice Helmet", price: 50 }], note: "A recipe is unlocked" }
             : { remaining: 50, done: false, rows: [{ name: "Apprentice Helmet", price: 50 }], ownedRows: [], note: "Cheapest recipe" };
}
// Extra-ultimate crafts: each needs certain professions maxed; `total` is the full cost (professions + the craft fee),
// so the craft fee = total - sum(required professions' max). The achievement is only confirmed by the completed flag.
// Extra-ultimate craft achievement: price the named ultimate (its entry in UHC_EXTRA_ULTS; "Daredevil" for Ghost
// Rider). The recipe is the coin unlock; once owned (or professions done) only the in-game craft remains -> "Ready".
function uhcUltimate(name) {
  return data => {
    const cfg = UHC_EXTRA_ULTS[name], u = getPathValue(data, ["rawStats", "UHC"]) || {}, owned = new Set(u.packages || []);
    const rows = [], ownedRows = []; let remaining = 0;
    cfg.profs.forEach(p => {
      if (uhcProfMaxed(u, owned, p)) ownedRows.push({ name: UHC_PROF_NAME[p], price: UHC_PROF[p].max });
      else { remaining += UHC_PROF[p].max; rows.push({ name: "Max " + UHC_PROF_NAME[p], price: UHC_PROF[p].max }); }
    });
    if (owned.has(cfg.pkg)) ownedRows.push({ name, price: cfg.craft });
    else { remaining += cfg.craft; rows.push({ name, price: cfg.craft }); }
    // Everything purchasable is owned -> show "Owned" like the site's other owned-item achievements; the hover note carries the remaining in-game action.
    return { remaining, done: remaining === 0, rows, ownedRows,
      note: remaining === 0 ? `${name} unlocked, craft it in a game` : `Needs ${cfg.profs.map(p => UHC_PROF_NAME[p]).join(' + ')} maxed` };
  };
}
function uhcDragonWarrior(data) {   // Dragon Warrior: craft Dragon Sword + Dragon Armor in one game (Weaponsmithing + Armorsmithing)
  const u = getPathValue(data, ["rawStats", "UHC"]) || {}, owned = new Set(u.packages || []);
  const rows = [], ownedRows = []; let remaining = 0;
  ["weaponsmith", "armorsmith"].forEach(p => { if (uhcProfMaxed(u, owned, p)) ownedRows.push({ name: UHC_PROF_NAME[p], price: UHC_PROF[p].max }); else { remaining += UHC_PROF[p].max; rows.push({ name: "Max " + UHC_PROF_NAME[p], price: UHC_PROF[p].max }); } });
  return { remaining, done: remaining === 0, rows, ownedRows, note: remaining === 0 ? 'Craft the Dragon Sword and Armor in one game' : 'Needs Weaponsmithing + Armorsmithing maxed' };
}
function uhcTreasureHunter(data) {   // Treasure Hunter: find El Dorado (Strategist maxed, then find it in a game)
  const u = getPathValue(data, ["rawStats", "UHC"]) || {}, owned = new Set(u.packages || []);
  const maxed = uhcProfMaxed(u, owned, "strategist");
  return { remaining: maxed ? 0 : 225250, done: maxed, rows: maxed ? [] : [{ name: "Max Strategist", price: 225250 }], ownedRows: maxed ? [{ name: "Strategist", price: 225250 }] : [], note: maxed ? "Find El Dorado in a game" : "Needs Strategist maxed" };
}
function uhcAccidentalSummoning(data) {   // Accidental Summoning: spawn a dragon from Pandora's Box (9,250 recipe)
  const owned = new Set(getPathValue(data, ["rawStats", "UHC", "packages"]) || []);
  const has = owned.has("pandoras_box");
  return has ? { remaining: 0, done: true, rows: [], ownedRows: [{ name: "Pandora's Box", price: 9250 }], note: "Pandora's Box unlocked" }
             : { remaining: 9250, done: false, rows: [{ name: "Pandora's Box", price: 9250 }], ownedRows: [], note: "Unlock Pandora's Box" };
}
// The 12 Extra Ultimates [package id, craft fee, required professions]. Extra Powerful (craft 3) and Ultimately
// Wealthy (unlock 10) pick the cheapest N, counting a profession only once across the chosen set (shared reqs).
const UHC_EXTRA_ULTS = {
  "Dice of God":        { pkg: "dice_of_god",        craft: 100000, profs: ["bloodcraft", "engineering"] },
  "Chest of Fate":      { pkg: "chest_of_fate",      craft: 75000,  profs: ["bloodcraft", "engineering", "survivalism"] },
  "Death's Scythe":     { pkg: "deaths_scythe",      craft: 200000, profs: ["bloodcraft", "weaponsmith"] },
  "Daredevil":          { pkg: "daredevil",          craft: 150000, profs: ["hunter", "bloodcraft", "survivalism"] },
  "Axe of Perun":       { pkg: "axe_of_perun",       craft: 150000, profs: ["weaponsmith", "enchanting"] },
  "Deus Ex Machina":    { pkg: "deus_ex_machina",    craft: 100000, profs: ["bloodcraft", "alchemy", "cooking"] },
  "Tablets of Destiny": { pkg: "tablets_of_destiny", craft: 250000, profs: ["engineering", "enchanting"] },
  "Exodus":             { pkg: "exodus",             craft: 350000, profs: ["cooking", "armorsmith", "bloodcraft", "engineering"] },
  "King's Rod":         { pkg: "kings_rod",          craft: 50000,  profs: ["survivalism", "engineering"] },
  "Cornucopia":         { pkg: "cornucopia",         craft: 50000,  profs: ["cooking", "engineering"] },
  "Potion of Vitality": { pkg: "potion_of_vitality", craft: 100000, profs: ["survivalism", "alchemy"] },
  "Voidbox":            { pkg: "voidbox",            craft: 50000,  profs: ["bloodcraft", "hunter"] },
};
function uhcSetCost(u, owned, names) {   // cost to unlock this set of ultimates: craft fees + union of not-yet-maxed professions
  let craft = 0; const profs = new Set();
  names.forEach(nm => { craft += UHC_EXTRA_ULTS[nm].craft; UHC_EXTRA_ULTS[nm].profs.forEach(p => profs.add(p)); });
  let profCost = 0; profs.forEach(p => { if (!uhcProfMaxed(u, owned, p)) profCost += UHC_PROF[p].max; });
  return { total: craft + profCost, profs: [...profs] };
}
function uhcCombos(arr, k) {
  const out = [];
  (function rec(start, acc) {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); }
  })(0, []);
  return out;
}
function uhcManyUltimates(targetCount, label) {
  return data => {
    const u = getPathValue(data, ["rawStats", "UHC"]) || {}, owned = new Set(u.packages || []);
    const all = Object.keys(UHC_EXTRA_ULTS);
    const have = all.filter(nm => owned.has(UHC_EXTRA_ULTS[nm].pkg));
    const ownedRows = have.map(nm => ({ name: nm, price: UHC_EXTRA_ULTS[nm].craft }));
    const need = Math.max(0, targetCount - have.length);
    if (need === 0) return { remaining: 0, done: true, rows: [], ownedRows, note: `${have.length} extra ultimates unlocked` };
    const pool = all.filter(nm => !owned.has(UHC_EXTRA_ULTS[nm].pkg));
    let best = null;
    uhcCombos(pool, Math.min(need, pool.length)).forEach(set => { const c = uhcSetCost(u, owned, set); if (!best || c.total < best.c.total) best = { set, c }; });
    const rows = [];
    best.c.profs.forEach(p => { if (!uhcProfMaxed(u, owned, p)) rows.push({ name: "Max " + UHC_PROF_NAME[p], price: UHC_PROF[p].max }); });
    best.set.forEach(nm => rows.push({ name: nm, price: UHC_EXTRA_ULTS[nm].craft }));
    return { remaining: best.c.total, done: false, rows, ownedRows, note: `${label}: ${best.set.join(', ')}` };
  };
}

// Build Battle "Musician": unlock 25 songs (any songs, 5,000 each). Songs are shop packages that aren't hats, toggles
// or meta flags; this is a best-effort count (the API has no song marker), but the Owned state stays API-driven.
const BB_HAT_IDS = new Set(BB_HATS.map(h => h[0]).concat(["tnt_hat", "emerald_hat", "ancient_hat", "master_builder_hat"]));
function bbSongCount(owned) {
  let n = 0;
  owned.forEach(p => {
    if (typeof p !== 'string') return;
    if (BB_HAT_IDS.has(p) || p.startsWith("hats_") || p.endsWith("_toggle") || p.startsWith("bb_") || p.startsWith("emblem") || p === "super_votes") return;
    n++;
  });
  return n;
}
function bbMusician(data) {
  const owned = getPathValue(data, ["rawStats", "BuildBattle", "packages"]) || [];
  const songs = bbSongCount(new Set(owned)), have = Math.min(25, songs), need = Math.max(0, 25 - songs);
  return { remaining: need * 5000, done: songs >= 25,
    rows: need ? [{ name: `${need} more song${need === 1 ? '' : 's'}`, price: need * 5000 }] : [],
    ownedRows: [], note: songs >= 25 ? '25+ songs unlocked' : `${have} / 25 songs (5,000 each)` };
}

const SW_KIT_EXCLUDE = new Set(["default", "archeologist", "fallenangel", "golem", "cryomancer", "chronobreaker", "thundermeister", "fishmonger", "netherlord", "monstertrainer", "endlord"]);
function swKitConnoisseurProgress(data) {               // Kit Connoisseur: win a solo game with every (38) standard kit
  const sw = getPathValue(data, ["rawStats", "SkyWars"]) || {};
  const won = new Set();
  Object.keys(sw).forEach(k => {
    const m = /^wins_kit_(?:basic|advanced)_(?:solo|normal|insane)_(.+)$/.exec(k);   // wins are kept under solo now; older ones under normal and insane
    if (m && sw[k] >= 1) { const id = m[1].replace(/[^a-z0-9]/gi, "").toLowerCase(); if (!SW_KIT_EXCLUDE.has(id)) won.add(id); }
  });
  return { current: Math.min(won.size, 38), note: `${won.size} / 38 kits won` };
}

// Angel's Descent essential route to each kit [apiKey, opalCost, maxTier]: the single tree path from Avarice to the kit.
// Passing a node only needs its tier 1 (floor(opalCost/maxTier)); maxing further is off-route. Totals: Arch 78, Fallen 149.
const SW_OPAL_ARCHEOLOGIST = [
  ["avarice", 5, 5], ["projectiletrail_kings", 1, 0], ["shard_seeker", 5, 5], ["meticulous_miner", 5, 5],
  ["hide_and_seek", 2, 0], ["midas_gift", 4, 4], ["angels_offering", 5, 0], ["first_blood", 1, 0],
  ["fortune_teller", 2, 0], ["fireproof", 15, 5], ["corrupted_coinage", 6, 2], ["librarian", 10, 0],
  ["luckier_charm", 6, 3], ["apothecary", 4, 0], ["sorcerers_spell", 20, 5], ["fruit_finder", 10, 0],
  ["ender_end_game", 5, 0], ["smarty_pants", 2, 0], ["diamond_in_the_rough", 10, 5], ["telekinesis", 5, 0],
  ["archeologist_kit_opal", 13, 0]
];
const SW_OPAL_FALLEN_ANGEL = SW_OPAL_ARCHEOLOGIST.concat([
  ["opalsmith", 7, 0], ["double_edged_sword", 9, 0], ["kill_xp_boost", 10, 0], ["perk_slot", 20, 0], ["fallen_angel_kit", 25, 0]
]);
const swEssentialCost = node => node[2] ? Math.floor(node[1] / node[2]) : node[1];   // tier-1 price to pass the node
function swOpalRouteProgress(data, route) {
  const sw = getPathValue(data, ["rawStats", "SkyWars"]) || {};
  const pkgs = (Array.isArray(sw.packages) ? sw.packages : []).map(p => String(p).toLowerCase());
  const owns = (key, maxTier) => {                      // same unlock test the /skywars tree uses
    if (maxTier) {
      const raw = sw[key] ?? sw[`solo_${key}`] ?? sw[`angels_descent_${key}`];
      if (typeof raw === "number" && raw > 0) return true;
      for (let t = maxTier; t >= 1; t--) if (pkgs.includes(`${key}_${t}`) || pkgs.includes(`angels_descent_${key}_${t}`)) return true;
      return false;
    }
    const raw = sw[key] ?? sw[`angels_descent_${key}`];
    return (typeof raw === "number" && raw > 0) || raw === true || pkgs.includes(`angels_descent_${key}`) || pkgs.includes(key);
  };
  let spent = 0;
  route.forEach(node => { if (owns(node[0], node[2])) spent += swEssentialCost(node); });
  return { current: spent, note: "Opals on the essential route to the kit, not total spent" };
}
function swDiggingProgress(d) { return swOpalRouteProgress(d, SW_OPAL_ARCHEOLOGIST); }   // Digging Through The Descent
function swBlasphemousProgress(d) { return swOpalRouteProgress(d, SW_OPAL_FALLEN_ANGEL); }   // Blasphemous

// Murder Mystery "Descent Into Madness" trees [apiKey, requirement]: a Pinnacle = finish every challenge in that mode's
// tree. Read from rawStats.MurderMystery.descent[apiKey] / .challenges[apiKey] (progress + claimed), as the /mm page does.
const MM_TREES = {
  classic: [["Firststeps",1],["Sneaky",3],["Highroller",20],["Localspecialty",5],["Cornucopia",5],["Legacy",1],["Survival",1],["Serialtrapper",3],["Trapping101",5],["Quickdraw",3],["Deadlyprecision",10],["Jobsearch",15],["Hero",4],["Makeshiftshield",5],["Pythagoreandisposal",3],["Panekiller",4],["Lawmaker",15],["Bloodlust",100],["Trulymad",100]],
  infection: [["Reloaded",1],["Firstofmany",1],["Oneofus",2],["Mowingdown",4],["Distanttransmission",1],["Viralknife",1],["Postpandemic",1],["Cuttingtheroots",2],["Exponentiation",25],["Holdground",2],["Patientzero",1],["Silverbullet",15],["Lurkingcontagion",30],["Crowdcontrol",33],["Contagioncontained",25],["Doubledosage",2],["Totaloutbreak",1]],
  assassins: [["Firstjob",1],["Armed",1],["Slaughterhouse",1],["Cleanjob",1],["Selfdefense",1],["Eyeonprey",2],["Collateral",2],["Bountyhunter",15],["Dualproficiency",3],["Huntsman",6],["Deadoralive",15],["Grandslam",1],["Deathdefy",1],["Seasonedhitman",100],["Crimsonjoy",1]]
};
function mmPinnacleProgress(data, mode) {
  const mm = getPathValue(data, ["rawStats", "MurderMystery"]) || {};
  const descent = mm.descent || {}, challenges = mm.challenges || {};
  const tree = MM_TREES[mode];
  let done = 0;
  tree.forEach(([key, req]) => {
    const v = descent[key] || challenges[key] || {};
    const prog = typeof v.progress === "number" ? v.progress : 0;
    if (v.claimed === true || prog >= req) done++;
  });
  const left = tree.length - done;
  return { current: done, note: left ? `${left} challenge${left === 1 ? "" : "s"} left` : "All challenges complete" };
}
function mmMurdererProgress(d) { return mmPinnacleProgress(d, "classic"); }    // Murderer's Pinnacle
function mmAlphaProgress(d) { return mmPinnacleProgress(d, "infection"); }      // Alpha's Pinnacle
function mmAssassinProgress(d) { return mmPinnacleProgress(d, "assassins"); }   // Assassin's Pinnacle

function blitzEvenShinierProgress(data) {              // Even Shinier: closest kit to a Prestige II (500 wins + 5,000 kills)
  const ks = data.kitStats || {};                      // kitStats already totals solo + team wins/kills per kit
  let best = { name: null, prog: -1, wins: 0, kills: 0 };
  Object.keys(ks).forEach(kit => {
    const wins = ks[kit].wins || 0, kills = ks[kit].kills || 0;
    const prog = Math.min(wins / 500, kills / 5000);   // the requirement you are furthest from
    if (prog > best.prog) best = { name: kit, prog, wins, kills };
  });
  if (!best.name) return { current: 0, note: "Play some Blitz kits first" };
  const disp = best.name.charAt(0).toUpperCase() + best.name.slice(1), ready = best.prog >= 1;
  return {
    current: Math.round(Math.min(best.prog, 1) * 100),
    note: ready ? `Ready to buy: ${disp} (${best.wins} wins, ${best.kills} kills). Not owned yet.` : `Closest: ${disp} · ${best.wins}/500 wins, ${best.kills}/5000 kills`
  };
}



const MW_CUSTOM_MAPPINGS = {
  "bigleap": "Spider",
  "unbridledriches": "Dragon",
  "configuration": "Automaton",
  "contractkiller": "Assassin",
  "teamkill": "Sheep",
  "snowballfight": "Snowman",
  "unwavering": "Angel",
  "borntalented": "Renegade",
  "soulbbq": "Pigman",
  "kingofthesprings": "Pigman"
};

function getMwClassForAchievement(title, desc) {
  const cleanT = title.toLowerCase().replace(/[^a-z0-9]/g, '');
  const tLow = title.toLowerCase();
  const dLow = (desc || '').toLowerCase();

  if (MW_CUSTOM_MAPPINGS[cleanT]) return MW_CUSTOM_MAPPINGS[cleanT];
  if (tLow.includes('legendary')) return 'Legendary';
  if (normalizedSkinRewards[cleanT]?.mwClass) {
    const cls = normalizedSkinRewards[cleanT].mwClass;
    return cls.charAt(0).toUpperCase() + cls.slice(1);
  }
  if (MWSkinData[cleanT]?.class) return MWSkinData[cleanT].class;

  for (const cls of mwClassesList) {
    if (cls === 'Other' || cls === 'Legendary') continue;
    const cLow = cls.toLowerCase();
    if (tLow.includes(cLow) || dLow.includes(cLow)) return cls;
  }
  return 'Other';
}

const TNT_CUSTOM_MAPPINGS = {
  "sorcery": "TNT Wizards",
  "prosurfer": "TNT Wizards",
  "havefun": "Bow Spleef",
  "asecondchance": "TNT Tag",
  "holeinmypocket": "Other",
  "conqueror": "Other",
  "triathlon": "Other",
  "banker": "Other",
  "iknowhowthisworks": "Other",
  "skilled": "Other",
  "spooky": "Other"
};

function getTntGameForAchievement(title, desc) {
  const cleanT = title.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (TNT_CUSTOM_MAPPINGS[cleanT]) return TNT_CUSTOM_MAPPINGS[cleanT];

  const combined = `${title} ${desc || ''}`.toLowerCase();
  if (combined.includes('wizard')) return 'TNT Wizards';
  if (/\btag\b/.test(combined)) return 'TNT Tag';   // whole word: 'sabotage' is PVP Run, not TNT Tag
  if (combined.includes('bow spleef') || combined.includes('spleef')) return 'Bow Spleef';
  if (combined.includes('pvp run')) return 'PVP Run';
  if (combined.includes('tnt run')) return 'TNT Run';

  return 'Other';
}

function getArcadeGameForAchievement(title, desc) {
  const combined = `${title} ${desc || ''}`.toLowerCase();
  for (const game of arcadeGamesList) {
    if (game === 'Other') continue;
    if (combined.includes(game.toLowerCase())) return game;
  }
  return 'Other';
}

function getWoolGameForAchievement(title, desc) {
  const combined = `${title} ${desc || ''}`.toLowerCase();
  for (const game of woolGamesList) {
    if (game === 'Other') continue;
    if (combined.includes(game.toLowerCase())) return game;
  }
  return 'Other';
}

window.toggleLegacyMode = function() {
  isLegacyMode = !isLegacyMode;
  document.getElementById('toggle-legacy-btn').classList.toggle('active', isLegacyMode); document.getElementById('toggle-legacy-btn').setAttribute('aria-pressed', String(!!isLegacyMode));
  updateProgressDisplay();
  populateFilters();
  renderDashboard();
};

window.toggleShowCompleted = function() {
  isShowCompleted = !isShowCompleted;
  localStorage.setItem('litstats_showCompleted', isShowCompleted);
  document.getElementById('toggle-completed-btn').classList.toggle('active', isShowCompleted); document.getElementById('toggle-completed-btn').setAttribute('aria-pressed', String(!!isShowCompleted));
  populateFilters();
  renderDashboard();
};

window.setLegacyMode = function(mode) {
  isLegacyMode = mode;
  document.getElementById('tab-normal').classList.toggle('active', !mode);
  document.getElementById('tab-legacy').classList.toggle('active', mode);
  updateProgressDisplay();
  populateFilters();
  renderDashboard();
};

window.clearSearch = function(id) {
  const input = document.getElementById(id);
  if(input) {
    input.value = '';
    if(id === 'achSearch') handleAchSearch();
  }
};

window.pinCurrentPlayer = function() {
  if (!globalPlayerData) return;
  const currentPinned = localStorage.getItem('litstats_pinnedPlayer');

  if (currentPinned === globalPlayerData.username) {
    localStorage.removeItem('litstats_pinnedPlayer');
    document.getElementById('pinned-player-container').classList.add('hidden');
  } else {
    localStorage.setItem('litstats_pinnedPlayer', globalPlayerData.username);
    loadPinnedPlayer();
  }
};

function loadPinnedPlayer() {
  const pinned = localStorage.getItem('litstats_pinnedPlayer');
  const container = document.getElementById('pinned-player-container');
  if (pinned) {
    container.innerHTML = `📌 ${pinned}`;
    container.classList.remove('hidden');
    container.onclick = () => window.location.href = `/ap?player=${pinned}`;
  }
}

const compGames = ["Mega Walls", "Pit", "UHC"];

window.activeTierView = {};
window.limits = { tiered: 48, challenge: 48, recent: 20 };
let viewMode = 'all';
let ignoredAchs = JSON.parse(localStorage.getItem('litstats_ignored')) || [];
let bookmarkedAchs = JSON.parse(localStorage.getItem('litstats_bookmarked')) || [];

const countryFlags = {
  'argentina': 'ar', 'ar': 'ar', 'australia': 'au', 'au': 'au',
  'austria': 'at', 'at': 'at', 'belgium': 'be', 'be': 'be',
  'brazil': 'br', 'br': 'br', 'bulgaria': 'bg', 'bg': 'bg',
  'canada': 'ca', 'ca': 'ca', 'china': 'cn', 'cn': 'cn',
  'croatia': 'hr', 'hr': 'hr', 'czech republic': 'cz', 'czech_republic': 'cz', 'cz': 'cz',
  'denmark': 'dk', 'dk': 'dk', 'ecuador': 'ec', 'ec': 'ec',
  'finland': 'fi', 'fi': 'fi', 'france': 'fr', 'fr': 'fr',
  'germany': 'de', 'de': 'de', 'greece': 'gr', 'gr': 'gr',
  'hungary': 'hu', 'hu': 'hu', 'india': 'in', 'in': 'in',
  'iraq': 'iq', 'iq': 'iq', 'ireland': 'ie', 'ie': 'ie',
  'israel': 'il', 'il': 'il', 'italy': 'it', 'it': 'it',
  'japan': 'jp', 'jp': 'jp', 'mexico': 'mx', 'mx': 'mx',
  'moldova': 'md', 'md': 'md', 'new zealand': 'nz', 'new_zealand': 'nz', 'nz': 'nz',
  'norway': 'no', 'no': 'no', 'poland': 'pl', 'pl': 'pl',
  'portugal': 'pt', 'pt': 'pt', 'romania': 'ro', 'ro': 'ro',
  'russia': 'ru', 'ru': 'ru', 'saudi arabia': 'sa', 'saudi_arabia': 'sa', 'sa': 'sa',
  'serbia': 'rs', 'rs': 'rs', 'south korea': 'kr', 'south_korea': 'kr', 'korea': 'kr', 'kr': 'kr',
  'spain': 'es', 'es': 'es', 'sweden': 'se', 'se': 'se',
  'switzerland': 'ch', 'ch': 'ch', 'syria': 'sy', 'sy': 'sy',
  'taiwan': 'tw', 'tw': 'tw', 'the netherlands': 'nl', 'netherlands': 'nl', 'the_netherlands': 'nl', 'nl': 'nl',
  'turkey': 'tr', 'tr': 'tr', 'uk': 'gb', 'united kingdom': 'gb', 'united_kingdom': 'gb', 'gb': 'gb',
  'ukraine': 'ua', 'ua': 'ua', 'usa': 'us', 'us': 'us', 'united states': 'us', 'united_states': 'us',
  'chile': 'cl', 'cl': 'cl', 'bosnia and herzegovina': 'ba', 'bosnia': 'ba', 'ba': 'ba',
  'slovakia': 'sk', 'sk': 'sk', 'slovenia': 'si', 'si': 'si', 'lithuania': 'lt', 'lt': 'lt'
};

function getFlagUrl(c) {
  if (!c) return null;
  const clean = c.toLowerCase().trim().replace(/_/g, ' ');
  if (clean === 'youtubers') return 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/YouTube_full-color_icon_%282017%29.svg/1280px-YouTube_full-color_icon_%282017%29.svg.png';
  if (clean === 'staff') return 'https://fiverr-res.cloudinary.com/images/t_main1,q_auto,f_auto,q_auto,f_auto/gigs2/317699597/original/fb21937c8742ee5d3de5c9e02b4d340d80a39513/setup-minecraft-server-that-you-pay.jpg';
  const fc = countryFlags[clean] || window.LitFlags?.code(clean);
  if (fc) return `https://flagcdn.com/w640/${fc}.png`;
  return null;
}

window.handleTopSearch = function() {
  const input = document.getElementById('top-search-input');
  const term = (input?.value || '').trim();
  if (term) {
    window.location.href = `/ap?player=${encodeURIComponent(term)}`;
  }
};

window.toggleSection = function(wrapperId, sectionId) {
  const wrap = document.getElementById(wrapperId);
  const sec = document.getElementById(sectionId);
  if(wrap && sec) {
    const isHidden = wrap.classList.toggle('hidden');
    sec.classList.toggle('collapsed-section');
    const hdr = document.activeElement && document.activeElement.matches('[role="button"][aria-expanded]') ? document.activeElement
      : document.querySelector(`[role="button"][aria-expanded][onclick*="'${wrapperId}'"]`);
    if (hdr) hdr.setAttribute('aria-expanded', String(!isHidden));
    localStorage.setItem('litstats_collapse_' + wrapperId, isHidden);
    syncDashLayout();
  }
};

// Collapsing Tiered/Challenge keeps both headers on one row; the open list takes the freed width (see #main-dash-grid CSS).
function syncDashLayout() {
  const grid = document.getElementById('main-dash-grid');
  if (!grid) return;
  const hidden = id => { const el = document.getElementById(id); return !!(el && el.classList.contains('hidden')); };
  grid.classList.toggle('tiered-collapsed', hidden('col-tiered-wrapper'));
  grid.classList.toggle('challenge-collapsed', hidden('col-challenge-wrapper'));
}

const TRUE_MAX_POSSIBLE_AP = 32510;
const TRUE_MAX_POSSIBLE_ACHS = 3500;

window.toggleProgressMode = function() {
  progressDisplayMode = progressDisplayMode === 'points' ? 'achs' : 'points';
  localStorage.setItem('litstats_progressMode', progressDisplayMode);
  updateProgressDisplay();
  populateFilters();
  syncSettingsMenu();
};

window.toggleMwClass = function(cls) {
  activeMwClass = (activeMwClass === cls) ? null : cls;
  document.querySelectorAll('.mw-class-pill').forEach(pill => {
    pill.classList.toggle('active', pill.innerText.trim() === activeMwClass);
  });
  renderDashboard();
};

window.toggleArcadeGame = function(game) {
  activeArcadeGame = (activeArcadeGame === game) ? null : game;
  document.querySelectorAll('#arcade-game-filter .sub-filter-pill').forEach(pill => {
    pill.classList.toggle('active', pill.innerText.trim() === activeArcadeGame);
  });
  renderDashboard();
};

window.toggleTntGame = function(game) {
  activeTntGame = (activeTntGame === game) ? null : game;
  document.querySelectorAll('#tnt-game-filter .sub-filter-pill').forEach(pill => {
    pill.classList.toggle('active', pill.innerText.trim() === activeTntGame);
  });
  renderDashboard();
};

window.toggleWoolGame = function(game) {
  activeWoolGame = (activeWoolGame === game) ? null : game;
  document.querySelectorAll('#wool-game-filter .sub-filter-pill').forEach(pill => {
    pill.classList.toggle('active', pill.innerText.trim() === activeWoolGame);
  });
  renderDashboard();
};

function updateProgressDisplay() {
  document.querySelector('.ap-progress-container')?.setAttribute('data-mode', progressDisplayMode);
  if(!globalPlayerData) return;
  // Legacy view: show the player's whole total (normal + legacy), since legacy AP still counts on Hypixel.
  const g0 = globalPlayerData.globalTotals || {}, gl = globalPlayerData.legacyGlobalTotals || {};
  const glTotals = isLegacyMode ? Object.fromEntries(['possibleAP', 'possibleAchs', 'unlockedAP', 'unlockedAchs'].map(k => [k, (g0[k] || 0) + (gl[k] || 0)])) : g0;
  const ap = glTotals?.unlockedAP || 0;
  let possibleAP = glTotals?.possibleAP || (isLegacyMode ? 1000 : 32510);
  let unlockedCount = glTotals?.unlockedAchs || 0;
  let totalCount = glTotals?.possibleAchs || (isLegacyMode ? 100 : 3500);

  if (progressDisplayMode === 'points') {
    const percentage = Math.min(100, (ap / possibleAP) * 100).toFixed(2);
    document.getElementById('p-progress-label').textContent = `${ap.toLocaleString()} / ${possibleAP.toLocaleString()} Points`;
    document.getElementById('p-ap-percent').textContent = `${percentage}%`;
    document.getElementById('p-ap-bar').style.width = `${percentage}%`;
  } else {
    const percentage = Math.min(100, (unlockedCount / totalCount) * 100).toFixed(2);
    document.getElementById('p-progress-label').textContent = `${unlockedCount.toLocaleString()} / ${totalCount.toLocaleString()} Achievements`;
    document.getElementById('p-ap-percent').textContent = `${percentage}%`;
    document.getElementById('p-ap-bar').style.width = `${percentage}%`;
  }
}

window.changeFilterLabelMode = function(mode) {
  filterLabelMode = mode;
  localStorage.setItem('litstats_filterLabelMode', mode);
  populateFilters();
  syncSettingsMenu();
};

window.toggleViewMode = function(mode) {
  viewMode = (viewMode === mode) ? 'all' : mode;
  renderDashboard();
};

function showToast(msg, actions = []) {
  let host = document.getElementById('toast-host');
  if (!host) { host = document.createElement('div'); host.id = 'toast-host'; document.body.appendChild(host); }
  host.innerHTML = '';
  const t = document.createElement('div');
  t.className = 'toast';
  const span = document.createElement('span');
  span.textContent = msg;
  t.appendChild(span);
  actions.forEach(a => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = a.label;
    btn.onclick = () => { t.remove(); a.fn(); };
    t.appendChild(btn);
  });
  host.appendChild(t);
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.remove(), 8000);
}

function saveAchLists() {
  localStorage.setItem('litstats_ignored', JSON.stringify(ignoredAchs));
  localStorage.setItem('litstats_bookmarked', JSON.stringify(bookmarkedAchs));
}

window.toggleIgnore = function(uniqueId) {
  if (!ignoredAchs.includes(uniqueId)) {
    const wasBookmarked = bookmarkedAchs.includes(uniqueId);
    let title = 'Achievement';
    try { title = decodeURIComponent(atob(uniqueId)); } catch (e) {}
    ignoredAchs.push(uniqueId);
    bookmarkedAchs = bookmarkedAchs.filter(i => i !== uniqueId);
    saveAchLists();
    renderDashboard();
    showToast(`Hidden \u201c${title}\u201d`, [
      { label: 'Undo', fn: () => {
          ignoredAchs = ignoredAchs.filter(i => i !== uniqueId);
          if (wasBookmarked && !bookmarkedAchs.includes(uniqueId)) bookmarkedAchs.push(uniqueId);
          saveAchLists(); renderDashboard();
      } },
      { label: 'View ignored', fn: () => { viewMode = 'ignored'; renderDashboard(); } }
    ]);
    return;
  }
  ignoredAchs = ignoredAchs.filter(i => i !== uniqueId);
  saveAchLists();
  renderDashboard();
};

// Bring every ignored achievement back and return to the normal view (with an Undo, in case it was a misclick).
window.clearIgnored = function() {
  const before = ignoredAchs.slice();
  if (!before.length) return;
  ignoredAchs = [];
  saveAchLists();
  viewMode = 'all';
  renderDashboard();
  showToast(`Brought back ${before.length} ignored achievement${before.length === 1 ? '' : 's'}`, [
    { label: 'Undo', fn: () => { ignoredAchs = before; saveAchLists(); renderDashboard(); } }
  ]);
};

window.toggleBookmark = function(uniqueId) {
  if (!bookmarkedAchs.includes(uniqueId)) {
    bookmarkedAchs.push(uniqueId);
    ignoredAchs = ignoredAchs.filter(i => i !== uniqueId);
  } else {
    bookmarkedAchs = bookmarkedAchs.filter(i => i !== uniqueId);
  }
  localStorage.setItem('litstats_bookmarked', JSON.stringify(bookmarkedAchs));
  localStorage.setItem('litstats_ignored', JSON.stringify(ignoredAchs));
  renderDashboard();
};

// Rank colours / formatting come from global.js (theme-aware Minecraft colour tokens).

// Completion of a sub-filter pill (Mega Walls class, Arcade / TNT / Wool mode), used for its fill bar.
function subPillPct(stat) { return stat && stat.total ? Math.round(stat.completed / stat.total * 1000) / 10 : 0; }
// Sub-filter pills are divs: make Enter / Space work like a click.
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.mw-class-pill, .sub-filter-pill')) { e.preventDefault(); e.target.click(); }
});

// Icon rules live in global.js (LitIcons) so every page follows Settings > Game Icon Style.
function getGameIconUrl(gameName) { return LitIcons.game(gameName); }

// Theme / icon style changes re-render once (components.js fires one lit:settings event per change).
document.addEventListener('lit:settings', (e) => {
  if (e.detail.key !== 'theme' && e.detail.key !== 'icons') return;
  if (typeof populateFilters === 'function') populateFilters();
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof globalPlayerData !== 'undefined' && globalPlayerData) renderCabinet(globalPlayerData, true);
});

let _searchTimer;
window.handleAchSearch = function() {
  clearTimeout(_searchTimer);
  _searchTimer = setTimeout(() => {
    searchQuery = document.getElementById('achSearch').value.toLowerCase();
    renderDashboard();
  }, 150);
};

function toggleSettingsMenu(e) {
  if (e) e.stopPropagation();
  const menu = document.getElementById('settings-menu');
  if (!menu) return;
  menu.classList.toggle('hidden');
}

document.addEventListener('click', (e) => {
  const menu = document.getElementById('settings-menu');
  const wrapper = e.target.closest('.settings-wrapper');
  if (menu && !wrapper && !menu.classList.contains('hidden')) {
    menu.classList.add('hidden');
  }
});

function toggleGameFilter(gameName) {
  if (isCompExcluded && compGames.includes(gameName)) return;

  if (!isMultiSelect && !isMultiExclude) {          // single-select unless one of the multi modes is on
    if (activeGameFilters.has(gameName) && activeGameFilters.size === 1) {
      activeGameFilters.clear();
    } else {
      activeGameFilters.clear();
      activeGameFilters.add(gameName);
    }
  } else {
    activeGameFilters.has(gameName) ? activeGameFilters.delete(gameName) : activeGameFilters.add(gameName);
  }

  if (!activeGameFilters.has('Mega Walls')) activeMwClass = null;
  if (!activeGameFilters.has('Arcade')) activeArcadeGame = null;
  if (!activeGameFilters.has('TNT Games')) activeTntGame = null;
  if (!activeGameFilters.has('Wool Games')) activeWoolGame = null;

  document.querySelectorAll('.filter-pill-btn').forEach(btn => {
    let name = btn.getAttribute('data-gamename');
    btn.classList.toggle('active', activeGameFilters.has(name));
  });

  renderDashboard();
}

function toggleExcludeComp() {
  isCompExcluded = document.getElementById('excludeComp').checked;
  localStorage.setItem('litstats_excludeComp', isCompExcluded);
  if (isCompExcluded) compGames.forEach(g => activeGameFilters.delete(g));
  populateFilters();
  renderDashboard();
}

function toggleMultiSelect() {
  isMultiSelect = document.getElementById('multiSelectToggle').checked;
  localStorage.setItem('litstats_multiSelect', isMultiSelect);
  if (isMultiSelect && isMultiExclude) {
    isMultiExclude = false;
    document.getElementById('multiExcludeToggle').checked = false;
    localStorage.setItem('litstats_multiExclude', 'false');
    activeGameFilters.clear();                      // "selected" meant "excluded" a moment ago, so start clean
  } else if (!isMultiSelect && !isMultiExclude && activeGameFilters.size > 1) {
    const first = activeGameFilters.values().next().value;
    activeGameFilters.clear();
    if (first) activeGameFilters.add(first);
  }
  populateFilters();
  renderDashboard();
  syncSettingsMenu();
}

// ---- Layout density (Settings > Layout): purely a body class, so switching is instant and needs no re-render ----
function applyDensity() {
  document.body.classList.remove('density-compact', 'density-list');
  if (uiDensity === 'compact' || uiDensity === 'list') document.body.classList.add('density-' + uiDensity);
  document.body.classList.toggle('filters-chips', uiFilterStyle === 'chips' || (uiFilterStyle === 'auto' && uiDensity === 'list'));
  document.body.classList.toggle('highest-tier', !!isHighestTierOnly);
  document.body.classList.toggle('tier-dots', uiTierStyle === 'dots');
  const hideClass = { tips: 'hide-tips', heroPct: 'hide-hero-pct', cardAp: 'hide-card-ap', tierPct: 'hide-tier-pct', chalPct: 'hide-chal-pct', rarity: 'hide-rarity' };
  Object.keys(hideClass).forEach(k => {
    document.body.classList.toggle(hideClass[k], !displayPrefs[k]);
    const cb = document.getElementById('disp-' + k);
    if (cb) cb.checked = !!displayPrefs[k];
  });
  document.querySelectorAll('#view-switch button').forEach(b => {
    const on = b.dataset.density === uiDensity;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on);
  });
  syncSettingsMenu();
}
/** What a game's numbers count: points or achievements, whichever the switch in the player card shows. */
const gameCount = (t) => (progressDisplayMode === 'points' ? [t.unlockedAP || 0, t.possibleAP || 0] : [t.unlockedAchs || 0, t.possibleAchs || 0]);
/** Light up the picked pictures in the settings menu, with the player's own Bed Wars numbers as the example. */
function syncSettingsMenu() {
  const menu = document.getElementById('settings-menu'); if (!menu) return;
  const pick = (group, val) => menu.querySelectorAll(`[data-${group}]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[group] === val)));
  pick('num', filterLabelMode); pick('style', uiFilterStyle); pick('tier', uiTierStyle); pick('ap', isGoldApEnabled ? 'gold' : 'diamond'); pick('pick', isMultiSelect || isMultiExclude ? '' : 'one');
  menu.querySelectorAll('#ps-basis span').forEach(s => s.classList.toggle('on', s.dataset.m === progressDisplayMode));
  const t = globalPlayerData?.gameTotals?.['Bed Wars'], [has, all] = t ? gameCount(t) : [92, 100], short = v => (v / 1000).toFixed(1) + 'k';
  document.getElementById('ps-ex-done').textContent = all > 999 ? `${short(has)}/${short(all)}` : `${has}/${all}`;
  document.getElementById('ps-ex-pct').textContent = `${(all ? Math.min(100, has / all * 100) : 0).toFixed(1)}%`;
}
document.getElementById('settings-menu')?.addEventListener('click', (e) => {
  const box = e.target.tagName !== 'INPUT' && e.target.closest('.ps-strip label')?.querySelector('input');
  if (box?.checked) { e.preventDefault(); return; }   // pick one: clicking the picked one again changes nothing
  const d = e.target.closest('button')?.dataset; if (!d) return;
  if (d.num) changeFilterLabelMode(d.num); else if (d.style) changeFilterStyle(d.style); else if (d.tier) changeTierStyle(d.tier);
  else if (d.ap) { const t = document.getElementById('goldApToggle'); if (t.checked !== (d.ap === 'gold')) t.click(); }
  else if (d.pick) ['multiSelectToggle', 'multiExcludeToggle'].forEach(id => { const t = document.getElementById(id); if (t.checked) t.click(); });
  syncSettingsMenu();
});
window.changeFilterStyle = function(val) {
  uiFilterStyle = ['auto', 'grid', 'chips'].includes(val) ? val : 'auto';
  localStorage.setItem('litstats_filterStyle', uiFilterStyle);
  applyDensity();
};
window.changeTierStyle = function(val) {
  uiTierStyle = val === 'dots' ? 'dots' : 'chip';
  localStorage.setItem('litstats_tierStyle', uiTierStyle);
  applyDensity();
};
window.toggleDisplayPref = function(key, checked) {
  displayPrefs[key] = !!checked;
  localStorage.setItem('litstats_display', JSON.stringify(displayPrefs));
  applyDensity();
};
window.changeDensity = function(val) {
  uiDensity = ['comfortable', 'compact', 'list'].includes(val) ? val : 'comfortable';
  localStorage.setItem('litstats_density', uiDensity);
  applyDensity();
  dismissLayoutHint();
};

// One-time nudge toward the List layout for people still on the default
window.dismissLayoutHint = function() {
  try { localStorage.setItem('litstats_layoutHintSeen', '1'); } catch (e) {}
  document.getElementById('layout-hint')?.classList.add('hidden');
};
function updateLayoutHint() {
  let seen = false;
  try { seen = localStorage.getItem('litstats_layoutHintSeen') === '1'; } catch (e) {}
  document.getElementById('layout-hint')?.classList.toggle('hidden', seen || uiDensity === 'list');
}

window.resetDisplaySettings = function() {
  if (!confirm('Reset all display settings to default? Your bookmarks and ignored list are kept.')) return;
  ['litstats_density','litstats_filterStyle','litstats_tierStyle','litstats_display','litstats_filterLabelMode','litstats_progressMode','litstats_highestTier','litstats_gold_ap','litstats_excludeComp','litstats_multiSelect','litstats_multiExclude','litstats_layoutHintSeen']
    .forEach(k => localStorage.removeItem(k));
  location.reload();
};

window.toggleMultiExclude = function() {
  isMultiExclude = document.getElementById('multiExcludeToggle').checked;
  localStorage.setItem('litstats_multiExclude', isMultiExclude);
  if (isMultiExclude && isMultiSelect) {
    isMultiSelect = false;
    document.getElementById('multiSelectToggle').checked = false;
    localStorage.setItem('litstats_multiSelect', 'false');
  }
  // Selected games mean "show" in one mode and "hide" in the other, so reset the selection when switching.
  activeGameFilters.clear();
  activeMwClass = activeArcadeGame = activeTntGame = activeWoolGame = null;
  populateFilters();
  renderDashboard();
  syncSettingsMenu();
};

function toggleGoldApRewards() {
  isGoldApEnabled = document.getElementById('goldApToggle').checked;
  localStorage.setItem('litstats_gold_ap', isGoldApEnabled);
  renderCabinet(globalPlayerData, true);
  renderDashboard();
}

function toggleHighestTier() {
  isHighestTierOnly = document.getElementById('highestTierToggle').checked;
  localStorage.setItem('litstats_highestTier', isHighestTierOnly);
  document.body.classList.toggle('highest-tier', isHighestTierOnly);
  renderDashboard();
}

window.populateFilters = function() {
  const container = document.getElementById('gameFilterContainer');
  if (!globalPlayerData) return;

  let dataRef = isLegacyMode ? globalPlayerData.legacyMissing : globalPlayerData.missingAchievements;
  if (isShowCompleted) {
    dataRef = dataRef.concat(isLegacyMode ? globalPlayerData.legacyCompleted : globalPlayerData.completedAchievements);
  }

  const games = [...new Set(dataRef.map(a => a.game))].sort((a, b) => (LitIcons.label(a) < LitIcons.label(b) ? -1 : 1));
  const isMobile = window.innerWidth <= 800;

  let html = `<div class="filter-icon-grid ${isMultiExclude ? 'exclude-mode' : ''}">`;
  games.forEach(g => {
    let cleanName = g.replace('Max ', '');
    let isDisabled = isCompExcluded && compGames.includes(cleanName) ? 'disabled' : '';
    let isActive = activeGameFilters.has(cleanName) ? 'active' : '';

    const gameTots = isLegacyMode ? globalPlayerData.legacyGameTotals?.[cleanName] : globalPlayerData.gameTotals?.[cleanName];
    const [has, all] = gameTots ? gameCount(gameTots) : [0, 0];
    let percent = all > 0 ? Math.min(100, has / all * 100) : 0;
    let isMaxed = percent >= 100;

    let maxClass = isMaxed && isShowCompleted ? 'maxed-game-pill' : (percent >= 90 && !isMaxed ? 'near-max' : '');
    let color = (isMaxed && isShowCompleted) ? 'var(--gold)' : 'var(--accent)';

    const gap = isMobile ? '/' : ' / ';
    const statLabel = filterLabelMode === 'none' ? '' : filterLabelMode === 'done' && gameTots ? `${has.toLocaleString()}${gap}${all.toLocaleString()}` : `${percent.toFixed(1)}%`;

    html += `
      <div class="filter-pill-btn ${isActive} ${isDisabled} ${maxClass}" data-gamename="${cleanName}" onclick="toggleGameFilter('${cleanName}')" title="${LitIcons.label(cleanName)} (${percent.toFixed(1)}%)">
        <div class="filter-pill-fill" style="width: ${percent}%; background-color: ${color};"></div>
        <img src="${getGameIconUrl(cleanName)}" class="filter-pill-icon" onerror="this.style.display='none'">
        <span class="filter-pill-name">${LitIcons.label(cleanName)}</span>
        <span class="filter-pill-stat">${statLabel}</span>
      </div>
    `;
  });
  container.innerHTML = html + `</div>`;
  syncSettingsMenu();   // the example numbers follow the player
}

// Tier chip (List layout): click = next tier, right-click = previous tier
window.tierMeta = {};
window.cycleTier = function(id, dir) {
  const m = window.tierMeta[id];
  if (!m || !m.tiers.length) return;
  const cur = window.activeTierView[id] || m.cur;
  const i = Math.max(0, m.tiers.indexOf(cur));
  setTierView(id, m.tiers[(i + dir + m.tiers.length) % m.tiers.length]);
};

window.setTierView = function(base64Id, tierNum) {
  window.activeTierView[base64Id] = parseInt(tierNum);
  renderDashboard();
};

// Strips Hypixel colour codes (%%dark_gray%%, %%italic%% ...) but keeps %%value%%, and moves a trailing "Note: ..." into a tip.
function cleanApiDescription(desc) {
  if (typeof desc !== 'string') return { desc, note: '' };
  let d = desc.replace(/%%(?!value%%)[a-z_]+%%/gi, '').replace(/\s{2,}/g, ' ').trim();
  let note = '';
  const m = d.match(/^(.*?)\s*\bNote:\s*(.+)$/i);
  if (m && m[1]) { d = m[1].trim(); note = m[2].trim(); }
  return { desc: d, note };
}

// Every extra line goes INSIDE the one .ach-tip block. A second .ach-tip div lands in the same slot in list mode and
// draws on top of the first, so never concatenate another div.
function appendTipLine(tipHtml, line) {
  return tipHtml
    ? tipHtml.replace(/<\/i><\/div>$/, `<br>${line}</i></div>`)
    : `<div class="ach-tip"><i>${line}</i></div>`;
}
function computeAchievementTags(ach) {
  let tagsHtml = '';
  let tipHtml = '';
  let cleanGame = ach.game.replace('Max ', '');
  const tagData = TAG_DB[`[${cleanGame}] ${ach.title}`] || TAG_DB[ach.title];
  // When a live tracker (DYNAMIC_COST / MULTI_COST) owns this achievement's price, its tag replaces the static
  // currency tag from tips.js, so the same cost is never shown twice (e.g. "1M Tokens" next to "1M left").
  const trackerKey = `[${cleanGame}] ${ach.title}`;
  const hasLiveCost = !!(DYNAMIC_COST[trackerKey] || MULTI_COST[trackerKey]);
  const cleaned = cleanApiDescription(ach.desc);
  ach.desc = cleaned.desc;
  const autoNote = cleaned.note;

  if (tagData) {
    if (tagData.desc) ach.desc = tagData.desc;

    // type may be a string or an array (e.g. ["Broken", "Coins"]); every entry gets its own tag.
    // cost is attached to the currency-style types only (not Secret / Broken / Map).
    for (const typeName of [].concat(tagData.type || [])) {
      if (!showSecretTags && typeName === 'Secret') return ach;
      if (!showBrokenTags && typeName === 'Broken') return ach;
      if (typeName === 'Renown') continue;
      if (hasLiveCost && !['Secret', 'Broken', 'Map', 'Prestige'].includes(typeName)) continue;

      let colour = typeName === 'Broken' ? 'var(--red)' : typeName === 'Map' ? 'var(--green)' : typeName === 'Secret' ? '#ff33ff' : 'var(--gold)';

      if (typeName === 'Prestige' && tagData.level) {
        let lvl = parseInt(tagData.level, 10);
        let bCol = lvl <= 4 ? '#5555FF' : lvl <= 9 ? '#FACC15' : lvl <= 14 ? '#FFAA00' :
                lvl <= 19 ? '#FF5555' : lvl <= 24 ? '#AA00AA' : lvl <= 29 ? '#FF55FF' :
                lvl <= 34 ? '#FFFFFF' : lvl <= 39 ? 'var(--blue)' : lvl <= 44 ? '#0000AA' :
                lvl <= 47 ? '#000000' : lvl <= 49 ? '#AA0000' : '#555555';

        const romanMap = { L: 50, XL: 40, X: 10, IX: 9, V: 5, IV: 4, I: 1 };
        let rStr = '', n = lvl;
        for (let i of Object.keys(romanMap)) {
          let q = Math.floor(n / romanMap[i]);
          n -= q * romanMap[i];
          rStr += i.repeat(q);
        }

        tagsHtml += `<span class="sleek-tag" style="--tag-color: ${bCol};"><span style="color: var(--text);">${rStr}</span></span>`;
      } else {
        let tagText, affordCls = '', tagColour = colour;
        if (typeName === 'Map') {
          tagText = tagData.map;
        } else if (tagData.cost && typeName !== 'Secret' && typeName !== 'Broken') {
          let num = parseInt(tagData.cost.replace(/,/g, ''), 10);
          let formattedCost = num >= 1000000
            ? (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M'
            : num >= 1000
              ? (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K'
              : num;
          tagText = `${formattedCost} ${typeName}`;
          // a flat price is the TOTAL cost, so colour only by whether the player can afford it in that game's currency
          const have = gameCurrency(cleanGame);
          const dimGold = 'color-mix(in srgb, var(--gold) 38%, var(--text-3))';
          // bright gold is reserved for "you can afford this"; can't-afford and untracked currencies are muted, so a
          // flat price never masquerades as affordable
          if (typeof have === 'number') { if (have >= num) affordCls = ' can-afford'; else { affordCls = ' cant-afford'; tagColour = dimGold; } }
          else tagColour = dimGold;
        } else {
          tagText = typeName;
        }
        tagsHtml += `<span class="sleek-tag${affordCls}" style="--tag-color: ${tagColour};">${tagText}</span>`;
      }
    }

    if (tagData.renown && !hasLiveCost) tagsHtml += ` <span class="sleek-tag" data-tag="renown" style="margin-left: 4px;">${tagData.renown} Renown</span>`;
    if (tagData.souls) tagsHtml += ` <span class="sleek-tag" style="--tag-color: #41dada; margin-left: 4px;">${tagData.souls} Souls</span>`;

    if (tagData.tip) {
      let linkedTip = tagData.tip
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, url) => `<a href="${url.startsWith('http') ? url : `https://${url}`}" target="_blank" style="color: inherit; text-decoration: underline;">${text}</a>`)
        .replace(/(?<!["'])(https?:\/\/[^\s<]+|www\.[^\s<]+)(?![^<]*>)/g, match => `<a href="${match.startsWith('http') ? match : `https://${match}`}" target="_blank" style="color: inherit; text-decoration: underline;">${match}</a>`)
        .replace(/\n/g, '<br>');
      tipHtml = `<div class="ach-tip"><i>Tip: ${linkedTip}</i></div>`;
    }
  }

  if (autoNote) {
    tipHtml = tipHtml
      ? tipHtml.replace('</i></div>', `<br>${autoNote}</i></div>`)
      : `<div class="ach-tip"><i>Tip: ${autoNote}</i></div>`;
  }

  const priceInfo = livePriceFor(ach.game, ach.title);
  if (priceInfo) {
    if (!(tagData && tagData.cost) && !hasLiveCost) tagsHtml += priceInfo.tagHtml;
  }

  const mcKey = `[${cleanGame}] ${ach.title}`, mc = MULTI_COST[mcKey];
  if (mc) {
    const owned = new Set(getPathValue(globalPlayerData, mc.pkg) || []);
    let remaining = 0, missing = 0;
    mc.parts.forEach(([n, id, price]) => { if (!owned.has(id)) { remaining += price; missing++; } });
    const obtained = isTagObtained(mcKey), allOwned = missing === 0, isDone = allOwned || obtained;
    const fmt = n => n >= 1000000 ? (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : n;
    const have = gameCurrency(cleanGame);
    const dimGold = 'color-mix(in srgb, var(--gold) 38%, var(--text-3))';
    let tagColour = 'var(--gold)', affordCls = '';
    if (isDone) tagColour = 'color-mix(in srgb, var(--green) 45%, var(--text-3))';   // muted, not an eyesore
    else if (typeof have === 'number') { affordCls = have >= remaining ? ' can-afford' : ' cant-afford'; if (affordCls === ' cant-afford') tagColour = dimGold; }
    else tagColour = dimGold;
    // a price tag (hover shows the part breakdown); "left" marks it as the REMAINING cost, so it isn't read as a flat total
    tagsHtml += ` <span class="sleek-tag price-tag mc-tag${affordCls}" data-multicost="${mcKey.replace(/"/g, '&quot;')}" style="--tag-color: ${tagColour};">${isDone ? 'Owned' : fmt(remaining) + ' left'}</span>`;
    const foot = obtained ? 'Owned' : (allOwned ? 'All parts owned' : `Missing ${missing} piece${missing === 1 ? '' : 's'}`);
    tipHtml = appendTipLine(tipHtml, foot);
  }

  if (cleanGame === 'Quake' && ach.title === 'Weapon Arsenal') {
    const obtained = isTagObtained('[Quake] Weapon Arsenal');
    const r = arsenalReach19();
    const isDone = r.reached || obtained;
    const fmt = n => n >= 1000000 ? (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : n;
    const coins = gameCurrency(cleanGame);
    const dimGold = 'color-mix(in srgb, var(--gold) 38%, var(--text-3))';
    let tagColour = 'var(--gold)', affordCls = '';
    if (isDone) tagColour = 'color-mix(in srgb, var(--green) 45%, var(--text-3))';
    else if (typeof coins === 'number') { affordCls = coins >= r.cost ? ' can-afford' : ' cant-afford'; if (affordCls === ' cant-afford') tagColour = dimGold; }
    else tagColour = dimGold;
    tagsHtml += ` <span class="sleek-tag price-tag mc-tag${affordCls}" data-arsenal="1" style="--tag-color: ${tagColour};">${isDone ? 'Owned' : fmt(r.cost) + ' left'}</span>`;
  }

  const dynKey = `[${cleanGame}] ${ach.title}`, r = runDynamicCost(dynKey, globalPlayerData);
  if (r) {
    const obtained = isTagObtained(dynKey), isDone = r.done || obtained;
    const fmt = n => n >= 1000000 ? (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : n;
    const have = r.have !== undefined ? r.have : gameCurrency(cleanGame);   // a tracker in another currency (renown) passes its own balance
    const dimGold = 'color-mix(in srgb, var(--gold) 38%, var(--text-3))';
    let tagColour = 'var(--gold)', affordCls = '';
    if (isDone) tagColour = 'color-mix(in srgb, var(--green) 45%, var(--text-3))';
    else if (typeof have === 'number' && r.remaining > 0) { affordCls = have >= r.remaining ? ' can-afford' : ' cant-afford'; if (affordCls === ' cant-afford') tagColour = dimGold; }
    else if (r.remaining > 0) tagColour = dimGold;
    const dynText = isDone ? (r.doneLabel || 'Owned') : (r.label || (r.remaining > 0 ? fmt(r.remaining) + ' left' : (r.doneLabel || 'Owned')));
    tagsHtml += ` <span class="sleek-tag price-tag mc-tag${affordCls}" data-dyncost="${dynKey.replace(/"/g, '&quot;')}" style="--tag-color: ${tagColour};">${dynText}</span>`;
    if (r.note && !obtained) tipHtml = appendTipLine(tipHtml, r.note);
  }

  ach.tagsHtml = tagsHtml;
  ach.tipHtml = tipHtml;
  return ach;
}

// Tags/tips depend only on game+title, so compute once instead of on every render.
const _tagCache = new Map();
let _tagPlayerRef = null, _tagPlayerId = 0;   // bump an id whenever a different player's data is loaded
function tagPlayerId() { if (globalPlayerData !== _tagPlayerRef) { _tagPlayerRef = globalPlayerData; _tagPlayerId++; } return _tagPlayerId; }
// An achievement is "obtained" per the Hypixel API completed lists, independent of any cost tracker. Used to
// suppress the "X left" cost tag once the achievement is actually earned (see memory tracker-done-only-from-api).
// Rebuilt whenever a different player's data is loaded. Key format matches the cost-tag keys: "[CleanGame] Title".
let _obtainedRef = null; const _obtainedSet = new Set();
function isTagObtained(key) {
  if (globalPlayerData !== _obtainedRef) {
    _obtainedRef = globalPlayerData; _obtainedSet.clear();
    if (globalPlayerData) {
      const keyOf = a => `[${String(a.game).replace('Max ', '')}] ${a.title}`;
      [globalPlayerData.completedAchievements, globalPlayerData.legacyCompleted].forEach(l => (l || []).forEach(a => { if (a && a.game && a.title) _obtainedSet.add(keyOf(a)); }));
      // A tiered achievement is in the completed list as soon as ANY tier is earned, but it stays in the missing list while
      // higher tiers remain. Only count it as obtained once nothing is left to earn, so a tier-1-only achievement never reads "Owned".
      [globalPlayerData.missingAchievements, globalPlayerData.legacyMissing].forEach(l => (l || []).forEach(a => { if (a && a.game && a.title) _obtainedSet.delete(keyOf(a)); }));
    }
  }
  return _obtainedSet.has(key);
}
function applyAchievementTags(ach) {
  // The incoming description is part of the key: the Recent list reuses objects whose desc was already replaced,
  // and caching "no change" from one of those would leave a fresh "???" copy (Show completed) un-replaced.
  const key = `${showSecretTags}${showBrokenTags}|${priceVersion}|${tagPlayerId()}|${ach.game}|${ach.title}|${ach.desc}`;
  let c = _tagCache.get(key);
  if (!c) {
    const probe = { game: ach.game, title: ach.title, desc: ach.desc };
    computeAchievementTags(probe);
    c = { desc: probe.desc !== ach.desc ? probe.desc : undefined, tagsHtml: probe.tagsHtml || '', tipHtml: probe.tipHtml || '' };
    _tagCache.set(key, c);
  }
  if (c.desc !== undefined) ach.desc = c.desc;
  ach.tagsHtml = c.tagsHtml;
  ach.tipHtml = c.tipHtml;
  return ach;
}

const _idCache = new Map();
function achId(title) {
  let id = _idCache.get(title);
  if (id === undefined) { id = btoa(encodeURIComponent(title)); _idCache.set(title, id); }
  return id;
}

// AP for the tier the player is working on now (or the single reward for a challenge).
function rewardLeft(a) {
  if (Array.isArray(a.allTiers) && a.allTiers.length) {
    const cur = a.currentAmt || 0;
    const next = [...a.allTiers].sort((x, y) => x.amount - y.amount).find(t => cur < t.amount);
    return next ? (next.reward || 0) : 0;
  }
  return a.reward || 0;
}

function updateViewBanner(missing, bookmarkedSet) {
  const el = document.getElementById('view-banner');
  if (!el) return;
  let html = '';
  if (viewMode === 'bookmarks') {
    if (isLegacyMode) {
      html = 'Legacy achievements can no longer be earned, so there is no AP to add up.';
    } else if (!bookmarkedAchs.length) {
      html = 'No bookmarks yet. Press \u2606 on any achievement to track it here.';
    } else {
      let n = 0, ap = 0;
      missing.forEach(a => { if (bookmarkedSet.has(achId(a.title))) { n++; ap += rewardLeft(a); } });
      const cur = globalPlayerData.achievementPoints || globalPlayerData.current_ap || 0;
      html = `<b>\u2605 ${n} bookmarked</b> \u00b7 finish them all for <b>+${ap.toLocaleString()} AP</b> \u2192 <b>${(cur + ap).toLocaleString()} AP</b> <span class="vb-sub">(now ${cur.toLocaleString()}; counts each achievement\u2019s current tier)</span>`;
    }
  } else if (viewMode === 'ignored') {
    html = `These achievements are hidden from your lists. Press <b>+</b> to bring one back.
      <span class="vb-actions"><button type="button" class="vb-link" onclick="toggleViewMode('ignored')">Go back</button>${ignoredAchs.length ? `<button type="button" class="vb-link vb-danger" onclick="clearIgnored()">Remove all ignored</button>` : ''}</span>`;
  } else if (ignoredAchs.length) {
    html = `${ignoredAchs.length} ignored achievement${ignoredAchs.length === 1 ? ' is' : 's are'} hidden from these lists. <button type="button" class="vb-link" onclick="toggleViewMode('ignored')">View ignored</button>`;
  }
  el.innerHTML = html;
  el.classList.toggle('hidden', !html);
}


function renderDashboard() {
  if (!globalPlayerData) return;

  const isBookmarkViewActive = viewMode === 'bookmarks';
  const ignoredSet = new Set(ignoredAchs), bookmarkedSet = new Set(bookmarkedAchs);

  let dataRefMissing = (isLegacyMode ? globalPlayerData.legacyMissing : globalPlayerData.missingAchievements).map(a => ({...a, trulyCompleted: false}));
  let dataRefCompleted = (isLegacyMode ? globalPlayerData.legacyCompleted : globalPlayerData.completedAchievements).map(a => ({...a, trulyCompleted: true}));

  let allMissing = dataRefMissing;
  if (isShowCompleted) {
    const missingTitles = new Set(dataRefMissing.map(a => `${a.game}:${a.title}`));
    const uniqueCompleted = dataRefCompleted.filter(a => !missingTitles.has(`${a.game}:${a.title}`));
    allMissing = allMissing.concat(uniqueCompleted);
  }

  const activeTagF = document.getElementById('tagFilter')?.value || 'All';
  if (activeTagF !== 'All') {
    allMissing = allMissing.filter(a => {
      let cleanGame = a.game.replace('Max ', '');
      const tData = TAG_DB[`[${cleanGame}] ${a.title}`] || TAG_DB[a.title];
      // live AH/BZ priced achievements count as Cost even without a TAG_DB entry
      if (activeTagF === 'Cost' && (hasPriceEntry(a.game, a.title) || MULTI_COST[`[${cleanGame}] ${a.title}`] || DYNAMIC_COST[`[${cleanGame}] ${a.title}`])) return true;
      if (!tData) return false;

      const types = [].concat(tData.type || []);
      if (activeTagF === 'Cost') return tData.cost !== undefined || types.includes('Coins') || types.includes('Gold');
      if (activeTagF === 'Renown') return tData.renown !== undefined || types.includes('Renown');
      if (activeTagF === 'Prestige') return types.includes('Prestige');
      if (activeTagF === 'Tip') return tData.tip !== undefined;

      return types.includes(activeTagF);
    });
  }

  if (!isBookmarkViewActive) {
    if (isCompExcluded) allMissing = allMissing.filter(a => !compGames.includes(a.game.replace('Max ', '')));

    if (activeGameFilters.size > 0) {
      if (isMultiExclude) {
        allMissing = allMissing.filter(a => !activeGameFilters.has(a.game.replace('Max ', '')));
      } else {
        allMissing = allMissing.filter(a => activeGameFilters.has(a.game.replace('Max ', '')));
      }
    }
  }

  const mwClassFilterContainer = document.getElementById('mw-class-filter');
  const arcadeFilterContainer = document.getElementById('arcade-game-filter');
  const tntFilterContainer = document.getElementById('tnt-game-filter');
  const woolFilterContainer = document.getElementById('wool-game-filter');

  mwClassFilterContainer.classList.add('hidden');
  arcadeFilterContainer.classList.add('hidden');
  tntFilterContainer.classList.add('hidden');
  woolFilterContainer.classList.add('hidden');

  if (activeGameFilters.size === 1 && !isMultiExclude && !isBookmarkViewActive) {
    if (activeGameFilters.has('Mega Walls')) {
      mwClassFilterContainer.classList.remove('hidden');
      const allMwAchs = dataRefMissing.concat(dataRefCompleted).filter(a => a.game.replace('Max ', '') === 'Mega Walls');

      const mwPillStatus = {};
      mwClassesList.forEach(cls => mwPillStatus[cls] = { total: 0, completed: 0 });

      allMwAchs.forEach(ach => {
        const cls = getMwClassForAchievement(ach.title, ach.desc);
        if (mwPillStatus[cls]) {
          mwPillStatus[cls].total++;
          if (ach.trulyCompleted) mwPillStatus[cls].completed++;
        }
      });

      mwClassFilterContainer.innerHTML = mwClassesList.map(cls => {
        const lowerCls = cls.toLowerCase();
        let iconPath = cls === 'Legendary' ? 'img/diamond.png' : cls === 'Other' ? 'img/book.png' : `img/megawalls/${lowerCls}/${cls}.png`;
        const activeClass = activeMwClass === cls ? 'active' : '';
        const stat = mwPillStatus[cls];
        const isComplete = stat.total > 0 && stat.completed === stat.total;
        const goldClass = isComplete ? 'gold-pill' : '';

        return `<div class="mw-class-pill ${activeClass} ${goldClass}" role="button" tabindex="0" style="--p:${subPillPct(stat)}%" onclick="toggleMwClass('${cls}')">
          <img src="${iconPath}" alt="" onerror="this.style.display='none'">
          <span class="sp-name">${cls}</span><span class="sp-count">${stat.completed}/${stat.total}</span>
        </div>`;
      }).join('');

      if (activeMwClass) {
        allMissing = allMissing.filter(a => activeMwClass === getMwClassForAchievement(a.title, a.desc));
      }
    } else if (activeGameFilters.has('Arcade')) {
      arcadeFilterContainer.classList.remove('hidden');
      const allArcadeAchs = dataRefMissing.concat(dataRefCompleted).filter(a => a.game.replace('Max ', '') === 'Arcade');

      const arcadePillStatus = {};
      arcadeGamesList.forEach(game => arcadePillStatus[game] = { total: 0, completed: 0 });

      allArcadeAchs.forEach(ach => {
        const game = getArcadeGameForAchievement(ach.title, ach.desc);
        if (arcadePillStatus[game]) {
          arcadePillStatus[game].total++;
          if (ach.trulyCompleted) arcadePillStatus[game].completed++;
        }
      });

      arcadeFilterContainer.innerHTML = arcadeGamesList.map(game => {
        let safeName = game.toLowerCase().replace(/ /g, '_');
        let iconPath = game === 'Other' ? 'img/book.png' : `img/arcade/${safeName}.png`;
        const activeClass = activeArcadeGame === game ? 'active' : '';
        const stat = arcadePillStatus[game];
        const isComplete = stat.total > 0 && stat.completed === stat.total;
        const goldClass = isComplete ? 'gold-pill' : '';

        return `<div class="sub-filter-pill ${activeClass} ${goldClass}" role="button" tabindex="0" style="--p:${subPillPct(stat)}%" onclick="toggleArcadeGame('${game}')">
          <img src="${iconPath}" alt="" onerror="this.style.display='none'">
          <span class="sp-name">${game}</span><span class="sp-count">${stat.completed}/${stat.total}</span>
        </div>`;
      }).join('');

      if (activeArcadeGame) {
        allMissing = allMissing.filter(a => activeArcadeGame === getArcadeGameForAchievement(a.title, a.desc));
      }
    } else if (activeGameFilters.has('TNT Games')) {
      tntFilterContainer.classList.remove('hidden');
      const allTntAchs = dataRefMissing.concat(dataRefCompleted).filter(a => a.game.replace('Max ', '') === 'TNT Games');

      const tntPillStatus = {};
      tntGamesList.forEach(game => tntPillStatus[game] = { total: 0, completed: 0 });

      allTntAchs.forEach(ach => {
        const game = getTntGameForAchievement(ach.title, ach.desc);
        if (tntPillStatus[game]) {
          tntPillStatus[game].total++;
          if (ach.trulyCompleted) tntPillStatus[game].completed++;
        }
      });

      tntFilterContainer.innerHTML = tntGamesList.map(game => {
        let safeName = game.toLowerCase().replace(/ /g, '_');
        let iconPath = game === 'Other' ? 'img/book.png' : `img/tnt/${safeName}.png`;
        const activeClass = activeTntGame === game ? 'active' : '';
        const stat = tntPillStatus[game];
        const isComplete = stat.total > 0 && stat.completed === stat.total;
        const goldClass = isComplete ? 'gold-pill' : '';

        return `<div class="sub-filter-pill ${activeClass} ${goldClass}" role="button" tabindex="0" style="--p:${subPillPct(stat)}%" onclick="toggleTntGame('${game}')">
          <img src="${iconPath}" alt="" onerror="this.style.display='none'">
          <span class="sp-name">${game}</span><span class="sp-count">${stat.completed}/${stat.total}</span>
        </div>`;
      }).join('');

      if (activeTntGame) {
        allMissing = allMissing.filter(a => activeTntGame === getTntGameForAchievement(a.title, a.desc));
      }
    } else if (activeGameFilters.has('Wool Games')) {
      woolFilterContainer.classList.remove('hidden');
      const allWoolAchs = dataRefMissing.concat(dataRefCompleted).filter(a => a.game.replace('Max ', '') === 'Wool Games');

      const woolPillStatus = {};
      woolGamesList.forEach(game => woolPillStatus[game] = { total: 0, completed: 0 });

      allWoolAchs.forEach(ach => {
        const game = getWoolGameForAchievement(ach.title, ach.desc);
        if (woolPillStatus[game]) {
          woolPillStatus[game].total++;
          if (ach.trulyCompleted) woolPillStatus[game].completed++;
        }
      });

      woolFilterContainer.innerHTML = woolGamesList.map(game => {
        let safeName = game.toLowerCase().replace(/ /g, '_');
        let iconPath = game === 'Other' ? 'img/book.png' : `img/woolgames/${safeName}.png`;
        const activeClass = activeWoolGame === game ? 'active' : '';
        const stat = woolPillStatus[game];
        const isComplete = stat.total > 0 && stat.completed === stat.total;
        const goldClass = isComplete ? 'gold-pill' : '';

        return `<div class="sub-filter-pill ${activeClass} ${goldClass}" role="button" tabindex="0" style="--p:${subPillPct(stat)}%" onclick="toggleWoolGame('${game}')">
          <img src="${iconPath}" alt="" onerror="this.style.display='none'">
          <span class="sp-name">${game}</span><span class="sp-count">${stat.completed}/${stat.total}</span>
        </div>`;
      }).join('');

      if (activeWoolGame) {
        allMissing = allMissing.filter(a => activeWoolGame === getWoolGameForAchievement(a.title, a.desc));
      }
    }
  }

  if (searchQuery.trim().length > 0) {
    allMissing = allMissing.filter(a =>
      a.title.toLowerCase().includes(searchQuery) ||
      (a.desc && a.desc.toLowerCase().includes(searchQuery)) ||
      `${a.game} ${LitIcons.label(a.game)}`.toLowerCase().includes(searchQuery)
    );
  }

  const mainTitleEl = document.getElementById('main-section-title');
  if (mainTitleEl) {
    mainTitleEl.innerText = "Games";
  }

  let tiered = [];
  let challenges = [];

  const isGoldOverride = localStorage.getItem('litstats_gold_ap') === 'true';
  const rewardIconSrc = isGoldOverride ? "img/gold_ingot.png" : "img/diamond.png";
  const tieredHeaderIconSrc = isGoldOverride ? "img/gold_block.png" : "img/diamond_block.png";
  const chalHeaderIconSrc = isGoldOverride ? "img/gold_ingot.png" : "img/diamond.png";

  const tieredHImg = document.querySelector('#col-tiered-section h3 img');
  if (tieredHImg) tieredHImg.src = tieredHeaderIconSrc;
  const chalHImg = document.querySelector('#col-challenge-section h3 img');
  if (chalHImg) chalHImg.src = chalHeaderIconSrc;

  const isMobile = window.innerWidth <= 800;
  const igBtn = document.getElementById('ignoredToggleBtn');
  const bkBtn = document.getElementById('bookmarkToggleBtn');
  if (igBtn) igBtn.innerText = viewMode === 'ignored' ? "View All" : (isMobile ? `⊘ ${ignoredAchs.length}` : `Ignored (${ignoredAchs.length})`);   // ⊘ = the block sign /quest uses for hiding
  if (igBtn) { igBtn.classList.toggle('active', viewMode === 'ignored'); igBtn.title = 'Ignored achievements'; }
  if (bkBtn) bkBtn.innerHTML = viewMode === 'bookmarks' ? "View All" : (isMobile ? `★ ${bookmarkedAchs.length}` : `Bookmarks (${bookmarkedAchs.length})`);
  if (bkBtn) bkBtn.classList.toggle('active', viewMode === 'bookmarks');

  allMissing.forEach(ach => {
    let uniqueId = achId(ach.title);
    ach.uniqueId = uniqueId;

    let isIgnored = ignoredSet.has(uniqueId);
    let isBookmarked = bookmarkedSet.has(uniqueId);

    if (viewMode === 'ignored' && !isIgnored) return;
    if (viewMode === 'bookmarks' && !isBookmarked) return;
    if (viewMode === 'all' && isIgnored) return;

    ach = applyAchievementTags(ach);

    let cleanGame = ach.game.replace('Max ', '');
    let isChallenge = ach.isOneTime || (ach.gamePct !== undefined && ach.currentAmt === undefined && !ach.allTiers);

    let customTargetAmt = null;
    let customCurrentAmt = null;
    let customProgPct = null;

    // Build keys
    const cleanTitle = ach.title.toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanGameKey = cleanGame.toLowerCase().replace(/[^a-z0-9]/g, '');
    const namespacedKey = `${cleanGameKey}:${cleanTitle}`;

    // Check for a namespaced match first, fallback to the generic title
    let tracker = CustomChallengeTrackers[`${cleanGame}:${ach.title}`] || CustomChallengeTrackers[namespacedKey] || CustomChallengeTrackers[cleanTitle];
    let trackerResult = null;
    if (tracker && tracker.compute) {                 // computed trackers (e.g. Dreamfeast main path)
      trackerResult = tracker.compute(globalPlayerData);
      if (!trackerResult) tracker = null;             // not configured: behave like an untracked challenge
    }

    if (cleanGame === 'Mega Walls' && MWSkinData[cleanTitle]) {
      const mwData = MWSkinData[cleanTitle];
      isChallenge = true;
      customCurrentAmt = globalPlayerData.megaWalls?.skins?.[mwData.class.toLowerCase()]?.[mwData.stat] || 0;
      customTargetAmt = mwData.max;
    } else if (tracker) {
      isChallenge = true;
      let missingLabels = [];

      if (trackerResult) {
        customCurrentAmt = trackerResult.current;
        if (trackerResult.note) ach.trackerNote = trackerResult.note;
        if (tracker.unit) ach.trackerUnit = tracker.unit;
      } else if (tracker.paths) {
        customCurrentAmt = 0;
        for (const p of tracker.paths) {
          let targetPath = p.path || p;
          let req = p.req || 1;
          let val = getPathValue(globalPlayerData, targetPath);

          let currentVal = typeof val === 'number' ? val : 0;
          customCurrentAmt += Math.min(currentVal, req);

          if (p.label && currentVal < req) {
            if (req > 1) {
              missingLabels.push(`${p.label} (${currentVal}/${req})`);
            } else {
              missingLabels.push(p.label);
            }
          }
        }
      } else {
        let val = getPathValue(globalPlayerData, tracker.path);
        customCurrentAmt = typeof val === 'number' ? val : 0;
      }

      customTargetAmt = tracker.max;
      if (missingLabels.length > 0) {
        ach.missingLabels = missingLabels;
      }
    }

    if (customTargetAmt !== null) {
      if (ach.trulyCompleted && customCurrentAmt < customTargetAmt) {
          customCurrentAmt = customTargetAmt;
      }
      ach.customCurrentAmt = customCurrentAmt;
      ach.customTargetAmt = customTargetAmt;
      ach.customProgPct = Math.min(100, (ach.customCurrentAmt / ach.customTargetAmt) * 100);
    }

    if (isChallenge) {
      ach.calcPct = (ach.gamePercentUnlocked || ach.gamePct || 0);

      // A custom tracker is MY estimate of progress, never proof of completion: a player can hit every stat target and
      // still not hold the achievement (an unclaimed hat, a hidden extra condition, API lag). Completion is ALWAYS the
      // Hypixel API's flag, never the tracker reaching its max. Do not change this to trust the stat; it will lie.
      ach.isCompleted = ach.trulyCompleted;
      challenges.push(ach);
    } else {
      if (!ach.allTiers) ach.allTiers = [{ tier: ach.tier || 1, amount: ach.amount || 1, reward: ach.reward || 0 }];

      if (ach.trulyCompleted) {
         const maxTierAmt = ach.allTiers[ach.allTiers.length - 1].amount;
         if ((ach.currentAmt || 0) < maxTierAmt) {
             ach.currentAmt = maxTierAmt;
         }
      }

      let missingTiers = ach.allTiers.filter(t => (ach.currentAmt || 0) < t.amount);
      let firstMissing = missingTiers.length ? missingTiers[0].tier : ach.allTiers[ach.allTiers.length - 1].tier;

      let viewingTierNum = isHighestTierOnly ? ach.allTiers[ach.allTiers.length - 1].tier : (window.activeTierView[uniqueId] || firstMissing);
      let targetTierObj = ach.allTiers.find(t => t.tier === viewingTierNum) || ach.allTiers[0];

      let targetAmt = targetTierObj.amount;
      let trueCurrentAmt = ach.currentAmt || 0;

      let displayAmt = trueCurrentAmt;
      let pct = Math.min(100, (trueCurrentAmt / targetAmt) * 100);
      let isCompleted = ach.trulyCompleted || trueCurrentAmt >= targetAmt;

      // "Highest tier only": base the closest-sort on the top tier being shown, not the nearest incomplete tier.
      let trueMissingObj = isHighestTierOnly ? targetTierObj : (ach.allTiers.find(t => t.tier === firstMissing) || ach.allTiers[0]);
      let sortAmt = Math.min(trueCurrentAmt, trueMissingObj.amount);
      let sortPct = Math.min(100, (sortAmt / trueMissingObj.amount) * 100);

      tiered.push({
        ...ach, uniqueId, viewingTierNum, targetAmt, displayAmt, isCompleted,
        calcPct: pct, sortPct: sortPct, activeReward: targetTierObj.reward, sortReward: trueMissingObj.reward
      });
    }
  });

  const sortTiered = document.getElementById('sortTiered').value;
  tiered.sort((a, b) => sortTiered === 'closest' ? b.sortPct - a.sortPct || a.sortReward - b.sortReward : a.sortPct - b.sortPct || b.sortReward - a.sortReward);

  const sortChal = document.getElementById('sortChallenge').value;
  challenges.sort((a, b) => sortChal === 'easiest'
    ? (b.calcPct - a.calcPct) || (a.reward - b.reward)
    : (a.calcPct - b.calcPct) || (b.reward - a.reward));

  let recents = [...(globalPlayerData.recentAchievements || [])];
  if (activeGameFilters.size > 0 && !isBookmarkViewActive) {
    if (isMultiExclude) {
      recents = recents.filter(a => !activeGameFilters.has(a.game.replace('Max ', '')));
    } else {
      recents = recents.filter(a => activeGameFilters.has(a.game.replace('Max ', '')));
    }
  }
  const sortRec = document.getElementById('sortRecent')?.value || 'newest';
  if (sortRec === 'oldest') {
    recents = [...recents].reverse();
  }

  recents = recents.map(ach => {
    ach.uniqueId = achId(ach.title);
    return applyAchievementTags(ach);
  });

  const generateCard = (ach, isTiered, progressBlock, notches, isHistory = false) => {
    let isIgnored = ignoredSet.has(ach.uniqueId);
    let isBookmarked = bookmarkedSet.has(ach.uniqueId);
    let ignoreText = isIgnored ? 'Restore' : 'Ignore';
    let bookmarkClass = isBookmarked ? 'active-bookmark' : '';
    let bookmarkIcon = isBookmarked ? '★' : '☆';

    const notchClass = (isTiered && !isHighestTierOnly) ? 'has-tier' : 'no-notches';
    const historyClass = isHistory ? 'history-card' : '';
    const legacyClass = ach.isLegacy ? 'legacy-challenge-card' : '';

    let customRewardImg = '';

    if (ach.game.replace('Max ', '') === 'Mega Walls') {
      const cleanTitle = ach.title.toLowerCase().replace(/[^a-z0-9]/g, '');
      const skinData = normalizedSkinRewards[cleanTitle];

      if (skinData) {
        const skinName = skinData.name;
        customRewardImg = `<span class="custom-skin-badge" title="${skinName} skin"><img src="${encodeURI(skinData.path)}" alt="" loading="lazy" decoding="async" onerror="this.remove()"> <span>${skinName}</span></span>`;
      }
    }

    let tierChipHtml = '';
    if (isTiered && !isHighestTierOnly && ach.allTiers && ach.allTiers.length > 1) {
      const n = ach.allTiers.length;
      const pos = Math.max(0, ach.allTiers.findIndex(t => t.tier === ach.viewingTierNum)) + 1;
      tierChipHtml = `<button type="button" class="tier-chip" style="--tc: var(--tier-${ach.viewingTierNum})" title="Tier ${pos} of ${n}. Click for the next tier, right-click for the previous" onclick="cycleTier('${ach.uniqueId}', 1)" oncontextmenu="cycleTier('${ach.uniqueId}', -1); return false;">${pos}<i>/${n}</i></button>`;
    }

    return `
      <div class="ach-card ${notchClass} ${historyClass} ${legacyClass} ${ach.isCompleted ? 'is-done' : ''} ${/ach-progress-container/.test(progressBlock) ? '' : 'no-prog'}">
        ${!isTiered && !isHistory && !ach.isLegacy ? `<span class="ach-percent">${ach.calcPct.toFixed(2)}%</span>` : ''}

        <div class="ach-card-header" title="${LitIcons.label(ach.game)}">
          <img src="${getGameIconUrl(ach.game)}" class="todo-game-icon" loading="lazy" decoding="async" onerror="this.style.display='none'">
          <span class="ach-game">${LitIcons.label(ach.game)}</span>
        </div>

        <span class="ach-title${ach.isCompleted || isHistory ? ' is-done' : ''}"><span class="ach-name">${ach.title}</span> ${ach.tagsHtml || ''}</span>
        <span class="ach-desc" title="${String(ach.desc).replace(/<[^>]*>/g, '').replace(/"/g, '&quot;')}">${ach.desc}</span>
        ${ach.tipHtml || ''}

        ${progressBlock}

        <div class="ach-card-footer">
          <span class="ach-rewards"><span class="ach-reward"><img class="ach-ap-icon" src="${rewardIconSrc}" alt="AP" style="width:14px; height:14px; object-fit:contain; flex-shrink: 0;"> <span class="ach-ap-amt" style="white-space: nowrap; flex-shrink: 0;">${isTiered ? ach.activeReward : ach.reward}<span class="ach-ap-unit"> AP</span></span></span>${customRewardImg}</span>
          ${!isHistory ? `
            <div class="ach-actions">
              <button onclick="toggleBookmark('${ach.uniqueId}')" class="ach-action-btn ${bookmarkClass}" title="Bookmark">${bookmarkIcon}</button>
              <button onclick="toggleIgnore('${ach.uniqueId}')" class="ach-action-btn ach-ignore" title="${ignoreText}"><span class="lbl">${ignoreText}</span><span class="sym">${isIgnored ? '+' : '\u2212'}</span></button>
            </div>
          ` : ''}
        </div>
        ${isTiered && !isHighestTierOnly ? `<div class="tier-notch-container">${notches}</div>${tierChipHtml}` : ''}
      </div>
    `;
  };

  let viewLimitTiered = limits.tiered;
  let viewLimitChal = limits.challenge;

  document.getElementById('col-tiered').innerHTML = tiered.slice(0, viewLimitTiered).map(ach => {
    let targetStr = ach.targetAmt.toLocaleString();
    let displayStr = ach.displayAmt.toLocaleString();
    let parsedDesc = ach.desc.replace(/%%value%%|%tieramount%|\?/gi, targetStr);
    ach.desc = parsedDesc;

    let progressText = `${displayStr} / ${targetStr}`;
    let barClass = ach.isCompleted ? "ach-progress-fill completed-tier" : "ach-progress-fill";

    let notches = '';
    if (ach.allTiers && ach.allTiers.length > 0) window.tierMeta[ach.uniqueId] = { tiers: ach.allTiers.map((t, i) => t.tier || i + 1), cur: ach.viewingTierNum };
    if(!isHighestTierOnly && ach.allTiers && ach.allTiers.length > 0) {
      // Segmented tier bar: done = filled in that tier's colour, current = outlined, locked = faint track.
      ach.allTiers.forEach((tierObj, index) => {
        const tierNum = tierObj.tier || index + 1;
        const done = ach.isCompleted ? tierNum <= ach.viewingTierNum : tierNum < ach.viewingTierNum;
        const cur = !ach.isCompleted && tierNum === ach.viewingTierNum;
        const tc = `var(--tier-${Math.min(5, Math.max(1, tierNum))})`;
        notches += `<button type="button" class="tier-dot${done ? ' is-on' : ''}${cur ? ' is-cur' : ''}" style="--tc:${tc}" title="Tier ${tierNum}${tierObj.amount ? ': ' + Number(tierObj.amount).toLocaleString() : ''}" aria-label="Tier ${tierNum}${done ? ' complete' : cur ? ' in progress' : ''}" onclick="setTierView('${ach.uniqueId}', ${tierNum})"></button>`;
      });
    }

    let progressBlock = `
      <div class="ach-progress-container"><div class="${barClass}" style="width: ${ach.calcPct.toFixed(2)}%;"></div></div>
      <div class="tier-progress-text">${progressText} <span class="ach-pct">(${ach.calcPct.toFixed(2)}%)</span></div>
    `;

    return generateCard(ach, true, progressBlock, notches);
  }).join('');

  document.getElementById('col-challenge').innerHTML = challenges.slice(0, viewLimitChal).map(ach => {
    // "???" is a secret achievement with no description of ours yet: keep it, don't turn it into "111"
    if (ach.desc !== '???') ach.desc = ach.desc.replace(/%%value%%|%tieramount%|\?/gi, ach.customTargetAmt ? ach.customTargetAmt.toLocaleString() : "1");

    let missingHtml = '';
    if (ach.missingLabels && ach.missingLabels.length > 0) {
      missingHtml = `<div class="ach-missing" style="font-size: 11px; color: var(--text-3); margin-top: 6px;">Missing: ${ach.missingLabels.join(', ')}</div>`;
    }

    let progressBlock = '';
    if (ach.customTargetAmt) {
      let displayStr = ach.customCurrentAmt.toLocaleString();
      let targetStr = ach.customTargetAmt.toLocaleString();
      let progressText = `${displayStr} / ${targetStr}${ach.trackerUnit ? ' ' + ach.trackerUnit : ''}`;
      let barClass = ach.isCompleted ? "ach-progress-fill completed-tier" : "ach-progress-fill";
      if (ach.trackerNote) missingHtml = `<div class="ach-missing" style="font-size: 11px; color: var(--text-3); margin-top: 6px;">${ach.trackerNote}</div>`;
      progressBlock = `
        <div class="ach-progress-container"><div class="${barClass}" style="width: ${ach.customProgPct.toFixed(2)}%;"></div></div>
        <div class="tier-progress-text">${progressText} <span class="ach-pct">(${ach.customProgPct.toFixed(2)}%)</span></div>
        ${missingHtml}
      `;
    }

    return generateCard(ach, false, progressBlock, '');
  }).join('');

  if (!globalPlayerData.recentAchievements) {
    document.getElementById('col-recent').innerHTML = `<span style="color:var(--text-3); font-size: 13px;">Recent history unavailable for this profile.</span>`;
  } else if (recents.length === 0) {
    document.getElementById('col-recent').innerHTML = `<span style="color:var(--text-3); font-size: 13px;">No recent history data returned for this game.</span>`;
  } else {
    document.getElementById('col-recent').innerHTML = recents.slice(0, limits.recent).map(ach => {
      return generateCard(ach, false, '', '', true);
    }).join('');
  }

  updateViewBanner(dataRefMissing, bookmarkedSet);
  document.getElementById('btn-more-tiered').style.display = viewLimitTiered < tiered.length ? 'block' : 'none';
  document.getElementById('btn-more-chal').style.display = viewLimitChal < challenges.length ? 'block' : 'none';
  document.getElementById('btn-more-rec').style.display = limits.recent < recents.length ? 'block' : 'none';
}

const trophyStructure = [
  { name: "1st Tier", classes: "legendary", games: ["Max UHC", "Max Pit", "Max Mega Walls", "Max SkyWars", "Max Blitz"] },
  { name: "2nd Tier", classes: "epic", games: ["Max Smash Heroes", "Max Bed Wars", "Max Cops and Crims", "Max Quake", "Max Paintball", "Max Arena Brawl"] },
  { name: "3rd Tier", classes: "rare", games: ["Max SkyBlock", "Max Speed UHC", "Max Warlords", "Max Walls", "Max TNT Games", "Max Arcade"] },
  { name: "4th Tier", classes: "common", games: ["Max Murder Mystery", "Max VampireZ", "Max TKR", "Max Wool Games", "Max Duels", "Max Build Battle"] },
  { name: "Time Limited", classes: "legacy", isLegacy: true, games: ["Max Seasonal", "Max Crazy Walls", "Max SkyClash"] }
];

function getApColor(ap) {
  const apColors = [
    { ap: 0, hex: '#ffeeff' },
    { ap: 5000, hex: '#ffb3ff' },
    { ap: 10000, hex: '#df80ff' },
    { ap: 15000, hex: '#9933ff' },
    { ap: 20000, hex: '#3366ff' },
    { ap: 25000, hex: '#00bfff' },
    { ap: 29000, hex: '#00e6ff' },
    { ap: 32000, hex: '#99ffff' }
  ];

  let lower = apColors[0], upper = apColors[apColors.length - 1];
  for (let i = 0; i < apColors.length - 1; i++) {
    if (ap >= apColors[i].ap && ap <= apColors[i+1].ap) {
      lower = apColors[i];
      upper = apColors[i+1];
      break;
    }
  }

  const factor = ap >= upper.ap ? 1 : ap <= lower.ap ? 0 : (ap - lower.ap) / (upper.ap - lower.ap);
  const hex2rgb = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
  const l = hex2rgb(lower.hex), u = hex2rgb(upper.hex);

  const r = (l[0] + factor * (u[0] - l[0])) / 255;
  const g = (l[1] + factor * (u[1] - l[1])) / 255;
  const b = (l[2] + factor * (u[2] - l[2])) / 255;

  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h, s, lit = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = lit > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  const theme = document.documentElement.getAttribute('data-theme');
  const isLight = ['light', 'cherry'].includes(theme);

  if (isLight) {
    s = Math.min(1, s * 1.1);
    lit = Math.min(0.4, lit * 0.8);
  }

  return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(lit * 100)}%)`;
}

const MAX_COMPARE = 8; // compared players, on top of the profile being viewed
// Base colour per player (claims get an automatically derived alternate shade of the same hue).
const PLAYER_COLORS = ['#ff5100', '#00bfff', '#55ff55', '#ffd700', '#ff55ff', '#ff3366', '#9d7bff', '#2de2c4', '#aab4c3'];

const getApiBase = () => LitAPI.base;

function escHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Claim timestamps from achievementRewardsNew ("for_points_N": ms timestamp).
// Lower rewards can be claimed late, so each claim is flagged `late` if a higher
// reward was already claimed before it. Only non-late claims are charted, which
// keeps the claim line strictly upward over time.
function processClaims(rewards) {
  const claims = Object.entries(rewards || {}).map(([key, ts]) => {
    const m = /^for_points_(\d+)$/.exec(key);
    return m && Number.isFinite(ts) ? { points: parseInt(m[1], 10), ts } : null;
  }).filter(Boolean).sort((a, b) => a.ts - b.ts || a.points - b.points);

  let runningMax = -Infinity;
  claims.forEach(c => {
    c.late = c.points <= runningMax;
    if (!c.late) runningMax = c.points;
  });
  return claims;
}

// Reward claims exist for 200, 300 ... 25,000 AP (249 in total; there is no reward at 100).
// "Unclaimed" = reward tiers below the player's highest claim that have no claim on record.
const CLAIM_FIRST = 200, CLAIM_STEP = 100, CLAIM_MAX = 25000;
function findUnclaimed(claims, currentAp = 0) {
  const have = new Set(claims.map(c => c.points));
  const highest = claims.reduce((m, c) => Math.max(m, c.points), 0);
  const missing = [];
  // below the highest claim, or between it and the player's current AP (those are claimable too)
  const limit = Math.min(Math.max(highest, currentAp), CLAIM_MAX);
  for (let p = CLAIM_FIRST; p <= limit; p += CLAIM_STEP) if (!have.has(p)) missing.push(p);
  return missing;
}
function fmtClaimRanges(list) {
  const out = [];
  for (let i = 0; i < list.length;) {
    let k = i;
    while (k + 1 < list.length && list[k + 1] === list[k] + CLAIM_STEP) k++;
    out.push(k === i ? list[i].toLocaleString() : `${list[i].toLocaleString()}\u2013${list[k].toLocaleString()} (${k - i + 1})`);
    i = k + 1;
  }
  return out.join(', ');
}

function fmtClaimDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function setCompareError(msg) {
  const el = document.getElementById('compare-error');
  if (!el) return;
  el.textContent = msg || '';
  el.classList.toggle('hidden', !msg);
}

window.addComparisonPlayer = async function() {
  const input = document.getElementById('compare-player-input');
  const btn = document.querySelector('.compare-btn');
  const query = (input?.value || '').trim();
  if (!query || !globalPlayerData) return;

  setCompareError('');
  if (comparisonPlayers.length >= MAX_COMPARE) {
    setCompareError(`You can compare up to ${MAX_COMPARE} players.`);
    return;
  }

  if (btn) btn.disabled = true;
  try {
    const q = query.trim().toLowerCase();
    if (q === String(globalPlayerData.username || '').toLowerCase()) throw new Error('That is the player you are already viewing.');
    if (comparisonPlayers.some(p => String(p.username || '').toLowerCase() === q)) throw new Error('Player already added.');
    const data = await LitAPI.player(query);
    const uuid = normUuid(data.uuid);
    if (uuid === normUuid(globalPlayerData.uuid)) throw new Error('That is the player you are already viewing.');
    if (comparisonPlayers.some(p => p.uuid === uuid)) throw new Error('Player already added.');

    comparisonPlayers.push({
      uuid,
      username: data.username,
      currentAp: data.achievementPoints || 0,
      claims: processClaims(data.achievementRewardsNew)
    });
    if (input) input.value = '';
    initOrUpdateAnalyticsChart();
  } catch (err) {
    setCompareError(err.message || 'Could not add player.');
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.removeComparisonPlayer = function(uuid) {
  comparisonPlayers = comparisonPlayers.filter(p => p.uuid !== uuid);
  mutedPlayers.delete(uuid);
  setCompareError('');
  initOrUpdateAnalyticsChart();
};

(function bindCompareEnter() {
  const input = document.getElementById('compare-player-input');
  if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter') window.addComparisonPlayer(); });
})();

// ==== AP analytics (start) ====
const DAY_MS = 86400000;
const ANA_DEFAULTS = { mode: 'claims', milestones: true, late: false, yZero: false };
// Achievement rewards launched in early Nov 2017, so earlier claim timestamps are invalid and are ignored.
const CLAIMS_EPOCH = Date.UTC(2017, 10, 1);
const ANA_CLIP = { top: 8, bottom: 8, left: 6, right: 6 }; // let edge markers overflow the plot slightly instead of being cut in half
let anaPrefs = { ...ANA_DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem('litstats_anaPrefs2') || '{}');
  Object.keys(ANA_DEFAULTS).forEach(k => { if (typeof saved[k] === typeof ANA_DEFAULTS[k]) anaPrefs[k] = saved[k]; });
} catch (e) {}
if (!['claims', 'history'].includes(anaPrefs.mode)) anaPrefs.mode = ANA_DEFAULTS.mode;
// Visible window set by the drag handles / date boxes (null = full extent). Not persisted: it only makes sense for the data loaded.
const anaView = { min: null, max: null };
let anaExtent = { min: Date.now() - 30 * 86400000, max: Date.now() }, anaWin = { ...anaExtent };
const mutedPlayers = new Set();

function saveAnaPrefs() { try { localStorage.setItem('litstats_anaPrefs2', JSON.stringify(anaPrefs)); } catch (e) {} }

const normUuid = u => String(u || '').replace(/-/g, '').toLowerCase();
const parseDay = v => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? Date.parse(v + 'T00:00:00Z') : NaN);
const isoDay = ts => new Date(ts).toISOString().slice(0, 10);
const fmtDayUTC = ts => new Date(ts).toLocaleDateString(undefined, { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' });

function isLightTheme() { return ['light', 'cherry'].includes(document.documentElement.getAttribute('data-theme')); }
function cssVar(name, fallback) { return (getComputedStyle(document.body).getPropertyValue(name) || '').trim() || fallback; }
function hexRgb(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
// Mix a hex colour towards white (255) or black (0) - used for the "claims" alternate shade.
function mixHex(h, target, amt) { const c = hexRgb(h).map(v => Math.round(v + (target - v) * amt)); return `rgb(${c[0]}, ${c[1]}, ${c[2]})`; }
function hexAlpha(h, a) { const c = hexRgb(h); return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`; }

// Archive re-indexed per player: { uuid: [{x: ms, y: ap}, ...] }. UUIDs are normalised (no dashes,
// lowercase) so a format mismatch between the archive and the API can't silently drop a player's data.
let _archiveSrc = null, _archiveIdx = null;
function getArchiveIndex() {
  if (_archiveIdx && _archiveSrc === historicalArchiveData) return _archiveIdx;
  const idx = {};
  Object.keys(historicalArchiveData || {}).forEach(date => {
    const day = historicalArchiveData[date];
    const x = parseDay(date);
    if (!Number.isFinite(x) || !day || typeof day !== 'object') return;
    Object.entries(day).forEach(([u, ap]) => {
      const y = Number(ap);
      if (!Number.isFinite(y)) return;
      (idx[normUuid(u)] ||= []).push({ x, y });
    });
  });
  Object.values(idx).forEach(a => a.sort((p, q) => p.x - q.x));
  _archiveSrc = historicalArchiveData; _archiveIdx = idx;
  return idx;
}

// Collapse runs of identical values: keep the first and last point of each run, drop the days in
// between (a straight line between them already says "unchanged"). Run-end points remember `since`.
function collapseFlat(pts) {
  const out = [];
  let runStart = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], prev = pts[i - 1], next = pts[i + 1];
    if (prev && p.y !== prev.y) runStart = i;
    if (prev && next && p.y === prev.y && p.y === next.y) continue;
    out.push(prev && p.y === prev.y ? { ...p, since: pts[runStart].x } : p);
  }
  return out;
}

// History = real archive snapshots + the live AP as the final point. No invented fill-in days.
function buildHistorySeries(e) {
  const pts = (getArchiveIndex()[e.uuid] || []).map(p => ({ ...p }));
  if (!pts.length && e.primary) {
    const start = Number(globalPlayerData.last_month_ap);
    if (Number.isFinite(start) && start > 0) {
      const d = new Date();
      pts.push({ x: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), y: start, note: 'Month start' });
    }
  }
  if (e.currentAp > 0) pts.push({ x: Date.now(), y: e.currentAp, live: true });
  return collapseFlat(pts); // Collapse toggle was removed from the UI: always collapse unchanged history days
}

// Claims = non-late claims at their real timestamps. With "collapse" on, claims made on the same
// day merge into one point (highest reward that day). Late claims are returned separately.
function buildClaimSeries(claims) {
  const valid = claims.filter(c => c.ts >= CLAIMS_EPOCH);
  const sorted = (anaPrefs.late ? valid : valid.filter(c => !c.late)).sort((a, b) => a.ts - b.ts);
  const pts = sorted.map(c => ({ x: c.ts, y: c.points, late: c.late }));
  const milestones = [], top = sorted.reduce((m, c) => Math.max(m, c.points), 0);
  for (let m = 5000; m <= top; m += 5000) {
    const c = sorted.find(x => x.points === m && !x.late);
    if (c) milestones.push({ x: c.ts, y: m, ms: true });
  }
  return { pts, milestones };
}

// Keep points inside [min,max] plus the nearest neighbour on each side so lines run to the edges.
function windowed(pts, min, max) {
  const out = [];
  if (!Array.isArray(pts)) return out;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (!p || typeof p.x !== 'number') continue;
    if (p.x >= min && p.x <= max) out.push(p);
    else if (p.x < min && pts[i + 1] && typeof pts[i + 1].x === 'number' && pts[i + 1].x >= min) out.push(p);
    else if (p.x > max && pts[i - 1] && typeof pts[i - 1].x === 'number' && pts[i - 1].x <= max) out.push(p);
  }
  return out;
}

// Calendar-aligned ticks for a millisecond x-axis (no date adapter needed).
const TIME_STEPS = [{ d: 1 }, { d: 2 }, { d: 7 }, { d: 14 }, { m: 1 }, { m: 2 }, { m: 3 }, { m: 6 }, { y: 1 }, { y: 2 }, { y: 5 }, { y: 10 }];
function pickTimeStep(span, target) {
  const len = s => (s.d ? s.d * DAY_MS : s.m ? s.m * 30.44 * DAY_MS : s.y * 365.25 * DAY_MS);
  return TIME_STEPS.find(s => span / len(s) <= target) || TIME_STEPS[TIME_STEPS.length - 1];
}
function niceTimeTicks(min, max, target) {
  const step = pickTimeStep(max - min, target), ticks = [];
  if (step.d) {
    const len = step.d * DAY_MS;
    for (let t = Math.ceil(min / len) * len, n = 0; t <= max && n < 500; t += len, n++) ticks.push(t);
  } else {
    const stepM = step.y ? step.y * 12 : step.m, d0 = new Date(min);
    let idx = step.y ? Math.floor(d0.getUTCFullYear() / step.y) * step.y * 12
                     : d0.getUTCFullYear() * 12 + Math.floor(d0.getUTCMonth() / step.m) * step.m;
    for (let n = 0; n < 500; n++, idx += stepM) {
      const t = Date.UTC(Math.floor(idx / 12), idx % 12, 1);
      if (t > max) break;
      if (t >= min) ticks.push(t);
    }
  }
  return ticks;
}
function fmtAnaTick(v, scale) {
  const span = scale.max - scale.min, step = pickTimeStep(span, Math.max(3, Math.floor(scale.width / 100)));
  const d = new Date(v), tz = { timeZone: 'UTC' };
  if (step.y) return String(d.getUTCFullYear());
  if (step.m) return d.toLocaleDateString(undefined, { ...tz, month: 'short', year: 'numeric' });
  return d.toLocaleDateString(undefined, { ...tz, day: 'numeric', month: 'short', ...(span > 200 * DAY_MS ? { year: '2-digit' } : {}) });
}

window.toggleMutePlayer = function(uuid) {
  if (mutedPlayers.has(uuid)) mutedPlayers.delete(uuid); else mutedPlayers.add(uuid);
  initOrUpdateAnalyticsChart();
};

// Chips double as the chart legend: swatch = the line colour in the current mode, number = current AP.
function renderCompareChips(entries) {
  const el = document.getElementById('compare-chips');
  if (!el) return;
  el.innerHTML = entries.map(e => `
    <span class="compare-chip ${mutedPlayers.has(e.uuid) ? 'muted' : ''}">
      <button type="button" class="chip-main" title="Click to show / hide on the chart" onclick="toggleMutePlayer('${e.uuid}')">
        <span class="dot" style="background:${e.line}"></span>${escHtml(e.username)}${e.currentAp > 0 ? `<span class="chip-ap">${Number(e.currentAp).toLocaleString()} AP</span>` : ''}
      </button>
      ${e.primary ? '' : `<button type="button" class="chip-x" title="Remove" onclick="removeComparisonPlayer('${e.uuid}')">&times;</button>`}
    </span>`).join('');
}

function renderAnaInfo(shown) {
  const el = document.getElementById('ana-info');
  if (!el) return;
  let lo = Infinity, hi = -Infinity, hidden = 0;
  shown.forEach(e => {
    if (anaPrefs.mode === 'claims') {
      (e.claims || []).forEach(c => {
        if (!c || typeof c.ts !== 'number') return;
        if (c.ts < CLAIMS_EPOCH) { hidden++; return; }
        if (c.ts < lo) lo = c.ts; if (c.ts > hi) hi = c.ts;
      });
    } else {
      (e.hist || []).forEach(p => { if (!p || p.live || p.note || typeof p.x !== 'number') return; if (p.x < lo) lo = p.x; if (p.x > hi) hi = p.x; });
    }
  });
  const claims = anaPrefs.mode === 'claims', fmt = claims ? fmtClaimDate : fmtDayUTC;
  let text = Number.isFinite(lo) ? `${claims ? 'Claims' : 'History'}: ${fmt(lo)} → ${fmt(hi)}` : `${claims ? 'Claims' : 'History'}: no data`;
  if (claims && hidden) text += ` · ${hidden} claim${hidden > 1 ? 's' : ''} dated before Nov 2017 ignored`;
  el.textContent = text;
}

function updateAnaSlider() {
  const $ = id => document.getElementById(id), span = anaExtent.max - anaExtent.min || 1;
  const l = ((anaWin.min - anaExtent.min) / span) * 100, r = ((anaWin.max - anaExtent.min) / span) * 100;
  if ($('ana-hl')) $('ana-hl').style.left = l + '%';
  if ($('ana-hr')) $('ana-hr').style.left = r + '%';
  if ($('ana-sel')) { $('ana-sel').style.left = l + '%'; $('ana-sel').style.width = (r - l) + '%'; }
}

// Line the slider track up with the chart's plot area so the handles sit on the plot's left/right edges.
function alignAnaSlider(chart = apChartInstance) {
  const slider = document.getElementById('ana-slider'), canvas = document.getElementById('apHistoryChart');
  if (!slider || !canvas || !chart || !chart.chartArea) return;
  const box = canvas.parentElement, ca = chart.chartArea;
  if (!(ca.right - ca.left > 20)) return; // chart is hidden / not laid out yet: keep the CSS default until it is
  const off = (box && box.clientLeft || 0) + (canvas.offsetLeft || 0);
  slider.style.marginLeft = (off + ca.left) + 'px';
  slider.style.width = (ca.right - ca.left) + 'px';
}

let _anaViewRaf = 0;
function scheduleAnaView() { // coalesce rapid changes (dragging) into one chart redraw per frame
  if (_anaViewRaf) return;
  _anaViewRaf = requestAnimationFrame(() => { _anaViewRaf = 0; initOrUpdateAnalyticsChart({ viewOnly: true }); });
}

function syncAnaControls() {
  const $ = id => document.getElementById(id);
  document.querySelectorAll('#ana-mode button').forEach(b => b.classList.toggle('active', b.dataset.mode === anaPrefs.mode));
  [['ana-late', 'late'], ['ana-ms', 'milestones'], ['ana-yzero', 'yZero']].forEach(([id, k]) => { const el = $(id); if (el) el.checked = !!anaPrefs[k]; });
  document.querySelectorAll('[data-only]').forEach(el => el.classList.toggle('hidden', el.dataset.only !== anaPrefs.mode));
  const f = $('ana-from'), t = $('ana-to');
  if (f && t) {
    f.min = t.min = isoDay(anaExtent.min); f.max = t.max = isoDay(anaExtent.max); // the picker only offers days that have data
    f.value = isoDay(anaWin.min); t.value = isoDay(anaWin.max);
  }
  if ($('ana-full')) $('ana-full').disabled = anaView.min == null && anaView.max == null;
  updateAnaSlider();
}

function renderClaimsPanel(entries) {
  const el = document.getElementById('ap-claims-wrapper');
  if (!el) return;
  el.innerHTML = entries.map(e => {
    const claims = e.claims;
    if (!claims.length) {
      return `<details><summary><span class="dot" style="background:${e.color}"></span><b>${escHtml(e.username)}</b> No AP reward claim data</summary></details>`;
    }
    const last = claims[claims.length - 1];
    const highest = Math.max(...claims.map(c => c.points));
    const lateCount = claims.filter(c => c.late).length;
    const unclaimed = findUnclaimed(claims, Number(e.currentAp) || 0);
    const rows = [...claims, ...unclaimed.map(p => ({ points: p, unclaimed: true }))]
      .sort((a, b) => b.points - a.points)
      .map(c => c.unclaimed
        ? `<div class="claim-row unclaimed"><b>${c.points.toLocaleString()} AP</b> <i>unclaimed</i></div>`
        : `<div class="claim-row ${c.late ? 'late' : ''}"><b>${c.points.toLocaleString()} AP</b> <i>${fmtClaimDate(c.ts)}${c.late ? ' (late claim)' : ''}</i></div>`
      ).join('');
    return `<details>
      <summary><span class="dot" style="background:${e.color}"></span><b>${escHtml(e.username)}</b>
        ${e.currentAp > 0 ? `${Number(e.currentAp).toLocaleString()} AP now · ` : ''}${claims.length.toLocaleString()} rewards claimed · highest ${highest.toLocaleString()} AP · ${unclaimed.length ? `<span class="unclaimed-chip">${unclaimed.length} unclaimed</span> · ` : ''}last claim ${fmtClaimDate(last.ts)}${lateCount ? ` · ${lateCount} late` : ''}
      </summary>
      <div class="claim-list">${rows}</div>
    </details>`;
  }).join('');
}

const anaMilestonePlugin = {
  id: 'anaMilestones',
  afterLayout(chart) { alignAnaSlider(chart); }, // runs after every layout (first show, resize, tab/section reveal)
  beforeDatasetsDraw(chart) {                       // gold line at the top reward (25,000 AP) on the claims graph
    if (anaPrefs.mode !== 'claims') return;
    const y = chart.scales && chart.scales.y, a = chart.chartArea;
    if (!y || !a) return;
    const py = y.getPixelForValue(CLAIM_MAX);
    if (!(py >= a.top - 1 && py <= a.bottom + 1)) return;       // 25k is outside the visible range
    const { ctx } = chart, gold = isLightTheme() ? '#b7791f' : '#f5b301';
    ctx.save();
    ctx.strokeStyle = gold; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = gold;
    ctx.font = '600 11px "DM Sans", sans-serif'; ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('25,000 AP \u00b7 max reward', a.right - 6, py - 4);
    ctx.restore();
  },
  afterDatasetsDraw(chart) {
    const { ctx, chartArea: a } = chart, boxes = [];
    ctx.save();
    ctx.font = '600 11px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    chart.data.datasets.forEach((ds, i) => {
      if (ds.kind !== 'milestone' || !chart.isDatasetVisible(i)) return;
      const meta = chart.getDatasetMeta(i);
      if (!meta || !meta.data) return;
      meta.data.forEach((pt, j) => {
        if (!pt || typeof pt.x !== 'number' || typeof pt.y !== 'number') return;
        const dataObj = ds.data[j];
        if (!dataObj || typeof dataObj.y !== 'number') return;
        const text = Number(dataObj.y).toLocaleString(), w = ctx.measureText(text).width, x = pt.x;
        let y = pt.y - 10;
        if (y - 13 < a.top) y = pt.y + 22;
        const box = [x - w / 2 - 2, y - 13, x + w / 2 + 2, y + 2];
        if (box[0] < a.left || box[2] > a.right || box[1] < a.top || box[3] > a.bottom) return;
        if (boxes.some(q => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) return;
        boxes.push(box);
        ctx.fillStyle = ds.borderColor;
        ctx.fillText(text, x, y);
      });
    });
    ctx.restore();
  }
};

function buildAnaChartOptions() {
  const font = { family: 'DM Sans' };
  return {
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 18 } },   // headroom so the 25k label can sit above the line
    animation: { duration: 250 },
    interaction: { mode: 'nearest', intersect: false },
    plugins: {
      legend: { display: false }, // the player chips are the legend
      tooltip: {
        callbacks: {
          title(items) {
            const it = items[0];
            if (!it) return '';
            const r = it.raw || {};
            if (r.live) return 'Current (live)';
            if (it.dataset.kind === 'history') return fmtDayUTC(r.x) + (r.note ? ` · ${r.note}` : '');
            return fmtClaimDate(r.x);
          },
          label(it) {
            const ds = it.dataset, r = it.raw || {}, ap = Number(r.y).toLocaleString();
            if (ds.kind === 'history') {
              const out = [`${ds.player}: ${ap} AP`];
              if (r.since) out.push(`Unchanged since ${fmtDayUTC(r.since)}`);
              return out;
            }
            if (ds.kind === 'late') return `${ds.player}: ${ap} AP reward (late claim)`;
            if (ds.kind === 'milestone') return `${ds.player}: ${ap} AP reward claimed ★`;
            const out = [`${ds.player}: ${ap} AP reward claimed${r.late ? ' (late claim)' : ''}`];
            if (r.n > 1) out.push(`${r.n} rewards claimed that day (${r.lo.toLocaleString()} → ${r.hi.toLocaleString()} AP)`);
            return out;
          }
        }
      }
    },
    scales: {
      x: {
        type: 'linear',
        bounds: 'data',
        grid: {},
        ticks: { font, maxRotation: 0, minRotation: 0, autoSkip: false, callback: function(v) { return fmtAnaTick(v, this); } },
        afterBuildTicks(scale) {
          scale.ticks = niceTimeTicks(scale.min, scale.max, Math.max(3, Math.floor(scale.width / 100))).map(value => ({ value }));
        }
      },
      y: { grid: {}, ticks: { font } }
    }
  };
}

function initOrUpdateAnalyticsChart(opts = {}) {
  const ctx = document.getElementById('apHistoryChart');
  if (!ctx || !globalPlayerData || typeof Chart === 'undefined') return;

  const primaryUuid = normUuid(globalPlayerData.uuid);
  comparisonPlayers = comparisonPlayers.filter(p => p.uuid !== primaryUuid);

  const entries = [
    {
      uuid: primaryUuid,
      username: globalPlayerData.username,
      currentAp: globalPlayerData.achievementPoints || globalPlayerData.current_ap || 0,
      claims: processClaims(globalPlayerData.achievementRewardsNew),
      primary: true
    },
    ...comparisonPlayers.map(p => ({ uuid: p.uuid, username: p.username, currentAp: p.currentAp, claims: p.claims }))
  ];
  const light = isLightTheme();
  entries.forEach((e, i) => {
    e.color = PLAYER_COLORS[i % PLAYER_COLORS.length];
    e.line = e.color;
    e.hist = buildHistorySeries(e);
    e.claimSeries = buildClaimSeries(e.claims);
  });

  const showH = anaPrefs.mode === 'history';
  const showC = !showH;
  const shown = entries.filter(e => !mutedPlayers.has(e.uuid));
  const now = Date.now();

  // ---- x range: the full extent of the data shown; the drag handles / date boxes crop it ----
  let dataMin = Infinity, dataMax = -Infinity;
  shown.forEach(e => {
    const list = showH ? e.hist : e.claimSeries.pts;
    list.forEach(p => { if (p.x < dataMin) dataMin = p.x; if (p.x > dataMax) dataMax = p.x; });
  });
  if (!Number.isFinite(dataMin)) { dataMax = now; dataMin = now - 30 * DAY_MS; }
  if (dataMax <= dataMin) dataMax = dataMin + DAY_MS;
  const minSpan = Math.max(DAY_MS, (dataMax - dataMin) * 0.01);
  const rawMin = Math.min(Math.max(anaView.min ?? dataMin, dataMin), dataMax - minSpan);
  const rawMax = Math.max(Math.min(anaView.max ?? dataMax, dataMax), rawMin + minSpan);
  const xMin = rawMin, xMax = rawMax;
  anaExtent = { min: dataMin, max: dataMax };
  anaWin = { min: rawMin, max: rawMax };

  // ---- datasets: one solid connected line per player (history = base colour, claims = muted shade) ----
  const showPts = anaPrefs.points !== false; // Points toggle was removed from the UI: always on
  const textColor = cssVar('--text', light ? '#111' : '#fff');
  const datasets = [];
  shown.forEach(e => {
    if (showH) {
      const pts = windowed(e.hist, xMin, xMax);
      if (pts.length) datasets.push({
        kind: 'history', player: e.username, label: `${e.username} (history)`, data: pts, order: 1,
        borderColor: e.line, borderWidth: 2, tension: 0, spanGaps: true, backgroundColor: 'transparent', fill: false,
        pointBackgroundColor: e.line, pointBorderColor: e.line, pointHoverBackgroundColor: e.line, pointHoverBorderColor: textColor,
        clip: ANA_CLIP, pointRadius: c => (!showPts ? 0 : c.raw && c.raw.live ? 5.5 : 3.5), pointHoverRadius: 7, pointHitRadius: 10
      });
    } else {
      const cp = windowed(e.claimSeries.pts, xMin, xMax);
      if (cp.length) datasets.push({
        kind: 'claims', player: e.username, label: `${e.username} (claims)`, data: cp, order: 1,
        borderColor: e.line, borderWidth: 2, tension: 0, spanGaps: true, backgroundColor: 'transparent', fill: false,
        pointBackgroundColor: e.line, pointBorderColor: e.line, pointHoverBackgroundColor: e.line, pointHoverBorderColor: textColor,
        clip: ANA_CLIP, pointRadius: showPts ? 2 : 0, pointHoverRadius: 6, pointHitRadius: 8
      });
      const inWin = p => p.x >= xMin && p.x <= xMax;
      const ms = e.claimSeries.milestones.filter(inWin);
      if (anaPrefs.milestones && ms.length) datasets.push({
        kind: 'milestone', player: e.username, label: `${e.username} (milestones)`, data: ms, showLine: false, order: 0,
        borderColor: e.line, backgroundColor: e.line, pointBackgroundColor: e.line, pointBorderColor: textColor, pointBorderWidth: 2,
        clip: ANA_CLIP, pointRadius: 6, pointHoverRadius: 8, pointHitRadius: 10
      });
    }
  });

  if (!opts.viewOnly) { // chips + claim lists don't depend on the visible window, so skip them while cropping
    renderCompareChips(entries);
    renderClaimsPanel(entries);
  }
  renderAnaInfo(shown);
  syncAnaControls();

  const emptyEl = document.getElementById('ap-chart-empty');
  if (emptyEl) {
    emptyEl.classList.toggle('hidden', datasets.length > 0);
    emptyEl.textContent = shown.length ? 'No data in this range for the selected mode.' : 'All players are hidden. Click a player chip to show them.';
  }

  if (!apChartInstance) apChartInstance = new Chart(ctx, { type: 'line', data: { datasets }, options: buildAnaChartOptions(), plugins: [anaMilestonePlugin] });
  else apChartInstance.data.datasets = datasets;

  const o = apChartInstance.options;
  const tickColor = cssVar('--text-3', '#888');
  const gridColor = light ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)';
  o.scales.x.min = xMin;
  o.scales.x.max = xMax;
  o.scales.y.beginAtZero = anaPrefs.yZero;
  [o.scales.x, o.scales.y].forEach(s => { s.ticks.color = tickColor; s.grid.color = gridColor; });
  apChartInstance.update(opts.viewOnly ? 'none' : undefined);
  alignAnaSlider();
}

function bindAnaSlider() {
  const slider = document.getElementById('ana-slider');
  if (!slider) return;
  let drag = null;
  slider.addEventListener('pointerdown', e => {
    const h = e.target.closest && e.target.closest('[data-h]');
    if (!h) return;
    e.preventDefault();
    if (slider.setPointerCapture) slider.setPointerCapture(e.pointerId);
    drag = { kind: h.dataset.h, x0: e.clientX, win: { ...anaWin } };
  });
  slider.addEventListener('pointermove', e => {
    if (!drag) return;
    const width = slider.getBoundingClientRect().width || 1, span = anaExtent.max - anaExtent.min;
    const minSpan = Math.max(DAY_MS, span * 0.01), d = ((e.clientX - drag.x0) / width) * span;
    let { min, max } = drag.win;
    if (drag.kind === 'l') min = Math.min(Math.max(anaExtent.min, min + d), max - minSpan);
    else if (drag.kind === 'r') max = Math.max(Math.min(anaExtent.max, max + d), min + minSpan);
    else { const w = max - min; min = Math.min(Math.max(anaExtent.min, min + d), anaExtent.max - w); max = min + w; }
    anaView.min = min; anaView.max = max;
    scheduleAnaView();
  });
  const end = () => { drag = null; };
  slider.addEventListener('pointerup', end);
  slider.addEventListener('pointercancel', end);
}

(function bindAnaControls() {
  const $ = id => document.getElementById(id);
  const resetView = () => { anaView.min = null; anaView.max = null; };
  document.querySelectorAll('#ana-mode button').forEach(b => b.addEventListener('click', () => {
    anaPrefs.mode = b.dataset.mode; resetView(); saveAnaPrefs(); initOrUpdateAnalyticsChart();
  }));
  const dateChange = () => {
    const f = parseDay($('ana-from').value), t = parseDay($('ana-to').value);
    anaView.min = Number.isFinite(f) ? f : null;
    anaView.max = Number.isFinite(t) ? t + DAY_MS - 1 : null;
    scheduleAnaView();
  };
  ['ana-from', 'ana-to'].forEach(id => $(id)?.addEventListener('change', dateChange));
  $('ana-full')?.addEventListener('click', () => { resetView(); scheduleAnaView(); });
  [['ana-late', 'late'], ['ana-ms', 'milestones'], ['ana-yzero', 'yZero']]
    .forEach(([id, k]) => $(id)?.addEventListener('change', e => { anaPrefs[k] = e.target.checked; saveAnaPrefs(); scheduleAnaView(); }));
  $('ana-reset')?.addEventListener('click', () => { anaPrefs = { ...ANA_DEFAULTS }; resetView(); mutedPlayers.clear(); saveAnaPrefs(); initOrUpdateAnalyticsChart(); });
  bindAnaSlider();
  syncAnaControls();
})();
// ==== AP analytics (end) ====


window.startCabinetTour = (force = false) => window.LitHowTo && LitHowTo(force);   // the walk itself is in tours.js

// The archive is large and only the analytics chart needs it, so load it (and build the chart)
// when that section is about to scroll into view rather than during first paint.
let _archiveP = null, _anaObserver = null;
function loadArchive() {
  return _archiveP ||= fetch('ap_history_archive.json')
    .then(r => (r.ok ? r.json() : {}))
    .then(d => { historicalArchiveData = d || {}; return historicalArchiveData; })
    .catch(() => { _archiveP = null; return historicalArchiveData; });
}
function scheduleAnalytics() {
  if (apChartInstance) { initOrUpdateAnalyticsChart(); return; }
  const section = document.getElementById('analytics-section');
  if (!section) return;
  if (_anaObserver) _anaObserver.disconnect();
  if (!('IntersectionObserver' in window)) { loadArchive().then(() => initOrUpdateAnalyticsChart()); return; }
  _anaObserver = new IntersectionObserver((entries, obs) => {
    if (!entries.some(e => e.isIntersecting)) return;
    obs.disconnect();
    loadArchive().then(() => initOrUpdateAnalyticsChart());
  }, { rootMargin: '400px' });
  _anaObserver.observe(section);
}

function renderCabinet(data, softRender = false) {
  if (!softRender) document.title = `LitStats - ${data.username}'s Cabinet`;

  data.gamePercentages = data.gamePercentages || {};
  data.missingAchievements = data.missingAchievements || [];

  const errorBox = document.getElementById('errorBox');
  if (errorBox) {
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
  }

  document.getElementById('p-avatar').src = `https://visage.surgeplay.com/bust/${data.uuid}`;
  document.getElementById('p-avatar').onerror = function() { this.src = `https://vzge.me/bust/${data.uuid}.png`; };

  const helmEl = document.getElementById('p-helm');
  if (helmEl && data.username) { helmEl.style.display = ''; helmEl.src = `https://minotar.net/helm/${encodeURIComponent(data.username)}/100`; }
  const nameEl = document.getElementById('p-name');
  nameEl.textContent = data.username;
  nameEl.dataset.cos = data.uuid || ''; nameEl.setAttribute('data-cos-profile', '');   // supporter look (lit-cosmetics.js)
  nameEl.style.setProperty('color', getRankBaseColourHex(data.rank, data.monthlyRankColor), 'important');

  nameEl.parentNode.querySelectorAll('.guild-tag').forEach(e => e.remove());
  if (data.guildTag && typeof guildTagHTML === 'function') nameEl.insertAdjacentHTML('afterend', guildTagHTML(data.guildTag, data.guildColor));

  const freshEl = document.getElementById('p-fresh');
  if (freshEl) freshEl.innerHTML = LitAPI.fresh(data.fetchedAt);
  wireShare(data.username);

  const rankEl = document.getElementById('p-rank');
  if (data.rank && data.rank !== 'NON') {
    rankEl.innerHTML = formatRankText(data.rank, data.rankPlusColor, data.monthlyRankColor);
    rankEl.style.display = 'inline-block';
  } else {
    rankEl.style.display = 'none';
  }

  const rankPill = document.getElementById('p-top-rank-pill');
  if (data.leaderboardRank) {
    // "AP rank #12" column (label from CSS). Top 3 get gold / silver / bronze, the top 10 the accent.
    const n = data.leaderboardRank;
    rankPill.innerHTML = `<b>#${n}</b>`;
    rankPill.className = 'rank-num-pill ' + (n === 1 ? 'rank-gold' : n === 2 ? 'rank-silver' : n === 3 ? 'rank-bronze' : n <= 10 ? 'rank-top10' : '');
    rankPill.title = `#${n} on the achievement points leaderboard`;
    rankPill.style.display = 'inline-flex';
  } else {
    rankPill.style.display = 'none';
  }

  const isGoldOverride = localStorage.getItem('litstats_gold_ap') === 'true';
  const rewardIconSrc = isGoldOverride ? "img/gold_ingot.png" : "img/diamond.png";

  const ap = data.achievementPoints || data.current_ap || 0;
  const dynamicColor = getApColor(ap);
  const dynamicGlow = dynamicColor.replace('rgb', 'rgba').replace(')', ', 0.35)');
  let displayAp = (ap || 0).toLocaleString();

  document.getElementById('p-ap-container').innerHTML = `
    <div class="ap-stat-pill" style="--ap-color: ${dynamicColor}; --ap-glow: ${dynamicGlow};">
      <div class="ap-stat-pill-inner">
        <img src="${rewardIconSrc}" style="width: 16px; height: 16px; filter: drop-shadow(0 0 4px var(--ap-glow));">
        <span id="p-ap">${displayAp} AP</span>
      </div>
    </div>
  `;

  const standardActiveGames = [
    "Max UHC", "Max Pit", "Max Mega Walls", "Max SkyWars", "Max Blitz",
    "Max Smash Heroes", "Max Bed Wars", "Max Cops and Crims", "Max Quake", "Max Paintball", "Max Arena Brawl",
    "Max SkyBlock", "Max Speed UHC", "Max Warlords", "Max Walls", "Max TNT Games", "Max Arcade",
    "Max Murder Mystery", "Max VampireZ", "Max TKR", "Max Wool Games", "Max Duels", "Max Build Battle"
  ];

  const userMaxes = data.maxGames || [];
  const activeStandardMaxed = standardActiveGames.filter(g => userMaxes.includes(g));
  const seasonalEvents = ["Max Summer", "Max Christmas", "Max Easter", "Max Halloween"];
  const hasMaxedAllSeasonals = seasonalEvents.every(s => userMaxes.includes(s)) || userMaxes.includes("Max Seasonal");

  const totalMaxedCount = activeStandardMaxed.length + (hasMaxedAllSeasonals ? 1 : 0);
  const TOTAL_STANDARD_GAMES = 23;

  document.getElementById('p-max-count').innerHTML = `<b>${totalMaxedCount}</b><span class="chip-of">/ ${TOTAL_STANDARD_GAMES}</span>`;

  globalPlayerData = data;
  updateProgressDisplay();

  const cabinetGrid = document.getElementById('cabinet-grid');
  let html = '';

  trophyStructure.forEach(tier => {
    const badgeRowClass = `badge-row count-${tier.games.length}`;
    html += `<div class="tier-group ${tier.classes} ${tier.isLegacy ? 'legacy' : ''}">`;
    html += `<div class="tier-header"><span class="tier-label">${tier.name}</span></div>`;
    html += `<div class="${badgeRowClass}">`;

    tier.games.forEach(game => {
      const isAchieved = userMaxes.includes(game);
      const statusClass = isAchieved ? 'achieved' : 'unachieved';
      let cleanGameName = game.replace('Max ', '');
      let tooltip = cleanGameName;
      let innerHtml = '';
      let apLeftHtml = '';

      if (!isAchieved) {
        const percent = data.gamePercentages?.[game] || 0;
        let color = 'var(--accent)';
        innerHtml = `<div class="slot-progress"><div class="slot-fill" style="width: ${percent}%; background-color: ${color};"></div></div>`;

        const gTotals = data.gameTotals?.[cleanGameName];
        if (gTotals && gTotals.possibleAP > 0) {
          const apLeft = Math.max(0, gTotals.possibleAP - gTotals.unlockedAP);
          apLeftHtml = `<span class="badge-ap-left">${apLeft.toLocaleString()} AP</span>`;
          tooltip = `${cleanGameName} - ${apLeft.toLocaleString()} AP Left (${Number(percent).toFixed(1)}%)`;
        } else {
          tooltip = `${cleanGameName} - ${Number(percent).toFixed(1)}% Complete`;
        }
      }

      html += `
        <div class="game-badge ${statusClass}" title="${tooltip}">
          <div class="img-wrapper"><img src="${getGameIconUrl(cleanGameName)}" onerror="this.style.display='none'"></div>
          <span>${cleanGameName}</span>
          ${apLeftHtml}
          ${innerHtml}
        </div>
      `;
    });
    html += `</div></div>`;
  });

  cabinetGrid.innerHTML = html;

  if (data.missingAchievements && !softRender) {
    populateFilters();
    renderDashboard();
  }

  scheduleAnalytics();
  document.getElementById('cabinet-content').classList.remove('hidden');

  setTimeout(() => {
    startCabinetTour(false);
  }, 600);
}

async function initCabinet(explicitLookupId) {
  const urlParams = new URLSearchParams(window.location.search);
  let lookupId = explicitLookupId || urlParams.get('player') || urlParams.get('uuid');

  // No player in the URL: fall back to this tab's active search, then the site-wide pin
  if (!lookupId) {
    let fallback = null;
    try { fallback = sessionStorage.getItem('active_player_session') || localStorage.getItem('litstats_pinnedPlayer'); } catch (e) {}
    if (fallback) {
      lookupId = fallback;
      const topInput = document.getElementById('top-search-input');
      if (topInput) topInput.value = fallback;
      window.history.replaceState(null, '', `${window.location.pathname}?player=${encodeURIComponent(fallback)}`);
    }
  }

  const errorBox = document.getElementById('errorBox');
  if (errorBox) {
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
  }

  if (!lookupId) {
    if (typeof window.hideLoader === 'function') window.hideLoader();
    if (errorBox) {
      errorBox.textContent = "Please enter a username above to load achievements.";
      errorBox.classList.remove('hidden');
    }
    return;
  }

  // Start the leaderboard fetch now so it overlaps the player lookups below.
  const huntersP = fetch('ap_hunters_data.json').then(r => (r.ok ? r.json() : null)).catch(() => null);

  // No full-screen overlay: the page shows at once with the name and placeholder blocks; only the data areas wait.
  const content = document.getElementById('cabinet-content');
  const firstLoad = !globalPlayerData;
  if (content) {
    content.classList.remove('hidden'); content.classList.add('is-loading'); content.setAttribute('aria-busy', 'true');
    if (firstLoad) {
      const nm = document.getElementById('p-name'); if (nm) nm.textContent = lookupId;
      const av = document.getElementById('p-avatar'); if (av) av.src = `https://visage.surgeplay.com/bust/${encodeURIComponent(lookupId)}`;
      document.title = `LitStats - ${lookupId}'s Cabinet`;
    }
  }

  try {
    // one request: the API resolves names itself (memory -> Redis -> Mojang -> playerdb)
    const data = await LitAPI.player(lookupId);

    try {
      const huntersData = await huntersP;
      if (huntersData && huntersData.country_leaderboard) {
        const allPlayers = [];
        huntersData.country_leaderboard.forEach(c => allPlayers.push(...c.top_players));
        allPlayers.sort((a, b) => b.current_ap - a.current_ap);
        const uname = (data.username || '').toLowerCase();
        const hunterIndex = allPlayers.findIndex(h => h.uuid === data.uuid || (h.username || '').toLowerCase() === uname);
        if (hunterIndex !== -1 && hunterIndex < 200) {
          data.leaderboardRank = hunterIndex + 1;
          data.country = allPlayers[hunterIndex].country || data.country;
        }
      }
    } catch (err) {
      console.log("Could not load hunters data");
    }

    renderCabinet(data);

  } catch (err) {
    if (content && firstLoad) content.classList.add('hidden');      // nothing real to show yet
    if (errorBox) {
      const msg = err.message || "Couldn't load this player's achievements.";
      errorBox.innerHTML = `<span>${String(msg).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</span><button type="button" class="settings-btn" onclick="location.reload()">Try again</button>`;
      errorBox.classList.remove('hidden');
    }
  } finally {
    if (content) { content.classList.remove('is-loading'); content.removeAttribute('aria-busy'); }
    if (typeof window.hideLoader === 'function') window.hideLoader();
  }
}

let _wasMobile = window.innerWidth <= 800, _resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(() => {
    const m = window.innerWidth <= 800;
    if (m === _wasMobile) return;          // layout is CSS-driven; only labels differ across the breakpoint
    _wasMobile = m;
    if (globalPlayerData) { populateFilters(); renderDashboard(); }
  }, 150);
});

document.addEventListener("DOMContentLoaded", () => {
  loadPinnedPlayer();
  if(isShowCompleted) {
      const btn = document.getElementById('toggle-completed-btn');
      if (btn) btn.classList.add('active');
  }

  const collapsibleSections = ['col-tiered-wrapper', 'col-challenge-wrapper', 'history-column-wrapper', 'overview-grid-wrapper', 'analytics-content-wrapper', 'incomplete-filters-wrapper'];

  collapsibleSections.forEach(id => {
    if (localStorage.getItem('litstats_collapse_' + id) === 'true') {
      document.getElementById(id)?.classList.add('hidden');
      const wrapper = document.getElementById(id);
      if (wrapper && id === 'incomplete-filters-wrapper') {
        document.getElementById('dynamic-dash-title')?.classList.add('collapsed-section');
      } else if (wrapper && wrapper.previousElementSibling) {
        wrapper.previousElementSibling.classList.add('collapsed-section');
      }
    }
  });

  applyDensity();
  updateLayoutHint();
  syncDashLayout();
  if (document.getElementById('excludeComp')) document.getElementById('excludeComp').checked = isCompExcluded;
  if (document.getElementById('multiSelectToggle')) document.getElementById('multiSelectToggle').checked = isMultiSelect;
  if (document.getElementById('multiExcludeToggle')) document.getElementById('multiExcludeToggle').checked = isMultiExclude;
  if (document.getElementById('highestTierToggle')) document.getElementById('highestTierToggle').checked = isHighestTierOnly;
  if (document.getElementById('hideHistoryToggle')) document.getElementById('hideHistoryToggle').checked = isHistoryHidden;
  if (document.getElementById('hideMaxesToggle')) document.getElementById('hideMaxesToggle').checked = isMaxesHidden;
  if (document.getElementById('goldApToggle')) document.getElementById('goldApToggle').checked = isGoldApEnabled;

  if (document.getElementById('showSecretToggle')) document.getElementById('showSecretToggle').checked = showSecretTags;
  if (document.getElementById('showBrokenToggle')) document.getElementById('showBrokenToggle').checked = showBrokenTags;

  if (isHistoryHidden) {
    document.getElementById('history-column-wrapper').style.display = 'none';
  }
  if (isMaxesHidden) {
    document.getElementById('maxed-column').style.display = 'none';
  }

  initCabinet();
});

if (document.getElementById('showCompletedToggle')) document.getElementById('showCompletedToggle').checked = isShowCompleted;

// ==== Live item prices (start) ====
// PRICE_DB (tips.js) lists the items each achievement needs. Prices come from the public Bazaar endpoint (instant-buy price)
// and a public lowest-BIN feed for Auction House items. Full sets add up the pieces; "options" entries use the cheapest option.
const PRICE_URLS = {
  bazaar: 'https://api.hypixel.net/v2/skyblock/bazaar',
  bins: ['https://moulberry.codes/lowestbin.json', 'https://lb.tricked.pro/lowestbins'],
  items: 'https://api.hypixel.net/v2/resources/skyblock/items'
};
const PRICE_TTL = 5 * 60 * 1000;
let priceVersion = 0;   // bumped whenever prices change so cached tags are rebuilt
let priceState = { bazaar: null, bins: null, nameToId: null, at: 0, loading: false };

const normTitle = t => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
const PRICE_INDEX = (() => {
  const idx = {};
  if (typeof PRICE_DB !== 'undefined') Object.keys(PRICE_DB).forEach(k => { idx[normTitle(k)] = PRICE_DB[k]; });
  return idx;
})();

function fmtCoinsShort(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(n));
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  return res.json();
}

function allPriceItems() {
  const out = [];
  Object.values(PRICE_INDEX).forEach(e => (e.options || [{ items: e.items }]).forEach(o => out.push(...o.items)));
  return out;
}

async function loadPrices() {
  if (priceState.loading || (priceState.bazaar && Date.now() - priceState.at < PRICE_TTL)) return;
  priceState.loading = true;
  const next = { ...priceState, loading: false, at: Date.now() };
  try { const j = await fetchJson(PRICE_URLS.bazaar); if (j.success) next.bazaar = j.products; } catch (e) { console.warn('[prices] bazaar failed', e); }
  for (const url of PRICE_URLS.bins) {
    try { next.bins = await fetchJson(url); break; } catch (e) { console.warn('[prices] lowest BIN failed', url, e); }
  }
  priceState = next;
  // Anything the guessed IDs missed is looked up by name once.
  const unresolved = allPriceItems().filter(it => it.name && it.fixed === undefined && !rawUnitPrice(it.id));
  if (unresolved.length && !priceState.nameToId) {
    try {
      const j = await fetchJson(PRICE_URLS.items);
      const map = {};
      (j.items || []).forEach(it => { if (it.name && !(it.name.toLowerCase() in map)) map[it.name.toLowerCase()] = it.id; });
      priceState.nameToId = map;
    } catch (e) { console.warn('[prices] item list failed', e); }
  }
  const still = allPriceItems().filter(it => !unitPrice(it)).map(it => it.name || it.id);
  if (still.length) console.info('[prices] no price found for:', [...new Set(still)].join(', '));
  priceVersion++;
  if (typeof renderDashboard === 'function' && globalPlayerData) renderDashboard();
}

function rawUnitPrice(id) {
  if (!id) return null;
  const bz = priceState.bazaar && priceState.bazaar[id] && priceState.bazaar[id].quick_status && priceState.bazaar[id].quick_status.buyPrice;
  if (bz >= 1) return { price: bz, src: 'Bazaar' };   // under 1 coin = nobody really selling (e.g. 0.2 for Infinite Quiver VI)
  const bin = priceState.bins && priceState.bins[id];
  if (bin) return { price: bin, src: 'AH' };
  return null;
}
function unitPrice(item) {
  if (item.fixed !== undefined) return { price: item.fixed, src: 'Fixed' };
  return rawUnitPrice(item.id) || (item.name && priceState.nameToId ? rawUnitPrice(priceState.nameToId[item.name.toLowerCase()]) : null);
}

function hasPriceEntry(game, title) {
  return String(game).replace('Max ', '') === 'SkyBlock' && !!PRICE_INDEX[normTitle(title)];
}

// Every option with its pieces and prices (null price = not found), plus which option is cheapest.
function priceBreakdown(game, title) {
  if (String(game).replace('Max ', '') !== 'SkyBlock') return null;
  const entry = PRICE_INDEX[normTitle(title)];
  if (!entry) return null;
  const options = (entry.options || [{ label: null, items: entry.items }]).map(opt => {
    const pieces = opt.items.map(it => { const p = unitPrice(it), q = it.qty || 1; return { name: it.name, qty: q, price: p ? p.price * q : null, src: p ? p.src : null }; });
    const complete = pieces.every(x => x.price !== null);
    return { label: opt.label, pieces, complete, total: complete ? pieces.reduce((a, x) => a + x.price, 0) : null };
  });
  const done = options.filter(o => o.complete);
  const best = done.length ? done.reduce((a, o) => (o.total < a.total ? o : a)) : null;
  return { options, best };
}

// -> { total, tagHtml } or null (not a priced achievement, not loaded yet, or a piece has no price)
function livePriceFor(game, title) {
  const info = priceBreakdown(game, title);
  if (!info) return null;
  if (Date.now() - priceState.at > PRICE_TTL) loadPrices();
  if (!priceState.at || !info.best) return null;
  const srcs = new Set(info.best.pieces.map(x => x.src).filter(s => s !== 'Fixed'));
  const srcLabel = srcs.size > 1 ? 'AH+BZ' : srcs.has('AH') ? 'AH' : srcs.has('Bazaar') ? 'BZ' : 'NPC';
  const safeTitle = String(title).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const tagHtml = `<span class="sleek-tag price-tag" data-price-game="${String(game).replace(/"/g, '')}" data-price-title="${safeTitle}"><span class="pt-src">${srcLabel}</span><span class="pt-sep"></span><span class="pt-val">${fmtCoinsShort(info.best.total)} Coins</span></span>`;
  return { total: info.best.total, tagHtml };
}

// ---- hover breakdown ----
function priceTooltipHtml(game, title) {
  const info = priceBreakdown(game, title);
  if (!info) return '';
  const multi = info.options.length > 1;
  const blocks = info.options.map(o => {
    const rows = o.pieces.map(x => `<div class="pp-row"><span class="pp-name">${x.qty > 1 ? x.qty + '× ' : ''}${escHtml(x.name)}</span>` +
      (x.price === null ? `<span class="pp-none">no price</span>` : `<span class="pp-badge">${x.src === 'AH' ? 'AH' : x.src === 'Fixed' ? 'FEE' : 'BZ'}</span><span class="pp-price">${Math.round(x.price).toLocaleString()}</span>`) + `</div>`).join('');
    const isBest = multi && info.best === o;
    const head = multi ? `<div class="pp-head${isBest ? ' pp-best' : ''}">${escHtml(o.label)}${isBest ? '<span>Cheapest</span>' : ''}</div>` : '';
    const total = o.pieces.length > 1 && o.complete ? `<div class="pp-row pp-total"><span class="pp-name">Total</span><span class="pp-price">${Math.round(o.total).toLocaleString()}</span></div>` : '';
    return `<div class="pp-block">${head}${rows}${total}</div>`;
  }).join('');
  const mins = Math.max(0, Math.round((Date.now() - priceState.at) / 60000));
  return `${blocks}<div class="pp-foot">BZ = Bazaar instant-buy, AH = lowest BIN, FEE = fixed cost. Updated ${mins < 1 ? 'just now' : mins + 'm ago'}</div>`;
}

// Cheapest path to owning 19 Quake guns (Weapon Arsenal): greedily buy the currently-cheapest missing gun,
// adding its parts to the pool each round so shared parts are never paid for twice. Returns the running cost.
function arsenalReach19() {
  const acquired = new Set(getPathValue(globalPlayerData, QK_PKG) || []);
  const has = ([id, price]) => price === 0 || acquired.has(id);   // free default parts (yellow laser) always count as owned
  const guns = Object.entries(QUAKE_GUNS).map(([name, parts]) => ({ name, parts }));
  const owned = guns.filter(g => g.parts.every(has)).map(g => g.name);   // guns you actually own every part of
  const ownedCount = owned.length;
  // Cheapest path to OWN 19 guns: greedily buy the currently-cheapest unowned gun, banking its parts so shared parts are
  // paid once. This is a simulation for the cost only; it NEVER grows ownedCount (a gun you can afford is not one you own).
  const pool = guns.filter(g => !g.parts.every(has));
  const buy = []; let cost = 0, n = ownedCount;
  while (n < 19 && pool.length) {
    pool.forEach(g => { g._c = g.parts.filter(p => !has(p)).reduce((s, p) => s + p[1], 0); });
    pool.sort((a, b) => a._c - b._c);
    const g = pool.shift();
    g.parts.forEach(([id]) => acquired.add(id));
    cost += g._c; buy.push({ name: g.name, cost: g._c }); n++;
  }
  return { owned, ownedCount, cost, buy, reached: ownedCount >= 19, total: guns.length };
}

// Weapon Arsenal hover: the cheapest guns to buy to reach 19 owned, with the running total.
function weaponArsenalTooltipHtml() {
  const obtained = isTagObtained('[Quake] Weapon Arsenal');
  const r = arsenalReach19();
  const cap = (arr, n) => arr.length > n ? arr.slice(0, n).concat(`+${arr.length - n} more`) : arr;
  const ownedRows = r.ownedCount
    ? cap(r.owned, 12).map(x => `<div class="pp-row"><span class="pp-name">${escHtml(x)}</span>${/^\+/.test(x) ? '' : '<span class="pp-badge">owned</span>'}</div>`).join('')
    : `<div class="pp-row"><span class="pp-name" style="opacity:.6">none owned yet</span></div>`;
  const ownedBlock = `<div class="pp-block"><div class="pp-head">You own ${r.ownedCount} / ${r.total} guns (can win with these)</div>${ownedRows}</div>`;
  if (r.reached || obtained) return `${ownedBlock}<div class="pp-foot">${obtained ? 'Obtained' : 'Enough guns owned, now win a game with 19 of them'}</div>`;
  const buyRows = cap(r.buy, 10).map(m => typeof m === 'string'
    ? `<div class="pp-row"><span class="pp-name" style="opacity:.6">${m}</span></div>`
    : `<div class="pp-row"><span class="pp-name">${escHtml(m.name)}</span><span class="pp-price">${m.cost.toLocaleString()}</span></div>`).join('');
  const total = `<div class="pp-row pp-total"><span class="pp-name">To 19 guns</span><span class="pp-price">${r.cost.toLocaleString()}</span></div>`;
  return `${ownedBlock}<div class="pp-block"><div class="pp-head">Cheapest guns to buy</div>${buyRows}${total}</div><div class="pp-foot">Prices skip parts you already own</div>`;
}

// Breakdown for a multi-part cost (owned parts dimmed with an "owned" badge, then the remaining total + a minimal note).
function multiCostTooltipHtml(key) {
  const mc = MULTI_COST[key]; if (!mc) return '';
  const obtained = isTagObtained(key);
  const owned = new Set(getPathValue(globalPlayerData, mc.pkg) || []);
  let remaining = 0, missing = 0;
  const unownedParts = [], ownedParts = [];
  mc.parts.forEach(([name, id, price]) => { if (owned.has(id)) ownedParts.push({ name, price }); else { remaining += price; missing++; unownedParts.push({ name, price }); } });
  const rows = ppItemRowsHtml(unownedParts, ownedParts, 40);
  const total = (!obtained && missing) ? `<div class="pp-row pp-total"><span class="pp-name">Remaining</span><span class="pp-price">${remaining.toLocaleString()}</span></div>` : '';
  const foot = missing ? `Missing ${missing} piece${missing === 1 ? '' : 's'}` : (obtained ? 'Obtained' : 'All parts owned');
  return `<div class="pp-block">${rows}${total}</div><div class="pp-foot">${foot}</div>`;
}

// Tooltip rows for an item list: still-to-buy items first (cheapest first), then owned items (cheapest first) with an
// "owned" badge. Mythic Favor prices sort after coin prices within their group.
function ppItemRowsHtml(unowned, owned, cap, unit) {   // unit: currency name for plain numbers (e.g. 'Renown'); coins when absent
  const priceOf = x => x.favor ? `${x.favor} Mythic Favor` : x.req ? x.req : (typeof x.price === 'number' ? x.price.toLocaleString() + (unit ? ' ' + unit : '') : '');
  const sortKey = x => x.req ? 2e12 : x.favor ? 1e12 + x.favor : (x.price || 0);
  const byPrice = (a, b) => sortKey(a) - sortKey(b);
  const items = [...unowned.slice().sort(byPrice).map(x => ({ x, has: false })), ...owned.slice().sort(byPrice).map(x => ({ x, has: true }))];
  const row = ({ x, has }) => `<div class="pp-row"${has ? ' style="opacity:.5"' : ''}><span class="pp-name">${escHtml(x.name)}</span>${has ? '<span class="pp-badge">owned</span>' : ''}<span class="pp-price">${priceOf(x)}</span></div>`;
  const shown = items.slice(0, cap).map(row).join('');
  const more = items.length > cap ? `<div class="pp-row" style="opacity:.55"><span class="pp-name">+${items.length - cap} more</span><span class="pp-price"></span></div>` : '';
  return shown + more;
}

function dynamicCostTooltipHtml(key) {
  const r = runDynamicCost(key, globalPlayerData); if (!r) return '';
  const obtained = isTagObtained(key);
  // Still-to-buy rows are always shown; the aggregate "Remaining" total is suppressed once fully obtained
  // (a tiered achievement with tiers left is not obtained, see isTagObtained).
  const unowned = r.rows || [], owned = r.ownedRows || [];
  if (!unowned.length && !owned.length) return `<div class="pp-foot">${escHtml(obtained ? 'Obtained' : (r.note || (r.done ? 'Done' : '')))}</div>`;
  const rows = ppItemRowsHtml(unowned, owned, 30, r.unit);
  const total = (!obtained && r.remaining > 0) ? `<div class="pp-row pp-total"><span class="pp-name">Remaining</span><span class="pp-price">${r.remaining.toLocaleString()}${r.unit ? ' ' + r.unit : ''}</span></div>` : '';
  return `<div class="pp-block">${rows}${total}</div><div class="pp-foot">${escHtml(obtained ? (r.done ? 'Obtained' : (r.note || 'Obtained')) : (r.note || ''))}</div>`;
}

(function setupPriceTooltip() {
  if (typeof document === 'undefined') return;
  let tip = null, current = null;
  const hide = () => { if (tip) tip.style.display = 'none'; current = null; };
  const show = el => {
    const html = el.dataset.arsenal ? weaponArsenalTooltipHtml() : el.dataset.multicost ? multiCostTooltipHtml(el.dataset.multicost) : el.dataset.dyncost ? dynamicCostTooltipHtml(el.dataset.dyncost) : priceTooltipHtml(el.dataset.priceGame, el.dataset.priceTitle);
    if (!html) return hide();
    if (!tip) { tip = document.createElement('div'); tip.id = 'price-tooltip'; document.body.appendChild(tip); }
    tip.innerHTML = html;
    tip.style.display = 'block';
    const r = el.getBoundingClientRect(), tr = tip.getBoundingClientRect();
    let left = Math.min(Math.max(8, r.left), window.innerWidth - tr.width - 8);
    let top = r.bottom + 8;
    if (top + tr.height > window.innerHeight - 8) top = Math.max(8, r.top - tr.height - 8);
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
    current = el;
  };
  document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('.price-tag'); if (el && el !== current) show(el); });
  document.addEventListener('mouseout', e => { const el = e.target.closest && e.target.closest('.price-tag'); if (el && !el.contains(e.relatedTarget)) hide(); });
  document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('.price-tag'); if (el) { current === el ? hide() : show(el); } else hide(); });   // tap on touch screens
  window.addEventListener('scroll', hide, true);
})();
// ==== Live item prices (end) ====

// Share button: copies litstats.com/p/<name>. In Discord, X, WhatsApp etc. that link unfurls into the player's stats card
// (api/card.js); people who click it land on this cabinet.
function wireShare(name) {
  const btn = document.getElementById('p-share');
  if (!btn || !/^[A-Za-z0-9_]{1,16}$/.test(name || '')) return;
  btn.hidden = false;
  btn.onclick = async () => {
    const link = 'https://litstats.com/p/' + name;
    let ok = false;
    try { await navigator.clipboard.writeText(link); ok = true; } catch (e) {
      const ta = Object.assign(document.createElement('textarea'), { value: link }); ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove();
    }
    const label = btn.querySelector('span');
    label.textContent = ok ? 'Link copied' : link;
    btn.classList.toggle('copied', ok);
    if (ok && window.LitSFX) window.LitSFX.play('click');
    clearTimeout(btn._t); btn._t = setTimeout(() => { label.textContent = 'Share'; btn.classList.remove('copied'); }, 2200);
  };
}

// Small screens: Cards / Compact / List move up beside the "Games" title (saves a whole row); back on wider screens.
(function placeViewSwitch() {
  const mq = window.matchMedia('(max-width: 800px)');
  const place = () => {
    const sw = document.getElementById('view-switch'), box = document.getElementById('dynamic-dash-box');
    const home = document.querySelector('#dashboard-column .header-controls');
    if (!sw || !box || !home) return;
    if (mq.matches) { if (sw.parentElement !== box) box.appendChild(sw); box.classList.add('has-view-switch'); }
    else { if (sw.parentElement !== home) home.prepend(sw); box.classList.remove('has-view-switch'); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', place); else place();
  mq.addEventListener ? mq.addEventListener('change', place) : mq.addListener(place);
})();


// Headers that open and close sections are role="button": make Enter and Space work like a click.
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if ((e.key === 'Enter' || e.key === ' ') && t && t.matches && t.matches('[role="button"][tabindex]') && t.tagName !== 'BUTTON') { e.preventDefault(); t.click(); }
});
// The View menu closes when you click elsewhere; it is marked when a view option is on.
document.addEventListener('click', (e) => { const m = document.getElementById('view-menu'); if (m && m.open && !m.contains(e.target)) m.open = false; });
function syncViewMenu() { const m = document.getElementById('view-menu'); if (m) m.classList.toggle('has-active', !!m.querySelector('.view-menu-pop .active')); }
new MutationObserver(syncViewMenu).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });
document.addEventListener('DOMContentLoaded', () => {
  syncViewMenu();
  // collapsed sections restored from the last visit: report them as collapsed
  document.querySelectorAll('[role="button"][aria-expanded][onclick*="toggleSection"]').forEach(hd => {
    const id = (hd.getAttribute('onclick').match(/toggleSection\('([^']+)'/) || [])[1];
    const w = id && document.getElementById(id); if (w) hd.setAttribute('aria-expanded', String(!w.classList.contains('hidden')));
  });
});