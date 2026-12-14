// scripts/checkshop.js: checks the shop file (img/cosmetics/shop.json) and that every picture it names exists.
// Runs first in every Vercel build (package.json "vercel-build"): if the file is broken, the build stops and the live
// site keeps the last working shop. Run it yourself with:  node scripts/checkshop.js
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const SHOP = require('../api/_lib/shop');
let data;
try { data = JSON.parse(fs.readFileSync(path.join(root, SHOP.PATH), 'utf8')); } catch (e) {
  console.error(`checkshop: ${SHOP.PATH} is not valid JSON: ${e.message}`);
  process.exit(1);
}
const SE = require('../api/_lib/shopedit');
const C = require('../api/_lib/cosmetics');
const out = SE.problems(data, C.reservedIds());
const built = SHOP.build(data);
for (const it of [...built.badges, ...built.plates]) {
  for (const f of [it.art, it.card].filter(Boolean)) {
    if (!fs.existsSync(path.join(root, f.split('?')[0]))) out.push(`The ${it.name} picture ${f.split('?')[0]} is missing.`);
  }
}
if (out.length) {
  console.error(`checkshop: ${SHOP.PATH} has ${out.length} problem${out.length > 1 ? 's' : ''}:\n- ` + out.join('\n- '));
  process.exit(1);
}
console.log(`checkshop: ok (${built.badges.length} badges, ${built.plates.length} nameplates, ${built.bundles.length} bundles)`);
