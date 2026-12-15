// /api/idle: saves, crates, prestige and the board for the Lit Mines mini-game.
//   GET  ?action=load      (signed in) -> { state, member, ap, gain } or { none: true }
//   POST ?action=claim     (signed in) { guest } -> start an account run (a guest's early progress is clamped)
//   POST ?action=save      (signed in) { s } -> checks the page's state against the last one, returns what is kept
//   POST ?action=open      (signed in) { s, count } -> same check, then opens crates from the seed
//   POST ?action=xstart    (signed in) { s, id } -> send the crew on a raid (the server keeps the start time)
//   POST ?action=xclaim    (signed in) { s } -> collect a finished raid (the server rolls it from the seed)
//   POST ?action=prestige  (signed in) { s } -> same check, then resets for tokens
//   GET  ?action=board     -> top 50 by achievement points (cached)
//   POST ?action=clear     (admin) { id } -> lets a hidden player back on the board
'use strict';
const crypto = require('crypto');
const { guard, fail, isAdmin } = require('./_lib/guard');
const S = require('./_lib/session');
const kv = require('./_kv');
const Core = require('../assets/js/idle-core.js');

const K = (id) => 'ls:idle:u:' + id, BOARD = 'ls:idle:ap', NAMES = 'ls:idle:names';
const body = (req) => { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } };
const STRIKES = 3, WINDOW = 86400000;

async function readRec(id) {
  const raw = await kv.redis(['GET', K(id)]);
  if (!raw) return null;
  try { const r = JSON.parse(raw); if (r && r.s) Core.normalize(r.s); return r && r.s ? r : null; } catch (e) { return null; }
}
const memberFlag = async (user) => {
  try { return !!(await require('./auth').memberOf(user)); } catch (e) { return false; }
};
/** Name shown on the board: a linked Minecraft name when there is one, otherwise the Discord name. */
const boardName = (user) => String(user['n:' + (user.uuids[0] || '')] || user.name || user.username || 'Player').slice(0, 32);

async function writeRec(user, rec, member, prevAp, force) {
  const ap = Core.points(rec.s);
  const cmds = [['SET', K(user.id), JSON.stringify(rec)]];
  if (rec.h) { cmds.push(['ZREM', BOARD, user.id]); }
  else if (ap !== prevAp || force) {
    cmds.push(['ZADD', BOARD, String(ap), user.id]);
    cmds.push(['HSET', NAMES, user.id, JSON.stringify({ n: boardName(user), u: user.uuids[0] || null, p: rec.s.pres, b: member ? 1 : 0 })]);
  }
  await kv.pipeline(cmds);
  return ap;
}
const out = (rec, member, extra) => ({ state: rec.s, member, ap: Core.points(rec.s), ...extra });

/** Run the checks on what the page sent, record strikes, and return { rec, flags }. */
function settle(rec, sent, member) {
  const r = Core.bound(rec.s, sent, { now: Date.now(), member });
  rec.s = r.state;
  if (r.strikes) {
    const t = Date.now();
    rec.k = (rec.k || []).filter((x) => t - x < WINDOW).concat(t);
    if (rec.k.length >= STRIKES) rec.h = 1;
  }
  return r.flags;
}

module.exports = async (req, res) => {
  const action = String(req.query.action || '');
  const pub = action === 'board';
  const cache = pub ? 'public, max-age=60, s-maxage=300, stale-while-revalidate=1800' : 'no-store';
  if (!guard(req, res, { methods: ['GET', 'POST'], credentials: !pub, cache, rate: { perMinute: 30, burst: 12 } })) return;
  if (!kv.isConfigured()) return fail(res, 503, 'Storage is off.');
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
      if (!isAdmin(req)) return fail(res, 403, 'Forbidden');
      const id = String(body(req).id || ''); const rec = await readRec(id);
      if (!rec) return fail(res, 404, 'No such player.');
      rec.h = 0; rec.k = [];
      await kv.pipeline([['SET', K(id), JSON.stringify(rec)], ['ZADD', BOARD, String(Core.points(rec.s)), id]]);
      return res.status(200).json({ ok: true });
    }

    const user = await S.currentUser(req);
    if (!user) return fail(res, 401, 'Sign in with Discord first.');
    const rec = await readRec(user.id);

    if (action === 'load') {
      if (!rec) return res.status(200).json({ none: true });
      const member = await memberFlag(user), now = Date.now();
      const gain = Core.offline(rec.s, now - (rec.s.t || now), member);
      rec.s.t = now; Core.checkAch(rec.s);
      await kv.redis(['SET', K(user.id), JSON.stringify(rec)]);
      return res.status(200).json(out(rec, member, { gain }));
    }

    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
    const b = body(req);

    if (action === 'claim') {
      if (rec) return res.status(200).json(out(rec, await memberFlag(user), { gain: 0 }));
      const seed = crypto.randomBytes(4).readUInt32LE(0) || 1;
      const g = b.guest && typeof b.guest === 'object' ? b.guest : null;
      const s = g ? Core.importGuest(g, seed) : Core.fresh(seed);
      s.t = Date.now(); Core.checkAch(s);
      const nr = { s, h: 0, k: [] };
      const member = await memberFlag(user);
      const ok = await kv.redis(['SET', K(user.id), JSON.stringify(nr), 'NX']);
      if (!ok) return res.status(200).json(out((await readRec(user.id)) || nr, member, { gain: 0 }));
      await writeRec(user, nr, member, -1, true);
      return res.status(200).json(out(nr, member, { gain: 0 }));
    }

    if (!rec) return fail(res, 409, 'Start a run first.');
    const member = await memberFlag(user), prevAp = Core.points(rec.s), prevPres = rec.s.pres;
    const sent = b.s && typeof b.s === 'object' ? b.s : null;
    const flags = settle(rec, sent, member);
    let extra = { flags };

    if (action === 'save') { /* settled above */ }
    else if (action === 'open') {
      const n = Math.max(1, Math.min(10, Math.floor(Number(b.count)) || 1)), rewards = [];
      for (let i = 0; i < n; i++) { const rw = Core.openCrate(rec.s); if (!rw) break; rewards.push(rw); }
      Core.checkAch(rec.s); extra.rewards = rewards;
    } else if (action === 'xstart') {
      extra.ok = Core.expStart(rec.s, String(b.id || ''), Date.now());
    } else if (action === 'xclaim') {
      const r = Core.expClaim(rec.s, Date.now()); extra.raid = r; extra.ok = !!(r && !r.wait);
      Core.checkAch(rec.s);
    } else if (action === 'prestige') {
      const gain = Core.tokenGain(rec.s), ok = Core.prestige(rec.s);
      Core.checkAch(rec.s); extra.ok = ok; extra.gained = ok ? gain : 0;
    } else return fail(res, 400, 'Unknown action.');

    rec.s.t = Date.now();
    await writeRec(user, rec, member, prevAp, rec.s.pres !== prevPres);
    return res.status(200).json(out(rec, member, extra));
  } catch (e) {
    console.error('idle', e);
    return fail(res, 500, 'Could not reach the mine right now. Try again.');
  }
};
