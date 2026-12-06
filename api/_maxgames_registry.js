/**
 * Shared max-games list for players found by live lookups (the part a GitHub Action can't see).
 * Stored in a Redis hash on Upstash (Vercel Marketplace). Dependency free: talks to the REST API with fetch.
 *
 * Env: found by suffix, so any prefix Vercel/Upstash gave you works, e.g.
 *   UPSTASH_KV_REST_API_URL + UPSTASH_KV_REST_API_TOKEN      (what a Vercel-created "upstash-kv-..." database sets)
 *   UPSTASH_REDIS_REST_URL  + UPSTASH_REDIS_REST_TOKEN       KV_REST_API_URL + KV_REST_API_TOKEN
 * The READ_ONLY token is never used (it can't write).
 *
 * The leading underscore stops Vercel exposing this file as an endpoint.
 */
const KEY = 'litstats:maxgames:players';

// Housing is intentionally absent (too easy). Max Seasonal is derived from the four parts.
const TRACKED = new Set([
  'Max UHC', 'Max Pit', 'Max Mega Walls', 'Max SkyWars', 'Max Blitz',
  'Max Smash Heroes', 'Max Bed Wars', 'Max Cops and Crims', 'Max Quake', 'Max Paintball', 'Max Arena Brawl',
  'Max SkyBlock', 'Max Speed UHC', 'Max Warlords', 'Max Walls', 'Max TNT Games', 'Max Arcade',
  'Max Murder Mystery', 'Max VampireZ', 'Max TKR', 'Max Wool Games', 'Max Duels', 'Max Build Battle',
  'Max General', 'Max Summer', 'Max Christmas', 'Max Easter', 'Max Halloween', 'Max Crazy Walls', 'Max SkyClash',
]);

// One Upstash client for the whole API (api/_kv.js).
const kv = require('./_kv');
const isConfigured = () => kv.isConfigured();

/** Public status: whether storage is on. Never exposes variable names or values. */
function status() { return { configured: isConfigured() }; }

const redis = (command) => kv.redis(command);

/** Pure: build the stored record. Badges the player still has keep their original firstSeen. */
function buildRecord(prev, player, badges, now) {
  const games = {};
  for (const b of badges) games[b] = prev?.games?.[b] || now;
  return {
    username: player.username,
    rank: player.rank,
    rankPlusColor: player.rankPlusColor,
    monthlyRankColor: player.monthlyRankColor,
    ap: player.achievementPoints || 0,
    games,
    updated: now,
  };
}

const sameGames = (a, b) => { const x = Object.keys(a || {}).sort().join('|'), y = Object.keys(b || {}).sort().join('|'); return x === y; };

async function registerPlayer(player) {
  if (!isConfigured() || !player?.uuid) return { skipped: true };
  const field = String(player.uuid).replace(/-/g, '');
  const badges = (player.maxGames || []).filter(b => TRACKED.has(b));

  const prevRaw = await redis(['HGET', KEY, field]);
  const prev = prevRaw ? JSON.parse(prevRaw) : null;

  if (!badges.length) {
    if (prev) { await redis(['HDEL', KEY, field]); if (listMemo) delete listMemo.players[field]; }
    return { removed: !!prev };
  }
  const record = buildRecord(prev, player, badges, new Date().toISOString());
  if (prev && sameGames(prev.games, record.games) && prev.rank === record.rank && prev.username === record.username) {
    return { unchanged: true };
  }
  await redis(['HSET', KEY, field, JSON.stringify(record)]);
  if (listMemo) listMemo.players[field] = record;
  return { saved: true };
}

// The whole hash is ~400 KB, so it is read from Redis at most once per LIST_TTL_MS per server instance
// (plus the CDN cache in api/maxgames.js). Lookups on this instance patch the copy in place, so it stays current.
const LIST_TTL_MS = 15 * 60000;
let listMemo = null;                                       // { t, players }
async function listPlayers() {
  if (!isConfigured()) return { ...status(), players: {} };
  if (!listMemo || Date.now() - listMemo.t > LIST_TTL_MS) {
    const flat = (await redis(['HGETALL', KEY])) || [];
    const players = {};
    for (let i = 0; i < flat.length; i += 2) {
      try { players[flat[i]] = JSON.parse(flat[i + 1]); } catch (e) { /* skip bad record */ }
    }
    listMemo = { t: Date.now(), players };
  }
  return { ...status(), count: Object.keys(listMemo.players).length, players: listMemo.players };
}

module.exports = { registerPlayer, listPlayers, buildRecord, status, TRACKED };