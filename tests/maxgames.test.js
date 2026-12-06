// Max-games registry (api/_maxgames_registry.js): who has maxed which games, fed by live lookups.
'use strict';
const { uuid } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../api/_maxgames_registry');
const kv = require('../api/_kv');

const player = (id, games, extra = {}) => ({ uuid: id, username: 'P' + id.slice(0, 6), rank: 'MVP+', achievementPoints: 100, maxGames: games, ...extra });

test('buildRecord keeps the first-seen date of badges the player still has', () => {
  const prev = { games: { 'Max UHC': '2025-01-01T00:00:00.000Z' } };
  const r = R.buildRecord(prev, player('a'.repeat(32), []), ['Max UHC', 'Max Pit'], '2026-11-19T00:00:00.000Z');
  assert.equal(r.games['Max UHC'], '2025-01-01T00:00:00.000Z');
  assert.equal(r.games['Max Pit'], '2026-11-19T00:00:00.000Z');
});

test('untracked badges are ignored, so nothing is stored', async () => {
  const id = uuid();
  assert.deepEqual(await R.registerPlayer(player(id, ['Max Something New'])), { removed: false });
  assert.equal(await kv.redis(['HGET', 'litstats:maxgames:players', id]), null);
});

test('save, then unchanged, then removed when they no longer qualify', async () => {
  const id = uuid();
  assert.deepEqual(await R.registerPlayer(player(id, ['Max UHC'])), { saved: true });
  assert.deepEqual(await R.registerPlayer(player(id, ['Max UHC'])), { unchanged: true });
  assert.deepEqual(await R.registerPlayer(player(id, ['Max UHC', 'Max Pit'])), { saved: true });
  assert.deepEqual(await R.registerPlayer(player(id, [])), { removed: true });
  assert.equal(await kv.redis(['HGET', 'litstats:maxgames:players', id]), null);
});

test('listPlayers reads Redis once, and later lookups patch the cached list in place', async () => {
  const a = uuid(), b = uuid();
  await R.registerPlayer(player(a, ['Max UHC']));
  const first = await R.listPlayers();
  assert.ok(first.players[a]);
  // Write behind the cache's back: the memoised list must not re-read Redis...
  await kv.redis(['HSET', 'litstats:maxgames:players', b, JSON.stringify({ username: 'Sneaky', games: { 'Max Pit': 'x' } })]);
  assert.equal((await R.listPlayers()).players[b], undefined);
  // ...but changes made through registerPlayer show up straight away.
  await R.registerPlayer(player(b, ['Max Pit']));
  assert.ok((await R.listPlayers()).players[b]);
  await R.registerPlayer(player(a, []));
  assert.equal((await R.listPlayers()).players[a], undefined);
});
