'use strict';
// The AP board: who gets checked, and who makes the top 200.
const test = require('node:test'), assert = require('node:assert');
const { pickCandidates, topPlayers } = require('../scripts/update_leaderboard.js');
const listed = Array.from({ length: 300 }, (_, i) => ({ uuid: 'u' + (i + 1), tagged_name: 'P' + (i + 1), value: String(30000 - i * 10) }));

test('a player listed at #201 with fresh AP takes #200', () => {
  const checked = pickCandidates(listed, []).map((p) => ({ uuid: p.uuid, value: parseFloat(p.value) + (p.uuid === 'u201' ? 25 : 0) }));
  const top = topPlayers(checked);
  assert.equal(top.length, 200);
  assert.ok(top.some((p) => p.uuid === 'u201'));
  assert.ok(!top.some((p) => p.uuid === 'u200'));
  assert.deepEqual(top.map((p) => p.value), top.map((p) => p.value).sort((a, b) => b - a));
});

test('250 players are checked, and nobody from the last board is forgotten or doubled', () => {
  const c = pickCandidates(listed, [{ uuid: 'u5', username: 'P5', current_ap: 1 }, { uuid: 'old', username: 'Old', current_ap: 29000 }]);
  assert.equal(c.length, 251);
  assert.equal(new Set(c.map((p) => p.uuid)).size, 251);
  assert.deepEqual(c.at(-1), { uuid: 'old', tagged_name: 'Old', value: 29000 });
});

test('with the player list down, the last board is still refreshed', () => {
  const last = listed.slice(0, 200).map((p) => ({ uuid: p.uuid, username: p.tagged_name, current_ap: +p.value }));
  assert.equal(topPlayers(pickCandidates([], last)).length, 200);
});
