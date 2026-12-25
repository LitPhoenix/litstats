// api/_lib/flags.js: country flags in the shop. Every country in img/cosmetics/flags.json ({ code: [name, colour] }, made by
// scripts/art/flags.py) can be bought as a badge (fl-<code>), as a flag behind your name (rx-flag-<code>), or as both
// (set-flag-<code>). They are kept out of the normal catalogue lists: the shop shows one card with a country picker.
'use strict';
const LIST = require('../../img/cosmetics/flags.json');
const ART = 'img/cosmetics/flags/';

/** prices: { badge, plate, set } in cents -> { list, ITEM: { id: item } } */
function build(prices) {
  const ITEM = Object.create(null);
  for (const [code, [name, color]] of Object.entries(LIST)) {
    const b = `fl-${code}`, rx = `rx-flag-${code}`, set = `set-flag-${code}`;
    ITEM[b] = { id: b, slot: 'b', name: `${name} flag`, need: 'shop', kind: 'Flag', flag: code, art: `${ART}${code}.png`, price: prices.badge };
    ITEM[rx] = { id: rx, slot: 'rx', name: `${name} backdrop`, need: 'shop', kind: 'Flag nameplate', flag: code, art: `${ART}${code}-row.png`, card: `${ART}${code}-card.png`, color, price: prices.plate };
    ITEM[set] = { id: set, slot: 'set', name: `${name} flag bundle`, need: 'shop', kind: 'Bundle', flag: code, bundle: [b, rx], price: prices.set };
  }
  return { list: LIST, ITEM };
}
module.exports = { build };
