// The admin page's Achievements tab (api/_lib/achedit.js): progress bars and text kept in assets/js/achievement-data.js.
'use strict';
const { call, mockFetch } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AE = require('../api/_lib/achedit');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const current = () => AE.parse(read(AE.PATH));
const page = () => read(AE.PAGE);
const refused = (fn, re) => assert.throws(fn, (e) => e.status === 400 && re.test(e.message), `expected a refusal matching ${re}`);
const bar = { parts: [{ path: 'rawStats.Pit.profile.renown' }], target: 100, unit: 'renown' };

test('the data file is valid, saved the way the admin page writes it, and ap.html loads it at its current version', () => {
  const data = current();
  assert.deepEqual(AE.problems(data), []);
  assert.equal(AE.format(data), read(AE.PATH));
  const v = crypto.createHash('sha1').update(read(AE.PATH)).digest('hex').slice(0, 8);
  assert.match(page(), new RegExp(`assets/js/achievement-data\\.js\\?v=${v}"`), 'same hash as scripts/stamp.js');
  assert.ok(page().indexOf('achievement-data.js') < page().indexOf('cabinet.js'), 'loaded before cabinet.js');
});

test('adding, changing and deleting an entry', () => {
  const add = AE.apply({ entries: [] }, { op: 'save', entry: { game: 'Pit', title: 'Big Time', tip: '  Buy   everything ', bar } }, page());
  assert.equal(add.message, 'Achievements: add Big Time');
  assert.deepEqual(add.data.entries, [{ game: 'Pit', title: 'Big Time', desc: undefined, tip: 'Buy everything', secret: undefined, bar }]);
  assert.deepEqual(add.files.map((f) => f.path), [AE.PATH, AE.PAGE]);
  assert.equal(AE.parse(add.files[0].content).entries[0].tip, 'Buy everything');
  const v = crypto.createHash('sha1').update(add.files[0].content).digest('hex').slice(0, 8);
  assert.match(add.files[1].content, new RegExp(`achievement-data\\.js\\?v=${v}"`), 'ap.html points at the new version');
  assert.equal(add.files[1].content.length, page().length, 'only the version changes in ap.html');

  const was = { game: 'Pit', title: 'Big Time' };
  const edit = AE.apply(add.data, { op: 'save', was, entry: { game: 'Pit', title: 'Big Time', secret: true } }, page());
  assert.equal(edit.message, 'Achievements: update Big Time');
  assert.deepEqual(edit.data.entries.map((e) => [e.title, !!e.bar, e.secret]), [['Big Time', false, true]]);

  const del = AE.apply(edit.data, { op: 'delete', ...was }, page());
  assert.deepEqual(del.data.entries, []);
  assert.equal(del.files[0].content, read(AE.PATH), 'back to the empty file');
});

test('mistakes are refused with a message a person can act on', () => {
  const save = (entry, data = { entries: [] }) => () => AE.apply(data, { op: 'save', entry }, page());
  refused(save({ game: 'Pit', title: 'Big Time' }), /empty entry does nothing/);
  refused(save({ game: '', title: 'Big Time', tip: 'x' }), /Pick the achievement/);
  refused(save({ game: 'Pit', title: 'Big Time', tip: 'a <b>bold</b> tip' }), /can't contain < or >/);
  refused(save({ game: 'Pit', title: 'Big Time', bar: { parts: [], target: 5 } }), /at least one API value/);
  refused(save({ game: 'Pit', title: 'Big Time', bar: { parts: [{ path: 'rawStats..Pit' }], target: 5 } }), /names joined by dots/);
  refused(save({ game: 'Pit', title: 'Big Time', bar: { parts: [{ path: 'rawStats.Pit' }], target: 0 } }), /target should be a whole number/);
  refused(save({ game: 'Pit', title: 'Big Time', bar: { parts: [{ path: 'rawStats.Pit', upTo: -2 }], target: 5 } }), /Counts up to/);
  const one = { entries: [{ game: 'Pit', title: 'Big Time', tip: 'x' }, { game: 'Pit', title: 'Fast Pass', tip: 'y' }] };
  refused(() => AE.apply(one, { op: 'save', was: { game: 'Pit', title: 'Fast Pass' }, entry: { game: 'Pit', title: 'Big Time', tip: 'y' } }, page()), /already has an entry/);
  refused(() => AE.apply(one, { op: 'delete', game: 'Pit', title: 'Nope' }, page()), /already gone/);
});

test('the admin Achievements tab saves one GitHub commit with the data file and ap.html', async (t) => {
  process.env.GITHUB_TOKEN = 'test-token'; process.env.ADMIN_TOKEN = 'admin-secret';
  t.after(() => { delete process.env.GITHUB_TOKEN; delete process.env.ADMIN_TOKEN; });
  const trees = [], commits = [];
  const json = (j, s = 200) => ({ status: s, json: j });
  const b64 = (p) => Buffer.from(read(p)).toString('base64');
  mockFetch(t, [[/^https:\/\/api\.github\.com\/repos\/LitPhoenix\/litstats\//, (url, init) => {
    const m = init.method, u = url.replace(/^https:\/\/api\.github\.com\/repos\/LitPhoenix\/litstats/, ''), body = init.body ? JSON.parse(init.body) : null;
    if (m === 'GET' && u === '/git/ref/heads/main') return json({ object: { sha: 'head1' } });
    if (m === 'GET' && u.startsWith('/git/commits/')) return json({ tree: { sha: 'tree1' } });
    if (m === 'GET' && u.startsWith('/contents/assets/js/achievement-data.js')) return json({ content: b64(AE.PATH) });
    if (m === 'GET' && u.startsWith('/contents/ap.html')) return json({ content: b64(AE.PAGE) });
    if (m === 'POST' && u === '/git/blobs') return json({ sha: 'blob' });
    if (m === 'POST' && u === '/git/trees') { trees.push(body); return json({ sha: 'newtree' }); }
    if (m === 'POST' && u === '/git/commits') { commits.push(body); return json({ sha: 'c1' }); }
    if (m === 'PATCH' && u === '/git/refs/heads/main') return json({});
    throw new Error('unexpected GitHub call ' + m + ' ' + u);
  }]]);
  const admin = require('../api/admin');
  const headers = { 'x-admin-token': 'admin-secret' };
  assert.equal((await call(admin, { query: { action: 'ach' } })).status, 401);
  const got = await call(admin, { query: { action: 'ach' }, headers });
  assert.equal(got.status, 200);
  assert.deepEqual(got.body.data, current());
  const bad = await call(admin, { method: 'POST', headers, body: { action: 'achsave', change: { op: 'save', entry: { game: 'Pit', title: 'Big Time' } } } });
  assert.equal(bad.status, 400);
  const ok = await call(admin, { method: 'POST', headers, body: { action: 'achsave', change: { op: 'save', entry: { game: 'Pit', title: 'Big Time', bar } } } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.entries.length, 1);
  assert.equal(commits[0].message, 'Achievements: add Big Time');
  assert.deepEqual(trees[0].tree.map((x) => x.path).sort(), [AE.PAGE, AE.PATH].sort());
});
