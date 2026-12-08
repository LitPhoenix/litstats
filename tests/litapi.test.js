// Browser lookup client (window.LitAPI in assets/js/global.js), run in a sandbox with a fake fetch.
// Pages show e.message to visitors, so the codes and messages are part of the contract.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'global.js'), 'utf8');
const start = src.indexOf('window.LitAPI = window.LitAPI || (() => {');
const end = src.indexOf('})();', start) + 5;
assert.ok(start >= 0 && end > start, 'LitAPI block found in global.js');

function load(reply) {
  const calls = [];
  const sandbox = {
    window: {}, location: { hostname: 'litstats.com' }, document: { querySelectorAll: () => [] },
    setInterval: () => 0, encodeURIComponent, Date, Math, Number, String, Map, Error, Object, Promise, JSON,
    fetch: async (url) => { calls.push(url); const r = await reply(url); if (r instanceof Error) throw r; return { status: r.status || 200, ok: (r.status || 200) < 300, json: async () => r.json }; },
  };
  vm.runInNewContext(src.slice(start, end), sandbox);
  return { api: sandbox.window.LitAPI, calls };
}
const codeOf = async (p) => { try { await p; return 'ok'; } catch (e) { return e.code; } };

test('production uses a same-origin /api base; one request per lookup by name or uuid', async () => {
  const { api, calls } = load(() => ({ json: { username: 'A', uuid: 'x' } }));
  assert.equal(api.base, '');                       // same-origin in production (the edge serves /api/*), so no CORS preflight
  await api.player('LitPhoenix');
  await api.player('8F1C2A3B-4C5D-6E7F-8091-A2B3C4D5E6F7');
  assert.deepEqual(calls, ['/api/player?name=LitPhoenix', '/api/player?uuid=8f1c2a3b4c5d6e7f8091a2b3c4d5e6f7']);
});

test('bad names never reach the network', async () => {
  const { api, calls } = load(() => ({ json: {} }));
  assert.equal(await codeOf(api.player('')), 'BAD_NAME');
  assert.equal(await codeOf(api.player('no spaces allowed')), 'BAD_NAME');
  assert.equal(calls.length, 0);
});

test('HTTP answers map to codes pages can act on', async () => {
  const cases = [
    [{ status: 404, json: { error: 'Player not found' } }, 'NOT_FOUND'],
    [{ status: 429, json: { error: 'Too many requests' } }, 'RATE_LIMIT'],
    [{ status: 503, json: { error: "Hypixel's API isn't answering", code: 'HYPIXEL_DOWN' } }, 'HYPIXEL_DOWN'],
    [{ status: 503, json: { error: 'Mojang down', code: 'LOOKUP_DOWN' } }, 'LOOKUP_DOWN'],
    [{ status: 500, json: null }, 'API_ERROR'],
    [new Error('offline'), 'NETWORK'],
  ];
  for (const [reply, code] of cases) assert.equal(await codeOf(load(() => reply).api.player('Someone')), code, code);
});

test('Hypixel outage and Hypixel rate limit keep the server\'s friendly message', async () => {
  const down = load(() => ({ status: 503, json: { error: "Hypixel's API isn't answering right now.", code: 'HYPIXEL_DOWN' } })).api;
  await assert.rejects(down.player('A'), { message: "Hypixel's API isn't answering right now." });
  const slow = load(() => ({ status: 429, json: { error: 'Hypixel is limiting lookups right now.', code: 'HYPIXEL_RATE_LIMIT' } })).api;
  await assert.rejects(slow.player('A'), { code: 'RATE_LIMIT', message: 'Hypixel is limiting lookups right now.' });
});

test('two widgets asking for the same player at once share one request', async () => {
  const { api, calls } = load(async () => { await new Promise((r) => setTimeout(r, 10)); return { json: { username: 'A' } }; });
  await Promise.all([api.player('Same'), api.player('same')]);
  assert.equal(calls.length, 1);
});

test('fetchedAt is always present and "ago" reads naturally', async () => {
  const { api } = load(() => ({ json: { username: 'A' } }));
  assert.ok((await api.player('A')).fetchedAt > 0);
  const now = Date.now();
  assert.equal(api.ago(now - 10e3), 'just now');
  assert.equal(api.ago(now - 4 * 60e3), '4 min ago');
  assert.equal(api.ago(now - 60 * 60e3), '1 hour ago');
  assert.equal(api.ago(now - 5 * 3600e3), '5 hours ago');
  assert.equal(api.ago(now - 48 * 3600e3), '2 days ago');
  assert.match(api.fresh(now), /data-fresh="\d+"/);
  assert.equal(api.fresh(0), '');
});
