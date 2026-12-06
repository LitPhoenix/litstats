#!/usr/bin/env node
/**
 * build_rank_config.js (v2): ranking/ranking_spec.json + data/leaderboards/*.json  ->  api/_rank_config.json
 *
 *  Tuning file (optional) ranking/ranking_tuning.json: { params, gameWeight{group:x}, statWeight{stat:x}, disabledStats[], curve{stat:{type:'template'|'empirical'|'power',k}}, caps{stat:{cappedBy,capMargin}|null}, gameGamma{group:x}, statPopulation{stat:players}, gamePop{group:players}, gameSpecialist{group:{peak,decay}|null}, statRef{stat:#1 value} }
 *  params also take scoreFlatten (universal squeeze of the final score, 1 = off), scoreGamma (s^gamma, default 1), popExponent (niche games worth less, default 0 = off) and gameCap + capSlope (a game score above gameCap counts only capSlope of the excess; default 1/1 = off)
 *  Weight-only tuning does not change the stat list, so stored player vectors stay valid (no re-seed needed).
 *
 *  Hand-set inputs (spec): which stats exist, their `signal` (how skill-revealing the KIND of stat is), a few special rules
 *  (anchors for Creeper Attack, discount + cappedBy for the purchasable Network Level) and the global knobs in spec.params.
 *  Everything else is read off the leaderboards:
 *
 *   CURVE      real board -> log-log knots (position as a function of value). Stats with no board borrow the pooled MEDIAN curve
 *              of all real boards (as a function of value / #1), so nothing is fitted from a single player.
 *   DIFFICULTY a stat is scored as an estimated percentile, 1 - log10(position) / L, where L = log10(field size), field size = the
 *              board's size. L is shrunk towards log10(nRef) by (1 - fieldShrink) because board size is partly a tracking cap.
 *              Bigger field -> the same rank is worth more. This is how harder games earn more.
 *   POWER      weight w = signal x resolution x (discount) x (unboardedFactor if no board).
 *              resolution = log10(value at rank 10 / value at rank 1000), clamped to [resolutionMin, 1]: how much the stat actually
 *              separates the elite. Saturating / capped stats (Achievement Points: top 1000 within 2x of each other) get little
 *              power; stats where the top 1000 are spread over 10x or more get full power.
 */
const fs = require('fs'), path = require('path');
const ROOT = process.env.RANK_ROOT || path.join(__dirname, '..');
const readJSON = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const spec = readJSON('ranking/ranking_spec.json');
/* Optional tuner export (ranking/ranking_tuning.json, written by the live weight dashboard). It only ever overrides: delete the file to go back to the spec. */
const tuning = fs.existsSync(path.join(ROOT, 'ranking/ranking_tuning.json')) ? readJSON('ranking/ranking_tuning.json') : null;
const T = tuning || {};
const P = { scoreGamma: 1, popExponent: 0, gameCap: 1, capSlope: 1, scoreFlatten: 1, ...spec.params, ...(T.params || {}) };
const SIGNAL = { wins: 1.0, score: 1.0, xp: 0.85, level: 0.8, finals: 0.85, record: 0.6, kills: 0.55, rounds: 0.4, objective: 0.35, assists: 0.3 };
const log10 = Math.log10, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN; };

const DATA = path.join(ROOT, 'data/leaderboards');
const tailPins = fs.existsSync(path.join(ROOT, 'ranking/ranking_tail.json')) ? readJSON('ranking/ranking_tail.json').pins || {} : {};
const BOARD_MAP = (() => { try { return readJSON('ranking/nadeshiko_boards.json').boards || {}; } catch (e) { return {}; } })();

/** position of a value on knots (same maths as _rank_lib.positionFromKnots, no tail) and its inverse */
function posAtValue(K, v) {
  if (v >= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (v >= K[i][0]) { const [v0, p0] = K[i - 1], [v1, p1] = K[i], t = log10(v0 / v) / log10(v0 / v1); return Math.pow(10, log10(p0) + t * (log10(p1) - log10(p0))); }
  return null;
}
function valueAtPos(K, p, tail) {
  if (p <= K[0][1]) return K[0][0];
  for (let i = 1; i < K.length; i++) if (p <= K[i][1]) { const [v0, p0] = K[i - 1], [v1, p1] = K[i]; if (p1 === p0) return v1; const t = (log10(p) - log10(p0)) / (log10(p1) - log10(p0)); return Math.pow(10, log10(v0) + t * (log10(v1) - log10(v0))); }
  const [vl, pl] = K[K.length - 1];
  return vl / Math.pow(p / pl, 1 / (tail || 1));
}

/* ---------- empirical curve from a real board ---------- */
function fitEmpirical(id) {
  const file = path.join(DATA, `${id}.json`);
  if (!fs.existsSync(file)) return null;
  const boardFile = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (BOARD_MAP[id] && boardFile.board && BOARD_MAP[id] !== boardFile.board) { console.warn(`WARNING: data/leaderboards/${id}.json holds ${boardFile.board} but ${id} maps to ${BOARD_MAP[id]}. Ignored.`); return null; }
  let pts = boardFile.entries.map((e, i) => ({ rank: e.rank ?? i + 1, value: e.value })).filter(e => e.value > 0 && e.rank >= 1).sort((a, b) => a.rank - b.rank || b.value - a.value);
  const mono = [];                                                   // value must not rise with rank
  for (const e of pts) if (!mono.length || e.value <= mono[mono.length - 1].value) mono.push(e);
  pts = mono;
  if (pts.length < 30) return null;
  const maxRank = pts[pts.length - 1].rank;
  const targets = [...new Set(Array.from({ length: 40 }, (_, i) => Math.round(Math.pow(maxRank, i / 39))))];
  const picked = new Map();
  for (const t of targets) { let best = pts[0], bd = Infinity; for (const e of pts) { const d = Math.abs(Math.log(e.rank / t)); if (d < bd) { bd = d; best = e; } } picked.set(best.rank, best); }
  let knots = [...picked.values()].map(e => [e.value, e.rank]).concat((tailPins[id] || []).map(([v, p]) => [v, p]));
  knots.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const K = [];                                                      // strictly falling value, non-decreasing position
  for (const [v, p] of knots) { const last = K[K.length - 1]; if (last && v >= last[0]) continue; K.push([v, last ? Math.max(p, last[1]) : p]); }
  const b = K[K.length - 1], a = K.slice().reverse().find(k => k[1] <= b[1] / 8) || K[Math.floor(K.length / 2)];
  const rawTail = a && a[0] > b[0] ? log10(b[1] / a[1]) / log10(a[0] / b[0]) : 1;
  const tail = clamp(rawTail, P.tailMin, P.tailMax);
  const v10 = valueAtPos(K, 10, tail), v1000 = valueAtPos(K, 1000, tail);
  const resolution = clamp(log10(v10 / v1000), P.resolutionMin, 1);
  const second = pts.find(e => e.rank > 1);
  return { knots: K, tail: Math.round(tail * 100) / 100, population: Math.max(maxRank, boardFile.count || 0, 1000), maxRank, resolution, spread: v10 / v1000, outlierLeader: second ? pts[0].value / second.value : 1 };
}

const stats = spec.stats.map(s => ({ ...s }));
const known = new Set(stats.map(s => s.id)), knownG = new Set(spec.groups.map(g => g.id));
if (tuning) {
  for (const k of [...Object.keys(T.statWeight || {}), ...(T.disabledStats || []), ...Object.keys(T.curve || {}), ...Object.keys(T.caps || {}), ...Object.keys(T.statPopulation || {}), ...Object.keys(T.statRef || {})]) if (!known.has(k)) console.warn(`tuning: unknown stat "${k}" ignored`);
  for (const k of [...Object.keys(T.gameWeight || {}), ...Object.keys(T.gameGamma || {}), ...Object.keys(T.gamePop || {}), ...Object.keys(T.gameSpecialist || {})]) if (!knownG.has(k)) console.warn(`tuning: unknown game "${k}" ignored`);
}
for (const s of stats) s._emp = fitEmpirical(s.id);
const isNet = (gid) => (spec.groups.find(g => g.id === gid) || {}).kind === 'network';

/* ---------- template: pooled median curve of all real (non-network) boards, as a function of value / #1 ---------- */
const boards = stats.filter(s => s._emp && !isNet(s.group));
const grid = Array.from({ length: 41 }, (_, i) => Math.pow(10, -i * 0.1));          // x = value / #1 from 1 down to 1e-4
const template = [];
for (const x of grid) {
  const logs = [];
  for (const s of boards) { const K = s._emp.knots, p = posAtValue(K, x * K[0][0]); if (p) logs.push(log10(p)); }
  if (logs.length < 5) break;
  const lp = Math.max(median(logs), template.length ? log10(template[template.length - 1][1]) : 0);
  template.push([x, Math.pow(10, lp)]);
}
template[0] = [1, 1];
const templateTail = Math.round(median(boards.map(s => s._emp.tail)) * 100) / 100;

/* ---------- field size, resolution, weights ---------- */
const gpop = {};
for (const g of spec.groups) { const ps = stats.filter(s => s.group === g.id && s._emp).map(s => s._emp.population); gpop[g.id] = ps.length ? median(ps) : P.defaultPopulation; }
for (const s of stats) {
  const sc = s.scale && s.scale.type;
  s._kind = s._emp && sc !== 'anchors' ? 'empirical' : sc === 'anchors' ? 'anchors' : 'template';
  const cv = (T.curve || {})[s.id];                                   // tuner override: forces the curve style, keeps the stat's tuned weight
  if (cv && ['empirical', 'template', 'power'].includes(cv.type) && !(cv.type === 'empirical' && !s._emp)) { s._kind = cv.type; s._k = cv.k; s._forced = true; }
  if (s._kind === 'power' && !(s._k > 0)) { console.warn(`tuning: ${s.id} power curve needs k > 0, using template`); s._kind = 'template'; }
  if (T.caps && s.id in T.caps) { const c = T.caps[s.id]; if (c) { s.cappedBy = c.cappedBy; s.capMargin = c.capMargin; } else { delete s.cappedBy; delete s.capMargin; } }
  s._popNat = s._emp ? s._emp.population : (gpop[s.group] || P.defaultPopulation);
  s._pop = (T.statPopulation || {})[s.id] ?? s._popNat;
  s._L = P.fieldShrink * log10(s._pop) + (1 - P.fieldShrink) * log10(P.nRef);
  const res = s._emp && s._kind !== 'anchors' ? s._emp.resolution : P.defaultResolution;
  s._wBase = (SIGNAL[s.signal] ?? 1) * res * (s.discount ?? 1) * (s.weight ?? 1);   // signal x resolution x discount: what the tuner multiplies
  s._unb = !s._emp && s._kind !== 'anchors';                                          // boardless stats carry unboardedFactor, whatever curve style is chosen
  s._w = s._wBase * (s._unb ? P.unboardedFactor : 1);
  s._w *= (T.statWeight || {})[s.id] ?? 1;
  if ((T.disabledStats || []).includes(s.id)) s._w = 0;                // weight 0 keeps the stat in stored vectors (no re-seed)
}
const sumW = {}; for (const s of stats) sumW[s.group] = (sumW[s.group] || 0) + s._w;

const out = {
  meta: { perfectScore: spec.perfectScore, population: spec.population, model: 'v2', params: P, tuning: tuning ? { label: T.label || null, exported: T.exported || null } : null, template: template.map(([x, p]) => [Math.round(x * 1e6) / 1e6, Math.round(p * 100) / 100]), templateTail,
    note: 'Generated by scripts/build_rank_config.js. Edit ranking/ranking_spec.json (stats, signal, params) instead. Path syntax: a+b sums, a|b first that exists, x*3 weights a term.' },
  groups: spec.groups.map(g => { const o = { id: g.id, name: g.name, game: g.game, kind: g.kind || 'game' }; const w = (T.gameWeight || {})[g.id] ?? g.weight; if (w != null && w !== 1) o.weight = w; const gm = (T.gameGamma || {})[g.id]; if (gm != null) o.gamma = gm; const sp = T.gameSpecialist && g.id in T.gameSpecialist ? T.gameSpecialist[g.id] : g.specialist; if (sp) o.spec = { peak: sp.peak, decay: sp.decay };
    if (g.kind !== 'network') { const nat = Math.round(gpop[g.id]), pp = (T.gamePop || {})[g.id] ?? nat; o.pop = Math.round(pp); if (o.pop !== nat) o.popNat = nat; } return o; }),
  stats: stats.map(s => {
    const o = { group: s.group, id: s.id, label: s.label, path: s.path, ref: s.ref, population: s._pop, L: Math.round(s._L * 1000) / 1000, w: Math.round(s._w * 1e6) / 1e6, points: sumW[s.group] > 0 ? Math.round((s._w / sumW[s.group]) * 1000) : 0 };
    if (s._kind === 'empirical') { o.scale = { type: 'empirical', knots: s._emp.knots, tail: s._emp.tail }; o.ref = s._emp.knots[0][0]; }
    else if (s._kind === 'anchors') o.scale = s.scale;
    else if (s._kind === 'power') { o.scale = { type: 'power', k: s._k }; if (s._emp) o.ref = s._emp.knots[0][0]; }
    else o.scale = { type: 'template' };
    o.wBase = Math.round(s._wBase * 1e6) / 1e6;                  // w = wBase x (unb ? params.unboardedFactor : 1) x statWeight multiplier (0 if disabled)
    if (s._unb) o.unb = true;
    if (s._emp && s._kind !== 'empirical') o.emp = { knots: s._emp.knots, tail: s._emp.tail };   // original board curve, kept when a tuning forces another style
    if ((T.statRef || {})[s.id] > 0) { o.refNat = o.ref; o.ref = T.statRef[s.id]; }   // #1 value override (used by template / power curves)
    if (s._pop !== s._popNat) o.popNat = s._popNat;                      // natural field size, kept when a tuning overrides it
    if (s.cappedBy) { o.cappedBy = s.cappedBy; o.capMargin = s.capMargin ?? 0.05; }
    if (s.icon) o.icon = s.icon;
    if (s.verify) o.verify = true;
    if (s.fixed) o.fixed = true;                                  // never takes a decay slot / the specialist peak in its game
    if (s._kind === 'empirical' && s._emp.resolution < 0.6) o.sat = { m: Math.round(Math.min(0.7, 1 - s._emp.resolution) * 100) / 100, v1k: Math.round(valueAtPos(s._emp.knots, 1000, s._emp.tail)) };   // saturating board: also reward closeness to #1
    return o;
  }),
};
fs.writeFileSync(path.join(ROOT, 'api/_rank_config.json'), JSON.stringify(out, null, 1));

/* ---------- report ---------- */
const real = out.stats.filter(s => s.scale.type === 'empirical');
if (tuning) console.log(`tuning applied: "${T.label || 'unnamed'}"  (${Object.keys(T.params || {}).length} params, ${Object.keys(T.gameWeight || {}).length} game weights, ${Object.keys(T.statWeight || {}).length} stat weights, ${(T.disabledStats || []).length} disabled, ${Object.keys(T.curve || {}).length} curves, ${Object.keys(T.caps || {}).length} caps)`);
console.log(`wrote api/_rank_config.json  (${out.stats.length} stats, ${real.length} on real boards, ${out.stats.length - real.length - out.stats.filter(s => s.scale.type === 'anchors').length} on the template curve, template tail ${templateTail})\n`);
console.log('stat power (share of its game, %) and what drives it:');
for (const g of out.groups) {
  const m = out.stats.filter(s => s.group === g.id);
  console.log(`  ${g.name.padEnd(18)}` + m.map(s => `${s.label.replace(/ (Wins|Kills|Experience|Score)$/, ' $1').slice(0, 26)} ${(s.w / m.reduce((a, x) => a + x.w, 0) * 100).toFixed(0)}%`).join('  |  '));
}
console.log('\nboards (elite spread = value@10 / value@1000, field = board size):');
for (const s of stats.filter(s => s._emp)) console.log(`  ${s.id.padEnd(18)} spread ${s._emp.spread.toFixed(1).padStart(6)}x  resolution ${s._emp.resolution.toFixed(2)}  field ${String(s._emp.population).padStart(6)}  tail ${s._emp.tail}${s._emp.outlierLeader > 1.5 ? `  (#1 is ${s._emp.outlierLeader.toFixed(1)}x #2: harmless, only positions are used)` : ''}`);

/* ---------- sanity check: archetype players ---------- */
const lib = require('../api/_rank_lib');
const stOf = Object.fromEntries(out.stats.map(s => [s.id, s]));
function valueFor(st, pos) {
  if (pos == null) return 0;
  const sc = st.scale;
  if (sc.type === 'empirical') return valueAtPos(sc.knots, pos, sc.tail);
  if (sc.type === 'power') return st.ref / Math.pow(pos, 1 / sc.k);
  if (sc.type === 'template') return st.ref * valueAtPos(out.meta.template.map(([x, p]) => [x, p]), pos, templateTail);
  const target = clamp(1 - log10(pos) / 5, 0, 1), A = sc.anchors;                      // anchors: invert the piecewise-linear scale
  for (let i = 1; i < A.length; i++) if (target <= A[i][1]) return A[i - 1][0] + ((target - A[i - 1][1]) / (A[i][1] - A[i - 1][1])) * (A[i][0] - A[i - 1][0]);
  return A[A.length - 1][0];
}
function player(def, over = {}, netPos = def) {
  const v = {};
  for (const s of out.stats) { const g = s.group; const p = s.id in over ? over[s.id] : g in over ? over[g] : isNet(g) ? netPos : def; v[s.id] = valueFor(s, p); }
  return v;
}
const gameIds = out.groups.filter(g => g.kind !== 'network').map(g => g.id);
const seeds = Object.fromEntries(out.stats.map(s => [s.id, s.ref]));
const score = (v) => lib.scorePlayer(v, seeds, 'smart').total;
const rows = [
  ['Rank 30 in every stat', score(player(30))],
  ['Rank 100 in every stat', score(player(100))],
  ['Rank 300 in every stat', score(player(300))],
  ['Rank 1,000 in every stat', score(player(1000))],
  ['Rank 5,000 in every stat', score(player(5000))],
  ['#1 in 1 game, nothing else', score(player(null, { [gameIds[1]]: 1 }, null))],
  ['#1 in 2 games, nothing else', score(player(null, { [gameIds[1]]: 1, [gameIds[2]]: 1 }, null))],
  ['#1 in 2 games + rank 1,000 elsewhere', score(player(1000, { [gameIds[1]]: 1, [gameIds[2]]: 1 }))],
  ['#1 in 2 games + rank 100 elsewhere', score(player(100, { [gameIds[1]]: 1, [gameIds[2]]: 1 }))],
  ['Top 10 in 5 games, nothing else', score(player(null, Object.fromEntries(gameIds.slice(1, 6).map(g => [g, 10])), null))],
  ['Rank 100 everywhere, network level bought to #1', score(player(100, { network_level: 1 }))],
  ['Only network level #1 (bought)', score(player(null, { network_level: 1 }, null))],
];
console.log('\nsanity check (score out of 1000):');
for (const [n, s] of rows) console.log(`  ${String(Math.round(s)).padStart(4)}  ${n}`);