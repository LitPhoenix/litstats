// POST /api/kofi: Ko-fi webhook (Ko-fi > Settings > API > Webhook URL = https://api.litstats.com/api/kofi).
// Env: KOFI_VERIFICATION_TOKEN (shown on the same Ko-fi page).
// Who paid, best match first:
//   1. a claim code (LS-XXXXXX) in the Ko-fi message, made on litstats.com/supporter after linking an account
//   2. the Discord account connected to their Ko-fi, if they linked a Minecraft account here
//   3. a Minecraft username written in the message
//   otherwise it waits in ls:unclaimed for you to assign (control centre / POST /api/admin)
// Memberships extend the tier by a month per payment. One-off donations become store credit (cents) to spend in
// the LitStats shop, plus the permanent Patron badge; a claim code made from a shop item ("Buy" on /supporter)
// also buys that item straight away. Ko-fi shop orders unlock items directly (KOFI_SHOP in _lib/cosmetics.js).
'use strict';
const crypto = require('crypto');
const { guard, fail } = require('./_lib/guard');
const C = require('./_lib/cosmetics');
const { resolve, NAME_RE } = require('./_lib/players');
const kv = require('./_kv');

function payload(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = Object.fromEntries(new URLSearchParams(b)); } }
  if (b && typeof b.data === 'string') { try { return JSON.parse(b.data); } catch (e) { return null; } }
  return b && typeof b === 'object' ? b : null;
}
const same = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };

async function whoPaid(d) {
  const msg = String(d.message || '');
  const code = (msg.match(/\bLS-[A-F0-9]{6}\b/i) || [])[0];
  if (code) {
    const v = await kv.redis(['GET', 'ls:claim:' + code.toUpperCase()]);
    if (v) {
      await kv.redis(['DEL', 'ls:claim:' + code.toUpperCase()]);
      const [uuid, item] = String(v).split('|');              // "uuid" or "uuid|item to buy"
      return { uuid, item: item || null, via: 'claim code' };
    }
  }
  if (d.discord_userid) {
    const uuids = await kv.redis(['HGET', 'ls:user:' + d.discord_userid, 'uuids']);
    const first = String(uuids || '').split(',').filter(Boolean)[0];
    if (first) return { uuid: first, via: 'discord' };
  }
  // Only trust a name that is clearly meant as one ("ign: Name", "mc - Name"), or a message that is just a username.
  // Guessing from ordinary words could credit a stranger whose username happens to be a common word.
  const marked = (msg.match(/\b(?:ign|mc|minecraft|username|user|name|player)\s*[:=\-]?\s*([A-Za-z0-9_]{3,16})\b/i) || [])[1];
  const only = /^[A-Za-z0-9_]{3,16}$/.test(msg.trim()) ? msg.trim() : null;
  const candidate = marked || only;
  if (candidate && NAME_RE.test(candidate)) { try { const r = await resolve(candidate); return { uuid: r.uuid, name: r.name || candidate, via: 'name in message' }; } catch (e) {} }
  return null;
}

function grantFor(d) {
  const amount = Number(d.amount) || 0, pence = Math.round(amount * 100), type = String(d.type || '');
  if (type === 'Subscription') {
    // Ko-fi sends the membership tier's name: Ember / Arcane / Phoenix (the old names Supporter / Champion / Legend still work).
    const want = String(d.tier_name || '').trim().toLowerCase();
    const tier = Object.keys(C.TIERS).find((t) => [C.TIERS[t].kofiTier, C.TIERS[t].name, t, ...(C.TIERS[t].legacy || [])].some((n) => String(n).toLowerCase() === want)) || 'supporter';
    return { tier, months: 1, pence };
  }
  if (type === 'Shop Order') {
    const byName = (n) => C.ITEMS.find((i) => i.price && i.name.toLowerCase() === String(n || '').trim().toLowerCase());
    return { pence, items: (d.shop_items || []).map((i) => C.KOFI_SHOP[i.direct_link_code] || byName(i.variation_name)?.id).filter(Boolean) };
  }
  return { credit: pence, pence, patron: true };
}

module.exports = async (req, res) => {
  if (!guard(req, res, { methods: ['POST'], public: true, rate: false })) return;
  const d = payload(req);
  if (!d) return fail(res, 400, 'bad payload');
  if (!process.env.KOFI_VERIFICATION_TOKEN || !same(d.verification_token, process.env.KOFI_VERIFICATION_TOKEN)) return fail(res, 401, 'bad token');
  if (!kv.isConfigured()) return fail(res, 503, 'storage off');
  try {
    const tx = String(d.kofi_transaction_id || d.message_id || '');
    if (tx && (await kv.redis(['SET', 'ls:kofi:tx:' + tx, '1', 'NX', 'EX', String(90 * 86400)])) !== 'OK') return res.status(200).json({ ok: true, duplicate: true });
    const g = grantFor(d), who = await whoPaid(d);
    const record = { t: Date.now(), tx, type: d.type, from: d.from_name, amount: d.amount, currency: d.currency, tier: d.tier_name || null, message: String(d.message || '').slice(0, 300), grant: g };
    if (!who) {
      await kv.pipeline([['LPUSH', 'ls:unclaimed', JSON.stringify(record)], ['LTRIM', 'ls:unclaimed', '0', '499']]);
      return res.status(200).json({ ok: true, unclaimed: true });
    }
    let look = await C.grant(who.uuid, { ...g, name: who.name });
    if (g.tier) await kv.pipeline([['LPUSH', 'ls:purchases', JSON.stringify({ t: Date.now(), uuid: who.uuid, id: 'tier:' + g.tier })], ['LTRIM', 'ls:purchases', '0', '999']]);
    let bought = null;
    if (who.item && g.credit) { bought = await C.buy(who.uuid, who.item); if (bought.ok) look = bought.look; }
    await kv.pipeline([['LPUSH', 'ls:payments', JSON.stringify({ ...record, uuid: who.uuid, via: who.via, bought: bought && bought.ok ? who.item : null })], ['LTRIM', 'ls:payments', '0', '999']]);
    return res.status(200).json({ ok: true, uuid: who.uuid, via: who.via, look, bought: bought ? { item: who.item, ok: bought.ok, error: bought.error || null } : null });
  } catch (e) {
    console.error('kofi', e);
    return fail(res, 500, 'error');      // Ko-fi retries failed deliveries; the transaction id makes retries safe
  }
};
