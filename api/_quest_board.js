// api/_quest_board.js
// Per-game "most quests" leaderboard stored in Upstash Redis.
// Every live lookup in api/quest.js records that player's per-game totals; /api/quest_top reads the board back.
// Uses the shared Upstash client (_kv.js), which finds the env vars by suffix (UPSTASH_KV_REST_API_*, KV_REST_API_*, ...).
'use strict';
const { gameName } = require('./_quest_lib');
const kv = require('./_kv');

const enabled = () => kv.isConfigured();

function writes(uuid, name, byGame) {
  const entries = Object.entries(byGame || {}).filter(([g, n]) => g !== 'other' && n > 0);
  if (!entries.length) return null;
  const cmds = [['HSET', 'qb:names', uuid, name || uuid], ['SET', 'qb:updated', String(Date.now())], ['SADD', 'qb:games', ...entries.map(e => e[0])]];
  for (const [g, n] of entries) cmds.push(['ZADD', `qb:g:${g}`, String(n), uuid]);
  return cmds;
}

// Called on live lookups. A player is only re-written once an hour, so repeat searches cost 1 Redis command.
async function record(uuid, name, byGame) {
  if (!enabled() || !uuid) return false;
  const cmds = writes(uuid, name, byGame);
  if (!cmds) return false;
  const gate = await kv.redis(['SET', `qb:seen:${uuid}`, '1', 'NX', 'EX', '3600']);
  if (gate !== 'OK') return false;
  await kv.pipeline(cmds);
  return true;
}

// Seeds the board without the hourly gate (for one-off scripts).
async function seed(uuid, name, byGame) {
  if (!enabled()) return false;
  const cmds = writes(uuid, name, byGame);
  if (cmds) await kv.pipeline(cmds);
  return !!cmds;
}

async function getBoard(limit = 100) {
  if (!enabled()) return { last_update: null, games: [], note: 'KV not configured' };
  const [keys, upd] = await kv.pipeline([['SMEMBERS', 'qb:games'], ['GET', 'qb:updated']]);
  if (!keys || !keys.length) return { last_update: null, games: [] };
  const z = await kv.pipeline(keys.map(g => ['ZREVRANGE', `qb:g:${g}`, 0, limit - 1, 'WITHSCORES']));
  const ids = new Set();
  const lists = z.map(a => { a = a || []; const out = []; for (let i = 0; i < a.length; i += 2) { out.push([a[i], +a[i + 1]]); ids.add(a[i]); } return out; });
  const idArr = [...ids], nm = {};
  if (idArr.length) {
    const names = await kv.redis(['HMGET', 'qb:names', ...idArr]);
    idArr.forEach((u, i) => { nm[u] = (names || [])[i] || u; });
  }
  const games = keys.map((g, i) => ({
    key: g, name: gameName(g), total: lists[i][0] ? lists[i][0][1] : 0,
    players: lists[i].map(([u, c]) => ({ uuid: u, username: nm[u], count: c }))
  })).filter(g => g.players.length).sort((a, b) => b.total - a.total);
  return { last_update: upd ? new Date(+upd).toISOString() : null, games };
}

module.exports = { record, seed, getBoard, enabled };
