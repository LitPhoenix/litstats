(() => {
  const API = LitAPI.base;
  const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;
  const PAGE = 50;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const fmt = (n) => (Number.isInteger(n) ? n.toLocaleString() : Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 }));
  const num = (n) => (typeof tabNum === 'function' ? tabNum(Math.round(n * 100) / 100) : fmt(n));
  const withLoader = async (text, fn) => { if (window.showLoader) window.showLoader(text); try { return await fn(); } finally { if (window.hideLoader) window.hideLoader(); } };
  const showError = (msg, retry) => {
    $('errorText').textContent = msg || ''; $('errorBox').classList.toggle('hidden', !msg);
    const r = $('errorRetry'); r.classList.toggle('hidden', !retry); r.onclick = retry ? () => { showError(''); retry(); } : null;
  };

  /* ================= icons (same logic as cabinet's getGameIconUrl) ================= */
  const MC_ICONS = { 'Arcade': 'slime_ball.png', 'Bed Wars': 'bed.png', 'SkyWars': 'eye_of_ender.png', 'Murder Mystery': 'bow.png', 'TNT Games': 'tnt.png', 'Build Battle': 'crafting_table.png', 'Duels': 'fishing_rod.png', 'UHC': 'golden_apple.png', 'Speed UHC': 'golden_carrot.png', 'Cops and Crims': 'iron_bars.png', 'Mega Walls': 'soul_sand.png', 'Smash Heroes': 'smash.png', 'Warlords': 'stone_axe.png', 'Blitz': 'diamond_sword.png', 'VampireZ': 'wither_skeleton_skull.png', 'Quake': 'firework.png', 'Paintball': 'snowball.png', 'Arena Brawl': 'blaze_powder.png', 'Walls': 'sand.png', 'TKR': 'minecart.png' };
  const GAME_ICONS = { 'Arcade': 'Arcade-64.png', 'Bed Wars': 'BedWars-64.png', 'Build Battle': 'BuildBattle-64.png', 'Cops and Crims': 'CVC-64.png', 'Duels': 'Duels-64.png', 'Mega Walls': 'MegaWalls-64.png', 'Murder Mystery': 'MurderMystery-64.png', 'Blitz': 'SG-64.png', 'SkyWars': 'Skywars-64.png', 'Smash Heroes': 'SmashHeroes-64.png', 'Speed UHC': 'SpeedUHC-64.png', 'TNT Games': 'TNT-64.png', 'UHC': 'UHC-64.png', 'Warlords': 'Warlords-64.png', 'Arena Brawl': 'Arena-64.png', 'Paintball': 'Paintball-64.png', 'Quake': 'Quakecraft-64.png', 'VampireZ': 'VampireZ-64.png', 'Walls': 'Walls-64.png', 'The Pit': 'Pit-64.png', 'TKR': 'TurboKartRacers-64.png' };
  function gameIcon(name) {
    if (window.LitIcons) return LitIcons.game(name);
    const pref = localStorage.getItem('litstats_icon_mode') || 'theme';
    const classic = pref === 'classic' || (pref === 'theme' && document.documentElement.getAttribute('data-theme') === 'minecraft');
    if (classic && MC_ICONS[name]) return `/img/mc/${MC_ICONS[name]}`;
    return `/img/games/${GAME_ICONS[name] || String(name).replace(/\s/g, '') + '-64.png'}`;
  }
  let META = { groups: [], stats: [], perfect: 1000, population: 36411202 }, G = {}, ST = {};
  const groupIcon = (gid) => (gid === 'network' ? 'img/diamond.png' : gameIcon((G[gid] || {}).game || gid));
  function statIcon(st) {
    const i = st && st.icon;
    if (i) return i.startsWith('arcade:') ? `img/arcade/${i.slice(7)}.png` : i;
    return groupIcon(st && st.group);
  }
  const ico = (src) => `<img class="rk-ico" src="${esc(src)}" alt="" loading="lazy" onerror="this.style.display='none'">`;

  /* ================= customisation state ================= */
  const defaults = () => ({ model: 'smart', curve: 1, ref: 'known', gw: {}, cols: ['s:network_level', 's:quests', 's:achievement_points'], filters: [], sort: { key: 'score', dir: -1 } });
  const encode = (c) => btoa(encodeURIComponent(JSON.stringify(c))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const decode = (s) => JSON.parse(decodeURIComponent(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  let CFG = (() => {
    const v = new URLSearchParams(location.search).get('v');
    if (v) { try { return { ...defaults(), ...decode(v) }; } catch (e) { /* fall through */ } }
    return { ...defaults(), ...store.get('litstats_rank_cfg', {}) };
  })();
  const PRESETS = {
    'Default': {},
    'Competitive PvP': { bedwars: 2, skywars: 2, duels: 2, megawalls: 1.5, blitz: 1.5, uhc: 1.5, speeduhc: 0.8, warlords: 1, smash: 0.8, network: 0.5, arcade: 0.25, tnt: 0.25, buildbattle: 0.25, murdermystery: 0.25, vampirez: 0.25, quake: 0.25, paintball: 0.25, arena: 0.5, walls: 1, cvc: 0.5, tkr: 0.1 },
    'Achievement hunter': { network: 3, bedwars: 0.5, skywars: 0.5, duels: 0.5 },
    'Minigames': { arcade: 2, tnt: 2, buildbattle: 1.5, quake: 1.5, paintball: 1.5, arena: 1.5, walls: 1.5, vampirez: 1.5, tkr: 1.5, bedwars: 0.5, skywars: 0.5, duels: 0.5, megawalls: 0.5, network: 0.5 },
    'Ignore network stats': { network: 0 },
  };

  /* ================= data ================= */
  const POOL = { loaded: false, players: [], ids: [], refs: {}, size: 0, stale: 0, off: false };
  let IDX = {}, ROWS = [], REFS = {}, shown = PAGE;
  const S = { tab: 'board', player: null, cmp: { a: null, b: null, group: 'all', sort: 'swing', open: new Set() }, pl: { group: 'all', hideZero: false, sort: { key: 'fraction', dir: -1 } } };
  const cache = new Map();

  const gw = (gid) => (CFG.gw[gid] ?? ((META.groups.find(g => g.id === gid) || {}).weight ?? 1));
  const frac = (v, ref) => (v > 0 && ref > 0 ? Math.pow(Math.min(1, v / ref), CFG.curve) : 0);

  /** Mirror of positionFromKnots / statPosition / statScore in api/_rank_lib.js (v2). */
  function knotPos(K, value, tail) {
    if (value >= K[0][0]) return K[0][1];
    for (let i = 1; i < K.length; i++) if (value >= K[i][0]) { const [v0, p0] = K[i - 1], [v1, p1] = K[i], t = Math.log10(v0 / value) / Math.log10(v0 / v1); return Math.pow(10, Math.log10(p0) + t * (Math.log10(p1) - Math.log10(p0))); }
    const [vl, pl] = K[K.length - 1]; return pl * Math.pow(vl / value, tail || 1);
  }
  /** Estimated position of a value on the stat's leaderboard (null for fixed-scale anchors). */
  function sPos(value, st, ref) {
    if (!(value > 0)) return null;
    const sc = st.scale || { type: 'template' };
    if (sc.type === 'anchors') return null;
    if (sc.type === 'empirical') return knotPos(sc.knots, value, sc.tail);
    if (sc.type === 'power') return Math.max(1, Math.pow((ref || value) / value, sc.k));
    return knotPos(META.template, Math.min(1, value / (ref || value)), META.templateTail);
  }
  function sScore(value, st, ref) {
    if (!(value > 0)) return 0;
    const sc = st.scale || { type: 'template' };
    if (sc.type === 'anchors') {
      const A = sc.anchors;
      if (value >= A[A.length - 1][0]) return A[A.length - 1][1];
      if (value <= A[0][0]) return A[0][1];
      for (let i = 1; i < A.length; i++) if (value <= A[i][0]) { const [x0, y0] = A[i - 1], [x1, y1] = A[i]; return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0); }
    }
    const r = Math.max(0, Math.min(1, 1 - Math.log10(Math.max(1, sPos(value, st, ref))) / (st.L || 5)));
    if (st.sat && sc.type === 'empirical') {   // saturating stat: also reward being numerically close to #1 (mirror of statScore in _rank_lib.js)
      const top = sc.knots[0][0], p = Math.max(0, Math.min(1, 1 - Math.log10(top / Math.min(value, top)) / Math.log10(top / st.sat.v1k)));
      return Math.max(r, (1 - st.sat.m) * r + st.sat.m * p);
    }
    return r;
  }
  /** Mirror of composite() in api/_rank_lib.js: stat scores S -> {score, G (per game, 0..1), eff (after caps)}. Game weights (gw) come from the page presets. */
  function compose(S) {
    const P = META.params, eff = { ...S }, gam = {}, byG = {}, Gm = {};
    for (const s of META.stats) if (s.cappedBy && s.cappedBy.length) eff[s.id] = Math.min(S[s.id] || 0, s.cappedBy.reduce((a, id) => a + (S[id] || 0), 0) / s.cappedBy.length + (s.capMargin ?? 0.05));
    for (const g of META.groups) gam[g.id] = g.gamma ?? P.scoreGamma ?? 1;
    for (const s of META.stats) (byG[s.group] = byG[s.group] || []).push({ u: Math.pow(eff[s.id] || 0, gam[s.group]), w: s.w ?? 1, fx: !!s.fixed });
    for (const g of META.groups) {
      const all = (byG[g.id] || []).filter(x => x.w > 0); if (!all.length) continue;
      const act = all.filter(x => !x.fx), fx = all.filter(x => x.fx);
      if (g.spec) act.sort((a, b) => b.u - a.u);
      let n = 0, d = 0; act.forEach((x, k) => { const w = g.spec ? x.w * Math.pow(g.spec.decay, k) : x.w; n += w * Math.pow(x.u, P.statMeanP); d += w; });
      fx.forEach(x => { n += x.w * Math.pow(x.u, P.statMeanP); d += x.w; });
      const v = Math.pow(n / d, 1 / P.statMeanP); Gm[g.id] = (g.spec && act.length ? g.spec.peak * act[0].u + (1 - g.spec.peak) * v : v) * (g.strength ?? 1);
    }
    const pf = (g) => (g.kind === 'network' || !g.pop ? 1 : Math.pow(Math.min(1, g.pop / P.nRef), P.popExponent ?? 0));
    const cap = P.gameCap ?? 1, slope = P.capSlope ?? 1, cnt = (x) => (x > cap ? cap + (x - cap) * slope : x);
    const games = META.groups.filter(g => g.kind !== 'network' && Gm[g.id] != null && gw(g.id) > 0).map(g => ({ id: g.id, G: cnt(Gm[g.id]), w: gw(g.id), f: pf(g) })).sort((a, b) => b.G - a.G || b.w * b.f - a.w * a.f);
    let wsum = 0, acc = 0, peak = 0, peakId = null; games.forEach((g, k) => { const w = Math.pow(P.gameDecay, k) * g.w * g.f; g.wk = w; wsum += w; acc += w * g.G; if (g.G * g.f > peak) { peak = g.G * g.f; peakId = g.id; } });
    const gamesScore = P.peakShare * peak + (1 - P.peakShare) * (wsum ? acc / wsum : 0);
    const net = META.groups.find(g => g.kind === 'network'), netScore = net && Gm[net.id] ? Gm[net.id] : 0, netW = net ? gw(net.id) : 0;
    const wG = games.length ? 1 - P.networkShare : 0, wN = P.networkShare * netW;
    const raw = wG + wN ? ((wG * gamesScore + wN * netScore) / (wG + wN)) * META.perfect : 0;
    const score = P.scoreFlatten > 1 ? META.perfect * Math.pow(raw / META.perfect, 1 / P.scoreFlatten) : raw;
    // parts: how many of the final points each game adds (they sum to score). mult: points per 1.0 of that game's score. The best game gets the peak bonus on top of its decay slot.
    const den = (wG + wN) || 1, k = raw > 0 ? score / raw : 0, parts = {}, mult = {};
    for (const g of games) { const m = (wG / den) * (P.peakShare * (g.id === peakId ? g.f : 0) + (1 - P.peakShare) * (wsum ? g.wk / wsum : 0)) * META.perfect * k; mult[g.id] = m; parts[g.id] = m * g.G; }
    if (net && netW) parts[net.id] = (wN / den) * netScore * META.perfect * k;
    return { score, G: Gm, eff, parts, mult, peakId };
  }
  const stScore = (v, id, ref) => (CFG.model === 'classic' ? frac(v, ref) : sScore(v, ST[id] || {}, ref));

  /* ================= custom-scoring flag (so edited rankings are obvious in screenshots) ================= */
  function scoringChanges() {
    const out = [];
    if (CFG.model === 'classic') { out.push('Classic model (% of #1)'); if (CFG.curve !== 1) out.push(`curve ${CFG.curve}`); if (CFG.ref !== 'known') out.push(`#1 = ${CFG.ref === 'pool' ? 'best tracked' : '99th percentile'}`); }
    for (const g of META.groups) { const def = g.weight ?? 1, cur = gw(g.id); if (Math.abs(cur - def) > 1e-9) out.push(cur === 0 ? `${g.name} removed` : `${g.name} ×${+cur.toFixed(2)}`); }
    return out;
  }
  const isCustom = () => scoringChanges().length > 0;
  const customBadge = () => (isCustom() ? `<span class="rk-cbadge" title="${esc('Scoring was edited: ' + scoringChanges().join(', '))}">Custom scoring</span>` : '');
  function updateCustomUI() {
    const ch = scoringChanges(), on = ch.length > 0;
    document.body.classList.toggle('rk-is-custom', on);
    $('rk-custom').classList.toggle('hidden', !on);
    $('rk-custom-list').textContent = ch.slice(0, 6).join(', ') + (ch.length > 6 ? `, +${ch.length - 6} more` : '');
    document.querySelectorAll('.settings-btn[data-pop="scoring"]').forEach(b => b.classList.toggle('custom', on));
  }
  const resetScoring = () => { CFG.model = 'smart'; CFG.curve = 1; CFG.ref = 'known'; CFG.gw = {}; };
  const gname = (id) => (G[id] || {}).name || id;
  const p1 = (n) => Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 });
  const p2 = (n) => Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  /** How many times more a game counts than the average game for this player (the best game gets the peak bonus). */
  const weightX = (d, id) => { const v = Object.values(d.mult || {}).filter(x => x > 0), avg = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1; return (d.mult[id] || 0) / avg; };
  const netId = () => (Object.values(G).find(g => g.kind === 'network') || {}).id;
  /** A player's game order (1 = best) by game score, network excluded. This is the order the weights are handed out in. */
  const slotOf = (d, id) => (id === netId() ? 0 : d.groups.filter(g => g.id !== netId() && g.points).sort((a, b) => b.earned - a.earned).findIndex(g => g.id === id) + 1);
  const tier = (x, cuts) => cuts.filter(c => x >= c).length;
  const verdict = (W, L) => {
  const a = `<b>${esc(W.username)}</b>`, b = `<b>${esc(L.username)}</b>`;
  const t = tier(W.score - L.score, [3, 10, 20, 40, 80, 160, 320]);

  const tierOptions = [                           // FINAL SUMMARY MESSAGES
    [                                             // Tier 0 (< 3)
      `${a} just about beats ${b}`,
      `${a} is almost even with ${b}`,
      `${b} is catching up to ${a}`,
    ],
    [                                             // Tier 1 (3+)
      `${a} beats ${b}`,
      `${a} cooked ${b}`,
    ],
    [                                             // Tier 2 (10+)
      `${a} is better than ${b}`,
      `${a} clipped ${b}`,
    ],
    [                                             // Tier 3 (20+)
      `${a} destroys ${b}`,
      `${a} humbled ${b}`,
      `${a} quickdropped ${b}`,
    ],
    [                                             // Tier 4 (40+)
      `${a} mogs ${b}`,
      `${a} put ${b} in a blender!`,
      `${a} is on a higher level than ${b}`,
      `${a} rules over ${b}`,
    ],
    [                                             // Tier 5 (80+)
      `${a} absolutely mogs ${b}`,
      `${a} sent ${b} back to the lobby!`,
      `${a} folded ${b} like a lawn chair!`,
    ],
    [                                             // Tier 6 (160+)
      `${a} is a king, ${b} is a peasant!`,
      `${a} is a master, ${b} is a noob!`,
      `${b} unplugged their keyboard!`,
    ],
    [                                             // Tier 7 (320+)
      `${a} is in creative mode!`,
      `${a} is a god compared to ${b}`,
      `Has ${b} played Hypixel before?`,
      `${b} uninstalled Minecraft after losing to ${a}!`,
    ]
  ];

  const options = tierOptions[t] || tierOptions[tierOptions.length - 1];
  return options[Math.floor(Math.random() * options.length)];
};
  // The verdict for a compare, each name wearing its player's colour (class a or b), whichever order the message uses.
  const sideVerdict = (A, B) => {
    let h = A.score >= B.score ? verdict(A, B) : verdict(B, A);
    for (const [d, s] of [[A, 'a'], [B, 'b']]) h = h.split(`<b>${esc(d.username)}</b>`).join(`<b class="${s}">${esc(d.username)}</b>`);
    return h;
  };
  const roundTag = (r, A, B) => {
    if (r.pa === r.pb) return 'Dead even';
    const w = r.pa > r.pb ? A : B, l = w === A ? B : A, hi = Math.max(r.pa, r.pb), lo = Math.min(r.pa, r.pb);
    const a = `<b>${esc(w.username)}</b>`, b = `<b>${esc(l.username)}</b>`;
    if (!(lo > 0)) return `${b} forgot to play this`;

    const t = tier(1 - lo / hi, [0.05, 0.2, 0.4, 0.6, 0.8, 0.92]);
    const tierOptions = [             // ROUND BY ROUND MESSAGES
      [`Close one, ${a} by a hair`],  // Tier 0
      [`${a} takes the round`],              // Tier 1
      [`${a} is better`],        // Tier 2
      [`${a} mogs ${b}`],             // Tier 3
      [`${a} destroys ${b}`],         // Tier 4
      [`${b} got montaged!`], // Tier 5
      [`${a} annihilated ${b}`],          // Tier 6
      [                               // Tier 7 (Absolute domination)
        `${b} unplugged their keyboard!`,
        `${b} is questioning their life choices!`
      ]
    ];

    const options = tierOptions[t] || tierOptions[tierOptions.length - 1];
    return options[Math.floor(Math.random() * options.length)];
  };
  const HOW = `<span class="rk-tip" tabindex="0" aria-label="How are these calculated?">i<span class="rk-tip-body" role="tooltip">
          <b>How the score works</b><br>Every game gets a score out of 1,000 from the player's stats. Their games are then ranked best to worst, and the #1 game counts for far more than the #10. Points = game score × that weight, so more stats in a lower game can still earn fewer points.</span></span>`;
  /** Two players as one: their numbers added together (records like "best wave" or levels take the higher one). */
  const MAX_LIKE = /best|highest|fastest|level|prestige|wave|streak|star/i;
  function combine(x, y) {
    const yb = Object.fromEntries(y.rows.map(r => [r.id, r]));
    const rows = x.rows.map(r => { const o = yb[r.id], v2 = o ? o.value : 0; return { ...r, value: MAX_LIKE.test(r.label) ? Math.max(r.value, v2) : r.value + v2 }; });
    return { ...x, rows, username: `${x.username} + ${y.username}`, duo: [x, y], guildTag: null, rank: null, uuid: x.uuid };
  }
  /** Avatar(s): a duo shows both busts overlapping. */
  const avatarHTML = (d, cls) => (d.duo ? `<span class="rk-duo-av">${d.duo.map(p => `<img class="${cls}" src="https://visage.surgeplay.com/bust/${p.uuid}" alt="" onerror="this.onerror=null;this.src='https://vzge.me/bust/${p.uuid}.png'">`).join('')}</span>`
    : `<img class="${cls}" src="https://visage.surgeplay.com/bust/${d.uuid}" alt="" onerror="this.onerror=null;this.src='https://vzge.me/bust/${d.uuid}.png'">`);
  const cosAttr = (d) => (d.duo ? '' : ` data-cos="${esc(d.uuid)}"`);
  function minorIds(A, B) {
    const all = Object.keys(A.parts), mx = (id) => Math.max(A.parts[id] || 0, B.parts[id] || 0), mean = all.reduce((s, id) => s + mx(id), 0) / (all.length || 1);
    const out = all.filter(id => id !== A.peakId && id !== B.peakId && mx(id) < 0.6 * mean);
    return out.length >= 3 ? new Set(out) : new Set();
  }
  /** Stacked bar of where a player's points come from; the best game is hatched and called out. */
  function contribBar(d, side) {
    const ents = Object.entries(d.parts || {}).filter(([, v]) => v > 0.0001).sort((x, y) => y[1] - x[1]), tot = ents.reduce((s, [, v]) => s + v, 0) || 1;
    const pk = d.peakId ? d.parts[d.peakId] : 0;
    return `<div class="rk-contrib ${side}"><div class="rk-contrib-bar">${ents.map(([id, v], i) => `<i class="${id === d.peakId ? 'pk' : ''}" style="width:${(v / tot) * 100}%;opacity:${id === d.peakId ? 1 : Math.max(0.28, 0.72 - i * 0.04)}" title="${esc(gname(id))}: ${p1(v)} pts"></i>`).join('')}</div>
      ${pk ? `<div class="rk-contrib-cap"><span class="rk-star">★</span> Best game: <b>${esc(gname(d.peakId))}</b> adds <b>${p1(pk)}</b> pts (${Math.round((pk / tot) * 100)}% of the score) and counts ×${weightX(d, d.peakId).toFixed(1)} the average game</div>` : ''}</div>`;
  }

  function computeRefs() {
    const out = {};
    for (const s of META.stats) {
      const known = POOL.refs[s.id] || 0;
      if (CFG.model !== 'classic' || CFG.ref === 'known' || !POOL.players.length) { out[s.id] = Math.max(known, s.ref || 0); continue; }
      const vals = POOL.players.map(p => p.v[IDX[s.id]]).filter(x => x > 0).sort((a, b) => a - b);
      out[s.id] = !vals.length ? known : CFG.ref === 'pool' ? vals[vals.length - 1] : vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.99))];
    }
    REFS = out;
  }
  function scoreWith(get, refOf) {
    const S = {}, pts = {}, g = {};
    for (const s of META.stats) S[s.id] = stScore(get(s.id), s.id, refOf(s.id));
    const C = compose(S);
    for (const s of META.stats) pts[s.id] = gw(s.group) ? (C.eff[s.id] || 0) * s.points : 0;
    for (const id of Object.keys(C.G)) g[id] = C.G[id] * 1000;
    return { score: C.score, g, pts };
  }
  function rebuild() {
    if (!POOL.loaded) return;
    computeRefs();
    ROWS = POOL.players.map(p => ({ p, ...scoreWith(id => p.v[IDX[id]] || 0, id => REFS[id]) }));
    ROWS.slice().sort((a, b) => b.score - a.score).forEach((r, i) => { r.rank = i + 1; });
  }

  /* ================= small renderers ================= */
  // GUILD_COL comes from global.js (theme-aware Minecraft colours)
  const guildHTML = (t, c) => (t ? ` <span class="rk-guild" style="color:${GUILD_COL[c] || GUILD_COL.GRAY}">[${esc(t)}]</span>` : '');
  function nameHTML(p, href) {
    const col = typeof getRankBaseColourHex === 'function' ? getRankBaseColourHex(p.rank, p.monthlyRankColor) : '';
    const tag = typeof formatRankText === 'function' ? formatRankText(p.rank, p.rankPlusColor, p.monthlyRankColor) : '';
    const colored = isRankColour(col);
    return `<a class="rk-name-link${colored ? ' ranked' : ''}" data-cos="${esc(p.uuid || p.id || '')}" ${href ? `href="${href}"` : ''} style="${colored ? `color:${col}` : 'color:var(--text)'}">${tag ? `<span class="rk-rank-tag">${tag}</span>` : ''}${esc(p.name || p.username)}</a>${guildHTML(p.guildTag, p.guildColor)}`;
  }
  const avatarSrc = (name) => `https://minotar.net/helm/${encodeURIComponent(name)}/100`;
  const onErr = (uuid) => `this.onerror=null;this.src='https://vzge.me/face/${esc(uuid)}.png'`;
  const parseVal = (t) => {
    const m = String(t).trim().toLowerCase().replace(/,/g, '').match(/^(-?\d*\.?\d+)\s*([kmb])?$/);
    if (!m) return NaN;
    return parseFloat(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2]] || 1);
  };

  /* ================= keys, filters, sorting ================= */
  const RANK_ORDER = ['OWNER', 'ADMIN', 'MODERATOR', 'HELPER', 'GAME_MASTER', 'YOUTUBER', 'SUPERSTAR', 'MVP_PLUS_PLUS', 'MVP_PLUS', 'MVP', 'VIP_PLUS', 'VIP', 'NON'];
  const RANK_NAMES = { OWNER: 'Owner', ADMIN: 'Admin', MODERATOR: 'Moderator', HELPER: 'Helper', GAME_MASTER: 'Game Master', YOUTUBER: 'YouTube', SUPERSTAR: 'MVP++', MVP_PLUS_PLUS: 'MVP++', MVP_PLUS: 'MVP+', MVP: 'MVP', VIP_PLUS: 'VIP+', VIP: 'VIP', NON: 'No rank' };
  const hrankOf = (p) => (!p.rank || p.rank === 'NORMAL' ? 'NON' : p.rank);
  const rankLabel = (k) => RANK_NAMES[k] || String(k).replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  const rankSort = (k) => (k === 'NON' ? 999 : RANK_ORDER.indexOf(k) < 0 ? 500 : RANK_ORDER.indexOf(k));
  function keyLabel(key) {
    if (key === 'hrank') return 'Hypixel rank';
    if (key === 'rank') return 'Rank';
    if (key === 'score') return 'Score';
    if (key === 'name') return 'Name';
    const t = key[0], id = key.slice(2);
    if (t === 'g') return `${(G[id] || {}).name || id} pts`;
    if (t === 's') return (ST[id] || {}).label || id;
    if (t === 'p') return `${(ST[id] || {}).label || id} pts`;
    return key;
  }
  function val(row, key) {
    if (key === 'rank') return row.rank;
    if (key === 'hrank') return hrankOf(row.p);
    if (key === 'score') return row.score;
    if (key === 'name') return row.p.name;
    const t = key[0], id = key.slice(2);
    if (t === 'g') return row.g[id] || 0;
    if (t === 's') return row.p.v[IDX[id]] ?? 0;
    if (t === 'p') return row.pts[id] || 0;
    return 0;
  }
  const OPS = { 'in': (a, b) => b.includes(a), '!in': (a, b) => !b.includes(a), '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '=': (a, b) => a === b, '!=': (a, b) => a !== b,
    'contains': (a, b) => String(a).toLowerCase().includes(String(b).toLowerCase()), '!contains': (a, b) => !String(a).toLowerCase().includes(String(b).toLowerCase()) };
  const OP_LABEL = { 'in': 'is any of', '!in': 'is not any of', '>': '>', '>=': '≥', '<': '<', '<=': '≤', '=': '=', '!=': '≠', 'contains': 'contains', '!contains': 'does not contain' };
  const passes = (row) => CFG.filters.every(f => OPS[f.op](val(row, f.f), f.v));
  function sortedRows() {
    const { key, dir } = CFG.sort;
    return ROWS.filter(passes).sort((a, b) => {
      const x = val(a, key), y = val(b, key);
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir || b.score - a.score;
    });
  }

  /* ================= leaderboard ================= */
  function fieldOptions() {
    const stat = (t) => META.groups.map(g => {
      const sts = META.stats.filter(s => s.group === g.id);
      return sts.length ? `<optgroup label="${esc(g.name)}${t === 'p' ? ' (points)' : ''}">${sts.map(s => `<option value="${t}:${s.id}">${esc(s.label)}${t === 'p' ? ' pts' : ''}</option>`).join('')}</optgroup>` : '';
    }).join('');
    return `<optgroup label="Overall"><option value="score">Total score</option><option value="name">Name</option><option value="hrank">Hypixel rank</option></optgroup>
      <optgroup label="Game points">${META.groups.map(g => `<option value="g:${g.id}">${esc(g.name)} pts</option>`).join('')}</optgroup>${stat('s')}${stat('p')}`;
  }
  function buildRankPicker() {
    const counts = {}, sample = {};
    ROWS.forEach(r => { const k = hrankOf(r.p); counts[k] = (counts[k] || 0) + 1; sample[k] = sample[k] || r.p; });
    $('ff-ranks-list').innerHTML = Object.keys(counts).sort((x, y) => rankSort(x) - rankSort(y)).map(k => {
      const c = typeof getRankBaseColourHex === 'function' && k !== 'NON' ? getRankBaseColourHex(sample[k].rank, sample[k].monthlyRankColor) : '';
      return `<label class="rk-opt"><input type="checkbox" value="${esc(k)}"><span style="${isRankColour(c) ? `color:${c}` : ''}">${esc(rankLabel(k))}</span><em>${counts[k].toLocaleString()}</em></label>`;
    }).join('');
  }
  const pickedRanks = () => [...document.querySelectorAll('#ff-ranks-list input:checked')].map(i => i.value);
  function setOps(field) {
    const isName = field === 'name', isRank = field === 'hrank';
    $('ff-op').innerHTML = isRank ? `<option value="in">is any of</option><option value="!in">is not any of</option>`
      : isName ? `<option value="contains">contains</option><option value="!contains">does not contain</option>`
      : `<option value=">">is greater than</option><option value=">=">is at least</option><option value="<">is less than</option><option value="<=">is at most</option><option value="=">equals</option><option value="!=">does not equal</option>`;
    $('ff-val').classList.toggle('hidden', isRank);
    $('ff-ranks').classList.toggle('hidden', !isRank);
    if (isRank) buildRankPicker();
    $('ff-val').placeholder = isName ? 'part of a name' : '25000  or  25k';
  }
  function addRankFilter(op) {
    const picked = pickedRanks();
    if (!picked.length) { $('ff-ranks-sum').style.borderColor = 'var(--red)'; return; }
    const ex = CFG.filters.find(f => f.f === 'hrank' && f.op === op);
    if (ex) ex.v = [...new Set([...ex.v, ...picked])]; else CFG.filters.push({ f: 'hrank', op, v: picked });
    document.querySelectorAll('#ff-ranks-list input').forEach(i => { i.checked = false; });
    $('ff-ranks-sum').textContent = 'Choose ranks'; $('ff-ranks').open = false;
    onCfg();
  }
  function addFilter(f, op, raw) {
    const v = op.includes('contains') ? String(raw).trim() : parseVal(raw);
    if ((typeof v === 'number' && !Number.isFinite(v)) || v === '') { $('ff-val').focus(); $('ff-val').style.borderColor = 'var(--red)'; return false; }
    $('ff-val').style.borderColor = '';
    CFG.filters.push({ f, op, v });
    onCfg(); return true;
  }
  function renderTry() {
    const tries = [['s:achievement_points', '>', 25000], ['s:quests', '>', 50000], ['s:sw_experience', '>', 200000], ['score', '>', 100]].filter(([f]) => f === 'score' || ST[f.slice(2)]);
    $('ff-try').innerHTML = 'Try: ' + tries.map(([f, o, v], i) => `<button type="button" data-try="${i}">${esc(keyLabel(f))} ${OP_LABEL[o]} ${fmt(v)}</button>`).join('');
    $('ff-try').onclick = (e) => { const b = e.target.closest('[data-try]'); if (b) { const [f, o, v] = tries[+b.dataset.try]; addFilter(f, o, v); } };
  }
  function renderChips() {
    const chips = CFG.filters.map((f, i) => `<span class="rk-chip">${esc(keyLabel(f.f))} <b>${OP_LABEL[f.op]}</b> ${Array.isArray(f.v) ? esc(f.v.map(rankLabel).join(', ')) : typeof f.v === 'number' ? fmt(f.v) : esc(f.v)}<button type="button" data-rm="${i}" aria-label="Remove filter">✕</button></span>`).join('');
    $('bd-chips').innerHTML = chips + (CFG.filters.length > 1 ? `<span class="rk-chip clear" data-clear="1">Clear all</span>` : '');
  }
  function colCell(row, key) { const v = val(row, key); return `<td class="r rk-num">${v ? num(v) : '<span class="rk-dim">–</span>'}</td>`; }
  function renderBoard() {
    if (!POOL.loaded) return;
    renderChips();
    const rows = sortedRows();
    const { key, dir } = CFG.sort;
    const th = (k, label, cls = 'r') => `<th class="${cls}${key === k ? ' sorted' + (dir === 1 ? ' asc' : '') : ''}" data-key="${k}">${esc(label)}</th>`;
    $('bd-thead').innerHTML = `<tr><th class="rank${key === 'rank' ? ' sorted' + (dir === 1 ? ' asc' : '') : ''}" data-key="rank" style="width:56px;">#</th>${th('name', 'Player', '')}${th('score', isCustom() ? 'Score*' : 'Score')}${CFG.cols.filter(c => c !== 'score').map(c => th(c, keyLabel(c))).join('')}</tr>`;
    const cols = CFG.cols.filter(c => c !== 'score');
    $('bd-tbody').innerHTML = rows.slice(0, shown).map((r, i) => {
      const href = `?player=${encodeURIComponent(r.p.name)}`, pod = r.rank === 1 ? 'rank-1' : r.rank === 2 ? 'rank-2' : r.rank === 3 ? 'rank-3' : '';
      return `<tr class="player-row" data-name="${esc(r.p.name)}"><td style="text-align:center;"><span class="rank ${pod}">${r.rank}</span></td>
        <td><div class="rk-who"><img class="player-avatar" src="${avatarSrc(r.p.name)}" alt="" loading="lazy" onerror="${onErr(r.p.uuid)}">${nameHTML(r.p, href)}</div></td>
        <td class="r rk-num ap-cell">${num(r.score)}</td>${cols.map(c => colCell(r, c)).join('')}</tr>`;
    }).join('') || `<tr><td colspan="${3 + cols.length}" class="rk-off" style="margin:0;padding:34px;"><strong>No players match</strong>Loosen or remove a filter.</td></tr>`;
    $('bd-summary').textContent = `${rows.length.toLocaleString()} of ${ROWS.length.toLocaleString()} tracked players`;
    $('bd-foot').textContent = POOL.stale ? `${POOL.stale} players need re-scoring (the weekly seeding job refreshes them)` : `Scores are out of ${META.perfect.toLocaleString()}. Click a column to sort.`;
    $('bd-more').classList.toggle('hidden', rows.length <= shown);
    $('bd-more').textContent = `Show more (${Math.min(PAGE, rows.length - shown)})`;
  }

  /* ================= options panel ================= */
  const pop = $('rk-pop');
  let popType = null;
  function openPop(type) { popType = type; renderPop(); pop.classList.remove('hidden'); }
  function closePop() { popType = null; pop.classList.add('hidden'); }
  function renderPop() {
    if (!popType) return;
    const head = (t, sub) => `<div class="rk-pop-head"><h3>${t}</h3><button type="button" class="rk-pop-x" data-act="close" aria-label="Close">✕</button></div><div class="sub">${sub}</div>`;
    if (popType === 'scoring') {
      const smart = CFG.model !== 'classic';
      pop.innerHTML = head('Scoring', 'Applies everywhere on this page and is saved in your browser.') +
        `<div class="rk-sec"><label>Scoring model</label>
          <select class="todo-select" data-act="model" style="width:100%"><option value="smart" ${smart ? 'selected' : ''}>Smart: percentile among tracked players (recommended)</option><option value="classic" ${smart ? '' : 'selected'}>Classic: % of the #1 player (Sk1er style)</option></select>
          <div class="sub" style="margin:8px 0 0">${smart ? 'Each stat is scored by where the value ranks on the real leaderboard for that stat (rank 1 = full score, the last tracked rank = 0), so one absurd #1 cannot flatten everyone, a hard stat is not punished for having a huge leader, and a few casual wins earn nothing.' : 'Each stat is scored as a straight percentage of the best player. Simple, but easily skewed by outliers.'}</div></div>` +
        (smart ? '' : `<div class="rk-sec"><span class="lab">Curve <span class="val" id="curve-val" style="float:right">${CFG.curve.toFixed(2)}</span></span>
          <div class="rk-row"><input type="range" min="0.2" max="1" step="0.05" value="${CFG.curve}" data-act="curve"></div>
          <div class="rk-presets"><button type="button" data-curve="1" class="${CFG.curve === 1 ? 'on' : ''}">Linear 1.0</button><button type="button" data-curve="0.7" class="${CFG.curve === 0.7 ? 'on' : ''}">Gentle 0.7</button><button type="button" data-curve="0.5" class="${CFG.curve === 0.5 ? 'on' : ''}">Balanced 0.5</button></div></div>
        <div class="rk-sec"><label>What counts as the "#1" value</label>
          <select class="todo-select" data-act="ref" style="width:100%"><option value="known" ${CFG.ref === 'known' ? 'selected' : ''}>Best known value (default)</option><option value="pool" ${CFG.ref === 'pool' ? 'selected' : ''}>Best among tracked players</option><option value="p99" ${CFG.ref === 'p99' ? 'selected' : ''}>99th percentile (ignores outliers)</option></select></div>`) +
        `<div class="rk-sec"><span class="lab">Game weights</span><div class="rk-presets">${Object.keys(PRESETS).map(n => `<button type="button" data-preset="${esc(n)}">${esc(n)}</button>`).join('')}</div>
          ${META.groups.map(g => `<div class="rk-row"><span class="nm">${ico(groupIcon(g.id))}${esc(g.name)}</span><input type="range" min="0" max="3" step="0.25" value="${gw(g.id)}" data-gw="${g.id}"><span class="val" id="gw-${g.id}">${Math.round(gw(g.id) * 100)}%</span></div>`).join('')}</div>
        <div class="rk-sec"><button type="button" class="rk-btn" data-act="reset-scoring">Reset scoring</button></div>`;
    } else if (popType === 'columns') {
      pop.innerHTML = head('Columns', 'Pick what the leaderboard shows. <b>Value</b> is the raw stat, <b>Pts</b> is the points it earns.') +
        `<div class="rk-row group"><span class="nm">Column</span><span class="mini">Value</span><span class="mini">Pts</span></div>` +
        META.groups.map(g => `<div class="rk-row group"><span class="nm">${ico(groupIcon(g.id))}${esc(g.name)} total</span><span class="mini"></span><span class="mini"><input type="checkbox" data-col="g:${g.id}" ${CFG.cols.includes('g:' + g.id) ? 'checked' : ''}></span></div>` +
          META.stats.filter(s => s.group === g.id).map(s => `<div class="rk-row"><span class="nm">${ico(statIcon(s))}${esc(s.label)}</span><span class="mini"><input type="checkbox" data-col="s:${s.id}" ${CFG.cols.includes('s:' + s.id) ? 'checked' : ''}></span><span class="mini"><input type="checkbox" data-col="p:${s.id}" ${CFG.cols.includes('p:' + s.id) ? 'checked' : ''}></span></div>`).join('')).join('') +
        `<div class="rk-sec"><button type="button" class="rk-btn" data-act="reset-cols">Reset columns</button></div>`;
    } else if (popType === 'views') {
      const saved = store.get('litstats_rank_views', {});
      pop.innerHTML = head('Views', 'Save your filters, columns, sorting and scoring, or share them as a link.') +
        `<div class="rk-sec"><div class="rk-row"><input class="rk-input" id="view-name" placeholder="Name this view" style="flex:1"><button type="button" class="rk-btn" data-act="save-view">Save</button></div>
          ${Object.keys(saved).map(n => `<div class="rk-saved"><span>${esc(n)}</span><button type="button" class="rk-btn" data-load="${esc(n)}">Open</button><button type="button" class="rk-btn" data-del="${esc(n)}">Delete</button></div>`).join('') || '<div class="sub" style="margin:8px 0 0">No saved views yet.</div>'}</div>
        <div class="rk-sec"><button type="button" class="rk-btn" data-act="copy-view">Copy share link</button> <button type="button" class="rk-btn" data-act="reset-all">Reset everything</button></div>`;
    }
  }
  let t = null;
  function onCfg(delay = 40) {   // delay: sliders pass a longer one so a drag doesn't re-score the whole pool on every tick
    store.set('litstats_rank_cfg', CFG); updateCustomUI();
    clearTimeout(t);
    t = setTimeout(() => { rebuild(); shown = PAGE; renderBoard(); if (S.player) renderPlayer(); if (S.cmp.a && S.cmp.b) renderCompare(); }, delay);
  }
  pop.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.act === 'curve') { CFG.curve = parseFloat(el.value); $('curve-val').textContent = CFG.curve.toFixed(2); onCfg(180); }
    else if (el.dataset.gw) { CFG.gw[el.dataset.gw] = parseFloat(el.value); $(`gw-${el.dataset.gw}`).textContent = Math.round(el.value * 100) + '%'; onCfg(180); }
  });
  pop.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.act === 'model') { CFG.model = el.value; onCfg(); renderPop(); }
    else if (el.dataset.act === 'ref') { CFG.ref = el.value; onCfg(); }
    else if (el.dataset.col) {
      const k = el.dataset.col; CFG.cols = CFG.cols.filter(c => c !== k); if (el.checked) CFG.cols.push(k); onCfg();
    }
  });
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'close') return closePop();
    if (b.dataset.curve) { CFG.curve = parseFloat(b.dataset.curve); onCfg(); return renderPop(); }
    if (b.dataset.preset) { CFG.gw = { ...PRESETS[b.dataset.preset] }; onCfg(); return renderPop(); }
    if (act === 'reset-scoring') { resetScoring(); onCfg(); return renderPop(); }
    if (act === 'reset-cols') { CFG.cols = defaults().cols; onCfg(); return renderPop(); }
    if (act === 'reset-all') { CFG = defaults(); onCfg(); return renderPop(); }
    if (act === 'save-view') { const n = $('view-name').value.trim(); if (!n) return; const s = store.get('litstats_rank_views', {}); s[n] = CFG; store.set('litstats_rank_views', s); return renderPop(); }
    if (b.dataset.load) { CFG = { ...defaults(), ...store.get('litstats_rank_views', {})[b.dataset.load] }; onCfg(); return renderPop(); }
    if (b.dataset.del) { const s = store.get('litstats_rank_views', {}); delete s[b.dataset.del]; store.set('litstats_rank_views', s); return renderPop(); }
    if (act === 'copy-view') {
      const u = new URL(location.href); u.search = ''; u.searchParams.set('v', encode(CFG));
      (navigator.clipboard ? navigator.clipboard.writeText(u.toString()) : Promise.reject()).then(() => { b.textContent = 'Copied'; }, () => { b.textContent = 'Copy failed'; });
    }
  });
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-pop]');
    if (opener) { const type = opener.dataset.pop; return popType === type ? closePop() : openPop(type); }
    // composedPath() is captured at dispatch time, so it still works after a button re-rendered (and detached from) the panel
    if (popType && !e.composedPath().includes(pop)) closePop();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && popType) closePop(); });
  /* keyboard shortcuts: / search, Esc blur, 1 2 3 switch tabs */
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !$('rk-arena').classList.contains('hidden')) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if (e.key === 'Escape') { if (typing) e.target.blur(); return; }
    if (typing) return;
    if (e.key === '/') { e.preventDefault(); (S.tab === 'compare' ? $('cmp-a') : $('top-search-input')).focus(); }
    else if (e.key === '1') showTab('board');
    else if (e.key === '2') showTab('player');
    else if (e.key === '3') showTab('compare');
  });

  /* ================= board wiring ================= */
  $('bd-add').addEventListener('click', () => { $('bd-form').classList.toggle('hidden'); if (!$('bd-form').classList.contains('hidden')) $('ff-val').focus(); });
  $('ff-field').addEventListener('change', (e) => setOps(e.target.value));
  const submitFilter = () => {
    if ($('ff-field').value === 'hrank') return addRankFilter($('ff-op').value);
    if (addFilter($('ff-field').value, $('ff-op').value, $('ff-val').value)) $('ff-val').value = '';
  };
  $('ff-ranks-list').addEventListener('change', () => { const p = pickedRanks(); $('ff-ranks-sum').textContent = p.length ? p.map(rankLabel).join(', ') : 'Choose ranks'; $('ff-ranks-sum').style.borderColor = ''; });
  document.addEventListener('click', (e) => { const d = $('ff-ranks'); if (d.open && !d.contains(e.target)) d.open = false; });
  $('ff-add').addEventListener('click', submitFilter);
  $('ff-val').addEventListener('keydown', (e) => { if (e.key === 'Enter') submitFilter(); });
  $('bd-chips').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]'); if (rm) { CFG.filters.splice(+rm.dataset.rm, 1); onCfg(); }
    if (e.target.closest('[data-clear]')) { CFG.filters = []; onCfg(); }
  });
  $('bd-thead').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-key]'); if (!th) return;
    const k = th.dataset.key;
    CFG.sort = { key: k, dir: CFG.sort.key === k ? -CFG.sort.dir : (k === 'name' || k === 'rank' ? 1 : -1) };
    store.set('litstats_rank_cfg', CFG); renderBoard();
  });
  $('bd-more').addEventListener('click', () => { shown += PAGE; renderBoard(); });
  $('bd-tbody').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-name]'); if (tr) { e.preventDefault(); openPlayer(tr.dataset.name); } });

  /* ================= fetching a player ================= */
  function fetchRank(name) {
    const key = name.toLowerCase();
    if (cache.has(key)) return cache.get(key);
    const p = fetchRankNow(name).catch((e) => { cache.delete(key); throw e; });
    cache.set(key, p);
    return p;
  }
  async function fetchRankNow(name) {
    if (!NAME_RE.test(name)) throw new Error('That does not look like a Minecraft username.');
    const res = await fetch(`${API}/api/rank?name=${encodeURIComponent(name)}`);   // the API resolves the name (no playerdb call)
    const body = await res.json().catch(() => ({}));
    if (res.status === 404) throw new Error(`Player "${name}" not found.`);
    if (res.status === 429) throw new Error('Rate limit reached. Try again shortly.');
    if (!res.ok || body.error) throw new Error(body.error || 'Could not build this ranking right now.');
    cache.set(body.username.toLowerCase(), Promise.resolve(body));
    return body;
  }
  /** Re-score a server payload with the current curve / weights / reference choice. */
  function scorePayload(d) {
    const refOf = (r) => (CFG.model !== 'classic' || CFG.ref === 'known' || !POOL.loaded ? Math.max(r.ref, POOL.refs[r.id] || 0) : REFS[r.id] || r.ref);
    const S = {};
    for (const r of d.rows) S[r.id] = stScore(r.value, r.id, refOf(r));
    const C = compose(S);
    const rows = d.rows.map(r => {
      const w = gw(r.group), ref = refOf(r), f = w ? (C.eff[r.id] || 0) : 0;
      const strength = (G[r.group] || {}).strength ?? 1;
      const out = r.points * w * strength;
      return { ...r, ref, fraction: f, outOf: out, earned: f * out, st: ST[r.id], gpos: sPos(r.value, ST[r.id] || {}, ref) };
    });
    const groups = d.groups.map(g => {
      const strength = (G[g.id] || {}).strength ?? 1;
      return { ...g, earned: (C.G[g.id] || 0) * 1000, points: gw(g.id) ? 1000 * strength : 0 };
    });
    const score = C.score;
    const better = POOL.loaded ? ROWS.filter(r => r.score > score + 1e-9 && r.p.uuid !== d.uuid).length : null;
    const known = POOL.loaded ? ROWS.some(r => r.p.uuid === d.uuid) : false;
    return { ...d, rows, groups, score, parts: C.parts, mult: C.mult, peakId: C.peakId, position: better === null ? null : better + 1, poolN: POOL.loaded ? ROWS.length + (known ? 0 : 1) : null };
  }


  /* ================= charts: radar (games) + score network (stats -> games -> score). Plain SVG, no library. ================= */
  const gFrac = (d, id) => { const g = d.groups.find(x => x.id === id); return g && g.points ? Math.min(1, g.earned / g.points) : 0; };
  /** Radar of each player's per-game percent; the axes are the games where any of them scores most (up to 10). */
  function radarSVG(list, mini = false) {
    const ids = list[0].d.groups.filter(g => g.points).map(g => g.id)
      .map(id => ({ id, m: Math.max(...list.map(p => gFrac(p.d, id))) })).filter(x => x.m > 0)
      .sort((a, b) => b.m - a.m).slice(0, 10).map(x => x.id);
    if (ids.length < 3) return '';
    const S = mini ? 160 : 320, C = S / 2, Rr = mini ? 58 : 112, n = ids.length;
    const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [C + Math.cos(a) * Rr * v, C + Math.sin(a) * Rr * v]; };
    const ring = (r) => `<polygon class="rk-rd-grid" points="${ids.map((_, i) => pt(i, r).map(v => v.toFixed(1)).join(',')).join(' ')}"/>`;
    let s = `<svg class="rk-radar${mini ? ' mini' : ''}" viewBox="0 0 ${S} ${S}" role="img" aria-label="Radar of game percentages">${[0.25, 0.5, 0.75, 1].map(ring).join('')}`;
    ids.forEach((id, i) => {
      const [x2, y2] = pt(i, 1), [tx, ty] = pt(i, 1.2), anc = Math.abs(tx - C) < 8 ? 'middle' : tx > C ? 'start' : 'end';
      // mini radar: a small game icon at the end of each axis instead of the name
      const [ix, iy] = pt(i, 1.2), isz = 14;
      s += `<line class="rk-rd-grid" x1="${C}" y1="${C}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>` + (mini ? `<image class="rk-rd-ico" href="${esc(groupIcon(id))}" x="${(ix - isz / 2).toFixed(1)}" y="${(iy - isz / 2).toFixed(1)}" width="${isz}" height="${isz}"><title>${esc(gname(id))}</title></image>` : `<text class="rk-rd-lbl" x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="${anc}">${esc(gname(id))}</text>`);
    });
    list.forEach(p => {
      const pts = ids.map((id, i) => pt(i, Math.max(0.02, gFrac(p.d, id))).map(v => v.toFixed(1)).join(','));
      s += `<polygon class="rk-rd-area" style="--c:${p.c}" points="${pts.join(' ')}"><title>${esc(p.d.username)}</title></polygon>`;
      s += pts.map((q, i) => `<circle class="rk-rd-dot" style="--c:${p.c}" cx="${q.split(',')[0]}" cy="${q.split(',')[1]}" r="3"><title>${esc(p.d.username)} · ${esc(gname(ids[i]))}: ${Math.round(gFrac(p.d, ids[i]) * 100)}%</title></circle>`).join('');
    });
    return s + '</svg>';
  }
  /** Where the score comes from, drawn like a small neural network: the top stats feed their games, the games feed the score.
   *  Line thickness = points that path carries. */
  function netSVG(d, max = 8) {
    const gameEarned = {};
    d.rows.forEach(r => { if (r.earned > 0) gameEarned[r.group] = (gameEarned[r.group] || 0) + r.earned; });
    const stats = d.rows.filter(r => r.earned > 0 && (d.parts[r.group] || 0) > 0)
      .map(r => ({ r, c: (d.parts[r.group] || 0) * r.earned / gameEarned[r.group] })).sort((a, b) => b.c - a.c).slice(0, max);
    if (stats.length < 2) return '';
    const games = [...new Set(stats.map(x => x.r.group))].sort((a, b) => (d.parts[b] || 0) - (d.parts[a] || 0));
    const W = 460, H = 170, xs = 140, xg = 300, xo = 430;
    const ys = (i, n) => 12 + (H - 24) * (n === 1 ? 0.5 : i / (n - 1));
    const gy = Object.fromEntries(games.map((g, i) => [g, ys(i, games.length)]));
    const maxC = stats[0].c, maxP = Math.max(...games.map(g => d.parts[g] || 0)), oy = H / 2;
    const curve = (x1, y1, x2, y2) => { const m = (x1 + x2) / 2; return `M${x1},${y1.toFixed(1)} C${m},${y1.toFixed(1)} ${m},${y2.toFixed(1)} ${x2},${y2.toFixed(1)}`; };
    let e = '', n = '';
    stats.forEach((x, i) => {
      const y = ys(i, stats.length), k = x.c / maxC;
      e += `<path class="rk-nn-edge" d="${curve(xs, y, xg, gy[x.r.group])}" style="stroke-width:${(0.8 + k * 4.2).toFixed(2)};opacity:${(0.22 + k * 0.6).toFixed(2)}"><title>${esc(x.r.label)} → ${esc(gname(x.r.group))}: ${p1(x.c)} pts</title></path>`;
      n += `<circle class="rk-nn-node" cx="${xs}" cy="${y.toFixed(1)}" r="${(2.5 + k * 3).toFixed(1)}"/><text class="rk-nn-lbl" x="${xs - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end">${esc(x.r.label.length > 21 ? x.r.label.slice(0, 20) + '…' : x.r.label)}</text>`;
    });
    games.forEach(g => {
      const k = (d.parts[g] || 0) / maxP;
      e += `<path class="rk-nn-edge rk-nn-out" d="${curve(xg, gy[g], xo, oy)}" style="stroke-width:${(1 + k * 6).toFixed(2)};opacity:${(0.3 + k * 0.6).toFixed(2)}"><title>${esc(gname(g))} adds ${p1(d.parts[g] || 0)} pts</title></path>`;
      n += `<circle class="rk-nn-node rk-nn-game" cx="${xg}" cy="${gy[g].toFixed(1)}" r="${(5 + k * 5).toFixed(1)}"/><text class="rk-nn-lbl rk-nn-glbl" x="${xg}" y="${(gy[g] - 12 - k * 4).toFixed(1)}" text-anchor="middle">${esc(gname(g))}</text>`;
    });
    n += `<circle class="rk-nn-node rk-nn-score" cx="${xo}" cy="${oy}" r="11"/><text class="rk-nn-lbl rk-nn-slbl" x="${xo}" y="${oy + 26}" text-anchor="middle">${p1(d.score)}</text>`;
    return `<svg class="rk-net" viewBox="0 0 ${W} ${H}" role="img" aria-label="Which stats and games make up the score">${e}${n}</svg>`;
  }
  const vizCard = (title, sub, svg, cls = '') => svg ? `<div class="rk-viz-card ${cls}"><div class="rk-viz-head"><b>${title}</b><span>${sub}</span></div>${svg}</div>` : '';

  document.addEventListener('click', (e) => { const a = document.activeElement; if (a && a.classList && a.classList.contains('rk-tip') && !a.contains(e.target)) a.blur(); });
  document.addEventListener('keydown', (e) => { const a = document.activeElement; if (e.key === 'Escape' && a && a.classList && a.classList.contains('rk-tip')) a.blur(); });

  /* ================= tabs + url ================= */
  function showTab(tab, push = true) {
    S.tab = tab; closePop();
    document.querySelectorAll('.rk-tabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    ['board', 'player', 'compare'].forEach(x => $(`panel-${x}`).classList.toggle('hidden', x !== tab));
    $('rk-lookup').classList.toggle('hidden', tab === 'compare');          // Compare's two inputs take its place
    $('rk-cmp-bar').classList.toggle('hidden', tab !== 'compare');           // compare has its own two inputs
    if (push) {
      const u = new URL(location.href); u.search = '';
      if (tab === 'player' && S.player) u.searchParams.set('player', S.player.username);
      if (tab === 'compare' && S.cmp.a && S.cmp.b) { const n = S.cmp.names || { a: S.cmp.a.username, b: S.cmp.b.username }; u.searchParams.set('a', n.a); if (n.a2) u.searchParams.set('a2', n.a2); u.searchParams.set('b', n.b); if (n.b2) u.searchParams.set('b2', n.b2); }
      history.replaceState(null, '', u);
    }
  }
  document.querySelectorAll('.rk-tabs .tab-btn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  window.handleTopSearch = () => { const n = $('top-search-input').value.trim(); if (n) openPlayer(n); };
  window.clearSearch = (id) => { $(id).value = ''; $(id).focus(); };
  $('rk-custom-reset').addEventListener('click', () => { resetScoring(); onCfg(); if (popType) renderPop(); });

  /* ================= player ================= */
  async function openPlayer(name, push = true) {
    showError(''); showTab('player', false);
    $('pl-content').classList.add('hidden'); $('pl-empty').classList.add('hidden');      // never leave the previous player on screen
    $('top-search-input').value = name;
    try {
      $('pl-empty').innerHTML = `<strong>Loading ${esc(name)}…</strong>Scoring their stats.`; $('pl-empty').classList.remove('hidden');
      S.player = await fetchRank(name);
      $('pl-empty').classList.add('hidden');
      S.pl.group = 'all'; renderPlayer(); showTab('player', push);
    } catch (e) { $('pl-empty').innerHTML = '<strong>Look up a player</strong>Search a username above to see their score, where they stand and every stat behind it.'; showError(e.message, () => openPlayer(name, push)); $('pl-empty').classList.remove('hidden'); }
  }
  function renderPlayer() {
    const d = scorePayload(S.player);
    $('pl-empty').classList.add('hidden'); $('pl-content').classList.remove('hidden');
    $('pl-avatar').src = `https://visage.surgeplay.com/bust/${d.uuid}`; $('pl-avatar').onerror = function () { this.onerror = null; this.src = `https://vzge.me/bust/${d.uuid}.png`; };
    const nameEl = $('pl-name'); nameEl.textContent = d.username;
    const gEl = $('pl-guild'); if (gEl) gEl.innerHTML = guildHTML(d.guildTag, d.guildColor);
    nameEl.style.setProperty('color', typeof getRankBaseColourHex === 'function' ? getRankBaseColourHex(d.rank, d.monthlyRankColor) : '', 'important');
    const rankEl = $('pl-rank');
    if (d.rank && d.rank !== 'NON' && typeof formatRankText === 'function') { rankEl.innerHTML = formatRankText(d.rank, d.rankPlusColor, d.monthlyRankColor); rankEl.style.display = 'inline-block'; } else rankEl.style.display = 'none';

    nameEl.dataset.cos = d.uuid; nameEl.setAttribute('data-cos-profile', '');                       // cosmetics like on the AP tracker
    window.LitCosmetics?.decorate?.(nameEl, d.uuid);
    const best = d.groups.find(g => g.id === d.peakId) || d.groups.slice().sort((a, b) => (b.points ? b.earned / b.points : 0) - (a.points ? a.earned / a.points : 0))[0];
    const top = d.position && d.poolN ? Math.max(0.1, (d.position / d.poolN) * 100) : null;
    const played = d.groups.filter(g => g.points && g.earned > 0).length;
    const tile = (k, v, sub, cls = '') => `<div class="rk-tile ${cls}"><span class="rk-k">${k}</span><b>${v}</b>${sub ? `<span class="rk-muted">${sub}</span>` : ''}</div>`;
    $('pl-tiles').innerHTML =
      (d.position ? tile('Ranking', `#${d.position.toLocaleString()}`, `of ${d.poolN.toLocaleString()} tracked · top ${top < 1 ? top.toFixed(1) : Math.round(top)}%`, d.position <= 10 ? 'gold' : d.position <= 100 ? 'hi' : '')
        : !POOL.loaded && !POOL.off ? tile('Ranking', '<span class="rk-dots" aria-label="loading">…</span>', 'working out your place') : '') +
      (best && best.points ? tile('Best game', `${ico(groupIcon(best.id))}${esc(best.name)}`, `${Math.round((best.earned / best.points) * 100)}% of its 1,000`) : '') +
      tile('Games scoring', `${played}`, `of ${d.groups.filter(g => g.points).length}`) + customBadge();
    $('pl-score').textContent = d.score.toLocaleString(undefined, { maximumFractionDigits: 2 });
    $('pl-outof').textContent = `out of ${d.perfectScore.toLocaleString()}`;
    const pct = Math.min(100, (d.score / d.perfectScore) * 100);
    $('pl-contrib').innerHTML = contribBar(d, 'a');
    $('pl-radar').innerHTML = radarSVG([{ d, c: 'var(--rk-hi)' }], true);
    $('pl-net').innerHTML = vizCard('Where the points come from', 'Top stats → games → score', netSVG(d));
    $('pl-bar').style.width = pct + '%'; $('pl-bar-pct').textContent = pct < 1 ? 'under 1%' : pct.toFixed(1) + '%';
    $('pl-bar-label').textContent = CFG.model === 'classic' ? (CFG.curve === 1 ? 'Score (% of #1)' : `Score (% of #1, curve ${CFG.curve.toFixed(2)})`) : 'Score';
    const pctTh = document.querySelector('#pl-table th[data-sort="fraction"]'); if (pctTh) pctTh.textContent = CFG.model === 'classic' ? '% of #1' : 'Percent';

    $('pl-group').innerHTML = `<option value="all">All games</option>` + d.groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
    $('pl-group').value = S.pl.group;
    $('pl-zero').setAttribute('aria-pressed', S.pl.hideZero);
    $('pl-groups').innerHTML = d.groups.slice().sort((a, b) => (b.points ? b.earned / b.points : 0) - (a.points ? a.earned / a.points : 0)).map(g => {
      const p = g.points ? Math.round((g.earned / g.points) * 100) : 0;
      return `<div class="filter-pill-btn ${S.pl.group === g.id ? 'active' : ''} ${g.points ? '' : 'disabled'}" data-group="${g.id}" title="${esc(g.name)}: ${slotOf(d, g.id) ? '#' + slotOf(d, g.id) + ' game, ' : ''}+${p1(d.parts[g.id] || 0)} pts"><div class="filter-pill-fill" style="width:${p}%"></div>${ico(groupIcon(g.id)).replace('rk-ico', 'filter-pill-icon')}<span class="filter-pill-name">${slotOf(d, g.id) ? `<em class="rk-slotn">#${slotOf(d, g.id)}</em> ` : ''}${esc(g.name)}</span><span class="filter-pill-stat">${p}%</span></div>`;
    }).join('');

    const { key, dir } = S.pl.sort;
    const rows = d.rows.filter(r => r.outOf > 0 && (S.pl.group === 'all' || r.group === S.pl.group) && (!S.pl.hideZero || r.value > 0))
      .sort((a, b) => { const x = key === 'label' ? a.label : (a[key] ?? Infinity), y = key === 'label' ? b.label : (b[key] ?? Infinity); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir || (b.fraction - a.fraction); });
    const rowHTML = (r, sub) => {
      const p = Math.round(r.fraction * 1000) / 10;
      return `<tr${sub ? ' class="rk-sub"' : ''}><td><div class="rk-statcell">${ico(statIcon(r.st || r))}<span>${esc(r.label)}${r.estimate || (r.st && r.st.verify) ? '<span class="rk-flag" title="The #1 value for this stat is an estimate, not read from a real leaderboard">est</span>' : ''}</span></div></td>
        <td class="r rk-num"${r.gpos ? ` title="≈ #${Math.round(r.gpos).toLocaleString()} globally (a rough estimate)"` : ''}>${num(r.value)}</td><td class="r rk-dim rk-hide-sm">${r.st && r.st.verify ? '~' : ''}${num(r.ref)}</td>
        <td><div class="rk-pct"><div class="rk-track"><i style="width:${Math.min(100, p)}%"></i></div><em>${p}%</em></div></td>
        <td class="r rk-num">${num(r.earned)} <span class="rk-dim" style="font-weight:500">/ ${fmt(r.outOf)}</span></td></tr>`;
    };
    // Arcade has ~20 minigames: in "All games" they sit in one row that opens like a dropdown.
    const arc = S.pl.group === 'all' ? rows.filter(r => r.group === 'arcade') : [];
    let html = '';
    if (arc.length > 1) {
      let done = false;
      rows.forEach(r => {
        if (r.group !== 'arcade') { html += rowHTML(r); return; }
        if (done) return; done = true;
        const earned = arc.reduce((s, x) => s + x.earned, 0), out = arc.reduce((s, x) => s + x.outOf, 0);
        const open = !!S.pl.arcadeOpen, pb = out ? Math.round((earned / out) * 1000) / 10 : 0;     // share of Arcade's points earned
        html += `<tr class="rk-fold${open ? ' open' : ''}" data-fold="arcade" tabindex="0" role="button" aria-expanded="${open}"><td><div class="rk-statcell">${ico(groupIcon('arcade'))}<span><b>Arcade games</b> <span class="rk-dim">(${arc.length})</span> <span class="rk-fold-chev" aria-hidden="true">▸</span></span></div></td>
          <td class="r rk-dim">${arc.filter(x => x.value > 0).length} played</td><td class="r rk-dim rk-hide-sm"></td>
          <td><div class="rk-pct"><div class="rk-track"><i style="width:${Math.min(100, pb)}%"></i></div><em>${pb}%</em></div></td>
          <td class="r rk-num">${num(earned)} <span class="rk-dim" style="font-weight:500">/ ${fmt(out)}</span></td></tr>`;
        if (open) html += arc.map(x => rowHTML(x, true)).join('');
      });
    } else html = rows.map(r => rowHTML(r)).join('');
    $('pl-tbody').innerHTML = html || `<tr><td colspan="5" class="rk-off" style="margin:0;padding:30px;">Nothing to show.</td></tr>`;
    document.querySelectorAll('#pl-table th[data-sort]').forEach(th => { th.classList.toggle('sorted', th.dataset.sort === key); th.classList.toggle('asc', th.dataset.sort === key && dir === 1); });
    $('pl-foot').textContent = 'Points use your current scoring. Hover a value for its rough global rank.';
  }
  $('pl-group').addEventListener('change', (e) => { S.pl.group = e.target.value; renderPlayer(); });
  $('pl-groups').addEventListener('click', (e) => { const b = e.target.closest('[data-group]'); if (b) { S.pl.group = S.pl.group === b.dataset.group ? 'all' : b.dataset.group; renderPlayer(); } });
  $('pl-zero').addEventListener('click', () => { S.pl.hideZero = !S.pl.hideZero; renderPlayer(); });
  const toggleFold = (e) => { const f = e.target.closest('tr[data-fold]'); if (!f) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); S.pl.arcadeOpen = !S.pl.arcadeOpen; renderPlayer(); };
  $('pl-tbody').addEventListener('click', toggleFold); $('pl-tbody').addEventListener('keydown', toggleFold);

  $('pl-table').querySelector('thead').addEventListener('click', (e) => {
    const th = e.target.closest('th[data-sort]'); if (!th) return;
    S.pl.sort = { key: th.dataset.sort, dir: S.pl.sort.key === th.dataset.sort ? -S.pl.sort.dir : (['label', 'gpos'].includes(th.dataset.sort) ? 1 : -1) };
    renderPlayer();
  });
  $('pl-compare').addEventListener('click', () => { if (S.player) { $('cmp-a').value = S.player.username; showTab('compare', false); $('cmp-b').focus(); } });

  /* ================= compare ================= */
  let CMPV = null;
  // Either side can bring a teammate ("duo"): their numbers are added together.
  const DUO = { a: { plus: 'cmp-plus', wrap: 'cmp-a2-wrap', btn: 'cmp-duo', inp: 'cmp-a2' }, b: { plus: 'cmp-plus-b', wrap: 'cmp-b2-wrap', btn: 'cmp-duo-b', inp: 'cmp-b2' } };
  S.cmp.duoUi = { a: false, b: false };
  function setDuo(side, on) {
    const x = DUO[side]; S.cmp.duoUi[side] = on;
    [x.plus, x.wrap].forEach(id => $(id).classList.toggle('hidden', !on));
    $(x.btn).setAttribute('aria-pressed', on); $(x.btn).textContent = on ? '× Duo' : '+ Duo';
    if (!on) $(x.inp).value = '';
  }
  ['a', 'b'].forEach(side => $(DUO[side].btn).addEventListener('click', () => { setDuo(side, !S.cmp.duoUi[side]); if (S.cmp.duoUi[side]) $(DUO[side].inp).focus(); }));
  async function runCompare(a, b, push = true, a2 = '', b2 = '') {
    showError('');
    if (!a || !b) { showError('Enter two usernames.'); return; }
    $('cmp-a').value = a; $('cmp-b').value = b;
    if (a2) { setDuo('a', true); $('cmp-a2').value = a2; }
    if (b2) { setDuo('b', true); $('cmp-b2').value = b2; }
    showTab('compare', false);
    $('cmp-content').classList.add('hidden'); $('cmp-empty').classList.add('hidden');
    try {
      const [da, db, da2, db2] = await withLoader('Comparing players...', () => Promise.all([fetchRank(a), fetchRank(b), a2 ? fetchRank(a2) : null, b2 ? fetchRank(b2) : null]));
      S.cmp.names = { a: da.username, a2: da2 ? da2.username : '', b: db.username, b2: db2 ? db2.username : '' };
      S.cmp.a = da2 ? combine(da, da2) : da; S.cmp.b = db2 ? combine(db, db2) : db; S.cmp.group = 'all'; S.cmp.open = new Set(); S.cmp.minorOpen = false; renderCompare(); showTab('compare', push); playFight();
    } catch (e) { showError(e.message); $('cmp-empty').classList.remove('hidden'); }
  }
  function renderCompare() {
    const A = scorePayload(S.cmp.a), B = scorePayload(S.cmp.b);
    CMPV = { A, B };
    $('cmp-empty').classList.add('hidden'); $('cmp-content').classList.remove('hidden');
    const card = (d, win, side) => {
      const col = typeof getRankBaseColourHex === 'function' ? getRankBaseColourHex(d.rank, d.monthlyRankColor) : '';
      const tag = d.rank && d.rank !== 'NON' && typeof formatRankText === 'function' ? `<span class="mc-rank" style="font-size:18px">${formatRankText(d.rank, d.rankPlusColor, d.monthlyRankColor)}</span>` : '';
      return `<div class="rk-cmp-card ${side} ${win ? 'win' : ''}" data-cos-row>${win ? '<span class="rk-crown">Winner</span>' : ''}${avatarHTML(d, 'player-avatar')}
        <div><div class="player-name-row" style="gap:6px">${tag}<h2${cosAttr(d)} style="${isRankColour(col) ? `color:${col}` : ''}">${esc(d.username)}</h2>${guildHTML(d.guildTag, d.guildColor)}</div><div class="rk-muted" style="margin-top:6px">${d.duo ? 'Duo: stats added together' : d.position ? `#${d.position.toLocaleString()} of ${d.poolN.toLocaleString()}` : ''} ${customBadge()}</div></div>
        <div class="rk-bigscore"><b>${p2(d.score)}</b><span>score</span></div>${contribBar(d, side)}</div>`;
    };
    $('cmp-head').innerHTML = card(A, A.score > B.score, 'a') + card(B, B.score > A.score, 'b');
    $('cmp-viz').innerHTML = radarSVG([{ d: A, c: 'var(--accent)' }, { d: B, c: 'var(--rk-b)' }]) + `<div class="rk-rd-key"><span><i class="rk-key" style="--c:var(--accent)"></i>${esc(A.username)}</span><span><i class="rk-key" style="--c:var(--rk-b)"></i>${esc(B.username)}</span></div>`;

    const byId = Object.fromEntries(B.rows.map(r => [r.id, r]));
    const pairs = A.rows.filter(r => r.outOf > 0).map(r => ({ id: r.id, label: r.label, group: r.group, st: r.st || r, a: r, b: byId[r.id] }));
    let aLead = 0, bLead = 0, tie = 0;
    pairs.forEach(p => { if (p.a.value > p.b.value) aLead++; else if (p.b.value > p.a.value) bLead++; else tie++; });
    CMPV.pairs = pairs;
    const diff = A.score - B.score;
    // The real maths: the score gap is the sum of each game's point difference (parts add up to the score).
    const ids = [...new Set([...Object.keys(A.parts), ...Object.keys(B.parts)])]
      .map(id => ({ id, d: (A.parts[id] || 0) - (B.parts[id] || 0) })).filter(x => Math.abs(x.d) > 0.005)
      .sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
    const topN = ids.slice(0, 5), rest = ids.slice(5), restD = rest.reduce((s, x) => s + x.d, 0);
    const maxD = Math.max(0.01, ...topN.map(x => Math.abs(x.d)), Math.abs(restD));
    const lead = diff >= 0 ? A : B;
    const sgn = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + p1(Math.abs(v));
    const row = (icon, name, v) => `<div class="rk-gap-row"><span class="rk-gap-name">${icon}${name}</span>
        <span class="rk-gap-bar"><i class="${v >= 0 ? 'a' : 'b'}" style="width:${(Math.abs(v) / maxD) * 50}%"></i></span>
        <b class="rk-gap-v ${v >= 0 ? 'a' : 'b'}">${sgn(Math.abs(v))}</b></div>`;
    $('cmp-summary').innerHTML = `<div class="rk-sum-head"><span class="rk-k">Head to head</span>${HOW}</div>
      ${diff === 0 ? '' : `<div class="rk-verdict">${sideVerdict(A, B)}</div>`}
      <div class="rk-gap">
        <div class="rk-gap-cap"><span>Where the gap comes from</span><span class="rk-gap-key"><i class="a"></i>ahead · <i class="b"></i>ahead</span></div>
        ${topN.map(x => row(ico(groupIcon(x.id)), esc(gname(x.id)), x.d)).join('')}
        ${rest.length ? row('', `Other ${rest.length} games`, restD) : ''}
        <div class="rk-gap-total"><span>${diff === 0 ? 'Dead even' : `= <b>${p1(Math.abs(diff))}</b> point gap`}</span>${diff === 0 ? '' : `<b class="${diff > 0 ? 'a' : 'b'}">${esc(lead.username)} wins</b>`}</div>
      </div>
      <div class="rk-h2h-foot">Stats led: <i class="rk-sw a"></i><b>${aLead}</b> · <i class="rk-sw b"></i><b>${bLead}</b>${tie ? ` · ${tie} even` : ''}</div>`;
    $('cmp-group').innerHTML = `<option value="all">All games</option>` + A.groups.filter(g => g.points).map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
    $('cmp-group').value = S.cmp.group; $('cmp-sort').value = S.cmp.sort;
    renderCmpList();
  }
  function renderCmpList() {
    if (!CMPV) return;
    const { A, B, pairs } = CMPV, gB = Object.fromEntries(B.groups.map(g => [g.id, g]));
    let games = A.groups.filter(g => g.points && (S.cmp.group === 'all' || S.cmp.group === g.id)).map(g => ({ id: g.id, name: g.name, ea: g.earned, eb: (gB[g.id] || {}).earned || 0, pa: A.parts[g.id] || 0, pb: B.parts[g.id] || 0 }));
    if (S.cmp.sort === 'swing') games.sort((x, y) => Math.abs(y.pa - y.pb) - Math.abs(x.pa - x.pb));
    const split = (x, y) => { const tot = x + y, pa = tot ? (x / tot) * 100 : 50; return `<div class="rk-split"><i style="width:${pa}%"></i><i style="width:${100 - pa}%"></i></div>`; };
    const stat = (x, y, side) => `<div class="${side} ${x > y ? 'w' : x < y ? 'n' : ''} rk-num">${num(x)}</div>`;
    const head = (d, id, e, p, o, side) => `<span class="${side} ${p > o ? 'w' : p < o ? 'n' : ''}"><b class="rk-num">+${p1(p)}</b><small>${Math.round(e).toLocaleString()} / 1,000</small>${d.peakId === id ? `<em class="rk-best">★ Best game · ×${weightX(d, id).toFixed(1)}</em>` : slotOf(d, id) ? `<em class="rk-best dim">#${slotOf(d, id)} game · ×${weightX(d, id).toFixed(1)}</em>` : ''}</span>`;
    const gTag = (g) => (Math.abs(g.pa - g.pb) / (Math.max(g.pa, g.pb) || 1) >= 0.4 ? `<small class="rk-tag">${roundTag(g, A, B)}</small>` : '');
    const why = (g, rows) => {
      const la = rows.filter(p => p.a.value > p.b.value).length, lb = rows.filter(p => p.b.value > p.a.value).length;
      const sw = la > lb ? 'a' : lb > la ? 'b' : null, pw = g.pa > g.pb ? 'a' : g.pb > g.pa ? 'b' : null;
      if (!sw || !pw || sw === pw) return '';
      const S1 = sw === 'a' ? A : B, S2 = sw === 'a' ? B : A;
      if (!slotOf(S1, g.id) || !slotOf(S2, g.id)) return '';
      return `<div class="rk-why"><b>${esc(S1.username)}</b> leads ${Math.max(la, lb)} of ${rows.length} stats here but earns fewer points. This is ${esc(S1.username)}'s #${slotOf(S1, g.id)} game (×${weightX(S1, g.id).toFixed(1)}) and ${esc(S2.username)}'s #${slotOf(S2, g.id)} (×${weightX(S2, g.id).toFixed(1)}), and higher games count for more.</div>`;
    };
    const card = (g) => {
      const open = S.cmp.open.has(g.id), rows = pairs.filter(p => p.group === g.id);
      return `<section class="rk-g ${open ? 'open' : ''}"><button type="button" class="rk-g-h" data-g="${g.id}" aria-expanded="${open}">
        ${head(A, g.id, g.ea, g.pa, g.pb, 'l')}<span class="rk-g-mid"><span class="rk-g-name">${ico(groupIcon(g.id))}${esc(g.name)}<i class="rk-chev" aria-hidden="true"></i></span>${split(g.pa, g.pb)}</span>${head(B, g.id, g.eb, g.pb, g.pa, 'r')}</button>
        ${open ? `<div class="rk-g-body">${why(g, rows)}${rows.map(p => `<div class="rk-cmp-row">${stat(p.a.value, p.b.value, 'l')}<div class="rk-cmp-mid"><span>${ico(statIcon(p.st))}${esc(p.label)}</span>${split(p.a.value, p.b.value)}</div>${stat(p.b.value, p.a.value, 'r')}</div>`).join('')}</div>` : ''}</section>`;
    };
    const minor = S.cmp.group === 'all' ? minorIds(A, B) : new Set(), big = games.filter(g => !minor.has(g.id)), small = games.filter(g => minor.has(g.id));
    let html = big.map(card).join('');
    if (small.length) {
      const sa = small.reduce((s, g) => s + g.pa, 0), sb = small.reduce((s, g) => s + g.pb, 0), mo = S.cmp.minorOpen;
      const side = (p, o, cls) => `<span class="${cls} ${p > o ? 'w' : p < o ? 'n' : ''}"><b class="rk-num">+${p1(p)}</b><small>combined</small></span>`;
      html += `<section class="rk-g rk-minor ${mo ? 'open' : ''}"><button type="button" class="rk-g-h" data-minor="1" aria-expanded="${mo}">${side(sa, sb, 'l')}<span class="rk-g-mid"><span class="rk-g-name"><span class="rk-icons">${small.slice(0, 6).map(g => ico(groupIcon(g.id))).join('')}</span>${small.length} smaller games<i class="rk-chev" aria-hidden="true"></i></span>${split(sa, sb)}</span>${side(sb, sa, 'r')}</button>${mo ? `<div class="rk-minor-body">${small.map(card).join('')}</div>` : ''}</section>`;
    }
    $('cmp-list').innerHTML = html || '<div class="rk-off" style="margin:24px auto;">Nothing to show.</div>';
    const all = games.length && games.every(g => S.cmp.open.has(g.id));
    $('cmp-expand').textContent = all ? 'Collapse all' : 'Expand all';
  }
  $('cmp-go').addEventListener('click', () => runCompare($('cmp-a').value.trim(), $('cmp-b').value.trim(), true, S.cmp.duoUi.a ? $('cmp-a2').value.trim() : '', S.cmp.duoUi.b ? $('cmp-b2').value.trim() : ''));
  ['cmp-a', 'cmp-a2', 'cmp-b', 'cmp-b2'].forEach(id => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('cmp-go').click(); }));
  $('cmp-group').addEventListener('change', (e) => { S.cmp.group = e.target.value; renderCmpList(); });
  $('cmp-sort').addEventListener('change', (e) => { S.cmp.sort = e.target.value; renderCmpList(); });
  $('cmp-expand').addEventListener('click', () => {
    const ids = CMPV.A.groups.filter(g => g.points && (S.cmp.group === 'all' || S.cmp.group === g.id)).map(g => g.id), all = ids.every(i => S.cmp.open.has(i));
    ids.forEach(i => (all ? S.cmp.open.delete(i) : S.cmp.open.add(i))); S.cmp.minorOpen = !all; renderCmpList();
  });
  $('cmp-list').addEventListener('click', (e) => {
    const h = e.target.closest('.rk-g-h'); if (!h) return;
    if (h.dataset.minor) { S.cmp.minorOpen = !S.cmp.minorOpen; return renderCmpList(); }
    const id = h.dataset.g; S.cmp.open.has(id) ? S.cmp.open.delete(id) : S.cmp.open.add(id); renderCmpList();
  });
  $('cmp-replay').addEventListener('click', () => playFight());
  const shareCompare = async (btn, idle) => {
    const n = S.cmp.names || { a: S.cmp.a.username, b: S.cmp.b.username };
    const u = new URL(location.href); u.search = ''; u.searchParams.set('a', n.a); if (n.a2) u.searchParams.set('a2', n.a2); u.searchParams.set('b', n.b); if (n.b2) u.searchParams.set('b2', n.b2);
    if (isCustom()) u.searchParams.set('v', encode(CFG));      // custom scoring travels with the link
    try { await navigator.clipboard.writeText(u.toString()); btn.textContent = 'Copied'; } catch (e) { btn.textContent = 'Copy failed'; }
    setTimeout(() => { btn.textContent = idle; }, 1500);
  };
  $('cmp-share').addEventListener('click', function () { shareCompare(this, 'Copy link'); });

  /* ================= fight arena ================= */
  const arena = $('rk-arena');
  let FIGHT = null;
  const SPEEDS = [1, 2, 4];
  const prefersReduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function stopFight() { if (FIGHT) { FIGHT.dead = true; [...FIGHT.wake].forEach(w => w()); } }
  function closeArena() { stopFight(); arena.classList.add('hidden'); document.body.style.overflow = ''; $('cmp-replay').focus(); }
  const fighterHTML = (d, side) => {
    const col = typeof getRankBaseColourHex === 'function' ? getRankBaseColourHex(d.rank, d.monthlyRankColor) : '';
    return `<div class="ar-f ${side}" id="ar-f${side}" data-cos-row><span class="ar-crown">Winner</span><div class="ar-fp">${avatarHTML(d, 'ar-av')}<div class="ar-fn"><span class="ar-name"${cosAttr(d)} style="${isRankColour(col) ? `color:${col}` : ''}">${esc(d.username)}</span>${d.duo ? '<span class="ar-duo">Duo · stats added together</span>' : ''}${guildHTML(d.guildTag, d.guildColor)}</div></div>
      <div class="ar-tot" id="ar-t${side}">0.00</div><div class="ar-meter"><i id="ar-m${side}"></i></div><div class="ar-sub" id="ar-s${side}">0 rounds won</div></div>`;
  };
  const sideHTML = (side, d, r, pk) => {
    const sl = r.bunch ? 0 : slotOf(d, r.id), x = r.bunch ? 0 : weightX(d, r.id);
    return `<div class="ar-side ${side} ${pk ? 'peak' : ''}" id="ar-sd${side}"><div class="ar-gv" id="ar-gv${side}">0</div><div class="ar-gl">${r.bunch ? 'points' : 'game score / 1,000'}</div><div class="ar-gbar"><i id="ar-gb${side}"></i></div><div class="ar-best ${pk ? '' : 'dim'}">${r.bunch ? 'lowest weights' : pk ? `★ Best game · ×${x.toFixed(1)}` : sl ? `#${sl} game · ×${x.toFixed(1)}` : 'Network share'}</div><div class="ar-pts" id="ar-pt${side}"></div></div>`;
  };
  const sndIcon = (on) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>${on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
  // Lead after each round (lead[0] is the level start): the line climbs while A is ahead and drops while B is.
  const swingSVG = (lead, rounds, A, B, label) => {
    const W = 300, H = 64, P = 6, mid = H / 2, n = lead.length, m = Math.max(...lead.map(Math.abs)) || 1, step = (W - 2 * P) / (n - 1);
    const X = (i) => +(P + i * step).toFixed(1), Y = (v) => +(mid - (v / m) * (mid - P)).toFixed(1);
    const line = lead.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join(' '), area = `${line} L${X(n - 1)},${mid} L${X(0)},${mid} Z`;
    const who = (v) => (v > 0.005 ? `${A.username} ahead by ${p2(v)}` : v < -0.005 ? `${B.username} ahead by ${p2(-v)}` : 'level');
    const side = (v) => (v > 0.005 ? 'a' : v < -0.005 ? 'b' : '');
    const pts = rounds.map((r, i) => `<g class="ar-sw-pt"><title>Round ${i + 1}, ${esc(r.name)}: ${esc(who(lead[i + 1]))}</title><rect x="${(X(i + 1) - step / 2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}"/><circle class="${side(lead[i + 1])}" cx="${X(i + 1)}" cy="${Y(lead[i + 1])}" r="3.5"/></g>`).join('');
    return `<svg class="ar-sw-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
      <defs><clipPath id="ar-sw-top"><rect width="${W}" height="${mid}"/></clipPath><clipPath id="ar-sw-bot"><rect y="${mid}" width="${W}" height="${mid}"/></clipPath></defs>
      <line class="ar-sw-zero" x1="${P}" x2="${W - P}" y1="${mid}" y2="${mid}"/>
      <path class="ar-sw-area a" d="${area}" clip-path="url(#ar-sw-top)"/><path class="ar-sw-area b" d="${area}" clip-path="url(#ar-sw-bot)"/>
      <path class="ar-sw-line a" d="${line}" pathLength="1" clip-path="url(#ar-sw-top)"/><path class="ar-sw-line b" d="${line}" pathLength="1" clip-path="url(#ar-sw-bot)"/>
      <circle class="ar-sw-end ${side(lead[n - 1])}" cx="${X(n - 1)}" cy="${Y(lead[n - 1])}" r="4.5"/>${pts}</svg>`;
  };
  // One line on how the lead moved: led throughout, a last-round steal, a comeback, or when it was won.
  const swingStory = (lead, win, A, B) => {
    const n = lead.length - 1;
    if (!win) return `All square after ${n} rounds`;
    const s = win === 'a' ? 1 : -1, lw = lead.slice(1).map(v => v * s), name = `<b>${esc((win === 'a' ? A : B).username)}</b>`;
    const behind = Math.max(0, ...lw.map(v => -v));
    if (lw.every(v => v > 0.005)) return `${name} led after every round`;
    if (n > 1 && lw[n - 2] <= 0.005) return behind > 0.005 ? `${name} came from ${p2(behind)} points behind to win it in the final round` : `${name} pulled ahead in the final round`;
    if (behind > 0.005) return `${name} came back from ${p2(behind)} points down`;
    let k = n; while (k > 1 && lw[k - 2] > 0.005) k--;
    return `${name} pulled ahead in round ${k} and stayed there`;
  };

  async function playFight() {
    if (!S.cmp.a || !S.cmp.b) return;
    stopFight();
    const A = scorePayload(S.cmp.a), B = scorePayload(S.cmp.b), gB = Object.fromEntries(B.groups.map(g => [g.id, g]));
    const all = A.groups.filter(g => g.points).map(g => ({ id: g.id, name: g.name, ga: g.earned, gb: (gB[g.id] || {}).earned || 0, pa: A.parts[g.id] || 0, pb: B.parts[g.id] || 0 }));
    const MAXR = 10, order = all.slice().sort((x, y) => Math.max(y.pa, y.pb) - Math.max(x.pa, x.pb));     // 10 rounds: the 9 biggest games alone, every smaller game bundled into the opening round
    const rest = order.length > MAXR ? order.slice(MAXR - 1) : [], rounds = order.slice(0, order.length > MAXR ? MAXR - 1 : order.length).reverse();
    if (rest.length) rounds.unshift({ id: '_small', bunch: rest, name: `${rest.length} smaller games`, pa: rest.reduce((s, r) => s + r.pa, 0), pb: rest.reduce((s, r) => s + r.pb, 0) });
    const tok = FIGHT = { skip: prefersReduced(), dead: false, speed: 1, wake: new Set(), done: false };
    // Sounds use the site's sound setting and volume. None while skipping, so a skip doesn't fire every round at once.
    const SFX = window.LitSFX;
    const sfx = (fn) => { if (SFX && !tok.skip && !tok.dead) try { fn(SFX); } catch (e) { /* sound is optional */ } };
    if (SFX) SFX.warm(['hit', 'challenge']);
    let lastTick = 0;
    const tickAt = (k) => { const now = performance.now(); if (now - lastTick < 55) return; lastTick = now; sfx(s => s.synth('tick', { freq: 700 + 900 * k, gain: .7 })); };
    const sleep = (ms) => new Promise(res => { if (tok.skip || tok.dead) return res(); const w = () => { clearTimeout(id); tok.wake.delete(w); res(); }; const id = setTimeout(w, ms / tok.speed); tok.wake.add(w); });
    const tween = (from, to, ms, apply) => new Promise(res => {
      if (tok.skip || tok.dead) { if (!tok.dead) apply(to); return res(); }
      let raf; const t0 = performance.now();
      const w = () => { cancelAnimationFrame(raf); tok.wake.delete(w); if (!tok.dead) apply(to); res(); };
      tok.wake.add(w);
      const step = (now) => { if (tok.dead) return; const k = Math.min(1, ((now - t0) * tok.speed) / ms); apply(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(step); else { tok.wake.delete(w); res(); } };
      raf = requestAnimationFrame(step);
    });

    arena.innerHTML = `<div class="ar-top"><div class="ar-top-l"><span class="ar-roundlab" id="ar-rl">Get ready</span>${customBadge()}</div>
        <div class="ar-ctrl">${SFX ? `<button type="button" class="ar-btn ar-snd" id="ar-snd" aria-label="Sound effects" aria-pressed="${SFX.enabled}">${sndIcon(SFX.enabled)}</button>` : ''}<button type="button" class="ar-btn" id="ar-speed" aria-label="Playback speed">1×</button><button type="button" class="ar-btn" id="ar-close" aria-label="Close">✕</button></div></div>
      <div class="ar-stage">${fighterHTML(A, 'a')}<div class="ar-mid" id="ar-mid" aria-live="polite"></div>${fighterHTML(B, 'b')}</div>
      <div class="ar-skiprow" id="ar-skiprow"><button type="button" class="ar-btn ar-main" id="ar-skip">Skip</button></div>
      <div class="ar-track" id="ar-track">${rounds.map((r, i) => `<span class="ar-chip" id="ar-c${i}" title="${esc(r.name)}">${r.bunch ? `<b>${r.bunch.length}</b>` : ico(groupIcon(r.id))}</span>`).join('')}</div>`;
    arena.classList.remove('hidden'); document.body.style.overflow = 'hidden'; $('ar-skip').focus();
    $('ar-close').onclick = closeArena;
    $('ar-skip').onclick = () => { tok.skip = true; [...tok.wake].forEach(w => w()); };
    $('ar-speed').onclick = function () { tok.speed = SPEEDS[(SPEEDS.indexOf(tok.speed) + 1) % SPEEDS.length]; this.textContent = tok.speed + '×'; };
    if (SFX) $('ar-snd').onclick = function () { const on = !SFX.enabled; SFX.toggle(on); if (on) SFX.warm(['hit', 'challenge']); this.setAttribute('aria-pressed', on); this.innerHTML = sndIcon(on); };

    const maxT = Math.max(A.score, B.score) || 1;
    const setTot = (s, v) => { $('ar-t' + s).textContent = p2(v); $('ar-m' + s).style.width = Math.min(100, (v / maxT) * 100) + '%'; };
    const setG = (s, v, r) => { $('ar-gv' + s).textContent = r.bunch ? '+' + p2(v) : Math.round(v).toLocaleString(); $('ar-gb' + s).style.width = (r.bunch ? (v / (Math.max(r.pa, r.pb) || 1)) * 100 : v / 10) + '%'; };
    const float = (s, txt, big) => { if (tok.skip) return; const el = document.createElement('span'); el.className = 'ar-float' + (big ? ' big' : ''); el.textContent = txt; $('ar-f' + s).appendChild(el); setTimeout(() => el.remove(), 1100); };
    const bump = (s) => { const el = $('ar-t' + s); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };
    let tA = 0, tB = 0, wA = 0, wB = 0;

    $('ar-mid').innerHTML = `<div class="ar-intro"><div class="ar-vs-big">VS</div><ol class="ar-how"><li>${rounds.length} rounds. Each game is scored out of 1,000 from the player's stats.</li><li>A player's best games count for more, their lowest games for less.</li><li>Points = game score × that weight. More stats in a lower game can still earn fewer points.</li></ol></div>`;
    sfx(s => { s.synth('slam', { gain: .8 }); s.synth('whoosh', { gain: .6 }); });
    await sleep(4500); if (tok.dead) return;

    for (let i = 0; i < rounds.length; i++) {
      const r = rounds[i], pkA = A.peakId === r.id, pkB = B.peakId === r.id;
      $('ar-rl').textContent = `Round ${i + 1} of ${rounds.length}`;
      $('ar-mid').innerHTML = `<div class="ar-round"><div class="ar-gname">${r.bunch ? `<span class="rk-icons">${r.bunch.slice(0, 6).map(x => ico(groupIcon(x.id))).join('')}</span>` : ico(groupIcon(r.id))}<span>${esc(r.name)}</span></div><div class="ar-duel">${sideHTML('a', A, r, pkA)}${sideHTML('b', B, r, pkB)}</div><div class="ar-tagline" id="ar-tag"></div></div>`;
      sfx(s => s.synth('whoosh', { gain: .45 }));
      await sleep(260); if (tok.dead) return;
      // the counter ticks as the bigger score climbs, rising in pitch
      const ga = r.bunch ? r.pa : r.ga, gb = r.bunch ? r.pb : r.gb, top = Math.max(ga, gb) || 1, tk = ga >= gb ? 'a' : 'b';
      await Promise.all([tween(0, ga, 520, v => { setG('a', v, r); if (tk === 'a') tickAt(v / top); }), tween(0, gb, 520, v => { setG('b', v, r); if (tk === 'b') tickAt(v / top); })]); if (tok.dead) return;
      const win = r.pa > r.pb ? 'a' : r.pb > r.pa ? 'b' : null;
      if (win) { $('ar-sd' + win).classList.add('win'); win === 'a' ? wA++ : wB++; }
      // the round's winner gets a hit from their side of the screen; a best-game round lands harder
      const pan = win === 'a' ? -.55 : .55;
      if (win) sfx(s => { s.play('hit', { volume: pkA || pkB ? .2 : .15, pan }); if (pkA || pkB) s.synth('slam', { gain: .5, pan }); });
      else sfx(s => s.synth('plink', { gain: .8 }));
      float('a', '+' + p2(r.pa), pkA); float('b', '+' + p2(r.pb), pkB);
      $('ar-pta').textContent = '+' + p2(r.pa) + ' pts'; $('ar-ptb').textContent = '+' + p2(r.pb) + ' pts'; $('ar-tag').innerHTML = roundTag(r, A, B);
      await Promise.all([tween(tA, tA + r.pa, 520, v => setTot('a', v)), tween(tB, tB + r.pb, 520, v => setTot('b', v))]); if (tok.dead) return;
      tA += r.pa; tB += r.pb; bump('a'); bump('b');
      $('ar-sa').textContent = `${wA} round${wA === 1 ? '' : 's'} won`; $('ar-sb').textContent = `${wB} round${wB === 1 ? '' : 's'} won`;
      $('ar-c' + i).classList.add(win || 'tie', 'done');
      await sleep(pkA || pkB ? 800 : 160); if (tok.dead) return;
    }
    setTot('a', A.score); setTot('b', B.score);
    // a beat of suspense before the reveal (skipped along with everything else)
    $('ar-rl').textContent = 'Final result';
    if (!tok.skip) {
      $('ar-mid').innerHTML = `<div class="ar-intro"><div class="ar-vs-big ar-wait">VS</div></div>`;
      sfx(s => s.synth('riser'));
      await sleep(750); if (tok.dead) return;
    }
    tok.done = true; $('ar-skiprow').classList.add('off'); $('ar-speed').classList.add('hidden');
    const win = A.score === B.score ? null : A.score > B.score ? 'a' : 'b', W = win === 'a' ? A : B;
    if (win) { $('ar-f' + win).classList.add('champ'); $('ar-f' + (win === 'a' ? 'b' : 'a')).classList.add('lose'); }
    const sw = rounds.slice().sort((x, y) => Math.abs(y.pa - y.pb) - Math.abs(x.pa - x.pb))[0], swWho = sw.pa > sw.pb ? A : B;
    const lead = [0]; rounds.forEach(r => lead.push(lead[lead.length - 1] + r.pa - r.pb));
    const story = swingStory(lead, win, A, B);
    const even = Math.abs(sw.pa - sw.pb) < 0.005;                   // every round level (a player against themself)
    const swing = rounds.length > 1 && !even ? `<div class="ar-swing"><div class="ar-sw-head">Lead after each round</div>
        <div class="ar-sw-plot">${swingSVG(lead, rounds, A, B, story.replace(/<[^>]+>/g, ''))}<span class="ar-sw-lab a"><i></i>${esc(A.username)} ahead</span><span class="ar-sw-lab b"><i></i>${esc(B.username)} ahead</span></div>
        <div class="ar-sw-note">${story}</div></div>` : '';
    const same = A.peakId === B.peakId;
    const fact = (k, v, sub) => `<div><span class="ar-fk">${k}</span><b>${v}</b>${sub ? `<span class="ar-fs">${sub}</span>` : ''}</div>`;
    $('ar-mid').innerHTML = `<div class="ar-result ${win || 'tie'}"><div class="ar-kicker">${win ? 'Winner' : 'Dead heat'}</div><h3 class="ar-wname">${win ? esc(W.username) : 'All square'}</h3>${win ? `<p class="ar-margin">by <b id="ar-mg">0.00</b> points</p><p class="ar-verdict">${sideVerdict(A, B)}</p>` : ''}
      ${swing}
      <div class="ar-facts">${fact('Rounds won', `<span class="a">${wA}</span><i class="ar-sep"></i><span class="b">${wB}</span>`)}${even ? fact('Decisive round', '<span>None</span>', 'every round was even') : fact('Decisive round', `${sw.bunch ? '' : ico(groupIcon(sw.id))}<span>${esc(sw.name)}</span>`, `${esc(swWho.username)} by ${p2(Math.abs(sw.pa - sw.pb))}`)}${fact(same ? 'Best game' : 'Best games', same ? `${ico(groupIcon(A.peakId))}<span>${esc(gname(A.peakId))}</span>` : `${ico(groupIcon(A.peakId))}<small>vs</small>${ico(groupIcon(B.peakId))}`, same ? 'for both' : `${esc(gname(A.peakId))} vs ${esc(gname(B.peakId))}`)}</div>
      <div class="ar-actions"><button type="button" class="ar-btn" id="ar-again">Replay</button><button type="button" class="ar-btn ar-main" id="ar-done">Continue</button><button type="button" class="ar-btn" id="ar-copy">Copy link</button></div></div>`;
    $('ar-again').onclick = playFight; $('ar-done').onclick = closeArena; $('ar-copy').onclick = function () { shareCompare(this, 'Copy link'); };
    $('ar-done').focus();
    // the reveal lands: a slam, the fanfare (or two even notes for a dead heat), a small shake, the margin counting up
    if (SFX && !tok.dead) try { SFX.synth('slam', { gain: 1 }); if (win) SFX.play('challenge', { volume: .2 }); else SFX.synth('draw'); } catch (e) { /* sound is optional */ }
    const stage = arena.querySelector('.ar-stage'); stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
    if (win) tween(0, Math.abs(A.score - B.score), 800, v => { const el = $('ar-mg'); if (el) el.textContent = p2(v); });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !arena.classList.contains('hidden')) closeArena(); });
  arena.addEventListener('click', (e) => { if (FIGHT && FIGHT.done && !e.target.closest('.ar-f, .ar-result, .ar-btn')) closeArena(); });   // click outside the cards once it has ended

  /* ================= init ================= */
  async function init() {
    const q = new URLSearchParams(location.search);
    const metaP = fetch(`${API}/api/rank?meta=1`).then(r => { if (!r.ok) throw new Error('Rankings are not responding right now.'); return r.json(); });
    const poolP = fetch(`${API}/api/rank?pool=1`).then(r => (r.ok ? r.json() : { configured: false })).catch(() => ({ configured: false }));
    const wantCmp = q.get('a') && q.get('b'), wantPl = !wantCmp && q.get('player');
    // start the deep-linked look-ups now, in parallel with the meta and the pool
    [wantCmp && q.get('a'), wantCmp && q.get('b'), wantCmp && q.get('a2'), wantCmp && q.get('b2'), wantPl].filter(Boolean).forEach(n => fetchRank(n).catch(() => {}));
    if (wantPl) { showTab('player', false); $('pl-empty').innerHTML = `<strong>Loading ${esc(wantPl)}…</strong>Scoring their stats.`; }
    if (wantCmp) showTab('compare', false);

    let m;
    try { m = await metaP; }
    catch (e) { $('board-loading').classList.add('hidden'); showError('Rankings could not load. Check your connection, then try again.', () => location.reload()); return; }
    META = { groups: m.groups, stats: m.stats, perfect: m.perfectScore, population: m.population || 36411202, params: m.params, template: m.template, templateTail: m.templateTail };
    G = Object.fromEntries(m.groups.map(g => [g.id, g])); ST = Object.fromEntries(m.stats.map(s => [s.id, s]));
    updateCustomUI(); $('ff-field').innerHTML = fieldOptions(); $('ff-field').value = 's:achievement_points'; setOps('s:achievement_points'); renderTry();

    if (wantCmp) runCompare(q.get('a'), q.get('b'), false, q.get('a2') || '', q.get('b2') || '');
    else if (wantPl) openPlayer(wantPl, false);

    const p = await poolP;
    $('board-loading').classList.add('hidden');
    if (p.configured && p.players && p.players.length) {
      IDX = Object.fromEntries(p.ids.map((id, i) => [id, i]));
      POOL.players = p.players.map(([uuid, name, rank, rp, mr, v, , gt, gc]) => ({ uuid, name, rank, rankPlusColor: rp, monthlyRankColor: mr, v, guildTag: gt, guildColor: gc }));
      POOL.ids = p.ids; POOL.refs = p.refs; POOL.size = p.size; POOL.stale = p.stale; POOL.loaded = true;
      rebuild(); $('board-ui').classList.remove('hidden'); renderBoard();
    } else { POOL.off = true; POOL.stale = p.stale || 0; $('board-off').classList.remove('hidden'); }
    // positions ("#12 of 1,870") need the pool: refresh whatever is on screen
    if (S.player && !$('pl-content').classList.contains('hidden')) renderPlayer();
    if (S.cmp && S.cmp.a && S.cmp.b && CMPV) renderCompare();
  }
  // Settings > Theme / Game Icon Style: redraw what's on screen once.
  document.addEventListener('lit:settings', (e) => {
    if (e.detail.key !== 'icons' && e.detail.key !== 'theme') return;
    renderBoard();
    if (S.player) renderPlayer();
    if (S.cmp && S.cmp.a && S.cmp.b) renderCompare();
  });
  init();
})();