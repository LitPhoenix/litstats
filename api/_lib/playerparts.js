// What each game page needs from a player. /api/player?name=...&for=bedwars answers with only that, about a tenth of the full
// answer. Without `for`, or with a word that is not here, the answer is complete: the AP and quest pages use nearly all of it.
// A page that starts to read something new: add it here. tests/playerparts.test.js keeps the list and the pages together.
'use strict';

// who the player is: on every player card
const WHO = ['fetchedAt', 'username', 'uuid', 'rank', 'rankPlusColor', 'monthlyRankColor', 'guildTag', 'guildColor'];

// stats = games from rawStats, keep = whole fields, more = fields that are cut down first
const PARTS = {
  bedwars: { stats: ['Bedwars'], keep: ['bedwars'] },
  skywars: { stats: ['SkyWars'], keep: ['angelsDescent'] },
  mm: { stats: ['MurderMystery'], keep: ['murderMystery'] },
  buildbattle: { stats: ['BuildBattle'] },
  blitz: {
    keep: ['overallStats', 'currentCoins', 'blitzStars', 'blitzKits', 'blitzPrestiges', 'kitStats'],
    more: { rawAchievements: (all) => Object.fromEntries(Object.entries(all || {}).filter(([k]) => k.startsWith('blitz_'))) },
  },
  megawalls: {
    keep: ['megaWalls'],
    more: { completedAchievements: (list) => (list || []).filter((a) => String(a.game).replace('Max ', '') === 'Mega Walls').map(({ game, title }) => ({ game, title })) },
  },
};

/** The part of a full answer that one page needs. */
function only(full, page) {
  const part = Object.hasOwn(PARTS, String(page)) ? PARTS[page] : null;
  if (!part) return full;
  const out = {};
  for (const k of [...WHO, ...(part.keep || [])]) if (full[k] !== undefined) out[k] = full[k];
  if (part.stats) out.rawStats = Object.fromEntries(part.stats.filter((g) => full.rawStats?.[g]).map((g) => [g, full.rawStats[g]]));
  for (const [k, cut] of Object.entries(part.more || {})) out[k] = cut(full[k]);
  return out;
}

/* The last few full answers, for 2 minutes: somebody who goes from one game page to the next asks Hypixel once, not once per page. */
const KEEP_MS = 120000, KEEP = 8, LAST = new Map();
function remember(full) { LAST.delete(full.uuid); LAST.set(full.uuid, full); if (LAST.size > KEEP) LAST.delete(LAST.keys().next().value); }
function recent(uuid, now = Date.now()) { const x = LAST.get(uuid); if (!x) return null; if (now - x.fetchedAt < KEEP_MS) return x; LAST.delete(uuid); return null; }

module.exports = { PARTS, only, remember, recent, _forget: () => LAST.clear() };
