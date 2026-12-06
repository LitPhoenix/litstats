// Name / UUID handling (api/_lib/players.js): the one resolver every route uses.
'use strict';
const { mockFetch } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../api/_lib/players');

test('isUuid and cleanUuid accept dashed and plain UUIDs', () => {
  assert.equal(P.isUuid('8f1c2a3b4c5d6e7f8091a2b3c4d5e6f7'), true);
  assert.equal(P.isUuid('8F1C2A3B-4C5D-6E7F-8091-A2B3C4D5E6F7'), true);
  assert.equal(P.cleanUuid('8F1C2A3B-4C5D-6E7F-8091-A2B3C4D5E6F7'), '8f1c2a3b4c5d6e7f8091a2b3c4d5e6f7');
  assert.equal(P.isUuid('LitPhoenix'), false);
  assert.equal(P.isUuid('8f1c2a3b4c5d6e7f8091a2b3c4d5e6f'), false);   // 31 chars
});

test('NAME_RE allows real Minecraft names only', () => {
  for (const ok of ['a', 'LitPhoenix', 'Player_123', 'x'.repeat(16)]) assert.ok(P.NAME_RE.test(ok), ok);
  for (const bad of ['', 'x'.repeat(17), 'has space', 'semi;colon', '<script>', 'émile']) assert.ok(!P.NAME_RE.test(bad), bad);
});

test('a UUID resolves without any network call', async (t) => {
  const log = mockFetch(t, []);
  assert.deepEqual(await P.resolve('8F1C2A3B-4C5D-6E7F-8091-A2B3C4D5E6F7'), { uuid: '8f1c2a3b4c5d6e7f8091a2b3c4d5e6f7', name: null });
  assert.equal(log.length, 0);
});

test('a bad name is a 400 before anything is fetched', async (t) => {
  const log = mockFetch(t, []);
  await assert.rejects(P.resolve('not a name!'), (e) => e.status === 400);
  assert.equal(log.length, 0);
});

test('Mojang answer is used and then remembered (second lookup costs nothing)', async (t) => {
  const log = mockFetch(t, [[/api\.mojang\.com/, () => ({ json: { id: 'AABBCCDDEEFF00112233445566778899', name: 'Remembered' } })]]);
  assert.deepEqual(await P.resolve('remembered'), { uuid: 'aabbccddeeff00112233445566778899', name: 'Remembered' });
  assert.deepEqual(await P.resolve('REMEMBERED'), { uuid: 'aabbccddeeff00112233445566778899', name: 'Remembered' });
  assert.equal(log.length, 1);
});

test('falls back to playerdb when Mojang has no answer', async (t) => {
  mockFetch(t, [
    [/api\.mojang\.com/, () => ({ status: 204 })],
    [/playerdb\.co/, () => ({ json: { code: 'player.found', data: { player: { raw_id: '00112233445566778899aabbccddeeff', username: 'ViaPdb' } } } })],
  ]);
  assert.equal(await P.resolveUuid('viapdb'), '00112233445566778899aabbccddeeff');
});

test('an unknown player is a 404', async (t) => {
  mockFetch(t, [[/api\.mojang\.com/, () => ({ status: 404 })], [/playerdb\.co/, () => ({ json: { code: 'player.not_found' } })]]);
  await assert.rejects(P.resolve('nobody_here_1'), (e) => e.status === 404);
});

test('Mojang rate-limiting us while playerdb says "no such name" is still a 404', async (t) => {
  mockFetch(t, [[/api\.mojang\.com/, () => ({ status: 429 })], [/playerdb\.co/, () => ({ status: 400, json: { code: 'minecraft.invalid_username' } })]]);
  await assert.rejects(P.resolve('nobody_here_2'), (e) => e.status === 404);
});

test('both lookup services down is a 503 outage, not "player not found"', async (t) => {
  mockFetch(t, [[/api\.mojang\.com/, () => new Error('ECONNRESET')], [/playerdb\.co/, () => ({ status: 502 })]]);
  await assert.rejects(P.resolve('outage_name'), (e) => e.status === 503);
});
