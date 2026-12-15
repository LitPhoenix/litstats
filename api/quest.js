// GET /api/quest?uuid=...  (or ?name=...)  -> a lean quest payload for quest.html (Quest Tracker).
// Lighter than /api/player (no raw achievement/stat dumps) and cached for less time, so progress feels live.
// If _quest_lib.js is missing from the deploy, answer with a readable JSON error instead of crashing the function.
let buildQuestResponse = null, libError = null;
try { ({ buildQuestResponse } = require('./_quest_lib')); } catch (e) { libError = e.message; }

let defsCache = null, defsTime = 0, gamesCache = null, gamesTime = 0;
// Short in-memory cache so the calendar's follow-up (history) request doesn't cost a second Hypixel call
const playerCache = new Map();

async function safeFetchJSON(url, options = {}) {
  const res = await fetch(url, { ...options, signal: options.signal || AbortSignal.timeout(8000) });   // never wait on a hung Hypixel for long
  if (res.status === 429) return { rateLimited: true };
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  try { return JSON.parse(text); } catch (e) { throw new Error('API returned invalid JSON'); }
}

// Same rank logic as player.js so the name colours match everywhere.
function getPlayerRank(player) {
  if (player.prefix) return player.prefix.replace(/§./g, '');
  if (player.rank && player.rank !== 'NORMAL') return player.rank;
  if (player.monthlyPackageRank && player.monthlyPackageRank !== 'NONE') return 'MVP++';
  const ranks = { MVP_PLUS: 'MVP+', MVP: 'MVP', VIP_PLUS: 'VIP+', VIP: 'VIP' };
  if (player.newPackageRank) return ranks[player.newPackageRank] || 'NON';
  if (player.packageRank) return ranks[player.packageRank] || 'NON';
  return 'NON';
}

// GET /api/quest_top (rewritten to /api/quest?top=1) -> { last_update, games: [{ key, name, total, players: [{ uuid, username, count }] }] }
async function questTop(req, res) {
  if (!require('./_lib/guard').guard(req, res, { cache: 'public, max-age=60, s-maxage=120, stale-while-revalidate=600' })) return;
  try { return res.status(200).json(await require('./_quest_board').getBoard(100)); }
  catch (e) { console.error('quest_top error:', e); return res.status(500).json({ error: `Failed to load board: ${e.message}` }); }
}

module.exports = async (req, res) => {
  if (req.query && req.query.top !== undefined) return questTop(req, res);
  // CORS, origin lock, rate limit and caching: api/_lib/guard.js
  if (!require('./_lib/guard').guard(req, res, { cache: 'public, max-age=30, s-maxage=60, stale-while-revalidate=300' })) return;

  if (!buildQuestResponse) return res.status(500).json({ error: `Quest library failed to load: ${libError}` });

  const { uuid, name } = req.query;
  let targetUuid = uuid;
  if (name && !uuid) {   // shared resolver: memory -> Redis -> Mojang -> playerdb (api/_lib/players.js)
    try { targetUuid = await require('./_lib/players').resolveUuid(name); }
    catch (e) {
      if (e.status === 404 || e.status === 400) return res.status(e.status).json({ error: e.status === 404 ? 'Player not found' : 'Invalid username', code: e.status === 404 ? 'NOT_FOUND' : 'BAD_NAME' });
      return res.status(503).json({ error: "Couldn't look up that name right now (Mojang isn't answering). Try again in a minute.", code: 'LOOKUP_DOWN' });
    }
  }
  if (!targetUuid && req.query.debug !== 'summary') return res.status(400).json({ error: 'Missing UUID or Name' });

  const API_KEY = require('./_lib/hypixelkey').key();
  if (!API_KEY) return res.status(500).json({ error: 'Server missing API Key' });

  try {
    // Definitions change rarely: cache for an hour per warm instance
    if (!defsCache || Date.now() - defsTime > 3600000) {
      const d = await safeFetchJSON('https://api.hypixel.net/v2/resources/quests');
      if (d && d.success) { defsCache = d; defsTime = Date.now(); }
    }
    if (!gamesCache || Date.now() - gamesTime > 86400000) {
      try {
        const g = await safeFetchJSON('https://api.hypixel.net/v2/resources/games');
        if (g && g.success) { gamesCache = g; gamesTime = Date.now(); }
      } catch (e) { /* retired flags are optional */ }
    }
    if (!defsCache) return res.status(503).json({ error: "Hypixel's API isn't answering right now, so quests can't load. Try again in a minute.", code: 'HYPIXEL_DOWN' });

    // ?debug=summary -> how the site classifies quests (daily/weekly/special per game). No player needed.
    if (req.query.debug === 'summary') return res.status(200).json(require('./_quest_lib').summarizeDefs(defsCache, gamesCache));

    let pData;
    const hit = playerCache.get(targetUuid);
    let fetchedAt = Date.now();
    if (hit && Date.now() - hit.t < 45000) { pData = hit.data; fetchedAt = hit.t; }
    else {
      try { pData = await safeFetchJSON(`https://api.hypixel.net/v2/player?uuid=${targetUuid}`, { headers: { 'API-Key': API_KEY } }); }
      catch (e) { console.error('hypixel player fetch failed:', e.message); pData = null; }
      if (pData && pData.success && pData.player) {
        playerCache.set(targetUuid, { t: fetchedAt, data: pData });
        if (playerCache.size > 100) playerCache.delete(playerCache.keys().next().value);
      }
    }
    // Error responses are never CDN-cached (guard); code lets the page show a clear message.
    if (pData && pData.rateLimited) { res.setHeader('Retry-After', '60'); return res.status(429).json({ error: 'Hypixel is limiting lookups right now. Try again in a minute.', code: 'HYPIXEL_RATE_LIMIT' }); }
    if (!pData || !pData.success) {
      if (pData) console.error('hypixel said:', pData.cause);
      return res.status(503).json({ error: "Hypixel's API isn't answering right now, so quests can't load. Try again in a minute.", code: 'HYPIXEL_DOWN' });
    }
    if (!pData.player) return res.status(404).json({ error: 'Player not found on Hypixel', code: 'NOT_FOUND' });

    // ?debug=<questId> returns the raw definition + this player's raw entry, for checking field names / reset times
    if (req.query.debug) {
      const id = String(req.query.debug);
      const def = Object.values(defsCache.quests || {}).flat().find(x => x.id === id) || null;
      const raw = (pData.player.quests || {})[id] || null;
      const iso = ms => new Date(ms).toISOString();
      return res.status(200).json({ id, def, player: raw && { ...raw, completions: (raw.completions || []).slice(-8).map(c => ({ ...c, iso: iso(c.time) })) },
        now: iso(Date.now()), sampleKeys: Object.keys(pData.player.quests || {}).slice(0, 12) });
    }
    const body = buildQuestResponse(pData.player, defsCache, gamesCache, { history: req.query.history === '1', streak: req.query.streak === '1' });
    body.uuid = pData.player.uuid || targetUuid;
    body.fetchedAt = fetchedAt;
    body.rank = getPlayerRank(pData.player);
    body.rankPlusColor = pData.player.rankPlusColor || 'RED';
    body.monthlyRankColor = pData.player.monthlyRankColor || 'GOLD';
    // Feed the per-game leaderboard (Upstash). Waits briefly so Vercel doesn't cut it off; never blocks the response for long.
    if (req.query.history !== '1') {
      try { await Promise.race([require('./_quest_board').record(body.uuid, pData.player.displayname, body.byGame), new Promise(r => setTimeout(r, 800))]); }
      catch (e) { console.warn('quest board skipped:', e.message); }
    }
    try { await require('./_identity').withGuild(body, body.uuid); } catch (e) {}   // guild tag from Redis if /ranking has it
    return res.status(200).json(body);
  } catch (error) {
    console.error('quest api error:', error);
    return res.status(500).json({ error: 'Something went wrong loading quests. Try again in a minute.', code: 'API_ERROR' });
  }
};