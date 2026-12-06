// Share cards (api/card.js): the HTML that chat apps read and the rank tag drawn on the card.
'use strict';
const { call } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const card = require('../api/card');

const text = (parts) => parts.map(([t]) => t).join('');

test('rank tags read like in game', () => {
  assert.equal(text(card.rankParts('MVP+', 'RED').parts), '[MVP+]');
  assert.equal(text(card.rankParts('MVP++', 'GOLD', 'AQUA').parts), '[MVP++]');
  assert.equal(card.rankParts('MVP++', 'GOLD', 'AQUA').c, '#55FFFF');
  assert.equal(card.rankParts('MVP++', 'GOLD', 'GOLD').c, '#FFAA00');
  assert.equal(text(card.rankParts('VIP+').parts), '[VIP+]');
  assert.equal(card.rankParts('NON'), null);
  assert.equal(card.rankParts(''), null);
});

test('bot page has absolute Open Graph image + canonical link to the real page', () => {
  const html = card.botPage('LitPhoenix', 'megawalls');
  assert.match(html, /<meta property="og:image" content="https:\/\/api\.litstats\.com\/api\/card\/litphoenix\.png\?d=\d{8}">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/litstats\.com\/megawalls\?player=LitPhoenix">/);
  assert.match(html, /twitter:card" content="summary_large_image"/);
});

test('an unknown page falls back to the AP tracker', () => {
  assert.match(card.botPage('Abc', 'nope'), /litstats\.com\/ap\?player=Abc/);
});

test('HTML mode answers without any outside call and is cacheable', async (t) => {
  const real = global.fetch; global.fetch = () => { throw new Error('no network in HTML mode'); }; t.after(() => { global.fetch = real; });
  const r = await call(card, { query: { player: 'Tester_1', html: '1', page: 'quest' } });
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /text\/html/);
  assert.match(r.headers['cache-control'], /s-maxage=/);
  assert.match(r.body, /Tester_1 - Quests/);
});

test('names that are not Minecraft names are refused before anything else happens', async () => {
  for (const player of ['', 'a b', '<script>', 'x'.repeat(17)]) {
    const r = await call(card, { query: { player, html: '1' } });
    assert.equal(r.status, 400, JSON.stringify(player));
  }
});
