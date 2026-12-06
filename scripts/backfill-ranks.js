// Light backfill for the ranking pool: ONE Hypixel call per player (/v2/player), no SkyBlock call, no guild call.
// Use it after adding/changing stats: it recomputes every stat from the fresh player data, keeps each player's stored
// SkyBlock stats (paths @skyblockLevel / @lilyWeight) and guild tag, rescores, and saves under the current stat list.
//   node scripts/backfill-ranks.js --where   show which Upstash DB + RANK_PREFIX this script reads, and every ranking key in it (use this first)
//   node scripts/backfill-ranks.js --dry     count what would be refreshed, no writes
//   node scripts/backfill-ranks.js           run (resumable: backfill-progress.json). --fresh starts over, --all also redoes up-to-date records
//   DELAY_MS=1100 default (~1 player/s). RANK_PREFIX=litstats:# reads another pool.
// Assumes the new stats were ADDED AFTER the old ones in _rank_config.json (old stored vectors are a prefix of the new order).
const fs = require('fs');
const path = require('path');
for (const base of [process.cwd(), __dirname]) for (const rel of ['.', '..', '../..', 'litstats']) {
  const f = path.join(base, rel, '.env.local');
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const lib = require('../api/_rank_lib');
const core = require('../api/_rank_core');
const kv = require('../api/_kv');

const PFX = process.env.RANK_PREFIX || 'litstats:rank';
const K = { refs: PFX + ':refs', total: PFX + ':total', players: PFX + ':players' };
const args = new Set(process.argv.slice(2)), DRY = args.has('--dry');
const DELAY = parseInt(process.env.DELAY_MS) || 1100, BATCH = 50, PROGRESS = 'backfill-progress.json';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const isSB = (s) => s.path === '@skyblockLevel' || s.path === '@lilyWeight';

async function where() {
  console.log('RANK_PREFIX in use:', PFX);
  for (const [k, v] of Object.entries(process.env)) if (/REDIS|KV_|UPSTASH/i.test(k) && /URL/i.test(k)) { try { console.log(k, '->', new URL(v).host); } catch (e) { console.log(k, '-> (set)'); } }
  let cur = '0'; const found = new Set();
  do { const r = await kv.redis(['SCAN', cur, 'MATCH', '*rank*', 'COUNT', 500]); cur = String(r[0]); (r[1] || []).forEach(k => found.add(k)); } while (cur !== '0');
  if (!found.size) console.log('no keys containing "rank" in this database: wrong Upstash database in .env.local?');
  for (const key of [...found].sort()) {
    const t = await kv.redis(['TYPE', key]), n = t === 'hash' ? await kv.redis(['HLEN', key]) : t === 'zset' ? await kv.redis(['ZCARD', key]) : '';
    console.log(key.padEnd(44), String(t).padEnd(6), n);
  }
  console.log('\nThe ":players" key with ~1700 entries is your pool. Run again with RANK_PREFIX set to that key without ":players", e.g.');
  console.log('  PowerShell:  $env:RANK_PREFIX="litstats:#"; node scripts/backfill-ranks.js --dry');
}

(async () => {
  if (args.has('--where')) return where();
  const [pf, rf] = await kv.pipeline([['HGETALL', K.players], ['HGETALL', K.refs]]);
  const players = new Map(), refs = {};
  for (let i = 0; i < (pf || []).length; i += 2) { try { players.set(pf[i], JSON.parse(pf[i + 1])); } catch (e) {} }
  for (let i = 0; i < (rf || []).length; i += 2) refs[rf[i]] = Number(rf[i + 1]);
  const list = lib.enabled(), hNow = lib.configHash();
  console.log(`${players.size} players in ${K.players}; current model: ${list.length} stats (hash ${hNow})`);
  if (players.size < 50) console.log('That is few. If you expected more, run with --where to find the right database / RANK_PREFIX.');

  let done = new Set();
  if (!args.has('--fresh')) try { done = new Set(JSON.parse(fs.readFileSync(PROGRESS, 'utf8'))); } catch (e) {}
  let tooLong = 0;
  const todo = [...players].filter(([u, r]) => {
    if (done.has(u) || !r || !Array.isArray(r.v)) return false;
    if (r.v.length > list.length) { tooLong++; return false; }          // saved under a LONGER stat list: cannot be mapped, needs refresh-ranks.js
    return args.has('--all') || r.h !== hNow || r.v.length !== list.length;
  }).sort((a, b) => (b[1].s || 0) - (a[1].s || 0)).map(([u]) => u);   // strongest players first
  console.log(`${todo.length} to backfill (1 Hypixel call each, ~${Math.round(todo.length * DELAY / 60000)} min, ~${Math.ceil(todo.length / BATCH) * 3 + 2} Upstash commands)` + (tooLong ? `; ${tooLong} skipped: stored vector longer than current stat list` : ''));
  if (DRY || !todo.length) return;

  let batch = [], raisedAll = {}, ok = 0, fail = 0, streak = 0, aborted = false, chk = 0, bad = 0;
  const flush = async () => {
    if (!batch.length) return;
    if (Object.keys(raisedAll).length) await kv.redis(['HSET', K.refs, ...Object.entries(raisedAll).flat()]);
    await kv.redis(['HSET', K.players, ...batch.flatMap(([u, r]) => [u, JSON.stringify(r)])]);
    await kv.redis(['ZADD', K.total, ...batch.flatMap(([u, r]) => [r.s, u])]);
    batch.forEach(([u]) => done.add(u)); batch = []; raisedAll = {};
    fs.writeFileSync(PROGRESS, JSON.stringify([...done]));
  };
  for (let i = 0; i < todo.length; i++) {
    const uuid = todo[i], old = players.get(uuid);
    try {
      const player = await core.fetchPlayer(uuid), values = lib.extractValues(player);
      if (chk < 20) {                                                   // sanity: old values should still be close to fresh ones; a shifted stat order is wildly off
        list.forEach((s, k) => { if (!isSB(s) && k < old.v.length && old.v[k] > 10) { chk++; const q = values[s.id] / old.v[k]; if (!(q > 0.5 && q < 2)) bad++; } });
        if (chk >= 20 && bad / chk > 0.4) { console.error(`Stored values do not match fresh ones (${bad}/${chk}). The stat order probably changed in the middle of the list: backfill would corrupt records. Stopping.`); aborted = true; break; }
      }
      list.forEach((s, k) => { if (isSB(s)) values[s.id] = k < old.v.length ? old.v[k] : 0; });      // keep stored SkyBlock numbers
      const { scored, raised } = core.score(values, refs);
      Object.assign(refs, raised); Object.assign(raisedAll, raised);
      batch.push([uuid, { ...old, u: player.displayname || old.u, r: core.getPlayerRank(player), rp: player.rankPlusColor || 'RED', mr: player.monthlyRankColor || 'GOLD',
        s: lib.round(scored.total, 2), t: Date.now(), h: hNow, v: list.map(s => lib.round(values[s.id] || 0)) }]);   // g (guild) and f stay as they were
      ok++; streak = 0;
    } catch (e) {
      if (e.status === 429) { console.log('rate limited, waiting 30s'); await sleep(30000); i--; continue; }
      if (e.status === 404) done.add(uuid);
      fail++; console.warn(uuid, e.message);
      if (++streak >= 5) { console.error('5 failures in a row, stopping.'); aborted = true; break; }
    }
    if (batch.length >= BATCH) { await flush(); console.log(`${i + 1}/${todo.length} ok ${ok} failed ${fail}`); }
    await sleep(DELAY);
  }
  await flush();
  if (!aborted) try { fs.unlinkSync(PROGRESS); } catch (e) {}
  console.log(`finished: ok ${ok}, failed ${fail}${aborted ? ' (stopped early, run again to resume)' : ''}`);
})();