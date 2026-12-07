// /api/admin: supporter management. Every call needs the header  X-Admin-Token: <ADMIN_TOKEN>.
//   GET  ?action=unclaimed            Ko-fi payments nobody could be matched to
//   GET  ?action=payments             recent matched payments
//   GET  ?action=player&uuid=|name=   raw supporter record + resolved look
//   POST { action:'grant', player, tier, months, items, patron, credit }   give support time / items / store credit (cents)
//   POST { action:'assign', index, player }                        apply an unclaimed payment to a player
//   POST { action:'revoke', player, items }                        refund / chargeback
//   POST { action:'equip', player, loadout:{np,fr,rx,font,ti,ac,b} } set what they wear (only items they own / their tier allows)
//   POST { action:'rebuild', player }                              recompute one entry of the public map
//   GET  ?action=all                  every player with cosmetics (one Redis read): the god-view dashboard (/admin)
//   GET  ?action=keys                 Hypixel key rotation status;  POST { action:'keys', rotate:true|false } switches it
//   GET  ?action=catalog              every item and badge with names and art
//   POST { action:'take', player, items:[ids] }                    remove owned items (bundles remove their pieces)
//   POST { action:'credit', player, cents }                        set store credit to exactly this many cents
//   POST { action:'time', player, days }                           add (or with a negative number remove) membership days
//   POST { action:'award', player, badge, on }                    give / take a free award badge (Founder, Contributor, Axolotl…)
//   POST { action:'patron', player, on }                           give or remove the permanent Patron badge
'use strict';
const { guard, isAdmin, fail } = require('./_lib/guard');
const C = require('./_lib/cosmetics');
const { resolve } = require('./_lib/players');
const kv = require('./_kv');
const body = (req) => { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } };

module.exports = async (req, res) => {
  if (!guard(req, res, { methods: ['GET', 'POST'], rate: { perMinute: 120, burst: 40 } })) return;
  if (!process.env.ADMIN_TOKEN || !isAdmin(req)) return fail(res, 401, 'admin token required');
  if (!kv.isConfigured()) return fail(res, 503, 'storage off');
  const b = req.method === 'POST' ? body(req) : req.query;
  const action = String(b.action || '');
  try {
    const who = async () => { const r = await resolve(b.player || b.uuid || b.name); return r; };
    if (action === 'unclaimed' || action === 'payments') {
      const rows = await kv.redis(['LRANGE', 'ls:' + action, '0', '99']);
      return res.status(200).json({ [action]: (rows || []).map((r, i) => ({ index: i, ...JSON.parse(r) })) });
    }
    if (action === 'all') {
      // Everyone with ANY cosmetic: the public map, award holders, plus every raw record in Redis (gifts, manual
      // grants, items added by hand) even if it never made it into the map. Each is read fresh from its own keys.
      const AW = require('./_lib/awards'), now = Date.now(), ids = new Set();
      await AW.sync(true);
      let map = {}; try { map = JSON.parse((await kv.redis(['GET', 'ls:cosmap'])) || '{}'); } catch (e) {}
      Object.keys(map).forEach((u) => ids.add(u)); AW.holders().forEach((u) => ids.add(u));
      ((await kv.redis(['SMEMBERS', 'ls:supporters'])) || []).forEach((u) => ids.add(u));
      for (const pre of ['ls:own:', 'ls:sup:', 'ls:eq:']) {
        let cur = '0';
        do { const [n, keys] = await kv.redis(['SCAN', cur, 'MATCH', pre + '*', 'COUNT', '500']); cur = n; (keys || []).forEach((k) => ids.add(k.slice(pre.length))); } while (cur !== '0');
      }
      const players = [];
      for (const uuid of [...ids].map(C.cleanUuid).filter(Boolean)) {
        const rec = await C.getRecord(uuid);
        if (!Object.keys(rec.sup).length && !rec.own.size && !rec.aw.length && !Object.keys(rec.eq).length) continue;
        players.push({ uuid: rec.uuid || uuid, name: rec.sup.name || AW.nameOf(uuid) || (map[uuid] && map[uuid].s && map[uuid].s.name) || null, aw: rec.aw,
          tier: rec.sup.tier || null, until: Number(rec.sup.until || 0) || null, active: Number(rec.sup.until || 0) > now,
          credit: Number(rec.sup.credit || 0), lifetime: Number(rec.sup.lifetime || 0), patron: rec.sup.patron === '1', since: Number(rec.sup.since || 0) || null,
          own: [...rec.own], eq: rec.eq, look: C.resolveLook(rec, now) });
      }
      return res.status(200).json({ players });
    }
    if (action === 'keys' && req.method === 'GET') return res.status(200).json(await require('./_lib/hypixelkey').status());
    if (action === 'keys') return res.status(200).json(await require('./_lib/hypixelkey').setRotate(!!b.rotate));
    if (action === 'catalog') return res.status(200).json({ ...C.catalog(), badges: C.badgeDefs() });
    if (action === 'player') { const r = await who(); const rec = await C.getRecord(r.uuid); return res.status(200).json({ uuid: r.uuid, sup: rec.sup, own: [...rec.own], aw: rec.aw, eq: rec.eq, look: C.resolveLook(rec) }); }
    if (req.method !== 'POST') return fail(res, 405, 'Use POST');
    if (action === 'grant') { const r = await who(); return res.status(200).json({ uuid: r.uuid, look: await C.grant(r.uuid, { tier: b.tier, months: b.months, items: b.items, patron: !!b.patron, credit: Number(b.credit) || 0, name: r.name, bought: !!b.bought }) }); }
    if (action === 'equip') { const r = await who(); const out = await C.equip(r.uuid, b.loadout || {}); return res.status(200).json({ uuid: r.uuid, ...out }); }
    if (action === 'revoke') { const r = await who(); return res.status(200).json({ uuid: r.uuid, look: await C.revoke(r.uuid, { items: !!b.items }) }); }
    if (action === 'rebuild') { const r = await who(); return res.status(200).json({ uuid: r.uuid, look: await C.rebuild(r.uuid) }); }
    if (action === 'award') {   // POST { action:'award', player, badge:'aw-founder', on:true|false }
      const r = await who(), AW = require('./_lib/awards'), id = String(b.badge || '');
      if (!AW.BADGES[id]) return fail(res, 400, 'unknown award badge');
      const aw = await AW.set(r.uuid, id, !!b.on, r.name);
      return res.status(200).json({ uuid: C.cleanUuid(r.uuid), aw, look: await C.rebuild(r.uuid) });
    }
    if (action === 'take') {
      const r = await who(), uuid = C.cleanUuid(r.uuid);
      const ids = [...new Set((b.items || []).flatMap((i) => (C.itemOf(i)?.bundle || [i])).map((i) => C.itemOf(i)?.id || String(i)))];
      if (ids.length) await kv.redis(['SREM', 'ls:own:' + uuid, ...ids]);
      return res.status(200).json({ uuid, look: await C.rebuild(uuid) });
    }
    if (action === 'credit') {
      const r = await who(), uuid = C.cleanUuid(r.uuid), cents = Math.max(0, Math.round(Number(b.cents) || 0));
      await kv.pipeline([['HSET', 'ls:sup:' + uuid, 'credit', String(cents)], ['SADD', 'ls:supporters', uuid]]);
      return res.status(200).json({ uuid, look: await C.rebuild(uuid) });
    }
    if (action === 'time') {
      const r = await who(), uuid = C.cleanUuid(r.uuid), days = Number(b.days) || 0, now = Date.now();
      if (!days) return fail(res, 400, 'days required');
      const rec = await C.getRecord(uuid), until = Number(rec.sup.until || 0);
      const next = days > 0 ? Math.max(now, until) + days * 86400000 : Math.max(0, until + days * 86400000);
      const f = ['until', String(next)];
      if (!rec.sup.tier) f.push('tier', 'supporter');
      if (days > 0 && (!rec.sup.since || until < now - 45 * 86400000)) f.push('since', String(now));
      await kv.pipeline([['HSET', 'ls:sup:' + uuid, ...f], ['SADD', 'ls:supporters', uuid]]);
      return res.status(200).json({ uuid, until: next, look: await C.rebuild(uuid) });
    }
    if (action === 'patron') {
      const r = await who(), uuid = C.cleanUuid(r.uuid);
      await kv.redis(b.on ? ['HSET', 'ls:sup:' + uuid, 'patron', '1'] : ['HDEL', 'ls:sup:' + uuid, 'patron']);
      return res.status(200).json({ uuid, look: await C.rebuild(uuid) });
    }
    if (action === 'assign') {
      const rows = await kv.redis(['LRANGE', 'ls:unclaimed', '0', '499']) || [];
      const raw = rows[Number(b.index)]; if (!raw) return fail(res, 404, 'no such payment');
      const p = JSON.parse(raw), r = await who();
      const look = await C.grant(r.uuid, { ...p.grant, name: r.name });
      await kv.pipeline([['LREM', 'ls:unclaimed', '1', raw], ['LPUSH', 'ls:payments', JSON.stringify({ ...p, uuid: r.uuid, via: 'admin' })]]);
      return res.status(200).json({ uuid: r.uuid, look });
    }
    return fail(res, 400, 'unknown action');
  } catch (e) { return fail(res, e.status || 500, e.message); }
};
