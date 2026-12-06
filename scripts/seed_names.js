/* Seed the player-name search index (Redis ls:names) used by search suggestions.
   Run once from the repo root (reads Upstash vars from .env.local):   node scripts/seed_names.js
   Add --dry to count without writing.
   Sources: ap_hunters_data.json, questers_data.json, max_games_data.json and the /ranking pool (litstats:rank:players).
   Live lookups keep the index up to date afterwards (api/_lib/players.js -> rememberPlayer). */
const fs = require('fs'), path = require('path');
for (const rel of ['.env.local', 'scripts/.env.local']) {
  const f = path.join(__dirname, '..', rel); if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
const kv = require('../api/_kv');
const DRY = process.argv.includes('--dry');
const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;
const players = new Map();      // uuid -> { name, rank, plus, monthly }
const add = (uuid, name, rank = 'NON', plus = '', monthly = '') => {
  uuid = String(uuid || '').replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(uuid) || !NAME_RE.test(name || '')) return;
  const prev = players.get(uuid);
  if (!prev || (prev.rank === 'NON' && rank !== 'NON')) players.set(uuid, { name, rank, plus, monthly });
};
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')); } catch (e) { return null; } };

for (const f of ['ap_hunters_data.json', 'questers_data.json']) {
  (readJson(f)?.country_leaderboard || []).forEach((c) => (c.top_players || []).forEach((p) => add(p.uuid, p.username)));
}
const mg = readJson('max_games_data.json');
const walk = (o) => { if (!o || typeof o !== 'object') return; if (o.uuid && (o.username || o.name)) add(o.uuid, o.username || o.name, o.rank, o.rankPlusColor, o.monthlyRankColor); Object.values(o).forEach(walk); };
walk(mg);

(async () => {
  if (!kv.isConfigured()) { console.log('Upstash env vars not found (.env.local). Static sources only:', players.size, 'players'); return; }
  const prefix = process.env.RANK_PREFIX || 'litstats:rank';
  try {
    const flat = await kv.redis(['HGETALL', prefix + ':players']) || [];
    for (let i = 0; i < flat.length; i += 2) { try { const r = JSON.parse(flat[i + 1]); add(flat[i], r.u, r.r, r.rp, r.mr); } catch (e) {} }
  } catch (e) { console.warn('ranking pool not read:', e.message); }
  console.log('players to index:', players.size);
  if (DRY) return;
  const entries = [...players.entries()];
  for (let i = 0; i < entries.length; i += 400) {
    const cmds = [];
    for (const [uuid, p] of entries.slice(i, i + 400)) {
      const member = [p.name.toLowerCase(), p.name, uuid, p.rank || 'NON', p.plus || '', p.monthly || ''].join('|');
      cmds.push(['ZADD', 'ls:names', '0', member], ['HSET', 'ls:nameidx', uuid, member]);
    }
    await kv.pipeline(cmds);
    process.stdout.write(`\r${Math.min(i + 400, entries.length)} / ${entries.length}`);
  }
  console.log('\ndone. Redis commands used:', entries.length * 2, '(in', Math.ceil(entries.length / 400), 'requests)');
})();
