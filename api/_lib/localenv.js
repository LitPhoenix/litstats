// api/_lib/localenv.js: make `.env.local` work for local development.
// `vercel dev` only reads a file called `.env` (or, without one, the project's Development variables on Vercel). It
// never reads `.env.local`, so keys kept there (Discord sign-in, etc.) were invisible to the API locally.
// This fills in variables that are missing from process.env, from .env.local then .env.development.local.
// Local only: it does nothing on Vercel deployments, in tests or in scripts, and those files are never uploaded anyway
// (.vercelignore has .env*). Edited files are picked up on the next request (no restart needed).
'use strict';
const fs = require('fs');
const path = require('path');

const FILES = ['.env.development.local', '.env.local'];   // later files win: .env.local is the one you edit
let lastSig = '';                             // mtimes of the files last time they were read
const ours = new Set();                       // keys this module set (so an edit can update them)

// Only under `vercel dev`, which marks its functions with region "dev1" (it does not set VERCEL_ENV for them).
// Tests and scripts are left alone, so they can never pick up the real database keys by accident.
const isLocal = () => process.env.NOW_REGION === 'dev1' || process.env.VERCEL_REGION === 'dev1' || process.env.VERCEL_ENV === 'development';

function parse(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^(['"])([\s\S]*)\1$/, '$2');
  }
  return out;
}

/** Load the local env files from `dirs` (default: the project root). Returns the keys it set. */
function load(dirs) {
  if (!isLocal()) return [];
  const root = (dirs || [path.join(__dirname, '..', '..'), process.cwd()]).find((d) => FILES.some((f) => fs.existsSync(path.join(d, f))));
  if (!root) return [];
  const files = FILES.map((f) => path.join(root, f));
  const sig = files.map((f) => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } }).join('|');
  if (sig === lastSig) return [];             // nothing changed since the last request
  lastSig = sig;
  const vars = {};
  for (const file of files) { try { Object.assign(vars, parse(fs.readFileSync(file, 'utf8'))); } catch (e) {} }
  const set = [];
  for (const [k, v] of Object.entries(vars)) {
    if (v === '' || (process.env[k] !== undefined && !ours.has(k))) continue;   // never override real environment values
    process.env[k] = v; ours.add(k); set.push(k);
  }
  return set;
}

module.exports = { load, parse, isLocal, _reset: () => { lastSig = ''; ours.clear(); } };
