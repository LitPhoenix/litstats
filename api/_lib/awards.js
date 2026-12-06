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

/** Award badge ids a player holds, best first, e.g. ['aw-founder', 'aw-contributor']. */
const ofPlayer = (uuid) => PLAYERS[clean(uuid)] || [];
const holders = () => Object.keys(PLAYERS).filter((u) => PLAYERS[u].length);

/** Awards with a date in "given", for the shop's "Recently" strip: [{ t, uuid, id, name }], newest first. */
function recent() {
  const out = [];
  for (const [uuid, p] of Object.entries(data.players || {})) {
    for (const [b, when] of Object.entries(p.given || {})) {
      const t = Date.parse(when);
      if (t && BADGES['aw-' + b] && (p.badges || []).includes(b)) out.push({ t, uuid: clean(uuid), id: 'aw-' + b, name: p.name || null });
    }
  }
  return out.sort((a, b) => b.t - a.t);
}

module.exports = { BADGES, ofPlayer, holders, recent };
