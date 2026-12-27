// Ko-fi webhook (api/kofi.js): this is where money turns into supporter time, so every path is pinned down.
'use strict';
const { call, mockFetch, uuid } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const kv = require('../api/_kv');
const C = require('../api/_lib/cosmetics');

process.env.KOFI_VERIFICATION_TOKEN = 'test-kofi-token';
const kofi = require('../api/kofi');

let n = 0;
const event = (over = {}) => ({ verification_token: 'test-kofi-token', kofi_transaction_id: 'tx-' + Date.now() + '-' + (++n), type: 'Donation', amount: '3.00', currency: 'USD', from_name: 'Someone', message: '', ...over });
// Ko-fi posts application/x-www-form-urlencoded with the JSON in a "data" field.
const post = (d) => call(kofi, { method: 'POST', body: 'data=' + encodeURIComponent(JSON.stringify(d)) });
const claim = async (id) => { const code = 'LS-' + require('crypto').randomBytes(3).toString('hex').toUpperCase(); await kv.redis(['SET', 'ls:claim:' + code, id]); return code; };

test('a wrong verification token is refused and grants nothing', async () => {
  const id = uuid(), code = await claim(id);
  const r = await post(event({ verification_token: 'nope', message: code }));
  assert.equal(r.status, 401);
  assert.equal((await C.getRecord(id)).sup.tier, undefined);
});

test('only POST is accepted', async () => {
  assert.equal((await call(kofi, { method: 'GET' })).status, 405);
});

test('a membership payment with a claim code grants that tier for a month, and the code is used up', async () => {
  const id = uuid(), code = await claim(id);
  const r = await post(event({ type: 'Subscription', tier_name: 'Ember', amount: '3.99', message: 'thanks! ' + code }));
  assert.equal(r.status, 200);
  assert.equal(r.body.uuid, id);
  assert.equal(r.body.via, 'claim code');
  const sup = (await C.getRecord(id)).sup;
  assert.equal(sup.tier, 'supporter');
  const days = (Number(sup.until) - Date.now()) / 86400000;
  assert.ok(days > 30 && days < 32, 'about one month: ' + days);
  assert.equal(await kv.redis(['GET', 'ls:claim:' + code]), null);
});

test('Ko-fi retrying the same transaction does not grant twice', async () => {
  const id = uuid(), code = await claim(id);
  const e = event({ type: 'Subscription', tier_name: 'Supporter', message: code });
  await post(e);
  const until1 = (await C.getRecord(id)).sup.until;
  const again = await post(e);
  assert.equal(again.body.duplicate, true);
  assert.equal((await C.getRecord(id)).sup.until, until1);
});

test('Ko-fi tier names: Phoenix / Legend give Phoenix; Ember and the old Supporter / Arcane / Champion give Ember', async () => {
  for (const [name, amount, want] of [['Phoenix', '12.00', 'legend'], ['Legend', '12.00', 'legend'], ['Ember', '3.99', 'supporter'], ['Champion', '6.00', 'supporter'], ['Arcane', '6.00', 'supporter']]) {
    const id = uuid(), code = await claim(id);
    await post(event({ type: 'Subscription', tier_name: name, amount, message: code }));
    assert.equal(C.resolveLook(await C.getRecord(id)).tier, want, name);
  }
});

test('a tier name the site does not know gets the best tier the amount covers, never more', async () => {
  for (const [amount, want] of [['12.00', 'legend'], ['3.99', 'supporter'], ['2.00', 'supporter']]) {
    const id = uuid(), code = await claim(id);
    await post(event({ type: 'Subscription', tier_name: 'Renamed On Ko-fi', amount, message: code }));
    assert.equal(C.resolveLook(await C.getRecord(id)).tier, want, amount);
  }
});

test('a one-off donation becomes store credit plus the Patron badge', async () => {
  const id = uuid(), code = await claim(id);
  await post(event({ amount: '10.00', message: code }));
  const sup = (await C.getRecord(id)).sup;
  assert.equal(sup.tier, undefined, 'no membership time from a donation');
  assert.equal(sup.credit, '1000');
  assert.equal(sup.patron, '1');
  assert.equal(sup.lifetime, '1000');
});

test('a claim code made from a shop item buys it when the donation arrives; the rest stays as credit', async () => {
  const id = uuid(), code = 'LS-' + require('crypto').randomBytes(3).toString('hex').toUpperCase();
  await kv.redis(['SET', 'ls:claim:' + code, id + '|rx-sakura']);
  const r = await post(event({ amount: '7.00', message: 'for the nameplate ' + code }));
  assert.equal(r.body.bought.ok, true);
  const rec = await C.getRecord(id);
  assert.ok(rec.own.has('rx-sakura'));
  assert.equal(rec.sup.credit, '201');
});

test('too small a donation for the item keeps it all as credit and buys nothing', async () => {
  const id = uuid(), code = 'LS-' + require('crypto').randomBytes(3).toString('hex').toUpperCase();
  await kv.redis(['SET', 'ls:claim:' + code, id + '|rx-sakura']);
  const r = await post(event({ amount: '4.00', message: code }));
  assert.equal(r.body.bought.ok, false);
  const rec = await C.getRecord(id);
  assert.ok(!rec.own.has('rx-sakura'));
  assert.equal(rec.sup.credit, '400');
});

test('a Ko-fi shop order with a variation named like an item unlocks it', async () => {
  const id = uuid(), code = await claim(id);
  await post(event({ type: 'Shop Order', amount: '2.50', message: code, shop_items: [{ direct_link_code: 'abc', variation_name: 'Ace of Spades', quantity: 1 }] }));
  assert.ok((await C.getRecord(id)).own.has('ic-spade'));
});

test('a clearly marked Minecraft name in the message is credited', async (t) => {
  const id = uuid();
  mockFetch(t, [[/api\.mojang\.com/, () => ({ json: { id, name: 'KofiNamed' } })]]);
  const r = await post(event({ message: 'ign: KofiNamed' }));
  assert.equal(r.body.uuid, id);
  assert.equal(r.body.via, 'name in message');
});

test('ordinary words are never guessed as a username; unmatched payments wait for review', async (t) => {
  const log = mockFetch(t, []);
  const r = await post(event({ message: 'keep up the great work' }));
  assert.equal(r.body.unclaimed, true);
  assert.equal(log.length, 0);
  const rows = await kv.redis(['LRANGE', 'ls:unclaimed', '0', '0']);
  assert.match(rows[0], /keep up the great work/);
});

test('a claim code made for a gift turns the donation into a gift code, not an item for the buyer', async () => {
  const id = uuid(), code = await claim(id + '|ic-doge|gift');
  const r = await post(event({ amount: '3.50', message: code }));
  assert.equal(r.body.bought.ok, true);
  const o = await C.options(id);
  assert.deepEqual([o.gifts.length, o.credit, o.owned.includes('ic-doge')], [1, 51, false]);
});

test('a claim code for a whole look buys every piece of it', async () => {
  const id = uuid(), code = await claim(id + '|ic-doge,rx-end');
  const r = await post(event({ amount: '8.00', message: code }));
  assert.equal(r.body.bought.ok, true);
  const o = await C.options(id);
  assert.deepEqual([o.owned.includes('ic-doge'), o.owned.includes('rx-end'), o.credit], [true, true, 2]);
});
