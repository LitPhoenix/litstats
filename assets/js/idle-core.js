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
  const gameFresh = () => ({ n: 0, b: 0, t: 0, w: 0, x: 0, best: 0 });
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
      g, uses: {}, last: {}, made: {}, pok: {}, sk: {}, q: {}, qd: [], lore: [], held: null, sheep: '',
      ach: [], eggs: [],
    };
  }
  const OBJS = ['inv', 'got', 'sock', 'ores', 'ench', 'xw', 'uses', 'last', 'made', 'pok', 'sk', 'q', 'g'];
  const ARRS = ['known', 'tried', 'ups', 'karma', 'charms', 'skins', 'ach', 'eggs', 'qd', 'lore'];
  /** Fill in anything a save is missing. Never drops an id it does not know (a later update may know it). */
  /** The sheep's name tag: plain text, at most 20 characters. */
  const sheepName = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 20) : '');
  function normalize(s) {
    const f = fresh(s.seed || 1);
    Object.keys(f).forEach((k) => { if (s[k] === undefined) s[k] = f[k]; });
    OBJS.forEach((k) => { if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; });
    ARRS.forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
    s.sheep = sheepName(s.sheep);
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
      (SEC.S || []).map((e) => [e.id, e.k, e.ap || 0, e.q || '', e.i || 0])], (k, v) => (k[0] === '_' ? undefined : v))).toString(36);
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
    return c;
  }
  function offlineCap(s, member) { return (member ? R.offlineCapMember : R.offlineCap) + (has(s.karma, 'k_off') ? 7200 : 0) + (has(s.karma, 'k_off2') ? 14400 : 0) + (has(s.karma, 'k_off3') ? 14400 : 0); }
  /** Dust from crates, Jerry and raids, with Dust Collector. */
  const dustGain = (s, n) => Math.floor(n * (has(s.karma, 'k_dust') ? 1.5 : 1));
  /** How often a held Space or Enter swings (Haste I to III), never past the click limit. */
  const keyRepeatMs = (s) => Math.max(1000 / R.clickLimit, has(s.karma, 'k_haste3') ? 125 : has(s.karma, 'k_haste2') ? 1000 / 6 : has(s.karma, 'k_haste1') ? 200 : R.keyRepeatMs);
  function offlineMul(s, member) {
    let m = member ? R.memberOffline : 1;
    s.charms.forEach((id) => { if (charmById[id] && charmById[id].off) m *= charmById[id].off; });
    return m;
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
  /** What the next crates would be, for the reel's near-misses (a few neighbours only). */
  function reelPreview(s, n, count) { const out = []; for (let i = 0; i < count; i++) out.push(crateReward(s.seed, n + 1 + i)); return out; }

  /* ---------- raids ---------- */
  const expById = byId(D.EXPS);
  function expStart(s, id, now) {
    if (s.exp || !expById[id]) return false;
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
  const markReached = (s, id) => !!markById[id] && s.breaks >= markById[id].at;
  const marks = (s) => D.MARKS.filter((m) => s.breaks >= m.at).map((m) => m.id);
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
  const N7 = D.SHAFT.size;
  /** The ore under every cell of shaft n (creepers are placed around the first dig). */
  function shaftCells(seed, n, tier) {
    const pl = D.ORES.filter((o) => !o.timed && o.tier <= tier), w = pl.map((o) => Math.pow(o.w, D.SHAFT.flat));
    const tot = w.reduce((a, x) => a + x, 0), out = [];
    for (let k = 0; k < N7 * N7; k++) {
      let r = rnd(seed, n * 64 + k, S_SHAFT) * tot, pick = pl[0].id;
      for (let j = 0; j < pl.length; j++) { r -= w[j]; if (r < 0) { pick = pl[j].id; break; } }
      out.push(pick);
    }
    return out;
  }
  const near7 = (k) => { const x = k % N7, y = Math.floor(k / N7), o = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if ((dx || dy) && nx >= 0 && ny >= 0 && nx < N7 && ny < N7) o.push(ny * N7 + nx); } return o; };
  /** Can a careful player clear this layout from `first` by logic alone (no coin flips)? */
  function shaftClears(creepers, first) {
    const total = N7 * N7, M = creepers.length, bad = new Set(creepers), open = new Set(), known = new Set();
    const dig = (k) => { const st = [k]; while (st.length) { const q = st.pop(); if (open.has(q)) continue; open.add(q); if (!near7(q).some((z) => bad.has(z))) near7(q).forEach((z) => { if (!open.has(z)) st.push(z); }); } };
    dig(first);
    for (let guard = 0; guard < 200 && open.size < total - M; guard++) {
      const cons = [];
      open.forEach((k) => {
        const nb = near7(k), cl = nb.filter((z) => !open.has(z) && !known.has(z));
        if (cl.length) cons.push({ cells: cl, n: nb.filter((z) => bad.has(z)).length - nb.filter((z) => known.has(z)).length });
      });
      const safe = new Set(), mines = new Set();
      cons.forEach((c) => { if (c.n === 0) c.cells.forEach((z) => safe.add(z)); else if (c.n === c.cells.length) c.cells.forEach((z) => mines.add(z)); });
      // one number's cells inside another's: the cells left over hold the difference
      if (!safe.size && !mines.size) cons.forEach((a) => cons.forEach((b) => {
        if (a === b || a.cells.length >= b.cells.length || !a.cells.every((z) => b.cells.includes(z))) return;
        const rest = b.cells.filter((z) => !a.cells.includes(z)), d = b.n - a.n;
        if (d === 0) rest.forEach((z) => safe.add(z)); else if (d === rest.length) rest.forEach((z) => mines.add(z));
      }));
      if (!safe.size && !mines.size && known.size === M) for (let k = 0; k < total; k++) if (!open.has(k) && !known.has(k)) safe.add(k);
      if (!safe.size && !mines.size) return false;
      mines.forEach((z) => known.add(z)); safe.forEach((z) => dig(z));
    }
    return open.size >= total - M;
  }
  /** Where the creepers sit, once the first cell is known (that cell and its neighbours are always safe).
      A layout that would end in a coin flip is thrown away and the next one tried, so every board can be read. */
  function shaftCreepers(seed, n, first) {
    const fx = first % N7, fy = Math.floor(first / N7);
    let firstTry = null;
    for (let a = 0; a < 400; a++) {
      const st = a ? streamOf('shaft:try') + a : S_SHAFT + 1, cand = [];
      for (let k = 0; k < N7 * N7; k++) { const x = k % N7, y = Math.floor(k / N7); if (Math.abs(x - fx) <= 1 && Math.abs(y - fy) <= 1) continue; cand.push([rnd(seed, n * 64 + k, st), k]); }
      cand.sort((p, q) => p[0] - q[0]);
      const cr = cand.slice(0, D.SHAFT.creepers).map((c) => c[1]);
      if (!firstTry) firstTry = cr;
      if (shaftClears(cr, first)) return cr;
    }
    return firstTry;
  }
  /** The most a shaft can pay: every cell, plus the clear bonus. */
  function shaftMax(seed, n, tier) {
    const m = {}; shaftCells(seed, n, tier).forEach((id) => { m[id] = (m[id] || 0) + 1; });
    Object.keys(m).forEach((k) => { m[k] = Math.ceil(m[k] * (1 + D.SHAFT.clearBonus)); });
    return m;
  }
  function gameOpen(s, id) {
    const g = gameById[id]; if (!g) return false;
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
  function gameBoard(seed, id, n, tier) {
    const S = streamOf(id);
    if (id === 'shaft') return { cells: shaftCells(seed, n, tier) };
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
    return {};
  }
  function lampPress(lit, c, N) {
    const x = c % N;
    [c, c - N, c + N, x > 0 ? c - 1 : -1, x < N - 1 ? c + 1 : -1].forEach((q) => { if (q >= 0 && q < N * N) lit[q] = !lit[q]; });
    return lit;
  }
  /** Mastermind marks: right ingredient in the right slot, and right ingredient in the wrong slot. */
  function brewScore(code, guess) {
    let right = 0; const a = {}, b = {};
    code.forEach((c, i) => { if (guess[i] === c) right++; else { a[c] = (a[c] || 0) + 1; b[guess[i]] = (b[guess[i]] || 0) + 1; } });
    let close = 0; Object.keys(a).forEach((c) => { close += Math.min(a[c], b[c] || 0); });
    return { right, close };
  }
  /** The most a round can pay: what the server lets a bank add. { loot, dust } (loot may hold 'page'). */
  function gameMax(seed, id, n, tier) {
    if (id === 'shaft') return { loot: shaftMax(seed, n, tier), dust: 0 };
    if (id === 'fish') {
      const loot = {}; let dust = 0;
      gameBoard(seed, 'fish', n, tier).casts.forEach((c) => Object.keys(c.catch).forEach((k) => { if (k === 'dust') dust += c.catch[k]; else loot[k] = (loot[k] || 0) + c.catch[k]; }));
      return { loot, dust };
    }
    if (id === 'lamps') return { loot: { redstone: 6 }, dust: 8 };
    if (id === 'brew') return { loot: { potion: 1 }, dust: 6 };
    if (id === 'notes') return { loot: {}, dust: 8 };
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
      return { loot: Object.assign({}, res.loot), dust: 0, win: !!res.cleared, x: res.cleared && !res.flags ? 1 : 0, best: 0 };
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
    return { loot: {}, dust: 0, win: false, x: 0, best: 0 };
  }
  /** Bank a finished round, clamped to what that round could ever pay. */
  function gameBank(s, id, rw) {
    const st = s.g[id]; if (!st || st.b >= st.n) return false;
    const cap = gameMax(s.seed, id, st.b, tierOf(s));
    Object.keys(obj(rw && rw.loot)).forEach((k) => { const c = Math.min(Math.floor(num(rw.loot[k])), cap.loot[k] || 0); if (c > 0) give(s, k, c); });
    s.dust += Math.min(Math.floor(num(rw && rw.dust)), cap.dust);
    st.b += 1;
    if (rw && rw.win) { st.w += 1; if (rw.x) st.x += 1; }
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

  /* ---------- prestige ---------- */
  const tokenGain = (s) => Math.floor(Math.pow(s.life / D.PRESTIGE.div, D.PRESTIGE.exp || 0.5) * (has(s.karma, 'k_tok') ? 1.25 : 1) * (has(s.karma, 'k_tok2') ? 1.25 : 1));
  const prestigeMin = (s) => { const P = D.PRESTIGE, n = P.need, p = s.pres | 0; return Math.pow(10, p < n.length ? n[p] : n[n.length - 1] + P.late * (p - n.length + 1)); };
  const canPrestige = (s) => s.life >= prestigeMin(s);
  function prestige(s) {
    if (!canPrestige(s)) return false;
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
      case 'breaks': case 'clicks': case 'life': case 'all': case 'pres': case 'jerry': case 'opened': case 'xn': case 'bed': case 'pk': case 'bif': return num(s[k]);
      case 'shw': return num(s.g.shaft && s.g.shaft.w);
      case 'known': return (s.known || []).length;
      case 'charms': return s.charms.length;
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

  /* ---------- the server's check ---------- */
  const addTo = (bag, k, n) => { if (n > 0) bag[k] = (bag[k] || 0) + n; };
  const addBag = (bag, src, times) => Object.keys(src || {}).forEach((k) => addTo(bag, k, src[k] * (times || 1)));
  const POKE_RE = /^[a-z_]{2,16}$/;
  /**
   * Take the last accepted state `prev` and the one the page sent, and return what the server will keep.
   * Anything the page could make up is rebuilt from the seed or capped by what the seed allows.
   * opts: { now, member, soft, verify }. soft turns every strike into a quiet fix (old data, a save one behind).
   * Returns { state, strikes, flags, clamps, gross }: flags count against the player, clamps are quiet fixes.
   */
  function bound(prev0, sent, opts) {
    opts = opts || {};
    const now = opts.now || Date.now(), member = !!opts.member, soft = !!opts.soft, verify = opts.verify || null;
    const flags = [], clamps = []; let gross = false;
    const prev = normalize(clone(prev0));
    const winStart = num(prev.t, now);
    const dtSec = Math.max(0, Math.min(86400 * 3, (now - winStart) / 1000));
    const hard = (why, g) => { if (soft) { if (!has(clamps, why)) clamps.push(why); return; } if (!has(flags, why)) flags.push(why); if (g) gross = true; };
    const quiet = (why) => { if (!has(clamps, why)) clamps.push(why); };
    /* how far over the limit: a little is fixed quietly, a lot is a strike, absurd always counts */
    const judge = (why, over, room, abs, softOnly) => {
      if (!(over > 0)) return;
      if (over > room * (R.grossMul - 1) + abs * 10) { if (softOnly) quiet(why); else hard(why, true); }
      else if (over > room * (R.hardMul - 1) + abs) { if (softOnly) quiet(why); else hard(why); }
      else quiet(why);
    };
    if (!sent || typeof sent !== 'object') { prev.t = now; return { state: prev, strikes: 0, flags, clamps, gross }; }
    /* a tab still running the old page names renamed things by their old ids: read them as the new ones */
    sent = clone(sent); applyAlias(sent);
    const next = clone(prev);

    /* counters only move forward and only as fast as a person can */
    const clicksRaw = Math.max(0, Math.floor(num(sent.clicks)) - prev.clicks);
    const clickCap = Math.floor(R.clicksPerSec * Math.min(dtSec, 86400) + 30);
    const clicks = Math.min(clicksRaw, clickCap); judge('clicks', clicksRaw - clickCap, clickCap, 60);
    const sentPk = Math.min(D.FORGE.length - 1, Math.max(prev.pk, Math.floor(num(sent.pk))));
    const sentEff = Math.min(20, Math.max(levelOf(prev, 'eff'), Math.floor(num(sent.ench && sent.ench.eff))));
    const power = bpOf(sentPk, sentEff), tier = tierOf(prev), pres = prev.pres;
    /* every break costs the swings its ore needs with the best pickaxe this window could have held,
       starting with the swings already in the half-mined block */
    const breaksRaw = Math.max(0, Math.floor(num(sent.breaks)) - prev.breaks);
    let hitsLeft = clicks + num(prev.hitB) + 1, breaks = 0;
    while (breaks < breaksRaw && breaks < R.maxDerive) {
      const o = D.ORES[oreAt(prev.seed, prev.breaks + breaks, tier, pres)], h = o.timed ? 1 : hitsBy(o, power);
      if (h > hitsLeft) break;
      hitsLeft -= h; breaks++;
    }
    judge('breaks', breaksRaw - breaks, breaks, 3);
    const nb = D.ORES[oreAt(prev.seed, prev.breaks + breaks, tier, pres)];
    next.hitB = nb.timed ? 0 : Math.max(0, Math.min(hitsLeft - 1, hitsBy(nb, power) - 1, sent.hitB == null ? hitsLeft : Math.floor(num(sent.hitB))));
    const bedRaw = Math.max(0, Math.floor(num(sent.bed)) - prev.bed), bedCap = Math.floor(dtSec / (R.bedEvery - 1)) + 3;
    next.bed = prev.bed + Math.min(bedRaw, bedCap); judge('bed', bedRaw - bedCap, bedCap, 2);
    const jerryRaw = Math.max(0, Math.floor(num(sent.jerry)) - prev.jerry), jerryCap = Math.floor(dtSec / R.jerryEvery) + 1;
    const jerry = Math.min(jerryRaw, jerryCap); judge('jerry', jerryRaw - jerryCap, jerryCap, 2);
    next.clicks = prev.clicks + clicks; next.breaks = prev.breaks + breaks; next.jerry = prev.jerry + jerry;
    /* world clicks: only counted, never paid, so they are only capped */
    const pokCap = Math.floor(R.pokeRate * dtSec + 20);
    Object.keys(obj(sent.pok)).slice(0, 40).forEach((k) => { if (POKE_RE.test(k)) next.pok[k] = num(prev.pok[k]) + Math.min(pokCap, Math.max(0, Math.floor(num(sent.pok[k])) - num(prev.pok[k]))); });

    /* what was bought: only forward, and only things that exist */
    next.gens = D.GENS.map((g, i) => Math.max(prev.gens[i], Math.floor(num(sent.gens && sent.gens[i]))));
    for (let i = D.GENS.length; i < prev.gens.length; i++) next.gens[i] = prev.gens[i];
    const sentUps = [...new Set([].concat(Array.isArray(sent.ups) ? sent.ups.slice(0, 200) : []).filter((id) => upById[id]))];
    prev.ups.forEach((id) => { if (!has(sentUps, id)) sentUps.push(id); });
    next.ups = sentUps;
    D.ENCH.forEach((e) => { const l = Math.min(e.max, Math.max(levelOf(prev, e.id), Math.floor(num(sent.ench && sent.ench[e.id])))); if (l) next.ench[e.id] = l; });
    const sentKarma = [...new Set(Array.isArray(sent.karma) ? sent.karma.slice(0, 50).filter((id) => D.KARMA.some((k) => k.id === id)) : [])];
    prev.karma.forEach((id) => { if (!has(sentKarma, id)) sentKarma.push(id); });
    next.karma = sentKarma; next.pk = sentPk;
    // only what this page added can be over budget: a save the server wrote (an admin move) is never the player's doing
    if (sentKarma.some((id) => !has(prev.karma, id)) && karmaSpent(next) > karmaEarned(next)) { next.karma = prev.karma.slice(); hard('karma'); }
    const sentSock = obj(sent.sock), sockSpend = {};
    D.GENS.forEach((g, i) => {
      const id = sentSock[i];
      if (typeof id !== 'string' || !OREIDX.hasOwnProperty(id) || id === prev.sock[i] || !(next.gens[i] > 0)) return;
      next.sock[i] = id; addTo(sockSpend, id, sockCost(id));
    });

    /* secrets: each one has to decrypt with the key the page found */
    let newSec = 0;
    Object.keys(obj(sent.sk)).slice(0, 200).forEach((id) => {
      if (next.sk[id] || newSec >= R.maxNewSecrets) return;
      if (verify && addSecret(next, id, sent.sk[id], verify)) newSec++;
    });
    let newEggs = 0;
    (Array.isArray(sent.eggs) ? sent.eggs.slice(0, 60) : []).forEach((id) => { if (newEggs < R.maxNewEggs && addEgg(next, id)) newEggs++; });

    /* crafting: only real recipes (secret ones decrypt with their key) */
    const income = {}, gotIn = {}, made = {}; let craftTotal = 0;
    const recOf = (id) => { if (recById[id]) return recById[id]; if (id[0] !== 'x' || !verify) return null; const sid = id.slice(1), key = next.sk[sid]; const p = key ? verify(sid, key) : null; return p && p.out ? p : null; };
    Object.keys(obj(sent.made)).slice(0, 100).forEach((id) => {
      const d = Math.max(0, Math.floor(num(sent.made[id])) - num(prev.made[id])); if (!d) return;
      const rec = recOf(id); if (!rec) return;
      const k = Math.min(d, Math.max(0, R.maxCraft - craftTotal)); if (k < d) quiet('craft');
      if (k) { made[id] = { rec, k }; craftTotal += k; }
    });
    const madeOut = () => { const o = {}; Object.keys(made).forEach((id) => addBag(o, made[id].rec.out, made[id].k)); return o; };
    /* a station or tool counts if it was in the chest or was made in this window */
    const haveTool = (t, extra) => num(prev.inv[t]) > 0 || (madeOut()[t] || 0) > 0 || ((extra && extra[t]) || 0) > 0;
    Object.keys(made).forEach((id) => { const st = stationFor(made[id].rec); if (st && !haveTool(st)) { delete made[id]; hard('craft'); } });

    /* world actions: cooldowns on the server's clock, tools and landmarks required */
    const sentUses = obj(sent.uses), sentLast = obj(sent.last), actLootIn = {}; let actFz = 0, actDust = 0;
    const used = {};
    D.ACTS.forEach((a) => {
      const p = num(prev.uses[a.id]), want = Math.max(0, Math.floor(num(sentUses[a.id])) - p); if (!want) return;
      let n = 0, last = num(prev.last[a.id]);
      const ok = (!a.mark || markReached(next, a.mark)) && (!a.tool || haveTool(a.tool, actLootIn));
      if (ok) {
        if (a.once) n = p ? 0 : 1;
        else { const r = gate(prev.last[a.id], sentLast[a.id], want, a.every * 1000, winStart, now); n = r.n; last = r.last; }
      }
      if (!ok) hard('act:' + a.id); else if (want - n > 1) hard('act:' + a.id); else if (want > n) quiet('act:' + a.id);
      if (!n) return;
      used[a.id] = n; next.uses[a.id] = p + n; if (!a.once) next.last[a.id] = last;
      for (let k = p; k < p + n; k++) addBag(actLootIn, actLoot(prev.seed, a.id, k));
      actFz += (a.fz || 0) * n; actDust += (a.dust || 0) * n;
    });

    /* the game menu: one start per cooldown, a bank per start, never more than a perfect round */
    const sentG = obj(sent.g), gameIn = {}; let gameDust = 0, pages = 0;
    D.GAMES.forEach((gd) => {
      const pg = prev.g[gd.id], sg = obj(sentG[gd.id]), ng = next.g[gd.id];
      const want = Math.max(0, Math.floor(num(sg.n)) - pg.n);
      let n = 0;
      if (want) {
        const open = (!gd.mark || markReached(next, gd.mark)) && (!gd.tool || haveTool(gd.tool, actLootIn));
        if (!open) hard('game:' + gd.id);
        else {
          const r = gate(pg.t, sg.t, want, gd.every * 1000, winStart, now); n = r.n;
          if (want - n > 1) hard('game:' + gd.id); else if (want > n) quiet('game:' + gd.id);
          if (n) ng.t = r.last;
        }
      }
      ng.n = pg.n + n;
      const bWant = Math.max(0, Math.floor(num(sg.b)) - pg.b), banks = Math.min(bWant, ng.n - pg.b);
      if (bWant > banks) hard('game:' + gd.id);
      ng.b = pg.b + banks;
      ng.w = pg.w + Math.min(banks, Math.max(0, Math.floor(num(sg.w)) - pg.w));
      ng.x = pg.x + Math.min(ng.w - pg.w, Math.max(0, Math.floor(num(sg.x)) - pg.x));
      if (gd.len && banks) ng.best = Math.max(pg.best, Math.min(gd.len, Math.floor(num(sg.best))));
      for (let k = pg.b; k < ng.b; k++) {
        const m = gameMax(prev.seed, gd.id, k, tier); gameDust += m.dust;
        Object.keys(m.loot).forEach((it) => { if (it === 'page') pages += m.loot[it]; else addTo(gameIn, it, m.loot[it]); });
      }
    });

    /* missions: recomputed here; a hand-in only counts if the page made it and the chest can pay */
    const sentQ = obj(sent.q), gives = {}, givesBy = {};
    const advanceQuests = (allowGive) => {
      next.q = clone(prev.q);
      D.QUESTS.forEach((q) => {
        let i = num(prev.q[q.id]); const want = Math.floor(num(sentQ[q.id]));
        while (i < q.steps.length) {
          const st = q.steps[i];
          if (st.t === 'give') { if (allowGive && want > i) { addTo(gives, st.item, st.n); (givesBy[q.id] = givesBy[q.id] || []).push(i); i++; continue; } break; }
          if (stepDone(next, q, i)) { i++; continue; }
          break;
        }
        if (i) next.q[q.id] = i;
      });
    };
    /* the mission check reads made, uses and games, so those go in first */
    Object.keys(made).forEach((id) => { next.made[id] = num(prev.made[id]) + made[id].k; });
    advanceQuests(true);
    const questIn = {}; let questDust = 0;
    const claimQuests = () => {
      next.qd = prev.qd.slice(); Object.keys(questIn).forEach((k) => delete questIn[k]); questDust = 0;
      (Array.isArray(sent.qd) ? sent.qd.slice(0, 50) : []).forEach((qid) => {
        const q = questById[qid]; if (!q || has(next.qd, qid) || num(next.q[qid]) < q.steps.length) return;
        next.qd.push(qid); questDust += num(q.reward.dust); addBag(questIn, q.reward.items);
      });
    };
    claimQuests();

    /* Golden Jerry: replayed from the seed */
    let jerryFz = 0, jerryBurst = 0, jerryDust = 0, jerryCrates = 0;
    for (let j = prev.jerry; j < next.jerry; j++) {
      const rw = jerryReward(prev.seed, j);
      if (rw.type === 'frenzy') jerryFz++; else if (rw.type === 'dust') jerryDust += dustGain(next, rw.n); else if (rw.type === 'crate') jerryCrates++; else jerryBurst += 1;
    }
    next.cb = prev.cb + jerryCrates;

    /* crates: the page counts its own drops; they must sit between the lowest and highest drop chance this window had */
    const openedWant = Math.max(0, Math.floor(num(sent.opened)) - prev.opened);
    const hiState = clone(next);
    for (let i = 0; i < Math.min(openedWant, 500); i++) { const rw = crateReward(prev.seed, prev.opened + i); if (rw.type === 'charm' && !has(hiState.charms, rw.id)) hiState.charms.push(rw.id); }
    const chanceLo = crateChance(prev), chanceHi = crateChance(hiState);
    let lo = prev.cr, hi = prev.cr, valueSum = 0, relSum = 0, bedrockSeen = 0;
    const mined = {};
    for (let b = prev.breaks; b < next.breaks; b++) {
      const o = D.ORES[oreAt(prev.seed, b, tier, pres)];
      if (o.timed) { bedrockSeen++; continue; }
      mined[o.id] = (mined[o.id] || 0) + 1; valueSum += oreValue(o, tier); relSum += relValue(o, tier); next.ores[o.id] = num(next.ores[o.id]) + 1;
      const r = rnd(prev.seed, b, S_CRATE); if (r < chanceLo) lo++; if (r < chanceHi) hi++;
    }
    const crSent = sent.cr == null ? lo : Math.floor(num(sent.cr));
    next.cr = Math.max(lo, Math.min(hi, crSent)); judge('crates', crSent - hi, hi - prev.cr, 2);
    const opens = Math.min(openedWant, Math.max(0, next.cr + next.cb - prev.opened)); judge('crates', openedWant - opens, opens, 2);
    let crateFz = 0, crateBurst = 0, crateDust = 0;
    for (let i = prev.opened; i < prev.opened + opens; i++) {
      const rw = applyCrate(next, Object.assign({}, crateReward(prev.seed, i)), { dry: true });
      if (rw.type === 'frenzy') crateFz++; else if (rw.type === 'burst') crateBurst++;
      crateDust += (rw.type === 'dust' ? rw.n : 0) + (rw.dup || 0);
    }
    next.opened = prev.opened + opens;
    next.dust = prev.dust; // rebuilt below

    /* bedrock: only as many as the page says it broke, and only if this pickaxe could break it in time */
    const bedrockClaim = Math.max(0, Math.floor(num(sent.ores && sent.ores.bedrock)) - num(prev.ores.bedrock));
    const bedrockOk = bedrockPossible(power) ? Math.min(bedrockClaim, bedrockSeen) : 0;
    if (bedrockClaim > bedrockOk) hard('bedrock');
    if (bedrockOk) { next.ores.bedrock = num(next.ores.bedrock) + bedrockOk; mined.bedrock = bedrockOk; valueSum += bedrockOk * oreValue(D.ORES[BEDROCK], tier); relSum += bedrockOk * relValue(D.ORES[BEDROCK], tier); }

    /* frenzy: from Jerry, crates and food, plus one still running from before this window */
    const grants = jerryFz + crateFz + actFz;
    const carry = Math.max(0, (num(prev.fzU) - winStart) / 1000);
    const frenzySec = Math.min(dtSec, carry + R.frenzySecs * grants);
    const fzMs = R.frenzySecs * 1000;
    const fzMax = grants ? Math.max(num(prev.fzU), now) + fzMs * grants : num(prev.fzU);
    const sentFz = sent.fzU == null ? fzMax : Math.floor(num(sent.fzU));
    /* a crate's frenzy starts when its reel lands, seconds after the open: a save in between still carries the old
       end, so a grant the page has not started yet moves to the next window instead of being lost */
    /* the page says how many crate frenzies are still on their reel (fzP); an old page leaves it out and the end time is read instead */
    const started = sent.fzP != null ? grants - Math.min(grants, Math.floor(num(sent.fzP))) : grants ? Math.max(0, Math.min(grants, Math.floor((sentFz - Math.max(num(prev.fzU), winStart) + 5000) / fzMs))) : 0;
    const pending = grants - started;
    next.fzU = pending ? Math.max(Math.min(fzMax, sentFz), now + R.reelMs) + fzMs * pending : Math.min(fzMax, sentFz);
    next.fz = prev.fz + grants;
    /* the frenzy pays on the most valuable breaks it could have covered */
    const K = frenzySec > 0 ? Math.min(breaks, Math.ceil(R.clicksPerSec * frenzySec) + 1) : 0;
    let hot = 0, hotRel = 0;
    if (K > 0) {
      const top = (val) => { const vals = Object.keys(mined).map((id) => [val(D.ORES[OREIDX[id]], tier), mined[id]]).sort((a, b) => b[0] - a[0]); let left = K, sum = 0; for (const [v, c] of vals) { const t = Math.min(left, c); sum += v * t; left -= t; if (!left) break; } return sum; };
      hot = top(oreValue); hotRel = top(relValue);
    }

    /* Overcharged: a burst caught during a frenzy. Only counted, so a bad claim is just dropped. */
    const bifWant = Math.max(0, Math.floor(num(sent.bif)) - num(prev.bif));
    const bifCap = frenzySec > 0 || grants > 0 ? jerryBurst + crateBurst : 0;
    next.bif = num(prev.bif) + Math.min(bifWant, bifCap); if (bifWant > bifCap) quiet('bif');

    /* the most ore this window could honestly have produced */
    const passiveSec = Math.min(dtSec, offlineCap(next, member));
    const rateMax = Math.max(rate(next), rate(Object.assign({}, next, { sock: prev.sock })));
    const inc = rateMax * offlineMul(next, member);
    const f = R.frenzyMul - 1;
    const passive = inc * (passiveSec + f * Math.min(frenzySec, passiveSec));
    const fromBreaks = ((valueSum + f * hot) * clickFlat(next) + (relSum + f * hotRel) * rateMax * clickFrac(next)) * oreMul(next);
    const burst = rateMax * R.burstSecs * (jerryBurst + crateBurst * 1.5);
    const earnedMax = (passive + fromBreaks + burst) * R.slack + 10;
    const longGap = dtSec > offlineCap(prev, member) + 60;

    /* what was bought has to be paid for */
    let spend = 0;
    D.GENS.forEach((g, i) => { spend += genRun(i, prev.gens[i], next.gens[i] - prev.gens[i]); });
    next.ups.forEach((id) => { if (!has(prev.ups, id) && upById[id]) spend += upById[id].cost; });
    const budget = prev.ore + earnedMax;
    if (spend > budget * 1.0001 + 1) { next.gens = prev.gens.slice(); next.ups = prev.ups.slice(); spend = 0; hard('spend'); }
    const upGate = next.ups.every((id) => { const u = upById[id]; return !u || (!u.gen && u.gen !== 0) || next.gens[u.gen] >= (u.need || 0) || has(prev.ups, id); });
    if (!upGate) { next.ups = prev.ups.slice(); hard('gate'); }

    /* the chest: one ledger for ores and items */
    const realmOk = D.FORGE[next.pk].realm <= tier || next.pk === prev.pk;
    if (!realmOk) { next.pk = prev.pk; hard('inv'); }
    const ledger = () => {
      const inc2 = {}, out = {};
      addBag(inc2, mined); addBag(inc2, actLootIn); addBag(inc2, gameIn); addBag(inc2, madeOut()); addBag(inc2, questIn);
      for (let i = prev.pk + 1; i <= next.pk; i++) addBag(out, D.FORGE[i].cost);
      addBag(out, sockSpend); addBag(out, gives);
      Object.keys(made).forEach((id) => addBag(out, recCost(made[id].rec), made[id].k));
      D.ACTS.forEach((a) => { if (used[a.id] && a.consume) addBag(out, a.consume, used[a.id]); });
      D.ITEMS.forEach((it) => { if (it.dur) addTo(out, it.id, broken(next, it.id) - broken(prev, it.id)); });
      return { inc2, out };
    };
    let L = ledger();
    const shortOf = (l) => Object.keys(l.out).filter((k) => l.out[k] > num(prev.inv[k]) + (l.inc2[k] || 0));
    if (shortOf(L).length) {
      // the forge, sockets, crafts, hand-ins and tool or food use were not paid for: undo them
      next.pk = prev.pk; next.sock = clone(prev.sock); Object.keys(sockSpend).forEach((k) => delete sockSpend[k]);
      Object.keys(made).forEach((id) => delete made[id]); next.made = clone(prev.made);
      Object.keys(gives).forEach((k) => delete gives[k]);
      D.ACTS.forEach((a) => { if (used[a.id] && (a.consume || a.tool)) { actFz -= (a.fz || 0) * used[a.id]; delete used[a.id]; next.uses[a.id] = num(prev.uses[a.id]); next.last[a.id] = num(prev.last[a.id]); } });
      Object.keys(actLootIn).forEach((k) => delete actLootIn[k]);
      D.ACTS.forEach((a) => { for (let k = num(prev.uses[a.id]); k < num(next.uses[a.id]); k++) addBag(actLootIn, actLoot(prev.seed, a.id, k)); });
      advanceQuests(false); claimQuests();
      hard('inv'); L = ledger();
    }
    Object.keys(L.inc2).forEach((k) => { if (!OREIDX.hasOwnProperty(k)) addTo(gotIn, k, L.inc2[k] - (mined[k] || 0)); });
    const sentInv = obj(sent.inv), invIds = new Set([...Object.keys(prev.inv), ...Object.keys(L.inc2), ...Object.keys(sentInv).filter(isItem)]);
    next.inv = {};
    invIds.forEach((k) => {
      const cap = Math.max(0, num(prev.inv[k]) + (L.inc2[k] || 0) - (L.out[k] || 0));
      const claimed = Math.floor(num(sentInv[k]));
      judge('inv', claimed - cap, cap, 5);
      const v = Math.max(0, Math.min(claimed, cap)); if (v) next.inv[k] = v;
    });
    /* lifetime item counts and lore pages */
    addTo(gotIn, 'page', pages);
    const sentGot = obj(sent.got);
    new Set([...Object.keys(prev.got), ...Object.keys(gotIn)]).forEach((k) => {
      const d = Math.max(0, Math.min(Math.floor(num(sentGot[k])) - num(prev.got[k]), gotIn[k] || 0));
      if (d || prev.got[k]) next.got[k] = num(prev.got[k]) + d;
    });
    refreshLore(next);
    /* what the sockets taught you */
    const pairOk = (key) => { const m = /^(\d+):([a-z]+)$/.exec(key); return !!m && Number(m[1]) < D.GENS.length && OREIDX.hasOwnProperty(m[2]); };
    D.GENS.forEach((g, i) => { const id = next.sock[i]; if (!id) return; const key = i + ':' + id; if (!has(next.tried, key)) next.tried.push(key); if (g.fav === id && !has(next.known, key)) next.known.push(key); });
    (Array.isArray(sent.tried) ? sent.tried.slice(0, 300) : []).forEach((k) => { if (typeof k === 'string' && pairOk(k) && !has(next.tried, k)) next.tried.push(k); });

    /* dust: earned (Jerry, crates, games, encounters, missions) minus enchantments */
    let enchCostSum = 0;
    D.ENCH.forEach((e) => { for (let l = levelOf(prev, e.id); l < levelOf(next, e.id); l++) enchCostSum += enchCost(e, l); });
    const dustIn = jerryDust + crateDust + gameDust + actDust + questDust;
    if (enchCostSum > prev.dust + dustIn) { next.ench = clone(prev.ench); enchCostSum = 0; hard('dust'); }
    const dustCap = Math.max(0, prev.dust + dustIn - enchCostSum);
    const dustSent = sent.dust == null ? dustCap : Math.floor(num(sent.dust));
    judge('dust', dustSent - dustCap, dustIn, 3);
    next.dust = Math.min(dustSent, dustCap); next.spent = prev.spent + enchCostSum;

    /* ore balance */
    const claimedOre = num(sent.ore), claimedLife = num(sent.life);
    const oreMax = Math.max(0, budget - spend);
    judge('ore', claimedOre - oreMax, earnedMax, 50, longGap);
    next.ore = Math.min(claimedOre, oreMax);
    judge('life', claimedLife - (prev.life + earnedMax), earnedMax, 50, longGap);
    next.life = Math.max(0, Math.min(Math.max(claimedLife, prev.life), prev.life + earnedMax));
    next.all = prev.all + Math.max(0, next.life - prev.life);
    if (next.ore > next.life + prev.ore) next.ore = next.life + prev.ore;

    /* cosmetic choices: must be owned */
    const skinOk = (id) => has(next.skins, id) || (member && D.SKINS.some((k) => k.id === id && k.member));
    next.skin = skinOk(sent.skin) ? sent.skin : prev.skin;
    next.trail = D.TRAILS.some((t) => t.id === sent.trail && (t.free || member)) ? sent.trail : 'none';
    next.held = typeof sent.held === 'string' && num(next.inv[sent.held]) > 0 ? sent.held : null;
    next.sheep = sheepName(sent.sheep); // looks only: the name tag itself is paid for in the item ledger

    next.t = now;
    checkAch(next);
    return { state: next, strikes: flags.length ? 1 : 0, flags, clamps, gross };
  }

  /** Time away for a returning player: what the page and the server both credit. */
  function offline(s, elapsedMs, member) {
    const sec = Math.max(0, Math.min(elapsedMs / 1000, offlineCap(s, member)));
    if (sec < 30) return 0;
    const g = rate(s) * sec * offlineMul(s, member);
    s.ore += g; s.life += g; s.all += g;
    return g;
  }

  return {
    VERSION, DV, dataVersion, rnd, streamOf, fresh, clone, normalize, migrate, MIGRATIONS, prestigeMin, tierOf, msMult, genCost, genRun, maxAfford, rate, clickVal, clickFrac, genRate, oreBuff, allMult, setBonus, synLit,
    crateChance, offlineCap, offlineMul, sheepName, tidy, movePrestige, tokens, tokenFloor, dustGain, keyRepeatMs, expMins, clickFlat, breakGain, relValue, realmAvg, oreAt, nextBlock, breakBlock, skipBlock, tick, sockMul, bp, bpOf, hitsBy, hitsFor, bedrockPossible, oreValue,
    forgeNext, forgeReady, forgeUp, canAfford, sockCost, socket, jerryReward, applyJerry, jerryClick, crateReward, applyCrate, unopened, openCrate, reelPreview,
    expStart, expClaim, expReadyAt, upAvailable, cheapest, buyGen, buyUp, enchCost, buyEnch, karmaEarned, karmaSpent, buyKarma, tokenGain, canPrestige, prestige, importGuest,
    gridCanon, gridExact, matchRecipe, recCost, craft, stationFor, marks, markReached, act, actReady, actLoot, toolUses, broken, lootRoll, give, take,
    shaftCells, shaftCreepers, shaftMax, gameOpen, gameReady, gameStart, gameBoard, gameMax, gameReward, gameBank, lampPress, brewScore,
    questAdvance, questGive, questClaim, stepDone, loreAllowed, refreshLore, addSecret, secretList,
    stat, achDone, achievements, checkAch, addEgg, points, gate, bound, offline, levelOf, oreMul,
  };
});
