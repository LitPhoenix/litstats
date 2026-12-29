#!/usr/bin/env node
// scripts/smoke.mjs: opens every public page in headless Chrome/Edge and fails if anything is broken.
//
//   node scripts/smoke.mjs                     check every page (CI runs this on every push)
//   node scripts/smoke.mjs --only cabinet,mm   just those pages
//   node scripts/smoke.mjs --shots out/before  also save full-page screenshots (dark + light)
//   node scripts/smoke.mjs --diff out/before out/after [out/diff]   compare two screenshot folders
//
// Per page it checks: no JavaScript errors, no missing local scripts / stylesheets / fonts / data files, no image left
// broken on screen (a local icon that 404s but falls back to the icon API is fine; it is counted as a fallback),
// no browser calls to playerdb.co, no API route crashing (5xx), and that the player actually loaded (name, "updated"
// label, supporter look...).
//
// Pictures from other sites (player heads, item icons, flags) are answered with a blank one: whether those sites are up, or
// refuse GitHub's servers, says nothing about ours.
// Nothing real is touched: pages are served from this folder, every /api call is answered in-process by the real
// handlers with the in-memory Redis stand-in (KV_MEMORY=1), and Hypixel data comes from tests/fixtures. No env file is
// read, so no API key is used. Needs Node 22+ and Chrome, Chromium or Edge (set CHROME_PATH if it isn't found).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (args[0] === '--diff') { diffDirs(args[1], args[2], args[3]); process.exit(0); }

// ---- in-memory API ---------------------------------------------------------------------------------------------------
process.env.KV_MEMORY = '1';
process.env.NODE_ENV = 'development';
for (const k of Object.keys(process.env)) if (/^(VERCEL_ENV|HYPIXEL_API_KEY|API_LOCK)$/.test(k) || /UPSTASH|REDIS|KV_REST/.test(k)) delete process.env[k];

const fx = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', f))).toString('utf8'));
const PLAYER = fx('player.json.gz'), RANK = fx('rank.json.gz'), QUEST = fx('quest.json.gz'), QUEST_HIST = fx('quest-history.json.gz');
const NAME = PLAYER.username, LNAME = NAME.toLowerCase(), UUID = String(PLAYER.uuid).replace(/-/g, '').toLowerCase();
const isMe = (q) => [q.name, q.uuid, q.player].some((v) => v && [LNAME, UUID].includes(String(v).replace(/-/g, '').toLowerCase()));
const notFound = { status: 404, body: { error: 'Player not found', code: 'NOT_FOUND' } };

// Give the fixture player a supporter look, so the cosmetics code runs too.
await require(path.join(ROOT, 'api', '_lib', 'cosmetics.js')).grant(UUID, { tier: 'legend', months: 1, name: NAME });

let probeCookie = '';   // a probe can sign in: every API call then carries this cookie
// the admin page sends its token in a header: pass that one through (header names arrive in any case)
const adminHeader = (h) => { const k = Object.keys(h || {}).find((x) => x.toLowerCase() === 'x-admin-token'); return k ? { 'x-admin-token': h[k] } : {}; };
async function api(method, u, body, sent) {
  const route = u.pathname.replace(/^\/api\//, '').replace(/\/$/, ''), q = Object.fromEntries(u.searchParams);
  // Routes that would call Hypixel are answered from the fixtures.
  if (route === 'player') return isMe(q) ? { status: 200, body: { ...PLAYER, fetchedAt: Date.now() - 3 * 60000 } } : notFound;
  if (route === 'quest' && (q.name || q.uuid)) return isMe(q) ? { status: 200, body: { ...(q.history ? QUEST_HIST : QUEST), fetchedAt: Date.now() - 60000 } } : notFound;
  if (route === 'rank' && (q.name || q.uuid) && !q.ids) return isMe(q) ? { status: 200, body: RANK } : notFound;
  if (route === 'search' && q.cape !== undefined) return { status: 200, body: { cape: null } };   // would call Mojang
  const file = path.join(ROOT, 'api', route + '.js');
  if (route.startsWith('_') || !fs.existsSync(file)) return { status: 404, body: { error: 'no such api' } };
  return new Promise((resolve) => {
    const headers = { 'content-type': 'application/json' };
    const res = {
      setHeader(k, v) { headers[String(k).toLowerCase()] = String(v); }, getHeader(k) { return headers[String(k).toLowerCase()]; },
      status(c) { this.code = c; return this; }, code: 200,
      json(b) { resolve({ status: this.code, headers, body: b }); return this; },
      send(b) { resolve({ status: this.code, headers, body: b }); return this; },
      end(b) { resolve({ status: this.code, headers, body: b ?? '' }); return this; },
    };
    let parsed = body; try { parsed = JSON.parse(body); } catch (e) {}
    const req = { method, query: q, body: parsed, url: u.pathname + u.search, headers: { origin: PAGE_ORIGIN, ...(probeCookie ? { cookie: probeCookie } : {}), ...adminHeader(sent) }, socket: { remoteAddress: '127.0.0.1' } };
    Promise.resolve(require(file)(req, res)).catch((e) => resolve({ status: 500, body: { error: 'handler threw: ' + e.message } }));
  });
}

// ---- static site (cleanUrls + 404.html, like Vercel) -----------------------------------------------------------------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.xml': 'application/xml' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(ROOT, p);
  if (!path.extname(file) && fs.existsSync(file + '.html')) file += '.html';
  const ok = file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile() && !/[\\/](api|scripts|tests|node_modules|\.git)[\\/]/.test(file.slice(ROOT.length));
  if (!ok) { res.writeHead(404, { 'Content-Type': TYPES['.html'] }); return fs.createReadStream(path.join(ROOT, '404.html')).pipe(res); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const PAGE_ORIGIN = 'http://127.0.0.1:' + server.address().port;

// ---- browser --------------------------------------------------------------------------------------------------------
function findBrowser() {
  const c = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'];
  const hit = c.find((p) => p && fs.existsSync(p));
  if (!hit) { console.error('smoke: no Chrome/Chromium/Edge found. Set CHROME_PATH.'); process.exit(2); }
  return hit;
}
// GitHub's servers have no graphics card: there Chrome draws the 3D figures in software (slow, so only there).
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'litstats-smoke-'));
const browser = spawn(findBrowser(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  '--window-size=1440,1000', '--mute-audio', ...(process.env.CI ? ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = ''; const t = setTimeout(() => reject(new Error('browser did not start')), 20000);
  browser.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); resolve(m[1]); } });
});
const port = new URL(wsUrl).port;
const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(), listeners = [];
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else listeners.forEach((f) => f(m)); });
const send = (method, params = {}) => new Promise((r) => { const i = ++seq; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evaluate = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text } : r.result?.result?.value; };

const BLANK_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAJ0lEQVR42u3BAQ0AAADCoPdPbQ43oAAAAAAAAAAAAAAAAAAAAIB3A0BAAAGveg7oAAAAAElFTkSuQmCC';   // 64x64, see-through: the size of a skin, which some pages cut up

// Everything the page does is recorded per page.
let log = null;
const fresh = () => ({ errors: [], missing: [], fallbacks: [], playerdb: 0, apiFail: [] });
const NOISE = /Failed to load resource|net::ERR_|favicon|status of [45]\d\d/i;
listeners.push(async (m) => {
  if (!log) return;
  if (m.method === 'Runtime.exceptionThrown') log.errors.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n').slice(0, 2).join(' | '));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { const t = m.params.args.map((a) => a.value ?? a.description ?? '').join(' '); if (!NOISE.test(t)) log.errors.push('console.error: ' + t.slice(0, 200)); }
  if (m.method === 'Network.requestWillBeSent' && /playerdb\.co/.test(m.params.request.url)) log.playerdb++;
  if (m.method === 'Network.responseReceived') {
    const { url, status } = m.params.response;
    if (url.startsWith(PAGE_ORIGIN) && status === 404 && m.params.type !== 'Document') (m.params.type === 'Image' ? log.fallbacks : log.missing).push(url.slice(PAGE_ORIGIN.length));
  }
});
// The site's API base on localhost is http://localhost:3000: answer it here, so nothing reaches a real dev server.
listeners.push(async (m) => {
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params, u = new URL(request.url);
  if (u.origin !== 'http://localhost:3000') {
    if (m.params.resourceType !== 'Image' || u.origin === PAGE_ORIGIN) return void send('Fetch.continueRequest', { requestId });
    return void send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'image/png' }, { name: 'access-control-allow-origin', value: '*' }], body: BLANK_PNG });
  }
  let r;
  if (request.method === 'OPTIONS') r = { status: 204, body: '' };
  else if (u.pathname.startsWith('/api/')) r = await api(request.method, u, request.postData, request.headers);
  else r = { status: 404, body: '' };
  if (r.status >= 500 && log) log.apiFail.push(`${r.status} ${u.pathname}${u.search}: ${JSON.stringify(r.body).slice(0, 120)}`);
  const isBuf = Buffer.isBuffer(r.body), body = isBuf ? r.body : Buffer.from(typeof r.body === 'string' ? r.body : JSON.stringify(r.body ?? ''));
  // credentialed requests ignore a "*" allow-headers, so echo what the preflight asked for (as the real guard allows them)
  const askHeaders = Object.entries(request.headers || {}).find(([k]) => k.toLowerCase() === 'access-control-request-headers')?.[1];
  const headers = { 'content-type': 'application/json', ...(r.headers || {}), 'access-control-allow-origin': PAGE_ORIGIN, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': askHeaders || 'Content-Type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
  send('Fetch.fulfillRequest', { requestId, responseCode: r.status, responseHeaders: Object.entries(headers).map(([name, value]) => ({ name, value: String(value) })), body: body.toString('base64') });
});
await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Fetch.enable', { patterns: [{ urlPattern: 'http://localhost:3000/*' }, { urlPattern: 'https://*', resourceType: 'Image' }] });
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

// ---- pages ----------------------------------------------------------------------------------------------------------
const hasText = (sel, text) => `[...document.querySelectorAll(${JSON.stringify(sel)})].some((e) => e.textContent.toLowerCase().includes(${JSON.stringify(text.toLowerCase())}))`;
const exists = (sel) => `!!document.querySelector(${JSON.stringify(sel)})`;
const P = encodeURIComponent(NAME);
// ready: must become true (the page finished loading the player); checks: must then all be true.
const PAGES = [
  { id: 'index', url: '/' },
  { id: 'cabinet', url: `/ap?player=${P}`, ready: hasText('#p-name', NAME), checks: { 'updated label': exists('#p-fresh .lit-fresh'), 'share button': exists('#p-share:not([hidden])'), 'supporter look': exists('#p-name[data-cos-done]') } },
  { id: 'aplb', url: '/aplb' },
  { id: 'questlb', url: '/questlb' },
  { id: 'maxgames', url: '/aplb?tab=maxgames' },
  { id: 'ranking', url: `/ranking?player=${P}`, ready: `document.body.innerText.toLowerCase().includes(${JSON.stringify(LNAME)})` },
  { id: 'questing', url: `/quest?player=${P}`, ready: hasText('#p-name', NAME), checks: { 'updated label': exists('#qt-fresh .lit-fresh') } },
  { id: 'megawalls', url: `/megawalls?player=${P}`, ready: hasText('#mw-name', NAME), checks: { 'updated label': exists('#mw-subline .lit-fresh') } },
  { id: 'blitz', url: `/blitz?player=${P}`, ready: hasText('[data-cos]', NAME), checks: { 'updated label': exists('.lit-fresh') } },
  { id: 'blitzstars', url: `/blitz?tab=stars&player=${P}`, ready: hasText('[data-cos]', NAME), checks: { 'updated label': exists('.lit-fresh') } },
  { id: 'kitlb', url: '/blitz?tab=protection' },
  { id: 'armour', url: '/armor', ready: exists('.ar-set .ar-score-n') },
  { id: 'angel', url: `/skywars?player=${P}`, ready: exists('.lit-fresh') },
  { id: 'bedwars', url: `/bedwars?player=${P}`, ready: exists('.lit-fresh') },
  { id: 'mm', url: `/mm?player=${P}`, ready: exists('.lit-fresh') },
  { id: 'buildbattle', url: `/buildbattle?player=${P}`, ready: exists('.lit-fresh'), checks: { 'every backdrop listed': `document.querySelectorAll('.bb-drops li').length >= 45` } },
  { id: 'supporter', url: '/supporter' },
  { id: 'idle', url: '/limbo', ready: exists('#im-block canvas'), checks: { 'score shown': exists('#im-ore'), 'generators listed': exists('#im-gl .im-row'), 'sprites drawn': exists('#im-tabs .im-hb .im-spr'),
    // a mid-game save (two generators with upgrades to buy) opens every menu; a menu that throws fails the page as a JS error
    'every menu opens mid-game': `(() => { const A = window.LM, s = A.S; s.gens[0] = Math.max(s.gens[0], 25); s.gens[1] = Math.max(s.gens[1], 5); s.ore = Math.max(s.ore, 1e6);
      return A.TABS.every(([id]) => { A.showTab(id); return document.querySelector('#im-panel').children.length > 0; }) && (A.showTab('ups'), document.querySelectorAll('#im-panel [data-up]').length >= 2); })()`,
    // clicks and keys a page script makes up never reach the game (real ones are checked by hand in the browser)
    'made-up clicks and keys do nothing': `(() => { const A = window.LM, s = A.S, c = s.clicks, b = s.bed || 0; A.showTab('mine'); const blk = document.querySelector('#im-block');
      for (let i = 0; i < 5; i++) blk.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      blk.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); document.querySelector('#im-bed').click(); document.querySelector('#im-tabs [data-tab="ups"]').click();
      return s.clicks === c && (s.bed || 0) === b && A.tab() === 'mine'; })()` } },
  { id: 'idle-live', url: '/limbo?live=1', ready: exists('#im-block canvas'), checks: { 'game internals stay off the page': `Object.keys(window.LM || {}).join() === 'dev,qa' && window.LM.S === undefined` } },
  { id: '404', url: '/no/such/page', ready: hasText('h1', "doesn't exist") },
  { id: 'not-found-player', url: '/ap?player=zz_nobody_qq_77', ready: `document.body.innerText.toLowerCase().includes('not found')` },
];
const only = (opt('--only') || '').split(',').filter(Boolean);
const shots = opt('--shots');
if (shots) fs.mkdirSync(shots, { recursive: true });

async function open(url) {
  await send('Page.navigate', { url: PAGE_ORIGIN + url });
  for (let i = 0; i < 60; i++) { await sleep(250); if ((await evaluate('document.readyState')) === 'complete') break; }
}
async function waitFor(expr, ms = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = await evaluate(expr); if (v === true) return true; await sleep(250); }
  return false;
}

// First visit: skip the welcome tours so they don't cover anything.
log = null;
await open('/');
await evaluate(`localStorage.clear(); ['cabinet','angel','bedwars','mm','index','questing','megawalls','ranking'].forEach(k => localStorage.setItem('littour_' + k, 'completed')); localStorage.setItem('litstats_tour_done', '1')`);

// --probe file.mjs: run your own checks against the same site + browser (debugging aid), then exit.
if (opt('--probe')) {
  const probe = await import(new URL('file:///' + path.resolve(opt('--probe')).replace(/\\/g, '/')).href);
  try { await probe.default({ open, evaluate, send, waitFor, sleep, listeners, PAGE_ORIGIN, NAME, UUID, ROOT, setCookie: (c) => { probeCookie = c; } }); }
  finally { ws.close(); browser.kill(); server.close(); try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {} }
  process.exit(0);
}

const results = [];
for (const pg of PAGES.filter((p) => !only.length || only.includes(p.id))) {
  log = fresh();
  const t0 = Date.now();
  await evaluate(`localStorage.setItem('litstats_theme', 'dark')`);
  await open(pg.url);
  const problems = [];
  if (pg.ready && !(await waitFor(pg.ready))) problems.push('never finished loading the player (' + pg.ready.slice(0, 80) + ')');
  await sleep(1200);                                            // late scripts (cosmetics, idents, suggestions)
  for (const [label, expr] of Object.entries(pg.checks || {})) if ((await evaluate(expr)) !== true) problems.push('missing: ' + label);
  const broken = await evaluate(`[...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute('src') && i.offsetParent && getComputedStyle(i).opacity !== '0').map((i) => i.getAttribute('src').slice(0, 90))`);
  if (Array.isArray(broken)) problems.push(...[...new Set(broken)].map((s) => 'broken image on screen: ' + s));
  problems.push(...log.errors.map((e) => 'JS error: ' + e));
  problems.push(...[...new Set(log.missing)].map((f) => 'missing file: ' + f));
  problems.push(...log.apiFail.map((f) => 'API failed: ' + f));
  if (log.playerdb) problems.push(`called playerdb.co ${log.playerdb}x from the browser`);
  if (shots) {
    for (const theme of ['dark', 'light']) {
      await evaluate(`localStorage.setItem('litstats_theme', '${theme}')`);
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await open(pg.url);
      if (pg.ready) await waitFor(pg.ready); await sleep(1200);
      await evaluate(`document.querySelectorAll('.lit-key-toast, .tour-overlay, #tour, .driver-overlay').forEach(e => e.remove()); window.scrollTo(0, 0)`);
      const { result } = await send('Page.getLayoutMetrics');
      const h = Math.min(6000, Math.ceil(result.cssContentSize.height));
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 1440, height: h, scale: 1 } });
      fs.writeFileSync(path.join(shots, `${pg.id}-${theme}.png`), Buffer.from(r.result.data, 'base64'));
    }
  }
  results.push({ id: pg.id, ok: !problems.length, ms: Date.now() - t0, problems });
  const fb = new Set(log.fallbacks).size;
  console.log(`${problems.length ? 'FAIL' : ' ok '}  ${pg.id.padEnd(17)} ${String(Date.now() - t0).padStart(6)} ms${fb ? `  (${fb} local icon${fb > 1 ? 's' : ''} missing, used the icon API instead)` : ''}${problems.length ? '\n        ' + problems.join('\n        ') : ''}`);
}

ws.close(); browser.kill(); server.close();
try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
const failed = results.filter((r) => !r.ok);
// On GitHub, name the page and the reason on the run's own summary.
if (process.env.GITHUB_ACTIONS) for (const r of failed) console.log(`::error title=${r.id}::${r.problems.slice(0, 4).join(' / ').replace(/\s+/g, ' ').slice(0, 600)}`);
console.log(failed.length ? `\nsmoke: ${failed.length} of ${results.length} pages have problems` : `\nsmoke: all ${results.length} pages ok`);
process.exit(failed.length ? 1 : 0);

// ---- screenshot diff (no dependencies: a minimal PNG reader/writer) ------------------------------------------------
function readPng(file) {
  const b = fs.readFileSync(file); let o = 8, w, h, ct, idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), type = b.toString('ascii', o + 4, o + 8), data = b.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); ct = data[9]; if (data[8] !== 8 || data[12]) throw new Error(file + ': only 8-bit non-interlaced PNG'); }
    if (type === 'IDAT') idat.push(data);
    o += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!bpp) throw new Error(file + ': unsupported PNG colour type ' + ct);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), out = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[out + x - bpp] : 0, up = y ? px[out - stride + x] : 0, c = y && x >= bpp ? px[out - stride + x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[out + x] = v & 255;
    }
  }
  return { w, h, bpp, px };
}
function writePng(file, w, h, rgb) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const x of buf) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc(h * (w * 3 + 1)); for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
function diffDirs(a, b, out) {
  if (out) fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(a).filter((x) => x.endsWith('.png')).sort()) {
    if (!fs.existsSync(path.join(b, f))) { console.log(f.padEnd(24), 'missing in', b); continue; }
    const A = readPng(path.join(a, f)), B = readPng(path.join(b, f));
    const w = Math.min(A.w, B.w), h = Math.min(A.h, B.h), hl = Buffer.alloc(w * h * 3);
    let n = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ia = (y * A.w + x) * A.bpp, ib = (y * B.w + x) * B.bpp, o = (y * w + x) * 3;
      const d = Math.max(Math.abs(A.px[ia] - B.px[ib]), Math.abs(A.px[ia + 1] - B.px[ib + 1]), Math.abs(A.px[ia + 2] - B.px[ib + 2]));
      if (d > 24) { n++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); hl[o] = 255; hl[o + 1] = 0; hl[o + 2] = 255; }
      else { hl[o] = A.px[ia] >> 1; hl[o + 1] = A.px[ia + 1] >> 1; hl[o + 2] = A.px[ia + 2] >> 1; }
    }
    const size = A.w !== B.w || A.h !== B.h ? `  size ${A.w}x${A.h} -> ${B.w}x${B.h}` : '';
    console.log(f.padEnd(24), (100 * n / (w * h)).toFixed(3).padStart(7) + '% changed', n ? `box ${x0},${y0} ${x1},${y1}` : '', size);
    if (out && n) writePng(path.join(out, f), w, h, hl);
  }
}
