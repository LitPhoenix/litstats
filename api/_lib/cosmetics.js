// Supporter membership, the shop, award badges, store credit and what each player wears.
'use strict';
const kv = require('../_kv');
const AW = require('./awards');

const TIERS = {
  // Two memberships. The id is internal (stored in Redis); name is what people see and what the Ko-fi membership tier
  // must be called; cents is the monthly price (used when Ko-fi sends a tier name we don't know). Both wear every shop
  // badge and nameplate while subscribed. What each keeps forever every month is in KEEP below.
  // Rule that keeps buying worth it: one month's keeps are always worth LESS than the month costs, so a one-month
  // membership is never a cheaper way to own an item than buying it (Ember keeps a $2.99 badge for $3.99; Phoenix keeps
  // two items, at most $9.98, for $12). Check this rule whenever a price or KEEP changes.
  supporter: { rank: 1, name: 'Ember', price: '$3.99 / month', cents: 399, kofiTier: 'Ember', np: 'np-ember', fr: null, rx: 'rx-embers', badge: 'b-supporter', legacy: ['Supporter', 'Arcane', 'Champion'] },
  legend: { rank: 2, name: 'Phoenix', price: '$12 / month', cents: 1200, kofiTier: 'Phoenix', np: 'np-gilded', fr: 'fr-crown', rx: 'rx-phoenix', badge: 'b-legend', legacy: ['Legend'] },
};
const TIER_ALIAS = { champion: 'supporter' };           // old Arcane records count as Ember
const MONTH = 31 * 86400 * 1000;
const BADGE_PRICE = 299, PLATE_PRICE = 499;            // US cents
const SET_PRICE = 699;                                 // a standard bundle: one badge + its matching nameplate
const MONTH_PRICE = 399;                               // the "1 month of Ember" shop item (same as the membership)
const PHOENIX_MONTH_PRICE = 1200;                      // the "1 month of Phoenix" shop item (same as the membership)

const badge = (id, name, need, extra = {}) => ({ id, slot: 'b', name, need, art: `img/cosmetics/badges/${id}.png`, ...extra });
const plate = (id, name, need, extra = {}) => ({ id, slot: 'rx', name, need, art: `img/cosmetics/plates/${id.slice(3)}.png`, ...extra });
const shopBadge = (id, name, set) => badge(id, name, 'shop', { price: BADGE_PRICE, kind: 'Badge', set });
const shopPlate = (id, name, desc) => plate(id, name, 'shop', { price: PLATE_PRICE, kind: 'Nameplate', desc });

// slot: np name style | b badge (up to 3 next to your name) | rx nameplate (art behind your name on leaderboards and
//       your profile card) | fr head frame | font | time (support time bought with credit)
// need: tier rank (1-3) | 'patron' | 'auto' (earned, shown automatically) | 'shop' (bought with credit)
//       | 'gift' (never sold or included in a membership: only given out by hand, see scripts/grant.js --item)
const ITEMS = [
  { id: 'np-ember', slot: 'np', name: 'Ember', need: 1, desc: 'Warm flame gradient across your name.' },
  { id: 'np-frost', slot: 'np', name: 'Frost', need: 1, desc: 'Icy blue shimmer.' },
  { id: 'np-blossom', slot: 'np', name: 'Blossom', need: 1, desc: 'Soft pastel pink shimmer.' },
  { id: 'np-aurora', slot: 'np', name: 'Aurora', need: 1, desc: 'Slow green-to-violet aurora.' },
  { id: 'np-void', slot: 'np', name: 'Void', need: 1, desc: 'Deep violet with an End glow.' },
  { id: 'np-gilded', slot: 'np', name: 'Gilded', need: 2, desc: 'Polished gold with a light sweep. Phoenix only.' },
  { id: 'np-inferno', slot: 'np', name: 'Inferno', need: 1, desc: 'Animated fire.' },
  { id: 'np-prism', slot: 'np', name: 'Prism', need: 'gift', desc: 'Full spectrum. Given out by LitStats, never sold.' },

  badge('b-supporter', 'Ember', 'auto', { kind: 'Supporter', desc: 'Shown while you are an Ember member.' }),
  badge('b-legend', 'Phoenix', 'auto', { kind: 'Supporter', desc: 'Shown while you are a Phoenix member.' }),
  badge('b-patron', 'Patron', 'auto', { kind: 'Patron', desc: 'Donated to LitStats. Permanent.' }),
  badge('b-tenure3', '3 months', 'auto', { kind: 'Loyalty', desc: 'Supported for 3 months. Permanent.' }),
  badge('b-tenure6', '6 months', 'auto', { kind: 'Loyalty', desc: 'Supported for 6 months. Permanent.' }),
  badge('b-tenure12', '1 year', 'auto', { kind: 'Loyalty', desc: 'Supported for a year. Permanent.' }),
  badge('b-gifter', 'Gifter', 'auto', { kind: 'Gifter', desc: 'Gifted support to another player.' }),

  shopBadge('ic-spade', 'Ace of Spades', 'High Roller'),
  shopBadge('ic-king', 'King', 'Checkmate'),
  shopBadge('ic-knight', 'Knight', 'Checkmate'),
  shopBadge('ic-rook', 'Rook', 'Checkmate'),
  shopBadge('ic-crown', 'Crown', null),
  shopBadge('ic-sakura', 'Sakura', 'Sakura'),
  shopBadge('ic-angel', 'Angel', 'Seraph'),
  shopBadge('ic-sword', 'Blade', null),
  shopBadge('ic-moon', 'Crescent', 'Moonlight'),
  shopBadge('ic-bolt', 'Thunder', 'Storm'),
  shopBadge('ic-skull', 'Skull', null),
  shopBadge('ic-star', 'Star', null),
  shopBadge('ic-gem', 'Diamond', null),
  shopBadge('ic-clover', 'Lucky Clover', null),
  badge('ic-axolotl', 'Axolotl', 'shop', { price: BADGE_PRICE, kind: 'Badge', art: 'img/badges/axolotl.png' }),

  plate('rx-phoenix', 'Phoenix', 2, { desc: 'Golden feathers and sparks. Phoenix only.' }),
  shopPlate('rx-embers', 'Embers', 'Rising embers.'),
  shopPlate('rx-arcane', 'Arcane', 'Runes and a floating crystal.'),
  shopPlate('rx-end', 'The End', 'A violet world in a starfield.'),
  shopPlate('rx-nether', 'Nether', 'Crimson rock and drifting ash.'),
  shopPlate('rx-sakura', 'Sakura', 'A blossoming branch and falling petals.'),
  shopPlate('rx-moonlight', 'Moonlight', 'A crescent moon over a starry night.'),
  shopPlate('rx-storm', 'Storm', 'Rain, clouds and a forked bolt.'),
  shopPlate('rx-highroller', 'High Roller', 'Card suits and chips on green felt.'),
  shopPlate('rx-checkmate', 'Checkmate', 'A chessboard with a knight.'),
  shopPlate('rx-seraph', 'Seraph', 'Drifting feathers and a halo.'),

  { id: 'fr-ember', slot: 'fr', name: 'Ember frame', need: 1, desc: 'Pixel outline around your head.' },
  { id: 'fr-crystal', slot: 'fr', name: 'Crystal frame', need: 1, desc: 'Double crystal outline.' },
  { id: 'fr-crown', slot: 'fr', name: 'Crown frame', need: 2, desc: 'Gold outline. Phoenix only.' },
  { id: 'font-faithful', slot: 'font', name: 'Faithful font', need: 1, desc: 'Your name in the Faithful pixel font.' },

  { id: 'month-ember', slot: 'time', name: '1 month of Ember', need: 'shop', price: MONTH_PRICE, kind: 'Membership', tier: 'supporter', desc: 'Ember perks for a month, no subscription.', grant: { tier: 'supporter', months: 1 } },
  { id: 'month-phoenix', slot: 'time', name: '1 month of Phoenix', need: 'shop', price: PHOENIX_MONTH_PRICE, kind: 'Membership', tier: 'legend', desc: 'Phoenix perks for a month, no subscription.', grant: { tier: 'legend', months: 1 } },
];
// Bundles (sets): a badge and its matching nameplate for one price (SET_PRICE, or the set's own). Owning a piece
// already means paying the difference: what the bundle costs minus what the owned pieces cost on their own (never more
// than the missing pieces bought separately). Either way a whole bundle ends up costing the bundle price.
const SETS = [
  ['set-sakura', 'Sakura set', ['ic-sakura', 'rx-sakura']],
  ['set-moonlight', 'Moonlight set', ['ic-moon', 'rx-moonlight']],
  ['set-storm', 'Storm set', ['ic-bolt', 'rx-storm']],
  ['set-highroller', 'High Roller set', ['ic-spade', 'rx-highroller']],
  ['set-seraph', 'Seraph set', ['ic-angel', 'rx-seraph']],
  ['set-checkmate', 'Checkmate set', ['ic-knight', 'ic-king', 'ic-rook', 'rx-checkmate'], 999],   // three badges + the nameplate
];
const partsPrice = (ids) => ids.reduce((s, id) => s + (ITEMS.find((i) => i.id === id)?.price || 0), 0);
SETS.forEach(([id, name, parts, price = SET_PRICE]) => ITEMS.push({ id, slot: 'set', name, need: 'shop', kind: 'Bundle', bundle: parts, price }));
// A membership is wardrobe access: while active, every member can WEAR every shop badge and nameplate (WEAR), and
// KEEP some forever each calendar month (UTC): Ember one badge, Phoenix two badges or nameplates.
// EARLY_RANK: Phoenix sees new drops (items with a `from:` date) before everyone else.
const KEEP = { 1: { slots: ['b'], n: 1 }, 2: { slots: ['b', 'rx'], n: 2 } };
const WEAR = ['b', 'rx'];
const EARLY_RANK = 2;
const monthKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);
const nextMonth = (t = Date.now()) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };
// New drops: give an item  from: '2027-01-01'  and it appears in the shop that day (Phoenix members get it early).
// Limited items: give an item  until: '2027-01-31'  and it leaves the shop after that day (owners keep it forever).
const released = (it, now = Date.now()) => !it.from || now >= Date.parse(it.from);
const forSale = (it, now = Date.now(), early = false) => !!(it && it.need === 'shop' && it.price && (early || released(it, now)) && (!it.until || now < Date.parse(it.until) + 86400000));
const TITLES = { 1: ['Supporter', 'Grinder', 'Night Owl', 'Completionist', 'Achievement Hunter', 'Quester', 'Maxed Out'], 2: ['Phoenix', 'Ascended'] };
const TITLE_ALIAS = { Legend: 'Phoenix' };          // renamed titles: a saved old title shows as the new one
const ALIAS = { 'rx-tint': 'rx-embers', 'rx-glow': 'rx-arcane', 'rx-shimmer': 'rx-phoenix' };   // renamed items
const ACCENTS = ['#ff621a', '#f0b247', '#3ee6e6', '#a78bfa', '#f472b6', '#3fb950', '#5aa7ff'];
const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const TIER_BADGES = new Set([...Object.values(TIERS).map((t) => t.badge), 'b-champion']);
const itemOf = (id) => ITEM[ALIAS[id] || id] || AW.BADGES[id] || null;
// Ko-fi shop products (optional; store credit via donations is the main way to buy): "direct_link_code" -> item id.
// A Ko-fi product with variations can also be used: each variation named exactly like an item ("Sakura", "Ace of Spades").
const KOFI_SHOP = {};

const P = 'ls:';
const cleanUuid = (u) => String(u || '').replace(/-/g, '').toLowerCase();
// Membership time is kept per tier (ls:sup fields "until:supporter", "until:legend"), so paying for Ember never
// extends Phoenix time. `until` stays the end of ALL membership time (tenure, admin lists) and `tier` the best tier
// active when it was last written. A record from before per-tier time has only tier + until: that pair counts.
function untils(sup) {
  const out = {};
  Object.keys(TIERS).forEach((t) => { out[t] = Number((sup && sup['until:' + t]) || 0); });
  const perTier = sup && Object.keys(TIERS).some((t) => sup['until:' + t] !== undefined);
  const old = sup && sup.tier && (TIER_ALIAS[sup.tier] || sup.tier);
  if (!perTier && old && TIERS[old]) out[old] = Number(sup.until || 0);
  return out;
}
const tierOf = (sup, now = Date.now()) => {
  const u = untils(sup);
  return Object.keys(TIERS).filter((t) => u[t] > now).sort((a, b) => TIERS[b].rank - TIERS[a].rank)[0] || null;
};
/** ls:sup fields for a set of per-tier end times (until:<tier>, until, and tier when one is active). */
function untilFields(u, now = Date.now()) {
  const f = {};
  Object.keys(TIERS).forEach((t) => { f['until:' + t] = String(Math.max(0, u[t] || 0)); });
  f.until = String(Math.max(0, ...Object.keys(TIERS).map((t) => u[t] || 0)));
  const active = Object.keys(TIERS).filter((t) => u[t] > now).sort((a, b) => TIERS[b].rank - TIERS[a].rank)[0];
  if (active) f.tier = active;
  return f;
}
const rankOf = (tier) => (TIERS[TIER_ALIAS[tier] || tier] ? TIERS[TIER_ALIAS[tier] || tier].rank : 0);
const usd = (cents) => '$' + (cents / 100).toFixed(2);

async function getRecord(uuid) {
  await AW.sync();
  uuid = cleanUuid(uuid);
  const [supFlat, own, eqFlat] = await kv.pipeline([['HGETALL', P + 'sup:' + uuid], ['SMEMBERS', P + 'own:' + uuid], ['HGETALL', P + 'eq:' + uuid]]);
  const obj = (f) => { const o = {}; for (let i = 0; i < (f || []).length; i += 2) o[f[i]] = f[i + 1]; return o; };
  return { uuid, sup: obj(supFlat), own: new Set((own || []).map((i) => ALIAS[i] || i)), eq: obj(eqFlat), aw: AW.ofPlayer(uuid) };
}

/** Badges the player has earned, bought or been given, in the default order: awards, tier, patron, loyalty, gifter,
 *  then shop and gift badges. The first 3 are shown when they haven't picked any (buying a badge puts it on). */
function badgePool(rec, now = Date.now()) {
  const sup = rec.sup, tier = tierOf(sup, now), out = [...(rec.aw || [])];
  if (tier) out.push(TIERS[tier].badge || 'b-' + tier);
  if (sup.patron === '1') out.push('b-patron');
  const months = sup.since ? Math.floor((Math.min(now, Number(sup.until || now)) - Number(sup.since)) / MONTH) : 0;
  if (months >= 12) out.push('b-tenure12'); else if (months >= 6) out.push('b-tenure6'); else if (months >= 3) out.push('b-tenure3');
  if (Number(sup.gifts || 0) > 0) out.push('b-gifter');
  ITEMS.forEach((i) => { if (i.slot === 'b' && (i.need === 'shop' || i.need === 'gift') && rec.own.has(i.id)) out.push(i.id); });
  return [...new Set(out)];
}

/** Can this member wear this shop item without owning it? (wardrobe access) */
function included(rec, it, now = Date.now()) {
  const rank = rankOf(tierOf(rec.sup, now));
  return !!(rank && it && it.need === 'shop' && !it.bundle && !it.grant && WEAR.includes(it.slot) && forSale(it, now, rank >= EARLY_RANK));
}
/** Every badge the player may choose to wear: their own (badgePool) plus, for members, every shop badge. */
function wardrobe(rec, now = Date.now()) {
  const out = badgePool(rec, now);
  ITEMS.forEach((i) => { if (i.slot === 'b' && included(rec, i, now)) out.push(i.id); });
  return [...new Set(out)];
}

/** Can this record use the item right now? */
function canUse(rec, id, now = Date.now()) {
  const it = itemOf(id); if (!it) return false;
  if (it.slot === 'b') return wardrobe(rec, now).includes(it.id);
  if (rec.own.has(it.id) || included(rec, it, now)) return true;
  const sup = rec.sup;
  if (typeof it.need === 'number') return rankOf(tierOf(sup, now)) >= it.need;
  if (it.need === 'patron') return sup.patron === '1';
  return false;                                       // shop and gift items must be owned
}

/** The public look of one player (what every visitor sees), or null if they have nothing to show. */
function resolveLook(rec, now = Date.now()) {
  const tier = tierOf(rec.sup, now), eq = rec.eq;
  const pool = badgePool(rec, now), wearable = wardrobe(rec, now);
  // a picked membership badge always shows the tier they have now (Ember flame / Phoenix feather)
  const mine = tier ? TIERS[tier].badge : null;
  const chosen = [...new Set(String(eq.b || '').split(',').filter(Boolean).map((b) => (mine && TIER_BADGES.has(b) ? mine : b)))].filter((b) => wearable.includes(b));
  const pick = (slot, fallback) => {
    const v = ALIAS[eq[slot]] || eq[slot];
    if (v === 'none') return null;
    return v && canUse(rec, v, now) ? v : fallback;
  };
  const look = {
    tier, name: rec.sup.name || null,
    np: pick('np', tier ? TIERS[tier].np : null),
    fr: pick('fr', tier ? TIERS[tier].fr : null),
    rx: pick('rx', tier ? TIERS[tier].rx : null),
    font: eq.font && canUse(rec, eq.font, now) ? eq.font : null,
    ti: tier && eq.ti && Object.entries(TITLES).some(([r, l]) => rankOf(tier) >= +r && l.includes(TITLE_ALIAS[eq.ti] || eq.ti)) ? (TITLE_ALIAS[eq.ti] || eq.ti) : null,
    ac: tier && ACCENTS.includes(eq.ac) ? eq.ac : null,
    b: (eq.b === '' ? [] : chosen.length ? chosen : pool).slice(0, 3),     // '' = the player turned every badge off
  };
  const has = look.tier || look.b.length || look.np || look.fr || look.rx;
  return has ? look : null;
}

async function readMap() {
  try { return JSON.parse((await kv.redis(['GET', P + 'cosmap'])) || '{}'); } catch (e) { return {}; }
}
/** Recompute one player's entry in ls:cosmap. Stores the raw record so expiry can be applied at read time. */
async function rebuild(uuid) {
  const rec = await getRecord(uuid), map = await readMap();
  const raw = { s: rec.sup, o: [...rec.own], e: rec.eq };
  if (Object.keys(rec.sup).length || rec.own.size || (rec.aw.length && Object.keys(rec.eq).length)) map[rec.uuid] = raw; else delete map[rec.uuid];
  await kv.redis(['SET', P + 'cosmap', JSON.stringify(map)]);
  return resolveLook(rec);
}
/** Public map with expiry applied now: { uuid: look }. Award holders are included even without a Redis record. */
async function publicMap() {
  await AW.sync();
  const map = await readMap(), now = Date.now(), out = {};
  const add = (uuid, raw) => {
    const look = resolveLook({ uuid, sup: raw.s || {}, own: new Set((raw.o || []).map((i) => ALIAS[i] || i)), eq: raw.e || {}, aw: AW.ofPlayer(uuid) }, now);
    if (look) out[uuid] = look;
  };
  for (const [uuid, raw] of Object.entries(map)) add(uuid, raw);
  for (const uuid of AW.holders()) if (!out[uuid]) add(uuid, {});
  return out;
}
/** Names and art for every badge id a look can contain: { id: [name, art, kind] } (sent once with the map). */
function badgeDefs() {
  const out = {};
  ITEMS.filter((i) => i.slot === 'b').forEach((i) => { out[i.id] = [i.name, i.art, i.kind || '']; });
  Object.values(AW.BADGES).forEach((b) => { out[b.id] = [b.name, b.art, b.kind]; });
  return out;
}

/**
 * Give a player support time, store credit and/or items.
 * @param o.tier     'supporter' (old ids 'champion' / 'legend' count as it)
 * @param o.months   months to add (default 1 when a tier is given)
 * @param o.pence    amount paid in cents, added to the lifetime total (name kept for old records)
 * @param o.credit   store credit to add, in cents (one-off donations)
 * @param o.patron   one-off donation: permanent Patron badge
 * @param o.items    item ids to own forever (shop purchases, or gifts)
 * @param o.name     current Minecraft name (for the supporters wall)
 * @param o.bought   also log o.items in ls:purchases, so the shop's "Recently" strip shows them as bought
 */
async function grant(uuid, o = {}) {
  uuid = cleanUuid(uuid);
  if (!/^[0-9a-f]{32}$/.test(uuid)) throw new Error('bad uuid');
  const rec = await getRecord(uuid), sup = rec.sup, now = Date.now(), cmds = [];
  const fields = {};
  if (o.tier) o.tier = TIER_ALIAS[o.tier] || o.tier;
  if (o.tier && TIERS[o.tier]) {
    const months = Math.max(1, Number(o.months) || 1);
    const u = untils(sup);
    u[o.tier] = Math.max(now, u[o.tier]) + months * MONTH;     // only this tier's time grows: Ember never extends Phoenix
    Object.assign(fields, untilFields(u, now));
    if (!sup.since || Number(sup.until || 0) < now - 45 * 86400000) fields.since = String(now);   // tenure restarts after a 45+ day gap
  }
  if (o.pence) fields.lifetime = String(Number(sup.lifetime || 0) + Math.round(o.pence));
  if (o.patron) fields.patron = '1';
  if (o.name) fields.name = String(o.name).slice(0, 16);
  if (o.gift) fields.gifts = String(Number(sup.gifts || 0) + 1);
  const items = (o.items || []).flatMap((i) => (itemOf(i)?.bundle || [i])).map((i) => itemOf(i)).filter((i) => i && i.need !== 'award' && i.slot !== 'time' && i.slot !== 'set').map((i) => i.id);
  if (Object.keys(fields).length) cmds.push(['HSET', P + 'sup:' + uuid, ...Object.entries(fields).flat()]);
  if (Number(o.credit) > 0) cmds.push(['HINCRBY', P + 'sup:' + uuid, 'credit', String(Math.round(o.credit))]);
  if (items.length) cmds.push(['SADD', P + 'own:' + uuid, ...items]);
  // a given item logged like a purchase: sets stay one entry (the set's own id), like buying one
  const logged = o.bought ? [...new Set((o.items || []).map((i) => itemOf(i)).filter((i) => i && i.need !== 'award' && i.slot !== 'time').map((i) => i.id))] : [];
  if (logged.length) cmds.push(['LPUSH', P + 'purchases', ...logged.map((id) => JSON.stringify({ t: now, uuid, id, price: 0, gift: 1, name: o.name || null }))], ['LTRIM', P + 'purchases', '0', '999']);
  cmds.push(['SADD', P + 'supporters', uuid]);
  await kv.pipeline(cmds);
  return rebuild(uuid);
}

/** Spend store credit on a shop item. Never lets credit go below zero. (name: so the buy shows in "Recently".) */
async function buy(uuid, id, name) {
  uuid = cleanUuid(uuid);
  const it = itemOf(id);
  if (!forSale(it, Date.now(), true)) return { ok: false, error: 'That is not for sale.' };
  const rec = await getRecord(uuid);
  if (!forSale(it, Date.now(), rankOf(tierOf(rec.sup)) >= EARLY_RANK)) return { ok: false, error: 'That is not out yet.' };
  const missing = it.bundle ? it.bundle.filter((p) => !rec.own.has(p)) : null;
  if ((it.bundle && !missing.length) || (!it.bundle && !it.grant && rec.own.has(it.id))) return { ok: false, owned: true, error: 'You already own that.' };
  const price = priceFor(rec, it);
  const left = Number(await kv.redis(['HINCRBY', P + 'sup:' + uuid, 'credit', String(-price)]));
  if (left < 0) {
    await kv.redis(['HINCRBY', P + 'sup:' + uuid, 'credit', String(price)]);
    return { ok: false, error: `Not enough credit: ${it.name} costs ${usd(price)}.`, credit: left + price, need: -left };
  }
  await kv.pipeline([['LPUSH', P + 'purchases', JSON.stringify({ t: Date.now(), uuid, id: it.id, price, name: name || null })], ['LTRIM', P + 'purchases', '0', '999']]);
  if (it.grant) return { ok: true, id: it.id, credit: left, look: await grant(uuid, { ...it.grant, name }) };
  await grant(uuid, { items: missing || [it.id], name });
  return { ok: true, id: it.id, credit: left, look: await wearNow(uuid, it.bundle || [it.id]) };
}

/** Put just-bought (or kept) items on: badges go first in the line-up of three, a nameplate replaces the current one. */
async function wearNow(uuid, ids) {
  const rec = await getRecord(uuid), shown = resolveLook(rec)?.b || [];
  const bs = ids.filter((i) => itemOf(i)?.slot === 'b'), rx = ids.find((i) => itemOf(i)?.slot === 'rx');
  const loadout = {};
  if (bs.length) loadout.b = [...bs, ...shown.filter((x) => !bs.includes(x))].slice(0, 3).join(',');
  if (rx) loadout.rx = rx;
  return Object.keys(loadout).length ? (await equip(uuid, loadout)).look : resolveLook(rec);
}

/** What this player would pay for an item now. A bundle with pieces already owned costs the difference. */
function priceFor(rec, it) {
  if (!it.bundle) return it.price;
  const missing = it.bundle.filter((p) => !rec.own.has(p)), owned = it.bundle.filter((p) => rec.own.has(p));
  return Math.max(0, Math.min(partsPrice(missing), it.price - partsPrice(owned)));
}

/** How many items this member can still keep this month. Counted in the ls:sup field "free:<YYYY-MM>"
 *  (an older record may instead have free = "<YYYY-MM>", which counts as one). */
function freePick(rec, now = Date.now()) {
  const tier = tierOf(rec.sup, now);
  if (!tier) return null;
  const k = KEEP[rankOf(tier)], month = monthKey(now);
  const used = Number(rec.sup['free:' + month] || 0) + (rec.sup.free === month ? 1 : 0);
  return { slots: k.slots, n: k.n, used, left: Math.max(0, k.n - used), resets: nextMonth(now) };
}
/** Keep one shop item forever, free, as one of this month's membership keeps. */
async function claimFree(uuid, id, name) {
  uuid = cleanUuid(uuid);
  const rec = await getRecord(uuid), pick = freePick(rec), it = itemOf(id), early = rankOf(tierOf(rec.sup)) >= EARLY_RANK;
  if (!pick) return { ok: false, error: 'Keeping an item each month is a membership perk.' };
  if (!forSale(it, Date.now(), early) || it.bundle || it.grant || !pick.slots.includes(it.slot)) return { ok: false, error: pick.slots.includes('rx') ? 'Claim any badge or nameplate.' : 'Ember keeps a badge each month. Phoenix can keep nameplates too.' };
  if (rec.own.has(it.id)) return { ok: false, owned: true, error: 'You already own that.' };
  const full = { ok: false, used: true, error: "You've kept this month's item" + (pick.n > 1 ? 's' : '') + '.' };
  if (!pick.left) return full;
  const now = Date.now(), month = monthKey(now), field = 'free:' + month;
  const legacy = rec.sup.free === month ? 1 : 0;               // an older record's single pick this month
  const n = Number(await kv.redis(['HINCRBY', P + 'sup:' + uuid, field, '1'])) + legacy;   // atomic: two tabs can't both win
  if (n > pick.n) { await kv.redis(['HINCRBY', P + 'sup:' + uuid, field, '-1']); return full; }
  const last = 'free:' + monthKey(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), 0));   // last month's counter
  await kv.pipeline([['HDEL', P + 'sup:' + uuid, last], ['LPUSH', P + 'purchases', JSON.stringify({ t: now, uuid, id: it.id, price: 0, free: 1, name: name || null })], ['LTRIM', P + 'purchases', '0', '999']]);
  await grant(uuid, { items: [it.id], name });
  return { ok: true, id: it.id, left: pick.n - n, look: await wearNow(uuid, [it.id]) };
}

/** Add (or with negative days, remove) membership time. tier: which tier gets it; default the one they have now,
 *  else the last one they had, else Ember. */
async function addTime(uuid, days, tier) {
  uuid = cleanUuid(uuid);
  days = Number(days) || 0;
  const rec = await getRecord(uuid), sup = rec.sup, now = Date.now(), u = untils(sup);
  const last = TIER_ALIAS[sup.tier] || sup.tier;
  const t = TIERS[tier] ? tier : tierOf(sup, now) || (TIERS[last] ? last : 'supporter');
  u[t] = days > 0 ? Math.max(now, u[t]) + days * 86400000 : Math.max(0, u[t] + days * 86400000);
  const fields = untilFields(u, now);
  if (days > 0 && (!sup.since || Number(sup.until || 0) < now - 45 * 86400000)) fields.since = String(now);
  await kv.pipeline([['HSET', P + 'sup:' + uuid, ...Object.entries(fields).flat()], ['SADD', P + 'supporters', uuid]]);
  return { tier: t, until: u[t], look: await rebuild(uuid) };
}

/** Move a player's membership time to another tier, keeping the end date (e.g. they paid for Phoenix on Ko-fi but
 *  were matched as Ember). Needs an active membership. */
async function setTier(uuid, tier) {
  uuid = cleanUuid(uuid);
  if (!TIERS[tier]) throw Object.assign(new Error('unknown tier'), { status: 400 });
  const rec = await getRecord(uuid), now = Date.now(), u = untils(rec.sup);
  const end = Math.max(0, ...Object.values(u));
  if (end <= now) throw Object.assign(new Error('No active membership to change. Add time first.'), { status: 400 });
  Object.keys(u).forEach((t) => { u[t] = t === tier ? end : 0; });
  await kv.redis(['HSET', P + 'sup:' + uuid, ...Object.entries(untilFields(u, now)).flat()]);
  return { tier, until: end, look: await rebuild(uuid) };
}

/** Remove support (refunds / chargebacks). Keeps owned items unless asked. */
async function revoke(uuid, { items = false } = {}) {
  uuid = cleanUuid(uuid);
  const cmds = [['HSET', P + 'sup:' + uuid, 'until', '0', ...Object.keys(TIERS).flatMap((t) => ['until:' + t, '0'])]];
  if (items) cmds.push(['DEL', P + 'own:' + uuid]);
  await kv.pipeline(cmds);
  return rebuild(uuid);
}

/** Save a loadout. Unknown or locked items are refused (returned in `refused`). */
async function equip(uuid, loadout = {}) {
  const rec = await getRecord(uuid), refused = [], eq = {};
  for (const slot of ['np', 'fr', 'rx', 'font']) {
    const id = loadout[slot]; if (id === undefined) continue;
    if (id === 'none' || id === '' || id === null) { eq[slot] = slot === 'font' ? '' : 'none'; continue; }
    const it = itemOf(id);
    if (it && it.slot === slot && canUse(rec, it.id)) eq[slot] = it.id; else refused.push(id);
  }
  if (loadout.b !== undefined) {
    const list = (Array.isArray(loadout.b) ? loadout.b : String(loadout.b).split(',')).filter(Boolean);
    const okb = list.filter((b) => itemOf(b)?.slot === 'b' && canUse(rec, b)).slice(0, 3);
    list.filter((b) => !okb.includes(b)).forEach((b) => refused.push(b));
    eq.b = okb.join(',');
  }
  const tier = tierOf(rec.sup);
  if (loadout.ti !== undefined) { if (!loadout.ti || Object.entries(TITLES).some(([r, l]) => rankOf(tier) >= +r && l.includes(loadout.ti))) eq.ti = loadout.ti || ''; else refused.push(loadout.ti); }
  if (loadout.ac !== undefined) { if (!loadout.ac || (tier && ACCENTS.includes(loadout.ac))) eq.ac = loadout.ac || ''; else refused.push(loadout.ac); }
  if (Object.keys(eq).length) await kv.redis(['HSET', P + 'eq:' + rec.uuid, ...Object.entries(eq).flat()]);
  return { look: await rebuild(rec.uuid), refused };
}

/** What a player may choose from (for the loadout editor and the shop). */
async function options(uuid) {
  const rec = await getRecord(uuid), tier = tierOf(rec.sup);
  return {
    tier, until: (tier && untils(rec.sup)[tier]) || null, credit: Number(rec.sup.credit || 0),
    owned: [...rec.own], free: freePick(rec), early: rankOf(tier) >= EARLY_RANK,
    badges: wardrobe(rec), included: ITEMS.filter((i) => included(rec, i) && !rec.own.has(i.id)).map((i) => i.id),
    items: ITEMS.filter((i) => i.slot !== 'b' && i.slot !== 'time').map((i) => ({ id: i.id, slot: i.slot, name: i.name, unlocked: canUse(rec, i.id) })),
    titles: Object.entries(TITLES).filter(([r]) => rankOf(tier) >= +r).flatMap(([, l]) => l),
    accents: tier ? ACCENTS : [],
    equipped: rec.eq, look: resolveLook(rec),
  };
}

/** Live numbers for the shop: supporter count, what people recently bought and how many own each item. */
async function stats() {
  const [supporters, recentRaw, mapRaw] = await kv.pipeline([['SCARD', P + 'supporters'], ['LRANGE', P + 'purchases', '0', '15'], ['GET', P + 'cosmap']]);
  let map = {}; try { map = JSON.parse(mapRaw || '{}'); } catch (e) {}
  const owners = {};
  Object.values(map).forEach((raw) => (raw.o || []).forEach((id) => { const k = ALIAS[id] || id; owners[k] = (owners[k] || 0) + 1; }));
  const nameOf = (uuid) => (map[uuid] && map[uuid].s && map[uuid].s.name) || null;
  const bought = (recentRaw || []).map((r) => { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Boolean)
    .map((r) => ({ t: r.t, id: r.id, uuid: r.uuid, name: r.name || nameOf(r.uuid), ...(r.free ? { free: 1 } : {}) }));
  const awarded = AW.recent().map((r) => ({ t: r.t, id: r.id, name: nameOf(r.uuid) || r.name }));   // contributor badges etc.
  const ranked = [...bought, ...awarded].sort((a, b) => b.t - a.t).slice(0, 16);
  // Buys logged before the name was stored on the record have no name here; fill them from the player cache
  // (ls:p:<uuid>.name) so real purchases still show. Bounded to the 16 newest; the catalog reply is CDN-cached.
  const missing = ranked.filter((r) => !r.name && r.uuid);
  if (missing.length) {
    const got = await kv.pipeline(missing.map((r) => ['HGET', P + 'p:' + r.uuid, 'name']));
    missing.forEach((r, i) => { if (got[i]) r.name = got[i]; });
  }
  const recent = ranked.filter((r) => r.name).slice(0, 8).map(({ uuid, ...r }) => r);
  return { supporters: Number(supporters || 0), recent, owners };
}

const catalog = () => ({
  tiers: TIERS, awards: Object.values(AW.BADGES), titles: TITLES, accents: ACCENTS,
  items: ITEMS.map(({ grant: _g, ...i }) => ({ ...i, ...(i.need === 'shop' && !released(i) ? { soon: i.from } : {}), ...(i.need === 'shop' && !forSale(i, Date.now(), true) ? { gone: true } : {}) })),
  prices: { badge: BADGE_PRICE, plate: PLATE_PRICE, set: SET_PRICE, month: MONTH_PRICE }, keep: KEEP, wear: WEAR, earlyRank: EARLY_RANK, currency: 'USD',
});

module.exports = { KEEP, WEAR, EARLY_RANK, priceFor, untils, tierOf, addTime, setTier, freePick, claimFree, forSale, released, included, wardrobe, TIERS, ITEMS, ITEM, TITLES, ACCENTS, KOFI_SHOP, MONTH_PRICE, BADGE_PRICE, PLATE_PRICE, SET_PRICE, itemOf, usd, cleanUuid, getRecord, badgePool, canUse, resolveLook, publicMap, badgeDefs, rebuild, grant, buy, revoke, equip, options, stats, catalog };
