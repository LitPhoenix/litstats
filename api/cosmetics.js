// /api/cosmetics: supporter looks for every page.
//   GET                    -> { players: { uuid: look }, defs: { badgeId: [name, art, kind] } }
//                             (5-minute CDN cache, ~1 Redis command per 5 minutes)
//   GET ?catalog=1         -> tiers, items, titles, accents + live counts (supporters, recently bought)
//   GET ?mine=1            -> (signed in) loadout options for each linked account
//   POST { uuid, loadout } -> (signed in, account linked) save a loadout; locked items are refused
//   POST { uuid, buy: id } -> (signed in, account linked) spend store credit on a shop item (or a set)
//   POST { uuid, gift: id } -> (signed in) spend store credit on a gift; returns a one-time code to pass on
//   POST { uuid, peek: code } / { uuid, redeem: code } -> (signed in) see what a gift code holds / use it
//   POST { uuid, free: id } -> (signed in, member) keep a shop item forever with one of this month's membership keeps
// look = { tier, np, fr, rx, font, ti, ac, b: [up to 3 badge ids], all?: [every badge, for profiles], name }
'use strict';
const { guard, fail } = require('./_lib/guard');
const C = require('./_lib/cosmetics');
const S = require('./_lib/session');
const kv = require('./_kv');
const body = (req) => { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } };

module.exports = async (req, res) => {
  const personal = req.method === 'POST' || req.method === 'OPTIONS' || req.query.mine;   // OPTIONS: the browser's question before a signed-in POST
  const cache = personal ? 'no-store' : req.query.catalog ? 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600' : 'public, max-age=120, s-maxage=300, stale-while-revalidate=900';
  if (!guard(req, res, { methods: ['GET', 'POST'], credentials: !!personal, cache, rate: { perMinute: 90, burst: 30 } })) return;
  if (!kv.isConfigured()) return res.status(200).json({ players: {}, note: 'storage off' });
  try {
    if (req.method === 'GET' && req.query.catalog) return res.status(200).json({ ...C.catalog(), stats: await C.stats() });
    if (req.method === 'GET' && !req.query.mine) { const players = await C.publicMap(); return res.status(200).json({ players, defs: C.badgeDefs(players) }); }

    const user = await S.currentUser(req);
    if (!user) return fail(res, 401, 'Sign in with Discord first.');
    if (req.method === 'GET') {
      const accounts = await Promise.all(user.uuids.map(async (uuid) => ({ uuid, name: user['n:' + uuid] || null, ...(await C.options(uuid)) })));
      return res.status(200).json({ accounts });
    }
    const b = body(req), uuid = C.cleanUuid(b.uuid);
    if (!user.uuids.includes(uuid)) return fail(res, 403, 'That Minecraft account is not linked to you.');
    if (b.buy) { const r = await C.buy(uuid, String(b.buy), user['n:' + uuid]); return res.status(r.ok ? 200 : 402).json(r); }
    if (b.gift) { const r = await C.buyGift(uuid, String(b.gift), user['n:' + uuid]); return res.status(r.ok ? 200 : 402).json(r); }
    if (b.peek) { const r = await C.peekGift(uuid, String(b.peek)); return res.status(r.ok ? 200 : 404).json(r); }
    if (b.redeem) { const r = await C.redeemGift(uuid, String(b.redeem), user['n:' + uuid]); return res.status(r.ok ? 200 : 409).json(r); }
    if (b.free) { const r = await C.claimFree(uuid, String(b.free), user['n:' + uuid]); return res.status(r.ok ? 200 : 409).json(r); }
    return res.status(200).json(await C.equip(uuid, b.loadout || {}));
  } catch (e) {
    console.error('cosmetics', e);
    res.setHeader('Cache-Control', 'no-store');
    return req.method === 'GET' && !req.query.mine ? res.status(200).json({ players: {} }) : fail(res, 500, 'Could not save. Please try again.');
  }
};
