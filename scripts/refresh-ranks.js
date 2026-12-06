// Maintenance script for the ranking database. Talks to Hypixel and Upstash directly (no website needed), writes in batches.
//   node refresh-ranks.js --rescore   scoring/weights/curves changed: recompute every total from the stored values. No Hypixel calls.
//   node refresh-ranks.js             paths or stats changed: re-fetch every player from Hypixel (resumable, ~2.2 s per player).
//   node refresh-ranks.js --cleanup   delete the old per-stat sorted sets (one command, frees space)
//   add --dry to see the command estimate without writing, --fresh to ignore refresh-progress.json and start over
//   add --stale to refresh only the players whose stored record is out of date (hidden from the leaderboard)
//   RANK_PREFIX=litstats:# uses a separate pool instead of the live one (see seed_ranking.js)
// Run it from the repo root. It reads HYPIXEL_API_KEY and the Upstash variables from .env.local.
const fs = require('fs');
const path = require('path');
for (const base of [process.cwd(), __dirname]) for (const rel of ['.', '..', '../..', 'litstats']) {
  const f = path.join(base, rel, '.env.local');
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  console.log('loaded env from', f);
}
const lib = require('../api/_rank_lib');
const core = require('../api/_rank_core');
const kv = require('../api/_kv');

const PFX = process.env.RANK_PREFIX || 'litstats:rank';
const K = { refs: PFX + ':refs', total: PFX + ':total', players: PFX + ':players' };
const args = new Set(process.argv.slice(2)), DRY = args.has('--dry');
const DELAY = parseInt(process.env.DELAY_MS) || 3300, BATCH = 50, PROGRESS = 'refresh-progress.json';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let used = 0;
const run = async (cmd) => { used++; return DRY ? null : kv.redis(cmd); };

async function load() {
  used += 2;
  const [pf, rf] = await kv.pipeline([['HGETALL', K.players], ['HGETALL', K.refs]]);
  const players = new Map(), refs = {};
  for (let i = 0; i < pf.length; i += 2) { try { players.set(pf[i], JSON.parse(pf[i + 1])); } catch (e) {} }
  for (let i = 0; i < rf.length; i += 2) refs[rf[i]] = Number(rf[i + 1]);
  return { players, refs };
}
/** One HSET (records) + one ZADD (totals) per batch, plus references if they were raised. */
async function flush(batch, raised) {
  if (!batch.length) return;
  if (Object.keys(raised).length) await run(['HSET', K.refs, ...Object.entries(raised).flat()]);
  await run(['HSET', K.players, ...batch.flatMap(([u, r]) => [u, JSON.stringify(r)])]);
  await run(['ZADD', K.total, ...batch.flatMap(([u, r]) => [r.s, u])]);
}

(async () => {
  if (args.has('--cleanup')) {
    const keys = [K.total + ':old', ...lib.config.stats.map(s => `litstats:rank:stat:${s.id}`)];
    console.log(`deleting ${keys.length - 1} old per-stat sets in 1 command`); await run(['DEL', ...keys.slice(1)]);
    console.log('commands used:', used); return;
  }
  const { players, refs } = await load();
  console.log(`${players.size} players loaded (2 commands)`);

  if (args.has('--rescore')) {
    const out = []; let raisedAll = {}, skipped = 0;
    for (const [uuid, rec] of players) {
      if (!core.usable(rec) || rec.h !== lib.configHash()) { skipped++; continue; }   // stat list changed: the stored values no longer line up, only a full refresh is safe
      const { scored, refs: r2, raised } = core.score(core.valuesOf(rec), refs);
      Object.assign(raisedAll, raised); Object.assign(refs, raised);
      out.push([uuid, { ...rec, s: lib.round(scored.total, 2), h: lib.configHash(), v: [...rec.v, ...Array(lib.enabled().length - rec.v.length).fill(0)] }]);
    }
    for (let i = 0; i < out.length; i += 200) { await flush(out.slice(i, i + 200), i ? {} : raisedAll); process.stdout.write('.'); }
    console.log(`\nrescored ${out.length} players. commands used: ${used}`);
    if (skipped) console.log(`SKIPPED ${skipped} players: their stat list is out of date. Run a full refresh (no flags).`);
    return;
  }

  let done = new Set();
  if (!args.has('--fresh')) try { done = new Set(JSON.parse(fs.readFileSync(PROGRESS, 'utf8'))); } catch (e) {}
  const hNow = lib.configHash();
  const todo = [...players.keys()].filter(u => !done.has(u) && (!args.has('--stale') || players.get(u).h !== hNow));   // --stale: only records saved under an older stat list (they are hidden on the leaderboard)
  console.log(`${todo.length} to refresh. Estimated Upstash commands: ${Math.ceil(todo.length / BATCH) * 2 + 4}. Hypixel time: ~${Math.round(todo.length * DELAY / 60000)} min`);
  if (DRY) return;
  let batch = [], raisedAll = {}, ok = 0, fail = 0, streak = 0, aborted = false;
  const save = async () => { await flush(batch, raisedAll); batch.forEach(([u]) => done.add(u)); batch = []; raisedAll = {}; fs.writeFileSync(PROGRESS, JSON.stringify([...done])); };
  for (let i = 0; i < todo.length; i++) {
    const uuid = todo[i];
    try {
      const { rec, raised } = await core.buildRecord(uuid, players.get(uuid), refs);
      Object.assign(refs, raised); Object.assign(raisedAll, raised); batch.push([uuid, rec]); ok++; streak = 0;
    } catch (e) {
      if (e.status === 429) { console.log('rate limited, waiting 30s'); await sleep(30000); i--; continue; }
      if (e.status === 404) done.add(uuid);                       // gone from Hypixel: skip next time
      fail++; console.warn(uuid, e.message);
      if (++streak >= 5) { console.error('5 failures in a row, stopping.'); aborted = true; break; }
    }
    if (batch.length >= BATCH) { await save(); console.log(`${i + 1}/${todo.length} ok ${ok} failed ${fail} commands ${used}`); }
    await sleep(DELAY);
  }
  await save();
  if (!aborted) try { fs.unlinkSync(PROGRESS); } catch (e) {}          // finished: the next run starts from scratch instead of skipping everyone
  console.log(`finished: ok ${ok}, failed ${fail}, Upstash commands used: ${used}`);
})();