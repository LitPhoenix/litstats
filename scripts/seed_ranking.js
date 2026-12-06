/**
 * seed_ranking.js: fills the ranking pool with strong players so "#1" reference values and positions mean something.
 *
 * Sources (all deduplicated, in this priority order):
 *   1. data/leaderboards/*.json           (the Nadeshiko boards you imported: top 1000 of every board; players who appear on the
 *                                          most boards come first, so all-rounders and specialists are both covered)
 *   2. Hypixel's public /v2/leaderboards  (top players of many stats; no API key needed)
 *   3. ap_hunters_data.json               (your AP top 200)
 *   4. questers_data.json                 (your top questers)
 * Each player is scored by calling your own /api/rank, which also saves them. So this script needs no Redis
 * credentials and no Hypixel key, only the API URL (and your auth token if Cloudflare protects it).
 *
 *   To fill a SEPARATE pool: deploy a preview with RANK_PREFIX=litstats:# and point RANK_API at it.
 *   RANK_API=https://api.litstats.com LITSTATS_AUTH=... node scripts/seed_ranking.js [--limit 1500] [--top 1000] [--dry] [--force]
 *
 *   --force  re-fetch every player from Hypixel even when their record is inside the cooldown (use after fixing the scoring code
 *            or adding stats, so records saved by the old code are not reused).
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const API = (process.env.RANK_API || 'https://api.litstats.com').replace(/\/$/, '');
const AUTH = process.env.LITSTATS_AUTH;
const args = process.argv.slice(2);
const limit = args.includes('--limit') ? parseInt(args[args.indexOf('--limit') + 1]) : 1500;   // default 1500: the boards hold ~17,000 unique players, pass a bigger --limit when you want more
const dry = args.includes('--dry');
const force = args.includes('--force');
const TOP = args.includes('--top') ? parseInt(args[args.indexOf('--top') + 1]) : 1000;   // only boards ranks 1..TOP count as seeds
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const DELAY = parseInt(process.env.SEED_DELAY_MS) || 3300;   // each player costs 3 Hypixel calls (player, SkyBlock profiles, guild); the key allows ~1 call/s
const doFetch = globalThis.fetch || require('node-fetch');
const clean = (u) => String(u || '').replace(/-/g, '').toLowerCase();

function fromFile(file) {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    return (d.country_leaderboard || []).flatMap(c => (c.top_players || []).map(p => p.uuid));
  } catch (e) { console.warn(`skip ${file}: ${e.message}`); return []; }
}

function fromBoards() {
  const dir = path.join(ROOT, 'data/leaderboards');
  if (!fs.existsSync(dir)) { console.warn('skip data/leaderboards: not found (run collect_rank_data.js import first)'); return []; }
  const seen = new Map();                                   // uuid -> { boards, best }
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
    let b; try { b = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { continue; }
    for (const e of b.entries || []) {
      const u = clean(e.uuid), r = e.rank ?? Infinity;
      if (!u || r > TOP) continue;
      const s = seen.get(u) || { boards: 0, best: Infinity };
      s.boards++; s.best = Math.min(s.best, r); seen.set(u, s);
    }
  }
  return [...seen.entries()].sort((a, b) => b[1].boards - a[1].boards || a[1].best - b[1].best).map(([u]) => u);
}

async function fromLeaderboards() {
  try {
    const res = await doFetch('https://api.hypixel.net/v2/leaderboards');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    return Object.values(j.leaderboards || {}).flat().flatMap(l => l.leaders || []);
  } catch (e) { console.warn(`skip Hypixel leaderboards: ${e.message}`); return []; }
}

async function main() {
  const all = [...fromBoards(), ...await fromLeaderboards(), ...fromFile('ap_hunters_data.json'), ...fromFile('questers_data.json')].map(clean).filter(u => /^[0-9a-f]{32}$/.test(u));
  const uuids = [...new Set(all)].slice(0, limit);
  console.log(`[ranking] ${uuids.length} unique players to score${dry ? ' (dry run)' : ''}${force ? ' (force: cooldown ignored)' : ''}`);
  if (dry) return;

  let ok = 0, failed = 0, cachedHits = 0;
  for (let i = 0; i < uuids.length; i++) {
    let wasCached = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await doFetch(`${API}/api/rank?uuid=${uuids[i]}${force ? '&force=1' : ''}`, { headers: AUTH ? { 'X-Litstats-Auth': AUTH } : {} });
        if (res.status === 429) { await sleep(8000); continue; }
        if (res.ok) {
          ok++;
          try { wasCached = !!(await res.json()).cached; } catch (e) {}
          if (wasCached) cachedHits++;
        } else failed++;
        break;
      } catch (e) { if (attempt === 2) failed++; await sleep(1500); }
    }
    if ((i + 1) % 50 === 0) console.log(`[ranking] ${i + 1}/${uuids.length}  ok ${ok}  failed ${failed}  cached ${cachedHits}`);
    if (!wasCached) await sleep(DELAY);   // stays under Hypixel's rate limit; a cached answer made no Hypixel call, so no wait
  }
  console.log(`[ranking] done. ok ${ok}, failed ${failed}, cached ${cachedHits}`);
}
main().catch(e => { console.error(e); process.exit(1); });