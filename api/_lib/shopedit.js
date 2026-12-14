// api/_lib/shopedit.js: checks and applies one change to the shop file (img/cosmetics/shop.json) from the admin page's
// Shop tab: add or edit a badge, nameplate or bundle (with its pictures), take one out of the shop or put it back,
// delete one nobody owns, reorder a list, or change the default prices. Pure: it gets the current file and returns the new
// file plus the pictures to write (github.js saves them as one commit), or throws a message for the person editing.
// problems() is also run on the real file by the tests and before every deploy (scripts/checkshop.js).
'use strict';
const crypto = require('crypto');
const S = require('./shop');

const KINDS = {
  badge: { list: 'badges', prefix: 'ic-', word: 'badge' },
  nameplate: { list: 'nameplates', prefix: 'rx-', word: 'nameplate' },
  bundle: { list: 'bundles', prefix: 'set-', word: 'bundle' },
};
const ORDER = ['id', 'name', 'desc', 'price', 'color', 'art', 'card', 'items', 'from', 'until'];   // field order in the file
const MAX_ART = 1024 * 1024;
const DAY = 86400000;
const oops = (msg) => Object.assign(new Error(msg), { status: 400 });
const has = (v) => v !== undefined && v !== null && v !== '';
const ARTPATH = /^img\/[a-z0-9/_.-]+\.png(\?v=[0-9a-f]{6,40})?$/;
const fileOf = (art) => String(art || '').split('?')[0];

const slug = (name) => String(name).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');
const dollars = (cents) => '$' + (cents / 100).toFixed(2);
const day = (t) => new Date(t).toISOString().slice(0, 10);

/** "2.99", "$2.99" or 2.99 -> 2.99; '' -> null (use the default price). Throws on anything else. */
function price(v, label = 'The price') {
  if (!has(v)) return null;
  const s = String(v).replace(/[$\s]/g, '');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) throw oops(`${label} should look like 2.99.`);
  const n = Number(s);
  if (n < 0.5 || n > 99.99) throw oops(`${label} has to be between $0.50 and $99.99.`);
  return n;
}
function text(v, label, max, required) {
  const s = String(v ?? '').trim().replace(/\s+/g, ' ');
  if (!s && required) throw oops(`${label} is needed.`);
  if (s.length > max) throw oops(`${label} is too long (${s.length} letters). Keep it under ${max + 1}.`);
  if (/[<>"\\\u0000-\u001f]/.test(s)) throw oops(`${label} can't contain < > " or \\.`);
  return s;
}
function date(v, label) {
  if (!has(v)) return null;
  const s = String(v).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) throw oops(`${label} should be a date like 2027-01-31.`);
  return s;
}

/** A picture sent from the admin page (a data: URL or bare base64) -> { buf, w, h }, PNG only. */
function png(input, label) {
  const buf = Buffer.from(String(input || '').replace(/^data:[^,]*,/, ''), 'base64');
  if (buf.length > MAX_ART) throw oops(`${label} is too big (${Math.round(buf.length / 1024)} KB). Keep pictures under 1 MB.`);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length < 24 || sig.some((b, i) => buf[i] !== b) || buf.toString('ascii', 12, 16) !== 'IHDR') throw oops(`${label} has to be a PNG picture. Save it as .png and try again.`);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  if (!w || !h || w > 2048 || h > 2048) throw oops(`${label} is ${w}x${h} pixels. Keep pictures at most 2048 pixels wide and tall.`);
  return { buf, w, h };
}
const versioned = (path, buf) => `${path}?v=${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8)}`;

/** The shop file as text: one item per line, fields in the same order every time, so changes are easy to read. */
function format(data) {
  const val = (v) => (Array.isArray(v) ? '[' + v.map((x) => JSON.stringify(x)).join(', ') + ']' : JSON.stringify(v));
  const obj = (o, keys) => '{ ' + keys.filter((k) => has(o[k])).map((k) => `${JSON.stringify(k)}: ${val(o[k])}`).join(', ') + ' }';
  const item = (o) => obj(o, [...ORDER, ...Object.keys(o).filter((k) => !ORDER.includes(k)).sort()]);
  const list = (name) => `  ${JSON.stringify(name)}: [\n${(data[name] || []).map((o) => '    ' + item(o)).join(',\n')}\n  ]`;
  const p = data.prices || {};
  return '{\n'
    + (has(data.about) ? `  "about": ${JSON.stringify(data.about)},\n` : '')
    + `  "prices": ${obj(p, ['badge', 'nameplate', 'bundle'])},\n`
    + ['badges', 'nameplates', 'bundles'].map(list).join(',\n') + '\n}\n';
}

/** Everything wrong with a shop file, as sentences ([] when it's fine). taken: ids used elsewhere on the site
 *  (name styles, membership badges, awards...), which shop items may not reuse. */
function problems(data, taken = new Set()) {
  const out = [];
  if (!data || typeof data !== 'object') return ['The shop file is not a JSON object.'];
  const p = { ...S.DEFAULT_PRICES, ...(data.prices || {}) };
  for (const k of ['badge', 'nameplate', 'bundle']) { try { if (price(p[k]) === null) out.push(`The default ${k} price is missing.`); } catch (e) { out.push(`Default ${k} price: ${e.message}`); } }
  const seen = new Set(), byId = {};
  for (const [kind, K] of Object.entries(KINDS)) {
    if (data[K.list] !== undefined && !Array.isArray(data[K.list])) { out.push(`"${K.list}" should be a list.`); continue; }
    for (const it of data[K.list] || []) {
      const label = `${K.word} "${(it && (it.name || it.id)) || '?'}"`;
      if (!it || typeof it !== 'object') { out.push(`A ${K.word} entry is not an object.`); continue; }
      if (!/^(ic|rx|set)-[a-z0-9]+(-[a-z0-9]+)*$/.test(it.id || '') || !it.id.startsWith(K.prefix)) out.push(`The ${label} has the id "${it.id}". ${K.word[0].toUpperCase() + K.word.slice(1)} ids start with ${K.prefix} and use only a-z, 0-9 and -.`);
      if (seen.has(it.id)) out.push(`Two items use the id "${it.id}".`);
      if (taken.has(it.id)) out.push(`The id "${it.id}" is already used by something else on the site.`);
      seen.add(it.id); byId[it.id] = { ...it, kind };
      try { text(it.name, `The ${label} name`, 30, true); } catch (e) { out.push(e.message); }
      try { text(it.desc, `The ${label} description`, 80); } catch (e) { out.push(e.message); }
      try { price(it.price, `The ${label} price`); } catch (e) { out.push(e.message); }
      let from = null, until = null;
      try { from = date(it.from, `The ${label} start date`); } catch (e) { out.push(e.message); }
      try { until = date(it.until, `The ${label} end date`); } catch (e) { out.push(e.message); }
      if (from && until && until < from) out.push(`The ${label} leaves the shop before it comes out.`);
      for (const f of ['art', 'card']) if (has(it[f]) && !ARTPATH.test(it[f])) out.push(`The ${label} picture path "${it[f]}" should be a .png under img/.`);
      if (kind === 'nameplate' && !/^#[0-9a-f]{6}$/i.test(it.color || '')) out.push(`The ${label} needs a colour like #ff8fb6.`);
    }
  }
  const built = S.build(data), cost = Object.fromEntries([...built.badges, ...built.plates].map((i) => [i.id, i.price]));
  for (const b of built.bundles) {
    const parts = b.bundle;
    if (parts.length < 2 || new Set(parts).size !== parts.length) { out.push(`The bundle "${b.name}" needs at least two different items.`); continue; }
    const missing = parts.filter((id) => !cost[id]);
    if (missing.length) { out.push(`The bundle "${b.name}" includes ${missing.join(', ')}, which ${missing.length > 1 ? 'are' : 'is'} not a shop badge or nameplate.`); continue; }
    if (parts.filter((id) => id.startsWith('rx-')).length !== 1 || !parts.some((id) => id.startsWith('ic-'))) out.push(`The bundle "${b.name}" needs exactly one nameplate and at least one badge.`);
    const sum = parts.reduce((s, id) => s + cost[id], 0);
    if (b.price > sum) out.push(`The bundle "${b.name}" costs ${dollars(b.price)}, more than its items bought one by one (${dollars(sum)}).`);
  }
  return out;
}

const findIn = (data, kind, id) => {
  const K = KINDS[kind]; if (!K) throw oops('Pick badge, nameplate or bundle.');
  const list = data[K.list] = data[K.list] || [];
  const i = list.findIndex((x) => x.id === id);
  return { K, list, i, it: list[i] };
};

/**
 * Apply one change. ctx: { taken: Set of ids used elsewhere, owners: { id: how many players own it }, now }.
 * Returns { data, files: [{ path, content }] (content null = delete), message, id }.
 */
function apply(current, change = {}, ctx = {}) {
  const data = JSON.parse(JSON.stringify(current || {}));
  const now = ctx.now || Date.now(), taken = ctx.taken || new Set(), owners = ctx.owners || {};
  const files = [];
  let message = '', id = change.id || (change.item && change.item.id) || null;
  const op = change.op || 'save';

  if (op === 'prices') {
    const p = change.prices || {};
    data.prices = { badge: price(p.badge, 'The badge price'), nameplate: price(p.nameplate, 'The nameplate price'), bundle: price(p.bundle, 'The bundle price') };
    if (Object.values(data.prices).some((v) => v === null)) throw oops('Fill in all three default prices.');
    message = `Shop: default prices badge $${data.prices.badge}, nameplate $${data.prices.nameplate}, bundle $${data.prices.bundle}`;
  } else if (op === 'save') {
    const kind = change.kind, input = change.item || {};
    const { K, list, it: old } = findIn(data, kind, input.id || '\u0000');
    if (input.id && !old) throw oops('That item is no longer in the shop file. Reload the page and try again.');
    const name = text(input.name, 'The name', 30, true);
    id = old ? old.id : K.prefix + slug(name);
    if (!old) {
      if (id === K.prefix) throw oops('Use some letters or numbers in the name.');
      const clash = Object.values(KINDS).some((k) => (data[k.list] || []).some((x) => x.id === id));
      if (clash || taken.has(id)) throw oops(`There is already a ${K.word} called "${name}" (or something with that name). Pick a different name.`);
    }
    const next = { ...(old || {}), id, name };
    const set = (k, v) => { if (has(v)) next[k] = v; else delete next[k]; };
    set('price', price(input.price));
    set('from', date(input.from, 'The start date'));
    set('until', date(input.until, 'The end date'));
    if (kind !== 'bundle') set('desc', text(input.desc, 'The description', 80));
    if (kind === 'nameplate') {
      if (!/^#[0-9a-f]{6}$/i.test(input.color || '')) throw oops('Pick a colour for the nameplate.');
      next.color = input.color.toLowerCase();
    }
    if (kind === 'bundle') {
      const items = [...new Set((Array.isArray(input.items) ? input.items : []).map(String))];
      const shop = new Set([...(data.badges || []), ...(data.nameplates || [])].map((x) => x.id));
      if (items.some((x) => !shop.has(x))) throw oops('A bundle can only hold shop badges and nameplates.');
      if (items.filter((x) => x.startsWith('rx-')).length !== 1 || !items.some((x) => x.startsWith('ic-'))) throw oops('Pick exactly one nameplate and at least one badge for the bundle.');
      next.items = [...items.filter((x) => x.startsWith('ic-')), ...items.filter((x) => x.startsWith('rx-'))];
    }
    if (kind === 'badge') {
      if (has(change.art)) {
        const a = png(change.art, 'The badge picture');
        if (a.w !== a.h) throw oops(`The badge picture is ${a.w}x${a.h} pixels. Badges have to be square, like 16x16.`);
        const path = S.badgeArt(id);
        files.push({ path, content: a.buf }); next.art = versioned(path, a.buf);
      } else if (!old) throw oops('Add a picture for the badge (a square PNG, like 16x16).');
    }
    if (kind === 'nameplate') {
      for (const [field, label, path] of [['art', 'The leaderboard picture', S.plateArt(id)], ['card', 'The profile picture', S.cardArt(id)]]) {
        if (has(change[field])) { const a = png(change[field], label); files.push({ path, content: a.buf }); next[field] = versioned(path, a.buf); }
        else if (!old) throw oops(`Add ${label.toLowerCase()} for the nameplate.`);
      }
    }
    if (old) list[list.indexOf(old)] = next; else list.push(next);
    message = `Shop: ${old ? 'update' : 'add'} the ${name} ${K.word}`;
  } else if (op === 'hide' || op === 'show') {
    const { K, it } = findIn(data, change.kind, id);
    if (!it) throw oops('That item is no longer in the shop file. Reload the page.');
    if (op === 'hide') { it.until = day(now - DAY); if (it.from && it.from > it.until) delete it.from; }   // a drop that never came out
    else delete it.until;
    if (op === 'show' && it.from && Date.parse(it.from) > now) message = `Shop: put the ${it.name} ${K.word} back (out ${it.from})`;
    else message = op === 'hide' ? `Shop: take the ${it.name} ${K.word} out of the shop` : `Shop: put the ${it.name} ${K.word} back in the shop`;
  } else if (op === 'delete') {
    const { K, list, i, it } = findIn(data, change.kind, id);
    if (!it) throw oops('That item is no longer in the shop file. Reload the page.');
    const n = owners[id] || 0;
    if (n) throw oops(`${n} ${n === 1 ? 'player owns' : 'players own'} the ${it.name} ${K.word}, so it can't be deleted. Take it out of the shop instead: they keep it, nobody new can get it.`);
    const inSet = (data.bundles || []).find((s) => (s.items || []).includes(id));
    if (inSet) throw oops(`The ${it.name} ${K.word} is part of the ${inSet.name}. Delete or change that bundle first.`);
    list.splice(i, 1);
    // its pictures go too, but only ones that belong to it (never shared art like the award badges' img/badges/)
    for (const f of [it.art, it.card, ...(change.kind === 'badge' ? [S.badgeArt(id)] : change.kind === 'nameplate' ? [S.plateArt(id), S.cardArt(id)] : [])]) {
      const path = fileOf(f);
      if (path && [S.badgeArt(id), S.plateArt(id), S.cardArt(id)].includes(path) && !files.some((x) => x.path === path)) files.push({ path, content: null });
    }
    message = `Shop: delete the ${it.name} ${K.word}`;
  } else if (op === 'order') {
    // the whole list in its new order (the admin page reorders on screen, then saves once)
    const { K, list } = findIn(data, change.kind, '');
    const ids = (Array.isArray(change.ids) ? change.ids : []).map(String);
    if (ids.length !== list.length || new Set(ids).size !== ids.length || ids.some((x) => !list.some((it) => it.id === x))) throw oops('The list changed meanwhile. Reload the page and try again.');
    const next = ids.map((x) => list.find((it) => it.id === x));
    if (next.every((it, i) => it === list[i])) return { data: current, files: [], message: '', id: null, unchanged: true };
    data[K.list] = next;
    message = `Shop: reorder the ${K.word}s`;
  } else throw oops('Unknown change.');

  const bad = problems(data, taken);
  if (bad.length) throw oops(bad[0]);
  files.push({ path: S.PATH, content: format(data) });
  return { data, files, message, id };
}

module.exports = { apply, problems, format, png, slug, price, KINDS };
