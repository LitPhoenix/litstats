// The API front door (api/_lib/guard.js): CORS, the Cloudflare origin lock, rate limits and error caching.
'use strict';
const { call } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const { guard } = require('../api/_lib/guard');

const handler = (opts, then) => (req, res) => { if (!guard(req, res, opts)) return; return then ? then(req, res) : res.status(200).json({ ok: true }); };
const inProduction = (t, env = {}) => {
  const keep = { ...process.env };
  Object.assign(process.env, { VERCEL_ENV: 'production', NODE_ENV: 'production' }, env);
  t.after(() => { for (const k of ['VERCEL_ENV', 'NODE_ENV', 'API_LOCK', 'CLOUDFLARE_AUTH_TOKEN']) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } });
};

test('the site origin gets CORS; a foreign origin does not', async () => {
  const ok = await call(handler({}), { headers: { origin: 'https://litstats.com' } });
  assert.equal(ok.headers['access-control-allow-origin'], 'https://litstats.com');
  const other = await call(handler({}), { headers: { origin: 'https://evil.example' } });
  assert.equal(other.headers['access-control-allow-origin'], undefined);
});

test('lookalike origins are not allowed (exact match, not startsWith)', async (t) => {
  inProduction(t);
  const r = await call(handler({}), { headers: { origin: 'https://litstats.com.evil.example' } });
  assert.equal(r.status, 403);
});

test('strict lock: no Cloudflare header means 403; the right header passes', async (t) => {
  inProduction(t, { API_LOCK: 'strict', CLOUDFLARE_AUTH_TOKEN: 'cf-secret' });
  assert.equal((await call(handler({}))).status, 403);
  assert.equal((await call(handler({}), { headers: { 'x-litstats-auth': 'wrong' } })).status, 403);
  assert.equal((await call(handler({}), { headers: { 'x-litstats-auth': 'cf-secret' } })).status, 200);
});

test('public routes (webhooks, share-card HTML) skip the lock', async (t) => {
  inProduction(t, { API_LOCK: 'strict', CLOUDFLARE_AUTH_TOKEN: 'cf-secret' });
  assert.equal((await call(handler({ public: true }))).status, 200);
});

test('successful responses get the route cache; failures are never cached', async () => {
  const cache = 'public, s-maxage=300';
  assert.equal((await call(handler({ cache }))).headers['cache-control'], cache);
  for (const code of [500, 503, 429]) {
    const r = await call(handler({ cache }, (req, res) => res.status(code).json({ error: 'x' })));
    assert.equal(r.headers['cache-control'], 'no-store', String(code));
  }
  const nf = await call(handler({ cache }, (req, res) => res.status(404).json({ error: 'not found' })));
  assert.equal(nf.headers['cache-control'], cache, '404 may be cached');
});

test('rate limit: a burst is allowed, then 429 with Retry-After', async () => {
  const h = handler({ rate: { perMinute: 6, burst: 3 } });
  const ip = { 'cf-connecting-ip': '203.0.113.' + Math.floor(Math.random() * 250) };
  const codes = [];
  for (let i = 0; i < 4; i++) codes.push((await call(h, { headers: ip, url: '/api/ratetest' })).status);
  assert.deepEqual(codes, [200, 200, 200, 429]);
  const r = await call(h, { headers: ip, url: '/api/ratetest' });
  assert.ok(Number(r.headers['retry-after']) > 0);
});

test('wrong method is 405 and OPTIONS is a bare 204', async () => {
  assert.equal((await call(handler({}), { method: 'DELETE' })).status, 405);
  assert.equal((await call(handler({}), { method: 'OPTIONS' })).status, 204);
});
