/* Give a player supporter cosmetics straight in Redis (uses the Upstash vars in .env.local).
   Run from the repo root:
     node scripts/grant.js <name> [tier] [months] [--all-items] [--credit=500] [--np=np-inferno --fr=fr-crown --rx=rx-sakura --b=ic-crown,b-legend --ti=Phoenix --ac=#ff621a --font=font-faithful]
     node scripts/grant.js <name> --item=rx-sakura[,ic-moon] [--bought] [--rx=rx-sakura]   (give items, no membership)
     node scripts/grant.js <name> --show          (just print their current look)
     node scripts/grant.js <name> --revoke
   tier: supporter (Ember) | legend (Phoenix). months default 1. With no tier: Ember, unless --item is given (items only).
   A payment matched to the wrong tier: use the admin page's "Switch to the tier picked above" (keeps the end date).
   --all-items  owns every shop item permanently (owner / staff accounts).
   --item=ids   owns these items forever: shop items, sets, or 'gift' items (made for one player, never sold).
   --bought     also lists the --item items in the shop's "Recently" strip as "<name> bought <item>".
   --credit=N   adds N cents of store credit.
   Award badges (contributors, translators) are not granted here: see img/badges/badges.json and scripts/award.js. */
const fs = require('fs'), path = require('path');
const { parse } = require('../api/_lib/localenv');
for (const rel of ['.env.local', 'scripts/.env.local']) {
  const f = path.join(__dirname, '..', rel); if (!fs.existsSync(f)) continue;
  for (const [k, v] of Object.entries(parse(fs.readFileSync(f, 'utf8')))) if (process.env[k] === undefined) process.env[k] = v;
}
const kv = require('../api/_kv');
const C = require('../api/_lib/cosmetics');
const { resolve } = require('../api/_lib/players');

const args = process.argv.slice(2), flags = {}, pos = [];
for (const a of args) { const m = a.match(/^--([a-z-]+)(?:=(.*))?$/); if (m) flags[m[1]] = m[2] ?? true; else pos.push(a); }
const [name, tierArg, months = '1'] = pos;
const given = typeof flags.item === 'string' ? flags.item.split(',').map((s) => s.trim()).filter(Boolean) : [];
const tier = tierArg || (given.length ? null : 'supporter');

(async () => {
  if (!name) { console.log('usage: node scripts/grant.js <name> [tier] [months] [--all-items] [--np=..]'); process.exit(1); }
  if (!kv.isConfigured()) { console.log('No Upstash variables found in .env.local'); process.exit(1); }
  const who = await resolve(name);
  const display = who.name || name;
  if (flags.show) { const rec = await C.getRecord(who.uuid); console.log(display, who.uuid, JSON.stringify({ sup: rec.sup, own: [...rec.own], eq: rec.eq, look: C.resolveLook(rec) }, null, 1)); return; }
  if (flags.revoke) { console.log(display, 'revoked ->', JSON.stringify(await C.revoke(who.uuid))); return; }
  if (tier && !C.TIERS[tier]) { console.log('tier must be one of', Object.keys(C.TIERS).join(', ')); process.exit(1); }
  const unknown = given.filter((id) => !C.itemOf(id) || C.itemOf(id).need === 'award');
  if (unknown.length) { console.log('unknown item(s):', unknown.join(', '), '(ids are in api/_lib/cosmetics.js ITEMS)'); process.exit(1); }
  if (flags.bought && !given.length) { console.log('--bought needs --item=<ids>'); process.exit(1); }
  const items = [...(flags['all-items'] ? C.ITEMS.filter((i) => i.need === 'shop' && i.slot !== 'time').map((i) => i.id) : []), ...given];
  let look = await C.grant(who.uuid, { ...(tier ? { tier, months: Number(months) || 1 } : {}), items, bought: !!flags.bought, credit: Number(flags.credit) || 0, name: display });
  const loadout = {};
  for (const k of ['np', 'fr', 'rx', 'font', 'ti', 'ac', 'b']) if (typeof flags[k] === 'string') loadout[k] = flags[k];
  if (Object.keys(loadout).length) { const r = await C.equip(who.uuid, loadout); look = r.look; if (r.refused.length) console.log('refused (locked):', r.refused.join(', ')); }
  console.log(`${display} (${who.uuid}) now:`, JSON.stringify(look));
  if (flags.bought) console.log('in the Recently strip as bought:', given.join(', '), '(the shop page caches it for up to 10 minutes)');
  const stats = await C.stats();
  console.log('supporters:', stats.supporters);
})().catch((e) => { console.error(e.message); process.exit(1); });
