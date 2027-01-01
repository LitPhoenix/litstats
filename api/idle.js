// /api/idle: saves, raids, prestige and the board for the Lit Mines mini-game.
//   GET  ?action=load&tab=[&lean=1] (signed in; lean: a supporter's offline perk is off) -> { state, member, ap, gain, now, rev, dv } or { none: true }
//   POST ?action=claim       (signed in) { guest, tab } -> start an account run (a guest's early progress is clamped)
//   POST ?action=save        (signed in) { s, rev, tab, dv, el } -> checks the page's state against the last one, returns what is kept
//                            (el: ms the page played since its last answered save; every action below takes it too)
//   POST ?action=open        the same as save (crates are opened on the page and replayed here from the seed)
//   POST ?action=xstart      (signed in) { s, rev, tab, dv, id } -> send the crew on a raid (the server keeps the start time)
//   POST ?action=xclaim      (signed in) { s, rev, tab, dv } -> collect a finished raid (the server rolls it from the seed)
//   POST ?action=prestige    (signed in) { s, rev, tab, dv } -> same check, then resets for tokens (only when the trials are met)
//   POST ?action=astart      (signed in) { s, rev, tab, dv, id } -> set off on an adventure; the server makes its puzzle
//   POST ?action=aclaim      (signed in) { s, rev, tab, dv, sol } -> come back: { adv: { wait } | { wrong } | finds }
//   POST ?action=aquit       (signed in) { s, rev, tab, dv } -> turn back (the supplies are gone)
//   POST ?action=relic       (signed in) { s, rev, tab, dv, id } -> buy a relic
//   POST ?action=daily       (signed in) { s, rev, tab, dv, keep } -> today's reward: { daily: { n, day, crates, dust } } or { ok: false }
//   GET  ?action=board       -> top 50 by achievement points (cached)
//   POST ?action=clear       (admin) { id } -> lets a hidden player back on the board
//   admin page (god dash): afind, aget, aset, areport, aop, ascan (every entry and what is wrong with it),
//   afix { id } (rebuild a board line from the save), adel { id, confirm } (delete an entry for good)
// Every reply to a save carries { flags, clamps, now, rev }, plus stale (another tab saved since: nothing was written)
// and reload (the page runs older game data than the server: it should reload).
'use strict';
const crypto = require('crypto');
const { guard, fail, isAdmin, accountLimited, originAllowed } = require('./_lib/guard');
const S = require('./_lib/session');
const kv = require('./_kv');
const Core = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');
const R = D.RULES;
const { verify } = require('./_lib/idlesec');
/** The seed an adventure's puzzle is made from: keyed by a server secret, so neither the page nor the public code can work it out. */
const puzzleKey = () => crypto.createHash('sha256').update('lm-puzzle:' + (process.env.SESSION_SECRET || 'dev-only')).digest();
const puzzleSeed = (uid, n, id) => crypto.createHmac('sha256', puzzleKey()).update(uid + ':' + n + ':' + id).digest().readUInt32LE(0) || 1;

// v2 keys: the round 3 update started everyone again once, so the old keys are never read.
/* Local play (vercel dev on the owner's computer) reaches the same database as the live site, but runs the local copy
   of the game rules. One save played from both would be checked by two different rule books and flagged, so a local
   server keeps its own saves, board and lists under ls:idle:dev: and never touches a live one. */
const NS = require('./_lib/localenv').isLocal() ? 'ls:idle:dev:' : 'ls:idle:';
const K = (id) => NS + 'v2:' + id, BOARD = NS + 'ap2', NAMES = NS + 'names2';
const body = (req) => { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } };
const STRIKES = 3, WINDOW = 86400000;
const DELLOG = NS + 'adel'; // the last 200 players an admin deleted: when, who, how far they were
const SX = NS + 'sx'; // everyone with a strike on record: player id -> time of the last one
const LOGCAP = 12; // strike log lines kept in a record (a repeat of the same cause only adds to the last line)
const WATCH = ['clicks', 'ore', 'life', 'all', 'dust', 'tok', 'boost', 'pres', 'bed', 'jerry', 'breaks', 'cr', 'cb', 'opened'];
const tabOf = (x) => (typeof x === 'string' ? x.slice(0, 40) : '');

async function readRec(id) { return parseRec(await kv.redis(['GET', K(id)])); }
function parseRec(raw) {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw);
    if (!r || !r.s || !(r.s.v >= 2)) return null;
    r.s = Core.migrate(r.s);
    return r;
  } catch (e) { return null; }
}
/** Supporter or not, remembered in the record for a few minutes so a save does not look it up every time. */
async function memberFlag(user, rec, now) {
  if (rec && rec.m && now - rec.m.t < R.memberTtl) return !!rec.m.v;
  let v = false;
  try { v = !!(await require('./auth').hasGamePerks(user)); } catch (e) { v = false; }
  if (rec) rec.m = { v, t: now };
  return v;
}
/** Name shown on the board: a linked Minecraft name when there is one, otherwise the Discord name. */
const boardName = (user) => String(user['n:' + (user.uuids[0] || '')] || user.name || user.username || 'Player').slice(0, 32);
const fnv = (str) => { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
/** The line the board shows next to a player's points: name, Minecraft id, prestige, supporter. */
// b: the supporter badge, unless the supporter switched it off in the game (nb)
const boardMeta = (user, rec, member) => JSON.stringify({ n: boardName(user), u: user.uuids[0] || null, p: rec.s.pres, b: member && !rec.s.nb ? 1 : 0 });

/** Store the record. The board only moves when the points (or the name line) changed since the last write; force
 *  rewrites both (a prestige, and every time the game is opened, so a board line that went wrong mends itself). */
async function writeRec(user, rec, member, force) {
  const ap = Core.points(rec.s), extra = [];
  if (rec.h) { if (rec.ap !== -1) { extra.push(['ZREM', BOARD, user.id]); rec.ap = -1; } }
  else {
    if (ap !== rec.ap || force) { extra.push(['ZADD', BOARD, String(ap), user.id]); rec.ap = ap; }
    const meta = boardMeta(user, rec, member), mh = fnv(meta);
    if (mh !== rec.nm || force) { extra.push(['HSET', NAMES, user.id, meta]); rec.nm = mh; }
  }
  const set = ['SET', K(user.id), JSON.stringify(rec)];
  if (extra.length) await kv.pipeline([set, ...extra]); else await kv.redis(set);
  return ap;
}
const out = (rec, member, extra) => ({ state: rec.s, member, ap: Core.points(rec.s), now: Date.now(), rev: rec.s.rev || 0, ...extra });

/* Server-only plugins that are not in the public repo: the save check (check.js), and moderation and events (mod.js).
   Live, they come from a private deployment setting (LM_EXT) that npm run ship writes from api/_private/ on the
   owner's computer; locally they are read from that folder. Without the save check, progress is not saved: the page
   keeps it and tries again later, so a missing check never lets anything through. */
const PRIV = (() => {
  let files = {};
  try { if (process.env.LM_EXT) files = JSON.parse(require('zlib').gunzipSync(Buffer.from(process.env.LM_EXT, 'base64')).toString('utf8')) || {}; }
  catch (e) { console.error('Lit Mines: the private setting could not be read.'); }
  const load = (name) => {
    try {
      if (typeof files[name] === 'string') { const m = { exports: {} }; new Function('module', 'exports', files[name])(m, m.exports); return m.exports; }
      return require(require('path').join(__dirname, '_private', name));
    } catch (e) { return null; }
  };
  return { check: load('check.js'), mod: load('mod.js') };
})();
if (PRIV.check) Core.useChecker(PRIV.check);
else if (process.env.VERCEL) console.error('Lit Mines: the save check is not loaded, so saves wait until it is.');
const ext = PRIV.mod;
/* plugin hooks: visit (each signed-in request), before (ahead of the save check), extra (actions not built in here),
   refused (an admin action without admin rights), clear (an admin clears a player), notes (lines for the admin page),
   report (a table for the admin page), op (a button in that table). Each gets the store and the game rules too. */
const hook = async (name, ctx) => {
  if (!ext || typeof ext[name] !== 'function') return null;
  try { return await ext[name]({ ...ctx, redis: kv.redis, rules: R, keys: { names: NAMES, board: BOARD, ns: NS } }); } catch (e) { return null; }
};
const store = (id, rec) => kv.redis(['SET', K(id), JSON.stringify(rec)]);

/* ---- god dash (the admin page): find a player, read their save, change it ---- */
/** Clear a player's strikes: the live ones go, the log stays (marked cleared from this moment) for your records. */
function clearStrikes(rec) { rec.h = 0; rec.k = []; rec.sc = Date.now(); }
/** Store an admin change: the save, their place on the board, and the prestige shown next to their name. */
async function godWrite(id, rec) {
  rec.ap = rec.h ? -1 : Core.points(rec.s);
  const cmds = [['SET', K(id), JSON.stringify(rec)], rec.h ? ['ZREM', BOARD, id] : ['ZADD', BOARD, String(rec.ap), id]];
  const meta = await kv.redis(['HGET', NAMES, id]);
  if (meta) { let m = {}; try { m = JSON.parse(meta); } catch (e) { /* rebuilt on their next save */ } m.p = rec.s.pres; cmds.push(['HSET', NAMES, id, JSON.stringify(m)]); }
  await kv.pipeline(cmds);
}
async function godFind(q) {
  q = q.trim().toLowerCase();
  let ids = [], metas = [];
  if (!q) { ids = (await kv.redis(['ZREVRANGE', BOARD, '0', '49'])) || []; metas = ids.length ? await kv.redis(['HMGET', NAMES, ...ids]) : []; }
  else {
    const flat = (await kv.redis(['HGETALL', NAMES])) || [];
    for (let i = 0; i < flat.length && ids.length < 50; i += 2) if (String(flat[i]).toLowerCase().includes(q) || String(flat[i + 1]).toLowerCase().includes(q)) { ids.push(flat[i]); metas.push(flat[i + 1]); }
  }
  const scores = ids.length ? await kv.pipeline(ids.map((id) => ['ZSCORE', BOARD, id])) : [];
  return ids.map((id, i) => { let m = {}; try { m = JSON.parse(metas[i] || '{}'); } catch (e) { /* skip */ } return { id, n: m.n || 'Player', u: m.u || null, p: m.p || 0, ap: scores[i] == null ? null : Number(scores[i]) }; });
}
/** Counters the admin can set: [field, highest value]. All whole numbers. */
const GOD_COUNTERS = [['clicks', 1e15], ['breaks', 1e15], ['jerry', 1e9], ['fz', 1e9], ['bed', 1e9], ['bif', 1e9], ['xn', 1e7], ['spent', 1e15], ['mega', 1e4]];
const GOD_CAT = () => ({
  gens: D.GENS.map((g) => g.name), forge: D.FORGE.map((f) => f.name),
  items: [...D.ORES.filter((o) => !o.timed).map((o) => ({ id: o.id, name: o.name })), ...D.ITEMS.map((x) => ({ id: x.id, name: x.name }))],
  karma: D.KARMA.map((k) => ({ id: k.id, name: k.name, cost: k.cost })), charms: D.CHARMS.map((c) => ({ id: c.id, name: c.name })),
  skins: D.SKINS.map((k) => ({ id: k.id, name: k.name })), relics: D.RELICS.map((r) => ({ id: r.id, name: r.name })), ach: D.ACH.map((a) => ({ id: a.id, name: a.name, ap: a.ap })),
});
function godView(id, rec) {
  const s = rec.s;
  const now = Date.now();
  return { id, h: rec.h ? 1 : 0, strikes: (rec.k || []).filter((x) => now - x < WINDOW && !(rec.sc && x <= rec.sc)).length, sl: (rec.sl || []).map((e) => ({ ...e, st: lineState(e, rec, now), why: strikeText(e) })), edits: rec.adm || [],
    s: { pres: s.pres, tok: s.tok, boost: s.boost || 0, ore: s.ore, life: s.life, all: s.all, dust: s.dust, crates: Core.unopened(s), pk: s.pk, gens: s.gens, inv: s.inv, karma: s.karma, charms: s.charms, ap: Core.points(s), t: s.t,
      ...Object.fromEntries(GOD_COUNTERS.map(([k]) => [k, s[k] || 0])), skins: s.skins, rl: s.rl, ach: s.ach },
    cat: GOD_CAT() };
}
/** Apply the admin's changes to a save. Unknown ids are dropped; a number that makes no sense refuses the whole edit. */
function godEdit(s, e) {
  const n = (k, max) => { if (e[k] == null || e[k] === '') return undefined; const v = Number(e[k]); if (!Number.isFinite(v) || v < 0 || v > max) throw k; return v; };
  try {
    const st = {};
    [['pres', 1000, 1], ['tok', 1e300, 1], ['boost', 9], ['ore', 1e300], ['life', 1e300], ['all', 1e300], ['dust', 1e12, 1], ['pk', D.FORGE.length - 1, 1], ['crates', 1e6, 1]]
      .forEach(([k, max, int]) => { const v = n(k, max); if (v !== undefined) st[k] = int ? Math.floor(v) : v; });
    GOD_COUNTERS.forEach(([k, max]) => { const v = n(k, max); if (v !== undefined) st[k] = Math.floor(v); });
    const gens = Array.isArray(e.gens) ? e.gens.slice(0, D.GENS.length).map((v) => { const x = Number(v); if (!Number.isFinite(x) || x < 0 || x > 1e7) throw 'gens'; return Math.floor(x); }) : null;
    const okItem = new Set([...D.ORES.map((o) => o.id), ...D.ITEMS.map((x) => x.id)]), inv = {};
    if (e.inv && typeof e.inv === 'object') Object.keys(e.inv).forEach((k) => { if (!okItem.has(k)) return; const x = Number(e.inv[k]); if (!Number.isFinite(x) || x < 0 || x > 1e12) throw 'inv'; inv[k] = Math.floor(x); });
    // every value checked: now change the save. A new prestige moves the save the way the game would (a fresh run there).
    if (st.pres !== undefined && st.pres !== s.pres) Core.movePrestige(s, st.pres);
    ['tok', 'boost', 'ore', 'life', 'all', 'dust', 'pk', ...GOD_COUNTERS.map(([k]) => k)].forEach((k) => { if (st[k] !== undefined) s[k] = st[k]; });
    if (st.crates !== undefined) { s.cb = st.crates + s.opened - s.cr; if (s.cb < 0) { s.cb = 0; s.opened = s.cr - st.crates; } }
    if (gens) gens.forEach((x, i) => { s.gens[i] = x; });
    Object.keys(inv).forEach((k) => { if (inv[k]) s.inv[k] = inv[k]; else delete s.inv[k]; });
    if (Array.isArray(e.karma)) s.karma = [...new Set(e.karma.filter((k) => D.KARMA.some((x) => x.id === k)))];
    if (Array.isArray(e.charms)) s.charms = [...new Set(e.charms.filter((k) => D.CHARMS.some((x) => x.id === k)))];
    // a picked list replaces the ids the game knows; ids it does not know (retired, or from a later update) are kept
    const pickIds = (have, sent, list) => { const ok = new Set(list.map((x) => x.id)); return [...new Set([...(have || []).filter((k) => !ok.has(k)), ...sent.filter((k) => ok.has(k))])]; };
    if (Array.isArray(e.skins)) { s.skins = pickIds(s.skins, ['default', ...e.skins], D.SKINS); if (!s.skins.includes(s.skin)) s.skin = 'default'; }
    if (Array.isArray(e.rl)) s.rl = pickIds(s.rl, e.rl, D.RELICS);
    if (Array.isArray(e.ach)) s.ach = pickIds(s.ach, e.ach, D.ACH); // ones still earned come back on the check below
  } catch (k) { return 'That ' + k + ' value does not make sense.'; }
  s.life = Math.max(s.life, s.ore); s.all = Math.max(s.all, s.life);
  Core.tidy(s); // the prestige shop within the karma earned, a pickaxe the realm allows: the next save has nothing to flag
  return null;
}

/** One line of evidence per strike for the admin page: what was flagged, and what the page claimed against what the server held. */
function strikeLog(rec, prev, sent, r, now, member, action) {
  rec.sl = rec.sl || [];
  const last = rec.sl[rec.sl.length - 1], f = (r.flags || []).slice(0, 8).sort();
  if (last && last.f.join() === f.join() && now - last.t < R.strikeGapMs) { last.c = (last.c || 1) + 1; last.t2 = now; return; }
  const d = {};
  if (sent && typeof sent === 'object') WATCH.forEach((k) => { if (typeof sent[k] === 'number' && typeof prev[k] === 'number' && sent[k] !== prev[k]) d[k] = [prev[k], sent[k]]; });
  rec.sl.push({ t: now, f, g: r.gross ? 1 : 0, c: 1, gap: Math.round((now - (prev.t || now)) / 1000), a: String(action || '').slice(0, 12), m: member ? 1 : 0,
    p: prev.pres | 0, cl: (r.clamps || []).slice(0, 8), d, x: r.info || undefined });
  if (rec.sl.length > LOGCAP) rec.sl = rec.sl.slice(-LOGCAP);
}

/* ---- strikes in plain words, for the admin page ---- */
/** A number short enough to read: 1,234 under a million, else 1.29e24. */
const shortNum = (v) => (typeof v !== 'number' || !isFinite(v) ? '?' : Math.abs(v) < 1e6 ? Math.round(v).toLocaleString('en-US') : v.toExponential(2).replace('e+', 'e'));
/** What each check is about, for the ones that are a plain field of the save. Anything else shows by its own name. */
const FLAG_WORDS = { ore: 'ore', life: 'lifetime ore', all: 'all time ore', clicks: 'clicks', dust: 'mystery dust', breaks: 'blocks broken', bed: 'bedrock', bedrock: 'bedrock',
  jerry: 'Jerrys', crates: 'crates', inv: 'items', karma: 'prestige shop', spend: 'spending', craft: 'crafting' };
const flagWords = (f) => [...new Set((f || []).map((x) => FLAG_WORDS[x] || x))].join(', ');
/** Where one strike line stands now: active (counts toward a hide), expired (over 24 hours old) or cleared (by an admin). */
function lineState(e, rec, now) { return rec.sc && e.t <= rec.sc ? 'cleared' : now - (e.t2 || e.t) < WINDOW ? 'active' : 'expired'; }
/** One strike line as a sentence: what the page claimed, against what the game allows in that time. */
function strikeText(e) {
  const x = e.x && typeof e.x === 'object' ? e.x : null, times = (e.c || 1) > 1 ? ' It happened in ' + e.c + ' saves in a row.' : '';
  const sec = x ? (x.el != null ? x.el + (x.lag || 0) : x.w) : null;
  let s;
  if (x && typeof x.got === 'number' && typeof x.max === 'number' && x.max > 0) {
    const over = x.got / x.max;
    s = 'Gained ' + shortNum(x.got) + ' ore in ' + (typeof sec === 'number' ? Number(sec.toFixed(1)) + 's' : 'one save') + ' of play, but the most the game allows in that time is ' + shortNum(x.max) +
      ' (' + (over >= 10 ? Math.round(over) : over.toFixed(1)) + 'x too much).';
  } else {
    const d = e.d || {}, ks = Object.keys(d).filter((k) => Array.isArray(d[k]) && typeof d[k][0] === 'number' && typeof d[k][1] === 'number').slice(0, 3);
    s = 'More ' + (flagWords(e.f) || 'progress') + ' than the game allows since the last save' + (ks.length ? ' (' + ks.map((k) => (FLAG_WORDS[k] || k) + ' ' + shortNum(d[k][0]) + ' to ' + shortNum(d[k][1])).join(', ') + ')' : '') + '.';
  }
  return s + (e.g ? ' Far over the limit, so it counted at once.' : '') + times;
}
/** The admin's strike table: everyone with a strike on record, newest first, plus every log line flat for a CSV. */
async function strikeReport() {
  const flat = (await kv.redis(['HGETALL', SX])) || [];
  const ids = []; for (let i = 0; i < flat.length; i += 2) ids.push([flat[i], Number(flat[i + 1]) || 0]);
  ids.sort((a, b) => b[1] - a[1]); ids.length = Math.min(ids.length, 150);
  const none = { table: { title: 'Strikes from the save check', note: 'Nobody has a strike on record yet.', cols: [], rows: [] }, log: [] };
  if (!ids.length) return none;
  const recs = await kv.pipeline(ids.map(([id]) => ['GET', K(id)]));
  const names = (await kv.redis(['HMGET', NAMES, ...ids.map(([id]) => id)])) || [];
  const now = Date.now(), rows = [], log = [];
  ids.forEach(([id], i) => {
    let rec = null, n = id; try { rec = JSON.parse(recs[i]); } catch (e) { /* gone */ } try { n = JSON.parse(names[i]).n || n; } catch (e) { /* keep the id */ }
    if (!rec) return;
    const sl = rec.sl || [], live = (rec.k || []).filter((x) => now - x < WINDOW && !(rec.sc && x <= rec.sc)).length, lastE = sl[sl.length - 1];
    const status = rec.h ? { t: 'Hidden from the board', tone: 'warn' } : live ? { t: 'Active: ' + live + ' of ' + STRIKES, tone: 'amber' }
      : lastE && lineState(lastE, rec, now) === 'cleared' ? { t: 'Cleared by you', tone: 'off' } : { t: 'Expired', tone: 'off' };
    rows.push({ id, dim: !rec.h && !live, cells: [n, status, lastE ? strikeText(lastE) : '', lastE ? agoText(now - (lastE.t2 || lastE.t)) : '', sl.length + (sl.length === 1 ? ' strike' : ' strikes')],
      ops: rec.h || live ? [{ op: 'sclear', label: 'Clear strikes' }] : [] });
    sl.forEach((e) => log.push({ id, name: n, time: new Date(e.t).toISOString(), state: lineState(e, rec, now), what: strikeText(e), flags: (e.f || []).join('|'), saves: e.c || 1, gross: e.g ? 1 : 0, gap_s: e.gap, action: e.a, member: e.m,
      prestige: e.p, clamps: (e.cl || []).join('|'), hidden_now: rec.h ? 1 : 0, fields: JSON.stringify(e.d || {}), check: e.x ? JSON.stringify(e.x) : '' }));
  });
  rows.sort((a, b) => (a.dim ? 1 : 0) - (b.dim ? 1 : 0)); // the ones that still count first
  return { table: { title: 'Strikes from the save check (' + rows.length + ')', note: 'A strike is a save that claimed more than the game allows in the time played. ' +
    'Three active strikes in 24 hours hide a player from the board. Strikes expire after 24 hours, or when you clear them; expired ones stay listed, greyed out, for your records. Click a row to see every strike.',
    cols: ['Player', 'Status', 'Latest strike', 'When', 'On record'], rows }, log };
}
/** "5 min ago", "3 h ago", "2 days ago". */
function agoText(ms) { const m = Math.round(ms / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; }
/** One entry as the admin's scan shows it: what the save says, what the board says, and what does not add up. */
function entryRow(id, raw, metaStr, score, userName) {
  const rec = parseRec(raw), issues = [];
  let m = null; if (metaStr) { try { m = JSON.parse(metaStr) || {}; } catch (e) { m = {}; } }
  const on = score != null, ap = rec ? Core.points(rec.s) : null;
  if (!rec) issues.push(raw ? 'save unreadable' : 'no save');
  else {
    if (rec.h && on) issues.push('hidden but still on the board');
    if (!rec.h && !on) issues.push('missing from the board');
    if (!rec.h && on && score !== ap) issues.push('board shows ' + score + ' AP');
    if (!m) issues.push('no board name');
    else if ((m.p || 0) !== rec.s.pres) issues.push('board shows P' + (m.p || 0));
  }
  // n is the same name adel asks for (see nameOf)
  return { id, n: (m && m.n) || userName || null, save: !!rec, h: rec && rec.h ? 1 : 0, sp: rec ? rec.s.pres : null, bp: m ? m.p || 0 : null,
    ap, board: on ? score : null, t: rec ? rec.s.t || null : null, k: rec ? (rec.k || []).length : 0, fix: !!rec && issues.length > 0, issues };
}
/** Every Lit Mines entry wherever it is kept: saves (found by walking the keys, since no list holds them all), the board,
 *  the name list and the strike list. Reads every save once, so it only runs when the admin presses Scan. */
async function scanAll() {
  const CAP = 5000, ids = new Set();
  let cur = '0', loops = 0, capped = false;
  do {
    const r = (await kv.redis(['SCAN', cur, 'MATCH', K('*'), 'COUNT', '1000'])) || ['0', []];
    cur = String(r[0]); (r[1] || []).forEach((k) => ids.add(String(k).slice(K('').length)));
    if (cur !== '0' && (++loops >= 400 || ids.size >= CAP)) { capped = true; break; }
  } while (cur !== '0');
  const meta = new Map(), score = new Map(), struck = new Set();
  const [fn, fb, fs] = await kv.pipeline([['HGETALL', NAMES], ['ZREVRANGE', BOARD, '0', '-1', 'WITHSCORES'], ['HGETALL', SX]]);
  for (let i = 0; i < (fn || []).length; i += 2) { ids.add(fn[i]); meta.set(fn[i], fn[i + 1]); }
  for (let i = 0; i < (fb || []).length; i += 2) { ids.add(fb[i]); score.set(fb[i], Number(fb[i + 1])); }
  for (let i = 0; i < (fs || []).length; i += 2) { ids.add(fs[i]); struck.add(fs[i]); }
  const list = [...ids].slice(0, CAP), rows = [], sx = [];
  let found = 0;
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100), raws = await kv.pipeline(part.map((id) => ['GET', K(id)]));
    const noName = part.filter((id) => { try { return !JSON.parse(meta.get(id) || '{}').n; } catch (e) { return true; } }), users = await S.usersById(noName), un = new Map(noName.map((id, j) => [id, users[j] ? boardName(users[j]) : null]));
    part.forEach((id, j) => {
      rows.push(entryRow(id, raws[j], meta.get(id), score.has(id) ? score.get(id) : null, un.get(id)));
      // players hidden or struck before the strike list existed join it, so the strike table shows them
      const r = parseRec(raws[j]);
      if (r && (r.h || (r.k && r.k.length) || (r.sl && r.sl.length))) { found++; if (!struck.has(id)) sx.push(['HSET', SX, id, String((r.sl && r.sl.length && r.sl[r.sl.length - 1].t) || (r.k && r.k[r.k.length - 1]) || 1)]); }
    });
  }
  if (sx.length) await kv.pipeline(sx);
  // two entries showing the same name: the board can only tell them apart by their numbers
  const byName = {}; rows.forEach((r) => { if (r.n) (byName[r.n.toLowerCase()] = byName[r.n.toLowerCase()] || []).push(r); });
  Object.values(byName).forEach((g) => { if (g.length > 1) g.forEach((r) => r.issues.push('same name as ' + (g.length - 1) + ' other entr' + (g.length === 2 ? 'y' : 'ies'))); });
  rows.sort((a, b) => (b.issues.length > 0) - (a.issues.length > 0) || b.h - a.h || (b.ap || 0) - (a.ap || 0));
  return { rows, found, capped, scanned: list.length,
    counts: { total: rows.length, saves: rows.filter((r) => r.save).length, board: score.size, hidden: rows.filter((r) => r.h).length, problems: rows.filter((r) => r.issues.length).length } };
}
/** The name an admin types to delete an entry: the board name, else the account's name, else the word "delete". */
async function nameOf(id) {
  let n = ''; try { n = JSON.parse((await kv.redis(['HGET', NAMES, id])) || '{}').n || ''; } catch (e) { /* none */ }
  if (!n) { const [u] = await S.usersById([id]); if (u) n = boardName(u); }
  return n;
}

/** Run the checks on what the page sent and record a strike when there is one. */
function settle(rec, sent, member, soft, now, action, el) {
  const before = rec.s;
  // el: how long the page says it played since its last answered save (its own clock), for a server that answers late
  const r = Core.bound(rec.s, sent, { now, member, soft, verify, el: Number.isFinite(el) && el >= 0 ? el : null });
  rec.s = r.state;
  if (r.strikes) {
    strikeLog(rec, before, sent, r, now, member, action);
    rec.k = (rec.k || []).filter((x) => now - x < WINDOW);
    const last = rec.k.length ? rec.k[rec.k.length - 1] : 0;
    if (r.gross || now - last >= R.strikeGapMs) rec.k.push(now); // one cause, saved again and again, is one strike
    if (rec.k.length >= STRIKES) rec.h = 1;
  }
  return r;
}

/* ---- /limbo, the island. Its rules are in _lib/mines-rules.js; the save check comes from a private deployment setting,
   and without it nothing is saved: the page keeps the island and tries again later. ---- */
let isleRun;
const isle = () => {
  if (isleRun !== undefined) return isleRun;
  try {
    const m = { exports: {} };
    new Function('module', 'exports', 'require', require('zlib').gunzipSync(Buffer.from(process.env.LM_ISLE || '', 'base64')).toString('utf8'))(m, m.exports, (n) => { if (n === 'crypto') return crypto; throw new Error('not here: ' + n); });
    isleRun = m.exports({ kv, Se: S, engine: () => require('./_lib/mines-rules').Limbo, cosmetics: () => require('./_lib/cosmetics'), memberOf: (u) => require('./auth').hasGamePerks(u) });
  } catch (e) { console.error('mines1337: the private setting could not be read.'); isleRun = null; }
  return isleRun;
};
const ISLE = /^(isle|i(load|claim|save|swap|prestige|gift|board|watch|act))$/;
async function island(req, res, action) {
  const run = isle();
  if (!run) { res.setHeader('Retry-After', '60'); return fail(res, 503, 'Saving is paused for a moment.'); }
  if (action !== 'iboard' && req.method !== 'POST') return fail(res, 405, 'Method not allowed');
  if (req.headers.origin && !originAllowed(req.headers.origin)) return fail(res, 403, 'Only from litstats.com.');
  try {
    let user = null;
    if (!['iboard', 'iwatch', 'iact'].includes(action)) {
      user = await S.currentUser(req);
      const wait = user ? accountLimited('isle' + user.id, { perMinute: 20, burst: 15 }) : 0;
      if (wait) { res.setHeader('Retry-After', String(wait)); return fail(res, 429, 'Too many requests. Slow down a little.'); }
      if (user && action === 'iload') await S.renewSession(req, res).catch(() => {}); // somebody who plays stays signed in
    }
    const x = await run({ action, req, user, body: body(req), keys: { ns: NS }, admin: /^i(watch|act)$/.test(action) && isAdmin(req) });
    return x ? res.status(x.status || 200).json(x.body) : fail(res, 400, 'Unknown action.');
  } catch (e) { console.error('mines1337', e); return fail(res, 500, 'Could not reach the island right now.'); }
}

module.exports = async (req, res) => {
  const action = String(req.query.action || '');
  const pub = action === 'board' || action === 'iboard';
  const cache = pub ? 'public, max-age=60, s-maxage=300, stale-while-revalidate=1800' : 'no-store';
  if (!guard(req, res, { methods: ['GET', 'POST'], credentials: !pub, cache, rate: { perMinute: 30, burst: 12 } })) return;
  if (!kv.isConfigured()) return fail(res, 503, 'Storage is off.');
  if (ISLE.test(action) && (process.env.LM_ISLE || !require('./_lib/localenv').isLocal())) return island(req, res, action);
  try {
    if (action === 'board') {
      const flat = await kv.redis(['ZREVRANGE', BOARD, '0', '49', 'WITHSCORES']) || [];
      const ids = flat.filter((_, i) => i % 2 === 0);
      const metas = ids.length ? await kv.redis(['HMGET', NAMES, ...ids]) : [];
      const rows = ids.map((id, i) => {
        let m = {}; try { m = JSON.parse(metas[i] || '{}'); } catch (e) { /* skip */ }
        return { n: m.n || 'Player', u: m.u || null, p: m.p || 0, b: m.b || 0, ap: Number(flat[i * 2 + 1]) };
      });
      return res.status(200).json({ rows });
    }

    if (action === 'clear') {
      if (!isAdmin(req)) { await hook('refused', { req, action, user: () => S.currentUser(req), readRec, store }); return fail(res, 403, 'Forbidden'); }
      const id = String(body(req).id || ''); const rec = await readRec(id);
      if (!rec) return fail(res, 404, 'No such player.');
      rec.h = 0; rec.k = []; await hook('clear', { id, rec }); rec.ap = Core.points(rec.s);
      await kv.pipeline([['SET', K(id), JSON.stringify(rec)], ['ZADD', BOARD, String(rec.ap), id]]);
      return res.status(200).json({ ok: true });
    }

    /* god dash: an edit counts as a save from another device, so a page that is open steps aside instead of writing over it */
    if (['afind', 'aget', 'aset', 'areport', 'ascan', 'aop', 'adel', 'afix'].includes(action)) {
      if (!isAdmin(req)) { await hook('refused', { req, action, user: () => S.currentUser(req), readRec, store }); return fail(res, 403, 'Forbidden'); }
      const b = req.method === 'POST' ? body(req) : req.query;
      if (action === 'afind') return res.status(200).json({ rows: await godFind(String(b.q || '')), checks: { save: Core.hasChecker(), mod: !!ext } });
      if (action === 'ascan') {
        // every entry, hidden ones and leftovers included: reads every save once, so it only runs when you press the button
        if (req.method !== 'POST') return fail(res, 405, 'Use POST');
        return res.status(200).json({ ok: true, ...(await scanAll()) });
      }
      if (action === 'afix') {
        // rebuild board lines from the saves: points, prestige and name. The saves are not touched. { id } or { ids: [...] }
        if (req.method !== 'POST') return fail(res, 405, 'Use POST');
        const ids = [...new Set((Array.isArray(b.ids) ? b.ids : [b.id]).map((x) => String(x || '').slice(0, 64)).filter(Boolean))].slice(0, 300);
        if (!ids.length) return fail(res, 400, 'No player.');
        const fixed = [], skipped = [];
        for (let i = 0; i < ids.length; i += 50) {
          const part = ids.slice(i, i + 50);
          const [raws, olds, users] = await Promise.all([kv.pipeline(part.map((id) => ['GET', K(id)])), kv.pipeline(part.map((id) => ['HGET', NAMES, id])), S.usersById(part)]);
          const cmds = [];
          part.forEach((id, j) => {
            const rec = parseRec(raws[j]); if (!rec) { skipped.push(id); return; }
            let meta = null;
            if (users[j]) meta = boardMeta(users[j], rec, rec.m && rec.m.v);
            else if (olds[j]) { let m = {}; try { m = JSON.parse(olds[j]) || {}; } catch (e) { /* rebuilt from the save */ } m.p = rec.s.pres; meta = JSON.stringify(m); }
            cmds.push(rec.h ? ['ZREM', BOARD, id] : ['ZADD', BOARD, String(Core.points(rec.s)), id]);
            if (meta) cmds.push(['HSET', NAMES, id, meta]);
            fixed.push({ id, raw: raws[j], meta, user: users[j] });
          });
          if (cmds.length) await kv.pipeline(cmds);
        }
        const scores = fixed.length ? await kv.pipeline(fixed.map((x) => ['ZSCORE', BOARD, x.id])) : [];
        const rows = fixed.map((x, i) => entryRow(x.id, x.raw, x.meta, scores[i] == null ? null : Number(scores[i]), x.user ? boardName(x.user) : null));
        if (!fixed.length) return fail(res, 404, 'There is no save to rebuild from. Delete the entry instead.');
        const one = rows.length === 1 ? rows[0] : null;
        return res.status(200).json({ ok: true, rows, skipped,
          msg: one ? (one.h ? 'Kept off the board (hidden). Name line set to P' + one.sp + '.' : 'Board line rebuilt: P' + one.sp + ', ' + one.ap + ' AP.') : 'Rebuilt ' + rows.length + ' board lines' + (skipped.length ? ', ' + skipped.length + ' had no save' : '') + '.' });
      }
      if (action === 'areport') {
        const m = (await hook('report', {})) || { title: '', cols: [], rows: [] };
        const sx = await strikeReport();
        const dl = ((await kv.redis(['LRANGE', DELLOG, '0', '29'])) || []).map((x) => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
        const del = { title: 'Deleted players (' + dl.length + ')', note: 'The last players you deleted, newest first. Their saves are gone; this is only a record.', cols: ['Player', 'Deleted (UTC)', 'Prestige', 'AP', 'Strikes'],
          rows: dl.map((x) => ({ id: x.id, cells: [x.n, new Date(x.t).toISOString().slice(0, 16).replace('T', ' '), x.p == null ? '' : 'P' + x.p, x.ap == null ? '' : String(x.ap), String(x.k) + ' (' + x.sl + ' logged)'], ops: [] })) };
        return res.status(200).json({ ...m, tables: [m.title ? m : null, sx.table, dl.length ? del : null].filter(Boolean), log: sx.log });
      }
      if (action === 'adel') {
        // Delete an entry for good: the save, the board line, and every list that names them. Works on a leftover with no
        // save too. Their name is typed as a check (an entry with no name on record: the word "delete").
        if (req.method !== 'POST') return fail(res, 405, 'Use POST');
        const id = String(b.id || '').slice(0, 64); if (!id) return fail(res, 400, 'No player.');
        const rec = await readRec(id), nm = await nameOf(id), want = nm || 'delete';
        if (String(b.confirm || '').trim().toLowerCase() !== want.toLowerCase()) return fail(res, 400, nm ? 'Type the player name exactly to delete them.' : 'Type delete to remove this entry.');
        await kv.pipeline([['DEL', K(id), NS + 'u:' + id], ['ZREM', BOARD, id], ['HDEL', NAMES, id], ['HDEL', SX, id],
          ['LPUSH', DELLOG, JSON.stringify({ t: Date.now(), id, n: nm || id, p: rec ? rec.s.pres : null, ap: rec ? Core.points(rec.s) : null, k: rec ? (rec.k || []).length : 0, sl: rec ? (rec.sl || []).length : 0 })], ['LTRIM', DELLOG, '0', '199']]);
        await hook('remove', { id });
        return res.status(200).json({ ok: true, msg: (nm || 'The entry') + ' was deleted.' });
      }
      const id = String(b.id || '').slice(0, 64), rec = await readRec(id);
      if (!rec) return fail(res, 404, 'No such player.');
      if (action === 'aget') return res.status(200).json({ ...godView(id, rec), n: await nameOf(id), notes: (await hook('notes', { id, rec })) || [] });
      if (req.method !== 'POST') return fail(res, 405, 'Use POST');
      if (action === 'aop') {
        if (b.op === 'sclear') { clearStrikes(rec); await godWrite(id, rec); return res.status(200).json({ ok: true, msg: 'Strikes cleared.' }); }
        const x = await hook('op', { id, op: String(b.op || '').slice(0, 20), rec });
        if (!x) return fail(res, 400, 'Unknown button.');
        await godWrite(id, rec);
        return res.status(200).json({ ok: !!x.ok, msg: String(x.msg || '') });
      }
      const err = godEdit(rec.s, b.s && typeof b.s === 'object' ? b.s : {});
      if (err) return fail(res, 400, err);
      if (b.unflag) { clearStrikes(rec); await hook('clear', { id, rec }); }
      Core.checkAch(rec.s);
      rec.s.rev = (rec.s.rev || 0) + 1; rec.tab = 'admin';
      rec.adm = [...(rec.adm || []), { t: Date.now(), f: Object.keys(b.s || {}).slice(0, 20).concat(b.unflag ? ['unflag'] : []) }].slice(-10);
      await godWrite(id, rec);
      return res.status(200).json(godView(id, rec));
    }

    // the island took this page over: a tab that still has the old game open is told so, and old saves stay as they were
    if (process.env.LM_ISLE) return fail(res, 410, 'Lit Mines has moved on. Reload the page.');
    const user = await S.currentUser(req);
    if (!user) return fail(res, 401, 'Sign in with Discord first.');
    const rec = await readRec(user.id);
    const now = Date.now();
    if (rec && await hook('visit', { id: user.id, rec, now, req, action })) await store(user.id, rec); // a plugin changed the record

    if (action === 'load') {
      if (!rec) return res.status(200).json({ none: true });
      const member = await memberFlag(user, rec, now);
      // lean=1: a supporter switched the longer offline time off, so it counts like everyone else's
      const gain = Core.offline(rec.s, now - (rec.s.t || now), member && req.query.lean !== '1');
      rec.s.t = now; Core.checkAch(rec.s);
      rec.s.rev = (rec.s.rev || 0) + 1; rec.tab = tabOf(req.query.tab) || rec.tab || ''; // this tab plays now: older tabs go stale
      await writeRec(user, rec, member, true); // opening the game rewrites the board line, so it can never stay wrong
      return res.status(200).json(out(rec, member, { gain, dv: Core.DV }));
    }

    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
    const b = body(req);

    if (action === 'claim') {
      if (rec) return res.status(200).json(out(rec, await memberFlag(user, rec, now), { gain: 0, dv: Core.DV }));
      const seed = crypto.randomBytes(4).readUInt32LE(0) || 1;
      const g = b.guest && typeof b.guest === 'object' ? b.guest : null;
      const s = g ? Core.importGuest(g, seed, verify) : Core.fresh(seed);
      s.t = now; s.rev = 1; Core.checkAch(s);
      const nr = { s, h: 0, k: [], tab: tabOf(b.tab) };
      const member = await memberFlag(user, nr, now);
      const ok = await kv.redis(['SET', K(user.id), JSON.stringify(nr), 'NX']);
      if (!ok) { const cur = (await readRec(user.id)) || nr; return res.status(200).json(out(cur, member, { gain: 0, dv: Core.DV })); }
      await writeRec(user, nr, member, true);
      return res.status(200).json(out(nr, member, { gain: 0, dv: Core.DV }));
    }

    if (!rec) return fail(res, 409, 'Start a run first.');
    if (!['save', 'open', 'xstart', 'xclaim', 'prestige', 'astart', 'aclaim', 'aquit', 'relic', 'daily'].includes(action)) {
      const x = await hook('extra', { action, req, body: b, rec, user, now, member: () => memberFlag(user, rec, now), save: (m) => writeRec(user, rec, m, false), out });
      if (x) return res.status(x.status || 200).json(x.body);
      return fail(res, 400, 'Unknown action.');
    }
    const sent = b.s && typeof b.s === 'object' ? b.s : null;
    const tab = tabOf(b.tab), cur = rec.s.rev || 0, rev = Number.isFinite(b.rev) ? Math.floor(b.rev) : null;
    const reload = b.dv !== Core.DV;
    let soft = reload || rev == null;
    if (rev != null && rev < cur) {
      // another tab (or device) saved since this page last heard back: keep what is stored and tell the page
      if (tab && rec.tab && tab !== rec.tab) return res.status(200).json(out(rec, await memberFlag(user, rec, now), { stale: true, flags: [], clamps: [], reload: reload || undefined }));
      soft = true; // this tab, with an answer it never got (a keepalive on the way out): check it gently
    }
    const member = await memberFlag(user, rec, now), prevPres = rec.s.pres;
    const touched = await hook('before', { id: user.id, action, body: b, sent, prev: rec.s, rec, now, rev, cur, soft });
    if (!Core.hasChecker()) { if (touched) await store(user.id, rec); res.setHeader('Retry-After', '60'); return fail(res, 503, 'Saving is paused for a moment. Your progress is kept on this device.'); }
    const r = settle(rec, sent, member, soft, now, action, Number(b.el));
    if (r.strikes) { try { await kv.redis(['HSET', SX, user.id, String(now)]); } catch (e) { /* the log is in the record anyway */ } }
    const extra = { flags: r.flags, clamps: r.clamps };
    if (reload) extra.reload = true;

    if (action === 'xstart') {
      extra.ok = Core.expStart(rec.s, String(b.id || ''), now);
    } else if (action === 'xclaim') {
      const x = Core.expClaim(rec.s, now); extra.raid = x; extra.ok = !!(x && !x.wait);
      Core.checkAch(rec.s);
    } else if (action === 'prestige') {
      const gain = Core.tokenGain(rec.s), ok = Core.prestige(rec.s);
      Core.checkAch(rec.s); extra.ok = ok; extra.gained = ok ? gain : 0;
    } else if (action === 'astart') {
      const id = String(b.id || '').slice(0, 40);
      extra.ok = Core.advStart(rec.s, id, now, puzzleSeed(user.id, Core.advTotal(rec.s), id));
    } else if (action === 'aclaim') {
      const sol = Array.isArray(b.sol) && b.sol.length <= 400 ? b.sol.map((v) => Math.floor(Number(v)) || 0) : null;
      const x = Core.advClaim(rec.s, sol, now); extra.adv = x; extra.ok = !!(x && x.ok);
      Core.checkAch(rec.s);
    } else if (action === 'aquit') {
      extra.ok = Core.advQuit(rec.s);
    } else if (action === 'daily') {
      // keep: false when a supporter switched the streak saver off
      const x = Core.dailyClaim(rec.s, now, member && b.keep !== false); extra.daily = x; extra.ok = !!x;
      Core.checkAch(rec.s);
    } else if (action === 'relic') {
      extra.ok = Core.buyRelic(rec.s, String(b.id || '').slice(0, 40));
      Core.checkAch(rec.s);
    }

    rec.s.t = now; rec.s.rev = cur + 1; if (tab) rec.tab = tab;
    await writeRec(user, rec, member, rec.s.pres !== prevPres);
    return res.status(200).json(out(rec, member, extra));
  } catch (e) {
    console.error('idle', e);
    return fail(res, 500, 'Could not reach the mine right now. Try again.');
  }
};
module.exports._ext = ext; // for the tests
