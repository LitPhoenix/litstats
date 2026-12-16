'use strict';
// The game API can carry server-only plugins that are not in this repo. This file checks the plumbing with a stand-in.
const STUB = `
const seen = [];
module.exports = {
  seen,
  visit({ rec }) { seen.push('visit'); if (rec.hideMe) rec.h = 1; },
  before({ action, id, body, redis, rules }) { seen.push('before:' + action); if (body && body.pace) seen.push('pace:' + id + ':' + body.pace.n); if (typeof redis === 'function' && rules) seen.push('tools'); return false; },
  report() { return { title: 'Stub report', cols: ['Player', 'Why'], rows: [{ id: 'dx', cells: ['Someone', 'because'], ops: [{ op: 'hide', label: 'Hide now' }] }] }; },
  op({ id, op, rec }) { if (op !== 'hide') return null; rec.h = 1; return { ok: true, msg: 'hid ' + id }; },
  extra({ action }) { seen.push('extra:' + action); return action === 'zzz' ? { status: 200, body: { ok: 'stub' } } : null; },
  refused({ action }) { seen.push('refused:' + action); },
  clear({ rec }) { seen.push('clear'); delete rec.hideMe; },
  notes({ rec }) { return rec.hideMe ? ['stub note'] : []; },
};`
process.env.LM_EXT = require('zlib').gzipSync(JSON.stringify({ 'mod.js': STUB })).toString('base64');
const { call, uuid } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const kv = require('../api/_kv');
const handler = require('../api/idle');
const Core = require('../assets/js/idle-core.js');

const KEY = (id) => 'ls:idle:v2:' + id;
async function login() {
  const id = 'd' + uuid().slice(0, 12), sid = 'sid' + uuid();
  await kv.redis(['SET', 'ls:sess:' + sid, id]); await kv.redis(['HSET', 'ls:user:' + id, 'name', 'Ext', 'uuids', '']);
  return { id, headers: { cookie: 'ls_sid=' + sid } };
}
let n = 0; const ip = () => ({ 'cf-connecting-ip': '198.51.100.' + (++n % 250) });
const act = (who, action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { ...(who ? who.headers : {}), ...ip() }, body: b });

test('server-only plugins: loaded from a private setting and called at each step', async () => {
  const ext = handler._ext; assert.ok(ext && Array.isArray(ext.seen), 'the private setting was loaded');
  const me = await login();
  const s = (await act(me, 'claim', 'POST', { guest: null, tab: 'tabA' })).body.state;
  const r = await act(me, 'zzz', 'POST', { s, rev: s.rev, tab: 'tabA', dv: Core.DV });
  assert.deepStrictEqual(r.body, { ok: 'stub' }, 'an action only a plugin knows is answered by it');
  await act(me, 'save', 'POST', { s, rev: s.rev, tab: 'tabA', dv: Core.DV });
  assert.ok(ext.seen.includes('before:save') && ext.seen.includes('visit'));
  await act(me, 'aset', 'POST', { id: me.id, s: { pres: 9 } });
  assert.ok(ext.seen.includes('refused:aset'), 'a refused admin action is passed on');
  const rec = JSON.parse(await kv.redis(['GET', KEY(me.id)])); rec.hideMe = 1; await kv.redis(['SET', KEY(me.id), JSON.stringify(rec)]);
  await act(me, 'load', 'GET', undefined, { tab: 'tabA' });
  assert.strictEqual(JSON.parse(await kv.redis(['GET', KEY(me.id)])).h, 1);
  assert.strictEqual(await kv.redis(['ZSCORE', 'ls:idle:ap2', me.id]), null, 'a plugin can take a player off the board');
});

test('admin: plugin notes show on the player, and clearing the player clears them', async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const god = (action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: b });
  const me = await login(); await act(me, 'claim', 'POST', { guest: null, tab: 'tabA' });
  const rec = JSON.parse(await kv.redis(['GET', KEY(me.id)])); rec.hideMe = 1; await kv.redis(['SET', KEY(me.id), JSON.stringify(rec)]);
  assert.deepStrictEqual((await god('aget', 'GET', undefined, { id: me.id })).body.notes, ['stub note']);
  await god('aset', 'POST', { id: me.id, s: {}, unflag: true });
  assert.deepStrictEqual((await god('aget', 'GET', undefined, { id: me.id })).body.notes, []);
});

test('without the save check, progress waits: a 503 the page retries, and nothing stored changes', async (t) => {
  const me = await login();
  const s = (await act(me, 'claim', 'POST', { guest: null, tab: 'tabA' })).body.state;
  const before = await kv.redis(['GET', KEY(me.id)]);
  const had = Core.hasChecker(); Core.useChecker(null); t.after(() => { if (had) Core.useChecker(require('../api/_private/check.js')); });
  const r = await act(me, 'save', 'POST', { s: { ...s, ore: 1e12 }, rev: s.rev, tab: 'tabA', dv: Core.DV });
  assert.strictEqual(r.status, 503);
  assert.strictEqual(await kv.redis(['GET', KEY(me.id)]), before, 'nothing saved');
  assert.strictEqual((await act(me, 'load', 'GET', undefined, { tab: 'tabA' })).status, 200, 'loading still works');
});

test('the admin page can see whether the private checks are on', async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const r = await call(handler, { method: 'POST', query: { action: 'afind' }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: { q: '' } });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.body.checks, { save: Core.hasChecker(), mod: true });
});

test('the input tally and the player id reach plugins with each save', async () => {
  const me = await login();
  const s = (await act(me, 'claim', 'POST', { guest: null, tab: 'tabA' })).body.state;
  await act(me, 'save', 'POST', { s, rev: s.rev, tab: 'tabA', dv: Core.DV, pace: { sid: 'p1', n: 7 } });
  assert.ok(handler._ext.seen.includes('pace:' + me.id + ':7'), 'pace and id passed on');
  assert.ok(handler._ext.seen.includes('tools'), 'plugins get the store and the rules');
});

test('admin: plugin reports list, a report button acts on the player, and players cannot ask for either', async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const god = (action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: b });
  const rep = await god('areport', 'GET');
  assert.strictEqual(rep.status, 200); assert.strictEqual(rep.body.title, 'Stub report'); assert.strictEqual(rep.body.rows[0].ops[0].op, 'hide');
  const me = await login(); const s = (await act(me, 'claim', 'POST', { guest: null, tab: 'tabA' })).body.state;
  await act(me, 'save', 'POST', { s, rev: s.rev, tab: 'tabA', dv: Core.DV });
  const r = await god('aop', 'POST', { id: me.id, op: 'hide' });
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.msg, 'hid ' + me.id);
  assert.strictEqual(JSON.parse(await kv.redis(['GET', KEY(me.id)])).h, 1);
  assert.strictEqual(await kv.redis(['ZSCORE', 'ls:idle:ap2', me.id]), null, 'off the board at once');
  assert.strictEqual((await god('aop', 'POST', { id: me.id, op: 'nope' })).status, 400, 'an unknown button is refused');
  assert.strictEqual((await act(me, 'areport', 'GET')).status, 403);
  assert.ok(handler._ext.seen.includes('refused:areport'));
});
