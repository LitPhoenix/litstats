// api/_lib/players.js: who a player is, shared by every route.
//   resolveUuid('litphoenix')  -> '8f...'  (memory -> Redis 7 days -> Mojang -> playerdb)
//   rememberPlayer(summary)    -> keeps a small permanent summary + the name-search index in Redis
//   searchNames('lit', 8)      -> [{ name, uuid, rank, rankPlusColor, monthlyRankColor }]
// Redis budget (Upstash free tier): rememberPlayer costs 1 command if the player was seen in the last 6 hours,
// otherwise 1 pipeline of 4. Names resolved from Redis cost 1 GET; repeat lookups in a warm instance cost nothing.
'use strict';
const kv = require('../_kv');

const P = 'ls:';
const UUID_RE = /^[0-9a-f]{32}$/i;
const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;
const cleanUuid = (u) => String(u || '').replace(/-/g, '').toLowerCase();
const isUuid = (v) => UUID_RE.test(cleanUuid(v));

const MEM = new Map();              // lname -> { uuid, name, t }
const MEM_TTL = 30 * 60 * 1000;
const memGet = (k) => { const e = MEM.get(k); return e && Date.now() - e.t < MEM_TTL ? e : null; };
const memSet = (k, v) => { MEM.set(k, { ...v, t: Date.now() }); if (MEM.size > 3000) MEM.delete(MEM.keys().next().value); };

// null = "no such player" (204/404, and 400: playerdb answers 400 for unknown names); throws only on real failures.
async function getJSON(url, ms = 5000) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); if (r.status === 204 || r.status === 404 || r.status === 400) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(timer); }
}

/** Name or UUID -> { uuid, name }. Throws { status: 404 } when the account doesn't exist. */
async function resolve(input) {
  const raw = String(input || '').trim();
  if (isUuid(raw)) return { uuid: cleanUuid(raw), name: null };
  if (!NAME_RE.test(raw)) { const e = new Error('Invalid username'); e.status = 400; throw e; }
  const lname = raw.toLowerCase();
  const hit = memGet(lname); if (hit) return { uuid: hit.uuid, name: hit.name };
  if (kv.isConfigured()) {
    try { const v = await kv.redis(['GET', P + 'uuid:' + lname]); if (v) { const [uuid, name] = String(v).split('|'); memSet(lname, { uuid, name }); return { uuid, name }; } } catch (e) {}
  }
  let found = null, failed = 0;
  try { const m = await getJSON(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(raw)}`); if (m && m.id) found = { uuid: m.id, name: m.name }; } catch (e) { failed++; }
  if (!found) {
    try { const d = await getJSON(`https://playerdb.co/api/player/minecraft/${encodeURIComponent(raw)}`); const p = d && d.code === 'player.found' && d.data.player; if (p) found = { uuid: p.raw_id, name: p.username }; } catch (e) { failed++; }
  }
  // Both services down is an outage (503, never cached), not "this player doesn't exist" (404, cached briefly).
  if (!found) { const e = new Error(failed === 2 ? 'Name lookup unavailable' : 'Player not found'); e.status = failed === 2 ? 503 : 404; throw e; }
  found.uuid = cleanUuid(found.uuid);
  memSet(lname, found);
  if (kv.isConfigured()) kv.redis(['SET', P + 'uuid:' + lname, found.uuid + '|' + found.name, 'EX', String(7 * 86400)]).catch(() => {});
  return found;
}
async function resolveUuid(input) { return (await resolve(input)).uuid; }

/** Store a compact player summary + add the name to the search index. Safe to call on every lookup. */
async function rememberPlayer(p) {
  if (!kv.isConfigured() || !p || !isUuid(p.uuid) || !p.username) return false;
  const uuid = cleanUuid(p.uuid);
  const gate = await kv.redis(['SET', P + 'seen:' + uuid, '1', 'NX', 'EX', String(6 * 3600)]);
  if (gate !== 'OK') return false;
  const summary = {
    name: p.username, rank: p.rank || 'NON', plus: p.rankPlusColor || '', monthly: p.monthlyRankColor || '',
    ap: p.achievementPoints ?? '', maxed: Array.isArray(p.maxGames) ? p.maxGames.length : (p.maxGames ?? ''),
    quests: p.questsCompleted ?? '', guild: p.guildTag || '', guildColor: p.guildColor || '', seen: Date.now(),
  };
  const fields = Object.entries(summary).flatMap(([k, v]) => [k, String(v)]);
  // name index: sorted set of "lowercase|Display|uuid|rank|plus|monthly", searched by prefix with ZRANGEBYLEX
  const member = [p.username.toLowerCase(), p.username, uuid, summary.rank, summary.plus, summary.monthly].join('|');
  const cmds = [['HSET', P + 'p:' + uuid, ...fields], ['ZADD', P + 'names', '0', member], ['SET', P + 'uuid:' + p.username.toLowerCase(), uuid + '|' + p.username, 'EX', String(7 * 86400)]];
  // drop an older index entry if the player changed name or rank
  const prev = await kv.redis(['HGET', P + 'nameidx', uuid]).catch(() => null);
  if (prev && prev !== member) cmds.push(['ZREM', P + 'names', prev]);
  cmds.push(['HSET', P + 'nameidx', uuid, member]);
  await kv.pipeline(cmds);
  return true;
}

/** Prefix search over the name index. */
async function searchNames(prefix, limit = 8) {
  const q = String(prefix || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16);
  if (q.length < 2 || !kv.isConfigured()) return [];
  const rows = await kv.redis(['ZRANGEBYLEX', P + 'names', '[' + q, '[' + q + '\xff', 'LIMIT', '0', String(limit)]);
  return (rows || []).map((m) => { const [, name, uuid, rank, plus, monthly] = String(m).split('|'); return { name, uuid, rank, rankPlusColor: plus, monthlyRankColor: monthly }; });
}

module.exports = { resolve, resolveUuid, rememberPlayer, searchNames, isUuid, cleanUuid, NAME_RE };
