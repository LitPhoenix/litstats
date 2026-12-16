'use strict';
const test = require('node:test');
const assert = require('node:assert');
require('./helpers');
const kv = require('../api/_kv');
const { _fillNames } = require('../api/admin');

test('a Players row with no name gets one from the name index, or from the remembered book', async () => {
  const a = 'a1b2c3d4e5f60718293a4b5c6d7e8f90', b = 'b1b2c3d4e5f60718293a4b5c6d7e8f91', c = 'c1b2c3d4e5f60718293a4b5c6d7e8f92';
  await kv.redis(['HSET', 'ls:nameidx', a, 'someplayer|SomePlayer|' + a + '|NON||']);
  await kv.redis(['HSET', 'ls:adminnames', b, 'BookedName']);
  const f0 = global.fetch; global.fetch = async () => ({ ok: false }); // Mojang is not reachable here
  try {
    const players = [{ uuid: a, name: null }, { uuid: b, name: null }, { uuid: c, name: 'Already' }];
    await _fillNames(players);
    assert.deepStrictEqual(players.map((p) => p.name), ['SomePlayer', 'BookedName', 'Already']);
  } finally { global.fetch = f0; }
});

test('a name found on Mojang is remembered so the player is only looked up once', async () => {
  const u = 'd1b2c3d4e5f60718293a4b5c6d7e8f93', f0 = global.fetch; let calls = 0;
  global.fetch = async () => { calls++; return { ok: true, json: async () => ({ name: 'FromMojang' }) }; };
  try {
    const p1 = [{ uuid: u, name: null }]; await _fillNames(p1); assert.strictEqual(p1[0].name, 'FromMojang');
    const p2 = [{ uuid: u, name: null }]; await _fillNames(p2); assert.strictEqual(p2[0].name, 'FromMojang'); assert.strictEqual(calls, 1);
  } finally { global.fetch = f0; }
});
