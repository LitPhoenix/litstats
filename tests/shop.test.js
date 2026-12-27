// The shop file (img/cosmetics/shop.json), the admin page's Shop tab (api/_lib/shopedit.js) and saving to GitHub.
'use strict';
const { call, mockFetch } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const S = require('../api/_lib/shop');
const SE = require('../api/_lib/shopedit');
const C = require('../api/_lib/cosmetics');

const ROOT = path.join(__dirname, '..');
const current = () => JSON.parse(fs.readFileSync(path.join(ROOT, S.PATH), 'utf8'));
const ctx = (extra = {}) => ({ taken: C.reservedIds(), owners: {}, now: Date.parse('2027-03-10T12:00:00Z'), ...extra });
/** A PNG header with the given size (enough for the checks, which only read the header). */
function png(w, h) {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8); b.write('IHDR', 12, 'ascii'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  b[24] = 8; b[25] = 6;
  return 'data:image/png;base64,' + b.toString('base64');
}
const refused = (fn, re) => assert.throws(fn, (e) => e.status === 400 && re.test(e.message), `expected a refusal matching ${re}`);

test('the shop file is valid, formatted, and every picture it names exists', () => {
  const data = current();
  assert.deepEqual(SE.problems(data, C.reservedIds()), []);
  assert.equal(SE.format(data), fs.readFileSync(path.join(ROOT, S.PATH), 'utf8').replace(/\r\n/g, '\n'), 'saved the way the admin page writes it');
  const built = S.build(data);
  for (const it of [...built.badges, ...built.plates]) for (const f of [it.art, it.card].filter(Boolean)) {
    assert.ok(fs.existsSync(path.join(ROOT, f.split('?')[0])), `${it.id}: ${f} exists`);
  }
  for (const it of built.plates) assert.match(it.color, /^#[0-9a-f]{6}$/, `${it.id} has a colour`);
});

test('the shop file becomes the catalog: default prices, own prices, bundles', () => {
  const built = S.build(current());
  const find = (id) => C.ITEM[id];
  assert.equal(find('ic-sakura').price, built.prices.badge);
  assert.equal(find('rx-sakura').price, built.prices.plate);
  assert.equal(find('set-sakura').price, built.prices.set);
  assert.equal(find('set-checkmate').price, 999, 'a bundle with its own price');
  assert.deepEqual(find('set-checkmate').bundle, ['ic-knight', 'ic-king', 'ic-rook', 'rx-checkmate']);
  assert.equal(S.build({ badges: [{ id: 'ic-x', name: 'X', art: 'img/badges/axolotl.png' }] }).badges[0].art, 'img/badges/axolotl.png', 'an item can point at art elsewhere');
  assert.equal(find('rx-storm').card, 'img/cosmetics/plates/storm-card.png');
  assert.deepEqual(C.badgeDefs()['rx-storm'], ['Storm', 'img/cosmetics/plates/storm.png', 'Nameplate', '#6f9fe8', 'img/cosmetics/plates/storm-card.png'], 'pages get a nameplate\'s colour and art with the map');
});

test('adding a badge: its picture and one new line in the shop file', () => {
  const r = SE.apply(current(), { kind: 'badge', item: { name: 'Frog Prince', price: '' }, art: png(16, 16) }, ctx());
  assert.equal(r.id, 'ic-frog-prince');
  assert.equal(r.message, 'Shop: add the Frog Prince badge');
  const pic = r.files.find((f) => f.path === 'img/cosmetics/badges/ic-frog-prince.png');
  assert.ok(Buffer.isBuffer(pic.content));
  const it = r.data.badges.at(-1);
  assert.equal(it.name, 'Frog Prince');
  assert.match(it.art, /^img\/cosmetics\/badges\/ic-frog-prince\.png\?v=[0-9a-f]{8}$/, 'versioned, so a new picture is never served from an old cache');
  assert.equal(it.price, undefined, 'no price = the default price');
  const text = r.files.find((f) => f.path === S.PATH).content;
  assert.equal(text.split('\n').length, SE.format(current()).split('\n').length + 1, 'one new line');
  assert.equal(S.build(r.data).badges.at(-1).price, 299);
});

test('adding a nameplate needs both pictures and a colour', () => {
  const item = { name: 'Lava Lake', desc: 'Bubbling lava.', color: '#FF5500', price: '5.49' };
  refused(() => SE.apply(current(), { kind: 'nameplate', item, art: png(640, 112) }, ctx()), /profile picture/);
  refused(() => SE.apply(current(), { kind: 'nameplate', item: { ...item, color: 'red' }, art: png(640, 112), card: png(512, 224) }, ctx()), /colour/);
  const r = SE.apply(current(), { kind: 'nameplate', item, art: png(640, 112), card: png(512, 224) }, ctx());
  const it = r.data.nameplates.at(-1);
  assert.equal(it.id, 'rx-lava-lake');
  assert.equal(it.color, '#ff5500');
  assert.equal(it.price, 5.49);
  assert.deepEqual(r.files.map((f) => f.path).sort(), ['img/cosmetics/plates/lava-lake-card.png', 'img/cosmetics/plates/lava-lake.png', S.PATH].sort());
});

test('editing keeps the id and the old picture unless a new one is sent', () => {
  const r = SE.apply(current(), { kind: 'badge', item: { id: 'ic-moon', name: 'Crescent Moon', price: '3.49' } }, ctx());
  assert.equal(r.id, 'ic-moon');
  const it = r.data.badges.find((x) => x.id === 'ic-moon');
  assert.equal(it.name, 'Crescent Moon');
  assert.equal(it.price, 3.49);
  assert.equal(it.art, undefined, 'still the usual picture path');
  assert.deepEqual(r.files.map((f) => f.path), [S.PATH]);
  assert.equal(r.message, 'Shop: update the Crescent Moon badge');
});

test('mistakes are refused with a message a person can act on', () => {
  const data = current();
  refused(() => SE.apply(data, { kind: 'badge', item: { name: 'Sakura' }, art: png(16, 16) }, ctx()), /already a badge called "Sakura"/);
  refused(() => SE.apply(data, { kind: 'nameplate', item: { name: 'Phoenix', color: '#ffffff' }, art: png(640, 112), card: png(512, 224) }, ctx()), /already a nameplate/);
  refused(() => SE.apply(data, { kind: 'badge', item: { name: 'Frog' } }, ctx()), /Add a picture/);
  refused(() => SE.apply(data, { kind: 'badge', item: { name: 'Frog' }, art: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==' }, ctx()), /PNG/);
  refused(() => SE.apply(data, { kind: 'badge', item: { name: 'Frog' }, art: png(16, 20) }, ctx()), /square/);
  refused(() => SE.apply(data, { kind: 'badge', item: { name: 'Frog', price: 'cheap' }, art: png(16, 16) }, ctx()), /like 2\.99/);
  refused(() => SE.apply(data, { kind: 'badge', item: { name: 'Frog', price: '150' }, art: png(16, 16) }, ctx()), /between/);
  refused(() => SE.apply(data, { kind: 'badge', item: { name: '<b>Frog</b>' }, art: png(16, 16) }, ctx()), /can't contain/);
  refused(() => SE.apply(data, { kind: 'badge', item: { name: 'Frog', from: '2027-05-01', until: '2027-04-01' }, art: png(16, 16) }, ctx()), /leaves the shop before it comes out/);
  refused(() => SE.apply(data, { kind: 'bundle', item: { name: 'Two badges', items: ['ic-star', 'ic-gem'] } }, ctx()), /exactly one nameplate/);
  refused(() => SE.apply(data, { kind: 'bundle', item: { name: 'Pricey', items: ['ic-star', 'rx-storm'], price: '9.99' } }, ctx()), /more than its items bought one by one \(\$7\.98\)/);
  refused(() => SE.apply(data, { op: 'prices', prices: { badge: '2.99', nameplate: '4.99', bundle: '8.99' } }, ctx()), /bundle "Cyberpunk set" costs \$8\.99/);
});

test('taking an item out of the shop keeps it for owners; deleting is only for items nobody owns', () => {
  const now = Date.parse('2027-03-10T12:00:00Z');
  const hidden = SE.apply(current(), { op: 'hide', kind: 'nameplate', id: 'rx-storm' }, ctx());
  const storm = S.build(hidden.data).plates.find((x) => x.id === 'rx-storm');
  assert.equal(storm.until, '2027-03-09');
  assert.equal(C.forSale(storm, now), false, 'gone from the shop at once');
  assert.ok(hidden.data.nameplates.some((x) => x.id === 'rx-storm'), 'still defined, so owners keep it');
  const back = SE.apply(hidden.data, { op: 'show', kind: 'nameplate', id: 'rx-storm' }, ctx());
  assert.equal(back.data.nameplates.find((x) => x.id === 'rx-storm').until, undefined);

  refused(() => SE.apply(current(), { op: 'delete', kind: 'badge', id: 'ic-star' }, ctx({ owners: { 'ic-star': 3 } })), /3 players own the Star badge/);
  refused(() => SE.apply(current(), { op: 'delete', kind: 'badge', id: 'ic-sakura' }, ctx()), /part of the Sakura set/);
  const added = SE.apply(current(), { kind: 'badge', item: { name: 'Frog' }, art: png(16, 16) }, ctx());
  const gone = SE.apply(added.data, { op: 'delete', kind: 'badge', id: 'ic-frog' }, ctx());
  assert.ok(!gone.data.badges.some((x) => x.id === 'ic-frog'));
  assert.deepEqual(gone.files.filter((f) => f.content === null).map((f) => f.path), ['img/cosmetics/badges/ic-frog.png'], 'its picture goes too');
  const axo = SE.apply(current(), { op: 'delete', kind: 'badge', id: 'ic-axolotl' }, ctx());
  assert.deepEqual(axo.files.filter((f) => f.content === null).map((f) => f.path), ['img/cosmetics/badges/ic-axolotl.png'], 'shared art in img/badges is never deleted');
});

test('reordering a list changes the shop order only, and only if nothing was added meanwhile', () => {
  const ids = current().badges.map((x) => x.id);
  const swapped = [ids[1], ids[0], ...ids.slice(2)];
  const r = SE.apply(current(), { op: 'order', kind: 'badge', ids: swapped }, ctx());
  assert.deepEqual(r.data.badges.map((x) => x.id), swapped);
  assert.deepEqual(r.data.badges[0], current().badges[1], 'items unchanged');
  assert.equal(r.message, 'Shop: reorder the badges');
  assert.equal(SE.apply(current(), { op: 'order', kind: 'badge', ids }, ctx()).unchanged, true, 'same order: nothing to save');
  refused(() => SE.apply(current(), { op: 'order', kind: 'badge', ids: ids.slice(1) }, ctx()), /changed meanwhile/);
});

// ---------------- saving to GitHub ----------------
function fakeGitHub(t, { failFirstPatch = false, status } = {}) {
  const shop = fs.readFileSync(path.join(ROOT, S.PATH));
  const seen = { patches: [], commits: [], trees: [], heads: 0 };
  const json = (j, s = 200) => ({ status: s, json: j });
  mockFetch(t, [[/^https:\/\/api\.github\.com\/repos\/LitPhoenix\/litstats\//, (url, init) => {
    const m = init.method, u = url.replace(/^https:\/\/api\.github\.com\/repos\/LitPhoenix\/litstats/, ''), body = init.body ? JSON.parse(init.body) : null;
    assert.equal(init.headers.Authorization, 'Bearer test-token');
    if (status) return json({ message: 'nope' }, status);
    if (m === 'GET' && u === '/git/ref/heads/main') return json({ object: { sha: 'head' + ++seen.heads } });
    if (m === 'GET' && u.startsWith('/git/commits/')) return json({ tree: { sha: 'tree-of-' + u.split('/').pop() } });
    if (m === 'GET' && u.startsWith('/contents/img/cosmetics/shop.json')) return json({ content: shop.toString('base64') });
    if (m === 'GET' && u.startsWith('/contents/')) return json({ message: 'Not Found' }, 404);
    if (m === 'POST' && u === '/git/blobs') return json({ sha: 'blob' + body.content.length });
    if (m === 'POST' && u === '/git/trees') { seen.trees.push(body); return json({ sha: 'newtree' }); }
    if (m === 'POST' && u === '/git/commits') { seen.commits.push(body); return json({ sha: 'commit' + seen.commits.length }); }
    if (m === 'PATCH' && u === '/git/refs/heads/main') { seen.patches.push(body); return failFirstPatch && seen.patches.length === 1 ? json({ message: 'Update is not a fast forward' }, 422) : json({}); }
    throw new Error('unexpected GitHub call ' + m + ' ' + u);
  }]]);
  return seen;
}
const withToken = (t) => { process.env.GITHUB_TOKEN = 'test-token'; t.after(() => { delete process.env.GITHUB_TOKEN; }); };

test('a shop change is one GitHub commit with the file and its picture', async (t) => {
  withToken(t);
  const seen = fakeGitHub(t);
  const G = require('../api/_lib/github');
  assert.equal(G.mode(), 'github');
  const out = await G.save(async (read) => SE.apply(JSON.parse(await read(S.PATH)), { kind: 'badge', item: { name: 'Frog' }, art: png(16, 16) }, ctx()));
  assert.equal(out.where, 'github');
  assert.equal(seen.commits.length, 1);
  assert.equal(seen.commits[0].message, 'Shop: add the Frog badge');
  assert.deepEqual(seen.commits[0].parents, ['head1']);
  assert.equal(seen.trees[0].base_tree, 'tree-of-head1');
  assert.deepEqual(seen.trees[0].tree.map((x) => x.path).sort(), ['img/cosmetics/badges/ic-frog.png', S.PATH].sort());
  assert.deepEqual(seen.patches, [{ sha: 'commit1', force: false }], 'never a force push');
});

test('if main moved on meanwhile, the change is made again on top of it', async (t) => {
  withToken(t);
  const seen = fakeGitHub(t, { failFirstPatch: true });
  let builds = 0;
  const out = await require('../api/_lib/github').save(async (read) => { builds++; return SE.apply(JSON.parse(await read(S.PATH)), { kind: 'badge', item: { id: 'ic-king', name: 'King of Kings' } }, ctx()); });
  assert.equal(builds, 2);
  assert.deepEqual(seen.commits.map((c) => c.parents[0]), ['head1', 'head2']);
  assert.equal(out.commit, 'commit2');
});

test('a bad token gets a plain message', async (t) => {
  withToken(t);
  fakeGitHub(t, { status: 401 });
  await assert.rejects(require('../api/_lib/github').save(async () => ({ files: [], message: '' })), /token\. It may have expired/);
});

test('the admin Shop tab: reads the shop, refuses mistakes, and is admin only', async (t) => {
  withToken(t);
  fakeGitHub(t);
  process.env.ADMIN_TOKEN = 'admin-secret';
  t.after(() => { delete process.env.ADMIN_TOKEN; });
  const admin = require('../api/admin');
  const headers = { 'x-admin-token': 'admin-secret' };
  assert.equal((await call(admin, { query: { action: 'shop' } })).status, 401);
  const got = await call(admin, { query: { action: 'shop' }, headers });
  assert.equal(got.status, 200);
  assert.equal(got.body.mode, 'github');
  assert.ok(got.body.shop.badges.some((x) => x.id === 'ic-sakura'));
  assert.deepEqual(got.body.keepCap, { 1: 398, 2: 599 });
  const bad = await call(admin, { method: 'POST', headers, body: { action: 'shopsave', change: { kind: 'badge', item: { name: 'Sakura' }, art: png(16, 16) } } });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /already a badge/);
  const ok = await call(admin, { method: 'POST', headers, body: { action: 'shopsave', change: { kind: 'badge', item: { name: 'Frog' }, art: png(16, 16) } } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.id, 'ic-frog');
  assert.ok(ok.body.shop.badges.some((x) => x.id === 'ic-frog'));
});

test('the saved badge art matches the art script, so rebuilding never changes it (hand-drawn badges included)', () => {
  const fs = require('node:fs'), path = require('node:path');
  const { readPng, png: write } = require('../scripts/art/raster'), art = require('../scripts/art/sprites');
  for (const b of S.build(current()).badges.filter((x) => art[x.id] && !x.art.includes('?'))) {
    const saved = readPng(fs.readFileSync(path.join(__dirname, '..', b.art)));
    assert.deepEqual([...saved.d], [...art[b.id].d], b.id);
    assert.deepEqual([...readPng(write(saved)).d], [...saved.d], b.id + ' survives a save');
  }
  assert.ok(art.HAND.includes('ic-crown'), 'redrawn by hand: build.js must not write over it');
});

test('a badge taken out of the shop stays with its owners but is not sold to anyone new', () => {
  const queen = C.itemOf('ic-queen');
  assert.equal(C.forSale(queen, Date.parse('2027-01-05')), false);
  const rec = { uuid: 'x', sup: {}, own: new Set(['ic-queen']), eq: { b: 'ic-queen' }, aw: [] };
  assert.deepEqual(C.resolveLook(rec).b, ['ic-queen']);
});

test('every badge has a filter group, every item in a bundle is on sale, and one welcome pack exists', () => {
  const data = current();
  for (const b of data.badges) assert.ok(['animals', 'royal', 'nature', 'style'].includes(b.group), b.id);
  for (const s of data.bundles.filter((x) => C.forSale(C.ITEM[x.id]))) for (const id of s.items) assert.ok(C.forSale(C.ITEM[id]), `${s.id}: ${id}`);
  assert.equal(data.bundles.filter((s) => s.starter).length, 1);
});
