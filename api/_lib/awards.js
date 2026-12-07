// api/_lib/awards.js: free award badges (contributors, translators, events), kept in git at img/badges/badges.json
// next to their art. No Redis: they ship with the deploy and are merged into the public cosmetics map.
'use strict';
let data;
try { data = require('../../img/badges/badges.json'); } catch (e) { data = {}; }

const clean = (u) => String(u || '').replace(/-/g, '').toLowerCase();
/** 'aw-<id>' -> { id, slot: 'b', name, kind, desc, art, need: 'award' } */
const BADGES = Object.fromEntries(Object.entries(data.badges || {}).map(([id, b]) => ['aw-' + id, {
  id: 'aw-' + id, slot: 'b', name: b.name || id, kind: b.kind || 'Award', desc: b.desc || '', art: b.art || `img/badges/${id}.png`, need: 'award',
}]));
// A player's awards are listed in the order the badges are defined in badges.json (Founder before Contributor...),
// whatever order they were given in: that order decides which show first next to their name.
const ORDER = Object.keys(BADGES);
const PLAYERS = Object.fromEntries(Object.entries(data.players || {}).map(([uuid, p]) => [clean(uuid),
  (p.badges || []).map((b) => 'aw-' + b).filter((b) => BADGES[b]).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))]));

// Changes made from /admin live in Redis (ls:awards = { uuid: { name, add: {id: iso}, rm: [ids] } }) on top of the
// file, so badges can be given or taken without a deploy. sync() refreshes it at most every 30s per instance.
const KEY = 'ls:awards';
let over = {}, checked = 0;
async function sync(force) {
  if (!force && Date.now() - checked < 30000) return;
  try { const kv = require('../_kv'); if (kv.isConfigured()) over = JSON.parse((await kv.redis(['GET', KEY])) || '{}') || {}; } catch (e) {}
  checked = Date.now();
}
const sorted = (ids) => [...new Set(ids)].filter((b) => BADGES[b]).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
/** Award badge ids a player holds, best first, e.g. ['aw-founder', 'aw-contributor']. */
function ofPlayer(uuid) {
  const u = clean(uuid), o = over[u];
  if (!o) return PLAYERS[u] || [];
  return sorted([...(PLAYERS[u] || []), ...Object.keys(o.add || {})].filter((b) => !(o.rm || []).includes(b)));
}
const holders = () => [...new Set([...Object.keys(PLAYERS), ...Object.keys(over)])].filter((u) => ofPlayer(u).length);
const nameOf = (uuid) => (over[clean(uuid)] || {}).name || ((data.players || {})[clean(uuid)] || {}).name || null;
/** Give (on) or take (off) one award badge, stored in Redis. */
async function set(uuid, id, on, name) {
  const kv = require('../_kv'); await sync(true);
  const u = clean(uuid), o = over[u] || { add: {}, rm: [] };
  o.add = o.add || {}; o.rm = (o.rm || []).filter((b) => b !== id);
  if (on) { if (!(PLAYERS[u] || []).includes(id)) o.add[id] = new Date().toISOString(); }
  else { delete o.add[id]; if ((PLAYERS[u] || []).includes(id)) o.rm.push(id); }
  if (name) o.name = name;
  over[u] = o; await kv.redis(['SET', KEY, JSON.stringify(over)]);
  return ofPlayer(u);
}

/** Awards with a date in "given", for the shop's "Recently" strip: [{ t, uuid, id, name }], newest first. */
function recent() {
  const out = [];
  for (const [uuid, p] of Object.entries(data.players || {})) {
    for (const [b, when] of Object.entries(p.given || {})) {
      const t = Date.parse(when);
      if (t && BADGES['aw-' + b] && ofPlayer(uuid).includes('aw-' + b)) out.push({ t, uuid: clean(uuid), id: 'aw-' + b, name: p.name || null });
    }
  }
  for (const [uuid, o] of Object.entries(over)) for (const [b, when] of Object.entries(o.add || {})) {
    const t = Date.parse(when); if (t && ofPlayer(uuid).includes(b)) out.push({ t, uuid, id: b, name: o.name || null });
  }
  return out.sort((a, b) => b.t - a.t);
}

module.exports = { BADGES, ofPlayer, holders, recent, sync, set, nameOf };
