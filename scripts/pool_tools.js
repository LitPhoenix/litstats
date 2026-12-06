// Read-only helper for the ranking pool (talks to your running API, never to Hypixel). Put it in scripts/.
//   node scripts/pool_tools.js health                    which config hash / pool this API is serving, and how many players are hidden as stale
//   node scripts/pool_tools.js quantiles sb_lily         value spread of one stat in the pool + a ready-to-paste "anchors" curve for the spec
//   node scripts/pool_tools.js missing sb_lily sb_level  players with sb_level > 0 but sb_lily = 0 -> data/seed-failed.json (then: seed_ranking.js --failed --force)
// RANK_API defaults to http://localhost:3000. For the live site: $env:RANK_API="https://litstats.com"
const fs = require('fs'), path = require('path');
const API = (process.env.RANK_API || 'http://localhost:3000').replace(/\/$/, '');
const [cmd, a, b] = process.argv.slice(2);
(async () => {
  const res = await fetch(`${API}/api/rank?pool=1&limit=3000&t=${Date.now()}`, { headers: process.env.LITSTATS_AUTH ? { 'X-Litstats-Auth': process.env.LITSTATS_AUTH } : {} });
  const p = await res.json();
  if (!p.players) { console.error('no pool in the response:', JSON.stringify(p).slice(0, 200)); process.exit(1); }
  const col = Object.fromEntries((p.ids || []).map((id, i) => [id, i]));
  if (cmd === 'health') {
    console.log({ api: API, configHash: p.h, storedPlayers: p.size, shown: p.returned, hiddenAsStale: p.stale });
    console.log('top 10 by score:', p.players.slice(0, 10).map(x => x[1]).join(', '));
    return;
  }
  if (cmd === 'quantiles') {
    if (!(a in col)) { console.error('unknown stat', a); process.exit(1); }
    const v = p.players.map(x => x[5][col[a]]).filter(x => x > 0).sort((x, y) => x - y), n = v.length;
    const q = (f) => Math.round(v[Math.min(n - 1, Math.floor(f * n))] * 100) / 100;
    console.log(`${a}: ${n} of ${p.players.length} players have a value | p50 ${q(.5)}  p75 ${q(.75)}  p90 ${q(.9)}  p97 ${q(.97)}  max ${v[n - 1]}`);
    console.log('paste into the stat in ranking_spec.json (tweak the scores to taste):');
    const raw = [[0, 0], [q(.5), 0.3], [q(.75), 0.5], [q(.9), 0.7], [q(.97), 0.88], [v[n - 1], 1]], an = [];
    for (const pt of raw) { const last = an[an.length - 1]; if (last && pt[0] <= last[0]) last[1] = pt[1]; else an.push(pt); }   // x must strictly increase
    console.log(JSON.stringify({ scale: { type: 'anchors', anchors: an } }));
    return;
  }
  if (cmd === 'missing') {
    if (!(a in col) || !(b in col)) { console.error('usage: missing <zeroStat> <nonZeroStat>'); process.exit(1); }
    const list = p.players.filter(x => !(x[5][col[a]] > 0) && x[5][col[b]] > 0).map(x => ({ uuid: x[0], why: `${a} missing` }));
    const f = path.join(__dirname, '..', 'data', 'seed-failed.json');
    fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(list, null, 1));
    console.log(`${list.length} players written to ${f}. Re-seed just them: node scripts/seed_ranking.js --failed --force`);
    return;
  }
  console.log('commands: health | quantiles <statId> | missing <zeroStatId> <nonZeroStatId>');
})().catch(e => { console.error(e.message); process.exit(1); });