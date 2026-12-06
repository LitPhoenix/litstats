// Supporter cosmetics (api/_lib/cosmetics.js): who may wear what.
'use strict';
const { uuid } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../api/_lib/cosmetics');

test('members use every name style and frame; gift styles and unknown items are refused', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter', months: 1 });
  const { look, refused } = await C.equip(id, { np: 'np-inferno', fr: 'fr-crown', rx: 'rx-made-up' });
  assert.deepEqual(refused, ['rx-made-up']);
  assert.equal(look.np, 'np-inferno');
  assert.equal(look.fr, 'fr-crown');
  assert.deepEqual((await C.equip(id, { np: 'np-blossom' })).refused, []);
  assert.deepEqual((await C.equip(id, { np: 'np-prism' })).refused, ['np-prism'], 'gift styles stay gifts');
});

test('the membership look: gold Phoenix nameplate and badge, Ember name style', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter' });
  const look = C.resolveLook(await C.getRecord(id));
  assert.equal(look.rx, 'rx-phoenix');
  assert.equal(look.np, 'np-ember');
  assert.deepEqual(look.b, ['b-legend']);
});

test('turning every badge off shows no badges (not the defaults)', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter', items: ['ic-moon'] });
  assert.deepEqual((await C.equip(id, { b: '' })).look.b, []);
  assert.deepEqual((await C.equip(id, { b: 'ic-moon' })).look.b, ['ic-moon']);
});

test('an item in the wrong slot is refused', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'legend', months: 1 });
  assert.deepEqual((await C.equip(id, { np: 'fr-crown' })).refused, ['fr-crown']);
});

test('a non-supporter can equip nothing, but owned shop items work', async () => {
  const id = uuid();
  assert.deepEqual((await C.equip(id, { np: 'np-ember' })).refused, ['np-ember']);
  await C.grant(id, { items: ['np-ember'] });
  assert.deepEqual((await C.equip(id, { np: 'np-ember' })).refused, []);
});

test('accent colours need the membership, and only from the list', async () => {
  const sup = uuid(), nobody = uuid();
  await C.grant(sup, { tier: 'supporter' });
  await C.grant(nobody, { items: ['ic-moon'] });
  assert.deepEqual((await C.equip(nobody, { ac: '#ff621a' })).refused, ['#ff621a']);
  assert.deepEqual((await C.equip(sup, { ac: '#123456' })).refused, ['#123456']);
  assert.equal((await C.equip(sup, { ac: '#ff621a' })).look.ac, '#ff621a');
});

test('old tier ids (Arcane / Phoenix) count as the one membership, and months add up', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'legend', months: 1 });
  await C.grant(id, { tier: 'supporter', months: 1 });
  const rec = await C.getRecord(id);
  assert.equal(C.resolveLook(rec).tier, 'supporter');
  assert.ok((Number(rec.sup.until) - Date.now()) / 86400000 > 60, 'months still add up');
  const old = uuid();
  await C.grant(old, { tier: 'supporter' });
  const r2 = await C.getRecord(old); r2.sup.tier = 'champion';          // a record written before the change
  assert.equal(C.resolveLook(r2).tier, 'supporter');
});

test('expired support shows no tier, and revoke ends it immediately', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter', months: 1 });
  const rec = await C.getRecord(id);
  assert.equal(C.resolveLook(rec).tier, 'supporter');
  assert.equal(C.resolveLook(rec, Date.now() + 40 * 86400000)?.tier ?? null, null);
  const after = await C.revoke(id);
  assert.equal(after?.tier ?? null, null);
});

test('a gift item: owned and wearable by its player only, never sold, and in the Recently strip as bought when asked', async () => {
  const a = uuid(), b = uuid();
  assert.equal(C.forSale(C.itemOf('np-prism')), false, 'gift items are not for sale');
  await C.grant(a, { items: ['np-prism', 'ic-moon'], bought: true, name: 'GiftedOne' });
  await C.grant(b, { tier: 'supporter', name: 'Member' });
  assert.equal(C.canUse(await C.getRecord(a), 'np-prism'), true);
  assert.equal(C.canUse(await C.getRecord(b), 'np-prism'), false, 'a membership does not include gift items');
  const { look } = await C.equip(a, { np: 'np-prism' });
  assert.equal(look.np, 'np-prism');
  const recent = (await C.stats()).recent.filter((r) => r.name === 'GiftedOne');
  assert.deepEqual(recent.map((r) => r.id).sort(), ['ic-moon', 'np-prism']);
  assert.ok(recent.every((r) => !('gift' in r)), 'the public strip shows a gift like any purchase');
  await C.grant(b, { items: ['ic-star'] });
  assert.ok(!(await C.stats()).recent.some((r) => r.id === 'ic-star'), 'without bought, a grant stays out of the strip');
});

test('buying with store credit: works once, refuses when short, never goes below zero', async () => {
  const id = uuid();
  await C.grant(id, { credit: 500 });
  const first = await C.buy(id, 'ic-crown');
  assert.equal(first.ok, true);
  assert.equal(first.credit, 201);
  assert.ok((await C.getRecord(id)).own.has('ic-crown'));
  assert.deepEqual(first.look.b.slice(0, 1), ['ic-crown'], 'a bought badge goes on straight away');
  assert.equal((await C.buy(id, 'ic-crown')).owned, true, 'no paying twice');
  const short = await C.buy(id, 'rx-moonlight');
  assert.equal(short.ok, false);
  assert.equal((await C.getRecord(id)).sup.credit, '201');
  assert.equal((await C.buy(id, 'np-gilded')).ok, false, 'tier items are not for sale');
});

test('the 1-month item gives Ember time instead of an owned item', async () => {
  const id = uuid();
  await C.grant(id, { credit: 399 });
  assert.equal((await C.buy(id, 'month-ember')).ok, true);
  assert.equal(C.resolveLook(await C.getRecord(id)).tier, 'supporter');
});

test('a shop purchase alone shows the badge next to the name', async () => {
  const id = uuid();
  await C.grant(id, { items: ['ic-moon'] });
  const look = C.resolveLook(await C.getRecord(id));
  assert.deepEqual(look.b, ['ic-moon']);
  assert.equal('founder' in look, false);
});

test('badges: up to 3 shown, chosen order kept, and you can only show ones you have', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter', items: ['ic-star', 'ic-gem', 'ic-skull'] });
  const { look, refused } = await C.equip(id, { b: 'ic-skull,b-legend,aw-axolotl,ic-star' });
  assert.deepEqual(refused, ['aw-axolotl']);
  assert.deepEqual(look.b, ['ic-skull', 'b-legend', 'ic-star']);
  assert.equal('all' in look, false, 'profiles show the same three as everywhere else');
  const many = uuid();
  await C.grant(many, { tier: 'supporter', items: C.ITEMS.filter((i) => i.slot === 'b' && i.need === 'shop').map((i) => i.id) });
  assert.deepEqual(C.resolveLook(await C.getRecord(many)).b, ['b-legend', 'ic-spade', 'ic-king'], 'nothing picked: the tier badge first, three at most');
});

test('award badges come from img/badges/badges.json and show without any purchase', async () => {
  const map = await C.publicMap();
  const tobias = map['24132c1e1e504da499e1c2953880acd9'];
  assert.ok(tobias, 'tobias49 is in the public map');
  assert.deepEqual(tobias.b, ['aw-founder', 'aw-contributor', 'aw-axolotl'], 'awards show in the order badges.json defines them');
  assert.equal(tobias.tier, null);
  assert.equal(C.badgeDefs()['aw-axolotl'][1], 'img/badges/axolotl.png');
});

test('dated awards show in the shop\'s "Recently" strip next to purchases, newest first', async () => {
  const { recent } = await C.stats();
  const tob = recent.find((r) => r.id === 'aw-axolotl');
  assert.ok(tob, 'tobias49\'s Axolotl is listed');
  assert.equal(tob.name, 'tobias49');
  assert.ok(recent.every((r, i) => !i || recent[i - 1].t >= r.t), 'sorted newest first');
  assert.ok(recent.length <= 8);
});

test('renamed nameplates from before the shop still work (rx-shimmer -> rx-phoenix)', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter' });
  const { look } = await C.equip(id, { rx: 'rx-shimmer' });
  assert.equal(look.rx, 'rx-phoenix');
});

test('every badge and nameplate has its art file', () => {
  const fs = require('fs'), path = require('path');
  for (const it of C.ITEMS.filter((i) => i.art)) assert.ok(fs.existsSync(path.join(__dirname, '..', it.art)), 'missing ' + it.art);
  for (const it of C.ITEMS.filter((i) => i.slot === 'rx')) assert.ok(fs.existsSync(path.join(__dirname, '..', it.art.replace('.png', '-card.png'))), 'missing card art for ' + it.id);
});

test('a bundle costs the bundle price; owning a piece means paying the difference', async () => {
  assert.equal(C.itemOf('ic-sakura').price, 299);
  assert.equal(C.itemOf('rx-sakura').price, 449);
  assert.equal(C.itemOf('set-sakura').price, 599);
  const id = uuid();
  await C.grant(id, { credit: 1000 });
  const r = await C.buy(id, 'set-sakura');
  assert.equal(r.ok, true);
  assert.equal(r.credit, 1000 - 599);
  assert.equal(r.look.rx, 'rx-sakura', 'the bundle is worn straight away');
  assert.equal(r.look.b[0], 'ic-sakura');
  const own = (await C.getRecord(id)).own;
  assert.ok(own.has('ic-sakura') && own.has('rx-sakura'));
  assert.equal((await C.buy(id, 'set-sakura')).owned, true);
  const other = uuid();
  await C.grant(other, { credit: 1000, items: ['ic-knight'] });
  const rec = await C.getRecord(other);
  assert.equal(C.priceFor(rec, C.itemOf('set-checkmate')), 699 - 299, 'Checkmate minus the knight they own');
  const half = uuid();
  await C.grant(half, { items: ['rx-storm'] });
  assert.equal(C.priceFor(await C.getRecord(half), C.itemOf('set-storm')), 599 - 449, 'own the nameplate: the badge costs the difference');
});

test('members claim one item a month (a badge or a nameplate); not twice; not for non-members', async () => {
  const ember = uuid(), other = uuid(), nobody = uuid();
  await C.grant(ember, { tier: 'supporter' });
  await C.grant(other, { tier: 'supporter' });
  assert.equal((await C.options(ember)).free.left, 1);
  assert.equal((await C.claimFree(ember, 'ic-skull')).ok, true);
  assert.ok((await C.getRecord(ember)).own.has('ic-skull'));
  const again = await C.claimFree(ember, 'ic-star');
  assert.equal(again.ok, false); assert.equal(again.used, true);
  assert.equal((await C.claimFree(other, 'rx-storm')).ok, true, 'a nameplate can be the monthly claim');
  assert.equal((await C.claimFree(uuid(), 'set-storm')).ok, false, 'sets are never free picks');
  assert.equal((await C.claimFree(nobody, 'ic-star')).ok, false);
  const opts = await C.options(ember);
  assert.equal(opts.free.used, 1); assert.equal(opts.free.left, 0);
});

test('members wear every shop badge and nameplate while active; it ends with the membership', async () => {
  const ember = uuid(), nobody = uuid();
  await C.grant(ember, { tier: 'supporter' });
  const e = await C.equip(ember, { b: 'ic-crown,ic-sakura', rx: 'rx-storm' });
  assert.deepEqual(e.refused, []);
  assert.deepEqual(e.look.b, ['ic-crown', 'ic-sakura']);
  assert.equal(e.look.rx, 'rx-storm');
  assert.equal((await C.equip(ember, { rx: 'rx-embers' })).look.rx, 'rx-embers', 'the old tier nameplates are shop nameplates now');
  assert.deepEqual((await C.equip(nobody, { b: 'ic-crown' })).refused, ['ic-crown']);
  // defaults never fill up with shop badges the member hasn't chosen
  const fresh = uuid();
  await C.grant(fresh, { tier: 'supporter' });
  assert.ok(!(await C.publicMap())[fresh].b.some((b) => /^ic-/.test(b)));
  const opts = await C.options(ember);
  assert.ok(opts.badges.includes('ic-gem') && opts.included.includes('rx-moonlight') && !opts.included.includes('set-storm'));
  // membership over: the borrowed items drop back to what they own
  const rec = await C.getRecord(ember);
  rec.sup.until = String(Date.now() - 1000);
  const after = C.resolveLook(rec);
  assert.ok(!after || (after.rx !== 'rx-storm' && !(after.b || []).includes('ic-crown')));
});

test('new drops with a release date wait for everyone', async () => {
  const drop = { id: 'ic-test-drop', slot: 'b', name: 'Test drop', need: 'shop', price: 250, from: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) };
  C.ITEMS.push(drop); C.ITEM[drop.id] = drop;
  try {
    const member = uuid();
    await C.grant(member, { tier: 'supporter', credit: 500 });
    assert.equal(C.catalog().items.find((i) => i.id === drop.id).soon, drop.from);
    assert.deepEqual((await C.equip(member, { b: drop.id })).refused, [drop.id]);
    assert.equal((await C.buy(member, drop.id)).ok, false);
  } finally { C.ITEMS.splice(C.ITEMS.indexOf(drop), 1); delete C.ITEM[drop.id]; }
});
