/**
 * Nadeshiko browser collector.  Nadeshiko answers 403 to scripts, but your own browser is fine, so this runs IN the browser.
 *
 *  1. Open https://nadeshiko.io/leaderboard/NETWORK_ACHIEVEMENT_POINTS?page=1 (any nadeshiko.io page works).
 *  2. Open DevTools (F12) -> Console, paste this whole file, press Enter.
 *  3. MODE = 'discover' (default) lists every leaderboard id it can find. Copy the right ids into BOARDS below,
 *     set MODE = 'collect', paste again. It downloads nadeshiko_bundle.json (a few hundred KB).
 *  4. Then, on your machine:  node scripts/collect_rank_data.js import path/to/nadeshiko_bundle.json
 *
 * It fetches ranks 1-1000 densely, then a geometric sample of pages out to the last page (rank 100,000),
 * about 25 requests per board, politely spaced. If a download is blocked: copy(__nadeshikoBundle) and paste into a file.
 */
(async () => {
  const MODE = 'collect';                 // 'discover' | 'collect'
  const BOARDS = {
  achievement_points: "NETWORK_ACHIEVEMENT_POINTS",
  quests: "NETWORK_QUESTS_COMPLETED", network_level: "NETWORK_NETWORK_LEVEL",
  sw_experience: "SKYWARS_EXP", bw_experience: "BEDWARS_EXP", duels_wins: "DUELS_WINS", mm_wins: "MURDER_MYSTERY_WINS", blitz_wins: "BLITZ_WINS", mw_final_kills: "MEGA_WALLS_FINAL_KILLS",
  uhc_score: "UHC_SCORE", suhc_score: "SPEED_UHC_SCORE", cvc_score: "COPS_AND_CRIMS_SCORE", wl_wins: "WARLORDS_WINS", smash_wins: "SMASH_HEROES_WINS", quake_kills: "QUAKECRAFT_KILLS",
  pb_kills: "PAINTBALL_KILLS", arena_wins: "ARENA_BRAWL_WINS", walls_wins: "WALLS_WINS", tnt_run: "TNT_GAMES_TNTRUN_WINS", pvp_run: "TNT_GAMES_PVPRUN_WINS", tnt_tag: "TNT_GAMES_TNTTAG_WINS",
  bow_spleef: "TNT_GAMES_BOWSPLEEF_WINS", tnt_wizards: "TNT_GAMES_WIZARDS_WINS", party_games: "ARCADE_PARTY_WINS", hide_seek: "ARCADE_HIDE_AND_SEEK_WINS", zombies_wins: "ARCADE_ZOMBIES_WINS", dropper_wins: "ARCADE_DROPPER_WINS",
  wg_level: "WOOL_GAMES_LEVEL", bb_score: "BUILD_BATTLE_SCORE"
  };
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const get = async (id, page) => {
    const res = await fetch(`/leaderboard/${id}?page=${page}`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (!res.ok) { const e = new Error(`HTTP ${res.status}`); e.status = res.status; throw e; }
    return res.json();
  };

  if (MODE === 'discover') {
    const ids = new Set();
    document.querySelectorAll('a[href*="/leaderboard/"]').forEach(a => { const m = a.getAttribute('href').match(/\/leaderboard\/([A-Za-z0-9_]+)/); if (m) ids.add(m[1]); });
    const games = ['NETWORK', 'BEDWARS', 'SKYWARS', 'DUELS', 'ARCADE', 'TNT_GAMES', 'BUILD_BATTLE', 'MEGA_WALLS', 'BLITZ', 'UHC', 'SPEED_UHC', 'COPS_AND_CRIMS', 'WARLORDS', 'SMASH_HEROES', 'MURDER_MYSTERY', 'WOOL_GAMES', 'VAMPIREZ', 'QUAKECRAFT', 'PAINTBALL', 'ARENA_BRAWL', 'WALLS', 'TURBO_KART_RACERS'];
    const stats = ['WINS', 'KILLS', 'LEVEL', 'NETWORK_LEVEL', 'QUESTS_COMPLETED', 'ACHIEVEMENT_POINTS', 'EXPERIENCE', 'SCORE'];
    console.log(`Found ${ids.size} board id(s) in links on this page:`, [...ids]);
    console.log('Probing common names (about a minute)...');
    const hits = [];
    for (const g of games) for (const s of stats) {
      const id = `${g}_${s}`;
      try { const j = await get(id, 1); if ((j.data || []).length) { hits.push(id); console.log('FOUND', id, '#1 =', j.data[0].value, 'count =', j.count); } } catch (e) { /* not a board */ }
      await sleep(250);
    }
    console.log('Done. Boards found by probing:', hits, '\nCopy the ids you want into BOARDS, set MODE = "collect" and run again.');
    return;
  }

  // page plan: 1-10 densely, then geometric out to the last page
  const plan = (count, size = 100) => { const last = Math.max(1, Math.ceil(count / size)), p = new Set(Array.from({ length: Math.min(10, last) }, (_, i) => i + 1)); for (let x = 12; x < last; x = Math.ceil(x * 1.35)) p.add(x); p.add(last); return [...p].sort((a, b) => a - b); };
  const bundle = { generated: new Date().toISOString(), boards: {} };
  for (const [stat, id] of Object.entries(BOARDS)) {
    try {
      const first = await get(id, 1), size = (first.data || []).length || 100, entries = [...first.data];
      for (const page of plan(first.count || 1000, size).filter(p => p > 1)) {
        try { const j = await get(id, page); if (!(j.data || []).length) break; entries.push(...j.data); } catch (e) { if (e.status === 404 || e.status === 400) break; throw e; }
        await sleep(500 + Math.random() * 500);
      }
      bundle.boards[stat] = { board: id, count: first.count, entries: entries.map(e => ({ uuid: e.uuid, tagged_name: e.tagged_name, ranking: e.ranking, value: e.value })) };
      console.log(`${stat}: ${entries.length} samples, deepest rank ${entries[entries.length - 1].ranking}`);
    } catch (e) { console.warn(`${stat} (${id}) failed: ${e.message}`); }
  }
  window.__nadeshikoBundle = bundle;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(bundle)], { type: 'application/json' }));
  a.download = 'nadeshiko_bundle.json'; document.body.appendChild(a); a.click(); a.remove();
  console.log('Downloaded nadeshiko_bundle.json. Next: node scripts/collect_rank_data.js import <that file>');
})();