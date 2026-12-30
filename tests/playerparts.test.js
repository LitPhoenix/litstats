// /api/player?for=<page>: every game page gets its own part of a player, and nothing else asks differently by accident.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { call, mockFetch, uuid } = require('./helpers');
process.env.HYPIXEL_API_KEY = process.env.HYPIXEL_API_KEY || 'test';
const parts = require('../api/_lib/playerparts');

const full = () => ({
  fetchedAt: Date.now(), username: 'A', uuid: 'a'.repeat(32), rank: 'MVP+', rankPlusColor: 'RED', monthlyRankColor: 'GOLD', guildTag: 'TAG', guildColor: 'GOLD',
  rawStats: { Bedwars: { wins: 1 }, SkyWars: { wins: 2 }, MurderMystery: { games: 3 }, BuildBattle: { wins: 4 }, HungerGames: { coins: 5 } },
  rawAchievements: { blitz_mob_master: 9, bedwars_level: 3 }, bedwars: { level: 1 }, angelsDescent: { wins: 2 }, murderMystery: { wins: 3 }, megaWalls: { stats: {} },
  overallStats: {}, currentCoins: 7, blitzStars: [], blitzKits: { Archer: 1 }, blitzPrestiges: {}, kitStats: {},
  completedAchievements: [{ game: 'Mega Walls', title: 'One', points: 5 }, { game: 'Max Mega Walls', title: 'Two' }, { game: 'SkyWars', title: 'Three' }], missingAchievements: [{ title: 'x' }],
});

test('a page gets who the player is and its own game', () => {
  const f = full(), b = parts.only(f, 'bedwars');
  assert.deepEqual(Object.keys(b.rawStats), ['Bedwars']);
  for (const k of ['fetchedAt', 'username', 'uuid', 'rank', 'rankPlusColor', 'monthlyRankColor', 'guildTag', 'guildColor', 'bedwars']) assert.deepEqual(b[k], f[k], k);
  assert.equal(b.missingAchievements, undefined); assert.equal(b.angelsDescent, undefined);
  assert.deepEqual(parts.only(f, 'blitz').rawAchievements, { blitz_mob_master: 9 });
  assert.deepEqual(parts.only(f, 'megawalls').completedAchievements.map((a) => a.title), ['One', 'Two']);
});

test('no page, or a word that is not one, gets the full answer', () => {
  const f = full(); for (const w of [undefined, '', 'ap', 'constructor', '__proto__', 'toString', ['bedwars', 'mm']]) assert.equal(parts.only(f, w), f, String(w));
});

test('a player who never played the game does not break it', () => {
  for (const p of Object.keys(parts.PARTS)) assert.equal(parts.only({ username: 'A', uuid: 'x' }, p).username, 'A', p);
});

test('a full answer is kept for two minutes, never longer, and only a few of them', () => {
  parts._forget(); const f = full(); parts.remember(f);
  assert.equal(parts.recent(f.uuid), f); assert.equal(parts.recent(f.uuid, f.fetchedAt + 120001), null); assert.equal(parts.recent(f.uuid), null);
  for (let i = 0; i < 20; i++) parts.remember({ ...full(), uuid: 'u' + i });
  assert.equal(parts.recent('u0'), null); assert.ok(parts.recent('u19')); parts._forget();
});

test('the pages in lit-boot.js and the parts on the server are the same list', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'lit-boot.js'), 'utf8'), m = /var part = \/\^\\\/\(([a-z|]+)\)/.exec(src);
  assert.ok(m); assert.deepEqual(m[1].split('|').sort(), Object.keys(parts.PARTS).sort());
});

test('the lookup itself: small answer, and a second page does not ask Hypixel again', async (t) => {
  parts._forget(); const id = uuid(), handler = require('../api/player');
  const log = mockFetch(t, [
    [/resources\/achievements/, () => ({ json: { success: true, achievements: {} } })],
    [/v2\/player\?/, () => ({ json: { success: true, player: { uuid: id, displayname: 'Tester', stats: { Bedwars: { wins_bedwars: 5 }, SkyWars: { wins: 6 } }, achievements: {} } } })],
  ]);
  const asked = () => log.filter((u) => /v2\/player\?/.test(u)).length;
  const bed = await call(handler, { query: { uuid: id, for: 'bedwars' } });
  assert.equal(bed.status, 200); assert.equal(bed.body.username, 'Tester'); assert.deepEqual(Object.keys(bed.body.rawStats), ['Bedwars']); assert.equal(bed.body.bedwars.wins, 5);
  const sky = await call(handler, { query: { uuid: id, for: 'skywars' } });
  assert.deepEqual(Object.keys(sky.body.rawStats), ['SkyWars']); assert.equal(sky.body.fetchedAt, bed.body.fetchedAt);
  const all = await call(handler, { query: { uuid: id } });
  assert.deepEqual(Object.keys(all.body.rawStats).sort(), ['Bedwars', 'SkyWars']); assert.ok(Array.isArray(all.body.missingAchievements));
  assert.equal(asked(), 1); parts._forget();
});
