// api/_lib/prefs.js: a signed-in person's site settings (theme, pinned player, goals, sorting...), so they follow the
// Discord sign-in to every device. One small JSON string per person; every setting carries the time it was changed and
// the newest one wins, so two devices never wipe each other's changes.
'use strict';
const kv = require('../_kv');
const KEY = (id) => 'ls:prefs:' + id;
const NAME = /^(litstats_[A-Za-z0-9_]{1,40}|site-a11y(-contrast)?)$/;
// never stored, whatever a browser sends: sign-in state, membership, caches
const NEVER = /^litstats_(authed|member_until|recent|cosmap\w*|sync\w*|season_hi|site_review|tour\w*)$/;
const MAX_ONE = 8000, MAX_ALL = 24000, MAX_KEYS = 80;

const parse = (raw) => { try { const v = JSON.parse(raw || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
/** { name: [value or null (= removed), time] } with anything odd left out. */
function clean(input, now = Date.now()) {
  const out = {};
  for (const [k, e] of Object.entries(input && typeof input === 'object' ? input : {}).slice(0, MAX_KEYS * 2)) {
    if (!NAME.test(k) || NEVER.test(k) || !Array.isArray(e)) continue;
    const [v, t] = e;
    if (!(v === null || (typeof v === 'string' && v.length <= MAX_ONE)) || !Number.isFinite(t) || t < 0) continue;
    out[k] = [v, Math.min(Math.round(t), now)];                 // a device with a fast clock can't win forever
  }
  return out;
}
/** Newest change of every setting. */
function merge(a, b) {
  const out = { ...a };
  for (const [k, e] of Object.entries(b)) if (!out[k] || e[1] > out[k][1]) out[k] = e;
  return out;
}
const get = async (id) => clean(parse(await kv.redis(['GET', KEY(id)])));
async function save(id, changes) {
  const had = await get(id), next = merge(had, clean(changes));
  const text = JSON.stringify(next);
  if (Object.keys(next).length > MAX_KEYS || text.length > MAX_ALL) return { ok: false, prefs: had };
  if (text !== JSON.stringify(had)) await kv.redis(['SET', KEY(id), text]);
  return { ok: true, prefs: next };
}
module.exports = { get, save, clean, merge, MAX_ALL };
