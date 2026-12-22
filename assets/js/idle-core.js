/* Lit Mines: the deterministic engine. No DOM. The page plays with it and the server re-checks saves with it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    let sec = { v: 1, S: [] };
    try { sec = require('./idle-secrets.js'); } catch (e) { /* no secrets built yet */ }
    module.exports = factory(require('./idle-data.js'), sec);
  } else root.IdleCore = factory(root.IdleData, root.IdleSecrets || { v: 1, S: [] });
})(typeof self !== 'undefined' ? self : this, function (D, SEC) {
  'use strict';
  const R = D.RULES;
  const VERSION = 2;
  const OREIDX = {}; D.ORES.forEach((o, i) => { OREIDX[o.id] = i; });
  const byId = (list) => { const m = {}; list.forEach((x) => { m[x.id] = x; }); return m; };
  const advById = byId(D.ADVS || []), relicById = byId(D.RELICS || []);
  const upById = byId(D.UPS), charmById = byId(D.CHARMS), skinById = byId(D.SKINS), itemById = byId(D.ITEMS), recById = byId(D.RECIPES);
  const actById = byId(D.ACTS), markById = byId(D.MARKS), gameById = byId(D.GAMES), questById = byId(D.QUESTS), eggById = byId(D.EGGS), loreById = byId(D.LORE);
  /* looked up each time: the table is small, and tests add throwaway entries to it */
  const secGet = (id) => (SEC.S || []).find((e) => e.id === id) || null;
  const BEDROCK = OREIDX.bedrock;

  /* ---------- seeded randomness: the same (seed, n, stream) always gives the same number in [0,1) ---------- */
  function rnd(seed, n, stream) {
    let x = (seed ^ Math.imul((n | 0) + 1, 0x9E3779B1) ^ Math.imul((stream | 0) + 7, 0x85EBCA6B)) >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  /* These stream numbers are frozen: changing one changes every past roll. New systems use streamOf(id). */
  const S_ORE = 1, S_CRATE = 2, S_REWARD = 3, S_JERRY = 4, S_RAID = 6, S_SHAFT = 8;
  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
  const streamOf = (id) => 1000 + (fnv('stream:' + id) % 1000003);

  const clone = (s) => JSON.parse(JSON.stringify(s));
  const num = (x, d) => (typeof x === 'number' && isFinite(x) && x >= 0 ? x : d || 0);
  const has = (arr, id) => arr.indexOf(id) > -1;
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

  /* ---------- state ---------- */
  const gameFresh = () => ({ n: 0, b: 0, t: 0, w: 0, x: 0, best: 0, big: 0 });
  function fresh(seed) {
    const g = {}; D.GAMES.forEach((x) => { g[x.id] = gameFresh(); });
    return {
      v: VERSION, rev: 0, seed: seed >>> 0, t: 0,
      ore: 0, life: 0, all: 0,
      gens: D.GENS.map(() => 0), ups: [], ench: {}, karma: [],
      pres: 0, tok: 0,
      clicks: 0, breaks: 0, jerry: 0, fz: 0, fzU: 0, hitB: 0,
      cr: 0, cb: 0, opened: 0, dust: 0, spent: 0,
      ores: {}, charms: [], skins: ['default'], skin: 'default', trail: 'none',
      exp: null, xn: 0, xw: {}, bed: 0, bif: 0,
      inv: {}, got: {}, pk: 0, sock: {}, known: [], tried: [],
      g, uses: {}, last: {}, made: {}, pok: {}, sk: {}, q: {}, qd: [], lore: [], held: null, sheep: '', boost: 0, mega: 0, shL: 0,
      av: null, adv: {}, rl: [],
      ach: [], eggs: [],
    };
  }
  const OBJS = ['inv', 'got', 'sock', 'ores', 'ench', 'xw', 'uses', 'last', 'made', 'pok', 'sk', 'q', 'g', 'adv'];
  const ARRS = ['known', 'tried', 'ups', 'karma', 'charms', 'skins', 'ach', 'eggs', 'qd', 'lore', 'rl'];
  /** Fill in anything a save is missing. Never drops an id it does not know (a later update may know it). */
  /** The sheep's name tag: plain text, at most 20 characters. */
  const sheepName = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20) : '');
  function normalize(s) {
    const f = fresh(s.seed || 1);
    Object.keys(f).forEach((k) => { if (s[k] === undefined) s[k] = f[k]; });
    OBJS.forEach((k) => { if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; });
    ARRS.forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
    s.sheep = sheepName(s.sheep);
    if (!s.av || typeof s.av !== 'object' || Array.isArray(s.av)) s.av = null;
    if (!Array.isArray(s.gens)) s.gens = [];
    while (s.gens.length < D.GENS.length) s.gens.push(0);
    D.GAMES.forEach((x) => { const g = obj(s.g[x.id]), z = gameFresh(); Object.keys(z).forEach((k) => { g[k] = num(g[k]); }); s.g[x.id] = g; });
    s.pk = Math.max(0, Math.min(D.FORGE.length - 1, Math.floor(num(s.pk))));
    if (!s.skins.includes('default')) s.skins.unshift('default');
    return s;
  }
  /* Step-by-step upgrades for older saves. MIGRATIONS[v] turns a version v save into v + 1. */
  const MIGRATIONS = [null, function m1to2(s) {
    s.g = obj(s.g); s.g.shaft = { n: num(s.sh), b: num(s.shB), t: num(s.shT), w: num(s.shw), x: 0, best: 0 };
    delete s.sh; delete s.shB; delete s.shT; delete s.shw;
  }];
  function applyAlias(s) {
    const A = D.ALIAS || {};
    const mapList = (k, m) => { if (!m || !Array.isArray(s[k])) return; const out = []; s[k].forEach((id) => { const n = m[id] || id; if (!has(out, n)) out.push(n); }); s[k] = out; };
    mapList('ach', A.ach); mapList('eggs', A.eggs); mapList('charms', A.charms); mapList('skins', A.skins); mapList('karma', A.karma); mapList('ups', A.ups);
    if (A.items && s.inv && typeof s.inv === 'object') Object.keys(A.items).forEach((old) => { if (s.inv[old]) { s.inv[A.items[old]] = num(s.inv[A.items[old]]) + num(s.inv[old]); delete s.inv[old]; } });
  }
  function migrate(s) {
    if (!s || typeof s !== 'object') return fresh(1);
    let v = Math.floor(num(s.v)) || 1;
    while (v < VERSION) { if (MIGRATIONS[v]) MIGRATIONS[v](s); v++; }
    s.v = Math.max(v, Math.floor(num(s.v)));
    applyAlias(s);
    return normalize(s);
  }
  /** A fingerprint of every table the checks and the seeded rolls depend on. */
  function dataVersion() {
    return fnv(JSON.stringify([D.ORES, D.GENS, D.FORGE, D.UPS, D.ENCH, D.KARMA, D.CHARMS, D.SKINS, D.CRATE, D.RULES, D.SHAFT, D.GAMES, D.ACTS, D.LOOT, D.RECIPES, D.QUESTS, D.MARKS, D.ACH, D.ITEMS,
      (SEC.S || []).map((e) => [e.id, e.k, e.ap || 0, e.q || '', e.i || 0]), D.PRESTIGE, D.ADVS, D.RELICS, D.TRIALS, D.TRIAL_LATE], (k, v) => (k[0] === '_' ? undefined : v))).toString(36);
  }
  const DV = dataVersion();

  /* ---------- economy ---------- */
  function tierOf(s) { let t = 0; D.PRESTIGE.tierAt.forEach((p, i) => { if (s.pres >= p) t = i; }); return t; }
  function msMult(n) { let m = 1; D.MILESTONES.forEach((x) => { if (n >= x) m *= 2; }); return m; }
  function genCost(i, owned) { return D.GENS[i].cost * Math.pow(D.GROWTH, owned); }
  /** Cost of buying k more of generator i when you own n. */
  function genRun(i, n, k) { return D.GENS[i].cost * Math.pow(D.GROWTH, n) * (Math.pow(D.GROWTH, k) - 1) / (D.GROWTH - 1); }
  function maxAfford(i, n, ore) {
    const c = genCost(i, n); if (ore < c) return 0;
    return Math.max(0, Math.floor(Math.log(ore * (D.GROWTH - 1) / c + 1) / Math.log(D.GROWTH)));
  }
  function levelOf(s, id) { return num(s.ench && s.ench[id]); }
  function synLit(s) { return D.SYN.filter((y) => s.gens[y.src] > 0 && s.gens[y.dst] > 0); }
  /** What the socket in generator `gen` multiplies it by this run. */
  function sockMul(s, gen) {
    const id = s.sock && s.sock[gen]; if (!id) return 1;
    if (id === 'bedrock') return D.SOCK.bedrock;
    return D.GENS[gen].fav === id ? D.SOCK.match : D.SOCK.any;
  }
  const oreBuff = sockMul;
  /* The prestige table assumes you prestiged at its levels. Someone who prestiged earlier (under the old, lower rules)
     holds fewer tokens, so income counts at least what the table would have given for your prestige. */
  function tokenFloor(pres) { let t = 0; const n = D.PRESTIGE.need; for (let k = 0; k < (pres | 0); k++) t += Math.floor(Math.pow(Math.pow(10, k < n.length ? n[k] : n[n.length - 1] + D.PRESTIGE.late * (k - n.length + 1)) / D.PRESTIGE.div, D.PRESTIGE.exp)); return t; }
  const tokens = (s) => Math.max(num(s.tok), tokenFloor(s.pres));
  function allMult(s) {
    let m = 1 + D.PRESTIGE.perToken * tokens(s);
    s.charms.forEach((c) => { if (charmById[c] && charmById[c].all) m *= charmById[c].all; });
    if (has(s.karma, 'k_all')) m *= 1.1;
    if (has(s.karma, 'k_all2')) m *= 1.2;
    if (has(s.karma, 'k_all3')) m *= 1.5;
    if (has(s.karma, 'k_all4')) m *= 2;
    if (has(s.karma, 'k_all5')) m *= 2.5;
    m *= 1 + 0.03 * levelOf(s, 'unb');
    m *= relicMul(s, 'all');
    m *= 1 + Math.max(0, Math.min(9, num(s.boost))); // a boost an admin gave (events, making up for a bug): 1 is x2
    m *= 1 + R.megaPer * Math.max(0, Math.min(1e4, num(s.mega))); // Mega Points: the season reward, not out yet
    return m;
  }
  function genRate(s, i) {
    const n = s.gens[i]; if (!n) return 0;
    let m = msMult(n) * sockMul(s, i);
    D.UPS.forEach((u) => { if (u.gen === i && has(s.ups, u.id)) m *= u.mul; });
    D.SYN.forEach((y) => { if (y.dst === i && s.gens[y.src] > 0) m *= 1 + y.per * s.gens[y.src]; });
    return D.GENS[i].rate * n * m;
  }
  function setBonus(s) { for (let i = 0; i < D.GENS.length; i++) if (!(s.gens[i] >= D.SET.need)) return 1; return D.SET.mul; }
  /** Ore per second, without temporary buffs. */
  function rate(s) { let r = 0; for (let i = 0; i < D.GENS.length; i++) r += genRate(s, i); return r * allMult(s) * setBonus(s); }
  const forgeOf = (s) => D.FORGE[Math.max(0, Math.min(D.FORGE.length - 1, s.pk | 0))];
  function clickFrac(s) { let f = 0; for (let i = 0; i <= (s.pk | 0) && i < D.FORGE.length; i++) f += D.FORGE[i].frac || 0; return f; }
  /** Breaking power: the pickaxe plus Efficiency. */
  const bpOf = (pk, eff) => D.FORGE[Math.max(0, Math.min(D.FORGE.length - 1, pk | 0))].bp + D.EFF_BP * num(eff);
  const bp = (s) => bpOf(s.pk, levelOf(s, 'eff'));
  const hitsBy = (o, power) => Math.max(1, Math.ceil(o.hard / power));
  /** Swings it takes to break ore number i with this pickaxe. */
  const hitsFor = (s, i) => hitsBy(D.ORES[i], bp(s));
  /** Can bedrock be broken at all: strong enough, and in time at the fastest the page lets anyone click. */
  const bedrockPossible = (power) => { const b = D.ORES[BEDROCK]; return power >= (b.minBp || 0) && hitsBy(b, power) <= R.clickLimit * b.timed; };
  /** What an ore is worth on a 1x click. Bedrock scales with the best ore you can find. */
  function oreValue(o, tier) {
    if (!o.timed) return o.v;
    let best = 1; D.ORES.forEach((x) => { if (!x.timed && x.tier <= tier) best = Math.max(best, x.v); });
    return best * D.BEDROCK_MUL;
  }
  /** The flat part of a click (the pickaxe, Strong Arms, charms, Efficiency), before the ore's value. */
  function clickFlat(s) {
    let c = forgeOf(s).click;
    if (has(s.karma, 'k_click')) c *= 1.5;
    if (has(s.karma, 'k_click2')) c *= 2;
    if (has(s.karma, 'k_click3')) c *= 3;
    s.charms.forEach((id) => { if (charmById[id] && charmById[id].click) c *= charmById[id].click; });
    c *= 1 + 0.1 * levelOf(s, 'eff');
    c *= relicMul(s, 'click');
    return c * allMult(s) * setBonus(s);
  }
  /** What an average block of a 1x click pays (the flat part on a value-1 block plus the income share). */
  function clickVal(s) { return clickFlat(s) + rate(s) * clickFrac(s); }
  /* the average ore value of a realm's pool (bedrock left out), for the income share */
  const AVG = {};
  function realmAvg(tier) {
    if (AVG[tier]) return AVG[tier];
    let w = 0, v = 0; D.ORES.forEach((o) => { if (!o.timed && o.tier <= tier) { w += o.w; v += o.w * o.v; } });
    return (AVG[tier] = v / w);
  }
  /** How many average blocks of this realm one ore is worth (bedrock is a fixed big number). */
  const relValue = (o, tier) => (o.timed ? D.BEDROCK_BLOCKS : o.v / realmAvg(tier));
  /** What breaking ore o pays at 1x: the flat click on its value, plus the income share by its rarity. */
  function breakGain(s, o, tier) { return (clickFlat(s) * oreValue(o, tier) + rate(s) * clickFrac(s) * relValue(o, tier)) * oreMul(s); }
  const oreMul = (s) => 1 + 0.05 * levelOf(s, 'fort');
  function crateChance(s) {
    let c = R.crateBase * (1 + 0.08 * levelOf(s, 'loot'));
    if (has(s.karma, 'k_crate')) c *= 1.3;
    if (has(s.karma, 'k_crate2')) c *= 1.3;
    if (has(s.karma, 'k_crate3')) c *= 1.3;
    s.charms.forEach((id) => { if (charmById[id] && charmById[id].crate) c *= charmById[id].crate; });
    return c * relicMul(s, 'crate');
  }
  function offlineCap(s, member) {
    const shop = (has(s.karma, 'k_off') ? 7200 : 0) + (has(s.karma, 'k_off2') ? 14400 : 0) + (has(s.karma, 'k_off3') ? 14400 : 0);
    return (member ? R.offlineCapMember : R.offlineCap) + shop * (member ? 1 : R.offlineShopFree) + relicAdd(s, 'cap');
  }
  /** Dust from crates, Jerry and raids, with Dust Collector. */
  const dustGain = (s, n) => Math.floor(n * (has(s.karma, 'k_dust') ? 1.5 : 1) * relicMul(s, 'dust'));
  /** How often a held Space or Enter swings (Haste 1 to 3), never past the click limit. */
  const keyRepeatMs = (s) => Math.max(1000 / R.clickLimit, has(s.karma, 'k_haste3') ? 125 : has(s.karma, 'k_haste2') ? 1000 / 6 : has(s.karma, 'k_haste1') ? 200 : R.keyRepeatMs);
  function offlineMul(s, member) {
    let m = member ? R.memberOffline : 1;
    s.charms.forEach((id) => { if (charmById[id] && charmById[id].off) m *= charmById[id].off; });
    return m * relicMul(s, 'off');
  }

  /* ---------- breaking blocks ---------- */
  const POOLS = {};
  function pool(tier, pres) {
    const key = tier + ':' + (pres >= 1 ? 1 : 0);
    if (POOLS[key]) return POOLS[key];
    const idx = [], w = []; let total = 0;
    D.ORES.forEach((o, i) => { if (o.tier <= tier && (!o.minPres || pres >= o.minPres)) { idx.push(i); w.push(o.w); total += o.w; } });
    return (POOLS[key] = { idx, w, total });
  }
  /** The ore of break number n. Bedrock only joins the pool from Prestige 1. */
  function oreAt(seed, n, tier, pres) {
    const p = pool(tier, pres | 0); let r = rnd(seed, n, S_ORE) * p.total;
    for (let k = 0; k < p.idx.length; k++) { r -= p.w[k]; if (r < 0) return p.idx[k]; }
    return 0;
  }
  const crateAt = (seed, n, chance) => rnd(seed, n, S_CRATE) < chance;
  /** The block that breaks as break number n (the same for the page and the server). */
  function nextBlock(s) { return oreAt(s.seed, s.breaks, tierOf(s), s.pres); }

  /** Break the next block. Returns { ore, gain, crate }. */
  function breakBlock(s, mult) {
    const n = s.breaks, t = tierOf(s), i = oreAt(s.seed, n, t, s.pres), o = D.ORES[i];
    const gain = breakGain(s, o, t) * (mult || 1);
    s.breaks = n + 1; s.ore += gain; s.life += gain; s.all += gain;
    s.ores[o.id] = num(s.ores[o.id]) + 1;
    s.inv[o.id] = num(s.inv[o.id]) + 1;
    const crate = !o.timed && crateAt(s.seed, n, crateChance(s));
    if (crate) s.cr++;
    return { ore: o, gain, crate };
  }
  /** Bedrock sank before you broke it: the block is gone and pays nothing. */
  function skipBlock(s) { const o = D.ORES[nextBlock(s)]; if (!o.timed) return false; s.breaks += 1; return true; }

  /** Add time-based income. */
  function tick(s, dtSec, mult) {
    const g = rate(s) * dtSec * (mult || 1);
    s.ore += g; s.life += g; s.all += g;
    return g;
  }

  /* ---------- items ---------- */
  const isItem = (k) => OREIDX.hasOwnProperty(k) || itemById.hasOwnProperty(k);
  function canAfford(s, cost) { return Object.keys(cost).every((k) => num(s.inv[k]) >= cost[k]); }
  function take(s, k, n) { const v = num(s.inv[k]) - n; if (v > 0) s.inv[k] = v; else delete s.inv[k]; }
  function pay(s, cost) { Object.keys(cost).forEach((k) => take(s, k, cost[k])); }
  /** Put things in the chest. 'dust' goes to dust, 'page' to the lore count. */
  function give(s, k, n) {
    if (!(n > 0)) return;
    if (k === 'dust') { s.dust += n; return; }
    if (k === 'page') { s.got.page = num(s.got.page) + n; refreshLore(s); return; }
    s.inv[k] = num(s.inv[k]) + n;
    if (!OREIDX.hasOwnProperty(k)) s.got[k] = num(s.got[k]) + n;
  }
  const giveAll = (s, bag) => Object.keys(bag || {}).forEach((k) => give(s, k, bag[k]));
  function pickW(list, r) {
    let tot = 0; list.forEach((x) => { tot += x.w; });
    let v = r * tot; for (let i = 0; i < list.length; i++) { v -= list[i].w; if (v < 0) return list[i]; }
    return list[list.length - 1];
  }
  /** Roll a loot spec: a table name from D.LOOT, or a fixed { item: n } bag. */
  function lootRoll(spec, seed, k, stream) {
    if (typeof spec !== 'string') return Object.assign({}, spec || {});
    const rows = (D.LOOT[spec] || []).map((e) => ({ w: e[0], e }));
    if (!rows.length) return {};
    const e = pickW(rows, rnd(seed, k, stream)).e, n = e[2] + Math.floor(rnd(seed, k, stream + 1) * (e[3] - e[2] + 1));
    const out = {}; out[e[1]] = n; return out;
  }

  /* ---------- Golden Jerry and crates ---------- */
  function jerryReward(seed, n) {
    const r = rnd(seed, n, S_JERRY);
    if (r < 0.40) return { type: 'frenzy' };
    if (r < 0.70) return { type: 'burst' };
    if (r < 0.95) return { type: 'dust', n: 3 + Math.floor(rnd(seed, n, S_JERRY + 10) * 8) };
    return { type: 'crate' };
  }
  function applyJerry(s, n, ctx) {
    const rw = jerryReward(s.seed, n);
    if (rw.type === 'frenzy') s.fz++;
    else if (rw.type === 'dust') { rw.n = dustGain(s, rw.n); s.dust += rw.n; }
    else if (rw.type === 'crate') s.cb++;
    else { const g = rate(s) * R.burstSecs; rw.gain = g; if (!ctx || !ctx.dry) { s.ore += g; s.life += g; s.all += g; } }
    return rw;
  }
  /** The player caught Jerry. */
  /** The player caught Jerry. inFrenzy: a frenzy was running when it happened (for Overcharged). */
  function jerryClick(s, inFrenzy) { const n = s.jerry; s.jerry = n + 1; const rw = applyJerry(s, n); if (inFrenzy && rw.type === 'burst') s.bif = num(s.bif) + 1; return rw; }

  const CRATE_SKINS = D.SKINS.filter((k) => !k.free && !k.member && k.w);
  /** Crate number n. It never depends on what you own: a repeat becomes dust when it is opened. */
  function crateReward(seed, n) {
    const r = rnd(seed, n, S_REWARD), c = D.CRATE;
    let a = c.dust; if (r < a) return { type: 'dust', n: 4 + Math.floor(rnd(seed, n, S_REWARD + 10) * 11), rarity: 'common' };
    a += c.frenzy; if (r < a) return { type: 'frenzy', rarity: 'uncommon' };
    a += c.burst; if (r < a) return { type: 'burst', rarity: 'rare' };
    a += c.charm; if (r < a) return { type: 'charm', id: pickW(D.CHARMS, rnd(seed, n, S_REWARD + 20)).id, rarity: 'epic' };
    return { type: 'skin', id: pickW(CRATE_SKINS, rnd(seed, n, S_REWARD + 30)).id, rarity: 'legendary' };
  }
  function applyCrate(s, rw, ctx) {
    const dry = ctx && ctx.dry;
    if (rw.type === 'dust') { rw.n = dustGain(s, rw.n); s.dust += rw.n; }
    else if (rw.type === 'frenzy') s.fz++;
    else if (rw.type === 'burst') { const g = rate(s) * R.burstSecs * 1.5; rw.gain = g; if (!dry) { s.ore += g; s.life += g; s.all += g; } }
    else if (rw.type === 'charm') { if (has(s.charms, rw.id)) { rw.dup = dustGain(s, charmById[rw.id].dd); s.dust += rw.dup; } else s.charms.push(rw.id); }
    else if (rw.type === 'skin') { if (has(s.skins, rw.id)) { rw.dup = dustGain(s, skinById[rw.id].dd); s.dust += rw.dup; } else s.skins.push(rw.id); }
    return rw;
  }
  const unopened = (s) => Math.max(0, s.cr + s.cb - s.opened);
  /** Open one crate. Returns the reward (with dup = dust when it was a repeat), or null when there is none. */
  function openCrate(s, inFrenzy) {
    if (unopened(s) < 1) return null;
    const n = s.opened, rw = Object.assign({}, crateReward(s.seed, n));
    s.opened = n + 1;
    applyCrate(s, rw);
    if (inFrenzy && rw.type === 'burst') s.bif = num(s.bif) + 1;
    return rw;
  }
  /** The page takes the server's copy of its save while a crate's reel may still be spinning. The server already counts
   *  that Frenzy as waiting, so its end time is ahead of the page's: the page keeps its own, and starts it on landing. */
  function adoptFrenzy(srv, page) {
    if (!page) return srv;
    srv.fzU = Math.min(num(srv.fzU), num(page.fzU));
    srv.fzP = srv.opened >= page.opened ? num(page.fzP) : 0;
    return srv;
  }
  /** Crate number n's reel landed. When the save was swapped before the server heard of the opening, open it again (the
   *  same reward, from the seed). Returns the reward to show, or null when that crate is no longer there. */
  function reelLanded(s, n, rw, inFrenzy) {
    if (s.opened <= n) { rw = s.opened === n ? openCrate(s, inFrenzy) : null; }
    else if (rw.type === 'frenzy') s.fzP = Math.max(0, num(s.fzP) - 1);
    return rw;
  }
  /** What the next crates would be, for the reel's near-misses (a few neighbours only). */
  function reelPreview(s, n, count) { const out = []; for (let i = 0; i < count; i++) out.push(crateReward(s.seed, n + 1 + i)); return out; }

  /* ---------- raids ---------- */
  const expById = byId(D.EXPS);
  function expStart(s, id, now) {
    if (s.exp || !expById[id] || num(s.pres) < num(expById[id].pres)) return false;
    s.exp = { id, t0: now }; return true;
  }
  const expMins = (s, def) => def.mins * (has(s.karma, 'k_raid3') ? 0.75 : 1);
  const expReadyAt = (s) => (s.exp && expById[s.exp.id] ? s.exp.t0 + expMins(s, expById[s.exp.id]) * 60000 : 0);
  /** Collect a finished raid. Returns { wait } when the crew is not back yet, or the outcome. */
  function expClaim(s, now) {
    if (!s.exp || !expById[s.exp.id]) return null;
    const def = expById[s.exp.id], ready = expReadyAt(s);
    if (now < ready - 1500) return { wait: ready - now };
    const win = rnd(s.seed, s.xn, S_RAID) < Math.min(0.95, def.p + (has(s.karma, 'k_raid2') ? 0.15 : 0));
    const banner = has(s.karma, 'k_raid4') ? 2 : 1;
    const ore = rate(s) * def.mins * 60 * (win ? def.win : def.lose) * (has(s.karma, 'k_raid') ? 1.3 : 1) * banner;
    const dust = dustGain(s, (win ? def.dust : Math.ceil(def.dust / 4)) * banner);
    s.ore += ore; s.life += ore; s.all += ore; s.dust += dust;
    const crates = win ? def.crates || 0 : 0; s.cb += crates;
    /* ores from your realm, the rare ones tilted up so a raid can bring what the forge is waiting for */
    const pl = D.ORES.filter((o) => !o.timed && o.tier <= tierOf(s)), w = pl.map((o) => Math.pow(o.w, D.RAID_FLAT));
    const tot = w.reduce((a, x) => a + x, 0), loot = {}, rolls = win ? def.ores || 0 : Math.floor((def.ores || 0) / 3), st = streamOf('raid:ore');
    for (let j = 0; j < rolls; j++) { let r = rnd(s.seed, s.xn * 64 + j, st) * tot, k = 0; while (k < pl.length - 1 && (r -= w[k]) >= 0) k++; loot[pl[k].id] = (loot[pl[k].id] || 0) + 1; }
    Object.keys(loot).forEach((k) => { s.inv[k] = num(s.inv[k]) + loot[k]; });
    if (win) s.xw[def.id] = num(s.xw[def.id]) + 1;
    s.xn++; s.exp = null;
    return { win, ore, dust, crate: crates > 0, crates, loot, def };
  }

  /* ---------- shopping ---------- */
  function upAvailable(s, u) { return !!u && !has(s.ups, u.id) && (!u.gen && u.gen !== 0 ? true : s.gens[u.gen] >= (u.need || 0)); }
  function buyGen(s, i, k) {
    k = Math.floor(k);
    if (!(k > 0) || i < 0 || i >= D.GENS.length) return 0;
    const c = genRun(i, s.gens[i], k);
    if (s.ore < c) return 0;
    s.ore -= c; s.gens[i] += k; return k;
  }
  function buyUp(s, id) {
    const u = upById[id];
    if (!u || !upAvailable(s, u) || s.ore < u.cost) return false;
    s.ore -= u.cost; s.ups.push(id); return true;
  }
  /**
   * The cheapest thing to buy next for the buy amount in use: qty 1, 10 or 100 compares packs of that size,
   * -1 (Max) compares single buys and takes as many as the ore allows. Upgrades are always single.
   * Returns { kind: 'gen', i, k, cost } or { kind: 'up', id, cost }.
   */
  function cheapest(s, qty) {
    const pack = qty > 0 ? Math.floor(qty) : 1;
    let best = null;
    D.GENS.forEach((g, i) => { const c = genRun(i, s.gens[i], pack); if (!best || c < best.cost) best = { kind: 'gen', i, k: pack, cost: c }; });
    if (qty === -1) { best.k = Math.max(1, maxAfford(best.i, s.gens[best.i], s.ore)); best.cost = genRun(best.i, s.gens[best.i], best.k); }
    D.UPS.forEach((u) => { if (upAvailable(s, u) && u.cost < best.cost) best = { kind: 'up', id: u.id, cost: u.cost }; });
    return best;
  }
  const enchCost = (e, lvl) => Math.ceil(e.base * Math.pow(D.ENCH_GROWTH, lvl));
  function buyEnch(s, id) {
    const e = D.ENCH.find((x) => x.id === id); if (!e) return false;
    const lvl = levelOf(s, id), c = enchCost(e, lvl);
    if (lvl >= e.max || s.dust < c) return false;
    s.dust -= c; s.spent += c; s.ench[id] = lvl + 1; return true;
  }
  const karmaEarned = (s) => (s.pres * (s.pres + 1)) / 2;
  const karmaSpent = (s) => s.karma.reduce((a, id) => a + ((D.KARMA.find((k) => k.id === id) || {}).cost || 0), 0);
  function buyKarma(s, id) {
    const k = D.KARMA.find((x) => x.id === id);
    if (!k || has(s.karma, id) || karmaEarned(s) - karmaSpent(s) < k.cost) return false;
    s.karma.push(id); return true;
  }

  /* ---------- the forge ---------- */
  const forgeNext = (s) => D.FORGE[(s.pk | 0) + 1] || null;
  function forgeReady(s) { const f = forgeNext(s); return !!f && tierOf(s) >= f.realm && canAfford(s, f.cost); }
  function forgeUp(s) {
    const f = forgeNext(s); if (!f || !forgeReady(s)) return false;
    pay(s, f.cost); s.pk = (s.pk | 0) + 1; return true;
  }

  /* ---------- sockets ---------- */
  const sockCost = (id) => D.SOCK.cost[id] || 0;
  /** Put a stack of `id` into generator `gen` for this run. Returns { match } or false. */
  function socket(s, gen, id) {
    if (!(gen >= 0 && gen < D.GENS.length) || !OREIDX.hasOwnProperty(id) || !s.gens[gen]) return false;
    if (s.sock[gen] === id || num(s.inv[id]) < sockCost(id)) return false;
    take(s, id, sockCost(id)); s.sock[gen] = id;
    const key = gen + ':' + id, match = D.GENS[gen].fav === id;
    if (!has(s.tried, key)) s.tried.push(key);
    if (match && !has(s.known, key)) s.known.push(key);
    return { match, mul: sockMul(s, gen) };
  }

  /* ---------- crafting ---------- */
  /** Trim a 3x3 grid (9 cells of item ids or null) to the rows and columns that hold something. */
  function trimGrid(cells) {
    let x0 = 3, x1 = -1, y0 = 3, y1 = -1;
    for (let k = 0; k < 9; k++) if (cells[k]) { const x = k % 3, y = Math.floor(k / 3); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return null;
    const rows = []; for (let y = y0; y <= y1; y++) { const r = []; for (let x = x0; x <= x1; x++) r.push(cells[y * 3 + x] || null); rows.push(r); }
    return rows;
  }
  const rowsKey = (rows) => rows.map((r) => r.map((c) => c || '_').join(',')).join('/');
  const flip = (rows) => rows.map((r) => r.slice().reverse());
  /** The shape in the grid as text, the same wherever it sits and whichever way round. */
  function gridCanon(cells) { const rows = trimGrid(cells); if (!rows) return ''; const a = rowsKey(rows), b = rowsKey(flip(rows)); return a < b ? a : b; }
  function gridExact(cells) { const rows = trimGrid(cells); return rows ? rowsKey(rows) : ''; }
  const recRows = (rec) => rec.grid.map((row) => row.split('').map((ch) => (ch === '_' ? null : rec.key[ch])));
  D.RECIPES.forEach((rec) => { if (!rec.grid) return; const rows = recRows(rec), a = rowsKey(rows), b = rowsKey(flip(rows)); rec._exact = a; rec._canon = a < b ? a : b; });
  function recCost(rec) {
    if (rec.in) return rec.in;
    const c = {}; recRows(rec).forEach((r) => r.forEach((it) => { if (it) c[it] = (c[it] || 0) + 1; })); return c;
  }
  /** The public recipe in the grid, or null. */
  function matchRecipe(cells) {
    const ex = gridExact(cells), cn = gridCanon(cells); if (!ex) return null;
    return D.RECIPES.find((r) => r.grid && (r.mirror ? r._canon === cn : r._exact === ex)) || null;
  }
  const stationFor = (rec) => (rec.station === 'furnace' ? 'furnace' : rec.station === 'down' || rec.small ? null : 'crafting_table');
  /** Craft a recipe up to `times` times. A secret recipe passes its decrypted payload as `rec`. Returns how many were made. */
  function craft(s, id, times, rec) {
    rec = rec || recById[id]; if (!rec) return 0;
    const st = stationFor(rec); if (st && num(s.inv[st]) < 1) return 0;
    const cost = recCost(rec); let k = 0;
    times = Math.max(1, Math.floor(times || 1));
    while (k < times && canAfford(s, cost)) { pay(s, cost); giveAll(s, rec.out); k++; }
    if (k) { const key = recById[id] ? id : 'x' + id; s.made[key] = num(s.made[key]) + k; }
    return k;
  }

  /* ---------- the world: landmarks, things you click, tools ---------- */
  /** A landmark is found by digging deep enough, and the realm ones only once you have reached their realm. */
  const markOk = (s, m) => s.breaks >= m.at && tierOf(s) >= (m.tier || 0);
  const markReached = (s, id) => !!markById[id] && markOk(s, markById[id]);
  const marks = (s) => D.MARKS.filter((m) => markOk(s, m)).map((m) => m.id);
  function toolUses(s, tool) {
    let n = 0;
    D.ACTS.forEach((a) => { if (a.tool === tool) n += num(s.uses[a.id]); });
    D.GAMES.forEach((g) => { if (g.tool === tool) n += num(s.g[g.id] && s.g[g.id].n) * (g.casts || 1); });
    return n;
  }
  const broken = (s, tool) => { const it = itemById[tool]; return it && it.dur ? Math.floor(toolUses(s, tool) / it.dur) : 0; };
  const actLoot = (seed, id, k) => (actById[id] ? lootRoll(actById[id].loot, seed, k, streamOf('act:' + id)) : {});
  function actReady(s, id, now) {
    const a = actById[id]; if (!a) return false;
    if (a.mark && !markReached(s, a.mark)) return false;
    if (a.once) return !num(s.uses[id]);
    if (a.tool && num(s.inv[a.tool]) < 1) return false;
    if (a.consume && !canAfford(s, a.consume)) return false;
    return !s.last[id] || now - s.last[id] >= a.every * 1000;
  }
  /** Do a world action. Returns { loot, fz, dust, lore } or null when it cannot be done now. */
  function act(s, id, now) {
    if (!actReady(s, id, now)) return null;
    const a = actById[id], k = num(s.uses[id]), before = a.tool ? broken(s, a.tool) : 0;
    s.uses[id] = k + 1; if (!a.once) s.last[id] = now;
    if (a.consume) pay(s, a.consume);
    const loot = actLoot(s.seed, id, k); giveAll(s, loot);
    if (a.dust) s.dust += a.dust;
    if (a.fz) s.fz += a.fz;
    let broke = false;
    if (a.tool && broken(s, a.tool) > before) { take(s, a.tool, 1); broke = true; }
    refreshLore(s);
    return { loot, fz: a.fz || 0, dust: a.dust || 0, lore: a.lore || null, broke };
  }

  /* ---------- the game menu ---------- */
  /* The mineshaft grows with its upgrades (D.SHAFT.ups, bought with items, kept through prestige): level 0 is the
     7 by 7 board, each level after it is bigger and hides more creepers. */
  const shaftUps = () => D.SHAFT.ups || [];
  const shaftLevel = (s) => Math.max(0, Math.min(shaftUps().length, Math.floor(num(s && s.shL))));
  const shaftLv = (L) => { const k = Math.max(0, Math.min(shaftUps().length, Math.floor(num(L)))); return k ? shaftUps()[k - 1] : D.SHAFT; };
  const shaftSize = (L) => shaftLv(L).size;
  /** The ore under every cell of shaft n at level L (creepers are placed around the first dig).
      The 7 by 7 board keeps its old rolls; bigger boards roll from their own stream. */
  function shaftCells(seed, n, tier, L) {
    const N = shaftSize(L), big = N !== D.SHAFT.size, st = big ? streamOf('shaft:z' + N) : S_SHAFT, stride = big ? 256 : 64;
    const pl = D.ORES.filter((o) => !o.timed && o.tier <= tier), w = pl.map((o) => Math.pow(o.w, D.SHAFT.flat));
    const tot = w.reduce((a, x) => a + x, 0), out = [];
    for (let k = 0; k < N * N; k++) {
      let r = rnd(seed, n * stride + k, st) * tot, pick = pl[0].id;
      for (let j = 0; j < pl.length; j++) { r -= w[j]; if (r < 0) { pick = pl[j].id; break; } }
      out.push(pick);
    }
    return out;
  }
  const nearN = (k, N) => { const x = k % N, y = Math.floor(k / N), o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((dx || dy) && nx >= 0 && ny >= 0 && nx < N && ny < N) o.push(ny * N + nx); } return o; };
  /** Can a careful player clear this layout from `first` by logic alone (no coin flips)? Reads every number, compares
      numbers that share cells, and counts the creepers left over the whole board. */
  function shaftClears(creepers, first, N) {
    N = N || D.SHAFT.size;
    const total = N * N, M = creepers.length, bad = new Set(creepers), open = new Set(), known = new Set();
    const dig = (k) => { const st = [k]; while (st.length) { const q = st.pop(); if (open.has(q)) continue; open.add(q); if (!nearN(q, N).some((z) => bad.has(z))) nearN(q, N).forEach((z) => { if (!open.has(z)) st.push(z); }); } };
    dig(first);
    for (let guard = 0; guard < 400 && open.size < total - M; guard++) {
      const cons = [];
      open.forEach((k) => {
        const nb = nearN(k, N), cl = nb.filter((z) => !open.has(z) && !known.has(z));
        if (cl.length) cons.push({ cells: cl, n: nb.filter((z) => bad.has(z)).length - nb.filter((z) => known.has(z)).length });
      });
      // the whole board: every cell not dug and not marked holds the creepers not yet found
      const rest = []; for (let k = 0; k < total; k++) if (!open.has(k) && !known.has(k)) rest.push(k);
      cons.push({ cells: rest, n: M - known.size });
      const safe = new Set(), mines = new Set();
      cons.forEach((c) => { if (c.n === 0) c.cells.forEach((z) => safe.add(z)); else if (c.n === c.cells.length) c.cells.forEach((z) => mines.add(z)); });
      // one number's cells inside another's: the cells left over hold the difference
      if (!safe.size && !mines.size) cons.forEach((a) => cons.forEach((b) => {
        if (a === b || a.cells.length >= b.cells.length || !a.cells.every((z) => b.cells.includes(z))) return;
        const left = b.cells.filter((z) => !a.cells.includes(z)), d = b.n - a.n;
        if (d === 0) left.forEach((z) => safe.add(z)); else if (d === left.length) left.forEach((z) => mines.add(z));
      }));
      if (!safe.size && !mines.size) return false;
      mines.forEach((z) => known.add(z)); safe.forEach((z) => { if (!bad.has(z)) dig(z); });
    }
    return open.size >= total - M;
  }
  /** Where the creepers sit, once the first cell is known (that cell and its neighbours are always safe).
      A layout that would end in a coin flip is thrown away and the next one tried. If none of the tries can be read,
      the first one loses creepers until it can, so every board is always solvable by logic. */
  function shaftCreepers(seed, n, first, L) {
    const lv = shaftLv(L), N = lv.size, M = lv.creepers, big = N !== D.SHAFT.size, stride = big ? 256 : 64;
    const fx = first % N, fy = Math.floor(first / N);
    let firstTry = null;
    for (let a = 0; a < 300; a++) {
      const st = big ? streamOf('shaft:c' + N) + a : a ? streamOf('shaft:try') + a : S_SHAFT + 1, cand = [];
      for (let k = 0; k < N * N; k++) { const x = k % N, y = Math.floor(k / N); if (Math.abs(x - fx) <= 1 && Math.abs(y - fy) <= 1) continue; cand.push([rnd(seed, n * stride + k, st), k]); }
      cand.sort((p, q) => p[0] - q[0]);
      const cr = cand.slice(0, M).map((c) => c[1]);
      if (!firstTry) firstTry = cr;
      if (shaftClears(cr, first, N)) return cr;
    }
    const cr = firstTry.slice();
    while (cr.length && !shaftClears(cr, first, N)) cr.pop();
    return cr;
  }
  /** The most a shaft at level L can pay: every cell, plus the clear bonus. */
  function shaftMax(seed, n, tier, L) {
    const m = {}; shaftCells(seed, n, tier, L).forEach((id) => { m[id] = (m[id] || 0) + 1; });
    Object.keys(m).forEach((k) => { m[k] = Math.ceil(m[k] * (1 + D.SHAFT.clearBonus)); });
    return m;
  }
  /** Buy the next mineshaft upgrade. */
  function shaftUp(s) {
    const L = shaftLevel(s), u = shaftUps()[L]; if (!u || num(s.pres) < num(u.pres) || !canAfford(s, u.cost)) return false;
    pay(s, u.cost); s.shL = L + 1; return true;
  }
  function gameOpen(s, id) {
    const g = gameById[id]; if (!g) return false;
    if (num(s.pres) < num(g.pres)) return false;
    if (g.mark && !markReached(s, g.mark)) return false;
    return !g.tool || num(s.inv[g.tool]) >= 1;
  }
  function gameReady(s, id, now) {
    const st = s.g[id], g = gameById[id];
    return !!st && gameOpen(s, id) && st.b >= st.n && (!st.t || now - st.t >= g.every * 1000);
  }
  /** Start a round. Returns its number, or -1. */
  function gameStart(s, id, now) {
    if (!gameReady(s, id, now)) return -1;
    const g = gameById[id], st = s.g[id], before = g.tool ? broken(s, g.tool) : 0;
    st.t = now; st.n += 1;
    if (g.tool && broken(s, g.tool) > before) take(s, g.tool, 1);
    return st.n - 1;
  }
  /** Everything a round holds, from the seed. */
  function gameBoard(seed, id, n, tier, L) {
    const S = streamOf(id);
    if (id === 'shaft') return { cells: shaftCells(seed, n, tier, L), size: shaftSize(L) };
    if (id === 'fish') {
      const casts = [];
      for (let k = 0; k < gameById.fish.casts; k++) casts.push({ bite: 2000 + Math.floor(rnd(seed, n * 16 + k, S) * 6001), catch: lootRoll('fish', seed, n * 16 + k, S + 2) });
      return { casts };
    }
    if (id === 'lamps') {
      const N = gameById.lamps.size, k = 6 + Math.floor(rnd(seed, n * 64, S) * 5), cand = [];
      for (let c = 0; c < N * N; c++) cand.push([rnd(seed, n * 64 + 1 + c, S), c]);
      cand.sort((a, b) => a[0] - b[0]);
      const solution = cand.slice(0, k).map((c) => c[1]).sort((a, b) => a - b), lit = Array(N * N).fill(false);
      solution.forEach((c) => lampPress(lit, c, N));
      return { lit, solution, par: k };
    }
    if (id === 'brew') { const g = gameById.brew, code = []; for (let k = 0; k < g.pegs; k++) code.push(Math.floor(rnd(seed, n * 8 + k, S) * g.colors)); return { code }; }
    if (id === 'notes') { const seq = []; for (let k = 0; k < gameById.notes.len; k++) seq.push(Math.floor(rnd(seed, n * 32 + k, S) * 8)); return { seq }; }
    if (id === 'silver') {
      // pops: which hole, when (ms after the start), how long it stays up, and whether it is a gold one (worth 3)
      const g = gameById.silver, span = g.secs * 1000 - 1200, pops = []; let max = 0;
      for (let k = 0; k < g.pops; k++) {
        const at = Math.floor(400 + (span * k) / g.pops + rnd(seed, n * 128 + k * 4, S) * 300), gold = rnd(seed, n * 128 + k * 4 + 1, S) < 0.12;
        let c = Math.floor(rnd(seed, n * 128 + k * 4 + 2, S) * g.holes); if (pops.length && pops[pops.length - 1].c === c) c = (c + 1) % g.holes;
        pops.push({ c, at, up: 760 - Math.floor((k / g.pops) * 280), v: gold ? 3 : 1 }); max += gold ? 3 : 1;
      }
      return { pops, max };
    }
    if (id === 'pairs') {
      const g = gameById.pairs, cards = [];
      for (let k = 0; k < g.pairs; k++) cards.push(k, k);
      for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(rnd(seed, n * 64 + i, S) * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
      return { cards };
    }
    return {};
  }
  function lampPress(lit, c, N) {
    const x = c % N;
    [c, c - N, c + N, x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1].forEach((q) => { if (q >= 0 && q < N * N) lit[q] = !lit[q]; });
    return lit;
  }
  /** Mastermind marks: right ingredient in the right slot, and right ingredient in the wrong slot. */
  /** Wordle colours for one brewing guess: 'g' right ingredient in the right slot, 'y' in the potion but another slot,
      'x' not in it (or already used up by the greens and earlier yellows). */
  function brewMarks(code, guess) {
    const left = {}, out = guess.map(() => 'x');
    code.forEach((c, i) => { if (guess[i] === c) out[i] = 'g'; else left[c] = (left[c] || 0) + 1; });
    guess.forEach((c, i) => { if (out[i] !== 'g' && left[c] > 0) { out[i] = 'y'; left[c]--; } });
    return out;
  }
  function brewScore(code, guess) {
    let right = 0; const a = {}, b = {};
    code.forEach((c, i) => { if (guess[i] === c) right++; else { a[c] = (a[c] || 0) + 1; b[guess[i]] = (b[guess[i]] || 0) + 1; } });
    let close = 0; Object.keys(a).forEach((c) => { close += Math.min(a[c], b[c] || 0); });
    return { right, close };
  }
  /** The most a round can pay: what the server lets a bank add. { loot, dust } (loot may hold 'page'). */
  /** L: the highest mineshaft level the round could have been played at (any level up to it counts). */
  function gameMax(seed, id, n, tier, L) {
    if (id === 'shaft') {
      const m = {};
      for (let l = 0; l <= Math.max(0, Math.floor(num(L))); l++) { const x = shaftMax(seed, n, tier, l); Object.keys(x).forEach((k) => { m[k] = Math.max(m[k] || 0, x[k]); }); }
      return { loot: m, dust: 0 };
    }
    if (id === 'fish') {
      const loot = {}; let dust = 0;
      gameBoard(seed, 'fish', n, tier).casts.forEach((c) => Object.keys(c.catch).forEach((k) => { if (k === 'dust') dust += c.catch[k]; else loot[k] = (loot[k] || 0) + c.catch[k]; }));
      return { loot, dust };
    }
    if (id === 'lamps') return { loot: { redstone: 6 }, dust: 8 };
    if (id === 'brew') return { loot: { potion: 1 }, dust: 6 };
    if (id === 'notes') return { loot: {}, dust: 8 };
    if (id === 'silver') { const m = gameBoard(seed, 'silver', n, tier).max; return { loot: { iron: Math.ceil(m / 2), coal: m }, dust: 6 }; }
    if (id === 'pairs') return { loot: { lapis: 8, gold_ingot: 2 }, dust: 8 };
    return { loot: {}, dust: 0 };
  }
  /**
   * What a played round pays. res is what the page saw:
   * shaft { loot, cleared, flags }, fish { caught: [bool] }, lamps { solved, moves }, brew { solved, tries }, notes { len }.
   * 'perfect' and 'half' stand for a best and a middling round. Returns { loot, dust, win, x, best }.
   */
  function gameReward(id, board, res) {
    const perfect = res === 'perfect', half = res === 'half';
    if (id === 'shaft') {
      if (perfect || half) {
        const m = {}; board.cells.forEach((k) => { m[k] = (m[k] || 0) + 1; });
        Object.keys(m).forEach((k) => { m[k] = perfect ? Math.ceil(m[k] * (1 + D.SHAFT.clearBonus)) : Math.floor(m[k] / 4); if (!m[k]) delete m[k]; });
        return { loot: m, dust: 0, win: perfect, x: perfect ? 1 : 0, best: 0 };
      }
      return { loot: Object.assign({}, res.loot), dust: 0, win: !!res.cleared, x: res.cleared && !res.flags ? 1 : 0, big: res.cleared && board.size >= shaftSize(shaftUps().length) ? 1 : 0, best: 0 };
    }
    if (id === 'fish') {
      const caught = perfect ? board.casts.map(() => true) : half ? board.casts.map((c, i) => i < 2) : (res.caught || []);
      const loot = {}; let dust = 0;
      board.casts.forEach((c, i) => { if (!caught[i]) return; Object.keys(c.catch).forEach((k) => { if (k === 'dust') dust += c.catch[k]; else loot[k] = (loot[k] || 0) + c.catch[k]; }); });
      return { loot, dust, win: caught.some(Boolean), x: 0, best: 0 };
    }
    if (id === 'lamps') {
      const solved = perfect || half || !!res.solved, moves = perfect ? board.par : half ? board.par + 6 : num(res.moves), par = solved && moves <= board.par;
      return solved ? { loot: { redstone: par ? 6 : 3 }, dust: 4 + (par ? 4 : 0), win: true, x: par ? 1 : 0, best: 0 } : { loot: {}, dust: 1, win: false, x: 0, best: 0 };
    }
    if (id === 'brew') {
      const solved = perfect || half || !!res.solved, tries = perfect ? 3 : half ? 7 : num(res.tries, 99);
      return solved ? { loot: { potion: 1 }, dust: tries <= 3 ? 6 : 3, win: true, x: tries <= 3 ? 1 : 0, best: 0 } : { loot: {}, dust: 1, win: false, x: 0, best: 0 };
    }
    if (id === 'notes') {
      const len = Math.min(gameById.notes.len, perfect ? gameById.notes.len : half ? 6 : Math.floor(num(res.len)));
      return { loot: {}, dust: Math.min(8, Math.floor(len / 2)), win: len >= 4, x: 0, best: len };
    }
    if (id === 'silver') {
      const m = board.max, sc = Math.max(0, Math.min(m, Math.floor(perfect ? m : half ? m / 2 : num(res.score))));
      return { loot: sc ? { iron: Math.floor(sc / 2), coal: sc } : {}, dust: Math.min(6, Math.floor(sc / 8)), win: sc >= m * 0.5, x: sc >= m * 0.85 ? 1 : 0, best: sc };
    }
    if (id === 'pairs') {
      const done = perfect || half || !!res.solved, turns = perfect ? 8 : half ? 16 : Math.max(8, Math.floor(num(res.turns, 99))), par = gameById.pairs.par;
      if (!done) return { loot: {}, dust: 1, win: false, x: 0, best: 0 };
      return { loot: { lapis: turns <= par ? 8 : 4, gold_ingot: turns <= 10 ? 2 : 0 }, dust: turns <= 10 ? 8 : turns <= par ? 6 : 3, win: true, x: turns <= 10 ? 1 : 0, best: 0 };
    }
    return { loot: {}, dust: 0, win: false, x: 0, best: 0 };
  }
  /** Bank a finished round, clamped to what that round could ever pay. */
  function gameBank(s, id, rw) {
    const st = s.g[id]; if (!st || st.b >= st.n) return false;
    const cap = gameMax(s.seed, id, st.b, tierOf(s), shaftLevel(s));
    Object.keys(obj(rw && rw.loot)).forEach((k) => { const c = Math.min(Math.floor(num(rw.loot[k])), cap.loot[k] || 0); if (c > 0) give(s, k, c); });
    s.dust += Math.min(Math.floor(num(rw && rw.dust)), cap.dust);
    st.b += 1;
    if (rw && rw.win) { st.w += 1; if (rw.x) st.x += 1; if (rw.big) st.big = num(st.big) + 1; }
    const len = gameById[id].len || 0; if (len) st.best = Math.max(st.best, Math.min(len, Math.floor(num(rw && rw.best))));
    refreshLore(s);
    return true;
  }

  /* ---------- missions and lore ---------- */
  const secretStepDone = (s, qid, i) => (SEC.S || []).some((e) => e.q === qid && e.i === i && s.sk[e.id]);
  function stepDone(s, q, i) {
    const st = q.steps[i];
    switch (st.t) {
      case 'made': return num(s.made[st.id]) >= st.n;
      case 'act': return num(s.uses[st.id]) >= st.n;
      case 'stat': return stat(s, st.id) >= st.n;
      case 'mark': return markReached(s, st.id);
      case 'game': return num(s.g[st.id] && s.g[st.id].b) >= st.n;
      case 'secret': return secretStepDone(s, q.id, i);
      default: return false;
    }
  }
  /** Move every mission forward as far as it can go by itself (hand-ins wait for questGive). */
  function questAdvance(s) {
    D.QUESTS.forEach((q) => {
      let i = num(s.q[q.id]);
      while (i < q.steps.length && q.steps[i].t !== 'give' && stepDone(s, q, i)) i++;
      if (i) s.q[q.id] = i;
    });
  }
  function questGive(s, qid) {
    const q = questById[qid], i = num(s.q[qid]), st = q && q.steps[i];
    if (!st || st.t !== 'give' || num(s.inv[st.item]) < st.n) return false;
    take(s, st.item, st.n); s.q[qid] = i + 1; questAdvance(s); return true;
  }
  function questClaim(s, qid) {
    const q = questById[qid];
    if (!q || has(s.qd, qid) || num(s.q[qid]) < q.steps.length) return false;
    s.qd.push(qid); s.dust += num(q.reward.dust); giveAll(s, q.reward.items); refreshLore(s);
    return true;
  }
  /** Every lore page the state has earned, in book order. */
  function loreAllowed(s) {
    return D.LORE.filter((l) => {
      const [k, v] = l.src.split(':');
      if (k === 'act') return num(s.uses[v]) >= 1;
      if (k === 'quest') return has(s.qd, v);
      if (k === 'fish') return num(s.got.page) >= Number(v);
      return false;
    }).map((l) => l.id);
  }
  function refreshLore(s) { s.lore = loreAllowed(s); }

  /* ---------- relics: upgrades made from every part of the game, kept forever ---------- */
  function relicMul(s, k) { let m = 1; (s.rl || []).forEach((id) => { const r = relicById[id]; if (r && typeof r[k] === 'number') m *= r[k]; }); return m; }
  function relicAdd(s, k) { let a = 0; (s.rl || []).forEach((id) => { const r = relicById[id]; if (r && typeof r[k] === 'number') a += r[k]; }); return a; }
  const relicOpen = (s, r) => !!r && (s.pres | 0) >= (r.pres || 0);
  function buyRelic(s, id) {
    const r = relicById[id];
    if (!r || has(s.rl, id) || !relicOpen(s, r) || !canAfford(s, r.cost)) return false;
    pay(s, r.cost); s.rl.push(id); return true;
  }

  /* ---------- puzzles: made by the server from a seed the page never sees, checked by their rules ---------- */
  function prng(seed) { let x = (seed >>> 0) || 0x9e3779b9; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
  /* Rail pieces by rotation, as the sides they join: N 1, E 2, S 4, W 8. 0 nothing, 1 straight, 2 curve. */
  const RAIL = [[0, 0, 0, 0], [10, 5, 10, 5], [3, 6, 12, 9]];
  const STEP = { 1: [-1, 0, 4], 2: [0, 1, 8], 4: [1, 0, 1], 8: [0, -1, 2] }; // leave by a side: [dy, dx, side you enter by]
  /** A rail puzzle: an n by n yard, the cart on the left edge (row r0), the chest on the right edge (row r1).
      t = piece kinds, o = how each is turned now (scrambled). The track that was laid is not kept. */
  function railMake(n, seed) {
    const r = prng(seed), seen = new Set(), path = [];
    const r0 = Math.floor(r() * n);
    const go = (y, x) => {
      path.push([y, x]); seen.add(y * n + x);
      if (x === n - 1 && path.length >= n + 2 && r() < 0.6) return true;
      const dirs = [1, 2, 4, 8];
      for (let i = dirs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [dirs[i], dirs[j]] = [dirs[j], dirs[i]]; }
      for (const d of dirs) { const [dy, dx] = STEP[d], ny = y + dy, nx = x + dx; if (ny >= 0 && nx >= 0 && ny < n && nx < n && !seen.has(ny * n + nx) && go(ny, nx)) return true; }
      if (x === n - 1) return true;
      path.pop(); return false;
    };
    go(r0, 0);
    const t = [], o = [];
    for (let i = 0; i < n * n; i++) { const q = r(); t.push(q < 0.2 ? 0 : q < 0.55 ? 1 : 2); o.push(Math.floor(r() * 4)); }
    path.forEach(([y, x], i) => {
      const side = (a, b) => (b[0] < a[0] ? 1 : b[1] > a[1] ? 2 : b[0] > a[0] ? 4 : 8);
      const inn = i ? side([y, x], path[i - 1]) : 8, out = i < path.length - 1 ? side([y, x], path[i + 1]) : 2;
      const m = inn | out, k = (m === 10 || m === 5) ? 1 : 2;
      t[y * n + x] = k; o[y * n + x] = Math.floor(r() * 4);
    });
    const pz = { k: 'rail', n, r0, r1: path[path.length - 1][0], t, o };
    if (railCheck(pz, o)) { const [y, x] = path[0]; o[y * n + x] = (o[y * n + x] + 1) % 4; }
    return pz;
  }
  /** Does the cart reach the chest with the pieces turned this way? */
  function railCheck(pz, rot) {
    const n = pz.n; if (!Array.isArray(rot) || rot.length !== n * n) return false;
    let y = pz.r0, x = 0, from = 8;
    for (let step = 0; step <= n * n; step++) {
      if (y < 0 || x < 0 || y >= n || x >= n) return false;
      const i = y * n + x, m = RAIL[pz.t[i]][(((Math.floor(num(rot[i])) % 4) + 4) % 4)];
      if (!(m & from)) return false;
      const out = m & ~from;
      if (x === n - 1 && out === 2) return y === pz.r1;
      const st = STEP[out]; if (!st) return false;
      y += st[0]; x += st[1]; from = st[2];
    }
    return false;
  }
  const runs = (line) => { const out = []; let k = 0; line.forEach((v) => { if (v) k++; else if (k) { out.push(k); k = 0; } }); if (k) out.push(k); return out; };
  /** A picture puzzle: only the numbers are kept (rows and cols), never the picture. Any picture that fits them counts. */
  function pixMake(n, seed) {
    const r = prng(seed), g = [];
    for (let i = 0; i < n * n; i++) g.push(r() < 0.58 ? 1 : 0);
    return pixClues(g, n);
  }
  function pixClues(g, n) {
    const rows = [], cols = [];
    for (let y = 0; y < n; y++) rows.push(runs(g.slice(y * n, y * n + n)));
    for (let x = 0; x < n; x++) { const c = []; for (let y = 0; y < n; y++) c.push(g[y * n + x]); cols.push(runs(c)); }
    return { k: 'pix', n, rows, cols };
  }
  function pixCheck(pz, cells) {
    const n = pz.n; if (!Array.isArray(cells) || cells.length !== n * n) return false;
    const g = cells.map((v) => (v === 1 || v === true ? 1 : 0)), same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    for (let y = 0; y < n; y++) if (!same(runs(g.slice(y * n, y * n + n)), pz.rows[y])) return false;
    for (let x = 0; x < n; x++) { const c = []; for (let y = 0; y < n; y++) c.push(g[y * n + x]); if (!same(runs(c), pz.cols[x])) return false; }
    return true;
  }
  const puzzleMake = (kind, n, seed) => (kind === 'pix' ? pixMake(n, seed) : railMake(n, seed));
  const puzzleCheck = (pz, sol) => !!pz && (pz.k === 'pix' ? pixCheck(pz, sol) : pz.k === 'rail' ? railCheck(pz, sol) : false);

  /* ---------- adventures: real time, supplies, a puzzle at the end ---------- */
  const advTotal = (s) => Object.keys(s.adv || {}).reduce((a, k) => a + num(s.adv[k]), 0);
  const advOpen = (s, def) => !!def && (s.pres | 0) >= def.pres && (!def.after || num(s.adv[def.after]) > 0);
  const advMins = (s, def) => def.mins * relicMul(s, 'adv');
  const advReadyAt = (s) => (s.av && advById[s.av.id] ? s.av.t0 + advMins(s, advById[s.av.id]) * 60000 : 0);
  /** Set off: pays the supplies and keeps the puzzle (made from pseed, which only the server knows). */
  function advStart(s, id, now, pseed) {
    const def = advById[id];
    if (s.av || !advOpen(s, def) || !canAfford(s, def.supplies)) return false;
    pay(s, def.supplies);
    s.av = { id, t0: now, pz: puzzleMake(def.puz, def.size, pseed) };
    return true;
  }
  /** Come back: { wait } before time, { wrong } for a puzzle not solved yet, or what was found. */
  function advClaim(s, sol, now) {
    if (!s.av || !advById[s.av.id]) return null;
    const def = advById[s.av.id], ready = advReadyAt(s);
    if (now < ready - 1500) return { wait: ready - now };
    if (!puzzleCheck(s.av.pz, sol)) return { wrong: true };
    giveAll(s, def.reward);
    const dust = dustGain(s, num(def.dust)); s.dust += dust;
    s.adv[def.id] = num(s.adv[def.id]) + 1; s.av = null;
    return { ok: true, id: def.id, items: Object.assign({}, def.reward), dust };
  }
  /** Turn back: the supplies are gone, nothing is found. */
  function advQuit(s) { if (!s.av) return false; s.av = null; return true; }

  /* ---------- trials: what a prestige asks for besides ore ---------- */
  function trialList(p) {
    const T = D.TRIALS || [];
    if (p < T.length) return T[p] || [];
    const L = D.TRIAL_LATE, k = p - (T.length - 1), at = (a) => Math.floor(a[0] + a[1] * k);
    return [
      { s: 'advs', n: at(L.advs), txt: 'Finish ' + at(L.advs) + ' adventures' },
      { s: 'wins', n: at(L.wins), txt: 'Win ' + at(L.wins) + ' minigames' },
      { s: 'adv:a_deep', n: at(L.deep), txt: 'Survive the Deep Dark ' + at(L.deep) + ' times' },
      { give: 'ancient_coin', n: at(L.coin), txt: 'Hand in ' + at(L.coin) + ' Ancient Coins' },
      { give: 'void_pearl', n: at(L.pearl), txt: 'Hand in ' + at(L.pearl) + ' Void Pearl' + (at(L.pearl) > 1 ? 's' : '') },
    ];
  }
  /** Everything the next prestige asks for, with how far along you are. A goal asked for twice keeps its biggest number. */
  function trialsFor(s) {
    const p = (s.pres | 0) + 1, m = {};
    for (let k = 2; k <= p; k++) {
      trialList(k).forEach((r) => {
        if (r.give && k !== p) return;
        const key = r.give ? 'give:' + r.give : r.s;
        if (!m[key] || num(r.n) > m[key].need) m[key] = { key, txt: r.txt, need: Math.max(1, num(r.n)), give: r.give || null };
      });
    }
    return Object.values(m).map((x) => Object.assign(x, { have: x.give ? num(s.inv[x.give]) : stat(s, x.key) }));
  }
  const trialsLeft = (s) => trialsFor(s).filter((x) => x.have < x.need);

  /* ---------- prestige ---------- */
  const tokenGain = (s) => Math.floor(Math.pow(s.life / D.PRESTIGE.div, D.PRESTIGE.exp || 0.5) * (has(s.karma, 'k_tok') ? 1.25 : 1) * (has(s.karma, 'k_tok2') ? 1.25 : 1));
  const prestigeMin = (s) => { const P = D.PRESTIGE, n = P.need, p = s.pres | 0; return Math.pow(10, p < n.length ? n[p] : n[n.length - 1] + P.late * (p - n.length + 1)); };
  const canPrestige = (s) => s.life >= prestigeMin(s) && trialsLeft(s).length === 0;
  function prestige(s) {
    if (!canPrestige(s)) return false;
    trialsFor(s).forEach((x) => { if (x.give) take(s, x.give, x.need); });
    s.tok += tokenGain(s); s.pres += 1;
    s.ore = has(s.karma, 'k_head3') ? 1e12 : has(s.karma, 'k_head2') ? 1e6 : has(s.karma, 'k_head') ? 1000 : 0; s.life = 0;
    s.gens = D.GENS.map(() => 0); s.ups = []; s.sock = {}; s.hitB = 0;
    return true;
  }
  /** Keep a save one the game could reach: the prestige shop within the karma earned (first bought kept first),
      and a pickaxe its realm allows. */
  function tidy(s) {
    let left = karmaEarned(s);
    s.karma = s.karma.filter((id) => { const k = D.KARMA.find((x) => x.id === id); if (!k || k.cost > left) return false; left -= k.cost; return true; });
    const tier = tierOf(s); while (s.pk > 0 && D.FORGE[s.pk].realm > tier) s.pk--;
    return s;
  }
  /** Admin tool: put a save at another prestige the way the game would have it. A fresh run there; tokens cut (or
      topped up) to what that prestige gives; the prestige shop and pickaxe brought within it; prestige advancements
      above it taken away (and the ones below it given). Dust, items, charms, skins and crates are kept. */
  function movePrestige(s, p) {
    p = Math.max(0, Math.min(1000, Math.floor(num(p))));
    const down = p < s.pres;
    s.pres = p;
    s.tok = down ? Math.min(num(s.tok), tokenFloor(p)) : Math.max(num(s.tok), tokenFloor(p));
    s.ore = 0; s.life = 0; s.gens = D.GENS.map(() => 0); s.ups = []; s.sock = {}; s.hitB = 0;
    tidy(s);
    s.ach = s.ach.filter((id) => { const a = D.ACH.find((x) => x.id === id); return !(a && a.s === 'pres' && a.n > p); });
    checkAch(s);
    return s;
  }
  /** A guest linking an account at Prestige 1: keep only what an honest first prestige could hold. */
  function importGuest(g, seed, verify) {
    const s = fresh(seed);
    s.pres = 1; s.tok = Math.min(D.PRESTIGE.importCap, Math.max(1, Math.floor(num(g && g.tok))));
    s.all = D.PRESTIGE.min;
    s.pk = Math.min(4, Math.max(0, Math.floor(num(g && g.pk))));
    const pre = new Set(D.ACH.filter((a) => a.pre).map((a) => a.id));
    s.ach = ((g && Array.isArray(g.ach)) ? g.ach : []).filter((id) => pre.has(id));
    ((g && Array.isArray(g.eggs)) ? g.eggs : []).slice(0, 50).forEach((id) => addEgg(s, id));
    if (verify) Object.keys(obj(g && g.sk)).slice(0, 60).forEach((id) => addSecret(s, id, g.sk[id], verify));
    return s;
  }

  /* ---------- achievements and points ---------- */
  function stat(s, k) {
    switch (k) {
      case 'breaks': case 'clicks': case 'life': case 'all': case 'pres': case 'jerry': case 'opened': case 'xn': case 'bed': case 'pk': case 'bif': case 'shL': return num(s[k]);
      case 'shw': return num(s.g.shaft && s.g.shaft.w);
      case 'known': return (s.known || []).length;
      case 'charms': return s.charms.length;
      case 'advs': return advTotal(s);
      case 'rl': return s.rl.length;
      case 'rlall': return D.RELICS.every((r) => has(s.rl, r.id)) ? 1 : 0;
      case 'wins': return D.GAMES.reduce((a, x) => a + num(s.g[x.id] && s.g[x.id].w), 0);
      case 'loren': return (s.lore || []).length;
      case 'ups': return s.ups.length;
      case 'syn': return synLit(s).length;
      case 'ench': return Object.keys(s.ench || {}).length;
      case 'enchmax': return Math.max(0, ...Object.values(s.ench || {}).map((x) => num(x)));
      case 'gmin': return Math.min(...D.GENS.map((g, i) => num(s.gens[i])));
      case 'perfect': return synLit(s).length === D.SYN.length && D.GENS.every((g, i) => s.gens[i] > 0 && s.sock[i] === g.fav) ? 1 : 0;
      case 'madeall': return D.RECIPES.every((r) => r.station === 'down' || num(s.made[r.id]) > 0) ? 1 : 0;
      case 'lore': return s.lore.length;
      case 'quests': return s.qd.length;
      case 'fishtypes': return D.FISH.filter((f) => num(s.got[f]) > 0).length;
      default: {
        const i = k.indexOf(':');
        if (i < 0) return /^g\d+$/.test(k) ? num(s.gens[Number(k.slice(1))]) : 0;
        const a = k.slice(0, i), b = k.slice(i + 1);
        if (a === 'ore') return num(s.ores[b]);
        if (a === 'xw') return num(s.xw[b]);
        if (a === 'made') return num(s.made[b]);
        if (a === 'uses') return num(s.uses[b]);
        if (a === 'got') return num(s.got[b]);
        if (a === 'mark') return markReached(s, b) ? 1 : 0;
        if (a === 'adv') return num(s.adv && s.adv[b]);
        if (a === 'g') { const [gid, f] = b.split(':'); return num(s.g[gid] && s.g[gid][f]); }
        return 0;
      }
    }
  }
  const achDone = (s, a) => stat(s, a.s) >= a.n;
  function achievements(s) { return D.ACH.filter((a) => has(s.ach, a.id) || achDone(s, a)).map((a) => a.id); }
  /** Add newly earned achievements; returns the new ones. Earned ones are never taken away. */
  function checkAch(s) {
    const now = [];
    D.ACH.forEach((a) => { if (!has(s.ach, a.id) && achDone(s, a)) { s.ach.push(a.id); now.push(a); } });
    return now;
  }
  function addEgg(s, id) { if (!eggById[id] || has(s.eggs, id)) return false; s.eggs.push(id); return true; }
  /** A found secret. The page found it by decrypting; the server passes verify to prove it. */
  function addSecret(s, id, key, verify) {
    if (!secGet(id) || s.sk[id] || typeof key !== 'string' || key.length > 64) return false;
    if (verify && !verify(id, key)) return false;
    s.sk[id] = key; return true;
  }
  const secretList = () => SEC.S || [];
  function points(s) {
    let ap = 0;
    D.ACH.forEach((a) => { if (has(s.ach, a.id)) ap += a.ap; });
    (D.RETIRED || []).forEach((a) => { if (has(s.ach, a.id)) ap += a.ap; });
    s.eggs.forEach((id) => { if (eggById[id]) ap += eggById[id].ap; });
    Object.keys(s.sk || {}).forEach((id) => { const e = secGet(id); if (e) ap += e.ap || 0; });
    return ap;
  }

  /* ---------- time gates ---------- */
  /**
   * How many uses of something with a cooldown fit in this window. prevLast: the last use the server accepted;
   * sentLast: the last use the page says it made; winStart: when the window began (server time).
   * The page's clock may be off by up to R.skewMs. Returns { n, last }.
   */
  function gate(prevLast, sentLast, want, everyMs, winStart, now) {
    prevLast = num(prevLast);
    const lo = Math.max(prevLast ? prevLast + everyMs : 0, winStart) - R.skewMs;
    const last = Math.min(now, Math.floor(num(sentLast)));
    if (!(want > 0) || last < lo) return { n: 0, last: prevLast };
    return { n: Math.min(want, Math.floor((last - lo) / everyMs) + 1), last: Math.max(last, prevLast) };
  }

  /* ---------- the server's check ----------
     The save check runs on the server only and is not in this file. The server plugs it in with useChecker. */
  let checker = null;
  const INNER = { shaftLevel, D, R, OREIDX, upById, BEDROCK, S_CRATE, recById, questById, rnd, clone, num, has, obj, sheepName, normalize, applyAlias, tierOf, genRun, levelOf, rate, clickFrac, bpOf, hitsBy, bedrockPossible, oreValue, clickFlat, relValue, oreMul, crateChance, offlineCap, dustGain, offlineMul, oreAt, isItem, pay, give, jerryReward, crateReward, applyCrate, enchCost, karmaEarned, karmaSpent, sockCost, recCost, stationFor, craft, markReached, broken, actLoot, act, gameMax, stepDone, refreshLore, checkAch, addEgg, addSecret, gate };
  function useChecker(make) { checker = typeof make === 'function' ? make(INNER) : null; return !!checker; }
  const hasChecker = () => !!checker;
  function bound(prev, sent, opts) { if (!checker) throw new Error('The save check is not loaded.'); return checker(prev, sent, opts); }

  /** Time away for a returning player: what the page and the server both credit. */
  function offline(s, elapsedMs, member) {
    const sec = Math.max(0, Math.min(elapsedMs / 1000, offlineCap(s, member)));
    if (sec < 30) return 0;
    const g = rate(s) * sec * offlineMul(s, member);
    s.ore += g; s.life += g; s.all += g;
    return g;
  }

  /* ---------- the daily reward (D.DAILY): server-owned on accounts (dy), claimed through the server ---------- */
  const DAY_MS = 86400000;
  /** Where the streak stands at `now`: ready (a claim is waiting), the streak a claim would make, and when the next one opens. */
  function daily(s, now, member) {
    const d = s.dy && typeof s.dy === 'object' ? s.dy : { d: 0, n: 0 }, today = Math.floor(now / DAY_MS), last = Math.floor(num(d.d)), n = Math.floor(num(d.n));
    const gap = today - last, ready = gap >= 1, keep = n > 0 && (gap <= 1 || (member && gap <= 2));
    const next = ready ? (keep ? n + 1 : 1) : n;
    return { ready, streak: n, next, day: today, lost: ready && !keep && n > 1, kept: ready && keep && gap === 2, opens: (today + 1) * DAY_MS, cycle: ((Math.max(1, next) - 1) % D.DAILY.length) + 1 };
  }
  /** Claim today's reward. Returns what it gave, or null when today's is taken already. */
  function dailyClaim(s, now, member) {
    const st = daily(s, now, member); if (!st.ready) return null;
    const rw = D.DAILY[st.cycle - 1], dust = dustGain(s, rw.dust);
    s.dy = { d: st.day, n: st.next }; s.cb = num(s.cb) + rw.crates; s.dust = num(s.dust) + dust;
    return { n: st.next, day: st.cycle, crates: rw.crates, dust, lost: st.lost, kept: st.kept };
  }

  return {
    VERSION, DV, dataVersion, rnd, streamOf, fresh, clone, normalize, migrate, MIGRATIONS, prestigeMin, tierOf, msMult, genCost, genRun, maxAfford, rate, clickVal, clickFrac, genRate, oreBuff, allMult, setBonus, synLit,
    crateChance, offlineCap, offlineMul, sheepName, tidy, movePrestige, tokens, tokenFloor, dustGain, keyRepeatMs, expMins, clickFlat, breakGain, relValue, realmAvg, oreAt, nextBlock, breakBlock, skipBlock, tick, sockMul, bp, bpOf, hitsBy, hitsFor, bedrockPossible, oreValue,
    forgeNext, forgeReady, forgeUp, canAfford, sockCost, socket, jerryReward, applyJerry, jerryClick, crateReward, applyCrate, unopened, openCrate, reelPreview,
    adoptFrenzy, reelLanded, daily, dailyClaim, expStart, expClaim, expReadyAt, upAvailable, cheapest, buyGen, buyUp, enchCost, buyEnch, karmaEarned, karmaSpent, buyKarma, tokenGain, canPrestige, prestige, importGuest,
    gridCanon, gridExact, matchRecipe, recCost, craft, stationFor, marks, markReached, act, actReady, actLoot, toolUses, broken, lootRoll, give, take,
    shaftCells, shaftCreepers, shaftMax, shaftClears, shaftLevel, shaftLv, shaftSize, shaftUp, gameOpen, gameReady, gameStart, gameBoard, gameMax, gameReward, gameBank, lampPress, brewScore, brewMarks,
    relicMul, relicOpen, buyRelic, railMake, railCheck, pixMake, pixClues, pixCheck, puzzleMake, puzzleCheck, RAIL, advTotal, advOpen, advMins, advReadyAt, advStart, advClaim, advQuit,
    trialList, trialsFor, trialsLeft,
    questAdvance, questGive, questClaim, stepDone, loreAllowed, refreshLore, addSecret, secretList,
    stat, achDone, achievements, checkAch, addEgg, points, gate, bound, useChecker, hasChecker, offline, levelOf, oreMul,
  };
});