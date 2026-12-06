/* Award badges: free badges you give to contributors, translators, event winners... They live in
   img/badges/badges.json (art next to it as img/badges/<badge>.png) and go live on the next deploy. No Redis.
     node scripts/award.js --list
     node scripts/award.js --new <badge> "<Name>" "<Kind>" "<description>"   define a badge (then add img/badges/<badge>.png)
     node scripts/award.js <player> <badge>                                  give it (looks up the UUID for you)
     node scripts/award.js tobias49,Stuffy founder,contributor               several players and badges at once
     node scripts/award.js <player> <badge> --remove                         take it away
   Next to a name, awards show in the order the badges are defined in badges.json (so define the important ones first).
   Kind is the small label in the tooltip: Contributor, Translator, Event, Staff... */
'use strict';
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'img', 'badges', 'badges.json');
const data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
data.badges = data.badges || {}; data.players = data.players || {};
const save = () => fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
const args = process.argv.slice(2);

(async () => {
  if (!args.length || args[0] === '--list') {
    for (const [id, b] of Object.entries(data.badges)) {
      const who = Object.values(data.players).filter((p) => (p.badges || []).includes(id)).map((p) => p.name);
      const art = fs.existsSync(path.join(__dirname, '..', 'img', 'badges', id + '.png')) ? '' : '  (missing art: img/badges/' + id + '.png)';
      console.log(`${id}: ${b.name} [${b.kind}] -> ${who.join(', ') || 'nobody yet'}${art}`);
    }
    return;
  }
  if (args[0] === '--new') {
    const [, id, name, kind = 'Contributor', desc = ''] = args;
    if (!/^[a-z0-9-]{2,32}$/.test(id || '') || !name) { console.log('usage: --new <badge-id> "<Name>" "<Kind>" "<description>"  (id: lowercase, digits, dashes)'); process.exit(1); }
    data.badges[id] = { name, kind, desc }; save();
    console.log(`defined ${id}. Put the art at img/badges/${id}.png (square pixel art).`);
    return;
  }
  const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  const players = list(args[0]), ids = list(args[1]), remove = args.includes('--remove');
  if (!players.length || !ids.length) { console.log('usage: node scripts/award.js <player[,player...]> <badge[,badge...]> [--remove]'); process.exit(1); }
  const unknown = ids.filter((id) => !data.badges[id]);
  if (unknown.length) { console.log(`no badge "${unknown[0]}". Define it first: node scripts/award.js --new ${unknown[0]} "Name" "Contributor" "why"`); process.exit(1); }
  const { resolve } = require('../api/_lib/players');
  for (const player of players) {
    const who = await resolve(player);
    if (!who || !who.uuid) { console.log(`${player}: not found, skipped`); continue; }
    const uuid = String(who.uuid).replace(/-/g, '').toLowerCase();
    const entry = data.players[uuid] || { name: who.name || player, badges: [] };
    entry.name = who.name || entry.name;
    entry.given = entry.given || {};                       // when it was given: shows in the shop's "Recently" strip
    for (const id of ids) {
      entry.badges = remove ? entry.badges.filter((b) => b !== id) : [...new Set([...entry.badges, id])];
      if (remove) delete entry.given[id]; else entry.given[id] = entry.given[id] || new Date().toISOString();
    }
    if (!Object.keys(entry.given).length) delete entry.given;
    if (entry.badges.length) data.players[uuid] = entry; else delete data.players[uuid];
    console.log(`${entry.name} (${uuid}): ${entry.badges.join(', ') || 'no awards'}`);
  }
  save();
  console.log('Commit img/badges/badges.json and deploy to publish.');
})().catch((e) => { console.error(e.message); process.exit(1); });
