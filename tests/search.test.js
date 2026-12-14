// /api/search?ofcape=<name>: the OptiFine cape passed through as a PNG data URL (the browser can't fetch it itself).
'use strict';
const { call } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const search = require('../api/search');

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 7)]);
/** Fake fetch answering every request with one response; returns the list of requested URLs. */
function fakeFetch(t, { status = 200, body = PNG, fail } = {}) {
  const real = global.fetch, log = [];
  global.fetch = async (url) => {
    log.push(String(url));
    if (fail) throw new Error('network down');
    const bytes = Buffer.from(body);
    return { status, ok: status >= 200 && status < 300, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) };
  };
  t.after(() => { global.fetch = real; });
  return log;
}

test('ofcape returns the OptiFine cape as a PNG data URL, from the one OptiFine host', async (t) => {
  const log = fakeFetch(t);
  const r = await call(search, { query: { ofcape: 'Some_Player' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.cape, 'data:image/png;base64,' + PNG.toString('base64'));
  assert.deepEqual(log, ['http://s.optifine.net/capes/Some_Player.png']);
  assert.match(r.headers['cache-control'] || '', /s-maxage=86400/);
});

test('ofcape: no cape on OptiFine (404) gives null', async (t) => {
  fakeFetch(t, { status: 404 });
  assert.equal((await call(search, { query: { ofcape: 'nobody' } })).body.cape, null);
});
test('ofcape: a non-PNG answer gives null', async (t) => {
  fakeFetch(t, { body: Buffer.from('<html>not a cape</html>') });
  assert.equal((await call(search, { query: { ofcape: 'someone' } })).body.cape, null);
});
test('ofcape: an oversized PNG gives null', async (t) => {
  fakeFetch(t, { body: Buffer.concat([PNG, Buffer.alloc(300 * 1024)]) });
  assert.equal((await call(search, { query: { ofcape: 'someone' } })).body.cape, null);
});
test('ofcape: a network failure gives null with a short cache', async (t) => {
  fakeFetch(t, { fail: true });
  const r = await call(search, { query: { ofcape: 'someone' } });
  assert.equal(r.body.cape, null);
  assert.match(r.headers['cache-control'] || '', /s-maxage=300/);
});

test('ofcape rejects names that are not Minecraft usernames, without fetching anything', async (t) => {
  const log = fakeFetch(t);
  for (const bad of ['', 'a/../../x', 'name with space', 'x'.repeat(17), 'evil.com']) {
    const r = await call(search, { query: { ofcape: bad } });
    assert.equal(r.status, 400, bad);
    assert.equal(r.body.cape, null);
  }
  assert.equal(log.length, 0);
});
