// api/_quest_lib.js
// Shared quest logic. Used by api/quest.js (live lookups) and api/_quest_board.js (per-game leaderboard).
// Underscore-prefixed files in /api are not exposed as routes on Vercel, so this is import-only.
'use strict';

// ---- Reset schedule (EDIT HERE if Hypixel's schedule differs) --------------------------------
// "Hypixel time" = US Eastern (daylight saving included). Assumed: daily quests reset at 12:00 AM there,
// weekly quests on Fridays at 12:00 AM there. The page shows every time in this same zone.
const HYPIXEL_TZ = 'America/New_York';
const WEEKLY_RESET_DOW = 5;       // 0 = Sunday ... 5 = Friday
const HOUR = 3600000, DAY = 86400000;

const tzFmt = new Intl.DateTimeFormat('en-US', { timeZone: HYPIXEL_TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
function tzParts(ms) { const o = {}; tzFmt.formatToParts(ms).forEach(p => { o[p.type] = p.value; }); return o; }
function tzOffset(ms) {                      // zone offset from UTC at this instant, in ms
  const o = tzParts(ms);
  return Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute, +o.second) - Math.floor(ms / 1000) * 1000;
}
function startOfDay(ms) {                    // 00:00 in Hypixel time on the day containing ms
  const off = tzOffset(ms), l = new Date(ms + off);
  const y = l.getUTCFullYear(), m = l.getUTCMonth(), d = l.getUTCDate();
  let guess = Date.UTC(y, m, d) - off;
  const off2 = tzOffset(guess);
  if (off2 !== off) guess = Date.UTC(y, m, d) - off2;   // a DST change happened between midnight and now
  return guess;
}
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekday = ms => WEEKDAYS.indexOf(tzParts(ms).weekday);

const lastDailyReset = now => startOfDay(now);
const nextDailyReset = last => startOfDay(last + 30 * HOUR);   // +30h always lands inside the next day, even on 23/25h DST days
function lastWeeklyReset(now) {
  let t = startOfDay(now);
  for (let i = 0; i < 7 && weekday(t) !== WEEKLY_RESET_DOW; i++) t = startOfDay(t - 12 * HOUR);
  return t;
}
const nextWeeklyReset = last => startOfDay(last + 7 * DAY + 12 * HOUR);
// Monthly quests: assumed to reset on the 1st of each month at 12:00 AM Hypixel time
function lastMonthlyReset(now) { const o = tzParts(now); return startOfDay(Date.UTC(+o.year, +o.month - 1, 1, 12)); }
function nextMonthlyReset(now) { const o = tzParts(now); return startOfDay(Date.UTC(+o.year, +o.month, 1, 12)); }

// Quest days in Hypixel time, for streaks. The zone offset only changes on whole hours, so it is cached per UTC hour.
const offCache = new Map();
function dayIdx(ms) {
  const h = Math.floor(ms / HOUR);
  let off = offCache.get(h);
  if (off === undefined) { off = tzOffset(h * HOUR); if (offCache.size > 300000) offCache.clear(); offCache.set(h, off); }
  return Math.floor((ms + off) / DAY);
}
const dayIso = idx => new Date(idx * DAY).toISOString().slice(0, 10);
function computeStreak(pq, now) {
  const days = new Set();
  for (const st of Object.values(pq || {})) if (st && Array.isArray(st.completions)) for (const c of st.completions) if (c && c.time) days.add(dayIdx(c.time));
  const sorted = [...days].sort((a, b) => a - b);
  let best = 0, run = 0, bestEnd = null;
  sorted.forEach((d, i) => { run = i && d === sorted[i - 1] + 1 ? run + 1 : 1; if (run > best) { best = run; bestEnd = d; } });
  const today = dayIdx(now);
  let cur = 0, d = days.has(today) ? today : today - 1;
  while (days.has(d)) { cur++; d--; }
  return { current: cur, best, doneToday: days.has(today), activeDays: days.size, bestFrom: best ? dayIso(bestEnd - best + 1) : null, bestTo: best ? dayIso(bestEnd) : null };
}

const GAME_NAMES = {
  arcade: 'Arcade', arena: 'Arena Brawl', bedwars: 'Bed Wars', blitz: 'Blitz SG', hungergames: 'Blitz SG', buildbattle: 'Build Battle',
  copsandcrims: 'Cops and Crims', duels: 'Duels', gingerbread: 'TKR', murder_mystery: 'Murder Mystery',
  paintball: 'Paintball', pit: 'The Pit', quake: 'Quakecraft', skyblock: 'SkyBlock', skywars: 'SkyWars',
  smash: 'Smash Heroes', supersmash: 'Smash Heroes', speed_uhc: 'Speed UHC', speeduhc: 'Speed UHC',
  tntgames: 'TNT Games', truecombat: 'Crazy Walls', uhc: 'UHC', vampirez: 'VampireZ', walls3: 'Mega Walls',
  walls: 'Walls', warlords: 'Warlords', battleground: 'Warlords', woolgames: 'Wool Games', mcgo: 'Cops and Crims',
  murdermystery: 'Murder Mystery', mm: 'Murder Mystery', thewalls: 'Walls', megawalls: 'Mega Walls',
  halloween: 'Halloween', christmas: 'Christmas', easter: 'Easter', summer: 'Summer', seasonal: 'Seasonal', general: 'General'
};
const PREFIXES = Object.keys(GAME_NAMES).sort((a, b) => b.length - a.length);

function gameName(key) {
  if (GAME_NAMES[key]) return GAME_NAMES[key];
  if (!key || key === 'other') return 'Other';
  return key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

const indexCache = new WeakMap();
function indexDefs(defs) {
  if (indexCache.has(defs)) return indexCache.get(defs);
  const idx = {};
  for (const [game, list] of Object.entries((defs && defs.quests) || {})) for (const def of list || []) idx[def.id] = { game, def };
  indexCache.set(defs, idx);
  return idx;
}
function gameOf(qid, idx) {
  if (idx[qid]) return idx[qid].game;
  for (const p of PREFIXES) if (qid.startsWith(p)) return p;
  return 'other';
}

// Hypixel names look like "Daily Quest: Arena Kills", "Weekly Quest: ...", "Mythic Quest: ...", "Special Quest: ..."
// Mythic quests count as daily quests (they are part of the in-game daily totals).
function kindOf(def) {
  const n = String(def.name || '');
  if (/^weekly\b/i.test(n)) return 'weekly';
  if (/^monthly\b/i.test(n)) return 'monthly';
  if (/^(daily|mythic)\b/i.test(n)) return 'daily';
  if (/^special\b/i.test(n)) return 'special';
  const t = String(def.type || '').toUpperCase();
  if (t.includes('MONTHLY')) return 'monthly';
  if (t.includes('WEEKLY')) return 'weekly';
  if (t.includes('DAILY')) return 'daily';
  if (/monthly/i.test(def.id || '')) return 'monthly';
  return /weekly/i.test(def.id || '') ? 'weekly' : 'daily';
}
function tagOf(def) {                 // only "Mythic" is a tag; Daily/Weekly/Monthly/Special are the quest's kind
  return /^mythic\b/i.test(String(def.name || '')) ? 'Mythic' : null;
}
function cleanName(def) { return String(def.name || def.id || '').replace(/^(daily|weekly|monthly|mythic|special)\s+quest:\s*/i, ''); }

// Strips colour codes (§x and %%aqua%%) and puts each objective on its own line when Hypixel runs them together.
const SPLIT = /\s+(?=(?:Kill|Win|Get|Play|Deal|Heal|Collect|Complete|Earn|Destroy|Capture|Score|Break|Reach|Place|Open|Defeat|Assist|Eliminate|Survive|Gain|Finish)\b)/g;
function cleanDesc(def) {
  let d = String(def.description || '').replace(/§./g, '').replace(/%%\w+%%/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
  if (!d.includes('\n') && (def.objectives || []).length > 1) d = d.replace(SPLIT, '\n');
  return d;
}

function retiredGames(games) {
  const set = new Set();
  const g = games && games.games;
  if (g) for (const v of Object.values(g)) if (v && v.retired && v.databaseName) set.add(String(v.databaseName).toLowerCase());
  return set;
}

function countByGame(playerQuests, defs) {
  const idx = indexDefs(defs || {});
  const out = {};
  for (const [qid, st] of Object.entries(playerQuests || {})) {
    if (!st || !Array.isArray(st.completions) || !st.completions.length) continue;
    const g = gameOf(qid, idx);
    out[g] = (out[g] || 0) + st.completions.length;
  }
  return out;
}

// For checking classification: per-game counts of daily / weekly / special quests as the site sees them.
function summarizeDefs(defs, games) {
  const retired = retiredGames(games);
  const totals = { daily: 0, weekly: 0, monthly: 0, special: 0 }, byGame = {}, mythic = [], special = [], monthly = [], unprefixed = [], skipped = [];
  for (const [game, list] of Object.entries(defs.quests || {})) {
    if (retired.has(game.toLowerCase())) { skipped.push(game); continue; }
    for (const def of list || []) {
      const k = kindOf(def);
      totals[k]++;
      (byGame[game] = byGame[game] || { daily: 0, weekly: 0, monthly: 0, special: 0 })[k]++;
      if (!/^(daily|weekly|monthly|mythic|special)\s+quest:/i.test(String(def.name || ''))) unprefixed.push(`${game}: ${def.name} (${def.id}) -> ${k}`);
      if (tagOf(def) === 'Mythic') mythic.push(def.name);
      if (k === 'special') special.push(`${game}: ${def.name}`);
      if (k === 'monthly') monthly.push(`${game}: ${def.name}`);
    }
  }
  return { totals, byGame, mythic, special, monthly, unprefixed, retiredGamesSkipped: skipped };
}

function buildQuestResponse(player, defs, games, opts = {}) {
  const now = Date.now();
  const dailyCut = lastDailyReset(now), weeklyCut = lastWeeklyReset(now), monthlyCut = lastMonthlyReset(now);
  const idx = indexDefs(defs);
  const retired = retiredGames(games);
  const pq = player.quests || {};

  const quests = [];
  let total = 0;
  for (const st of Object.values(pq)) if (st && Array.isArray(st.completions)) total += st.completions.length;

  for (const [game, list] of Object.entries(defs.quests || {})) {
    if (retired.has(game.toLowerCase())) continue;
    for (const def of list || []) {
      const kind = kindOf(def);
      const cut = kind === 'daily' ? dailyCut : kind === 'monthly' ? monthlyCut : weeklyCut;   // special quests use the weekly cut (assumption)
      const st = pq[def.id] || {};
      const comps = Array.isArray(st.completions) ? st.completions : [];
      let last = 0;
      for (const c of comps) if (c && c.time > last) last = c.time;
      // requirements: [{ type: 'OneTimeQuestRequirement' }] -> can only ever be completed once
      const once = (def.requirements || []).some(r => r && r.type === 'OneTimeQuestRequirement');
      const doneByTime = once ? comps.length > 0 : last >= cut;
      // A reset only reopens finished quests. One you accepted but didn't finish keeps its progress until it is done.
      const a = st.active || null;
      const ao = a && a.objectives ? a.objectives : null;
      const aoKeys = ao ? Object.keys(ao) : [];
      const defObjs = def.objectives || [];

      const obj = defObjs.map((o, oi) => {
        const target = o.type === 'BooleanObjective' ? 1 : (o.integer || 1);
        let v = ao ? ao[o.id] : undefined;
        if (v === undefined && ao && aoKeys.length === defObjs.length) v = ao[aoKeys[oi]];
        const p = typeof v === 'number' ? v : (v ? 1 : 0);
        return [Math.min(p, target), target];
      });
      const full = obj.length > 0 && obj.every(o => o[0] >= o[1]) && (!a.started || a.started >= cut);   // an old full one was not done this period
      const done = doneByTime || full;
      if (done) obj.forEach(o => { o[0] = o[1]; });
      const started = obj.some(o => o[0] > 0);

      // XP: the quest's own XP reward. FestivalExperienceReward is event XP and is ignored; if a quest lists both a
      // "Multiplied" and a plain XP reward, only the multiplied one is used so nothing is counted twice.
      let xpMult = 0, xpPlain = 0, coins = 0;
      for (const r of def.rewards || []) {
        const t = String(r.type || '').toLowerCase();
        if (t.includes('festival')) continue;
        if (t.includes('experience')) { if (t.includes('multiplied')) xpMult += r.amount || 0; else xpPlain += r.amount || 0; }
        else if (t.includes('coin')) coins += r.amount || 0;
      }
      const xp = xpMult || xpPlain;
      quests.push({
        id: def.id, game, name: cleanName(def), tag: tagOf(def), desc: cleanDesc(def),
        kind, once, status: done ? 'done' : started ? 'progress' : 'todo',
        obj, last: last || null, n: comps.length, xp, coins
      });
    }
  }

  const gameKeys = new Set(quests.map(x => x.game));
  const out = {
    now, name: player.displayname || null,
    resets: { tz: HYPIXEL_TZ, dailyLast: dailyCut, weeklyLast: weeklyCut, dailyNext: nextDailyReset(dailyCut), weeklyNext: nextWeeklyReset(weeklyCut), monthlyLast: monthlyCut, monthlyNext: nextMonthlyReset(now) },
    total, byGame: countByGame(pq, defs), quests
  };
  if (opts.streak) out.streak = computeStreak(pq, now);       // only computed when the page asks for it (?streak=1)

  // Completion history: only built when asked for (calendar). Quest table + delta-encoded seconds + quest index.
  if (opts.history) {
    const qids = [], qpos = {}, rows = [];
    for (const [qid, st] of Object.entries(pq)) {
      if (!st || !Array.isArray(st.completions)) continue;
      let i = qpos[qid];
      if (i === undefined) { i = qids.length; qids.push(qid); qpos[qid] = i; }
      for (const c of st.completions) if (c && c.time) rows.push([Math.floor(c.time / 1000), i]);
    }
    rows.sort((a, b) => a[0] - b[0]);
    const t = [], q = [];
    let prev = 0;
    for (const [sec, i] of rows) { t.push(sec - prev); prev = sec; q.push(i); }
    const qmeta = qids.map(id => {
      const hit = idx[id];
      return { id, name: hit ? cleanName(hit.def) : id, game: gameOf(id, idx), kind: hit ? kindOf(hit.def) : 'daily' };
    });
    qmeta.forEach(m => gameKeys.add(m.game));
    out.history = { qmeta, t, q };
  }
  out.gameNames = {};
  for (const k of gameKeys) out.gameNames[k] = gameName(k);
  return out;
}

module.exports = { buildQuestResponse, countByGame, summarizeDefs, gameName, GAME_NAMES, lastDailyReset, lastWeeklyReset, lastMonthlyReset, nextDailyReset, nextWeeklyReset, nextMonthlyReset, computeStreak, HYPIXEL_TZ };