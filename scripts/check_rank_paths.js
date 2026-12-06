/**
 * check_rank_paths.js: verifies every stat path in api/_rank_config.json against a real /v2/player response.
 *   node scripts/check_rank_paths.js player_sample.json      (a saved /v2/player response, key removed)
 *   HYPIXEL_API_KEY=... node scripts/check_rank_paths.js <uuid>
 * Prints each stat's value, and flags paths that came back missing so you know what to fix in the config.
 */
const fs = require('fs');
const lib = require('../api/_rank_lib');
(async () => {
  const arg = process.argv[2];
  if (!arg) { console.error('usage: check_rank_paths.js <sample.json | uuid>'); process.exit(1); }
  let player;
  if (fs.existsSync(arg)) { const j = JSON.parse(fs.readFileSync(arg, 'utf8')); player = j.player || j; }
  else {
    const f = globalThis.fetch || require('node-fetch');
    const r = await f(`https://api.hypixel.net/v2/player?uuid=${arg.replace(/-/g, '')}`, { headers: { 'API-Key': process.env.HYPIXEL_API_KEY } });
    player = (await r.json()).player;
  }
  if (!player) { console.error('No player object found.'); process.exit(1); }
  const missing = [];
  for (const s of lib.config.stats) {
    if (s.disabled || !s.path) { console.log(`  --      ${s.label.padEnd(28)} disabled${s.note ? ' (' + s.note + ')' : ''}`); continue; }
    const raw = s.path.startsWith('@') ? 'derived' : lib.readPath(player, s.path);
    const v = lib.extractValues(player)[s.id];
    const bad = raw === null;
    if (bad) missing.push(s);
    console.log(`  ${bad ? 'MISSING' : 'ok     '} ${s.label.padEnd(28)} ${String(v).padStart(10)}   ${s.path}${s.verify ? '   (verify)' : ''}`);
  }
  console.log(`\n${missing.length} path(s) missing. A missing path is normal for a game the player never played; it is a bug only if it is missing for a player who has played it.`);
})();