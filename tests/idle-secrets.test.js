'use strict';
require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const SEC = require('../assets/js/idle-secrets.js');
const L = require('../api/_lib/idlesec.js');
const B = require('../scripts/idle-secrets.js');
const C = require('../assets/js/idle-core.js');

const ROOT = path.join(__dirname, '..');
const T0 = 1_700_000_000_000;

test('a trigger gives a short public id and a private key', () => {
  const d = L.derive('type:example');
  assert.match(d.id, /^[0-9a-f]{12}$/); assert.match(d.key, /^[0-9a-f]{64}$/);
  assert.deepStrictEqual(L.derive('type:example'), d);
  assert.notStrictEqual(L.derive('type:exampl').id, d.id);
});

test('sealed payloads open with the right key only, and tampering is caught', () => {
  const e = L.seal({ on: 'poke:tree:7', ap: 5, kind: 'egg', pay: { n: 'Test', fx: 'flip' } });
  assert.deepStrictEqual(Object.keys(e).sort(), ['ap', 'c', 'id', 'k']);
  const { key } = L.derive('poke:tree:7');
  assert.deepStrictEqual(L.open(e, key), { n: 'Test', fx: 'flip' });
  assert.strictEqual(L.open(e, L.derive('poke:tree:8').key), null);
  assert.strictEqual(L.open(e, 'zz'), null);
  const bad = Buffer.from(e.c, 'base64'); bad[bad.length - 20] ^= 1;
  assert.strictEqual(L.open({ ...e, c: bad.toString('base64') }, key), null);
  // the same source seals the same way; a changed payload gets a new nonce
  assert.strictEqual(L.seal({ on: 'poke:tree:7', ap: 5, kind: 'egg', pay: { n: 'Test', fx: 'flip' } }).c, e.c);
  const e2 = L.seal({ on: 'poke:tree:7', ap: 5, kind: 'egg', pay: { n: 'Test2', fx: 'flip' } });
  assert.notDeepStrictEqual(Buffer.from(e2.c, 'base64').subarray(0, 12), Buffer.from(e.c, 'base64').subarray(0, 12));
});

test('the browser can open what Node sealed (WebCrypto round trip)', async () => {
  const on = 'name:example@sheep', e = L.seal({ on, ap: 1, kind: 'egg', pay: { n: 'Hi' } });
  const subtle = globalThis.crypto.subtle, enc = new TextEncoder();
  const h = async (s) => new Uint8Array(await subtle.digest('SHA-256', enc.encode(s)));
  const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  assert.strictEqual(hex(await h('lm1:id:' + on)).slice(0, 12), e.id);
  const raw = Buffer.from(e.c, 'base64');
  const key = await subtle.importKey('raw', await h('lm1:key:' + on), 'AES-GCM', false, ['decrypt']);
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12) }, key, raw.subarray(12));
  assert.deepStrictEqual(JSON.parse(new TextDecoder().decode(pt)), { n: 'Hi' });
});

test('the published table holds only ids, kinds, points, mission links and ciphertext', () => {
  assert.strictEqual(SEC.v, 1); assert.ok(Array.isArray(SEC.S));
  const ids = new Set();
  SEC.S.forEach((e) => {
    Object.keys(e).forEach((k) => assert.ok(['id', 'k', 'ap', 'q', 'i', 'c'].includes(k), 'field ' + k));
    assert.match(e.id, /^[0-9a-f]{12}$/); assert.ok(!ids.has(e.id)); ids.add(e.id);
    assert.match(e.c, /^[A-Za-z0-9+/]+=*$/); assert.ok(e.ap >= 0 && e.ap <= 100);
  });
  const sorted = SEC.S.map((e) => e.id).slice().sort();
  assert.deepStrictEqual(SEC.S.map((e) => e.id), sorted, 'sorted by id so the order says nothing');
});

test('the private source is never tracked, and no trigger appears in a tracked file', () => {
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  assert.ok(!tracked.some((f) => /^secrets\//.test(f)), 'secrets/ is tracked');
  const src = path.join(ROOT, 'secrets', 'idle.json');
  if (!fs.existsSync(src)) return; // only the owner's machine has it
  const list = JSON.parse(fs.readFileSync(src, 'utf8')).secrets;
  const triggers = list.map((x) => x.on).filter((on) => on.length > 6);
  // tracked files, plus new ones that are not ignored yet (they will be committed next)
  const fresh = execFileSync('git', ['ls-files', '-z', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  tracked.concat(fresh).filter((f) => /\.(js|html|css|json|md|txt|mjs)$/.test(f)).forEach((f) => {
    let text = ''; try { text = fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return; }
    triggers.forEach((on) => assert.ok(!text.includes(on), 'a trigger is readable in ' + f));
  });
});

test('the published table matches the private source', () => {
  const src = path.join(ROOT, 'secrets', 'idle.json');
  if (!fs.existsSync(src)) return;
  const want = B.build(JSON.parse(fs.readFileSync(src, 'utf8')));
  // git may check the file out with Windows line endings; the content is what counts
  assert.strictEqual(fs.readFileSync(path.join(ROOT, 'assets', 'js', 'idle-secrets.js'), 'utf8').replace(/\r\n/g, '\n'), want.replace(/\r\n/g, '\n'), 'run: node scripts/idle-secrets.js');
});

test('the builder refuses bad sources and never prints a trigger', () => {
  assert.throws(() => B.build({ secrets: [{ on: 'x', ap: 5, kind: 'egg', pay: {} }] }), /short/);
  assert.throws(() => B.build({ secrets: [{ on: 'type:same', ap: 5, kind: 'egg', pay: {} }, { on: 'type:same', ap: 5, kind: 'egg', pay: {} }] }), /twice/);
  assert.throws(() => B.build({ secrets: [{ on: 'type:fine', ap: 500, kind: 'egg', pay: {} }] }), /points/);
  const text = B.build({ secrets: [{ on: 'type:hidden_word', ap: 5, kind: 'egg', pay: { n: 'Hidden Name' } }] });
  assert.ok(!text.includes('hidden_word') && !text.includes('Hidden Name'));
});

/* the server: a found secret is kept only when its key opens it */
function withThrowaway(list, fn) {
  const added = list.map((x) => L.seal(x));
  SEC.S.push(...added);
  try { return fn(added); } finally { added.forEach((e) => SEC.S.splice(SEC.S.indexOf(e), 1)); }
}
test('bound keeps a secret whose key opens it, pays its points, and ignores bad keys', () => {
  withThrowaway([{ on: 'type:throwaway1', ap: 7, kind: 'egg', pay: { n: 'One' } }, { on: 'type:throwaway2', ap: 3, kind: 'egg', pay: { n: 'Two' } }], ([a, b]) => {
    const s = C.fresh(9); s.t = T0; const prev = C.clone(s), sent = C.clone(s);
    sent.sk = { [a.id]: L.derive('type:throwaway1').key, [b.id]: L.derive('type:nope').key, ffffffffffff: 'aa' };
    const r = C.bound(prev, sent, { now: T0 + 60000, verify: L.verify });
    assert.deepStrictEqual(Object.keys(r.state.sk), [a.id]);
    assert.strictEqual(r.strikes, 0);
    assert.strictEqual(C.points(r.state) - C.points(prev), 7);
    // without a verifier (no proof) nothing is kept
    assert.deepStrictEqual(Object.keys(C.bound(prev, sent, { now: T0 + 60000 }).state.sk), []);
  });
});

test('at most a few new secrets a save', () => {
  const list = []; for (let i = 0; i < 8; i++) list.push({ on: 'type:bulk' + i, ap: 1, kind: 'egg', pay: { n: 'B' + i } });
  withThrowaway(list, (es) => {
    const s = C.fresh(9); s.t = T0; const sent = C.clone(s);
    es.forEach((e, i) => { sent.sk[e.id] = L.derive('type:bulk' + i).key; });
    const r = C.bound(s, sent, { now: T0 + 60000, verify: L.verify });
    assert.strictEqual(Object.keys(r.state.sk).length, require('../assets/js/idle-data.js').RULES.maxNewSecrets);
  });
});

test('a secret recipe crafts only for someone who found it', () => {
  withThrowaway([{ on: 'craft:throwaway', ap: 5, kind: 'recipe', pay: { n: 'Odd Thing', small: true, in: { stone: 2 }, out: { flint: 1 } } }], ([e]) => {
    const s = C.fresh(9); s.t = T0; s.inv.stone = 10; const prev = C.clone(s);
    const sent = C.clone(s); sent.sk[e.id] = L.derive('craft:throwaway').key;
    const pay = L.open(e, sent.sk[e.id]);
    assert.strictEqual(C.craft(sent, e.id, 2, pay), 2);
    const r = C.bound(prev, sent, { now: T0 + 60000, verify: L.verify });
    assert.strictEqual(r.strikes, 0, r.flags.join(','));
    assert.strictEqual(r.state.inv.flint, 2); assert.strictEqual(r.state.inv.stone, 6);
    // the same craft without the key is refused
    const forged = C.clone(sent); forged.sk = {};
    const f = C.bound(prev, forged, { now: T0 + 60000, verify: L.verify });
    assert.ok(!f.state.inv.flint); assert.ok(!f.state.made['x' + e.id]);
  });
});
