// Settings that follow the Discord sign-in (api/_lib/prefs.js, /api/auth?action=prefs).
'use strict';
const { call, uuid } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const kv = require('../api/_kv');
const P = require('../api/_lib/prefs');
const auth = require('../api/auth');

async function person() {
  const sid = uuid(), id = String(Date.now()) + Math.floor(Math.random() * 1e6);
  await kv.redis(['SET', 'ls:sess:' + sid, id]); await kv.redis(['HSET', 'ls:user:' + id, 'name', 'Pref', 'uuids', '']);
  return { id, send: (changes) => call(auth, { method: 'POST', query: { action: 'prefs' }, headers: { cookie: 'ls_sid=' + sid, origin: 'http://localhost:3000', host: 'localhost:3000' }, body: { changes } }) };
}

test('settings from two devices are merged, and the newest change of each one wins', async () => {
  const me = await person();
  await me.send({ litstats_theme: ['midnight', 100], litstats_pinnedPlayer: ['Alice', 100] });
  const r = await me.send({ litstats_theme: ['cherry', 50], litstats_pinnedPlayer: ['Bob', 200], litstats_density: ['compact', 10] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.prefs, { litstats_theme: ['midnight', 100], litstats_pinnedPlayer: ['Bob', 200], litstats_density: ['compact', 10] });
  assert.deepEqual((await me.send({ litstats_pinnedPlayer: [null, 300] })).body.prefs.litstats_pinnedPlayer, [null, 300], 'removing a pin is a change too');
});

test('sign-in state, membership, unknown names and bad values are never stored; a fast clock is held back', async () => {
  const me = await person();
  const { body } = await me.send({ litstats_authed: ['1', 1], litstats_member_until: ['9999999999999', 1], evil: ['x', 1], __proto__: ['x', 1], litstats_font_mode: [5, 1], litstats_sorts: ['x'.repeat(9000), 1], litstats_theme: ['light', Date.now() + 1e9] });
  assert.deepEqual(Object.keys(body.prefs), ['litstats_theme']);
  assert.ok(body.prefs.litstats_theme[1] <= Date.now());
});

test('too much is refused and what was there stays; signed out gets nothing; people never see each other', async () => {
  const me = await person(), other = await person();
  await me.send({ litstats_theme: ['dark', 1] });
  const big = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((k) => ['litstats_' + k, ['x'.repeat(7000), 5]]));
  assert.equal((await me.send(big)).status, 413);
  assert.deepEqual(await P.get(me.id), { litstats_theme: ['dark', 1] });
  assert.deepEqual((await other.send({})).body.prefs, {});
  const out = await call(auth, { method: 'POST', query: { action: 'prefs' }, headers: { origin: 'http://localhost:3000', host: 'localhost:3000' }, body: { changes: {} } });
  assert.equal(out.status, 401);
});
