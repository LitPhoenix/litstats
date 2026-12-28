// Supporter cosmetics (api/_lib/cosmetics.js): who may wear what.
'use strict';
const { uuid } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../api/_lib/cosmetics');
const kv = require('../api/_kv');

test('members use name styles and frames; gold Phoenix items, gift styles and unknown items are refused', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter', months: 1 });
  const { look, refused } = await C.equip(id, { np: 'np-inferno', fr: 'fr-ember', rx: 'rx-made-up' });
  assert.deepEqual(refused, ['rx-made-up']);
  assert.equal(look.np, 'np-inferno');
  assert.equal(look.fr, 'fr-ember');
  assert.deepEqual((await C.equip(id, { np: 'np-blossom' })).refused, []);
  assert.deepEqual((await C.equip(id, { np: 'np-prism' })).refused, ['np-prism'], 'gift styles stay gifts');
  assert.deepEqual((await C.equip(id, { np: 'np-gilded', fr: 'fr-crown', rx: 'rx-phoenix' })).refused, ['np-gilded', 'fr-crown', 'rx-phoenix'], 'the gold set is Phoenix only');
  const phx = uuid();
  await C.grant(phx, { tier: 'legend' });
  assert.deepEqual((await C.equip(phx, { np: 'np-gilded', fr: 'fr-crown', rx: 'rx-phoenix' })).refused, []);
});

test('the membership looks: Ember flame, Phoenix gold', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter' });
  const look = C.resolveLook(await C.getRecord(id));
  assert.equal(look.rx, 'rx-embers');
  assert.equal(look.np, 'np-ember');
  assert.deepEqual(look.b, ['b-supporter']);
  const phx = uuid();
  await C.grant(phx, { tier: 'legend' });
  const gold = C.resolveLook(await C.getRecord(phx));
  assert.equal(gold.tier, 'legend');
  assert.equal(gold.rx, 'rx-phoenix');
  assert.equal(gold.np, 'np-gilded');
  assert.equal(gold.fr, 'fr-crown');
  assert.deepEqual(gold.b, ['b-legend']);
});

test('a month of membership is never a cheaper way to own items than buying them', () => {
  const most = (slot) => Math.max(...C.ITEMS.filter((i) => i.slot === slot && i.need === 'shop' && !i.bundle).map((i) => i.price));
  for (const [t, v] of Object.entries(C.TIERS)) {
    const keep = C.KEEP[v.rank], cap = C.keepCap(v.rank);
    // whatever the shop charges, a month's claims can only take items up to the cap
    assert.ok(keep.n * cap < v.cents, `${v.name}: ${keep.n} claims of up to ${cap}c are worth more than the ${v.cents}c month`);
    const worth = keep.n * Math.min(cap, Math.max(...keep.slots.map(most)));
    assert.ok(worth < v.cents, `${v.name}: a month's keeps are worth ${worth}c but the month costs ${v.cents}c`);
    const month = C.ITEMS.find((i) => i.slot === 'time' && i.tier === t);
    assert.equal(month && month.price, v.cents, `the "1 month of ${v.name}" item costs the same as the membership`);
  }
  assert.ok(C.KEEP[1].slots.every((s) => s === 'b'), 'Ember keeps badges only (a nameplate is worth more than the month)');
  // today's prices are all claimable: badges by Ember, badges and nameplates by Phoenix
  assert.ok(most('b') <= C.keepCap(1) && most('rx') <= C.keepCap(2), 'every current shop item fits its claim cap');
});

test('an item priced above the claim cap can be bought but not claimed', async () => {
  const pricey = { id: 'rx-test-pricey', slot: 'rx', name: 'Pricey', need: 'shop', kind: 'Nameplate', price: C.keepCap(2) + 100, art: '', card: '', color: '#fff' };
  C.ITEMS.push(pricey); C.ITEM[pricey.id] = pricey;
  try {
    const phx = uuid();
    await C.grant(phx, { tier: 'legend' });
    const r = await C.claimFree(phx, pricey.id);
    assert.equal(r.ok, false);
    assert.match(r.error, /Monthly claims cover items up to \$5\.99/);
    assert.equal((await C.claimFree(phx, 'rx-storm')).ok, true, 'a normally priced nameplate is still claimable');
    assert.equal((await C.getRecord(phx)).sup['free:' + new Date().toISOString().slice(0, 7)], '1', 'the refused claim used nothing');
  } finally { C.ITEMS.pop(); delete C.ITEM[pricey.id]; }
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

test('time is kept per tier: paying for Ember never extends Phoenix', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'legend', months: 1 });
  await C.grant(id, { tier: 'supporter', months: 1 });       // switched to Ember on Ko-fi while Phoenix was still running
  const rec = await C.getRecord(id), day = 86400000, now = Date.now();
  assert.equal(C.resolveLook(rec).tier, 'legend', 'the Phoenix month they paid for still shows');
  assert.equal(C.resolveLook(rec, now + 40 * day)?.tier ?? null, null, 'both months ran side by side; neither was stretched');
  assert.ok((C.untils(rec.sup).legend - now) / day < 32, 'Phoenix time did not grow from the Ember payment');
  await C.grant(id, { tier: 'supporter', months: 1 });
  const later = await C.getRecord(id);
  assert.equal(C.resolveLook(later, now + 40 * day).tier, 'supporter', 'after Phoenix ends, the extra Ember month carries on');
  assert.ok((Number(later.sup.until) - now) / day > 60, 'until is the end of all membership time');
});

test('records from before per-tier time still count, and old Arcane records are Ember', async () => {
  const old = uuid();
  await C.grant(old, { tier: 'supporter' });
  const r = await C.getRecord(old);
  const legacy = { tier: 'champion', until: r.sup.until };              // only tier + until, written before the change
  assert.equal(C.resolveLook({ ...r, sup: legacy }).tier, 'supporter');
  assert.equal(C.resolveLook({ ...r, sup: { tier: 'legend', until: r.sup.until } }).tier, 'legend');
  const mixed = uuid();
  await C.grant(mixed, { tier: 'supporter' });
  await kv.redis(['HDEL', 'ls:sup:' + C.cleanUuid(mixed), 'until:supporter', 'until:legend']);   // back to the old shape
  await C.grant(mixed, { tier: 'legend' });
  const m = await C.getRecord(mixed);
  assert.equal(C.resolveLook(m).tier, 'legend');
  assert.ok(C.untils(m.sup).supporter > Date.now(), 'the old Ember time was kept when Phoenix was added');
});

test('admin can move a membership to the tier that was paid for, keeping the end date', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter' });                  // a Phoenix payment that was matched as Ember
  const before = C.untils((await C.getRecord(id)).sup).supporter;
  const r = await C.setTier(id, 'legend');
  assert.equal(r.tier, 'legend');
  assert.equal(r.look.tier, 'legend');
  const after = C.untils((await C.getRecord(id)).sup);
  assert.equal(after.legend, before, 'same end date');
  assert.equal(after.supporter, 0);
  await assert.rejects(C.setTier(uuid(), 'legend'), /No active membership/);
  const t = await C.addTime(id, 31, 'legend');
  assert.ok(t.until > before + 30 * 86400000);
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

test('the 1-month items give membership time instead of an owned item', async () => {
  const id = uuid();
  await C.grant(id, { credit: 399 });
  assert.equal((await C.buy(id, 'month-ember')).ok, true);
  assert.equal(C.resolveLook(await C.getRecord(id)).tier, 'supporter');
  const whale = uuid();
  await C.grant(whale, { credit: 1200 });
  assert.equal((await C.buy(whale, 'month-phoenix')).ok, true);
  assert.equal(C.resolveLook(await C.getRecord(whale)).tier, 'legend');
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
  const { look, refused } = await C.equip(id, { b: 'ic-skull,b-supporter,aw-axolotl,ic-star' });
  assert.deepEqual(refused, ['aw-axolotl']);
  assert.deepEqual(look.b, ['ic-skull', 'b-supporter', 'ic-star']);
  assert.equal('all' in look, false, 'profiles show the same three as everywhere else');
  const many = uuid();
  const shopBadges = C.ITEMS.filter((i) => i.slot === 'b' && i.need === 'shop').map((i) => i.id);   // in shop order (the admin can reorder it)
  await C.grant(many, { tier: 'supporter', items: shopBadges });
  assert.deepEqual(C.resolveLook(await C.getRecord(many)).b, ['b-supporter', ...shopBadges.slice(0, 2)], 'nothing picked: the tier badge first, three at most');
});

test('a picked membership badge follows the tier they have now', async () => {
  const id = uuid();
  await C.grant(id, { tier: 'supporter', items: ['ic-moon'] });
  const rec = await C.getRecord(id);
  rec.eq.b = 'b-legend,ic-moon';                       // saved back when Ember wore the gold feather
  assert.deepEqual(C.resolveLook(rec).b, ['b-supporter', 'ic-moon']);
  await C.equip(id, { b: 'b-supporter,ic-moon' });
  await C.setTier(id, 'legend');                       // upgraded: the flame becomes the feather on its own
  assert.deepEqual(C.resolveLook(await C.getRecord(id)).b, ['b-legend', 'ic-moon']);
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
  await C.grant(id, { tier: 'legend' });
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
  assert.equal(C.itemOf('rx-sakura').price, 499);
  assert.equal(C.itemOf('set-sakura').price, 699);
  const id = uuid();
  await C.grant(id, { credit: 1000 });
  const r = await C.buy(id, 'set-sakura');
  assert.equal(r.ok, true);
  assert.equal(r.credit, 1000 - 699);
  assert.equal(r.look.rx, 'rx-sakura', 'the bundle is worn straight away');
  assert.equal(r.look.b[0], 'ic-sakura');
  const own = (await C.getRecord(id)).own;
  assert.ok(own.has('ic-sakura') && own.has('rx-sakura'));
  assert.equal((await C.buy(id, 'set-sakura')).owned, true);
  const other = uuid();
  await C.grant(other, { credit: 1000, items: ['ic-knight'] });
  const rec = await C.getRecord(other);
  assert.equal(C.priceFor(rec, C.itemOf('set-checkmate')), 999 - 299, 'Checkmate minus the knight they own');
  const half = uuid();
  await C.grant(half, { items: ['rx-storm'] });
  assert.equal(C.priceFor(await C.getRecord(half), C.itemOf('set-storm')), 699 - 499, 'own the nameplate: the badge costs the difference');
});

test('Ember claims one badge a month; Phoenix two badges or nameplates; never sets, never non-members', async () => {
  const ember = uuid(), phx = uuid(), nobody = uuid();
  await C.grant(ember, { tier: 'supporter' });
  await C.grant(phx, { tier: 'legend' });
  assert.equal((await C.options(ember)).free.left, 1);
  assert.equal((await C.claimFree(ember, 'rx-storm')).ok, false, 'Ember cannot keep a nameplate (worth more than the month)');
  assert.equal((await C.claimFree(ember, 'ic-skull')).ok, true);
  assert.ok((await C.getRecord(ember)).own.has('ic-skull'));
  const again = await C.claimFree(ember, 'ic-star');
  assert.equal(again.ok, false); assert.equal(again.used, true);
  assert.equal((await C.options(phx)).free.left, 2);
  assert.equal((await C.claimFree(phx, 'rx-storm')).ok, true, 'Phoenix can keep a nameplate');
  assert.equal((await C.claimFree(phx, 'ic-star')).ok, true);
  assert.equal((await C.claimFree(phx, 'rx-sakura')).used, true, 'two a month');
  assert.equal((await C.claimFree(phx, 'set-storm')).ok, false, 'sets are never free picks');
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
  const after = C.resolveLook(rec, Date.now() + 40 * 86400000);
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

test('monthly claims belong to their month: last month\'s unused ones are gone, not added up', async () => {
  const id = 'e1'.repeat(16);
  await C.grant(id, { tier: 'legend', months: 12, name: 'Saver' });
  const rec = await C.getRecord(id), now = Date.now();
  const later = new Date(now); const inThreeMonths = Date.UTC(later.getUTCFullYear(), later.getUTCMonth() + 3, 5);
  assert.equal(C.freePick(rec, now).left, 2);
  assert.equal(C.freePick(rec, inThreeMonths).left, 2, 'three months without claiming still means two, not eight');
});

test('country flags: bought, worn and priced like other items, but never listed one by one', async () => {
  const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
  const codes = Object.keys(C.FLAGS.list);
  assert.ok(codes.length > 200 && codes.includes('gb-sct'));
  for (const code of codes) for (const end of ['', '-row', '-card']) assert.ok(fs.existsSync(path.join(root, `img/cosmetics/flags/${code}${end}.png`)), code + end);
  assert.ok(!C.ITEMS.some((i) => i.flag), 'not in the normal lists');
  assert.ok(C.reservedIds().has('rx-flag-jp'), 'the shop editor cannot reuse a flag id');

  const buyer = 'e2'.repeat(16);
  await C.grant(buyer, { credit: 1000, name: 'Buyer' });
  assert.deepEqual((await C.equip(buyer, { b: 'fl-jp', rx: 'rx-flag-jp' })).refused.sort(), ['fl-jp', 'rx-flag-jp'], 'not free');
  const r = await C.buy(buyer, 'fl-jp');
  assert.equal(r.ok, true); assert.equal(r.credit, 1000 - C.BADGE_PRICE); assert.deepEqual(r.look.b.includes('fl-jp'), true);
  const both = await C.buy(buyer, 'set-flag-jp');
  assert.equal(both.credit, 1000 - C.SET_PRICE, 'finishing the pair costs the difference');
  assert.equal(both.look.rx, 'rx-flag-jp');
  const o = await C.options(buyer);
  assert.ok(o.badges.includes('fl-jp') && o.items.some((i) => i.id === 'rx-flag-jp' && i.unlocked));

  const member = 'e3'.repeat(16);
  await C.grant(member, { tier: 'supporter', months: 1, name: 'Member' });
  const m = await C.equip(member, { b: 'fl-se', rx: 'rx-flag-se' });
  assert.deepEqual(m.refused, []); assert.deepEqual(m.look.b, ['fl-se']);
  const mo = await C.options(member);
  assert.equal(mo.flags, true); assert.equal(mo.badges.filter((b) => b.startsWith('fl-')).length, 1, 'only the one they wear is listed');
  const defs = C.badgeDefs(await C.publicMap());
  assert.ok(defs['fl-se'] && defs['rx-flag-se'][4] && !defs['fl-fr'], 'pages only get the flags somebody wears');
  await C.revoke(member);
  assert.equal(await C.rebuild(member), null, 'ends with the membership');
});

test('titles: Phoenix gets more than Ember, and nobody has to be a Grinder', () => {
  const all = Object.values(C.TITLES).flat();
  assert.ok(!all.includes('Grinder') && new Set(all).size === all.length);
  assert.ok(all.every((x) => x.length <= 20 && !/[<>&"]/.test(x)));
});

test('the welcome pack: only for someone with nothing from the shop, at its own price, never as a gift', async () => {
  const a = uuid(), b = uuid();
  await C.grant(a, { credit: 1000 });
  assert.equal((await C.options(a)).starter, true);
  assert.equal((await C.buyGift(a, 'set-starter')).ok, false);
  const r = await C.buy(a, 'set-starter');
  assert.deepEqual([r.ok, r.credit], [true, 601]);
  assert.equal((await C.options(a)).starter, false);
  await C.grant(b, { credit: 1000, items: ['ic-doge'] });
  assert.equal((await C.buy(b, 'set-starter')).ok, false, 'owning one piece must not turn the pack into a cheap nameplate');
  assert.equal((await C.options(b)).credit, 1000);
});

test('a gift: paid by the buyer, used once by whoever has the code, and the buyer sees who used it', async () => {
  const buyer = uuid(), friend = uuid(), late = uuid();
  await C.grant(buyer, { credit: 700, items: ['ic-sakura'] });
  const g = await C.buyGift(buyer, 'set-sakura', 'Buyer');
  assert.deepEqual([g.ok, g.credit], [true, 1], 'full price, although the buyer owns a piece');
  assert.match(g.code, /^GIFT(-[A-Z2-9]{4}){3}$/);
  assert.ok(!(await C.getRecord(buyer)).own.has('rx-sakura'), 'the buyer does not get the item');
  const typed = ' ' + g.code.toLowerCase().replace(/-/g, ' ');
  assert.deepEqual(await C.peekGift(friend, typed), { ok: true, id: 'set-sakura', from: 'Buyer', owned: [], full: false });
  const both = await Promise.all([C.redeemGift(friend, typed, 'Friend'), C.redeemGift(late, g.code, 'Late')]);
  assert.equal(both.filter((x) => x.ok).length, 1, 'two people at once: one gets it');
  assert.equal((await C.redeemGift(uuid(), g.code)).ok, false);
  const o = await C.options(buyer);
  assert.equal(o.gifts.length, 1);
  assert.ok(['Friend', 'Late'].includes(o.gifts[0].to));
  assert.ok(o.badges.includes('b-gifter'));
});

test('a gift code is not used up by someone who already owns the item, and short credit buys nothing', async () => {
  const buyer = uuid(), has = uuid(), friend = uuid();
  await C.grant(buyer, { credit: 400 }); await C.grant(has, { items: ['ic-doge'] });
  const g = await C.buyGift(buyer, 'ic-doge');
  const r = await C.redeemGift(has, g.code);
  assert.deepEqual([r.ok, r.owned], [false, true]);
  assert.equal((await C.redeemGift(friend, g.code)).ok, true);
  assert.equal((await C.buyGift(buyer, 'ic-doge')).ok, false);
  assert.equal((await C.options(buyer)).credit, 101, 'the failed try is given back');
  assert.equal((await C.redeemGift(friend, 'GIFT-AAAA')).ok, false);
});

test('a month of membership can be a gift', async () => {
  const buyer = uuid(), friend = uuid();
  await C.grant(buyer, { credit: 399 });
  const g = await C.buyGift(buyer, 'month-ember');
  assert.equal((await C.redeemGift(friend, g.code)).look.tier, 'supporter');
  assert.equal((await C.options(buyer)).tier, null);
});

test('a look put together in the shop: priced like its best mix of bundles and pieces, bought and worn in one go', async () => {
  const id = 'ic-crown,ic-sakura,rx-sakura', it = C.itemOf(id);
  assert.equal(it.price, 998);                                          // the Sakura set (6.99) + a badge (2.99)
  assert.equal(C.itemOf('ic-doge,rx-end').price, 798);                   // no set in it: just the pieces
  for (const bad of ['rx-end,rx-arcane', 'ic-doge,ic-crown,ic-fox,ic-king', 'month-ember,ic-doge', 'ic-doge,b-legend', 'ic-doge,', 'ic-doge,ic-doge', 'ic-doge,set-sakura']) assert.equal(C.itemOf(bad), null, bad);
  assert.equal(C.forSale(C.itemOf('ic-queen,ic-doge'), Date.parse('2027-02-01')), false);   // one piece has left the shop
  const a = 'd1'.repeat(16);
  await C.grant(a, { credit: 900, items: ['ic-sakura'] });
  const r = await C.buy(a, id, 'Looker');
  assert.deepEqual([r.ok, r.credit], [true, 900 - 699]);                 // the rest of the set (4.00) + the crown
  assert.deepEqual([r.look.rx, r.look.b.slice(0, 2)], ['rx-sakura', ['ic-crown', 'ic-sakura']]);
  assert.equal((await C.buy(a, id)).owned, true);
  const poor = 'd2'.repeat(16); await C.grant(poor, { credit: 500 });
  assert.equal((await C.buy(poor, 'ic-doge,rx-end')).ok, false);
  const o = await C.options(poor); assert.deepEqual([o.credit, o.owned.length], [500, 0]);
});

test('Lit Mines pass: $4.99 once and kept for good; members have the perks only while their membership runs', async () => {
  const { hasGamePerks, memberOf } = require('../api/auth');
  const who = () => { const u = uuid(); return { id: u, user: { uuids: [u] } }; };
  const none = who(), buyer = who(), ember = who(), phoenix = who();
  assert.equal(C.itemOf(C.PASS).price, 499);
  assert.equal(await hasGamePerks(none.user), false); assert.equal(await hasGamePerks({ uuids: [] }), false);
  await C.grant(ember.id, { tier: 'supporter' }); await C.grant(phoenix.id, { tier: 'legend' });
  assert.equal(await hasGamePerks(ember.user), true); assert.equal(await hasGamePerks(phoenix.user), true);
  await C.addTime(ember.id, -400, 'supporter'); await C.revoke(phoenix.id);
  assert.equal(await hasGamePerks(ember.user), false, 'gone when Ember ends'); assert.equal(await hasGamePerks(phoenix.user), false, 'gone when Phoenix ends');
  assert.equal((await C.buy(buyer.id, C.PASS)).ok, false, 'not without credit');
  await C.grant(buyer.id, { credit: 499 });
  const r = await C.buy(buyer.id, C.PASS); assert.equal(r.ok, true); assert.equal(r.credit, 0);
  assert.equal(await hasGamePerks(buyer.user), true);
  assert.equal(await memberOf(buyer.user), null, 'the pass is not a membership'); assert.equal(C.canUse(await C.getRecord(buyer.id), 'np-ember'), false);
  assert.equal((await C.buy(buyer.id, C.PASS)).owned, true, 'never charged twice');
  const o = await C.options(buyer.id); assert.equal(o.starter, true, 'the welcome pack is still there for them'); assert.ok(o.owned.includes(C.PASS)); assert.ok(!o.items.some((i) => i.id === C.PASS));
});
test('Lit Mines pass: works as a gift, and a monthly claim cannot take it', async () => {
  const a = uuid(), b = uuid(); await C.grant(a, { tier: 'legend', credit: 499 });
  assert.equal((await C.claimFree(a, C.PASS)).ok, false);
  const g = await C.buyGift(a, C.PASS, 'Giver'); assert.equal(g.ok, true);
  assert.equal((await C.redeemGift(b, g.code, 'Friend')).ok, true);
  assert.equal(await require('../api/auth').hasGamePerks({ uuids: [b] }), true);
});
test('avatar frames trace the character: a big avatar never has a background, border or outline of its own', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../assets/css/cosmetics.css'), 'utf8');
  const rule = css.match(/\n\.ls-fr\.ls-fr-big \{([^}]*)\}/)[1];
  for (const x of ['background: none', 'border: 0', 'outline: 0', 'box-shadow: none']) assert.ok(rule.includes(x + ' !important'), x);
});
