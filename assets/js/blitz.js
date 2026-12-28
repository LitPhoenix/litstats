// Pin button + chip: loads the shared pin.js that sits next to this file (skipped if the page already includes it)
(function () {
  if (window.LitPin || document.querySelector('script[src*="pin.js"]')) return;
  const s = document.createElement('script');
  const base = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : 'assets/js/';
  s.src = base + 'pin.js';
  s.dataset.anchor = '#blitz-player-search';
  s.dataset.redirect = 'false';   // this file already auto-loads the player below
  document.head.appendChild(s);
})();

const chestMap = [
    {id:'saddle', name:'Horsetamer', lore:'It\'s a real horse I ride'}, {id:'arrow', name:'Ranger', lore:'Gone beyond the wall'}, {id:'bow', name:'Archer', lore:'Ranged attacks.'}, {id:'iron_boots', name:'Astronaut', lore:'One mini step for man.'},
    {id:'witch_spawn_egg', name:'Troll', lore:'Trololololol.'}, {id:'cooked_beef', name:'MeatMaster', lore:'Harvset those mobs!'}, {id:'iron_hoe', name:'Reaper', lore:'Lurking in the darkness'},
    {id:'player_head', name:'Shark', customImg:'img/blitz/shark.png', scale: 0.75, lore:'*Jaws theme plays*'}, {id:'flint_and_steel', name:'RedDragon', lore:'You saw it here first'},
    {id:'potion', name:'Toxicologist', customImg:'img/blitz/items/Splash_Potion_of_Poison.png', stack: 2, lore:'Make them taste their own medicine'}, {id:'chest', name:'Donkeytamer', customImg:'img/blitz/chest.png', lore:'The finest loot'},
    {id:'wooden_sword', name:'Rogue', lore:'Sneak attack!'}, {id:'potion', name:'Warlock', customImg:'img/blitz/items/Splash_Potion_of_Harming.png', lore:'Draining is existence.'}, {id:'slime_ball', name:'Slimey Slime', lore:'It\'s kinda Slimey'},
    {id:'ghast_spawn_egg',name:'Jockey', lore:'Spawn a friend, to fight a foe!'}, {id:'golden_apple', name:'Golem', lore:'May the ancient rise again'}, {id:'oak_boat', name:'Viking', lore:'Fear my axe.'}, {id:'iron_pickaxe', name:'Speleologist', lore:'It means you like caves'},
    {id:'wither_skeleton_skull',name:'Shadow Knight',customImg:'img/blitz/wither_skeleton_skull.png', scale: 0.75, lore:'I\'m not batman.'}, {id:'cake', name:'Baker', lore:'Mmm, food!'},
    {id:'golden_sword', name:'Knight', lore:'Keep fighting!'}, {id:'cooked_porkchop', name:'Pigman', lore:'Bacon from Hell.'}, {id:'potion', name:'Guardian', customImg:'img/blitz/items/Potion_of_Fire_Resistance.png', lore:'Guarding for eternity!'},
    {id:'feather', name:'Phoenix', lore:'Reborn from the ashes'}, {id:'iron_chestplate', name:'Paladin', lore:'Justice.'}, {id:'rotten_flesh', name:'Necromancer', lore:'Living dead mobs'},
    {id:'potion', name:'Scout', customImg:'img/blitz/items/Potion_of_Swiftness.png', stack: 2, lore:'Keep running!'}, {id:'grass', name:'Hunter', customImg:'img/blitz/items/Grass.png', lore:'Chase down your prey!'}, {id:'stone_sword', name:'Warrior', lore:'Pure combat'},
    {id:'minecart', name:'Hype Train', lore:'Can\'t stop this!'}, {id:'fishing_rod', name:'Fisherman', lore:'Here - fishy fishy.'}, {id:'milk_bucket', name:'Milkman', lore:'Hits the spot!'},
    {id:'cactus', name:'Florist', customImg:'img/blitz/cactus.png', lore:'Every rose has its thorn'}, {id:'diamond_boots', name:'Diver', lore:'Dive deep into Blitz.'}, {id:'spider_spawn_egg', name:'Arachnologist'},
    {id:'blaze_rod', name:'Blaze', lore:'Burn, baby burn.'}, {id:'bone', name:'Wolftamer', lore:'Howl at the moon!'}, {id:'experience_bottle', name:'Tim', stack: 3, lore:'The Enchanter'},
    {id:'snowball', name:'Snowman', lore:'Full of festive spirit'}, {id:'stick', name:'Rambo', lore:'Blood. Sweat. Tears.'}, {id:'egg', name:'Farmer', lore:'Me chicken be layin\' eggs'}, {id:'leather_chestplate', name:'Armorer', customImg:'img/blitz/leather_armor/armorer_leather_chestplate.png', lore:'Not quite a bodyguard'},
    {id:'tnt', name:'Creepertamer', customImg:'img/blitz/tnt.png', lore:'Explosions are tasty'}, null,
];

const RANDOM_IDS = ['saddle','arrow','bow','iron_boots','witch_spawn_egg','cooked_beef','iron_hoe','flint_and_steel','potion','wooden_sword','slime_ball','golden_apple','oak_boat','iron_pickaxe','cake','golden_sword','cooked_porkchop','feather','iron_chestplate','rotten_flesh','grass','stone_sword','minecart','fishing_rod','milk_bucket','diamond_boots','spider_spawn_egg','blaze_rod','bone','experience_bottle','snowball','stick','egg','leather_chestplate','tnt'];
const NUM_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "P2"];

let rndIdx=0, rndTimer=null;
let activeKitName=null, currentLevelIndex=9;

function normalizeKey(str) {
    return (str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeKitMap(obj) {
    if (!obj || typeof obj !== 'object') return {};
    const normalized = {};
    for (const [key, val] of Object.entries(obj)) {
        normalized[normalizeKey(key)] = val;
    }
    return normalized;
}

function getBlitzAssetUrl(it) {
    if (!it) return '';
    if (it.customImg) return it.customImg;
    const id = (it.id || '').toLowerCase();

    if (id === 'potion' || id.includes('potion')) {
        const nameLower = (it.name || '').toLowerCase();
        const isSplash = id === 'splash_potion' || nameLower.startsWith('splash');
        if (nameLower.includes('health boost') || nameLower.includes('fire resistance') || nameLower.includes('absorption')) {
            return isSplash ? 'img/blitz/items/Splash_Potion_of_Fire_Resistance.png' : 'img/blitz/items/Potion_of_Fire_Resistance.png';
        }
        if (nameLower.includes('of harming')) return 'img/blitz/items/Splash_Potion_of_Harming.png';
        if (nameLower.includes('of wither') || nameLower.includes('weakness')) return 'img/blitz/items/Splash_Potion_of_Weakness.png';
        if (nameLower.includes('strength')) return 'img/blitz/items/Splash_Potion_of_Strength.png';
        if (nameLower.includes('healing')) return 'img/blitz/items/Splash_Potion_of_Healing.png';
        if (nameLower.includes('milk') || nameLower.includes('slowness') || nameLower.includes('hunger')) return 'img/blitz/items/Splash_Potion_of_Slowness.png';
        if (nameLower.includes('invisibility')) return 'img/blitz/items/Splash_Potion_of_Invisibility.png';
        if (nameLower.includes('potion of speed')) return 'img/blitz/items/Potion_of_Swiftness.png';
        if (nameLower.includes('speed') || nameLower.includes('swiftness')) return 'img/blitz/items/Splash_Potion_of_Swiftness.png';
        if (nameLower.includes('regeneration')) return 'img/blitz/items/Splash_Potion_of_Regeneration.png';
        if (nameLower.includes('poison')) return 'img/blitz/items/Splash_Potion_of_Poison.png';
        if (nameLower.includes('resistance')) return 'img/blitz/items/Potion_of_Resistance.png';
        if (nameLower === 'scout') return 'img/blitz/items/Potion_of_Swiftness.png';
    }

    if (id === 'player_head' || id === 'shark' || (it.name && it.name.toLowerCase() === 'shark head')) return 'img/blitz/shark.png';
    if (id === 'wither_skeleton_skull') return 'img/blitz/wither_skeleton_skull.png';
    if (id === 'leather_chestplate' && it.name && it.name.toLowerCase() === 'armorer') return 'img/blitz/leather_armor/armorer_leather_chestplate.png';
    if (id === 'tall_grass' || id === 'grass' || id === 'short_grass') return 'img/blitz/items/Grass.png';

    return `img/blitz/items/${id}.png`;
}

// getPlusColourHex comes from global.js (theme-aware Minecraft colours, readable on every theme)

function getRankBaseColourHex(rank, monthlyRankColor) {
    if (!rank || rank === 'NON') return '#AAAAAA';
    const clean = rank.replace(/\[|\]/g, '');
    if (clean.includes('++')) return monthlyRankColor === 'AQUA' ? '#55FFFF' : '#FFAA00';
    if (clean === 'MOJANG' || clean === 'EVENTS') return '#FFAA00';
    if (clean.includes('MVP')) return '#55FFFF';
    if (clean.includes('VIP')) return '#55FF55';
    if (clean.includes('YOUTUBE') || clean === 'STAFF') return '#FF5555';
    if (clean.includes('PIG')) return '#FF55FF';
    return '#AAAAAA';
}

function formatRankHtml(rank, plusColour, monthlyRankColor) {
    if (!rank || rank === 'NON') return '';
    const plusHex = getPlusColourHex(plusColour);
    const cleanRank = rank.replace(/\[|\]/g, '');
    const baseColor = getRankBaseColourHex(rank, monthlyRankColor);

    let formatted = cleanRank;
    if (cleanRank.includes('++')) formatted = `MVP${plusSpan(plusColour, '++')}`;
    else if (cleanRank.includes('+')) formatted = `${cleanRank.split('+')[0]}${plusSpan(plusColour, '+')}`;

    return `<span style="color:${baseColor}">[${formatted}]</span>`;
}

function renderPlayerSkinViewer(usernameOrUuid) {
    if (typeof MCEngine === 'undefined' || !MCEngine.viewers) return;
    const target = usernameOrUuid || 'MHF_Steve';
    const skinUrl = `https://minotar.net/skin/${target}`;

    ['player-canvas-inv'].map(id => MCEngine.viewers[id]).filter(Boolean).forEach(viewer => {
        try {
            if (typeof viewer.loadSkin === 'function') {
                viewer.loadSkin(skinUrl);
            }
        } catch(err) {
            console.warn("Could not load 3D skin viewer:", err);
        }
    });
}

// ── Rambo: levels with XP instead of coins ───────────────────────────────────
// XP needed for Rambo levels I..X (index = level - 1).
const RAMBO_XP = [0, 100, 250, 500, 1000, 1500, 2000, 2500, 5000, 10000];
function ramboLevel(xp) { let l = 1; RAMBO_XP.forEach((need, i) => { if (xp >= need) l = i + 1; }); return l; }

// Kits that level up with XP (the same I..X table as Rambo): the player's XP as Minecraft's XP bar (level number over
// a green bar), shown above the hotbar while one of them is open.
const XP_KITS = { Rambo: 'rambo', Phoenix: 'phoenix', Milkman: 'milkman', Ranger: 'ranger', Donkeytamer: 'donkeytamer' };
function renderRamboXp() {
    const box = document.getElementById('kit-xp');
    if (!box) return;
    const key = XP_KITS[activeKitName], kit = activeKitName;
    const xpOf = key && window.KIT_EXP ? window.KIT_EXP[key] : null;
    const show = !!key && window.PLAYER_KITS && xpOf != null;
    box.hidden = !show;
    if (!show) return;
    const head = document.getElementById('kit-xp-name');
    if (head) head.textContent = `${kit} XP`;
    const xp = xpOf, lv = ramboLevel(xp), max = lv >= RAMBO_XP.length;
    const from = RAMBO_XP[lv - 1], to = max ? from : RAMBO_XP[lv];
    const pct = max ? 100 : Math.max(0, Math.min(100, (xp - from) / (to - from) * 100));
    document.getElementById('kit-xp-lv').textContent = NUM_ROMAN[lv - 1];
    document.getElementById('kit-xp-fill').style.width = pct.toFixed(1) + '%';
    document.getElementById('kit-xp-num').textContent = max ? `${xp.toLocaleString()} (max)` : `${xp.toLocaleString()} / ${to.toLocaleString()}`;
    const bar = document.getElementById('kit-xp-bar');
    bar.setAttribute('aria-valuenow', pct.toFixed(0));
    bar.setAttribute('aria-label', max ? `${kit} level X, ${xp.toLocaleString()} XP` : `${kit} level ${NUM_ROMAN[lv - 1]}: ${xp.toLocaleString()} of ${to.toLocaleString()} XP to level ${NUM_ROMAN[lv]}`);
    bar.title = max ? `${kit} is maxed` : `${(to - xp).toLocaleString()} XP to ${kit} ${NUM_ROMAN[lv]}`;
}

/** A ratio with its colour: grey, white, yellow, light red, red (the steps are in statkit.js). A game without a loss counts as one. */
const blitzRatio = (kind, a, b) => ({ text: (a / (b || 1)).toFixed(2), cls: StatKit.good(kind, a / (b || 1)) });
function setRatio(id, kind, a, b) { const el = document.getElementById(id), r = blitzRatio(kind, a, b); el.textContent = r.text; el.className = r.cls; }
/** Every kit they have played, with its numbers. Any column sorts; a kit's name opens it. */
function renderKitTable(kits) {
    const K = StatKit, rows = kits.map(r => ({ ...r, games: r.wins + r.losses })).filter(r => r.games || r.kills).sort((a, b) => b.time - a.time || b.games - a.games);
    const level = (name) => { const key = normalizeKey(name), lv = window.PLAYER_KITS?.[key] || 0, p = window.PLAYER_PRESTIGES?.[key] || 0; return { text: p ? `Prestige ${p}` : lv ? NUM_ROMAN[Math.min(lv, 10) - 1] : '-', v: lv + p * 10 }; };
    document.getElementById('kr-table').innerHTML = `<h2 class="bw-h">Every kit</h2>${rows.length ? K.table(['Kit', 'Level', 'Games', 'Kills', 'Deaths', ['KDR', 'Kills per death'], 'Wins', ['WLR', 'Wins per loss'], 'Time played'], rows.map(r => {
        const kd = blitzRatio('bz-kdr', r.kills, r.losses), wl = blitzRatio('bz-wlr', r.wins, r.losses);
        return [`<button type="button" class="bz-kit" data-open-kit="${K.esc(r.k.name)}"><img src="${getBlitzAssetUrl(r.k)}" alt="" width="22" height="22" loading="lazy">${K.esc(r.k.name)}</button>`, level(r.k.name), K.n(r.games), K.n(r.kills), { text: K.n(r.losses), cls: 't-bad' }, { text: kd.text, cls: 'r ' + kd.cls }, K.n(r.wins), { text: wl.text, cls: 'r ' + wl.cls }, { text: formatTime(r.time), v: r.time }];
    }), 'Stats for every kit') : '<p class="bw-note">No games with a kit yet.</p>'}`;
}

// ── Kits by wins and by kills (section under the chest) ──────────────────────
// Top 10 of each; the table below has every kit. Each row also shows the kit's WLR (wins / losses) and KD (kills /
// losses: a Blitz loss is a death), the same ratios as the kit's own stats panel.
function renderKitRanks() {
    const sec = document.getElementById('kit-ranks');
    if (!sec) return;
    const stats = window.KIT_STATS;
    if (!stats) { sec.hidden = true; return; }
    const kits = chestMap.filter(Boolean).map(k => {
        const s = stats[normalizeKey(k.name)] || {};
        return { k, wins: s.wins || 0, kills: s.kills || 0, losses: s.losses || 0, time: s.timePlayed || 0 };
    });
    const list = (key, sub) => {
        const rows = kits.filter(r => r[key] > 0).sort((a, b) => b[key] - a[key]);
        if (!rows.length) return { html: `<li class="kr-empty">No kit ${key} yet.</li>`, n: 0 };
        const top = rows[0][key];
        return { n: rows.length, html: rows.slice(0, 10).map((r, i) => {
            const name = r.k.name.replace(/"/g, '&quot;');
            return `<li><button type="button" class="kr-row" data-kit="${name}" title="Open ${name}">
                <span class="kr-rank">${i + 1}</span>
                <span class="kr-ic${HEAD_ART.test(getBlitzAssetUrl(r.k)) ? ' mc-head' : ''}"><img src="${getBlitzAssetUrl(r.k)}" alt="" loading="lazy"></span>
                <span class="kr-name">${r.k.name}</span>
                <span class="kr-bar" aria-hidden="true"><i style="width:${(r[key] / top * 100).toFixed(1)}%"></i></span>
                <span class="kr-val">${r[key].toLocaleString()}</span>
                <span class="kr-sub">${sub(r)}</span>
            </button></li>`; }).join('') };
    };
    const ratio = (name, kind, a, b) => { const r = blitzRatio(kind, a, b); return `${name} <b class="${r.cls}">${r.text}</b>`; };
    const w = list('wins', r => ratio('WLR', 'bz-wlr', r.wins, r.losses)),
          k = list('kills', r => ratio('KDR', 'bz-kdr', r.kills, r.losses));
    renderKitTable(kits);
    const most = kits.reduce((a, b) => (b.time > a.time ? b : a), { time: 0 });
    document.getElementById('more-played').innerHTML = most.time ? `${StatKit.esc(most.k.name)} <small>${formatTime(most.time)}</small>` : 'None';
    document.getElementById('kr-wins').innerHTML = w.html;
    document.getElementById('kr-kills').innerHTML = k.html;
    sec.hidden = false;
}
document.addEventListener('click', e => {
    const row = e.target.closest('.kr-row, [data-open-kit]');
    if (row) { openKit(row.dataset.kit || row.dataset.openKit); window.scrollTo({ top: 0, behavior: 'smooth' }); }
});

/** The panels beside the kit selector: a little more than the player card, and where the coins went. */
function showSidePanels(on) { ['bz-more', 'bz-coins'].forEach(id => { document.getElementById(id).hidden = !on; }); }

function formatTime(seconds) {
    if (!seconds || seconds <= 0) return '0m';
    const m = Math.floor(seconds / 60);
    const d = Math.floor(m / 1440);
    const h = Math.floor((m % 1440) / 60);
    const mins = m % 60;
    let str = '';
    if (d > 0) str += `${d}d, `;
    if (h > 0) str += `${h}h, `;
    str += `${mins}m`;
    return str;
}

function clearStats() {
    ['wins','wlr','kills','kdr'].forEach(s => {
        const el = document.getElementById(`kit-stat-${s}`);
        if (el) el.textContent = '0';
    });
    ['kills','kdr','wins','wlr'].forEach(s => {
        const el = document.getElementById(`main-stat-${s}`);
        if (el) el.textContent = '0';
    });

    const kpt = document.getElementById('kit-stat-playtime');
    if (kpt) kpt.textContent = '0m';
    const mpt = document.getElementById('main-stat-playtime');
    if (mpt) mpt.textContent = '0m';

    const coinEls = ['coin-total-display','coin-unlocks','coin-upgrades','coin-prestiges','coin-stars','coin-lifetime','coin-spent'];
    coinEls.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = '0';
        }
    });
}

const BASE_UNLOCKS = {
    'horsetamer': 100000, 'astronaut': 30000, 'troll': 35000, 'reaper': 10000,
    'shark': 30000, 'reddragon': 50000, 'toxicologist': 30000, 'rogue': 30000,
    'warlock': 20000, 'slimeyslime': 20000, 'jockey': 5000, 'golem': 25000,
    'viking': 10000, 'shadowknight': 15000, 'pigman': 10000, 'paladin': 20000,
    'necromancer': 30000, 'florist': 10000, 'diver': 10000, 'arachnologist': 30000,
    'blaze': 20000, 'wolftamer': 40000, 'tim': 40000, 'farmer': 10000,
    'creepertamer': 30000, 'snowman': 385000
};

// Ultimate kits unlock via a tier-V achievement, not coins: { display name, player stat, tier-V amount }.
const ULTIMATE_REQS = {
  donkeytamer: { ach: 'Mob Master', stat: 'blitz_mob_master', need: 1000 },
  ranger: { ach: 'Ranged Combat', stat: 'blitz_ranged_combat', need: 1000 },
  phoenix: { ach: 'Kit Collector', stat: 'blitz_kit_collector', need: 20 },
  warrior: { ach: 'Fighting Expert', stat: 'blitz_fighting_expert', need: 1000 }
};

const UPGRADE_COSTS = [0, 80, 400, 1000, 3000, 12000, 50000, 100000, 250000, 1000000];

const STAR_COSTS = {
    'assassin': 10000, 'stasis': 20000, 'vaulthunter': 15000, 'witherwarrior': 10000,
    'gremlin': 5000, 'roulette': 10000, 'invoker': 10000, 'ironman': 10000,
    'nuke': 15000, 'ninja': 5000, 'robinhood': 10000, 'supplies': 10000,
    'nocountryforoldmen': 20000, 'koolmove': 20000, 'lockdown': 5000, 'time_warp': 10000,
    'acid_rain': 15000, 'infection': 15000, 'pickpocket': 5000, 'ragnarok': 10000,
    'gladiator': 10000, 'zookeeper': 10000, 'switcheroo': 10000, 'apocalypse': 0,
    'vampire': 0, 'jedi_knight': 0, 'nocturne': 0, 'lucky_charm': 0
};

const STAR_ALIASES = {
    'wobbuffet': 'ironman', 'iron_man': 'ironman', 'ironman': 'ironman',
    'shotgun': 'nocountryforoldmen', 'nocountryforoldmen': 'nocountryforoldmen', 'no_country_for_old_men': 'nocountryforoldmen',
    'imprison': 'stasis', 'stasis': 'stasis', 'freeze': 'stasis',
    'sweg_move': 'koolmove', 'swegmove': 'koolmove', 'kool_move': 'koolmove', 'koolmove': 'koolmove',
    'robin_hood': 'robinhood', 'robinhood': 'robinhood',
    'vault_hunter': 'vaulthunter', 'vaulthunter': 'vaulthunter',
    'wither_warrior': 'witherwarrior', 'witherwarrior': 'witherwarrior',
    'time_warp': 'time_warp', 'timewarp': 'time_warp',
    'acid_rain': 'acid_rain', 'acidrain': 'acid_rain',
    'lucky_charm': 'lucky_charm', 'luckycharm': 'lucky_charm'
};

function resolveStarKey(k) {
    const norm = normalizeKey(k);
    return STAR_ALIASES[norm] || STAR_ALIASES[k] || norm;
}

const ULTIMATE_KITS = new Set(["phoenix", "warrior", "donkeytamer", "milkman", "ranger", "rambo"]);
const ULTIMATE_ACHIEVEMENTS = {
    'ranger': 'Ranged Combat V',
    'warrior': 'Fighting Expert V',
    'phoenix': 'Kit Collector V',
    'donkeytamer': 'Mob Master V',
    'milkman': 'Kit XP Collector V'
};

const MAX_UNLOCK_COST = 1045000;
const MAX_UPGRADE_COST = 38 * 1416480;
const MAX_STAR_COST = 250000;

function calculateTotalCoins(kits, prestiges, currentCoins, starsArray = []) {
    let unlocks = 0, upgrades = 0, pTotal = 0, sTotal = 0;

    for (const [kit, level] of Object.entries(kits)) {
        const safeKit = normalizeKey(kit);
        if (level > 0) {
            if (BASE_UNLOCKS[safeKit]) unlocks += BASE_UNLOCKS[safeKit];

            const maxLvl = Math.min(level, 10);
            if (!ULTIMATE_KITS.has(safeKit)) {
                for (let i = 1; i <= maxLvl - 1; i++) {
                    if (UPGRADE_COSTS[i]) upgrades += UPGRADE_COSTS[i];
                }
            }

            const pLvl = prestiges[safeKit] || 0;
            if (pLvl >= 1) pTotal += 2000000;
            if (pLvl >= 2) pTotal += 500000;
        }
    }

    const processedStars = new Set();
    for (const rawStar of starsArray) {
        const canonicalKey = resolveStarKey(rawStar);
        if (!processedStars.has(canonicalKey)) {
            processedStars.add(canonicalKey);
            if (STAR_COSTS[canonicalKey]) {
                sTotal += STAR_COSTS[canonicalKey];
            }
        }
    }

    const totalSpent = unlocks + upgrades + pTotal + sTotal;

    return {
        total: totalSpent.toLocaleString(),
        unlocks: unlocks.toLocaleString(),
        upgrades: upgrades.toLocaleString(),
        prestiges: pTotal.toLocaleString(),
        stars: sTotal.toLocaleString(),
        current: currentCoins.toLocaleString(),
        lifetime: (totalSpent + currentCoins).toLocaleString(),
        isMaxUnlocks: unlocks >= MAX_UNLOCK_COST,
        isMaxUpgrades: upgrades >= MAX_UPGRADE_COST,
        isMaxStars: sTotal >= MAX_STAR_COST
    };
}

function updateKitCoins(kitName, selectedTierIndex) {
    const safeName = normalizeKey(kitName);
    let unlockCost = BASE_UNLOCKS[safeName] || 0;
    let unlockHtml = unlockCost > 0 ? unlockCost.toLocaleString() : "0";

    if (safeName === 'rambo') {
        unlockHtml = "0";
    } else if (ULTIMATE_KITS.has(safeName)) {
        unlockHtml = `<span class="text-orange">${ULTIMATE_ACHIEVEMENTS[safeName] || 'Achievement'}</span>`;
    }

    let cumulativeUpgrades = 0;
    let nextTierCostHtml = "0";

    if (ULTIMATE_KITS.has(safeName)) {
        cumulativeUpgrades = 0;
    } else if (selectedTierIndex > 0) {
        const targetLvl = Math.min(selectedTierIndex + 1, 10);
        for (let i = 1; i <= targetLvl - 1; i++) {
            cumulativeUpgrades += UPGRADE_COSTS[i] || 0;
        }
    }

    let pLvl = 0;
    if (window.PLAYER_PRESTIGES) {
        pLvl = window.PLAYER_PRESTIGES[safeName] || 0;
    }

    let prestigeCost = 0;

    if (selectedTierIndex === 10) {
        prestigeCost = 2500000;
        nextTierCostHtml = "Max Tier";
    } else if (selectedTierIndex === 9) {
        if (pLvl >= 1) {
            prestigeCost = 2000000;
            nextTierCostHtml = pLvl >= 2 ? "Max Tier" : (safeName === 'rambo' ? "2,500,000 Current Coins" : "500,000");
        } else {
            prestigeCost = 0;
            nextTierCostHtml = safeName === 'rambo' ? "2,000,000 Current Coins" : "2,000,000";
        }
    } else {
        prestigeCost = 0;
        if (!ULTIMATE_KITS.has(safeName)) {
            nextTierCostHtml = (UPGRADE_COSTS[selectedTierIndex + 1] || 0).toLocaleString();
        } else {
            nextTierCostHtml = `<span class="text-blue">Ultimate</span>`;
        }
    }

    const totalCost = (typeof unlockCost === 'number' ? unlockCost : 0) + cumulativeUpgrades + prestigeCost;

    const totalEl = document.getElementById('kit-coin-total');
    if (totalEl) totalEl.textContent = totalCost.toLocaleString();

    const unlEl = document.getElementById('kit-coin-unlock');
    if (unlEl) unlEl.innerHTML = unlockHtml;

    const upgEl = document.getElementById('kit-coin-upgrades');
    if (upgEl) upgEl.innerHTML = ULTIMATE_KITS.has(safeName) ? `<span class="text-blue">Ultimate</span>` : cumulativeUpgrades.toLocaleString();

    const nextRow = document.getElementById('kit-coin-next-tier-row');
    if (nextRow) {
        nextRow.innerHTML = `<span>Next upgrade</span><b>${nextTierCostHtml}</b>`;
    }

    const presEl = document.getElementById('kit-coin-prestige');
    if (presEl) presEl.textContent = prestigeCost.toLocaleString();
}

window.enablePreviewAll = function() {
    window.PLAYER_KITS = null;
    window.PLAYER_PRESTIGES = null;
    window.PLAYER_RAW_ACH = null;
    window.KIT_STATS = null;
    sessionStorage.removeItem('active_player_session');
    sessionStorage.removeItem('blitz_user');

    const searchInput = document.getElementById('blitz-player-search');
    if (searchInput) searchInput.value = '';

    const errEl = document.getElementById('blitz-error-msg');
    if (errEl) {
        errEl.textContent = "Showing every kit at its highest level";
        errEl.style.color = "var(--text-3)";
    }

    renderPlayerSkinViewer('MHF_Steve');

    const sideName = document.getElementById('side-username-label');
    if (sideName) {
        sideName.innerHTML = 'Username';
        sideName.style.color = 'var(--text)';
    }
    const invName = document.getElementById('inv-username-label');
    if (invName) invName.textContent = 'Username';

    showSidePanels(false);
    const pAv = document.getElementById('player-avatar-panel');
    if (pAv) pAv.style.display = 'none';

    if (typeof window.syncNavigationLinks === 'function') {
        window.syncNavigationLinks('');
    }

    clearStats();
    showChestView(true);
    initChest();

    window.history.pushState({}, '', window.location.pathname);
};

async function fetchBlitzPlayer() {
    const searchInput = document.getElementById('blitz-player-search');
    const username = searchInput ? searchInput.value.trim() : '';
    if (!username) return;

    const errEl = document.getElementById('blitz-error-msg');
    if (errEl) {
        errEl.textContent = "Loading live stats from API...";
        errEl.style.color = "var(--text-3)";
    }

    if (typeof window.showLoader === 'function') {
        window.showLoader('Loading Blitz stats...');
    }

    try {
        const vData = await LitAPI.player(username);
        const uuid = LitAPI.clean(vData.uuid) || username;
        const realName = vData.username || username;

        if (vData.blitzKits) {
            window.PLAYER_KITS = normalizeKitMap(vData.blitzKits);
            window.PLAYER_PRESTIGES = normalizeKitMap(vData.blitzPrestiges || {});
            window.PLAYER_RAW_ACH = vData.rawAchievements || {};
            window.KIT_STATS = normalizeKitMap(vData.kitStats || {});

            const ramboExp = vData.overallStats?.exp_rambo || 0;
            const rKills = window.KIT_STATS['rambo']?.kills || 0;
            const rWins = window.KIT_STATS['rambo']?.wins || 0;
            const playerCoins = vData.currentCoins || 0;

            window.RAMBO_EXP = ramboExp;
            const os0 = vData.overallStats || {};
            window.KIT_EXP = { rambo: ramboExp, phoenix: os0.exp_phoenix || 0, milkman: os0.exp_milkman || 0, ranger: os0.exp_ranger || 0, donkeytamer: os0.exp_donkeytamer || 0 };
            window.PLAYER_KITS['rambo'] = ramboLevel(ramboExp);

            let simulatedRamboPrestige = 0;
            if (ramboExp >= 10000 && playerCoins >= 2000000) {
                simulatedRamboPrestige = 1;
                if (rWins >= 500 && rKills >= 5000 && playerCoins >= 2500000) {
                    simulatedRamboPrestige = 2;
                }
            }
            window.PLAYER_PRESTIGES['rambo'] = simulatedRamboPrestige;

            const os = vData.overallStats || {};
            const totalWins = (os.wins_solo_normal || 0) + (os.wins_teams_normal || 0);
            const totalDeaths = os.deaths || 0;

            document.getElementById('main-stat-kills').textContent = (os.kills || 0).toLocaleString();
            setRatio('main-stat-kdr', 'bz-kdr', os.kills || 0, totalDeaths);
            document.getElementById('main-stat-wins').textContent = totalWins.toLocaleString();
            setRatio('main-stat-wlr', 'bz-wlr', totalWins, totalDeaths);
            document.getElementById('main-stat-playtime').textContent = formatTime(os.timePlayed || 0);

            const soloWins = os.wins_solo_normal || 0;
            const soloPct = totalWins > 0 ? (soloWins / totalWins) * 100 : 50;   // two blocks side by side, not one bar filling up

            const teamWins = os.wins_teams_normal || 0;
            document.getElementById('win-bar-solo').style.width = soloPct + '%';
            document.getElementById('main-win-bar').style.visibility = totalWins ? '' : 'hidden';
            // a loss in Blitz is a death, so games = wins + deaths
            const games = totalWins + totalDeaths, levels = Object.values(window.PLAYER_KITS).filter(v => v > 0);
            Object.entries({ solo: soloWins, teams: teamWins, games, deaths: totalDeaths, kpg: ((os.kills || 0) / (games || 1)).toFixed(1), rate: StatKit.share(totalWins, games),
                unlocked: `${levels.length} <small>/ ${chestMap.filter(Boolean).length}</small>`, maxed: levels.filter(v => v >= 10).length, prestiged: Object.values(window.PLAYER_PRESTIGES).filter(v => v > 0).length })
                .forEach(([k, v]) => { document.getElementById('more-' + k).innerHTML = typeof v === 'number' ? v.toLocaleString() : v; });
            renderKitRanks();

            const costData = calculateTotalCoins(window.PLAYER_KITS, window.PLAYER_PRESTIGES, vData.currentCoins || 0, vData.blitzStars || []);

            document.getElementById('coin-total-display').textContent = costData.current;

            const uEl = document.getElementById('coin-unlocks');
            uEl.textContent = costData.unlocks;
            uEl.className = costData.isMaxUnlocks ? 't-coin' : ''; uEl.title = costData.isMaxUnlocks ? 'Everything unlocked' : '';

            const upEl = document.getElementById('coin-upgrades');
            upEl.textContent = costData.upgrades;
            upEl.className = costData.isMaxUpgrades ? 't-coin' : ''; upEl.title = costData.isMaxUpgrades ? 'Every upgrade bought' : '';

            const sEl = document.getElementById('coin-stars');
            sEl.textContent = costData.stars;
            sEl.className = costData.isMaxStars ? 't-coin' : ''; sEl.title = costData.isMaxStars ? 'Every star bought' : '';

            document.getElementById('coin-prestiges').textContent = costData.prestiges;

            const lifeEl = document.getElementById('coin-lifetime');
            if (lifeEl) lifeEl.textContent = costData.lifetime;

            sessionStorage.setItem('active_player_session', realName);
            sessionStorage.setItem('blitz_user', realName);

            if (typeof window.syncNavigationLinks === 'function') {
                window.syncNavigationLinks(realName);
            }

            document.getElementById('coin-spent').textContent = costData.total;
        } else {
            throw new Error("API did not return Blitz Survival Games data.");
        }

        if (errEl) {
            errEl.textContent = `Showing unlocked kits for ${realName}`;
            errEl.insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(vData.fetchedAt));
            errEl.style.color = "var(--green)";
        }

        const rankHtml = formatRankHtml(vData.rank, vData.rankPlusColor, vData.monthlyRankColor);
        const baseColor = getRankBaseColourHex(vData.rank, vData.monthlyRankColor);
        const sideLabel = document.getElementById('side-username-label');
        if (sideLabel) {
            sideLabel.innerHTML = `${rankHtml}${rankHtml ? ' ' : ''}<span data-cos="${uuid}" data-cos-profile style="color:${baseColor}">${realName}</span>${vData.guildTag ? guildTagHTML(vData.guildTag, vData.guildColor) : ''}`;
        }

        const invUsername = document.getElementById('inv-username-label');
        if (invUsername) invUsername.textContent = realName;

        renderPlayerSkinViewer(uuid || realName);
        window.BLITZ_PLAYER = realName;

        const bust = document.getElementById('blitz-avatar');
        bust.onerror = () => { bust.onerror = null; bust.src = `https://vzge.me/bust/${uuid}.png`; };
        bust.src = `https://visage.surgeplay.com/bust/${uuid}`;
        showSidePanels(true);
        document.getElementById('player-avatar-panel').style.display = 'flex';
        showChestView(true);
        initChest();
        window.history.pushState({}, '', `${window.location.pathname}?player=${encodeURIComponent(realName)}`);

    } catch(e) {
        if (errEl) {
            errEl.textContent = e.message;
            errEl.style.color = "var(--red)";
        }
    } finally {
        if (typeof window.hideLoader === 'function') {
            window.hideLoader();
        }
    }
}

const blitzSearchInput = document.getElementById('blitz-player-search');
if (blitzSearchInput) {
    blitzSearchInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') fetchBlitzPlayer();
    });
    blitzSearchInput.addEventListener('change', e => {
        if (typeof window.syncNavigationLinks === 'function') {
            window.syncNavigationLinks(e.target.value.trim());
        }
    });
}

// Head items (Shark, Shadow Knight) are drawn at 85% in their slot (mc-gui.css .mc-head).
const HEAD_ART = /\/(shark|wither_skeleton_skull)\.png$/;
function blitzSlot(it, emptyType = null, cls = '') {
    const img = getBlitzAssetUrl(it), c = [cls, HEAD_ART.test(img) ? 'mc-head' : ''].filter(Boolean).join(' ');
    return MCEngine.makeSlotHtml(it, img, emptyType, c ? { cls: c } : undefined);
}

const STAR_P1 = '<img src="img/blitz/star_texture.png" class="tt-p1-star" alt="*">';
const STAR_P2 = '<img src="img/blitz/star_texture.png" class="tt-p2-star" alt="*">';

/* The Kit Selector chest. With a player loaded: owned kits are tinted by level (or prestige), kits they don't own are
   red panes. Clicking a kit opens it (one delegated listener, see DOMContentLoaded). */
function initChest() {
    const owned = window.PLAYER_KITS, prestiges = window.PLAYER_PRESTIGES || {};
    let html = '';
    for (let i = 0; i < 45; i++) {
        const k = chestMap[i];
        if (i === 44) {
            html += `<div class="slot" id="random-slot" title="Random Kit"><div class="item-wrapper"><img id="random-img" src="${getBlitzAssetUrl({ id: RANDOM_IDS[rndIdx] })}" alt="" draggable="false"></div></div>`;
            continue;
        }
        if (!k) { html += '<div class="slot"></div>'; continue; }
        const key = normalizeKey(k.name), lvl = owned ? owned[key] || 0 : 0, p = prestiges[key] || 0;
        if (owned && !lvl) {
            html += MCEngine.makeSlotHtml({ id: 'red_stained_glass_pane', name: `Locked: ${k.name}`, rarity: 'common', lines: [{ text: 'Player does not own this kit.', cls: 'c-red' }] }, 'img/mc/red_stained_glass_pane.png');
            continue;
        }
        const name = !owned ? k.name : p >= 2 ? `${k.name} ${STAR_P2}${STAR_P2}` : p >= 1 ? `${k.name} ${STAR_P1}` : `${k.name} ${NUM_ROMAN[lvl - 1]}`;
        const tier = [!owned ? '' : p >= 2 ? 'lvl-p2' : p >= 1 ? 'lvl-p1' : 'lvl-' + lvl, HEAD_ART.test(getBlitzAssetUrl(k)) ? 'mc-head' : ''].filter(Boolean).join(' ');
        const ult = ULTIMATE_REQS[key], unlockCost = BASE_UNLOCKS[key], rawAch = window.PLAYER_RAW_ACH || {};
        let costLines;
        if (ult) {
          const have = rawAch[ult.stat] || 0, met = have >= ult.need;
          costLines = [{ text: `<span class="c-grey">Requires:</span> <span class="c-aqua">${ult.ach} V</span>`, cls: '' },
            { text: `<span class="c-grey">Progress:</span> <span class="${met ? 'c-green' : 'c-yellow'}">${have.toLocaleString()} / ${ult.need.toLocaleString()}${met ? ' ✓' : ''}</span>`, cls: '' }];
        } else if (unlockCost) {
          costLines = [{ text: `<span class="c-grey">Cost:</span> <span class="c-gold">${unlockCost.toLocaleString()} coins</span>`, cls: '' }];
        } else {
          costLines = [{ text: `<span class="c-grey">Cost:</span> <span class="c-green">FREE</span>`, cls: '' }];
        }
        const lines = [...(k.lore ? [{ text: k.lore, cls: 'c-grey' }] : []), { text: ' ', cls: '' }, ...costLines, { text: 'Click to view upgrades!', cls: 'c-yellow' }];
        html += MCEngine.makeSlotHtml({ id: k.id, name, rarity: 'uncommon', stack: k.stack || null, lines, customImg: k.customImg || null },
            getBlitzAssetUrl(k), null, { cls: tier, attrs: `data-kit="${k.name}"` });
    }
    document.getElementById('chest-grid').innerHTML = html;
    startRandom();
}

function startRandom() {
    if (rndTimer) clearInterval(rndTimer);
    rndTimer = setInterval(() => {
        if (document.hidden) return;
        const img = document.getElementById('random-img');
        if (!img) return;
        rndIdx = (rndIdx + 1) % RANDOM_IDS.length;
        img.src = getBlitzAssetUrl({ id: RANDOM_IDS[rndIdx] });
    }, 800);
}

/* the loaded player stays in the address, so a kit can be shared and reloaded */
const playerQuery = (sep) => (window.PLAYER_KITS && window.BLITZ_PLAYER ? `${sep}player=${encodeURIComponent(window.BLITZ_PLAYER)}` : '');

function showChestView(skipPush = false) {
    MCEngine.hideTooltip();
    document.getElementById('inventory-view').style.display = 'none';
    document.getElementById('main-menu-layout').style.display = '';
    activeKitName = null;
    const ranks = document.getElementById('kit-ranks');
    if (ranks) ranks.hidden = !window.KIT_STATS;

    startRandom();

    if (!skipPush) {
        window.history.pushState({chest: true}, '', window.location.pathname + playerQuery('?'));
    }
}

function openKit(name, skipPush = false) {
    if (!window.KIT_DATABASE) window.KIT_DATABASE = {};
    if (!window.KIT_DATABASE[name]) window.KIT_DATABASE[name] = Array(11).fill().map(()=>({armour:{},hotbar:[],inv:[]}));

    activeKitName = name;
    MCEngine.hideTooltip();

    let maxLevel = 11;
    const safeName = normalizeKey(name);

    if (window.PLAYER_KITS) {
        maxLevel = window.PLAYER_KITS[safeName] || 0;
    }

    const btn10 = document.querySelectorAll('.level-btn')[9];
    if (btn10) {
        btn10.textContent = 'X';
        btn10.classList.remove('level-color-p1');
    }

    document.querySelectorAll('.level-btn').forEach((btn, i) => {
        btn.style.display = 'flex';
        if (window.PLAYER_KITS && (i + 1 > maxLevel)) {
            btn.classList.add('unowned-tier');
        } else {
            btn.classList.remove('unowned-tier');
        }
    });

    const hasPlayer = Boolean(window.PLAYER_KITS);
    document.getElementById('kit-tab-stats').hidden = !hasPlayer;

    if (rndTimer) { clearInterval(rndTimer); rndTimer = null; }

    if (window.KIT_STATS) {
        const ks = window.KIT_STATS[safeName] || {};
        const kWins = ks.wins || 0;
        const kKills = ks.kills || 0;
        const kLosses = ks.losses || 0;

        document.getElementById('kit-stat-wins').textContent = kWins.toLocaleString();
        setRatio('kit-stat-wlr', 'bz-wlr', kWins, kLosses);
        document.getElementById('kit-stat-kills').textContent = kKills.toLocaleString();
        setRatio('kit-stat-kdr', 'bz-kdr', kKills, kLosses);
        document.getElementById('kit-stat-playtime').textContent = formatTime(ks.timePlayed || 0);
    } else {
        clearStats();
    }

    document.getElementById('main-menu-layout').style.display = 'none';
    const ranks = document.getElementById('kit-ranks');
    if (ranks) ranks.hidden = true;
    document.getElementById('inventory-view').style.display = 'flex';

    setLevel(window.PLAYER_KITS ? Math.max(0, maxLevel - 1) : 9);

    if (!skipPush) {
        window.history.pushState({kit: name}, '', window.location.pathname + '?kit=' + safeName + playerQuery('&'));
    }
}

function setLevel(i) {
    currentLevelIndex = i;
    document.querySelectorAll('.level-btn').forEach((b,j) => b.classList.toggle('active', j===i));
    renderInventory();
    if (activeKitName) {
        updateKitCoins(activeKitName, currentLevelIndex);
    }
}

function renderInventory() {
    const d = window.KIT_DATABASE[activeKitName][currentLevelIndex];
    const activeLabel = NUM_ROMAN[currentLevelIndex];

    let pLvl = 0;
    if (window.PLAYER_PRESTIGES) pLvl = window.PLAYER_PRESTIGES[normalizeKey(activeKitName)] || 0;

    let displayLabel = ` ${activeLabel}`;

    if (currentLevelIndex === 10) {
        displayLabel = ` <img src="img/blitz/star_texture.png" class="kit-title-p2-star" alt="*"><img src="img/blitz/star_texture.png" class="kit-title-p2-star" alt="*">`;
    } else if (currentLevelIndex === 9 && pLvl >= 1) {
        displayLabel = ` <img src="img/blitz/star_texture.png" class="kit-title-p2-star" alt="*">`;
    }

    const kData = chestMap.find(k => k && k.name === activeKitName) || { id: 'stick' };
    const kImg = getBlitzAssetUrl(kData);

    const topNameEl = document.getElementById('top-kit-name');
    if (topNameEl) topNameEl.innerHTML = `${activeKitName}${displayLabel}`;

    const topIconEl = document.getElementById('top-kit-icon');
    if (topIconEl) topIconEl.src = kImg;

    let isOwned = true;
    if (window.PLAYER_KITS) {
        const safeName = normalizeKey(activeKitName);
        const ownedLevel = window.PLAYER_KITS[safeName] || 0;
        if (currentLevelIndex + 1 > ownedLevel) isOwned = false;
    }

    const invContainer = document.getElementById('inventory-container');
    if (!isOwned) invContainer.classList.add('locked-tier-view');
    else invContainer.classList.remove('locked-tier-view');

    const view = getDisplayGear(d);
    updateArmourProtection(d, view);
    renderRamboXp();
    const link = document.getElementById('kit-armour-link');
    if (link) link.href = `armor.html?kit=${encodeURIComponent(activeKitName)}&lv=${currentLevelIndex + 1}${maxLootOn ? '&loot=1' : ''}`;

    document.getElementById('armour-slots').innerHTML = ['helmet', 'chestplate', 'leggings', 'boots'].map(t => blitzSlot(view.armour[t], t)).join('');
    let m = ''; for (let i = 0; i < 27; i++) m += blitzSlot(d.inv[i]);
    document.getElementById('main-inv').innerHTML = m;
    const hb = sortHotbar(view.hotbar);
    let h = ''; for (let i = 0; i < 9; i++) h += blitzSlot(hb[i]);
    document.getElementById('hotbar-inv').innerHTML = h;
}

// ── Max Blitz Loot toggle + protection panel ───────────────────────────────
let maxLootOn = false;
try { maxLootOn = localStorage.getItem('litstats_max_loot') === '1'; } catch (e) {}

function toggleMaxLoot() {
    maxLootOn = !maxLootOn;
    try { localStorage.setItem('litstats_max_loot', maxLootOn ? '1' : '0'); } catch (e) {}
    if (activeKitName) renderInventory();
}

// What the viewer actually shows: the kit as-is, or with the free Blitz loot layered on top.
function getDisplayGear(d) {
    const armour = d.armour || {};
    const hotbar = (d.hotbar || []).slice();
    if (!maxLootOn || !window.ArmourCalc || activeKitName === 'Rambo') return { armour, hotbar };   // Rambo can't wear loot
    const hasRoom = hotbar.filter(i => i && i.id !== 'compass').length < 8;
    if (ArmourCalc.bestWeaponDamage(hotbar) < ArmourCalc.IRON_SWORD_DAMAGE && hasRoom) hotbar.push(ArmourCalc.lootWeapon());
    return { armour: ArmourCalc.applyMaxBlitzLoot(armour), hotbar };
}

function updateArmourProtection(d, view) {
    if (!window.ArmourCalc || !document.getElementById('kit-prot-main')) return;
    const shown = ArmourCalc.protectionPercent(view.armour);
    const own = ArmourCalc.protectionPercent(d.armour || {});
    const loot = ArmourCalc.protectionPercent(ArmourCalc.applyMaxBlitzLoot(d.armour || {}));
    const hp = 20 + ArmourCalc.bonusHealth(d);
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('kit-prot-main', shown.percent.toFixed(1) + '%');
    set('kit-prot-detail', `${shown.points} armor pts \u00b7 ${shown.epf} EPF`);
    set('kit-prot-kit', own.percent.toFixed(1) + '%');
    set('kit-prot-loot', activeKitName === 'Rambo' ? 'N/A' : loot.percent.toFixed(1) + '%');
    set('kit-prot-hp', hp > 20 ? `${hp} HP (+${(hp - 20) / 2}\u2665)` : '20 HP');
    set('kit-prot-htk', ArmourCalc.hitsToKill(view.armour, hp).toFixed(1));
    const btn = document.getElementById('max-loot-btn');
    if (btn) {
        const rambo = activeKitName === 'Rambo', on = maxLootOn && !rambo;
        btn.disabled = rambo;
        btn.title = rambo ? "Rambo can't use Blitz loot" : '';
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.querySelector('.loot-state').textContent = rambo ? 'N/A' : on ? 'ON' : 'OFF';
    }
}

function sortHotbar(raw) {
    const hasEnch = (it,txt) => it.lines && it.lines.some(l => l.text.toLowerCase().includes(txt));
    const score = it => {
        const id = it.id.toLowerCase();
        if (id.includes('_sword')) return 1;
        if (id.includes('_axe')) return 2;
        if (hasEnch(it,'sharpness')) return 3;
        if (id.includes('_pickaxe')) return 4;
        if (id==='stick' || id==='ghast_tear') return 5;
        if (id.includes('_shovel')) return 6;
        if (id==='bow') return 7;
        if (id==='fishing_rod') return 8;
        return 99;
    };
    const items = raw.filter(i => i && i.id && i.id !== 'compass');
    items.sort((a,b) => score(a) - score(b));
    const out = Array(9).fill(null);
    for(let i=0; i<8 && i<items.length; i++) out[i] = items[i];
    out[8] = {id: 'compass', name: 'Tracking Device', rarity: 'common'};
    return out;
}

function getPotionEffectText(it) {
    if (!it) return null;
    const raw = ((it && it.rawName) || it.name || '').trim();
    if (!raw.toLowerCase().includes('potion')) return null;

    const m = raw.match(/^(.*)\(([^)]+)\)\s*$/);
    let effectPart = raw;
    let duration = '';
    if (m) {
        effectPart = m[1].trim();
        duration = m[2].trim();
    }

    effectPart = effectPart.replace(/^(splash potion of|potion of)\s+/i, '').trim();
    const parts = effectPart.split(/\s*(?:&|,|and)\s*/i).map(s => s.trim()).filter(Boolean);

    const instantKeywords = ['healing', 'harming', 'instant', 'milk'];
    return parts.map(p => {
        let dur = duration || '';
        if (!dur) {
            const lower = p.toLowerCase();
            if (instantKeywords.some(k => lower.includes(k))) dur = 'Instant';
        }
        return { effect: p, duration: dur };
    });
}

/* Item tooltips. Kit gear is named after the kit and its level ("Archer's Bow (VII)"), gold with stars at prestige. */
const KIT_GEAR = /helmet|chestplate|leggings|boots|skull|shark|sword|axe|bow/;
document.addEventListener('tt-format', (e) => {
    if (e.detail.slot && !e.detail.slot.closest('#tab-kits')) return;      // the Protection and Stars tabs write their own
    const it = e.detail.item, id = it.id || '', lines = (it.lines || []).slice();
    for (const p of getPotionEffectText(it) || []) {
        if (!lines.some((l) => l && l.text && l.text.includes(p.effect))) lines.push({ text: p.duration ? `${p.effect} (${p.duration})` : p.effect, cls: 'c-grey' });
    }
    let name = it.name || '', cls = `r-${it.rarity || 'common'}`;
    if (activeKitName && KIT_GEAR.test(id)) {
        const own = /skull|shark/.test(id) ? name : `${activeKitName}'s ${name}`;
        const p = window.PLAYER_PRESTIGES ? window.PLAYER_PRESTIGES[normalizeKey(activeKitName)] || 0 : 0;
        const gold = currentLevelIndex === 10 || activeKitName.includes('P2') || activeKitName.includes('✫✫') || (currentLevelIndex === 9 && p >= 1);
        if (gold) {
            const stars = p === 1 && currentLevelIndex === 9 ? STAR_P2 : STAR_P2 + STAR_P2;
            name = `<span style="color:#FFAA00">${own} (${stars})</span>`;
            cls = 'r-legendary';
        } else {
            name = `<span class="r-common">${own}</span> <span class="c-grey">(${NUM_ROMAN[currentLevelIndex]})</span>`;
            cls = '';
        }
    }
    name = name.replace(/([[^]]+])/g, '<span style="color:#FFAA00">$1</span>');
    e.detail.html = `<span class="tt-name ${cls}">${name}</span>` + lines.map((l) => `<span class="tt-line ${l.cls || ''}">${l.text}</span>`).join('');
});

document.addEventListener('DOMContentLoaded', () => {
    initChest();
    document.getElementById('chest-grid').addEventListener('click', (e) => { const s = e.target.closest('[data-kit]'); if (s) openKit(s.dataset.kit); });

    setTimeout(() => {
        MCEngine.initPlayerCanvas('player-canvas-inv', 'inv-player-box-id');
    }, 50);

    const params = new URLSearchParams(window.location.search);
    const playerParam = params.get('player') || params.get('uuid') || sessionStorage.getItem('active_player_session') || sessionStorage.getItem('blitz_user') || localStorage.getItem('litstats_pinnedPlayer');
    showBlitzTab(BLITZ_TABS.includes(params.get('tab')) ? params.get('tab') : 'kits', false, playerParam);
    if (playerParam) {
        const searchInput = document.getElementById('blitz-player-search');
        if (searchInput) searchInput.value = playerParam;
        fetchBlitzPlayer();
    }
});

window.addEventListener('popstate', (e) => {
    showBlitzTab(new URLSearchParams(location.search).get('tab') || 'kits', false);
    if (e.state && e.state.kit) openKit(e.state.kit, true);
    else showChestView(true);
});
// ── Tabs: Kits | Protection | Stars ─────────────────────────────────────────
// The Protection and Stars tabs start the first time they open, and pick up the player loaded in another tab
// (LitAPI.player reuses a recent answer, so switching tabs doesn't ask the API again).
const BLITZ_TABS = ['kits', 'protection', 'stars'];
let blitzTab = 'kits';
function blitzTabPlayer() {
    return window.BLITZ_PLAYER || window.BlitzStars?.loaded() || window.KitLB?.loaded() || null;
}
function showBlitzTab(tab, push = true, name = blitzTabPlayer()) {
    if (!BLITZ_TABS.includes(tab)) tab = 'kits';
    MCEngine.hideTooltip();
    const was = blitzTab; blitzTab = tab;
    BLITZ_TABS.forEach(t => {
        const panel = document.getElementById('tab-' + t);
        if (panel) panel.hidden = t !== tab;
        const btn = document.querySelector(`.bz-tabs [data-tab="${t}"]`);
        if (btn) { btn.classList.toggle('active', t === tab); btn.setAttribute('aria-selected', t === tab ? 'true' : 'false'); }
    });
    document.querySelectorAll('[data-bz]').forEach(el => { el.hidden = el.dataset.bz !== tab; });   // each tab's own search and message
    if (tab === 'protection' && window.KitLB) KitLB.start(name);
    if (tab === 'stars' && window.BlitzStars) BlitzStars.start(name);
    if (push) {
        const u = new URL(location.href);
        if (tab === 'kits') u.searchParams.delete('tab'); else u.searchParams.set('tab', tab);
        u.searchParams.delete('kit');
        if (name) u.searchParams.set('player', name);
        if (was === 'kits' && tab !== 'kits') history.pushState({ tab }, '', u);   // Back goes to the kits first
        else history.replaceState(tab === 'kits' ? null : history.state, '', u);
    }
}
document.querySelectorAll('.bz-tabs .st-tab').forEach(b => b.addEventListener('click', () => showBlitzTab(b.dataset.tab)));
