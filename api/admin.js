// /api/admin: admin dashboard actions (admin token required).
'use strict';
const { guard, isAdmin, fail } = require('./_lib/guard');
const C = require('./_lib/cosmetics');
const { resolve } = require('./_lib/players');
const kv = require('./_kv');
const body = (req) => { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } };

/** Players with no name on record get one: from the name index the site already keeps (free), then from Mojang for a few
 *  at a time, and the answer is remembered so each player is only ever looked up once. */
const NAMEBOOK = 'ls:adminnames';
async function fillNames(players) {
  const miss = players.filter((p) => !p.name);
  if (!miss.length) return;
  const ids = miss.map((p) => p.uuid);
  try {
    const [idx, book] = await Promise.all([kv.redis(['HMGET', 'ls:nameidx', ...ids]), kv.redis(['HMGET', NAMEBOOK, ...ids])]);
    miss.forEach((p, i) => { const m = idx && idx[i] ? String(idx[i]).split('|')[1] : ''; p.name = m || (book && book[i]) || null; });
  } catch (e) { /* the page falls back to the start of the id */ }
  const still = players.filter((p) => !p.name).slice(0, 20), saved = [];
  await Promise.all(still.map(async (p) => {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 3000);
    try {
      const r = await fetch('https://sessionserver.mojang.com/session/minecraft/profile/' + p.uuid, { signal: ctl.signal });
      if (r.ok) { const j = await r.json(); if (j && j.name) { p.name = j.name; saved.push(p.uuid, j.name); } }
    } catch (e) { /* tried again on the next load */ } finally { clearTimeout(timer); }
  }));
  if (saved.length) { try { await kv.redis(['HSET', NAMEBOOK, ...saved]); } catch (e) { /* not kept */ } }
}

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
        const tierNow = C.tierOf(rec.sup, now);
        players.push({ uuid: rec.uuid || uuid, name: rec.sup.name || AW.nameOf(uuid) || (map[uuid] && map[uuid].s && map[uuid].s.name) || null, aw: rec.aw,
          tier: tierNow || rec.sup.tier || null, until: (tierNow ? C.untils(rec.sup)[tierNow] : Number(rec.sup.until || 0)) || null, active: !!tierNow,
          credit: Number(rec.sup.credit || 0), lifetime: Number(rec.sup.lifetime || 0), patron: rec.sup.patron === '1', since: Number(rec.sup.since || 0) || null,
          own: [...rec.own], eq: rec.eq, look: C.resolveLook(rec, now) });
      }
      await fillNames(players);
      return res.status(200).json({ players });
    }
    if (action === 'shop' || action === 'shopsave') {
      // The Shop tab: the shop file as it is now (on GitHub, so edits not yet live still show) and how many own each item.
      const G = require('./_lib/github'), SE = require('./_lib/shopedit'), SHOP = require('./_lib/shop');
      let map = {}; try { map = JSON.parse((await kv.redis(['GET', 'ls:cosmap'])) || '{}'); } catch (e) {}
      const owners = {};
      Object.values(map).forEach((raw) => (raw.o || []).forEach((id) => { owners[id] = (owners[id] || 0) + 1; }));
      const info = { mode: G.mode(), repo: G.repo(), owners, keepCap: C.catalog().keepCap, keep: C.KEEP, tiers: C.TIERS };
      if (action === 'shop') {
        const raw = await G.read(SHOP.PATH);
        return res.status(200).json({ ...info, shop: raw ? JSON.parse(raw) : SHOP.load() });
      }
      if (req.method !== 'POST') return fail(res, 405, 'Use POST');
      const out = await G.save(async (read) => {
        const raw = await read(SHOP.PATH);
        if (!raw) throw Object.assign(new Error('The shop file is missing.'), { status: 500 });
        return SE.apply(JSON.parse(raw), b.change || {}, { taken: C.reservedIds(), owners, now: Date.now() });
      });
      return res.status(200).json({ ...info, ok: true, shop: out.data, id: out.id, message: out.message, where: out.where });
    }
    if (action === 'ach' || action === 'achsave') {
      // The Achievements tab: progress bars and text kept in assets/js/achievement-data.js (see _lib/achedit.js).
      const G = require('./_lib/github'), AE = require('./_lib/achedit');
      const info = { mode: G.mode(), repo: G.repo() };
      if (action === 'ach') {
        const raw = await G.read(AE.PATH);   // null when saving is off on Vercel: the page then uses the copy it loaded
        return res.status(200).json({ ...info, data: raw ? AE.parse(raw) : null });
      }
      if (req.method !== 'POST') return fail(res, 405, 'Use POST');
      const out = await G.save(async (read) => {
        const raw = await read(AE.PATH);
        return AE.apply(raw ? AE.parse(raw) : { entries: [] }, b.change || {}, await read(AE.PAGE));
      });
      return res.status(200).json({ ...info, ok: true, data: out.data, message: out.message, where: out.where });
    }
    if (action === 'keys' && req.method === 'GET') return res.status(200).json(await require('./_lib/hypixelkey').status());
    if (action === 'keys') return res.status(200).json(await require('./_lib/hypixelkey').setRotate(!!b.rotate));
    if (action === 'catalog') return res.status(200).json({ ...C.catalog(), badges: C.badgeDefs() });
    if (action === 'player') { const r = await who(); const rec = await C.getRecord(r.uuid); return res.status(200).json({ uuid: r.uuid, name: r.name || rec.sup.name || null, sup: rec.sup, tier: C.tierOf(rec.sup), untils: C.untils(rec.sup), own: [...rec.own], aw: rec.aw, eq: rec.eq, look: C.resolveLook(rec) }); }
    if (req.method !== 'POST') return fail(res, 405, 'Use POST');
    if (action === 'grant') { const r = await who(); return res.status(200).json({ uuid: r.uuid, look: await C.grant(r.uuid, { tier: b.tier, months: b.months, items: b.items, patron: !!b.patron, credit: Number(b.credit) || 0, name: r.name, bought: b.bought !== false }) }); }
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
    if (action === 'time') {   // POST { action:'time', player, days: 31 | -31, tier?: 'supporter' | 'legend' }
      const r = await who(), days = Number(b.days) || 0;
      if (!days) return fail(res, 400, 'days required');
      return res.status(200).json({ uuid: C.cleanUuid(r.uuid), ...(await C.addTime(r.uuid, days, b.tier)) });
    }
    if (action === 'tier') {   // POST { action:'tier', player, tier }: move their membership time to this tier, same end date
      const r = await who();
      return res.status(200).json({ uuid: C.cleanUuid(r.uuid), ...(await C.setTier(r.uuid, String(b.tier || ''))) });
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

module.exports._fillNames = fillNames; // for the tests
