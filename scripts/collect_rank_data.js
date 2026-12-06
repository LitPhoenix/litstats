#!/usr/bin/env node
/**
 * collect_rank_data.js: gathers clean data for calibrating the global ranking.
 *
 *   node scripts/collect_rank_data.js discover            find which Nadeshiko board ids exist (writes ranking/nadeshiko_boards.discovered.json)
 *   node scripts/collect_rank_data.js boards              every board in ranking/nadeshiko_boards.json, ranks 1-1000 densely and then a
 *                                                         geometric sample of pages out to rank 100,000 -> data/leaderboards/<stat>.json
 *   node scripts/collect_rank_data.js inspect <file.json> check a bundle WITHOUT opening it (valid? how many boards? how deep?)
 *   node scripts/collect_rank_data.js import <file.json>  load the file the browser collector (scripts/nadeshiko_browser_collect.js) downloaded
 *                                                         (use this if Nadeshiko answers 403 to scripts)
 *   node scripts/collect_rank_data.js players [--limit 500] [--delay 350]
 *                                                         a stratified sample of players (see pickPlayers), full stats via your key -> data/players.jsonl
 *   node scripts/collect_rank_data.js keys <name|uuid>    list every numeric stat key of one player (finds Dropper / Wool Wars / Pixel Party paths)
 *   node scripts/collect_rank_data.js bundle [--full]     everything compacted into data/analysis_bundle.json  <- send me this file (small: boards are
 *                                                         thinned to ~350 points each, which is all the curve fit uses)
 *
 * Nadeshiko answers 403 to some clients. This script sends browser-like headers; if you still get 403 set NADESHIKO_COOKIE
 * (copy the Cookie header from your browser's network tab) or use the browser collector instead.
 * Needs HYPIXEL_API_KEY for players / keys. Safe to stop and re-run: finished players are skipped.
 */
const fs = require('fs');
const path = require('path');
const lib = require('../api/_rank_lib');

const ROOT = process.env.RANK_ROOT || path.join(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const BOARDS_FILE = path.join(ROOT, 'ranking/nadeshiko_boards.json');
const NADESHIKO = 'https://www.nadeshiko.io/leaderboard';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const doFetch = (...a) => (globalThis.fetch || require('node-fetch'))(...a);
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : d; };
const mkdir = (p) => fs.mkdirSync(p, { recursive: true });
const cleanName = (t) => String(t || '').replace(/§./g, '').replace(/\[.*?\]/g, '').trim();

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'Accept': 'application/json,text/plain,*/*', 'Accept-Language': 'en-US,en;q=0.9', 'Referer': 'https://nadeshiko.io/',
};
async function getJson(url, headers = {}, tries = 4) {
  for (let i = 0; i < tries; i++) {
    const res = await doFetch(url, { headers: { ...BROWSER_HEADERS, ...(url.includes('nadeshiko') && process.env.NADESHIKO_COOKIE ? { Cookie: process.env.NADESHIKO_COOKIE } : {}), ...headers } });
    if (res.status === 429) { await sleep(8000 * (i + 1)); continue; }
    if (!res.ok) { const e = new Error(`HTTP ${res.status}`); e.status = res.status; throw e; }
    return res.json();
  }
  throw new Error('rate limited too many times');
}

/* ---------------- boards ---------------- */
// Nadeshiko: { count, data: [{ uuid, tagged_name, ranking, percentile, value, tie }] }, 100 per page. "ranking" is explicit:
// tied players share their best rank, so it is used as-is instead of counting rows.
function parseBoardPage(json, page, pageSize) {
  return (json.data || []).map((p, i) => ({ rank: Number.isFinite(p.ranking) ? p.ranking : (page - 1) * pageSize + i + 1, uuid: String(p.uuid || '').replace(/-/g, ''), name: cleanName(p.tagged_name || p.name), value: parseFloat(p.value) }));
}
/** Pages to fetch: 1-10 densely (ranks 1-1000), then a geometric spread to the last page (a page = 100 ranks). */
function pagePlan(count, pageSize = 100) {
  const last = Math.max(1, Math.ceil((count || 1000) / pageSize));
  const pages = new Set(Array.from({ length: Math.min(10, last) }, (_, i) => i + 1));
  for (let p = 12; p < last; p = Math.ceil(p * 1.35)) pages.add(p);
  pages.add(last);
  return [...pages].sort((a, b) => a - b);
}
async function fetchBoard(id, opts = {}) {
  const first = await getJson(`${NADESHIKO}/${id}?page=1`);
  const pageSize = (first.data || []).length || 100, count = first.count || 1000;
  const plan = opts.pages ? Array.from({ length: opts.pages }, (_, i) => i + 1) : pagePlan(count, pageSize);
  const entries = parseBoardPage(first, 1, pageSize);
  for (const page of plan.filter(p => p > 1)) {
    try {
      const rows = parseBoardPage(await getJson(`${NADESHIKO}/${id}?page=${page}`), page, pageSize);
      if (!rows.length) break;
      entries.push(...rows);
    } catch (e) { if (e.status === 404 || e.status === 400) break; throw e; }
    await sleep(500 + Math.random() * 500);
  }
  return { entries, count };
}
async function boards() {
  const map = JSON.parse(fs.readFileSync(BOARDS_FILE, 'utf8')).boards;
  mkdir(path.join(DATA, 'leaderboards'));
  const missing = [];
  for (const [stat, id] of Object.entries(map)) {
    if (!id) { missing.push(stat); continue; }
    try {
      const { entries, count } = await fetchBoard(id, process.argv.includes('--pages') ? { pages: parseInt(arg('pages', '10')) } : {});
      const at = (r) => entries.find(e => e.rank >= r)?.value ?? '-';
      fs.writeFileSync(path.join(DATA, 'leaderboards', `${stat}.json`), JSON.stringify({ stat, board: id, count, fetched: new Date().toISOString(), entries }));
      console.log(`  ${stat.padEnd(20)} ${id.padEnd(34)} ${String(entries.length).padStart(5)} samples to rank ${entries[entries.length - 1]?.rank}   #1 ${at(1)}  #10 ${at(10)}  #100 ${at(100)}  #1000 ${at(1000)}  #10000 ${at(10000)}`);
    } catch (e) { console.log(`  ${stat.padEnd(20)} ${id.padEnd(34)} FAILED (${e.message})${e.status === 403 ? '  -> blocked: use scripts/nadeshiko_browser_collect.js, then "import"' : ''}`); }
  }
  if (missing.length) console.log(`\nNo board id yet for: ${missing.join(', ')}  (they use the fitted curve until you add ids to ranking/nadeshiko_boards.json)`);
}
function loadBundle(file) {
  if (!file || !fs.existsSync(file)) { console.error(`File not found: ${file || '(no path given)'}\nUsage: node scripts/collect_rank_data.js import "C:\\path\\to\\nadeshiko_bundle.json"`); process.exit(1); }
  const text = fs.readFileSync(file, 'utf8');
  try { return JSON.parse(text); }
  catch (e) {
    console.error(`${file} is not valid JSON (${e.message}).\nIt is ${(text.length / 1048576).toFixed(1)} MB and ends with: ...${text.slice(-60).replace(/\s+/g, ' ')}\nA truncated download looks like this. Re-run the browser collector (fewer boards at a time is fine).`);
    process.exit(1);
  }
}
const fmtN = (n) => (n === undefined || n === null ? '-' : Number(n).toLocaleString());
/** Print what is inside a bundle without making you open it. Works for nadeshiko_bundle.json and analysis_bundle.json. */
function inspect(file) {
  const b = loadBundle(file);
  const boards = Object.entries(b.boards || {});
  console.log(`${file}\n  valid JSON, ${(fs.statSync(file).size / 1048576).toFixed(2)} MB, ${boards.length} boards${b.players ? `, ${b.players.length} players` : ''}\n`);
  for (const [stat, v] of boards) {
    const rows = v.entries ? v.entries.map(e => [e.ranking ?? e.rank, parseFloat(e.value)]) : (v.ranks || []).map((r, i) => [r, v.values[i]]);
    const at = (r) => rows.find(x => x[0] >= r)?.[1];
    console.log(`  ${stat.padEnd(20)} ${String(v.board || '').padEnd(32)} ${String(rows.length).padStart(5)} points to rank ${fmtN(rows[rows.length - 1]?.[0])}   #1 ${fmtN(at(1))}  #100 ${fmtN(at(100))}  #1,000 ${fmtN(at(1000))}  #10,000 ${fmtN(at(10000))}  #100,000 ${fmtN(at(99000))}`);
  }
}
/** Load the bundle downloaded by the browser collector into data/leaderboards. */
function importBundle(file) {
  const b = loadBundle(file);
  mkdir(path.join(DATA, 'leaderboards'));
  for (const [stat, v] of Object.entries(b.boards || {})) {
    const entries = v.entries.map(e => ({ rank: e.ranking ?? e.rank, uuid: String(e.uuid || '').replace(/-/g, ''), name: cleanName(e.tagged_name || e.name), value: parseFloat(e.value) }));
    fs.writeFileSync(path.join(DATA, 'leaderboards', `${stat}.json`), JSON.stringify({ stat, board: v.board, count: v.count, fetched: b.generated, entries }));
    console.log(`  ${stat.padEnd(20)} ${v.board.padEnd(34)} ${entries.length} samples to rank ${entries[entries.length - 1]?.rank}`);
  }
}
async function discover() {
  const games = ['NETWORK', 'BEDWARS', 'SKYWARS', 'DUELS', 'ARCADE', 'TNT', 'TNTGAMES', 'BUILDBATTLE', 'MEGAWALLS', 'WALLS3', 'BLITZ', 'HUNGERGAMES', 'UHC', 'SPEEDUHC', 'COPSANDCRIMS', 'MCGO', 'WARLORDS', 'BATTLEGROUND', 'SMASH', 'SUPERSMASH', 'MURDERMYSTERY', 'WOOLGAMES', 'WOOLWARS', 'VAMPIREZ', 'QUAKE', 'PAINTBALL', 'ARENA', 'WALLS', 'TURBOKARTRACERS', 'GINGERBREAD', 'ZOMBIES', 'DROPPER', 'PIXELPARTY'];
  const stats = ['WINS', 'KILLS', 'LEVEL', 'QUESTS', 'ACHIEVEMENT_POINTS', 'EXPERIENCE', 'SCORE', 'FINAL_KILLS'];
  const found = {};
  for (const g of games) for (const s of stats) {
    const id = `${g}_${s}`;
    try { const j = await getJson(`${NADESHIKO}/${id}?page=1`, {}, 1); if ((j.data || []).length) { found[id] = { top: j.data[0].value, rows: j.data.length }; console.log(`  FOUND ${id}  (#1 ${j.data[0].value})`); } } catch (e) { /* not a board */ }
    await sleep(350);
  }
  mkdir(path.join(ROOT, 'ranking'));
  fs.writeFileSync(path.join(ROOT, 'ranking/nadeshiko_boards.discovered.json'), JSON.stringify(found, null, 1));
  console.log(`\n${Object.keys(found).length} boards found -> ranking/nadeshiko_boards.discovered.json  (copy the right ids into nadeshiko_boards.json)`);
}

/* ---------------- players ---------------- */
// Deterministic hash so a re-run picks the same sample
const h = (s) => { let x = 2166136261; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return (x >>> 0) / 4294967296; };

/**
 * Who we sample, and why:
 *   - every extra name you list (known elite all-rounders, high-network-level outliers)
 *   - everyone in the top 10 of any board (the head of each distribution)
 *   - players on 3+ boards (strong across games: what an "all-rounder" looks like)
 *   - a stratified draw from rank bands 11-100, 101-300, 301-1000 of every board (the middle and tail)
 */
function pickPlayers(boardsByStat, extraUuids, limit) {
  const info = new Map();
  const touch = (u, name) => { if (!info.has(u)) info.set(u, { uuid: u, name, ranks: {}, score: 0 }); return info.get(u); };
  for (const [stat, entries] of Object.entries(boardsByStat)) for (const e of entries) { const p = touch(e.uuid, e.name); p.ranks[stat] = e.rank; }
  const chosen = new Map();
  const add = (u, why) => { if (u && !chosen.has(u)) chosen.set(u, why); };
  extraUuids.forEach(u => add(u, 'extra'));
  for (const [u, p] of info) { const best = Math.min(...Object.values(p.ranks)); if (best <= 10) add(u, 'top10'); if (Object.keys(p.ranks).length >= 3) add(u, 'allrounder'); }
  const bands = [[11, 100, 10], [101, 300, 10], [301, 1000, 10], [1001, 100000, 10]];
  for (const [stat, entries] of Object.entries(boardsByStat)) for (const [lo, hi, n] of bands) {
    entries.filter(e => e.rank >= lo && e.rank <= hi).map(e => [h(e.uuid + stat), e.uuid]).sort((a, b) => a[0] - b[0]).slice(0, n).forEach(([, u]) => add(u, `band${lo}-${hi}`));
  }
  const order = ['extra', 'top10', 'allrounder'];
  return [...chosen].sort((a, b) => (order.indexOf(a[1]) + 1 || 9) - (order.indexOf(b[1]) + 1 || 9)).slice(0, limit).map(([u, why]) => ({ uuid: u, why, name: info.get(u)?.name, ranks: info.get(u)?.ranks || {} }));
}
function playerRank(p) {
  if (p.prefix) return p.prefix.replace(/§./g, '');
  if (p.rank && p.rank !== 'NORMAL') return p.rank;
  if (p.monthlyPackageRank && p.monthlyPackageRank !== 'NONE') return 'MVP++';
  const m = { MVP_PLUS: 'MVP+', MVP: 'MVP', VIP_PLUS: 'VIP+', VIP: 'VIP' };
  return m[p.newPackageRank] || m[p.packageRank] || 'NON';
}
function buildRecord(player, pick) {
  const resolved = {};
  for (const s of lib.enabled()) resolved[s.id] = s.path.startsWith('@') ? true : lib.readPath(player, s.path) !== null;
  return { uuid: pick.uuid, name: player.displayname, rank: playerRank(player), why: pick.why, boardRanks: pick.ranks, firstLogin: player.firstLogin, lastLogin: player.lastLogin,
    networkExp: player.networkExp, achievementPoints: player.achievementPoints, values: lib.extractValues(player), resolved };
}
async function resolveNames(file) {
  if (!fs.existsSync(file)) return [];
  const names = fs.readFileSync(file, 'utf8').split(/\r?\n/).map(x => x.trim()).filter(x => x && !x.startsWith('#'));
  const out = [];
  for (const n of names) { try { const j = await getJson(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(n)}`); out.push(j.id); } catch (e) { console.log(`  could not resolve "${n}"`); } await sleep(300); }
  return out;
}
async function players() {
  const key = process.env.HYPIXEL_API_KEY; if (!key) { console.error('Set HYPIXEL_API_KEY first.'); process.exit(1); }
  const dir = path.join(DATA, 'leaderboards'), boardsByStat = {};
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); boardsByStat[j.stat] = j.entries; }
  const extra = await resolveNames(path.join(ROOT, 'ranking/players_extra.txt'));
  const picks = pickPlayers(boardsByStat, extra, parseInt(arg('limit', '500')));
  mkdir(DATA);
  const out = path.join(DATA, 'players.jsonl');
  const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).uuid) : []);
  const todo = picks.filter(p => !done.has(p.uuid));
  console.log(`${picks.length} players selected, ${done.size} already done, ${todo.length} to fetch`);
  const delay = parseInt(arg('delay', '350'));
  let n = 0;
  for (const pick of todo) {
    try {
      const j = await getJson(`https://api.hypixel.net/v2/player?uuid=${pick.uuid}`, { 'API-Key': key });
      if (j.success && j.player) fs.appendFileSync(out, JSON.stringify(buildRecord(j.player, pick)) + '\n');
    } catch (e) { console.log(`  ${pick.name || pick.uuid}: ${e.message}`); }
    if (++n % 25 === 0) console.log(`  ${n}/${todo.length}`);
    await sleep(delay);
  }
  console.log('done ->', out);
}

/* ---------------- keys: schema discovery ---------------- */
function flattenNumeric(obj, prefix = '', out = {}, depth = 0) {
  for (const [k, v] of Object.entries(obj || {})) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'number') out[p] = v; else if (v && typeof v === 'object' && !Array.isArray(v) && depth < 5) flattenNumeric(v, p, out, depth + 1);
  }
  return out;
}
async function keys(target) {
  const key = process.env.HYPIXEL_API_KEY; if (!key) { console.error('Set HYPIXEL_API_KEY first.'); process.exit(1); }
  let uuid = String(target || '').replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(uuid)) uuid = (await getJson(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(target)}`)).id;
  const j = await getJson(`https://api.hypixel.net/v2/player?uuid=${uuid}`, { 'API-Key': key });
  const flat = flattenNumeric(j.player.stats, 'stats');
  mkdir(DATA); fs.writeFileSync(path.join(DATA, `keys_${j.player.displayname}.json`), JSON.stringify(flat, null, 1));
  const hit = /dropper|zombie|pixel|wool|sheep|ctw|ender|disaster|throw_out|party|capture|build_?battle|guess|uhc/i;
  console.log(`${Object.keys(flat).length} numeric stat keys saved to data/keys_${j.player.displayname}.json\n\nKeys worth checking:`);
  Object.entries(flat).filter(([k]) => hit.test(k) && /win|kill|score|wave|round|best/i.test(k)).slice(0, 120).forEach(([k, v]) => console.log(`  ${k} = ${v}`));
}

/* ---------------- bundle ---------------- */
/** Keep ranks 1-100 exactly, then ~250 log-spaced points: far smaller, and it is all the curve fit uses. */
function thin(entries) {
  const sorted = entries.slice().sort((a, b) => a.rank - b.rank), maxRank = sorted[sorted.length - 1]?.rank || 1;
  const want = new Set(sorted.filter(e => e.rank <= 100).map(e => e.rank));
  for (let i = 0; i < 250; i++) { const t = 100 * Math.pow(maxRank / 100, i / 249); let best = null, bd = Infinity; for (const e of sorted) { const d = Math.abs(Math.log(e.rank / t)); if (d < bd) { bd = d; best = e; } } if (best) want.add(best.rank); }
  return sorted.filter(e => want.has(e.rank));
}
function bundle() {
  const out = { generated: new Date().toISOString(), boards: {}, players: [], coverage: {} };
  const dir = path.join(DATA, 'leaderboards');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) {
    const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    const keep = process.argv.includes('--full') ? j.entries : thin(j.entries);
    out.boards[j.stat] = { board: j.board, count: j.count, fetched: j.fetched, ranks: keep.map(e => e.rank), values: keep.map(e => e.value) };
  }
  const pf = path.join(DATA, 'players.jsonl');
  if (fs.existsSync(pf)) for (const line of fs.readFileSync(pf, 'utf8').split('\n').filter(Boolean)) {
    const r = JSON.parse(line);
    out.players.push({ name: r.name, rank: r.rank, why: r.why, networkExp: r.networkExp, ap: r.achievementPoints, firstLogin: r.firstLogin, lastLogin: r.lastLogin, boardRanks: r.boardRanks, values: r.values });
    for (const [id, ok] of Object.entries(r.resolved || {})) { const c = out.coverage[id] || (out.coverage[id] = { resolved: 0, total: 0 }); c.total++; if (ok) c.resolved++; }
  }
  fs.writeFileSync(path.join(DATA, 'analysis_bundle.json'), JSON.stringify(out));
  const unresolved = Object.entries(out.coverage).filter(([, c]) => c.resolved === 0).map(([id]) => id);
  console.log(`bundle: ${Object.keys(out.boards).length} boards, ${out.players.length} players -> data/analysis_bundle.json (${(fs.statSync(path.join(DATA, 'analysis_bundle.json')).size / 1024).toFixed(0)} KB)`);
  if (unresolved.length) console.log(`stat paths that matched NO player (wrong path, or nobody plays it): ${unresolved.join(', ')}`);
}

if (require.main === module) {
  const cmd = process.argv[2];
  const run = { discover, boards, inspect: () => inspect(process.argv[3]), import: () => importBundle(process.argv[3]), players, keys: () => keys(process.argv[3]), bundle }[cmd];
  if (!run) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^[\s\S]*?\/\*\*/, '')); process.exit(cmd ? 1 : 0); }
  Promise.resolve(run()).catch(e => { console.error(e); process.exit(1); });
}
module.exports = { inspect, thin, parseBoardPage, pagePlan, pickPlayers, buildRecord, flattenNumeric, fetchBoard, boards, players, bundle, keys, importBundle };