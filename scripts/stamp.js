#!/usr/bin/env node
// scripts/stamp.js: adds ?v=<content hash> to every reference to a file in assets/js or assets/css, so browsers and
// Cloudflare can keep those files for a year (vercel.json gives "?v=" requests an immutable cache). A changed file
// gets a new hash, so its new URL is fetched straight away.
//
//   node scripts/stamp.js          rewrite the references in place
//   node scripts/stamp.js --check  change nothing; exit 1 if any reference is out of date (CI runs this)
//
// Vercel runs it on every deploy (package.json "vercel-build"), so stamps are always right in production even if you
// forget. Run it locally before committing to keep the repo tidy.
//
// What it rewrites (only quoted references; plain mentions in comments are left alone):
//   *.html                 src="assets/js/x.js"  href="assets/css/x.css"
//   assets/js/*.js         'assets/js/x.js'  'assets/css/x.css'   (scripts that load other files)
//   assets/css/*.css       @import url('x.css')
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const list = (dir, ext) => fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith(ext)).map((f) => path.join(ROOT, dir, f));

const files = new Map();                                     // abs path -> current text (edited in memory, written at the end)
const original = new Map();
for (const f of [...list('assets/css', '.css'), ...list('assets/js', '.js'), ...list('.', '.html')]) {
  const t = fs.readFileSync(f, 'utf8'); files.set(f, t); original.set(f, t);
}
// Line endings are ignored, so a Windows checkout and Vercel's Linux checkout get the same hash.
const hashOf = (f) => crypto.createHash('sha1').update(files.get(f).replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);

const PAGE_REF = /(?<=["'`/])(assets\/(?:js|css)\/[\w.-]+\.(?:js|css))(?:\?v=[0-9a-f]{1,16})?(?=["'`])/g;
const CSS_IMPORT = /(@import\s+url\(\s*(['"]?))([\w.-]+\.css)(?:\?v=[0-9a-f]{1,16})?(\2\s*\))/g;
const missing = new Set();

function stampText(file) {
  let t = files.get(file);
  if (file.endsWith('.css')) {
    t = t.replace(CSS_IMPORT, (m, pre, q, name, post) => {
      const target = path.join(path.dirname(file), name);
      if (!files.has(target) || target === file) { if (!files.has(target)) missing.add(rel(file) + ' -> ' + name); return m; }
      return `${pre}${name}?v=${hashOf(target)}${post}`;
    });
  } else {
    t = t.replace(PAGE_REF, (m, ref) => {
      const target = path.join(ROOT, ref);
      if (target === file) return m;                         // a file mentioning itself (e.g. a usage comment)
      if (!files.has(target)) { missing.add(rel(file) + ' -> ' + ref); return m; }
      return `${ref}?v=${hashOf(target)}`;
    });
  }
  const changed = t !== files.get(file);
  files.set(file, t);
  return changed;
}

// Scripts and stylesheets can reference each other (components.js loads lit-search.js), so repeat until nothing moves.
const assets = [...files.keys()].filter((f) => !f.endsWith('.html'));
let pass = 0;
for (; pass < 10; pass++) { let moved = false; for (const f of assets) moved = stampText(f) || moved; if (!moved) break; }
if (pass === 10) { console.error('stamp: assets reference each other in a loop; giving up'); process.exit(2); }
for (const f of files.keys()) if (f.endsWith('.html')) stampText(f);

const stale = [...files.keys()].filter((f) => files.get(f) !== original.get(f));
for (const m of missing) console.warn('stamp: missing file', m);
if (CHECK) {
  if (stale.length) { console.error('stamp: out of date in ' + stale.map(rel).join(', ') + '\nRun: node scripts/stamp.js'); process.exit(1); }
  console.log('stamp: all references up to date');
} else {
  for (const f of stale) fs.writeFileSync(f, files.get(f));
  console.log(stale.length ? 'stamp: updated ' + stale.map(rel).join(', ') : 'stamp: nothing to change');
}
