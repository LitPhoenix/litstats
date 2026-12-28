// Supporter membership, the shop, award badges, store credit and what each player wears.
'use strict';
const crypto = require('crypto');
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
// The shop's badges, nameplates and bundles (and their default prices) come from img/cosmetics/shop.json.
const SHOP = require('./shop').build(require('./shop').load());
const BADGE_PRICE = SHOP.prices.badge, PLATE_PRICE = SHOP.prices.plate;   // US cents
const SET_PRICE = SHOP.prices.set;                     // a standard bundle: one badge + its matching nameplate
const MONTH_PRICE = 399;                               // the "1 month of Ember" shop item (same as the membership)
const PASS = 'pass-mines', PASS_PRICE = 499;           // Lit Mines pass: the game's perks, bought once, kept for good
const PHOENIX_MONTH_PRICE = 1200;                      // the "1 month of Phoenix" shop item (same as the membership)

const badge = (id, name, need, extra = {}) => ({ id, slot: 'b', name, need, art: `img/cosmetics/badges/${id}.png`, ...extra });

// slot: np name style | b badge (up to 3 next to your name) | rx nameplate (art behind your name on leaderboards and
//       your profile card; color tints the row) | fr head frame | font | time (support time bought with credit)
//       | set (a bundle)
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

  ...SHOP.badges,

  { id: 'rx-phoenix', slot: 'rx', name: 'Phoenix', need: 2, desc: 'Golden feathers and sparks. Phoenix only.', art: 'img/cosmetics/plates/phoenix.png', card: 'img/cosmetics/plates/phoenix-card.png', color: '#f5c443' },
  ...SHOP.plates,

  { id: 'fr-ember', slot: 'fr', name: 'Ember frame', need: 1, desc: 'Pixel outline around your head.' },
  { id: 'fr-crown', slot: 'fr', name: 'Crown frame', need: 2, desc: 'Gold outline. Phoenix only.' },
  { id: 'font-faithful', slot: 'font', name: 'Faithful font', need: 1, desc: 'Your name in the Faithful pixel font.' },

  { id: 'month-ember', slot: 'time', name: '1 month of Ember', need: 'shop', price: MONTH_PRICE, kind: 'Membership', tier: 'supporter', desc: 'Ember perks for a month, no subscription.', grant: { tier: 'supporter', months: 1 } },
  { id: 'month-phoenix', slot: 'time', name: '1 month of Phoenix', need: 'shop', price: PHOENIX_MONTH_PRICE, kind: 'Membership', tier: 'legend', desc: 'Phoenix perks for a month, no subscription.', grant: { tier: 'legend', months: 1 } },
  // Ember and Phoenix include the game's perks while they run (hasGamePerks); this keeps them without a membership.
  { id: PASS, slot: 'pass', name: 'Lit Mines pass', need: 'shop', price: PASS_PRICE, kind: 'Game pass', art: 'img/limbo-favicon.png', desc: 'Every Lit Mines perk, forever. One payment.' },
  // Bundles (sets): a badge and its matching nameplate for one price (SET_PRICE, or the bundle's own). Owning a piece
  // already means paying the difference: what the bundle costs minus what the owned pieces cost on their own (never
  // more than the missing pieces bought separately). Either way a whole bundle ends up costing the bundle price.
  ...SHOP.bundles,
];
// Country flags: real shop items, but not in ITEMS, so lists stay short (the shop has one card with a country picker).
const FLAGS = require('./flags').build({ badge: BADGE_PRICE, plate: PLATE_PRICE, set: SET_PRICE });
const partsPrice = (ids) => ids.reduce((s, id) => s + (itemOf(id)?.price || 0), 0);
// A membership is wardrobe access: while active, every member can WEAR every shop badge and nameplate (WEAR), and
// KEEP some forever each calendar month (UTC): Ember one badge, Phoenix two badges or nameplates.
// EARLY_RANK: Phoenix sees new drops (items with a `from:` date) before everyone else.
const KEEP = { 1: { slots: ['b'], n: 1 }, 2: { slots: ['b', 'rx'], n: 2 } };
const WEAR = ['b', 'rx'];
const EARLY_RANK = 2;
// The most an item can cost and still be claimed with a tier's monthly keeps: a month's keeps must stay worth less than
// the month, or one month of membership would be a cheap way to own things. Pricier items can still be bought.
const keepCap = (rank) => {
  const t = Object.values(TIERS).find((x) => x.rank === Number(rank)), k = KEEP[rank];
  return t && k ? Math.floor((t.cents - 1) / k.n) : 0;
};
const monthKey = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);
const nextMonth = (t = Date.now()) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); };
// New drops: give an item  from: '2027-01-01'  and it appears in the shop that day (Phoenix members get it early).
// Limited items: give an item  until: '2027-01-31'  and it leaves the shop after that day (owners keep it forever).
const released = (it, now = Date.now()) => !it.from || now >= Date.parse(it.from);
const forSale = (it, now = Date.now(), early = false) => !!(it && it.need === 'shop' && it.price && (early || released(it, now)) && (!it.until || now < Date.parse(it.until) + 86400000));
const TITLES = {
  1: ['Supporter', 'Night Owl', 'Completionist', 'Achievement Hunter', 'Quester', 'Maxed Out', 'Final Kill', 'Clutch God', 'Void Walker', 'Lobby Legend', 'Speedrunner', 'Professional AFK', 'Touches Grass'],
  2: ['Phoenix', 'Ascended', 'Reborn', 'Mythic', 'Untouchable', 'Eternal Flame', 'Sunbreaker', 'The Final Boss'],
};
const TITLE_ALIAS = { Legend: 'Phoenix' };          // renamed titles: a saved old title shows as the new one
const ALIAS = { 'rx-tint': 'rx-embers', 'rx-glow': 'rx-arcane', 'rx-shimmer': 'rx-phoenix' };   // renamed items
const ACCENTS = ['#ff621a', '#f0b247', '#3ee6e6', '#a78bfa', '#f472b6', '#3fb950', '#5aa7ff'];
const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
// Ids the shop file may not use: everything defined here (name styles, membership badges and nameplate...), renamed
// items and award badges. The shop's own items are left out, so editing them is fine.
const SHOP_IDS = new Set([...SHOP.badges, ...SHOP.plates, ...SHOP.bundles].map((i) => i.id));
const reservedIds = () => new Set([...ITEMS.filter((i) => !SHOP_IDS.has(i.id)).map((i) => i.id), ...Object.keys(ALIAS), ...Object.keys(FLAGS.ITEM), ...Object.keys(AW.BADGES)]);
const TIER_BADGES = new Set([...Object.values(TIERS).map((t) => t.badge), 'b-champion']);
const itemOf = (id) => ITEM[ALIAS[id] || id] || FLAGS.ITEM[id] || AW.BADGES[id] || lookOf(id);
/** A look put together in the shop: up to three badges and one nameplate, written "ic-doge,rx-end". It behaves like a
 *  bundle made on the spot, so buying, gifting and payment codes need nothing special for it. */
function lookOf(id) {
  if (typeof id !== 'string' || !id.includes(',') || id.length > 160) return null;
  const ids = [...new Set(id.split(','))], its = ids.map((i) => (i.includes(',') ? null : itemOf(i)));
  if (ids.length < 2 || its.some((i) => !i || i.need !== 'shop' || !i.price || !['b', 'rx'].includes(i.slot))) return null;
  const plates = its.filter((i) => i.slot === 'rx').length;
  if (plates > 1 || its.length - plates > 3) return null;
  const dates = (k) => its.map((i) => i[k]).filter(Boolean).sort(), names = its.map((i) => i.name + (i.slot === 'rx' && !i.flag ? ' nameplate' : ''));
  const it = { id: its.map((i) => i.id).join(','), slot: 'set', look: true, need: 'shop', kind: 'Look', name: names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1], bundle: its.map((i) => i.id) };
  if (dates('from').length) it.from = dates('from').pop();
  if (dates('until').length) it.until = dates('until')[0];
  it.price = lookPrice(it.bundle, new Set());
  return it;
}
/** What the pieces still missing from a look cost: one by one, or with a bundle that is part of it when that is less. */
function lookPrice(ids, own) {
  const missing = ids.filter((p) => !own.has(p));
  const sets = [...SHOP.bundles, ...ids.map((p) => FLAGS.ITEM[p] && FLAGS.ITEM['set-flag-' + FLAGS.ITEM[p].flag]).filter(Boolean)].filter((s) => !s.starter && forSale(s) && s.bundle.every((p) => ids.includes(p)));
  return Math.min(partsPrice(missing), ...sets.map((s) => priceFor({ own }, s) + partsPrice(missing.filter((p) => !s.bundle.includes(p)))));
}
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
  rec.own.forEach((id) => { if (FLAGS.ITEM[id]?.slot === 'b') out.push(id); });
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
  // a member's flag badge is listed once they wear it (not all 200 of them)
  String(rec.eq.b || '').split(',').forEach((id) => { const f = FLAGS.ITEM[id]; if (f && f.slot === 'b' && included(rec, f, now)) out.push(id); });
  return [...new Set(out)];
}

/** Can this record use the item right now? */
function canUse(rec, id, now = Date.now()) {
  const it = itemOf(id); if (!it) return false;
  if (it.slot === 'b') return wardrobe(rec, now).includes(it.id) || (!!it.flag && included(rec, it, now));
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
/** Names and art for every badge and nameplate a look can contain, sent once with the map:
 *  badges { id: [name, art, kind] }, nameplates { id: [name, art, kind, colour, card art] }. */
function badgeDefs(players) {
  const out = {};
  // flags: only the ones somebody is wearing (players: the public map)
  const worn = new Set(Object.values(players || {}).flatMap((l) => [...(l.b || []), l.rx]).filter((id) => FLAGS.ITEM[id]));
  worn.forEach((id) => { const f = FLAGS.ITEM[id]; out[id] = f.slot === 'b' ? [f.name, f.art, f.kind] : [f.name, f.art, f.kind, f.color, f.card]; });
  ITEMS.filter((i) => i.slot === 'b').forEach((i) => { out[i.id] = [i.name, i.art, i.kind || '']; });
  ITEMS.filter((i) => i.slot === 'rx').forEach((i) => { out[i.id] = [i.name, i.art, i.kind || 'Nameplate', i.color, i.card]; });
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
  if (it.starter && !starterFor(rec)) return { ok: false, error: 'The welcome pack is for people who have nothing from the shop yet.' };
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

/** The welcome pack is only for someone who owns nothing from the shop yet. */
const starterFor = (rec) => ![...rec.own].some((id) => itemOf(id)?.need === 'shop' && id !== PASS);

/* ---------------- gifts ----------------
   A gift is paid for by the buyer and becomes a one-time code. Whoever types the code in (signed in, with their own
   Minecraft account linked) gets the item, so nothing lands on the wrong name and nobody is given something they didn't
   accept. ls:gift:<code> holds a gift nobody has used yet; ls:gifts:<buyer> lists the buyer's codes and who used them. */
const GIFT_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';            // no 0/O, 1/I/L
const newGiftCode = () => 'GIFT-' + [0, 1, 2].map(() => Array.from({ length: 4 }, () => GIFT_ABC[crypto.randomInt(GIFT_ABC.length)]).join('')).join('-');
const cleanGift = (c) => { const s = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GIFT/, ''); return s.length === 12 ? 'GIFT-' + s.match(/.{4}/g).join('-') : null; };

/** Spend store credit on a gift: always the full price, whatever the buyer owns. Returns the code to pass on. */
async function buyGift(uuid, id, name) {
  uuid = cleanUuid(uuid);
  const it = itemOf(id);
  if (!forSale(it) || it.starter) return { ok: false, error: 'That can\'t be sent as a gift.' };
  const key = P + 'sup:' + uuid, left = Number(await kv.redis(['HINCRBY', key, 'credit', String(-it.price)]));
  const back = () => kv.redis(['HINCRBY', key, 'credit', String(it.price)]);
  if (left < 0) { await back(); return { ok: false, error: `Not enough credit: ${it.name} costs ${usd(it.price)}.`, credit: left + it.price, need: -left }; }
  const code = newGiftCode(), t = Date.now(), from = name || (await kv.redis(['HGET', key, 'name'])) || null;
  try { await kv.redis(['SET', P + 'gift:' + code, JSON.stringify({ id: it.id, from: uuid, name: from, price: it.price, t })]); } catch (e) { await back(); throw e; }
  await kv.pipeline([
    ['HSET', P + 'gifts:' + uuid, code, JSON.stringify({ id: it.id, t })], ['HSET', key, 'giftcodes', '1'],
    ['LPUSH', P + 'purchases', JSON.stringify({ t, uuid, id: it.id, price: it.price, name: from, sent: 1 })], ['LTRIM', P + 'purchases', '0', '999'],
  ]);
  return { ok: true, id: it.id, code, credit: left };
}
async function readGift(code) {
  const c = cleanGift(code), raw = c && await kv.redis(['GET', P + 'gift:' + c]);
  if (!raw) return null;
  const g = JSON.parse(raw), it = itemOf(g.id);
  return it ? { code: c, raw, g, it } : null;
}
const NO_GIFT = 'That code isn\'t right, or it has already been used.';
/** What a code holds for this player, without using it. */
async function peekGift(uuid, code) {
  const x = await readGift(code); if (!x) return { ok: false, error: NO_GIFT };
  const rec = await getRecord(uuid), parts = x.it.bundle || (x.it.grant ? [] : [x.it.id]);
  const owned = parts.filter((p) => rec.own.has(p));
  return { ok: true, id: x.it.id, from: x.g.name || null, owned, full: parts.length > 0 && owned.length === parts.length };
}
/** Use a code: the item goes to this player for good. A player who already has all of it keeps the code unused. */
async function redeemGift(uuid, code, name) {
  uuid = cleanUuid(uuid);
  const x = await readGift(code); if (!x) return { ok: false, error: NO_GIFT };
  const { it, g } = x, key = P + 'gift:' + x.code, rec = await getRecord(uuid);
  const missing = it.grant ? [] : (it.bundle || [it.id]).filter((p) => !rec.own.has(p));
  if (!it.grant && !missing.length) return { ok: false, owned: true, error: 'You already have this one. The code still works, so you can pass it on.' };
  if (Number(await kv.redis(['DEL', key])) !== 1) return { ok: false, error: NO_GIFT };          // only one request can win
  let look;
  try { look = await grant(uuid, it.grant ? { ...it.grant, name } : { items: missing, name }); } catch (e) { await kv.redis(['SET', key, x.raw]); throw e; }
  // The item is delivered: from here on nothing may turn it into an error for the person who used the code.
  try {
    await kv.redis(['HSET', P + 'gifts:' + g.from, x.code, JSON.stringify({ id: g.id, t: g.t, to: name || 'a friend', at: Date.now() })]);
    if (g.from !== uuid) await grant(g.from, { gift: true });                                    // the Gifter badge
  } catch (e) { console.error('gift log', e); }
  return { ok: true, id: it.id, from: g.name || null, look };
}
/** The codes this player bought, newest first. Only looked up for someone who has bought one. */
async function giftsOf(rec) {
  if (rec.sup.giftcodes !== '1') return [];
  const flat = (await kv.redis(['HGETALL', P + 'gifts:' + rec.uuid])) || [], out = [];
  for (let i = 0; i < flat.length; i += 2) { try { out.push({ code: flat[i], ...JSON.parse(flat[i + 1]) }); } catch (e) {} }
  return out.sort((a, b) => b.t - a.t).slice(0, 50);
}

/** What this player would pay for an item now. A bundle with pieces already owned costs the difference. */
function priceFor(rec, it) {
  if (it.look) return lookPrice(it.bundle, rec.own);
  if (!it.bundle || it.starter) return it.price;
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
  return { slots: k.slots, n: k.n, used, left: Math.max(0, k.n - used), resets: nextMonth(now), cap: keepCap(rankOf(tier)) };
}
/** Keep one shop item forever, free, as one of this month's membership keeps. */
async function claimFree(uuid, id, name) {
  uuid = cleanUuid(uuid);
  const rec = await getRecord(uuid), pick = freePick(rec), it = itemOf(id), early = rankOf(tierOf(rec.sup)) >= EARLY_RANK;
  if (!pick) return { ok: false, error: 'Keeping an item each month is a membership perk.' };
  if (!forSale(it, Date.now(), early) || it.bundle || it.grant || !pick.slots.includes(it.slot)) return { ok: false, error: pick.slots.includes('rx') ? 'Claim any badge or nameplate.' : 'Ember keeps a badge each month. Phoenix can keep nameplates too.' };
  if (rec.own.has(it.id)) return { ok: false, owned: true, error: 'You already own that.' };
  if (it.price > pick.cap) return { ok: false, error: `Monthly claims cover items up to ${usd(pick.cap)}. This one can be bought.` };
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
  const flagPlates = [...new Set([...rec.own, rec.eq.rx])].map((id) => FLAGS.ITEM[id]).filter((f) => f && f.slot === 'rx');   // owned or worn
  return {
    tier, until: (tier && untils(rec.sup)[tier]) || null, credit: Number(rec.sup.credit || 0),
    owned: [...rec.own], starter: starterFor(rec), gifts: await giftsOf(rec), free: freePick(rec), early: rankOf(tier) >= EARLY_RANK,
    badges: wardrobe(rec), included: ITEMS.filter((i) => included(rec, i) && !rec.own.has(i.id)).map((i) => i.id),
    flags: rankOf(tier) > 0,                             // members can wear any country's flag
    items: [...ITEMS, ...flagPlates].filter((i) => i.slot !== 'b' && i.slot !== 'time' && i.slot !== 'pass').map((i) => ({ id: i.id, slot: i.slot, name: i.name, unlocked: canUse(rec, i.id) })),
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
    .map((r) => ({ t: r.t, id: r.id, uuid: r.uuid, name: r.name || nameOf(r.uuid), ...(r.free ? { free: 1 } : {}), ...(r.sent ? { sent: 1 } : {}) }));
  const awarded = AW.recent().map((r) => ({ t: r.t, id: r.id, uuid: r.uuid, name: nameOf(r.uuid) || r.name }));   // contributor badges etc.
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
  flags: FLAGS.list, tiers: TIERS, awards: Object.values(AW.BADGES), titles: TITLES, accents: ACCENTS,
  items: ITEMS.map(({ grant: _g, ...i }) => ({ ...i, ...(i.need === 'shop' && !released(i) ? { soon: i.from } : {}), ...(i.need === 'shop' && !forSale(i, Date.now(), true) ? { gone: true } : {}) })),
  prices: { badge: BADGE_PRICE, plate: PLATE_PRICE, set: SET_PRICE, month: MONTH_PRICE, pass: PASS_PRICE }, keep: KEEP, wear: WEAR, earlyRank: EARLY_RANK, currency: 'USD',
  keepCap: Object.fromEntries(Object.keys(KEEP).map((r) => [r, keepCap(r)])),
});

module.exports = { PASS, KEEP, WEAR, EARLY_RANK, keepCap, reservedIds, priceFor, untils, tierOf, addTime, setTier, freePick, claimFree, forSale, released, included, wardrobe, TIERS, ITEMS, ITEM, FLAGS, TITLES, ACCENTS, KOFI_SHOP, MONTH_PRICE, BADGE_PRICE, PLATE_PRICE, SET_PRICE, itemOf, usd, cleanUuid, getRecord, badgePool, canUse, resolveLook, publicMap, badgeDefs, rebuild, grant, buy, buyGift, peekGift, redeemGift, revoke, equip, options, stats, catalog };
