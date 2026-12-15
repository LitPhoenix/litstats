/* Lit Mines: the deterministic engine. No DOM. The page plays with it and the server re-checks saves with it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./idle-data.js'));
  else root.IdleCore = factory(root.IdleData);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const R = D.RULES;
  const OREIDX = {}; D.ORES.forEach((o, i) => { OREIDX[o.id] = i; });

  /* ---------- seeded randomness: the same (seed, n, stream) always gives the same number in [0,1) ---------- */
  function rnd(seed, n, stream) {
    let x = (seed ^ Math.imul((n | 0) + 1, 0x9E3779B1) ^ Math.imul((stream | 0) + 7, 0x85EBCA6B)) >>> 0;
    x ^= x >>> 16; x = Math.imul(x, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  const S_ORE = 1, S_CRATE = 2, S_REWARD = 3, S_JERRY = 4, S_RAID = 6, S_SHAFT = 8;

  const upById = {}; D.UPS.forEach((u) => { upById[u.id] = u; });
  const charmById = {}; D.CHARMS.forEach((c) => { charmById[c.id] = c; });
  const BEDROCK = OREIDX.bedrock;

  /* ---------- state ---------- */
  function fresh(seed) {
    return {
      v: 1, seed: seed >>> 0, t: 0,
      ore: 0, life: 0, all: 0,
      gens: D.GENS.map(() => 0), ups: [], ench: {}, karma: [],
      pres: 0, tok: 0,
      clicks: 0, breaks: 0, jerry: 0, fz: 0,
      cr: 0, cb: 0, opened: 0, dust: 0, spent: 0,
      ores: {}, charms: [], skins: ['default'], skin: 'default', trail: 'none',
      exp: null, xn: 0, bed: 0,
      inv: {}, pk: 0, sock: {}, known: [], tried: [], sh: 0, shT: 0, shB: 0, shw: 0,
      ach: [], eggs: [],
    };
  }
  /** Fill in anything an older save is missing (new fields, new generators). */
  function normalize(s) {
    const f = fresh(s.seed || 1);
    Object.keys(f).forEach((k) => { if (s[k] === undefined) s[k] = f[k]; });
    while (s.gens.length < D.GENS.length) s.gens.push(0);
    if (s.gens.length > D.GENS.length) s.gens.length = D.GENS.length;
    ['inv', 'sock', 'ores', 'ench'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; });
    ['known', 'tried', 'ups', 'karma', 'charms', 'ach', 'eggs'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
    s.pk = Math.max(0, Math.min(D.FORGE.length - 1, Math.floor(num(s.pk))));
    s.ups = s.ups.filter((id) => upById[id]);
    return s;
  }
  const clone = (s) => JSON.parse(JSON.stringify(s));
  const num = (x, d) => (typeof x === 'number' && isFinite(x) && x >= 0 ? x : d || 0);
  const has = (arr, id) => arr.indexOf(id) > -1;

  /* ---------- economy ---------- */
  function tierOf(s) { let t = 0; D.PRESTIGE.tierAt.forEach((p, i) => { if (s.pres >= p) t = i; }); return t; }
  function msMult(n) { let m = 1; D.MILESTONES.forEach((x) => { if (n >= x) m *= 2; }); return m; }
  function genCost(i, owned) { return D.GENS[i].cost * Math.pow(D.GROWTH, owned); }
  /** Cost of buying k more of generator i when you own n. */
  function genRun(i, n, k) { return D.GENS[i].cost * Math.pow(D.GROWTH, n) * (Math.pow(D.GROWTH, k) - 1) / (D.GROWTH - 1); }
  function maxAfford(i, n, ore) {
    const c = genCost(i, n); if (ore < c) return 0;
    const k = Math.floor(Math.log(ore * (D.GROWTH - 1) / c + 1) / Math.log(D.GROWTH));
    return Math.max(0, k);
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
  function allMult(s) {
    let m = 1 + D.PRESTIGE.perToken * s.tok;
    s.charms.forEach((c) => { if (charmById[c] && charmById[c].all) m *= charmById[c].all; });
    if (has(s.karma, 'k_all')) m *= 1.1;
    if (has(s.karma, 'k_all2')) m *= 1.2;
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
  function setBonus(s) { return s.gens.every((n) => n >= D.SET.need) ? D.SET.mul : 1; }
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
  /** Can bedrock be broken in time at all (at the fastest a person is allowed to click)? */
  const bedrockPossible = (power) => hitsBy(D.ORES[BEDROCK], power) <= R.clicksPerSec * D.ORES[BEDROCK].timed;
  /** What an ore is worth on a 1x click. Bedrock scales with the best ore you can find. */
  function oreValue(o, tier) {
    if (!o.timed) return o.v;
    let best = 1; D.ORES.forEach((x) => { if (!x.timed && x.tier <= tier) best = Math.max(best, x.v); });
    return best * D.BEDROCK_MUL;
  }
  /** What one break of a 1x block pays. */
  function clickVal(s) {
    let c = forgeOf(s).click;
    if (has(s.karma, 'k_click')) c *= 1.5;
    if (has(s.karma, 'k_click2')) c *= 2;
    s.charms.forEach((id) => { if (charmById[id] && charmById[id].click) c *= charmById[id].click; });
    c *= 1 + 0.1 * levelOf(s, 'eff');
    return c * allMult(s) * setBonus(s) + rate(s) * clickFrac(s);
  }
  const oreMul = (s) => 1 + 0.05 * levelOf(s, 'fort');
  function crateChance(s) {
    let c = R.crateBase * (1 + 0.08 * levelOf(s, 'loot'));
    if (has(s.karma, 'k_crate')) c *= 1.3;
    if (has(s.karma, 'k_crate2')) c *= 1.3;
    s.charms.forEach((id) => { if (charmById[id] && charmById[id].crate) c *= charmById[id].crate; });
    return c;
  }
  function offlineCap(s, member) { return (member ? R.offlineCapMember : R.offlineCap) + (has(s.karma, 'k_off') ? 7200 : 0) + (has(s.karma, 'k_off2') ? 14400 : 0); }
  function offlineMul(s, member) {
    let m = member ? R.memberOffline : 1;
    s.charms.forEach((id) => { if (charmById[id] && charmById[id].off) m *= charmById[id].off; });
    return m;
  }

  /* ---------- breaking blocks ---------- */
  function oreAt(seed, n, tier) {
    let total = 0; D.ORES.forEach((o) => { if (o.tier <= tier) total += o.w; });
    let r = rnd(seed, n, S_ORE) * total;
    for (let i = 0; i < D.ORES.length; i++) { const o = D.ORES[i]; if (o.tier > tier) continue; r -= o.w; if (r < 0) return i; }
    return 0;
  }
  const crateAt = (seed, n, chance) => rnd(seed, n, S_CRATE) < chance;
  /** The block that breaks as break number n (the same for the page and the server). */
  function nextBlock(s) { return oreAt(s.seed, s.breaks, tierOf(s)); }

  /** Break the next block. Returns { ore, gain, crate }. */
  function breakBlock(s, mult) {
    const n = s.breaks, t = tierOf(s), i = oreAt(s.seed, n, t), o = D.ORES[i];
    const gain = clickVal(s) * oreValue(o, t) * oreMul(s) * (mult || 1);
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
    else if (rw.type === 'dust') s.dust += rw.n;
    else if (rw.type === 'crate') s.cb++;
    else { const g = rate(s) * R.burstSecs; rw.gain = g; if (!ctx || !ctx.dry) { s.ore += g; s.life += g; s.all += g; } }
    return rw;
  }
  /** The player caught Jerry. */
  function jerryClick(s) { const n = s.jerry; s.jerry = n + 1; return applyJerry(s, n); }

  function crateReward(s, n) {
    const r = rnd(s.seed, n, S_REWARD);
    if (r < 0.50) return { type: 'dust', n: 4 + Math.floor(rnd(s.seed, n, S_REWARD + 10) * 11), rarity: 'common' };
    if (r < 0.72) return { type: 'frenzy', rarity: 'uncommon' };
    if (r < 0.86) return { type: 'burst', rarity: 'rare' };
    if (r < 0.96) {
      const left = D.CHARMS.filter((c) => !has(s.charms, c.id));
      if (!left.length) return { type: 'dust', n: 25, rarity: 'rare' };
      return { type: 'charm', id: left[Math.floor(rnd(s.seed, n, S_REWARD + 20) * left.length)].id, rarity: 'epic' };
    }
    const sk = D.SKINS.filter((k) => !k.free && !k.member && !has(s.skins, k.id));
    if (!sk.length) return { type: 'dust', n: 40, rarity: 'epic' };
    return { type: 'skin', id: sk[Math.floor(rnd(s.seed, n, S_REWARD + 30) * sk.length)].id, rarity: 'legendary' };
  }
  const unopened = (s) => Math.max(0, s.cr + s.cb - s.opened);
  /** Open one crate. Returns the reward, or null when there is none. */
  function openCrate(s) {
    if (unopened(s) < 1) return null;
    const n = s.opened, rw = crateReward(s, n);
    s.opened = n + 1;
    if (rw.type === 'dust') s.dust += rw.n;
    else if (rw.type === 'frenzy') s.fz++;
    else if (rw.type === 'burst') { const g = rate(s) * R.burstSecs * 1.5; rw.gain = g; s.ore += g; s.life += g; s.all += g; }
    else if (rw.type === 'charm') s.charms.push(rw.id);
    else if (rw.type === 'skin') s.skins.push(rw.id);
    return rw;
  }
  /** What the next crates would be, for the reel's near-misses (a few neighbours only). */
  function reelPreview(s, n, count) { const out = []; for (let i = 0; i < count; i++) out.push(crateReward(s, n + 1 + i)); return out; }

  /* ---------- raids ---------- */
  const expById = {}; D.EXPS.forEach((e) => { expById[e.id] = e; });
  function expStart(s, id, now) {
    if (s.exp || !expById[id]) return false;
    s.exp = { id, t0: now }; return true;
  }
  const expReadyAt = (s) => (s.exp && expById[s.exp.id] ? s.exp.t0 + expById[s.exp.id].mins * 60000 : 0);
  /** Collect a finished raid. Returns { wait } when the crew is not back yet, or the outcome. */
  function expClaim(s, now) {
    if (!s.exp || !expById[s.exp.id]) return null;
    const def = expById[s.exp.id], ready = expReadyAt(s);
    if (now < ready - 1500) return { wait: ready - now };
    const win = rnd(s.seed, s.xn, S_RAID) < def.p;
    const ore = rate(s) * def.mins * 60 * (win ? def.win : def.lose) * (has(s.karma, 'k_raid') ? 1.3 : 1);
    const dust = win ? def.dust : 1;
    s.ore += ore; s.life += ore; s.all += ore; s.dust += dust;
    const crate = !!(win && def.crate); if (crate) s.cb++;
    s.xn++; s.exp = null;
    return { win, ore, dust, crate, def };
  }

  /* ---------- shopping ---------- */
  function upAvailable(s, u) { return !has(s.ups, u.id) && (!u.gen && u.gen !== 0 ? true : s.gens[u.gen] >= (u.need || 0)); }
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
  function canAfford(s, cost) { return Object.keys(cost).every((k) => num(s.inv[k]) >= cost[k]); }
  function forgeReady(s) { const f = forgeNext(s); return !!f && tierOf(s) >= f.realm && canAfford(s, f.cost); }
  function forgeUp(s) {
    const f = forgeNext(s); if (!f || !forgeReady(s)) return false;
    Object.keys(f.cost).forEach((k) => { s.inv[k] -= f.cost[k]; });
    s.pk = (s.pk | 0) + 1; return true;
  }

  /* ---------- sockets ---------- */
  const sockCost = (id) => D.SOCK.cost[id] || 0;
  /** Put a stack of `id` into generator `gen` for this run. Returns { match } or false. */
  function socket(s, gen, id) {
    if (!(gen >= 0 && gen < D.GENS.length) || !OREIDX.hasOwnProperty(id) || !s.gens[gen]) return false;
    if (s.sock[gen] === id || num(s.inv[id]) < sockCost(id)) return false;
    s.inv[id] -= sockCost(id); s.sock[gen] = id;
    const key = gen + ':' + id, match = D.GENS[gen].fav === id;
    if (!has(s.tried, key)) s.tried.push(key);
    if (match && !has(s.known, key)) s.known.push(key);
    return { match, mul: sockMul(s, gen) };
  }

  /* ---------- the mineshaft (minesweeper) ---------- */
  const shaftReady = (s, now) => s.shB >= s.sh && (!s.shT || now - s.shT >= D.SHAFT.every * 1000);
  function shaftStart(s, now) { if (!shaftReady(s, now)) return -1; s.shT = now; s.sh += 1; return s.sh - 1; }
  /** The ore under every cell of shaft n (creepers are placed by the page around the first dig). */
  function shaftCells(seed, n, tier) {
    const pool = D.ORES.filter((o) => !o.timed && o.tier <= tier), w = pool.map((o) => Math.pow(o.w, D.SHAFT.flat));
    const tot = w.reduce((a, x) => a + x, 0), out = [];
    for (let k = 0; k < D.SHAFT.size * D.SHAFT.size; k++) {
      let r = rnd(seed, n * 64 + k, S_SHAFT) * tot, pick = pool[0].id;
      for (let j = 0; j < pool.length; j++) { r -= w[j]; if (r < 0) { pick = pool[j].id; break; } }
      out.push(pick);
    }
    return out;
  }
  /** Where the creepers sit, once the first cell is known (that cell and its neighbours are always safe). */
  function shaftCreepers(seed, n, first) {
    const N = D.SHAFT.size, fx = first % N, fy = Math.floor(first / N), cand = [];
    for (let k = 0; k < N * N; k++) { const x = k % N, y = Math.floor(k / N); if (Math.abs(x - fx) <= 1 && Math.abs(y - fy) <= 1) continue; cand.push([rnd(seed, n * 64 + k, S_SHAFT + 1), k]); }
    cand.sort((a, b) => a[0] - b[0]);
    return cand.slice(0, D.SHAFT.creepers).map((c) => c[1]);
  }
  /** The most a shaft can pay: every cell, plus the clear bonus. */
  function shaftMax(seed, n, tier) {
    const m = {}; shaftCells(seed, n, tier).forEach((id) => { m[id] = (m[id] || 0) + 1; });
    Object.keys(m).forEach((k) => { m[k] = Math.ceil(m[k] * (1 + D.SHAFT.clearBonus)); });
    return m;
  }
  /** Bank what you dug out of the open shaft. loot = { oreId: count }. */
  function shaftBank(s, loot, cleared) {
    if (s.shB >= s.sh) return false;
    const cap = shaftMax(s.seed, s.shB, tierOf(s));
    Object.keys(loot || {}).forEach((k) => { const c = Math.min(Math.floor(num(loot[k])), cap[k] || 0); if (c > 0) s.inv[k] = num(s.inv[k]) + c; });
    s.shB += 1; if (cleared) s.shw += 1; return true;
  }

  /* ---------- prestige ---------- */
  const tokenGain = (s) => Math.floor(Math.pow(s.life / D.PRESTIGE.div, D.PRESTIGE.exp || 0.5));
  const prestigeMin = (s) => D.PRESTIGE.min * Math.pow(D.PRESTIGE.growth, s.pres);
  const canPrestige = (s) => s.life >= prestigeMin(s);
  function prestige(s) {
    if (!canPrestige(s)) return false;
    s.tok += tokenGain(s); s.pres += 1;
    s.ore = has(s.karma, 'k_head2') ? 1e6 : has(s.karma, 'k_head') ? 1000 : 0; s.life = 0;
    s.gens = D.GENS.map(() => 0); s.ups = []; s.sock = {};
    return true;
  }
  /** A guest linking an account at Prestige 1: keep only what an honest first prestige could hold. */
  function importGuest(g, seed) {
    const s = fresh(seed);
    s.pres = 1; s.tok = Math.min(D.PRESTIGE.importCap, Math.max(1, Math.floor(num(g && g.tok))));
    s.all = D.PRESTIGE.min;
    s.pk = Math.min(4, Math.max(0, Math.floor(num(g && g.pk))));
    const pre = new Set(D.ACH.filter((a) => a.pre).map((a) => a.id));
    s.ach = ((g && Array.isArray(g.ach)) ? g.ach : []).filter((id) => pre.has(id));
    ((g && Array.isArray(g.eggs)) ? g.eggs : []).forEach((id) => addEgg(s, id));
    return s;
  }

  /* ---------- achievements ---------- */
  function stat(s, k) {
    switch (k) {
      case 'breaks': case 'clicks': case 'life': case 'all': case 'pres': case 'jerry': case 'opened': case 'xn': case 'bed': case 'pk': case 'shw': return num(s[k]);
      case 'known': return (s.known || []).length;
      case 'charms': return s.charms.length;
      case 'ups': return s.ups.length;
      case 'syn': return synLit(s).length;
      case 'ench': return Object.keys(s.ench || {}).length;
      case 'enchmax': return Math.max(0, ...Object.values(s.ench || {}));
      default:
        if (/^g\d+$/.test(k)) return s.gens[Number(k.slice(1))] || 0;
        if (k.slice(0, 4) === 'ore:') return num(s.ores[k.slice(4)]);
        return 0;
    }
  }
  const achDone = (s, a) => stat(s, a.s) >= a.n;
  function achievements(s) {
    const got = D.ACH.filter((a) => has(s.ach, a.id) || achDone(s, a)).map((a) => a.id);
    return got;
  }
  /** Add newly earned achievements; returns the new ones. */
  function checkAch(s) {
    const now = [];
    D.ACH.forEach((a) => { if (!has(s.ach, a.id) && achDone(s, a)) { s.ach.push(a.id); now.push(a); } });
    return now;
  }
  const eggById = {}; D.EGGS.forEach((e) => { eggById[e.id] = e; });
  function addEgg(s, id) { if (!eggById[id] || has(s.eggs, id)) return false; s.eggs.push(id); return true; }
  function points(s) {
    let ap = 0;
    D.ACH.forEach((a) => { if (has(s.ach, a.id)) ap += a.ap; });
    s.eggs.forEach((id) => { if (eggById[id]) ap += eggById[id].ap; });
    return ap;
  }

  /* ---------- the server's check ---------- */
  const SAVE_KEYS = ['ore', 'life', 'all'];
  /**
   * Take the last accepted state `prev` and the one the page sent, and return what the server will keep.
   * Anything the page could have made up (drops, crates, dust, charms, skins) is rebuilt from the seed.
   * opts: { now, member }. Returns { state, strikes, flags }.
   */
  function bound(prev, sent, opts) {
    opts = opts || {};
    const now = opts.now || Date.now(), member = !!opts.member;
    const flags = []; let strikes = 0;
    const out = normalize(clone(prev));
    const dtSec = Math.max(0, Math.min(86400 * 3, (now - num(prev.t, now)) / 1000));
    const flag = (why) => { flags.push(why); strikes++; };
    if (!sent || typeof sent !== 'object') { out.t = now; return { state: out, strikes: 0, flags }; }

    /* counters only move forward and only as fast as a person can */
    const clicksRaw = Math.max(0, Math.floor(num(sent.clicks)) - prev.clicks);
    const clickCap = Math.floor(R.clicksPerSec * Math.min(dtSec, 86400) + 30);
    let clicks = Math.min(clicksRaw, clickCap); if (clicksRaw > clickCap) flag('clicks');
    const sentPk = Math.min(D.FORGE.length - 1, Math.max(prev.pk, Math.floor(num(sent.pk))));
    const sentEff = Math.min(20, Math.max(levelOf(prev, 'eff'), Math.floor(num(sent.ench && sent.ench.eff))));
    const power = bpOf(sentPk, sentEff), tier = tierOf(prev);
    /* every break costs the swings its ore needs with the best pickaxe this window could have held */
    const breaksRaw = Math.max(0, Math.floor(num(sent.breaks)) - prev.breaks);
    let hitsLeft = clicks + 3, breaks = 0;
    while (breaks < breaksRaw && breaks < R.maxDerive) {
      const o = D.ORES[oreAt(prev.seed, prev.breaks + breaks, tier)], h = o.timed ? 1 : hitsBy(o, power);
      if (h > hitsLeft) break;
      hitsLeft -= h; breaks++;
    }
    if (breaksRaw > breaks) flag('breaks');
    const bedRaw = Math.max(0, Math.floor(num(sent.bed)) - prev.bed), bedCap = Math.floor(dtSec / 1.2) + 5;
    const bed = Math.min(bedRaw, bedCap); if (bedRaw > bedCap) flag('bed');
    const jerryRaw = Math.max(0, Math.floor(num(sent.jerry)) - prev.jerry);
    const jerryCap = Math.floor(dtSec / R.jerryEvery) + 1;
    const jerry = Math.min(jerryRaw, jerryCap); if (jerryRaw > jerryCap) flag('jerry');

    /* what was bought: only forward, and only things that exist */
    const sentGens = D.GENS.map((g, i) => Math.max(prev.gens[i], Math.floor(num(sent.gens && sent.gens[i]))));
    const sentUps = [...new Set([].concat(Array.isArray(sent.ups) ? sent.ups.slice(0, 200) : []).filter((id) => upById[id]))];
    prev.ups.forEach((id) => { if (!has(sentUps, id)) sentUps.push(id); });
    const sentEnch = {};
    D.ENCH.forEach((e) => { sentEnch[e.id] = Math.min(e.max, Math.max(levelOf(prev, e.id), Math.floor(num(sent.ench && sent.ench[e.id])))); });
    const sentKarma = [...new Set(Array.isArray(sent.karma) ? sent.karma.slice(0, 50).filter((id) => D.KARMA.some((k) => k.id === id)) : [])];
    prev.karma.forEach((id) => { if (!has(sentKarma, id)) sentKarma.push(id); });

    const next = clone(out);
    next.gens = sentGens; next.ups = sentUps; next.karma = sentKarma; next.pk = sentPk;
    /* sockets: a socket only changes by paying for a new stack; prestige is the only thing that empties them */
    const sentSock = (sent.sock && typeof sent.sock === 'object') ? sent.sock : {};
    const sockSpend = {};
    D.GENS.forEach((g, i) => {
      const id = sentSock[i];
      if (typeof id !== 'string' || !OREIDX.hasOwnProperty(id) || id === prev.sock[i] || !(next.gens[i] > 0)) return;
      next.sock[i] = id; sockSpend[id] = (sockSpend[id] || 0) + sockCost(id);
    });
    /* the mineshaft: one start per cooldown, loot banked once per shaft */
    const everyMs = D.SHAFT.every * 1000;
    const shAllowed = (prev.shT ? Math.floor((now - prev.shT) / everyMs) : 1 + Math.floor(dtSec * 1000 / everyMs));
    const shDelta = Math.min(Math.max(0, Math.floor(num(sent.sh)) - prev.sh), Math.max(0, shAllowed));
    next.sh = prev.sh + shDelta;
    if (shDelta) next.shT = Math.min(now, Math.max(prev.shT, Math.floor(num(sent.shT)) || now));
    if (Math.floor(num(sent.sh)) - prev.sh > shDelta) flag('shaft');
    const bankDelta = Math.min(Math.max(0, Math.floor(num(sent.shB)) - prev.shB), next.sh - prev.shB);
    next.shB = prev.shB + Math.max(0, bankDelta);
    next.shw = Math.min(prev.shw + Math.max(0, bankDelta), Math.max(prev.shw, Math.floor(num(sent.shw))));
    D.ENCH.forEach((e) => { if (sentEnch[e.id]) next.ench[e.id] = sentEnch[e.id]; });

    /* karma and dust spending must be covered */
    if (karmaSpent(next) > karmaEarned(next)) { next.karma = prev.karma.slice(); flag('karma'); }
    let enchCostSum = 0;
    D.ENCH.forEach((e) => { for (let l = levelOf(prev, e.id); l < levelOf(next, e.id); l++) enchCostSum += enchCost(e, l); });

    /* rebuild drops from the seed */
    next.bed = prev.bed + bed;
    next.clicks = prev.clicks + clicks; next.breaks = prev.breaks + breaks; next.jerry = prev.jerry + jerry;
    const chance = crateChance(next), mined = {};
    let valueSum = 0, bedrockSeen = 0;
    for (let b = prev.breaks; b < next.breaks; b++) {
      const o = D.ORES[oreAt(prev.seed, b, tier)];
      if (o.timed) { bedrockSeen++; continue; }
      valueSum += oreValue(o, tier); mined[o.id] = (mined[o.id] || 0) + 1;
      next.ores[o.id] = num(next.ores[o.id]) + 1;
      if (crateAt(prev.seed, b, chance)) next.cr++;
    }
    /* bedrock: only as many as the page says it broke, and only if this pickaxe could break it in time */
    const bedrockClaim = Math.max(0, Math.floor(num(sent.ores && sent.ores.bedrock)) - num(prev.ores.bedrock));
    const bedrockOk = bedrockPossible(power) ? Math.min(bedrockClaim, bedrockSeen) : 0;
    if (bedrockClaim > bedrockOk) flag('bedrock');
    if (bedrockOk) { next.ores.bedrock = num(next.ores.bedrock) + bedrockOk; mined.bedrock = bedrockOk; valueSum += bedrockOk * oreValue(D.ORES[BEDROCK], tier); }
    let frenzy = 0, burst = 0;
    for (let j = prev.jerry; j < next.jerry; j++) {
      const rw = applyJerry(next, j, { dry: true });
      if (rw.type === 'frenzy') frenzy++; if (rw.gain) burst += rw.gain;
    }

    /* the most ore this window could honestly have produced */
    const passiveSec = Math.min(dtSec, offlineCap(next, member));
    const frenzySec = Math.min(passiveSec, R.frenzySecs * frenzy);
    const f = R.frenzyMul - 1;
    const inc = rate(next) * offlineMul(next, member);
    const passive = inc * (passiveSec + f * frenzySec);
    const fromBreaks = valueSum * clickVal(next) * oreMul(next) * (1 + (dtSec > 0 ? Math.min(1, frenzySec / Math.max(1, dtSec)) * f : 0));
    const earnedMax = (passive + fromBreaks + burst) * R.slack + 10;

    /* what was bought has to be paid for */
    let spend = 0;
    D.GENS.forEach((g, i) => { spend += genRun(i, prev.gens[i], next.gens[i] - prev.gens[i]); });
    next.ups.forEach((id) => { if (!has(prev.ups, id)) spend += upById[id].cost; });
    const budget = prev.ore + earnedMax;
    if (spend > budget * 1.0001 + 1) { // cannot afford: undo the purchases
      next.gens = prev.gens.slice(); next.ups = prev.ups.slice(); spend = 0; flag('spend');
    }
    const upGate = next.ups.every((id) => { const u = upById[id]; return !u.gen && u.gen !== 0 ? true : next.gens[u.gen] >= (u.need || 0) || has(prev.ups, id); });
    if (!upGate) { next.ups = prev.ups.slice(); flag('gate'); }

    /* ores in the chest: what was mined or dug from a shaft, minus the forge and the sockets */
    const income = {};
    Object.keys(mined).forEach((k) => { income[k] = (income[k] || 0) + mined[k]; });
    for (let n = prev.shB; n < next.shB; n++) { const m = shaftMax(prev.seed, n, tier); Object.keys(m).forEach((k) => { income[k] = (income[k] || 0) + m[k]; }); }
    const oreSpend = {};
    for (let i = prev.pk + 1; i <= next.pk; i++) { const c = D.FORGE[i].cost; Object.keys(c).forEach((k) => { oreSpend[k] = (oreSpend[k] || 0) + c[k]; }); }
    const realmOk = D.FORGE[next.pk].realm <= tier || next.pk === prev.pk;
    Object.keys(sockSpend).forEach((k) => { oreSpend[k] = (oreSpend[k] || 0) + sockSpend[k]; });
    const short = Object.keys(oreSpend).some((k) => oreSpend[k] > num(prev.inv[k]) + (income[k] || 0));
    if (short || !realmOk) { // the forge or the sockets were not paid for: undo them
      next.pk = prev.pk; next.sock = clone(prev.sock); Object.keys(oreSpend).forEach((k) => { delete oreSpend[k]; }); flag('inv');
    }
    const invIds = new Set([...Object.keys(prev.inv), ...Object.keys(income), ...Object.keys((sent.inv && typeof sent.inv === 'object') ? sent.inv : {})]);
    next.inv = {};
    invIds.forEach((k) => {
      if (!OREIDX.hasOwnProperty(k)) return;
      const cap = num(prev.inv[k]) + (income[k] || 0) - (oreSpend[k] || 0);
      const claimed = Math.floor(num(sent.inv && sent.inv[k]));
      if (claimed > cap + 1) flag('inv');
      const v = Math.max(0, Math.min(claimed, cap)); if (v) next.inv[k] = v;
    });
    /* what the sockets taught you */
    const pairOk = (key) => { const m = /^(\d+):([a-z]+)$/.exec(key); return !!m && Number(m[1]) < D.GENS.length && OREIDX.hasOwnProperty(m[2]); };
    D.GENS.forEach((g, i) => { const id = next.sock[i]; if (!id) return; const key = i + ':' + id; if (!has(next.tried, key)) next.tried.push(key); if (g.fav === id && !has(next.known, key)) next.known.push(key); });
    (Array.isArray(sent.tried) ? sent.tried.slice(0, 300) : []).forEach((k) => { if (typeof k === 'string' && pairOk(k) && !has(next.tried, k)) next.tried.push(k); });

    /* dust: earned (jerry, crates) minus spent on enchants */
    if (enchCostSum > next.dust) { next.ench = clone(prev.ench); enchCostSum = 0; flag('dust'); }
    next.dust = Math.max(0, next.dust - enchCostSum); next.spent = prev.spent + enchCostSum;

    /* ore balance */
    const claimedOre = num(sent.ore), claimedLife = num(sent.life);
    const oreMax = Math.max(0, budget - spend);
    if (claimedOre > oreMax * 1.02 + 50) flag('ore');
    next.ore = Math.min(claimedOre, oreMax);
    next.life = Math.min(Math.max(claimedLife, prev.life), prev.life + earnedMax);
    if (claimedLife > prev.life + earnedMax * 1.02 + 50) flag('life');
    next.life = Math.max(next.life, 0);
    next.all = prev.all + Math.max(0, next.life - prev.life);
    if (next.ore > next.life + prev.ore) next.ore = next.life + prev.ore; // sanity

    /* cosmetic choices: must be owned */
    const members = member;
    const skinOk = (id) => has(next.skins, id) || (members && D.SKINS.some((k) => k.id === id && k.member));
    next.skin = skinOk(sent.skin) ? sent.skin : prev.skin;
    next.trail = D.TRAILS.some((t) => t.id === sent.trail && (t.free || members)) ? sent.trail : 'none';

    /* eggs the page claims (small, capped by what exists) */
    (Array.isArray(sent.eggs) ? sent.eggs.slice(0, 50) : []).forEach((id) => addEgg(next, id));

    next.t = now;
    checkAch(next);
    return { state: next, strikes, flags };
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
    rnd, fresh, clone, normalize, prestigeMin, tierOf, msMult, genCost, genRun, maxAfford, rate, clickVal, clickFrac, genRate, oreBuff, allMult, setBonus, synLit,
    crateChance, offlineCap, offlineMul, oreAt, nextBlock, breakBlock, skipBlock, tick, sockMul, bp, bpOf, hitsFor, bedrockPossible, oreValue,
    forgeNext, forgeReady, forgeUp, canAfford, sockCost, socket, shaftReady, shaftStart, shaftCells, shaftCreepers, shaftMax, shaftBank, jerryReward, applyJerry, jerryClick, crateReward, unopened, openCrate, reelPreview,
    expStart, expClaim, expReadyAt, upAvailable, buyGen, buyUp, enchCost, buyEnch, karmaEarned, karmaSpent, buyKarma, tokenGain, canPrestige, prestige, importGuest,
    stat, achDone, achievements, checkAch, addEgg, points, bound, offline, levelOf, oreMul, SAVE_KEYS,
  };
});
