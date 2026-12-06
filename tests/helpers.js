// Shared test helpers. Every test runs against the in-memory Redis stand-in (KV_MEMORY=1) and a fake fetch,
// so `npm test` never touches the real database, Hypixel, Mojang or the network.
'use strict';
process.env.KV_MEMORY = '1';
delete process.env.VERCEL_ENV;          // guard treats the run as local development unless a test says otherwise

/** A Vercel-style (req, res) pair. `await done` resolves with { status, body, headers } once the handler replies. */
function call(handler, { method = 'GET', query = {}, headers = {}, body, url } = {}) {
  let finish;
  const done = new Promise((r) => { finish = r; });
  const out = { status: 200, body: undefined, headers: {} };
  const res = {
    setHeader(k, v) { out.headers[String(k).toLowerCase()] = v; },
    getHeader(k) { return out.headers[String(k).toLowerCase()]; },
    status(c) { out.status = c; return this; },
    json(b) { out.body = b; finish(out); return this; },
    send(b) { out.body = b; finish(out); return this; },
    end() { finish(out); return this; },
  };
  const qs = new URLSearchParams(query).toString();
  const req = { method, query, headers, body, url: url || '/api/test' + (qs ? '?' + qs : ''), socket: { remoteAddress: '127.0.0.1' } };
  Promise.resolve(handler(req, res)).catch((e) => finish({ status: 'threw', body: e }));
  return done;
}

/** Replace global fetch for one test. routes: [[RegExp, (url, init) => ({ status, json })], ...]. Returns the call log. */
function mockFetch(t, routes) {
  const real = global.fetch, log = [];
  global.fetch = async (url, init) => {
    url = String(url); log.push(url);
    for (const [re, fn] of routes) {
      if (!re.test(url)) continue;
      const r = await fn(url, init);
      if (r instanceof Error) throw r;
      const status = r.status || 200, payload = r.json === undefined ? null : r.json;
      return { status, ok: status >= 200 && status < 300, json: async () => payload, text: async () => JSON.stringify(payload), arrayBuffer: async () => new ArrayBuffer(0), headers: new Map() };
    }
    throw new Error('unexpected fetch in test: ' + url);
  };
  t.after(() => { global.fetch = real; });
  return log;
}

/** A fresh random uuid so tests sharing the in-memory database never collide. */
const uuid = () => require('crypto').randomBytes(16).toString('hex');

module.exports = { call, mockFetch, uuid };
