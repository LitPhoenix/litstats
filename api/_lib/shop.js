// api/_lib/shop.js: the shop's badges, nameplates and bundles. They live in git at img/cosmetics/shop.json, next to
// their art, and are edited from the admin page's Shop tab (see shopedit.js). This turns the file into catalog items.
// Prices in the file are US dollars; items carry cents.
'use strict';
const PATH = 'img/cosmetics/shop.json';
const DEFAULT_PRICES = { badge: 2.99, nameplate: 4.99, bundle: 6.99 };

const cents = (dollars) => Math.round(Number(dollars) * 100);
const key = (id) => String(id).replace(/^rx-/, '');
const badgeArt = (id) => `img/cosmetics/badges/${id}.png`;
const plateArt = (id) => `img/cosmetics/plates/${key(id)}.png`;          // behind the name on leaderboards (640x112)
const cardArt = (id) => `img/cosmetics/plates/${key(id)}-card.png`;      // behind the profile card (512x224)
const dates = (x) => ({ ...(x.from ? { from: x.from } : {}), ...(x.until ? { until: x.until } : {}) });
const has = (v) => v !== undefined && v !== null && v !== '';

// A plain path (not built from PATH), so Vercel's bundler sees the file and ships it with the API.
function load() {
  return require('../../img/cosmetics/shop.json');
}

/** shop.json -> { prices (cents), badges, plates, bundles } as catalog items. */
function build(data = {}) {
  const p = { ...DEFAULT_PRICES, ...(data.prices || {}) };
  const prices = { badge: cents(p.badge), plate: cents(p.nameplate), set: cents(p.bundle) };
  const badges = (data.badges || []).map((b) => ({
    id: b.id, slot: 'b', name: b.name, need: 'shop', kind: 'Badge', art: b.art || badgeArt(b.id),
    price: has(b.price) ? cents(b.price) : prices.badge, ...(b.desc ? { desc: b.desc } : {}), ...(b.group ? { group: b.group } : {}), ...dates(b),
  }));
  const plates = (data.nameplates || []).map((x) => ({
    id: x.id, slot: 'rx', name: x.name, need: 'shop', kind: 'Nameplate', desc: x.desc || '',
    art: x.art || plateArt(x.id), card: x.card || cardArt(x.id), color: x.color || '#888888',
    price: has(x.price) ? cents(x.price) : prices.plate, ...dates(x),
  }));
  const bundles = (data.bundles || []).map((s) => ({
    id: s.id, slot: 'set', name: s.name, need: 'shop', kind: 'Bundle', bundle: [...(s.items || [])],
    price: has(s.price) ? cents(s.price) : prices.set, ...(s.starter ? { starter: true } : {}), ...dates(s),
  }));
  return { prices, badges, plates, bundles };
}

module.exports = { PATH, DEFAULT_PRICES, build, load, cents, badgeArt, plateArt, cardArt };
