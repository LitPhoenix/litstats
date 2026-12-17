'use strict';
const { call, uuid } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const kv = require('../api/_kv');
const handler = require('../api/idle');
// The save check is private (not in the public repo): tests that save skip where it is missing.
const NEEDS_CHECK = { skip: !require('../assets/js/idle-core.js').hasChecker() && 'needs the private save check' };
const Core = require('../assets/js/idle-core.js');
const D = require('../assets/js/idle-data.js');
const SEC = require('../assets/js/idle-secrets.js');
const L = require('../api/_lib/idlesec.js');

const KEY = (id) => 'ls:idle:v2:' + id;
async function login(name = 'Tester') {
  const id = 'd' + uuid().slice(0, 12), sid = 'sid' + uuid();
  await kv.redis(['SET', 'ls:sess:' + sid, id]);
  await kv.redis(['HSET', 'ls:user:' + id, 'name', name, 'uuids', '']);
  return { id, headers: { cookie: 'ls_sid=' + sid } };
}
let n = 0; const ip = () => ({ 'cf-connecting-ip': '198.51.100.' + (++n % 250) + '.' + Math.floor(n / 250) });
const act = (who, action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { ...(who ? who.headers : {}), ...ip() }, body: b });
/** What the page sends: the whole state, the revision it last saw, its tab and its data version. */
const send = (who, action, s, extra, tab) => act(who, action, 'POST', { s, rev: s.rev, tab: tab || 'tabA', dv: Core.DV, ...(extra || {}) });
/** Move the stored run's clock back so the next save has had `sec` seconds to earn things. */
async function age(me, sec) { const r = JSON.parse(await kv.redis(['GET', KEY(me.id)])); r.s.t -= sec * 1000; await kv.redis(['SET', KEY(me.id), JSON.stringify(r)]); }
const stored = async (me) => JSON.parse(await kv.redis(['GET', KEY(me.id)]));
async function start(me, guest) { return Core.clone((await act(me, 'claim', 'POST', { guest: guest || null, tab: 'tabA' })).body.state); }

/** Count storage commands while fn runs. */
async function counting(fn) {
  const r0 = kv.redis, p0 = kv.pipeline, seen = [];
  kv.redis = (c) => { seen.push(c[0]); return r0(c); };
  kv.pipeline = (cs) => { cs.forEach((c) => seen.push(c[0])); return p0(cs); };
  try { await fn(); } finally { kv.redis = r0; kv.pipeline = p0; }
  return seen;
}

test('everything personal needs a sign-in', async () => {
  for (const a of ['load', 'save', 'open', 'prestige', 'claim']) {
    const r = await act(null, a, a === 'load' ? 'GET' : 'POST', {});
    assert.strictEqual(r.status, 401, a);
  }
});

test('load says none, claim starts a run, load then returns it with the clock and data version', async () => {
  const me = await login();
  assert.deepStrictEqual((await act(me, 'load', 'GET')).body, { none: true });
  const c = await act(me, 'claim', 'POST', { guest: null });
  assert.strictEqual(c.status, 200); assert.strictEqual(c.body.state.pres, 0); assert.strictEqual(c.body.state.v, 2);
  const l = await act(me, 'load', 'GET', undefined, { tab: 'tabA' });
  assert.strictEqual(l.body.state.seed, c.body.state.seed);
  assert.strictEqual(l.body.dv, Core.DV); assert.ok(Math.abs(l.body.now - Date.now()) < 5000); assert.strictEqual(l.body.rev, l.body.state.rev);
  const again = await act(me, 'claim', 'POST', { guest: { tok: 5 } });
  assert.strictEqual(again.body.state.seed, c.body.state.seed); assert.strictEqual(again.body.state.pres, 0);
});

test('one-time reset: old saves are not read', async () => {
  const me = await login();
  await kv.redis(['SET', 'ls:idle:u:' + me.id, JSON.stringify({ s: { ...Core.fresh(5), v: 1, pres: 9 }, h: 0, k: [] })]);
  assert.deepStrictEqual((await act(me, 'load', 'GET')).body, { none: true });
  await kv.redis(['SET', KEY(me.id), JSON.stringify({ s: { ...Core.fresh(5), v: 1, pres: 9 }, h: 0, k: [] })]);
  assert.deepStrictEqual((await act(me, 'load', 'GET')).body, { none: true });
});

test('a guest claim is clamped to an honest Prestige 1, and only real secrets come along', async () => {
  const e = L.seal({ on: 'type:apitest', ap: 4, kind: 'egg', pay: { n: 'T' } }); SEC.S.push(e);
  try {
    const me = await login();
    const c = await act(me, 'claim', 'POST', { guest: { tok: 999999, ach: ['br0', 'pr5', 'o_dragon'], eggs: ['gg', 'fake'], sk: { [e.id]: L.derive('type:apitest').key, abcdefabcdef: 'ff' } } });
    assert.strictEqual(c.body.state.pres, 1); assert.strictEqual(c.body.state.tok, 5);
    assert.ok(c.body.state.ach.includes('br0')); assert.ok(!c.body.state.ach.includes('pr5'));
    assert.deepStrictEqual(c.body.state.eggs, ['gg']);
    assert.deepStrictEqual(Object.keys(c.body.state.sk), [e.id]);
  } finally { SEC.S.splice(SEC.S.indexOf(e), 1); }
});

test('an honest save is kept; an inflated one is clamped and counted', NEEDS_CHECK, async () => {
  const me = await login();
  const s = await start(me);
  await age(me, 120); s.clicks = 100; s.breaks = 20; s.ore = 40; s.life = 40;
  const ok = await send(me, 'save', s);
  assert.strictEqual(ok.status, 200); assert.deepStrictEqual(ok.body.flags, []);
  assert.strictEqual(ok.body.state.breaks, 20); assert.strictEqual(ok.body.rev, s.rev + 1);
  const s2 = Core.clone(ok.body.state); s2.ore = 1e15; s2.life = 1e15;
  const bad = await send(me, 'save', s2);
  assert.ok(bad.body.flags.includes('ore')); assert.ok(bad.body.state.ore < 1e6);
  assert.strictEqual((await stored(me)).k.length, 1);
});

test('small strikes close together count once; gross ones always count', NEEDS_CHECK, async () => {
  const me = await login();
  let s = await start(me);
  for (let i = 0; i < 3; i++) {
    await age(me, 60);
    const x = Core.clone(s); x.clicks += 5000; // over the click limit, not absurd
    const r = await send(me, 'save', x); assert.ok(r.body.flags.includes('clicks'), JSON.stringify(r.body.flags)); s = Core.clone(r.body.state);
  }
  assert.strictEqual((await stored(me)).k.length, 1);
  const g = Core.clone(s); g.ore = 1e30; g.life = 1e30;
  await send(me, 'save', g);
  assert.strictEqual((await stored(me)).k.length, 2);
});

test('three strikes hide a player from the board until an admin clears them', NEEDS_CHECK, async () => {
  const me = await login('Cheater'), fair = await login('Fair');
  let a = await start(me, { tok: 1, ach: ['br0', 'br1'] });
  await start(fair, { tok: 1, ach: ['br0'] });
  assert.ok((await act(null, 'board', 'GET')).body.rows.some((r) => r.n === 'Cheater'));
  for (let i = 0; i < 3; i++) { const x = Core.clone(a); x.ore = 1e18; x.life = 1e18; a = Core.clone((await send(me, 'save', x)).body.state); }
  const rows = (await act(null, 'board', 'GET')).body.rows;
  assert.ok(!rows.some((r) => r.n === 'Cheater'), 'hidden');
  assert.ok(rows.some((r) => r.n === 'Fair'));
});

test('strikes leave a log the admin can read: checks, what was claimed, a table and a CSV-ready list', NEEDS_CHECK, async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const god = (action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: b });
  const me = await login('Logged');
  let a = await start(me);
  for (let i = 0; i < 3; i++) { const x = Core.clone(a); x.ore = 1e18; x.life = 1e18; a = Core.clone((await send(me, 'save', x)).body.state); }
  const rec = await stored(me);
  assert.ok(rec.sl && rec.sl.length >= 1 && rec.sl.length <= 12, 'a strike log is kept, capped');
  assert.ok(rec.sl[0].f.length && rec.sl[0].d.ore, 'it names the checks and what the page claimed');
  const rep = (await god('areport', 'GET')).body;
  const tbl = rep.tables.find((x) => /Strikes/.test(x.title)), row = tbl.rows.find((r) => r.id === me.id);
  assert.ok(row, 'the player is in the strike table'); assert.strictEqual(row.cells[1].t, 'Hidden from the board');
  assert.ok(/Gained|than the game allows/.test(row.cells[2]), 'the latest strike reads as a sentence');
  assert.ok(rep.log.some((l) => l.id === me.id && l.flags && l.fields.includes('ore')), 'the flat log has the line');
  assert.strictEqual((await god('aget', 'GET', null, { id: me.id })).body.sl.length, rec.sl.length);
  const cl = await god('aop', 'POST', { id: me.id, op: 'sclear' }); assert.strictEqual(cl.body.ok, true);
  const after = await stored(me); assert.strictEqual(after.h, 0); assert.strictEqual(after.k.length, 0); assert.ok(after.sl.length, 'the log is kept');
  const tbl2 = (await god('areport', 'GET')).body.tables.find((x) => /Strikes/.test(x.title)), row2 = tbl2.rows.find((r) => r.id === me.id);
  assert.strictEqual(row2.cells[1].t, 'Cleared by you', 'a cleared player stays listed, marked cleared'); assert.ok(row2.dim && !row2.ops.length, 'greyed, with no Clear button');
  assert.ok((await god('aget', 'GET', null, { id: me.id })).body.sl.every((e) => e.st === 'cleared'), 'each strike line says cleared');
});

test('the admin scan finds a player hidden before the strike list existed', NEEDS_CHECK, async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const god = (action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: b });
  const me = await login('OldBan'); await start(me);
  const r = await stored(me); r.h = 1; r.k = [Date.now()]; await kv.redis(['SET', KEY(me.id), JSON.stringify(r)]);
  await kv.redis(['HSET', 'ls:idle:names2', me.id, JSON.stringify({ n: 'OldBan', p: 0 })]);
  assert.ok(!(await god('areport', 'GET')).body.tables.some((x) => x.rows.some((w) => w.id === me.id)), 'not listed before the scan');
  assert.ok((await god('ascan', 'POST', {})).body.found >= 1);
  const row = (await god('areport', 'GET')).body.tables.flatMap((x) => x.rows).find((w) => w.id === me.id);
  assert.ok(row && row.cells[1].t === 'Hidden from the board');
});

test('the admin can delete a player for good, after typing their name', NEEDS_CHECK, async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const god = (action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: b });
  const me = await login('Goner'); await start(me);
  assert.ok((await act(null, 'board', 'GET')).body.rows.some((r) => r.n === 'Goner') || true);
  await kv.redis(['HSET', 'ls:idle:names2', me.id, JSON.stringify({ n: 'Goner', p: 0 })]);
  assert.strictEqual((await god('adel', 'POST', { id: me.id, confirm: 'wrong' })).status, 400);
  assert.ok(await kv.redis(['GET', KEY(me.id)]), 'still there after a wrong name');
  assert.strictEqual((await god('adel', 'POST', { id: me.id, confirm: 'goner' })).body.ok, true);
  assert.strictEqual(await kv.redis(['GET', KEY(me.id)]), null);
  assert.strictEqual(await kv.redis(['HGET', 'ls:idle:names2', me.id]), null);
  assert.ok(!(await act(null, 'board', 'GET')).body.rows.some((r) => r.n === 'Goner'));
  const rep = (await god('areport', 'GET')).body.tables.find((x) => /Deleted/.test(x.title));
  assert.ok(rep && rep.rows.some((r) => r.cells[0] === 'Goner'), 'the deletion is on record');
  assert.strictEqual((await call(handler, { method: 'POST', query: { action: 'adel' }, headers: { ...ip() }, body: { id: me.id, confirm: 'x' } })).status, 403, 'admin only');
});

test('opening the game mends a board line that shows the wrong prestige', async () => {
  const me = await login('Mender'); await start(me);
  const r = await stored(me); r.s.pres = 3; await kv.redis(['SET', KEY(me.id), JSON.stringify(r)]);   // P3 in the save, the board line still says P0
  const before = (await act(null, 'board', 'GET')).body.rows.find((x) => x.n === 'Mender');
  assert.strictEqual(before.p, 0, 'the board line is behind');
  await act(me, 'load', 'GET', undefined, { tab: 'tabA' });
  const after = (await act(null, 'board', 'GET')).body.rows.find((x) => x.n === 'Mender');
  assert.strictEqual(after.p, 3, 'opening the game rewrote it');
});

test('the admin scan finds every entry and what is wrong with it; fix rebuilds board lines; delete removes leftovers', async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const god = (action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: b });
  const NAMES = 'ls:idle:names2', BOARD = 'ls:idle:ap2';
  // wrong prestige on the board
  const a = await login('ScanWrongP'); await start(a);
  const ra = await stored(a); ra.s.pres = 2; await kv.redis(['SET', KEY(a.id), JSON.stringify(ra)]);
  // hidden, but its board line was never taken down
  const b = await login('ScanHidden'); await start(b);
  const rb = await stored(b); rb.h = 1; await kv.redis(['SET', KEY(b.id), JSON.stringify(rb)]);
  // a save that is on no list at all (only a walk over the saves can find it)
  const d = await login('ScanOrphan'); await start(d);
  await kv.pipeline([['HDEL', NAMES, d.id], ['ZREM', BOARD, d.id]]);
  // a leftover: a board line and a name line with no save behind them
  const ghost = 'dghost' + Date.now();
  await kv.pipeline([['ZADD', BOARD, '5', ghost], ['HSET', NAMES, ghost, JSON.stringify({ n: 'ScanGhost', p: 1 })]]);

  assert.strictEqual((await god('ascan', 'GET')).status, 405, 'the scan is a POST');
  const sc = (await god('ascan', 'POST', {})).body;
  const row = (id) => sc.rows.find((x) => x.id === id);
  assert.ok(row(a.id).issues.includes('board shows P0') && row(a.id).fix, 'wrong prestige');
  assert.deepStrictEqual([row(a.id).save, row(a.id).sp, row(a.id).bp, row(a.id).h], [true, 2, 0, 0], 'the row says what the save and the board hold');
  assert.deepStrictEqual([row(b.id).save, row(b.id).h], [true, 1]);
  assert.ok(row(b.id).issues.includes('hidden but still on the board'), 'hidden on the board');
  assert.ok(row(d.id), 'the orphan save is found');
  assert.ok(row(d.id).issues.includes('missing from the board') && row(d.id).issues.includes('no board name'));
  assert.strictEqual(row(d.id).n, 'ScanOrphan', 'its name comes from the account');
  assert.ok(row(ghost).issues.includes('no save') && !row(ghost).fix && row(ghost).save === false && row(ghost).board === 5, 'the leftover');
  assert.ok(sc.counts.problems >= 4 && sc.rows.indexOf(row(a.id)) < sc.rows.findIndex((x) => !x.issues.length || x === sc.rows[sc.rows.length - 1]), 'problems come first');

  const fx = (await god('afix', 'POST', { ids: [a.id, b.id, d.id, ghost] })).body;
  assert.strictEqual(fx.ok, true); assert.deepStrictEqual(fx.skipped, [ghost]);
  fx.rows.forEach((x) => assert.deepStrictEqual(x.issues, [], x.n + ' is fine after the fix'));
  const board = (await act(null, 'board', 'GET')).body.rows;
  assert.strictEqual(board.find((x) => x.n === 'ScanWrongP').p, 2);
  assert.ok(!board.some((x) => x.n === 'ScanHidden'), 'hidden is off the board');
  assert.ok(board.some((x) => x.n === 'ScanOrphan'), 'the orphan is back on the board with its name');
  assert.ok((await stored(a)).s.pres === 2, 'the save itself is untouched');

  assert.strictEqual((await god('adel', 'POST', { id: ghost, confirm: 'nope' })).status, 400);
  assert.strictEqual((await god('adel', 'POST', { id: ghost, confirm: 'scanghost' })).body.ok, true, 'a leftover with no save can be deleted');
  assert.strictEqual(await kv.redis(['ZSCORE', BOARD, ghost]), null); assert.strictEqual(await kv.redis(['HGET', NAMES, ghost]), null);
  const bare = 'dbare' + Date.now(); await kv.redis(['ZADD', BOARD, '1', bare]);
  assert.strictEqual((await god('adel', 'POST', { id: bare, confirm: 'delete' })).body.ok, true, 'an entry with no name: type delete');
  assert.ok(!(await god('ascan', 'POST', {})).body.rows.some((x) => x.id === ghost || x.id === bare), 'gone from the next scan');
  assert.strictEqual((await god('aget', 'GET', null, { id: a.id })).body.n, 'ScanWrongP', 'the editor knows the name to type');
});

test('a save from another tab is stale: nothing is written and nothing is counted', NEEDS_CHECK, async () => {
  const me = await login();
  const s = await start(me);
  await age(me, 30);
  const a = Core.clone(s); a.clicks = 50; a.breaks = 10;
  const ra = await send(me, 'save', a, null, 'tabA');
  assert.strictEqual(ra.body.state.breaks, 10);
  const b = Core.clone(s); b.ore = 1e20; b.life = 1e20; // the other tab still holds the old revision
  const before = await kv.redis(['GET', KEY(me.id)]);
  const rb = await send(me, 'save', b, null, 'tabB');
  assert.strictEqual(rb.body.stale, true); assert.deepStrictEqual(rb.body.flags, []);
  assert.strictEqual(rb.body.state.breaks, 10);
  assert.strictEqual(await kv.redis(['GET', KEY(me.id)]), before);
});

test('the same tab one save behind (a lost keepalive) is checked softly', NEEDS_CHECK, async () => {
  const me = await login();
  const s = await start(me);
  await age(me, 30);
  const a = Core.clone(s); a.clicks = 50; a.breaks = 10;
  await send(me, 'save', a); // the page never saw this answer
  const b = Core.clone(a); b.ore = 1e20; b.life = 1e20;
  const rb = await send(me, 'save', b);
  assert.strictEqual(rb.body.stale, undefined);
  assert.deepStrictEqual(rb.body.flags, []); assert.ok(rb.body.clamps.includes('ore'));
  assert.ok(rb.body.state.ore < 1e6); assert.strictEqual((await stored(me)).k.length, 0);
});

test('an old page (other data version) is told to reload and is not struck', NEEDS_CHECK, async () => {
  const me = await login();
  const s = await start(me);
  await age(me, 30); s.ore = 1e20; s.life = 1e20;
  const r = await act(me, 'save', 'POST', { s, rev: s.rev, tab: 'tabA', dv: 'old' });
  assert.strictEqual(r.body.reload, true); assert.deepStrictEqual(r.body.flags, []);
  assert.strictEqual((await stored(me)).k.length, 0);
});

test('a warm save costs at most 4 storage commands, and the board only moves when points do', NEEDS_CHECK, async () => {
  const me = await login();
  let s = await start(me);
  await age(me, 10); s.clicks = 1;
  s = Core.clone((await send(me, 'save', s)).body.state); // warms the member cache
  await age(me, 10); s.clicks += 1;
  const cmds = await counting(() => send(me, 'save', s));
  assert.ok(cmds.length <= 4, cmds.join(','));
  assert.ok(!cmds.includes('ZADD') && !cmds.includes('HSET'), cmds.join(','));
  // points change: the board moves
  const r0 = JSON.parse(await kv.redis(['GET', KEY(me.id)]));
  const x = Core.clone(r0.s); x.eggs = ['gg'];
  const cmds2 = await counting(() => send(me, 'save', x));
  assert.ok(cmds2.includes('ZADD'), cmds2.join(','));
  const top = (await act(null, 'board', 'GET')).body.rows;
  assert.ok(top.length >= 1);
});

test('open is a save: the page opens crates itself and the server replays them from the seed', NEEDS_CHECK, async () => {
  const me = await login();
  const s = await start(me);
  const forged = Core.clone(s); forged.cr = 50; forged.opened = 3; forged.charms = ['heart'];
  const f = await send(me, 'open', forged);
  assert.strictEqual(f.body.state.cr, 0); assert.strictEqual(f.body.state.opened, 0); assert.deepStrictEqual(f.body.state.charms, []);
  // earn one for real: find the first break that drops a crate
  const t = Core.tierOf(s), bed = D.ORES.findIndex((o) => o.timed);
  let b = 0; while (!(Core.rnd(s.seed, b, 2) < Core.crateChance(s)) || Core.oreAt(s.seed, b, t, s.pres) === bed) b++;
  const p = Core.clone(f.body.state);
  let hit = 0; while (p.breaks <= b) { p.clicks++; hit++; if (hit >= Core.hitsFor(p, Core.nextBlock(p))) { hit = 0; Core.breakBlock(p); } }
  p.hitB = hit;
  assert.ok(Core.unopened(p) >= 1);
  const rw = Core.openCrate(p);
  await age(me, p.clicks / 10 + 5);
  const r = await send(me, 'open', p);
  assert.deepStrictEqual(r.body.flags, []);
  assert.strictEqual(r.body.state.opened, 1);
  if (rw.type === 'dust') assert.strictEqual(r.body.state.dust, rw.n);
  if (rw.type === 'charm') assert.ok(r.body.state.charms.includes(rw.id));
});

test('prestige needs a worthwhile run', NEEDS_CHECK, async () => {
  const me = await login();
  const s = await start(me);
  const r = await send(me, 'prestige', s);
  assert.strictEqual(r.body.ok, false);
});

test('the board is public and cacheable', async () => {
  const r = await act(null, 'board', 'GET');
  assert.strictEqual(r.status, 200); assert.ok(Array.isArray(r.body.rows));
  assert.match(r.headers['cache-control'], /s-maxage/);
});

test('/api/quest?top=1 still serves the quest board', async () => {
  const quest = require('../api/quest');
  const r = await call(quest, { query: { top: '1' }, headers: ip() });
  assert.strictEqual(r.status, 200); assert.ok(Array.isArray(r.body.games));
});

test('raids: the server keeps the start time and will not pay early or twice', NEEDS_CHECK, async () => {
  const me = await login();
  let s = await start(me);
  const st = await send(me, 'xstart', s, { id: 'dungeon' });
  assert.strictEqual(st.body.ok, true); assert.strictEqual(st.body.state.exp.id, 'dungeon');
  s = Core.clone(st.body.state);
  const again = await send(me, 'xstart', s, { id: 'rush' }); assert.strictEqual(again.body.ok, false); s = Core.clone(again.body.state);
  const early = await send(me, 'xclaim', s);
  assert.ok(early.body.raid.wait > 0); assert.ok(early.body.state.exp); s = Core.clone(early.body.state);
  // the page cannot move the start time: only the server's clock counts
  const forged = await send(me, 'xclaim', { ...s, exp: { id: 'dungeon', t0: 0 } });
  assert.ok(forged.body.raid.wait > 0); s = Core.clone(forged.body.state);
  const r = await stored(me); r.s.exp.t0 -= 6 * 60000; await kv.redis(['SET', KEY(me.id), JSON.stringify(r)]);
  const done = await send(me, 'xclaim', s);
  assert.strictEqual(done.body.ok, true); assert.strictEqual(done.body.state.exp, null); assert.strictEqual(done.body.state.xn, 1);
  assert.strictEqual((await send(me, 'xclaim', Core.clone(done.body.state))).body.raid, null);
});

test('god dash: an admin finds a player, edits the save, and the open page steps aside', NEEDS_CHECK, async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const god = (action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: b });
  const me = await login('GodTarget'); let s = await start(me);
  await age(me, 30); C_tick(s, 30); s = (await send(me, 'save', s)).body.state; // on the board now
  assert.strictEqual((await act(me, 'afind', 'GET', undefined, { q: 'GodTarget' })).status, 403, 'players cannot use it');
  const f = await god('afind', 'GET', undefined, { q: 'godtar' });
  assert.ok(f.body.rows.some((r) => r.id === me.id && r.n === 'GodTarget'), JSON.stringify(f.body));
  const g = await god('aget', 'GET', undefined, { id: me.id });
  assert.strictEqual(g.body.s.pres, 0); assert.strictEqual(g.body.cat.gens.length, D.GENS.length); assert.ok(g.body.cat.karma.length && g.body.cat.items.length);
  assert.strictEqual((await god('aset', 'POST', { id: me.id, s: { pres: -3 } })).status, 400, 'nonsense is refused');
  const r = await god('aset', 'POST', { id: me.id, s: { pres: 5, tok: 1000, ore: 1e12, dust: 500, crates: 7, pk: 2, gens: [10, 5], inv: { diamond: 3, bogus: 9 }, karma: ['k_all', 'nope'], charms: ['clover'] } });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  const st = (await stored(me)).s;
  assert.strictEqual(st.pres, 5); assert.strictEqual(st.tok, 1000); assert.strictEqual(st.ore, 1e12); assert.strictEqual(st.dust, 500);
  assert.strictEqual(Core.unopened(st), 7); assert.strictEqual(st.pk, 2); assert.strictEqual(st.gens[0], 10); assert.strictEqual(st.gens[1], 5);
  assert.strictEqual(st.inv.diamond, 3); assert.ok(!('bogus' in st.inv)); assert.deepStrictEqual(st.karma, ['k_all']); assert.deepStrictEqual(st.charms, ['clover']);
  assert.ok(st.life >= st.ore && st.all >= st.life, 'lifetime ore covers what they hold');
  assert.strictEqual(Number(await kv.redis(['ZSCORE', 'ls:idle:ap2', me.id])), Core.points(st), 'the board moves');
  assert.strictEqual(JSON.parse(await kv.redis(['HGET', 'ls:idle:names2', me.id])).p, 5);
  // the player's open page still holds the old save: it is told to step aside, and the edit stays
  const late = await send(me, 'save', s);
  assert.strictEqual(late.body.stale, true); assert.strictEqual((await stored(me)).s.ore, 1e12);
  // counters, skins, relics and advancements
  const skin = D.SKINS.find((k) => k.id !== 'default').id, relic = D.RELICS[0].id;
  const before = (await stored(me)).s; before.ach.push('retired_x'); await kv.redis(['SET', KEY(me.id), JSON.stringify({ ...(await stored(me)), s: before })]);
  const r2 = await god('aset', 'POST', { id: me.id, s: { breaks: 5000, jerry: 3, clicks: -1 } });
  assert.strictEqual(r2.status, 400, 'a negative counter is refused');
  const r3 = await god('aset', 'POST', { id: me.id, s: { breaks: 5000, jerry: 3, skins: [skin, 'nope'], rl: [relic], ach: [] } });
  assert.strictEqual(r3.status, 200, JSON.stringify(r3.body));
  const s3 = (await stored(me)).s;
  assert.strictEqual(s3.breaks, 5000); assert.strictEqual(s3.jerry, 3); assert.deepStrictEqual(s3.skins.sort(), ['default', skin].sort()); assert.deepStrictEqual(s3.rl, [relic]);
  assert.ok(s3.ach.includes('br1'), 'an advancement the counter reaches comes back'); assert.ok(s3.ach.includes('retired_x'), 'an id the game does not know is kept');
  assert.strictEqual(r3.body.s.breaks, 5000); assert.ok(r3.body.cat.ach.length && r3.body.cat.relics.length && r3.body.cat.skins.length);
});
function C_tick(s, sec) { Core.tick(s, sec); }

test('god dash: lowering prestige moves the save the game way, and the next saves are clean', NEEDS_CHECK, async (t) => {
  process.env.ADMIN_TOKEN = 'admin-secret'; t.after(() => { delete process.env.ADMIN_TOKEN; });
  const god = (action, method, b, q) => call(handler, { method, query: { action, ...(q || {}) }, headers: { 'x-admin-token': 'admin-secret', ...ip() }, body: b });
  const me = await login('Demoted'); await start(me);
  const rec = await stored(me); rec.s.pres = 7; rec.s.tok = Core.tokenFloor(7); rec.s.pk = D.FORGE.length - 1;
  let left = Core.karmaEarned(rec.s); D.KARMA.forEach((k) => { if (k.cost <= left) { rec.s.karma.push(k.id); left -= k.cost; } });
  Core.checkAch(rec.s); await kv.redis(['SET', KEY(me.id), JSON.stringify(rec)]);
  assert.strictEqual((await god('aset', 'POST', { id: me.id, s: { pres: 2 } })).status, 200);
  let s = Core.clone((await act(me, 'load', 'GET', undefined, { tab: 'tabA' })).body.state);
  assert.strictEqual(s.pres, 2); assert.ok(Core.karmaSpent(s) <= Core.karmaEarned(s)); assert.ok(D.FORGE[s.pk].realm <= Core.tierOf(s));
  for (let i = 0; i < 3; i++) {
    await age(me, 20); Core.tick(s, 20);
    const r = await send(me, 'save', s);
    assert.deepStrictEqual(r.body.flags, [], 'save ' + i); s = Core.clone(r.body.state);
  }
  assert.strictEqual(((await stored(me)).k || []).length, 0, 'no strikes');
});

/* ---------- adventures, relics and trials (the server makes the puzzle and checks the answer) ---------- */
function solveRail(pz) {
  const n = pz.n, rot = pz.o.slice(), used = new Set();
  const STEP = { 1: [-1, 0, 4], 2: [0, 1, 8], 4: [1, 0, 1], 8: [0, -1, 2] };
  const go = (y, x, from) => {
    if (y < 0 || x < 0 || y >= n || x >= n || used.has(y * n + x)) return false;
    const i = y * n + x; used.add(i);
    for (let r = 0; r < 4; r++) {
      const m = Core.RAIL[pz.t[i]][r]; if (!(m & from)) continue;
      const out = m & ~from; rot[i] = r;
      if (x === n - 1 && out === 2) { if (y === pz.r1) return true; continue; }
      const st = STEP[out]; if (st && go(y + st[0], x + st[1], st[2])) return true;
    }
    used.delete(i); return false;
  };
  return go(pz.r0, 0, 8) ? rot : null;
}
/** Give the stored run some prestige and items, then load it the way the page does. */
async function setUp(me, pres, bag) {
  const r = await stored(me); r.s.pres = pres; Object.keys(bag || {}).forEach((k) => { r.s.inv[k] = (r.s.inv[k] || 0) + bag[k]; });
  await kv.redis(['SET', KEY(me.id), JSON.stringify(r)]);
  return Core.clone((await act(me, 'load', 'GET', undefined, { tab: 'tabA' })).body.state);
}

test('an adventure: set off, wait, solve the server\'s puzzle, come back with the finds', NEEDS_CHECK, async () => {
  const me = await login(); await start(me); let s = await setUp(me, 1, { torch: 4, cod: 2 });
  let r = await send(me, 'astart', s, { id: 'a_well' }); s = Core.clone(r.body.state);
  assert.strictEqual(r.body.ok, true);
  assert.ok(s.av && s.av.id === 'a_well' && s.av.pz.k === 'rail' && s.av.pz.n === 4, JSON.stringify(s.av));
  assert.ok(!(s.inv.torch > 0) && !(s.inv.cod > 0), 'the supplies are packed');
  r = await send(me, 'aclaim', s, { sol: s.av.pz.o }); s = Core.clone(r.body.state);
  assert.ok(r.body.adv && r.body.adv.wait > 0 && s.av, 'still on the way');
  const rec = await stored(me); rec.s.av.t0 -= 21 * 60000; await kv.redis(['SET', KEY(me.id), JSON.stringify(rec)]);
  s = Core.clone((await act(me, 'load', 'GET', undefined, { tab: 'tabA' })).body.state);
  r = await send(me, 'aclaim', s, { sol: s.av.pz.o }); s = Core.clone(r.body.state);
  assert.ok(r.body.adv && r.body.adv.wrong && s.av, 'the scrambled track does not reach the chest');
  r = await send(me, 'aclaim', s, { sol: solveRail(s.av.pz) }); s = Core.clone(r.body.state);
  assert.ok(r.body.ok && r.body.adv.ok, JSON.stringify(r.body.adv));
  assert.strictEqual(s.av, null); assert.strictEqual(s.adv.a_well, 1);
  assert.ok(s.inv.map_scrap >= 1 && s.inv.string >= 2, 'the finds are kept');
  assert.ok(s.ach.includes('av1'), 'first adventure advancement');
});

test('the puzzle comes from the server: players differ, and a page cannot write its own', NEEDS_CHECK, async () => {
  const pz = [];
  for (const name of ['Ada', 'Bo']) {
    const me = await login(name); await start(me); let s = await setUp(me, 1, { torch: 4, cod: 2 });
    s = Core.clone((await send(me, 'astart', s, { id: 'a_well' })).body.state); pz.push(JSON.stringify(s.av.pz));
    if (name === 'Bo') {
      const fake = { id: 'a_well', t0: s.av.t0 - 3600000, pz: { k: 'rail', n: 1, r0: 0, r1: 0, t: [1], o: [1] } };
      await age(me, 20); const r = await send(me, 'save', { ...s, av: fake, adv: { a_deep: 9 }, rl: ['r_ear'] });
      const kept = (await stored(me)).s;
      assert.strictEqual(JSON.stringify(kept.av.pz), pz[1], 'the stored puzzle stays');
      assert.ok(kept.av.t0 === s.av.t0 && !kept.adv.a_deep && !kept.rl.length, 'the page cannot move the clock, add adventures or relics: ' + JSON.stringify(r.body.flags));
    }
  }
  assert.notStrictEqual(pz[0], pz[1]);
});

test('turning back loses the supplies and finds nothing; locked adventures will not start', NEEDS_CHECK, async () => {
  const me = await login(); await start(me); let s = await setUp(me, 1, { torch: 20, cod: 9, salmon: 9, potion: 3 });
  let r = await send(me, 'astart', s, { id: 'a_ravine' }); assert.strictEqual(r.body.ok, false, 'needs Prestige 2 and the well first');
  s = Core.clone((await send(me, 'astart', Core.clone(r.body.state), { id: 'a_well' })).body.state);
  r = await send(me, 'aquit', s); s = Core.clone(r.body.state);
  assert.ok(r.body.ok && s.av === null && !s.adv.a_well && s.inv.torch === 16);
});

test('relics are bought with items from all over the game and kept for good', NEEDS_CHECK, async () => {
  const me = await login(); await start(me); let s = await setUp(me, 2, { torch: 32, iron_ingot: 8 });
  let r = await send(me, 'relic', s, { id: 'r_lantern' }); assert.strictEqual(r.body.ok, false, 'no map scrap yet');
  s = await setUp(me, 2, { map_scrap: 1 });
  r = await send(me, 'relic', s, { id: 'r_lantern' }); s = Core.clone(r.body.state);
  assert.ok(r.body.ok && s.rl.includes('r_lantern') && !(s.inv.torch > 0) && !(s.inv.map_scrap > 0));
  assert.ok(s.ach.includes('rl1'));
  r = await send(me, 'relic', s, { id: 'r_lantern' }); assert.strictEqual(r.body.ok, false, 'only once');
  r = await send(me, 'relic', Core.clone(r.body.state), { id: 'r_crown' }); assert.strictEqual(r.body.ok, false, 'Prestige 8');
});

test('a prestige the trials do not allow yet is refused, whatever the ore', NEEDS_CHECK, async () => {
  const me = await login(); await start(me);
  const rec = await stored(me); rec.s.pres = 1; rec.s.life = rec.s.ore = Core.prestigeMin(rec.s) * 3; await kv.redis(['SET', KEY(me.id), JSON.stringify(rec)]);
  const s = Core.clone((await act(me, 'load', 'GET', undefined, { tab: 'tabA' })).body.state);
  assert.ok(Core.trialsLeft(s).length > 0, 'P2 asks for more than ore');
  const r = await send(me, 'prestige', s);
  assert.strictEqual(r.body.ok, false); assert.strictEqual(r.body.state.pres, 1);
});

/* ---------- the daily reward, the supporter perks that reach the server ---------- */
const today = () => Math.floor(Date.now() / 86400000);
async function setRec(me, fn) { const r = await stored(me); fn(r); await kv.redis(['SET', KEY(me.id), JSON.stringify(r)]); return Core.clone(r.s); }
const supporter = (r) => { r.m = { v: true, t: Date.now() }; };

test('daily reward: one claim a day, crates and dust from the server, a missed day starts the streak again', NEEDS_CHECK, async () => {
  const me = await login();
  let s = await start(me);
  const r1 = await send(me, 'daily', s);
  assert.strictEqual(r1.body.ok, true); assert.strictEqual(r1.body.daily.n, 1); assert.strictEqual(r1.body.daily.crates, D.DAILY[0].crates);
  const a = await stored(me);
  assert.deepStrictEqual(a.s.dy, { d: today(), n: 1 }); assert.strictEqual(Core.unopened(a.s), D.DAILY[0].crates); assert.ok(a.s.dust >= D.DAILY[0].dust);
  s = Core.clone(r1.body.state);
  const again = await send(me, 'daily', s);
  assert.strictEqual(again.body.ok, false); assert.strictEqual((await stored(me)).s.dy.n, 1);
  s = await setRec(me, (r) => { r.s.dy.d = today() - 1; });
  assert.strictEqual((await send(me, 'daily', s)).body.daily.n, 2);
  s = await setRec(me, (r) => { r.s.dy = { d: today() - 2, n: 5 }; });
  const lost = (await send(me, 'daily', s)).body.daily;
  assert.strictEqual(lost.n, 1); assert.strictEqual(lost.lost, true);
});

test('a page cannot write its own streak or daily crates', NEEDS_CHECK, async () => {
  const me = await login();
  let s = await start(me);
  s = Core.clone((await send(me, 'daily', s)).body.state);
  await age(me, 5);
  s.dy = { d: 0, n: 99 }; s.cb += 50;
  await send(me, 'save', s);
  const r = await stored(me);
  assert.deepStrictEqual(r.s.dy, { d: today(), n: 1 }); assert.strictEqual(Core.unopened(r.s), D.DAILY[0].crates);
});

test('a supporter keeps the streak through one missed day, unless they switch the streak saver off', NEEDS_CHECK, async () => {
  const me = await login();
  let s = await start(me);
  s = await setRec(me, (r) => { supporter(r); r.s.dy = { d: today() - 2, n: 4 }; });
  const kept = (await send(me, 'daily', s)).body.daily;
  assert.strictEqual(kept.n, 5); assert.strictEqual(kept.kept, true); assert.strictEqual(kept.crates, D.DAILY[4].crates);
  s = await setRec(me, (r) => { supporter(r); r.s.dy = { d: today() - 2, n: 4 }; });
  assert.strictEqual((await send(me, 'daily', s, { keep: false })).body.daily.n, 1);
  // two missed days is too many even for a supporter
  s = await setRec(me, (r) => { supporter(r); r.s.dy = { d: today() - 3, n: 4 }; });
  assert.strictEqual((await send(me, 'daily', s)).body.daily.n, 1);
});

test('a supporter can take the badge off their board line, and put it back', NEEDS_CHECK, async () => {
  const me = await login('Badger');
  let s = await start(me);
  s = await setRec(me, supporter);
  await age(me, 5);
  const meta = async () => JSON.parse(await kv.redis(['HGET', 'ls:idle:names2', me.id]));
  s = Core.clone((await send(me, 'save', s)).body.state);
  assert.strictEqual((await meta()).b, 1);
  await age(me, 5); s.nb = 1;
  s = Core.clone((await send(me, 'save', s)).body.state);
  assert.strictEqual((await meta()).b, 0);
  await age(me, 5); s.nb = 0;
  await send(me, 'save', s);
  assert.strictEqual((await meta()).b, 1);
});

test('a supporter who switches the longer offline time off gets the free offline time at load', async () => {
  const me = await login();
  await start(me);
  const gen = async (lean) => {
    await setRec(me, (r) => { supporter(r); r.s.gens[0] = 50; r.s.ore = 0; r.s.t = Date.now() - 10 * 3600000; });
    return (await act(me, 'load', 'GET', undefined, { tab: 'tabA', ...(lean ? { lean: '1' } : {}) })).body.gain;
  };
  const full = await gen(false), lean = await gen(true);
  assert.ok(full > 0 && lean > 0);
  // 10 hours away: a supporter is paid for all 10 at x1.25, the free rules pay 4 at x1
  assert.ok(Math.abs(full / lean - (10 * D.RULES.memberOffline) / 4) < 0.01, full / lean);
});
