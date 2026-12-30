/* megawalls.js: Overview (player stats) | Classes (kit, upgrades, prestige) | Skins (3D viewer) | Prestige planner.
   Data: mw-data.js, mw-classes.js, optional mw-skins.js (node build-mw-manifest.js).
   Open with ?debug to see the raw Walls3 keys the page is reading. */
(() => {
  const CLASSES = ["Angel","Arcanist","Assassin","Automaton","Blaze","Cow","Creeper","Dragon","Dreadlord","Enderman","Golem","Herobrine","Hunter","Moleman","Phoenix","Pigman","Pirate","Renegade","Shaman","Shark","Sheep","Skeleton","Snowman","Spider","Squid","Werewolf","Zombie"];
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, DEBUG = new URLSearchParams(location.search).has('debug');
  const norm = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const titleCase = s => s.replace(/\b[a-z]/g, c => c.toUpperCase());
  const n0 = v => v == null ? '—' : Math.round(v).toLocaleString();
  const ratio = (a, b) => (b ? a / b : a).toFixed(2);
  /* FKDR and win/loss colours: above which value it is white, yellow, red, dark red. Not above the first: grey. */
  const GOOD = { fkdr: [1, 2, 4, 8], wlr: [.33, .5, .85, 1.2] };
  const goodCls = (kind, v) => ['good-low', 'good-0', 'good-1', 'good-2', 'good-3'][GOOD[kind].filter(x => v > x).length];
  const good = (kind, a, b) => `<span class="${goodCls(kind, (a || 0) / (b || 1))}">${ratio(a || 0, b || 0)}</span>`;
  const ROM = ['—', 'I', 'II', 'III', 'IV', 'V'];
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

  /* ================= images ================= */
  const iconUrls = c => [`img/megawalls/classes/${c}.png`, `img/megawalls/classes/${c.toLowerCase()}.png`, `img/megawalls/${c.toLowerCase()}/${c}.png`];
  window.__mwIc = im => { const u = iconUrls(im.dataset.c), i = +im.dataset.i + 1; if (u[i]) { im.dataset.i = i; im.src = u[i]; } else im.style.visibility = 'hidden'; };
  const icon = (c, cl = 'mw-ic') => `<img class="${cl}" src="${iconUrls(c)[0]}" data-c="${c}" data-i="0" alt="" onerror="__mwIc(this)">`;

  /* ================= skin catalogue ================= */
  const BY = Object.fromEntries(CLASSES.map(c => [c, []])), ALL = new Map();
  const REW = {};   // normalised skin name -> achievement info
  Object.entries(customSkinRewards).forEach(([title, p]) => {
    const t = title.replace(/ tiered$/, ''), file = p.split('/').pop().replace(/\.png$/, ''), cls = p.split('/')[2];
    if (!REW[norm(file)]) REW[norm(file)] = { cls, ach: titleCase(t), an: norm(t), ...(MWSkinData[norm(t)] || {}) };
  });
  const INFO = typeof MW_SKIN_INFO !== 'undefined' ? MW_SKIN_INFO : {};
  const addSkin = (C, name, extra = {}) => {
    const info = INFO[C.toLowerCase() + '/' + norm(name)]; if (info) name = info.n;           // exact name from the catalogue
    const key = C + '/' + norm(name); if (ALL.has(key)) return Object.assign(ALL.get(key), extra);
    const r = REW[norm(name)], s = { cls: C, name, key, info, ach: r?.ach, an: r?.an, ...extra };
    ALL.set(key, s); BY[C].push(s); return s;
  };
  CLASSES.forEach(C => addSkin(C, C, { def: true }));
  if (typeof MW_SKINS !== 'undefined') Object.entries(MW_SKINS).forEach(([C, l]) => BY[C] && l.forEach(e => addSkin(C, e.n, { f: e.f, t: e.t })));
  Object.entries(customSkinRewards).forEach(([title, p]) => { const C = CLASSES.find(c => c.toLowerCase() === p.split('/')[2]); if (C) addSkin(C, p.split('/').pop().replace(/\.png$/, '')); });

  Object.entries(INFO).forEach(([k, v]) => { const C = CLASSES.find(c => c.toLowerCase() === k.split('/')[0]); if (C) addSkin(C, v.n); });   // make sure all 328 exist

  const faceUrls = s => { const d = `img/megawalls/${s.cls.toLowerCase()}/`, a = []; if (s.f) a.push(d + encodeURIComponent(s.f));
    a.push(d + encodeURIComponent(s.name.replace(/ /g, '') + '.png'), d + encodeURIComponent(s.name + '.png')); return a; };
  window.__mwF = im => { const u = faceUrls(ALL.get(im.dataset.k)), i = +im.dataset.i + 1; if (u[i]) { im.dataset.i = i; im.src = u[i]; } else im.style.visibility = 'hidden'; };
  const face = s => `<span class="mw-fw"><img class="mw-face" src="${faceUrls(s)[0]}" data-k="${esc(s.key)}" data-i="0" alt="" decoding="async" onerror="__mwF(this)"></span>`;

  /* Textures. The files on disk are literally named like "Angel%20of%20Death.png" (percent signs in the name), so the
     browser URL must encode the % again (Angel%2520of%2520Death.png). Real-space file names are tried as a fallback. */
  const SKD = 'img/megawalls/skins/', enc = f => SKD + encodeURIComponent(f);
  const texUrls = s => { const lit = encodeURIComponent(s.name) + '.png', man = s.t ? [enc(s.t)] : [];
    return [...new Set([...man, enc(lit), enc(s.name + '.png'), enc(s.name.replace(/ /g, '') + '.png'), ...(s.t ? [SKD + s.t] : [])])]; };

  /* Alex (3px arms) vs Steve (4px arms). Many of these files fill the unused arm pixels with a flat colour
     instead of leaving them transparent, which fools skinview3d's own check. We look at the four filler
     zones: a zone counts as filler when it is transparent, or one flat colour that differs from the arm next
     to it. The two big back-of-arm zones count double; 3+ points = Alex. Legacy 64x32 skins are always Steve. */
  function skinModel(img) {
    const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
    if (!W || H * 2 === W) return 'default';
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data, at = (x, y) => (y * 64 + x) * 4;
    const key = (x, y) => { const i = at(x, y); return d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ',' + d[i + 3]; };
    const filler = (x, y, w, h, nx) => {
      let first = null, flat = true;
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
        if (d[at(x + i, y + j) + 3] < 255) return true;
        const k = key(x + i, y + j); if (first === null) first = k; else if (k !== first) flat = false;
      }
      if (!flat) return false;
      for (let j = 0; j < h; j++) if (key(nx, y + j) !== first) return true;   // flat, and different from the arm beside it
      return false;                                                             // a plain one-colour Steve arm
    };
    const score = 2 * filler(54, 20, 2, 12, 53) + 2 * filler(46, 52, 2, 12, 45) + filler(50, 16, 2, 4, 49) + filler(42, 48, 2, 4, 41);
    return score >= 3 ? 'slim' : 'default';
  }
  const probe = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
  const TEX = new Map(), TEXI = new Map();            // TEX: key -> promise of {url,img}; TEXI: key -> resolved result (sync fast path)
  const loadTex = s => { if (!TEX.has(s.key)) TEX.set(s.key, (async () => { for (const u of texUrls(s)) { try { const img = await probe(u); let model = 'default'; try { model = skinModel(img); } catch {} const r = { url: u, img, model }; TEXI.set(s.key, r); return r; } catch {} } console.warn('[mw] no 3D texture for', s.name, texUrls(s)); throw new Error('no texture'); })()); return TEX.get(s.key); };
  /* Background preloading: strictly one image at a time, only while the browser is idle, and abandoned when the class changes. */
  let warmId = 0;
  const warm = (list, lanes = 4) => { const id = ++warmId, q = list.filter(s => !TEX.has(s.key));
    const next = () => { if (id !== warmId || !q.length) return; loadTex(q.shift()).catch(() => {}).then(next); };
    for (let i = 0; i < lanes; i++) next(); };

  /* ================= player data ================= */
  let player = null, MW = null, CD = {}, compl = new Set();
  const F = MW_FIELDS;
  function classData(c) {
    const lc = c.toLowerCase(), o = MW.classes?.[lc] || MW.classes?.[c] || {}, r = MW.raw || {};
    const get = keys => { for (const k of keys) { if (typeof o[k] === 'number') return o[k]; for (const kk of [lc + '_' + k, k + '_' + lc]) if (typeof r[kk] === 'number') return r[kk]; } return null; };
    const prestige = get(F.prestige) || 0;
    return { prestige, cp: get(F.classPoints), ec: get(F.enderchest), lv: upgrades(prestige, Object.fromEntries(Object.entries(F.slots).map(([k, v]) => [k, get(v.keys)])), o.unlocked === true && !/^(angel|dragon)$/.test(lc)), pc: MW.perClass?.[lc] || {}, tag: o.prestige_tag && typeof o.prestige_tag === 'object' ? o.prestige_tag : null, raw: o };
  }
  /* Class tag (Prestige IV+): [PHX] in the colour the player picked, or else the best colour their class points unlock.
     Colours are theme tokens (global.js MC_COL) so light themes stay readable. */
  const MCC = typeof MC_COL === 'object' ? MC_COL : {};
  const tagBest = cp => MW_TAGS.filter(t => cp >= t[1] && t[3] in MCC).pop() || MW_TAGS[0];
  function tagOf(c) {
    const d = CD[c]; if (!d || d.prestige < 4) return null;
    const type = String(d.tag?.type || '').toUpperCase(), t = MW_TAGS.find(x => x[3] === type) || tagBest(d.cp || 0);
    return { abbr: MW_TAG_ABBR[c] || c.slice(0, 3).toUpperCase(), t, chosen: !!type };
  }
  const tagHtml = (c, extra = '') => { const g = tagOf(c); if (!g) return '';
    return `<span class="mw-tag${g.t[3] === 'CHROMA' ? ' chroma' : ''}${extra}" style="${MCC[g.t[3]] ? `color:${MCC[g.t[3]]}` : ''}" title="${g.t[0]} class tag">[${g.abbr}]</span>`; };
  /* Prestige pill, gold from PI on, the fill strengthening with each prestige: PI, PII light, PIII medium, PIV strong, PV solid. */
  const prPill = (p, extra = '') => `<span class="mw-prs mw-prs-${p}${extra}" title="Prestige ${ROM[p]}">P${ROM[p]}</span>`;
  /* Upgrade levels as the game has them. Prestige I+ needs every upgrade maxed, so a prestiged class is maxed even when
     the API has no levels for it (Angel, Dragon). A class with some levels: the missing ones are the base level (I).
     An unlocked class with no levels was never upgraded: all I. Otherwise (Angel and Dragon are never reported):
     unknown (null), shown as "—" rather than a guess. */
  function upgrades(prestige, raw, unlocked) {
    const keys = Object.keys(F.slots);
    if (prestige >= 1) return { ...Object.fromEntries(keys.map(k => [k, F.slots[k].max])), inferred: 'prestige' };
    if (unlocked || keys.some(k => raw[k] != null)) return Object.fromEntries(keys.map(k => [k, raw[k] ?? 1]));
    return null;
  }
  const equipped = c => { const v = MW?.chosenSkins?.[c.toLowerCase()] ?? MW?.raw?.['chosen_skin_' + c]; if (v) { const f = BY[c].find(s => norm(s.name) === norm(v)); if (f) return f; } return BY[c][0]; };
  const curStat = s => { const q = s.info; return (MW && q?.t === 'tier') ? Number(MW.raw?.[q.p]) || 0 : null; };
  const pkgs = () => (MW?.packages || []).map(norm);
  const KICON = { crown: 'img/crown.png', diamond: 'img/diamond.png', dblock: 'img/diamond_block.png', ingot: 'img/gold_ingot.png' };
  const KIND = { default: ['Default skin'], ach: ['Achievement skin', 'diamond'], legendary: ['Legendary skin', 'dblock'], comp: ['Completionist skin', 'crown'], buy: ['Shop skin', 'ingot'], p3: ['Prestige III skin', 'III'], p5: ['Master skin (Prestige V)', 'V'] };
  const TK = { tier: 'ach', one: 'ach', buy: 'buy', p3: 'p3', p5: 'p5', comp: 'comp' };
  const kindOf = s => s.def ? 'default' : s.info ? (/legendary/.test(s.info.p) ? 'legendary' : TK[s.info.t]) : s.ach ? (/^legendary /i.test(s.ach) ? 'legendary' : 'ach') : null;
  const kindIcon = s => { const k = KIND[kindOf(s)]; if (!k || !k[1]) return '';
    return KICON[k[1]] ? `<img class="mw-kind" src="${KICON[k[1]]}" alt="" title="${k[0]}" onerror="this.style.display='none'">` : `<span class="mw-kind mw-pr" data-p="${k[1]}" title="${k[0]}">${k[1]}</span>`; };
  const oneTime = () => new Set(MW?.oneTime || []);
  const achOwned = s => { const q = s.info; if (!q) return !!(s.an && compl.has(s.an));
    const ot = oneTime(); return ot.has(q.p) || (q.b && ot.has(q.b)) || (q.t === 'tier' && curStat(s) >= q.q) || !!(s.an && compl.has(s.an)); };
  const others = s => BY[s.cls].filter(x => !x.def && x !== s);
  const owns = s => { const k = kindOf(s), d = CD[s.cls];
    if (k === 'default') return true;
    if (k === 'ach' || k === 'legendary') return achOwned(s);
    if (k === 'p3') return (d?.prestige ?? 0) >= 3;
    if (k === 'p5') return (d?.prestige ?? 0) >= 5;
    if (k === 'comp') return others(s).filter(x => kindOf(x) !== 'comp').every(x => owns(x));
    if (k === 'buy') return pkgs().includes(norm(s.info.p)) || pkgs().includes(norm(s.name));
    return false; };
  /* equipped | owned | locked | unknown (a non-achievement skin whose unlock type isn't in MW_SKIN_META yet) */
  const stateOf = s => !MW ? '' : equipped(s.cls) === s ? 'equipped' : owns(s) ? 'owned' : (kindOf(s) ? 'locked' : 'unknown');
  const have = s => ['equipped', 'owned'].includes(stateOf(s));
  /* What it takes to get a skin: { text, prog, pct } */
  function reqOf(s) {
    const k = kindOf(s), d = CD[s.cls], P = MW_PRESTIGE, q = s.info;
    if (k === 'default') return { text: 'Default skin for this class.' };
    if (k === 'ach' || k === 'legendary') { const c = curStat(s), tier = q?.t === 'tier';
      return { text: q?.r || `Complete the “${s.ach}” achievement.`, prog: tier && c !== null ? `${n0(c)} / ${n0(q.q)}` : '', pct: tier && c !== null ? c / q.q * 100 : null }; }
    if (k === 'p3') return { text: `Reach Prestige III on ${s.cls} (${n0(P[3].coins)} coins, ${n0(P[3].cp)} class points).`, prog: d ? `Prestige ${ROM[d.prestige]} / III` : '', pct: d ? Math.min(100, d.prestige / 3 * 100) : null };
    if (k === 'p5') return { text: `Reach Prestige V on ${s.cls} (${n0(P[5].coins)} coins, ${n0(P[5].cp)} class points). This is the Master skin.`, prog: d ? `Prestige ${ROM[d.prestige]} / V` : '', pct: d ? Math.min(100, d.prestige / 5 * 100) : null };
    if (k === 'comp') { const a = others(s).filter(x => kindOf(x) !== 'comp'), n = MW ? a.filter(owns).length : 0;
      return { text: `Unlock every other skin for ${s.cls} (${a.length} skins).`, prog: MW ? `${n} / ${a.length} skins` : '', pct: MW && a.length ? n / a.length * 100 : null }; }
    if (k === 'buy') return { text: `Buy it in the Mega Walls shop for ${n0(q.q)} coins.` };
    return { text: 'Requirement unknown.' };
  }

  /* ================= tabs ================= */
  /* The Classes tab is the main menu: it opens on the collection (every class as a card); a card opens that class's
     page, and its back button (or Esc) returns. home = the collection is showing. */
  let tab = 'classes', home = true, selCls = store.get('litstats_mw_class', 'Enderman');
  if (!CLASSES.includes(selCls)) selCls = 'Enderman';
  function show(v, cls) {
    if (cls && CLASSES.includes(cls)) { selCls = cls; if (v === 'classes') home = false; }   // a class named: its page, not the collection
    tab = ['overview', 'classes', 'skins', 'planner'].includes(v) ? v : 'classes';
    $$('#mw-tabs [data-v]').forEach(b => { b.setAttribute('aria-selected', b.dataset.v === tab); b.tabIndex = b.dataset.v === tab ? 0 : -1; });
    $('#mw-keyhint').textContent = tab === 'classes' ? (home ? 'click a class to open it' : '↑ ↓ switch class · Esc collection') : tab === 'skins' ? '← → ↑ ↓ skins · A D class · Esc collection' : '';
    $$('.mw-view').forEach(s => s.hidden = s.id !== 'v-' + tab);
    history.replaceState(null, '', location.search + '#' + tab + ((tab === 'classes' && !home) || tab === 'skins' ? '/' + selCls : ''));
    if (typeof viewer !== 'undefined' && viewer) viewer.renderPaused = tab !== 'skins';
    ({ overview: renderOverview, classes: renderClasses, skins: renderSkins, planner: renderPlanner })[tab]();
    if (tab === 'skins') fitView();
    store.set('litstats_mw_class', selCls);
  }
  // The Skins view and the collection fill the screen: bring the tab bar up under the site header so they fit.
  function fitView() {
    requestAnimationFrame(() => {
      const head = document.querySelector('.site-header'), y = $('#mw-tabs').getBoundingClientRect().top + scrollY - (head ? head.offsetHeight : 60) - 6;
      if (Math.abs(scrollY - y) > 8) window.scrollTo({ top: Math.max(0, y), behavior: calm ? 'auto' : 'smooth' });
    });
  }
  // back to the collection, with the class you came from focused
  function goHome() {
    home = true; show('classes'); fitView();
    $(`.mw-pc[data-c="${selCls}"]`)?.focus({ preventScroll: true });
  }
  const openTab = v => v === 'classes' ? goHome() : show(v);                // the Classes tab always opens on the collection
  $('#mw-tabs').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) openTab(b.dataset.v); });
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || tab !== 'classes' || home || document.activeElement?.closest?.('input, select, textarea')) return;
    goHome();
  });

  /* ================= overview ================= */
  let ovFilter = 'all', ovSort = { k: 'cp', d: -1 };
  const tile = (l, v, s, cls = '') => `<div class="mw-tile${cls ? ' ' + cls : ''}"><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  function renderOverview() {
    const S = MW?.stats;
    $('#ov-tiles').innerHTML = !S ? '<p class="mw-empty">Look up a player to see their Mega Walls stats.</p>' : [
      tile('Mythic favor', n0(S.mythic_favor), '', 'mw-mf-tile'), tile('Games played', n0(S.games_played), '', 'mw-hide-sm'),
      tile('Wins', n0(S.wins), `W/L ${good('wlr', S.wins, S.losses)}`), tile('Kills', n0(S.kills), `K/D ${ratio(S.kills, S.deaths)}`),
      tile('Final kills', n0(S.final_kills), `FKDR ${good('fkdr', S.final_kills, S.final_deaths)}`), tile('Final assists', n0(S.final_assists), '', 'mw-hide-sm'),
      tile('Wither damage', n0(S.wither_damage), '', 'mw-hide-sm')
    ].join('');
    $('#ov-filter').innerHTML = [['all', 'All'], ['Default', 'Default'], ['Regular', 'Regular'], ['Mythic', 'Mythic'], ['prestiged', 'Prestiged']].map(([k, l]) => `<button type="button" class="mw-chipbtn" data-f="${k}" aria-pressed="${ovFilter === k}">${l}</button>`).join('');
    const cols = [['name', 'Class'], ['prestige', 'Prestige'], ['cp', 'Class points'], ['up', 'Upgrades'], ['games', 'Games'], ['fk', 'Finals'], ['fkdr', 'FKDR'], ['wins', 'Wins'], ['wl', 'W/L'], ['kills', 'Kills'], ['kd', 'K/D']];
    let rows = CLASSES.map(c => { const d = CD[c], pc = d?.pc || {}, up = d ? classLevel(d.lv) : null;   // 5 = MAX
      return { c, name: c, type: MW_KIT[c]?.type, prestige: d?.prestige ?? null, cp: d?.cp ?? null, up, games: pc.games_played ?? null, wins: pc.wins ?? null, wl: d ? pc.wins / (pc.losses || 1) : null, kills: pc.kills ?? null, kd: d ? pc.kills / (pc.deaths || 1) : null, fk: pc.final_kills ?? null, fkdr: d ? pc.final_kills / (pc.final_deaths || 1) : null }; });
    rows = rows.filter(r => ovFilter === 'all' || r.type === ovFilter || (ovFilter === 'prestiged' && r.prestige > 0));
    rows.sort((a, b) => ovSort.k === 'name' ? a.c.localeCompare(b.c) * ovSort.d : ((b[ovSort.k] ?? -1) - (a[ovSort.k] ?? -1)) * -ovSort.d);
    $('#ov-table').innerHTML = `<thead><tr>${cols.map(([k, l]) => `<th data-k="${k}" ${ovSort.k === k ? `aria-sort="${ovSort.d < 0 ? 'descending' : 'ascending'}"` : ''}>${l}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr data-c="${r.c}"><td><span class="mw-cn">${face(equipped(r.c))}${icon(r.c)}${r.c}${tagHtml(r.c)}</span></td>
      <td>${r.prestige ? prPill(r.prestige) : '<span class="mw-muted">—</span>'}</td><td>${n0(r.cp)}</td><td title="${esc(levelTitle(CD[r.c]?.lv, r.c))}">${r.up == null ? '<span class="mw-muted">—</span>' : `<span class="mw-uplv${r.up >= 5 ? ' max' : ''}">${lvLabel(r.up)}</span>`}</td><td>${n0(r.games)}</td><td>${n0(r.fk)}</td><td>${r.fkdr == null ? '—' : good('fkdr', r.fk, CD[r.c].pc.final_deaths)}</td><td>${n0(r.wins)}</td><td>${r.wl == null ? '—' : good('wlr', r.wins, CD[r.c].pc.losses)}</td><td>${n0(r.kills)}</td><td>${r.kd == null ? '—' : r.kd.toFixed(2)}</td></tr>`).join('')}</tbody>`;
  }
  $('#ov-filter').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { ovFilter = b.dataset.f; renderOverview(); } });
  $('#ov-table').addEventListener('click', e => {
    const th = e.target.closest('th'); if (th) { const k = th.dataset.k; ovSort = { k, d: ovSort.k === k ? -ovSort.d : (k === 'name' ? 1 : -1) }; return renderOverview(); }
    const tr = e.target.closest('tr[data-c]'); if (tr) show('classes', tr.dataset.c);
  });

  /* Class upgrade level: I, II, III = every upgrade is at least that level; IV = Kit and Ability at IV or higher (the
     other three stop at III); 5 = every upgrade maxed (Kit V, Ability V, the rest III), shown as MAX. null = unknown. */
  function classLevel(lv) {
    if (!lv) return null;
    const keys = Object.keys(F.slots), v = keys.map(k => lv[k] || 0);
    if (v.every(x => !x)) return null;
    if (keys.every(k => (lv[k] || 0) >= F.slots[k].max)) return 5;
    let L = 0;
    for (let n = 1; n <= 3; n++) if (v.every(x => x >= n)) L = n;
    if (L === 3 && lv.kit >= 4 && lv.ability >= 4) L = 4;
    return L || null;
  }
  const lvLabel = n => (n >= 5 ? 'MAX' : ROM[n] || '—');
  const levelTitle = (lv, c) => !lv
    ? (/^(angel|dragon)$/i.test(c || '') ? "Hypixel's API doesn't include Angel and Dragon upgrades (shown as maxed once prestiged)" : 'No upgrade data for this class')
    : Object.entries(F.slots).map(([k, s]) => `${s.label} ${lv[k] ? ROM[lv[k]] : '—'}`).join(' · ') + (lv.inferred ? ' (maxed: prestiging needs every upgrade)' : '');
  /* ================= upgrade slots ================= */
  /* Each upgrade is a row of inventory slots, like the in-game menu: the class icon is tier I, then one glass pane per
     tier, and the max tier is a full glass block. Green = owned. Yellow = the next tier and the player can buy it now
     (coins; mythic classes also need Finals/Final assists and wins on the class). A mythic max tier can instead be
     bought with Mythic Favor: one favor per upgrade still to buy. Red = not yet. Gray = no upgrade data (no player
     loaded, or Angel/Dragon before prestige). Hover for the price. */
  const glass = (col, block) => `img/mc/${col}_stained_glass${block ? '' : '_pane'}.png`;
  const priceTable = (c, key) => MW_UPGRADES[{ Mythic: 'mythic', Default: 'default' }[MW_KIT[c]?.type] || 'regular'][key === 'kit' || key === 'ability' ? key : 'passive'];
  const tick = ok => ok ? ' <span class="c-green">✔</span>' : ' <span class="c-red">✖</span>';
  const kShort = n => n >= 1e6 ? +(n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? +(n / 1e3).toFixed(1) + 'K' : String(n);
  // An upgrade's description for tier t: plain text in grey, each {a/b/c} value shown in light green. From tier II up,
  // the previous tier's value is shown before it in dark grey with an arrow (so you see what this upgrade changes).
  function upLine(up, t) {
    const html = String(up).split(/(\{[^}]*\})/).map((part) => {
      const m = /^\{([^}]*)\}$/.exec(part);
      if (!m) return esc(part);
      const vals = m[1].split('/'), nw = vals[Math.min(t, vals.length) - 1];
      if (t <= 1 || vals.length < 2) return `<span class="c-green">${esc(nw)}</span>`;
      const old = vals[Math.min(t - 1, vals.length) - 1];
      return old === nw ? `<span class="c-green">${esc(nw)}</span>`
        : `<span class="c-dgrey">${esc(old)}</span> ➡ <span class="c-green">${esc(nw)}</span>`;
    }).join('');
    return { text: html, cls: 'c-grey' };
  }
  function upgradeSlots(c, key, name) {
    const sl = F.slots[key], d = CD[c], lv = d?.lv?.[key] ?? null, P = priceTable(c, key);
    const S = MW?.stats || {}, pc = d?.pc || {}, finals = (pc.final_kills || 0) + (pc.final_assists || 0), wins = pc.wins || 0;
    const title = key === 'kit' ? `${c} Kit` : name || `${c} ${sl.label}`;
    // what the upgrade does at this tier (mw-classes.js MW_SKILL_INFO); absent = cost-only tooltip, as before
    const info = (typeof MW_SKILL_INFO === 'object' && MW_SKILL_INFO[c] && MW_SKILL_INFO[c][key]) || null;
    const slots = [];
    for (let t = 1; t <= sl.max; t++) {
      const max = t === sl.max, lines = [];
      if (info && info.up) lines.push(upLine(info.up, t), { text: ' ' });
      else if (info && info.lv && info.lv[t - 1]) lines.push({ text: esc(info.lv[t - 1]), cls: 'c-grey' }, { text: ' ' });
      let state = lv == null ? 'gray' : t <= lv ? 'lime' : 'red';
      if (t === 1 || (lv != null && t <= lv)) {
        if (t > 1) lines.push({ text: `Cost: <span class="c-gold">${n0(P.coins[t - 2])} coins</span>`, cls: 'c-grey' });   // keep the price on tiers you own, for reference
        lines.push(lv == null ? { text: 'Starting level', cls: 'c-grey' } : { text: 'Unlocked', cls: 'c-green' });
      }
      else {
        const cost = P.coins[t - 2], need = P.need?.[t - 2], next = lv != null && t === lv + 1;
        const coinsOk = S.coins != null && S.coins >= cost, needOk = !need || (finals >= need[0] && wins >= need[1]);
        const favor = lv == null ? P.mf : sl.max - lv, favorOk = !!(max && P.mf && (S.mythic_favor || 0) >= favor);
        lines.push({ text: `Cost: <span class="c-gold">${n0(cost)} coins</span>${next ? tick(coinsOk) : ''}`, cls: 'c-grey' });
        if (need) {
          lines.push({ text: `Finals/Final assists: <span class="c-white">${n0(need[0])}</span>${next ? ` (${n0(finals)})${tick(finals >= need[0])}` : ''}`, cls: 'c-grey' });
          lines.push({ text: `Wins: <span class="c-white">${n0(need[1])}</span>${next ? ` (${n0(wins)})${tick(wins >= need[1])}` : ''}`, cls: 'c-grey' });
        }
        if (max && P.mf) lines.push({ text: `Or: <span class="c-pink">${favor} Mythic Favor</span>${next ? ` (${n0(S.mythic_favor || 0)})${tick(favorOk)}` : ''}`, cls: 'c-grey' });
        lines.push({ text: ' ' });
        if (lv == null) lines.push({ text: d ? esc(levelTitle(null, c)) : 'Look up a player to see their progress.', cls: 'c-grey' });
        else if (!next) lines.push({ text: `Unlock ${esc(title)} ${ROM[t - 1]} first.`, cls: 'c-red' });
        else if ((coinsOk && needOk) || favorOk) { state = 'yellow'; lines.push({ text: 'Ready to buy!', cls: 'c-yellow' }); }
        else lines.push({ text: !needOk ? (coinsOk ? 'Stats not reached yet.' : 'Not enough coins or stats yet.') : `${n0(cost - (S.coins || 0))} more coins needed.`, cls: 'c-red' });
      }
      const col = { lime: 'c-green', yellow: 'c-yellow', red: 'c-red', gray: 'c-white' }[state];
      const item = { name: `<span class="${col}">${esc(title)} ${ROM[t]}</span>`, lines, ...(t === 1 ? { customImg: iconUrls(c)[1] } : { id: `${state}_stained_glass${max ? '' : '_pane'}` }) };
      slots.push(MCEngine.makeSlotHtml(item, t === 1 ? iconUrls(c)[1] : glass(state, max)));
    }
    return `<div class="mw-slots" role="img" aria-label="${esc(sl.label)}: ${lv == null ? 'level unknown' : `level ${ROM[lv]} of ${ROM[sl.max]}`}">${slots.join('')}</div>`;
  }

  /* Ender Chest rows as slots, like the skills: the ender chest first, then a glass pane per row (block at the max).
     Prices live in mw-classes.js (MW_ENDERCHEST); a missing price shows as "not added yet". */
  function ecRow(c) {
    // Three steps: 3 rows (everyone starts here), 4 rows, 5 rows (both bought). With no upgrade on record the player has 3.
    const E = typeof MW_ENDERCHEST === 'object' ? MW_ENDERCHEST : { rows: [3, 4, 5], coins: [null, null] };
    const d = CD[c], S = MW?.stats || {}, have = d ? Math.max(E.rows[0], Number(d.ec) || E.rows[0]) : null, top = E.rows[E.rows.length - 1];
    const cells = E.rows.map((rows, t) => {
      const max = rows === top, owned = have != null && rows <= have, next = have != null && rows === have + 1, cost = t ? E.coins[t - 1] : null;
      let state = have == null ? 'gray' : owned ? 'lime' : 'red';
      const lines = [];
      if (!t) lines.push({ text: 'Starting size', cls: owned ? 'c-green' : 'c-grey' });
      else if (owned) { if (E.coins[t - 1]) lines.push({ text: `Cost: <span class="c-gold">${n0(E.coins[t - 1])} coins</span>`, cls: 'c-grey' }); lines.push({ text: 'Unlocked', cls: 'c-green' }); }
      else {
        lines.push({ text: cost ? `Cost: <span class="c-gold">${n0(cost)} coins</span>${next ? tick((S.coins || 0) >= cost) : ''}` : 'Cost: not added yet', cls: 'c-grey' });
        if (next && cost && (S.coins || 0) >= cost) { state = 'yellow'; lines.push({ text: 'Ready to buy!', cls: 'c-yellow' }); }
      }
      const col = { lime: 'c-green', yellow: 'c-yellow', red: 'c-red', gray: 'c-white' }[state];
      const item = { name: `<span class="${col}">Ender Chest: ${rows} rows</span>`, lines, ...(!t ? { customImg: 'img/skywars/ender_chest.png' } : { id: `${state}_stained_glass${max ? '' : '_pane'}` }) };
      return MCEngine.makeSlotHtml(item, !t ? 'img/skywars/ender_chest.png' : glass(state, max));
    });
    return `<div class="mw-skill"><div><small>Ender Chest</small><b>Rows</b></div><div class="lv">${have == null ? '' : have >= top ? '<span class="mw-badge ok">Maxed</span>' : `<span class="mw-num">${have} / ${top} rows</span>`}<div class="mw-slots" role="img" aria-label="Ender Chest: ${have == null ? 'unknown' : have + ' of ' + top + ' rows'}">${cells.join('')}</div></div></div>`;
  }

  /* Energy per hit, drawn as Minecraft's XP bar (the bar that shows energy in game): the number is the energy one hit
     gives, the fill how much of the 100 that is. One row when melee and bow give the same. */
  function energyRows(c) {
    const e = MW_KIT[c]?.energy; if (!e) return '';
    const row = (label, v) => `<div class="mw-skill mw-energy"><div><small>Energy per hit</small><b>${label}</b></div>
      <div class="lv"><span class="mw-xp" role="meter" aria-label="${label}: ${v} energy of 100" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}"><span class="mw-xp-lv">${v}</span><span class="mw-xp-bar"><i style="width:${Math.min(100, v)}%"></i></span></span></div></div>`;
    return e[0] === e[1] ? row('Melee hits &amp; bow shots', e[0]) : row('Melee hits', e[0]) + row('Bow shots', e[1]);
  }

  /* The class's Kit V items in a hotbar of 9 slots (mw-classes.js MW_KIT kit). Potions glint, as they do in 1.8. */
  const KIT_ART = { potion_heal: 'img/mc/potion_healing.png', potion_speed: 'img/blitz/items/Potion_of_Swiftness.png', potion_regen: 'img/blitz/items/potion.png', splash_slow: 'img/blitz/items/Splash_Potion_of_Slowness.png', cooked_salmon: 'img/mc/cooked_salmon.png' };
  function kitRow(c) {
    const kit = MW_KIT[c]?.kit || [];
    const cells = Array.from({ length: 9 }, (_, i) => {
      if (!kit[i]) return MCEngine.makeSlotHtml(null);
      const [art, name, n = 1, ench = ''] = kit[i], potion = /^(potion|splash)_/.test(art);
      const item = { id: potion ? (art.startsWith('splash') ? 'splash_potion' : 'potion') : art, name: `<span class="${ench ? 'c-aqua' : 'c-white'}">${esc(name)}</span>`,
        lines: ench ? ench.split(', ').map(t => ({ text: esc(t), cls: 'c-grey' })) : [], stack: n, enchanted: !!ench || potion };
      return MCEngine.makeSlotHtml(item, KIT_ART[art] || `img/blitz/items/${art}.png`);
    });
    return `<div class="mw-skill mw-kit"><div><small>Kit items</small><b>${kit.length ? 'Kit V' : 'Not added yet'}</b><a class="mw-armour-link" href="armor.html?mw=${encodeURIComponent(c)}${CD[c]?.prestige ? '&p=1' : ''}">Check this armor</a></div><div class="lv"><div class="mw-slots mw-hotbar">${cells.join('')}</div></div></div>`;
  }

  /* ================= classes ================= */
  /* Per-class stats: the totals from perClass, the rest straight from the raw Walls3 keys ("enderman_wither_damage").
     Only the stats the API has for this player are shown. Time played is in minutes. */
  function classStats(c, d) {
    const lc = c.toLowerCase(), r = MW?.raw || {}, pc = d?.pc || {};
    const g = k => { const v = r[lc + '_' + k]; return typeof v === 'number' ? v : null; }, has = v => v != null;
    const hrs = m => m >= 6000 ? n0(m / 60) + 'h' : `${Math.floor(m / 60)}h ${Math.round(m % 60)}m`;
    const km = v => v >= 10000 ? (v / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' km' : n0(v) + ' m';
    const rt = (a, b) => has(a) && (a || b) ? ratio(a || 0, b || 0) : null;
    const fired = g('arrows_fired'), hit = g('arrows_hit');
    const groups = [
      ['Games', [['Wins', pc.wins], ['Losses', pc.losses], ['W/L', rt(pc.wins, pc.losses), '', goodCls('wlr', (pc.wins || 0) / (pc.losses || 1))], ['Games played', pc.games_played], ['Time played', has(g('time_played')) ? hrs(g('time_played')) : null]]],
      ['Combat', [['Kills', pc.kills], ['Deaths', pc.deaths], ['K/D', rt(pc.kills, pc.deaths)], ['Assists', pc.assists]]],
      ['Finals', [['Final kills', pc.final_kills], ['Final deaths', pc.final_deaths], ['FKDR', rt(pc.final_kills, pc.final_deaths), '', goodCls('fkdr', (pc.final_kills || 0) / (pc.final_deaths || 1))], ['Final assists', pc.final_assists]]],
      ['Wither and walls', [['Wither damage', g('wither_damage')], ['Defender kills', g('defender_kills')], ['Arrow accuracy', fired ? (hit || 0) / fired * 100 : null, fired ? `${n0(hit)} of ${n0(fired)}` : ''], ['Health healed', g('amount_healed')]]],
      ['Around the map', [['Blocks placed', g('blocks_placed')], ['Blocks broken', g('blocks_broken')], ['Treasures found', g('treasures_found')], ['Distance walked', has(g('meters_walked')) ? km(g('meters_walked')) : null]]]
    ];
    const cell = ([l, v, sub, tone]) => `<div><span>${l}</span><b${/^(Losses|Deaths|Final deaths)$/.test(l) ? ' class="mw-bad"' : tone ? ` class="${tone}"` : ''}>${typeof v === 'number' ? (l === 'Arrow accuracy' ? v.toFixed(1) + '%' : n0(v)) : esc(v)}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
    // the groups side by side (Games, Combat, Finals, Wither and walls), each a small grid of cells
    const html = groups.map(([h, rows]) => { const ok = rows.filter(x => has(x[1])); return ok.length ? `<section class="mw-cs-g" style="--n:${ok.length}"><h3>${h}</h3><div class="mw-cstats">${ok.map(cell).join('')}</div></section>` : ''; }).join('');
    return html ? `<div class="mw-cs-row">${html}</div>` : '<p class="mw-muted">No stats on this class yet.</p>';
  }
  function renderClasses() {
    $('#v-classes').classList.toggle('home', home); $('#mw-port').hidden = !home;
    if (home) { renderPort(); return; }
    /* Rail badge: the prestige as a pill in its colour (PIV), or before the first prestige the Kit upgrade level (IV). */
    $('#cl-rail').innerHTML = CLASSES.map(c => { const d = CD[c], pr = d?.prestige ?? 0, nx = pr < 5 ? MW_PRESTIGE[pr + 1] : null, kit = d?.lv?.kit;
      const upg = d?.lv ? Object.entries(F.slots).reduce((a, [kk, v]) => [a[0] + Math.min(v.max, d.lv[kk] || 1), a[1] + v.max], [0, 0]) : null;
      const pct = !d ? 0 : !nx ? 100 : !pr && upg ? upg[0] / upg[1] * 100 : Math.min(100, (d.cp || 0) / nx.cp * 100);
      const badge = !d ? '' : pr ? prPill(pr, ' mw-cr-p') : `<span class="mw-cr-p" title="${kit ? `Kit ${ROM[kit]}` : 'Kit level unknown'}">${kit ? ROM[kit] : '–'}</span>`;
      return `<button type="button" class="mw-cr${d && pr ? ` pr pr-${Math.min(5, pr)}` : ''}${d && pr >= 5 ? ' maxed' : ''}" data-c="${c}" style="--p:${pct.toFixed(1)}%" ${c === selCls ? 'aria-current="true"' : ''} title="${d ? `${c} · ${pr ? `Prestige ${ROM[pr]}` : kit ? `Kit ${ROM[kit]}` : 'No prestige'}${nx ? ` · ${n0(d.cp)} / ${n0(nx.cp)} class points to Prestige ${ROM[pr + 1]}` : ' · maxed'}` : c}">${face(equipped(c))}<span class="nm">${c}</span>${badge}</button>`; }).join('');
    const c = selCls, k = MW_KIT[c] || {}, d = CD[c], p = d?.prestige ?? 0, next = p < 5 ? p + 1 : null, nx = next && MW_PRESTIGE[next];
    const SI = (typeof MW_SKILL_INFO === 'object' && MW_SKILL_INFO[c]) || {};   // ability/upgrade descriptions (mw-classes.js)
    const coins = MW?.stats?.coins ?? null, eq = equipped(c);
    const skill = (key, name, desc) => { const sl = F.slots[key], lv = d?.lv?.[key]; return `<div class="mw-skill"><div><small>${sl.label}</small><b>${esc(name || (key === 'kit' ? `${c} kit` : 'Not added yet'))}</b></div>
      <div class="lv">${lv == null ? '' : lv >= sl.max ? '<span class="mw-badge ok">Maxed</span>' : `<span class="mw-num">${ROM[lv] || lv} / ${ROM[sl.max]}</span>`}${upgradeSlots(c, key, name)}</div>${desc ? `<p class="mw-muted">${esc(desc)}</p>` : ''}</div>`; };
    // One requirement: label with a tick once met, have / want on the right, a slim bar, and what's left when not met
    const need = (label, have, want, fmtv = n0, left = v => fmtv(v) + ' to go') => { const pct = have == null ? 0 : Math.min(100, have / want * 100), ok = have != null && have >= want;
      return `<div class="mw-need${ok ? ' ok' : ''}"><div class="row"><span>${ok ? '<span class="mw-tick" aria-label="requirement met">✓</span>' : '<span class="mw-dot" aria-hidden="true"></span>'}${label}</span><span>${have == null ? '—' : fmtv(have)} / ${fmtv(want)}</span></div><div class="mw-bar"><i style="width:${pct.toFixed(1)}%"></i></div>${ok ? '' : `<small>${have == null ? 'Not available' : left(want - have)}</small>`}</div>`; };
    const stat = (l, v) => `<div>${l}<b>${v}</b></div>`, pc = d?.pc || {};
    // Prestige I also needs every skill maxed (Kit, Ability, both passives, Gathering; the Ender Chest doesn't count)
    const skillsMaxed = !!d?.lv && Object.entries(F.slots).every(([kk, v]) => (d.lv[kk] || 0) >= v.max);
    const canPr = !!(nx && d && (d.cp || 0) >= nx.cp && (coins ?? 0) >= nx.coins && (p > 0 || skillsMaxed));
    // Requirements for the next prestige: class points and coins, plus every upgrade maxed for Prestige I
    const upMaxed = d?.lv ? Object.entries(F.slots).filter(([kk, v]) => (d.lv[kk] || 0) >= v.max).length : null, upTotal = Object.keys(F.slots).length;
    const reqList = !nx || !d ? [] : [['<span class="mw-cp">Class points</span>', d.cp ?? null, nx.cp, n0], ['<span class="mw-coin">Coins</span>', coins, nx.coins, kShort, v => kShort(v) + ' more coins'],
      ...(p === 0 ? [['Upgrades maxed', upMaxed, upTotal, String, v => `${v} upgrade${v === 1 ? '' : 's'} still to max`]] : [])];
    const reqs = reqList.map(r => need(...r)), reqMet = reqList.filter(r => r[1] != null && r[1] >= r[2]).length;
    const tg = tagOf(c), tagName = MW_TAG_ABBR[c] || c.slice(0, 3).toUpperCase(), tagOk = t => d && p >= 4 && d.cp != null && d.cp >= t[1], tagCur = tg?.t || MW_TAGS[0];
    $('#cl-main').innerHTML = `
      <div class="mw-panel mw-chead"><button type="button" class="mw-back" data-go="home" aria-label="Back to the collection" title="Back to the collection (Esc)"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>${face(eq)}<div class="grow"><h2>${icon(c)}${c}</h2><div class="mw-sub"><span class="mw-badge mw-type-${(k.type || 'class').toLowerCase()}">${k.type || 'Class'}</span>${d ? `${p ? prPill(p, ' mw-prs-lg') : '<span>No prestige</span>'}${tagHtml(c)}${classLevel(d.lv) ? `<span title="${esc(levelTitle(d.lv, c))}">Upgrades <span class="mw-uplv${classLevel(d.lv) >= 5 ? ' max' : ''}">${lvLabel(classLevel(d.lv))}</span></span>` : ''}` : '<span>Look up a player to see their upgrades</span>'}</div></div>
        ${d ? `<div class="mw-mini">${stat('FKDR', good('fkdr', pc.final_kills, pc.final_deaths))}${stat('WLR', good('wlr', pc.wins, pc.losses))}${stat('Class points', `<span class="mw-cp">${n0(d.cp)}</span>`)}${stat('Wins', n0(pc.wins))}${stat('Games', n0(pc.games_played))}</div>` : ''}
        <button class="settings-btn" type="button" data-go="skins">View skins in 3D</button></div>
      <div class="mw-panel"><div class="mw-panel-bar"><h2>Kit &amp; upgrades</h2>${d ? '' : '<span class="mw-muted">Not loaded</span>'}</div>
        ${skill('kit', '', SI.kit && SI.kit.desc)}${skill('ability', k.ability, SI.ability && SI.ability.desc)}${skill('p1', k.p1, SI.p1 && SI.p1.desc)}${skill('p2', k.p2, SI.p2 && SI.p2.desc)}${skill('gt', k.gt, SI.gt && SI.gt.desc)}${ecRow(c)}${energyRows(c)}${kitRow(c)}</div>
      <div class="mw-col">
      <div class="mw-panel mw-prest"><div class="mw-panel-bar"><h2>Prestige progress</h2>${d ? (p ? prPill(p, ' mw-prs-lg') : '<span class="mw-badge">No prestige yet</span>') : ''}</div>
        <div class="mw-steps">${[1, 2, 3, 4, 5].map(i => `${i > 1 ? `<i class="mw-l${i}${i <= p ? ' done' : ''}"></i>` : ''}<span class="mw-step mw-l${i} ${i <= p ? 'done' : i === next ? 'next' + (canPr ? ' can' : '') : ''}"${i === next && canPr ? ' title="Ready to buy"' : ''}>${ROM[i]}</span>`).join('')}</div>
        ${nx && d ? `<div class="mw-next${canPr ? ' ready' : ''}"><div class="mw-next-h"><span>Next: Prestige ${ROM[next]}</span>${canPr ? '<span class="mw-ready">Ready to buy</span>' : `<span class="mw-muted">${reqMet} of ${reqs.length} met</span>`}</div>${reqs.join('')}</div>`
          : d ? '<p class="mw-muted">Every prestige unlocked on this class.</p>' : '<p class="mw-muted">Look up a player to see their progress. Requirements by prestige:</p>'}
        <ul class="mw-perks">${[1, 2, 3, 4, 5].map(i => `<li class="mw-l${i}${d && i <= p ? ' done' : d && i === next ? ' next' : ''}"><span class="n">${d && i <= p ? '✓' : ROM[i]}</span><span class="pk"><small>Prestige ${ROM[i]}</small>${MW_PRESTIGE[i].perk}</span><span class="cost"><span class="mw-coin">${kShort(MW_PRESTIGE[i].coins)}</span><span class="mw-cp">${n0(MW_PRESTIGE[i].cp)} CP</span></span></li>`).join('')}</ul>
        <div class="mw-master">${face(BY[c].find(s => kindOf(s) === 'comp') || BY[c].find(s => kindOf(s) === 'p5') || eq)}<div><b style="font-weight:500">Master Skin</b><div class="mw-muted" style="font-size:12.5px">Unlocked with Prestige V ${p >= 5 ? '(unlocked)' : ''}</div></div></div></div>
      </div>
      ${d ? `<div class="mw-panel mw-cstats-panel"><div class="mw-panel-bar"><h2>Class stats</h2><span class="mw-muted">${esc(c)} only</span></div>${classStats(c, d)}</div>` : ''}
      <div class="mw-panel mw-tags"><h2>Class tag</h2><span class="mw-tag-prev${tagCur[3] === 'CHROMA' ? ' chroma' : ''}" style="color:${MCC[tagCur[3]] || 'var(--mc-gray)'}">[${tagName}] ${esc(player?.username || 'Player')}</span>
        <div class="mw-sw" role="group" aria-label="Class tag colours">${MW_TAGS.map((t, ti) => { const ok = tagOk(t), cur = tg && t === tagCur;
          return `<i data-ti="${ti}" role="button" tabindex="0" aria-pressed="${!!cur}" class="${t[2] === 'chroma' ? 'chroma' : t[2] === 'custom' ? 'custom' : ''}${ok ? '' : ' lock'}${cur ? ' cur' : ''}" style="${t[2].startsWith('#') ? 'background:' + t[2] : ''}" title="${t[0]} · ${n0(t[1])} class points${cur ? (tg.chosen ? ' · selected' : ' · best unlocked') : ok ? ' · unlocked' : ' · locked'}"></i>`; }).join('')}</div>
        <div class="mw-tag-info"><span class="mw-tag-cap" aria-live="polite">${tagCap(null)}</span><span class="mw-muted">Tags unlock at Prestige IV and colours with class points. Click any colour to preview it, locked ones too.</span></div></div>
      ${DEBUG ? `<div class="mw-debug mw-panel"><b>Debug:</b> keys on classes.${c.toLowerCase()} and the raw object<pre>${esc(JSON.stringify({ classObj: d?.raw, rawKeys: Object.keys(MW?.raw || {}).filter(x => x.includes(c.toLowerCase())), resolved: d && { prestige: d.prestige, cp: d.cp, lv: d.lv } }, null, 1))}</pre></div>` : ''}`;
  }
  $('#cl-rail').addEventListener('click', e => { const b = e.target.closest('.mw-cr'); if (b) show('classes', b.dataset.c); });
  /* Class tag caption: which colour the preview shows. ti = a MW_TAGS index, or null for the class's own tag.
     Locked colours can be previewed too; the caption says what unlocks them. */
  const tagCap = ti => {
    const c = selCls, d = CD[c], p = d?.prestige ?? 0, tg = tagOf(c), cur = tg?.t || null, t = ti == null ? cur : MW_TAGS[ti];
    if (!t) return d ? 'No class tag yet: tags unlock at Prestige IV.' : 'Look up a player to see their class tag.';
    if (t === cur) return `<b>${tg.chosen ? 'Selected' : 'Best unlocked'}:</b> ${t[0]}`;
    if (!d) return `<b>Previewing:</b> ${t[0]} (${n0(t[1])} class points)`;
    if (p >= 4 && (d.cp || 0) >= t[1]) return `<b>Previewing:</b> ${t[0]} (unlocked)`;
    const why = p < 4 ? `needs Prestige IV${t[1] ? ` and ${n0(t[1])} class points (you have ${n0(d.cp || 0)})` : ''}` : `needs ${n0(t[1])} class points, ${n0(t[1] - (d.cp || 0))} to go`;
    return `<b>Previewing:</b> ${t[0]} <span class="mw-lockd">Locked: ${why}</span>`;
  };
  // Class tag: click any colour (locked ones too) to preview the tag in it; the class's own colour keeps its tick
  const previewTag = e => {
    const sw = e.target.closest('.mw-sw i[data-ti]'); if (!sw) return;
    if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); }
    const box = sw.closest('.mw-tags'), t = MW_TAGS[+sw.dataset.ti], prev = box?.querySelector('.mw-tag-prev'); if (!t || !prev) return;
    prev.classList.toggle('chroma', t[3] === 'CHROMA'); prev.style.color = MCC[t[3]] || 'var(--mc-gray)';
    prev.classList.toggle('locked', sw.classList.contains('lock'));
    box.querySelectorAll('.mw-sw i.pv').forEach(x => x.classList.remove('pv')); if (!sw.classList.contains('cur')) sw.classList.add('pv');
    box.querySelector('.mw-tag-cap').innerHTML = tagCap(sw.classList.contains('cur') ? null : +sw.dataset.ti);
  };
  $('#cl-main').addEventListener('click', previewTag);
  $('#cl-main').addEventListener('keydown', previewTag);
  $('#cl-main').addEventListener('click', e => { if (e.target.closest('[data-go="skins"]')) show('skins', selCls); else if (e.target.closest('[data-go="home"]')) goHome(); });

  /* ================= skins (3D) ================= */
  let hover = null, pinned = null, viewer, spin = !calm, pose = 0, token = 0, lastImg = null, leaveT = 0, skCls = selCls, skBuilt = false;
  const current = () => hover || pinned || equipped(skCls);
  const rail = $('#sk-rail'), grid = $('#sk-grid'), stageEl = $('#mw-stage');
  /* Prestige colours for the 3D stage's canvases (the crest, the centre pedestal and its sparks): grey, then the same
     bronze, silver, gold, diamond and pearl as the --pr1..--pr5 CSS colours every other page uses. */
  const RAR = ['#a7adb5', '#e0915a', '#c9cfd8', '#e9b44c', '#5fd3e0', '#e3a6e6'], PEARL = ['#f4c76a', '#eba0d6', '#8ccdf2'];
  const prOf = c => CD[c]?.prestige || 0;
  function renderSkins() {
    skCls = selCls;
    if (!skBuilt || MW !== renderSkins.mw) {
      renderSkins.mw = MW; skBuilt = true;
      // rail row: equipped skin's face | class name over skin name | prestige pill
      rail.innerHTML = CLASSES.map(c => { const e = equipped(c), p = CD[c]?.prestige || 0;
        return `<button type="button" class="mw-sr" data-c="${c}">${face(e)}<span class="nm">${c}</span><small>${esc(e.name)}</small>${p ? prPill(p) : ''}</button>`; }).join('');
      $('#mw-legend').innerHTML = ['legendary', 'comp', 'p3', 'p5', 'buy', 'ach'].map(k => { const s = { cls: '', name: '', ach: k === 'ach' ? 'x' : k === 'legendary' ? 'Legendary x' : '' };
        const ic = k === 'ach' || k === 'legendary' ? kindIcon(s) : (!KICON[KIND[k][1]] ? `<span class="mw-kind mw-pr" data-p="${KIND[k][1]}">${KIND[k][1]}</span>` : `<img class="mw-kind" src="${KICON[KIND[k][1]]}" alt="">`);
        return `<span>${ic}${k === 'p3' ? 'Prestige III' : k === 'p5' ? 'Master (P5)' : KIND[k][0].replace(' skin', '')}</span>`; }).join('');
      $('#mw-title').dataset.c = '';                          // a new player: redraw the tooltip's stats
    }
    ensureCape();
    paintSkins(); centerRail(true);
  }
  /* One wheel notch = exactly one class. The rail no longer scrolls natively, so it can't overshoot. Steps that come
     quicker than 320ms apart (fast scrolling, a held key) are "fast": the skin grid waits until you stop. */
  let lastStep = 0;
  function stepClass(dir, sync) {
    const i = CLASSES.indexOf(skCls), n = Math.max(0, Math.min(CLASSES.length - 1, i + dir)); if (n === i) return false;
    const now = performance.now(), fast = !sync && now - lastStep < 320; lastStep = now;
    goClass(CLASSES[n], fast); window.LitSFX?.tick?.(700 + n * 25, 18); return true;
  }
  function goClass(c, fast) {
    skCls = selCls = c; pinned = hover = null; cancelEmote();
    paintSkins(fast); centerRail(fast); store.set('litstats_mw_class', selCls);
    history.replaceState(null, '', location.search + '#skins/' + selCls);
  }
  function centerRail(instant) {
    const b = $(`.mw-sr[data-c="${skCls}"]`); if (!b) return;
    if (getComputedStyle(rail).flexDirection === 'column') rail.scrollTo({ top: b.offsetTop - rail.clientHeight / 2 + b.offsetHeight / 2, behavior: instant || calm ? 'auto' : 'smooth' });
    else rail.scrollTo({ left: b.offsetLeft - rail.clientWidth / 2 + b.offsetWidth / 2, behavior: instant || calm ? 'auto' : 'smooth' });
  }
  /* Scrolling the class list or the stage switches class: one mouse-wheel notch = one class, a trackpad one class per
     45px (sideways swipes too, over the stage). At either end the page scrolls as normal. */
  let wAcc = 0;
  function wheelStep(e) {
    const px = v => e.deltaMode === 1 ? v * 40 : e.deltaMode === 2 ? v * 400 : v;
    const dy = Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.currentTarget === stageEl ? px(e.deltaX) : px(e.deltaY), dir = Math.sign(dy);
    if (!dir) return;
    const i = CLASSES.indexOf(skCls); if ((dir < 0 && i === 0) || (dir > 0 && i === CLASSES.length - 1)) return;
    e.preventDefault();
    if (Math.abs(dy) >= 50) { wAcc = 0; stepClass(dir); return; }
    wAcc += dy; while (Math.abs(wAcc) >= 45) { if (!stepClass(Math.sign(wAcc))) { wAcc = 0; break; } wAcc -= 45 * Math.sign(wAcc); }
  }
  rail.addEventListener('wheel', e => { if (getComputedStyle(rail).flexDirection === 'column') wheelStep(e); }, { passive: false });   // phone layout scrolls sideways natively
  stageEl.addEventListener('wheel', wheelStep, { passive: false });
  rail.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); stepClass(e.key === 'ArrowDown' ? 1 : -1); $(`.mw-sr[data-c="${skCls}"]`)?.focus({ preventScroll: true }); } });

  function paintSkins(fast) {
    $$('.mw-sr').forEach(b => b.dataset.c === skCls ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    const list = BY[skCls], got = MW ? list.filter(have).length : 0;
    $('#sk-title').textContent = skCls + ' skins'; $('#sk-count').textContent = (MW ? got + ' / ' : '') + list.length;
    clearTimeout(paintSkins.t);
    if (fast) { grid.classList.add('stale'); paintSkins.t = setTimeout(buildGrid, 150); } else buildGrid();
    paintStage(); stageGo();
    // next in line first (the carousel needs them), then the rest of this class
    const i = CLASSES.indexOf(skCls), near = [i + 1, i - 1, i + 2, i - 2].map(k => CLASSES[k]).filter(Boolean).map(equipped);
    warm([...near, ...list]);
  }
  function buildGrid() {
    clearTimeout(paintSkins.t); grid.classList.remove('stale');
    grid.innerHTML = BY[skCls].map(s => { const st = stateOf(s), r = reqOf(s), locked = st === 'locked';
      const sb = st === 'equipped' ? 'Equipped' : locked ? (r.prog || 'Locked') : st === 'owned' ? 'Unlocked' : s.def ? 'Default' : st === 'unknown' ? 'Special' : '';
      return `<button type="button" class="mw-ski" role="gridcell" tabindex="-1" data-k="${esc(s.key)}" data-st="${st}" title="${esc(s.name + (s.def ? '' : ' · ' + r.text))}">${kindIcon(s)}${face(s)}<span class="nm">${esc(s.name)}</span><span class="sb">${esc(sb)}</span>${locked && r.pct != null ? `<span class="mw-bar"><i style="width:${Math.min(100, r.pct).toFixed(1)}%"></i></span>` : ''}</button>`; }).join('');
    markGrid();
  }
  function markGrid() { const k = current().key; $$('.mw-ski').forEach(b => { const on = b.dataset.k === k; b.classList.toggle('on', on); b.tabIndex = on ? 0 : -1; b.setAttribute('aria-selected', on); }); }
  const replay = (el, cls) => { if (calm || !el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  /* The title is an item tooltip, as Minecraft draws one: the class name in its prestige colour with its class tag
     and prestige pips, then the skin (and whether it's yours), the class's stats, and for a locked skin what unlocks
     it. A thin bar along the bottom fills with the class's unlocked skins. The crest top left is the class's emblem. */
  function paintStage() {
    const s = current(), c = s.cls, st = stateOf(s), my = ++token, r = reqOf(s), kd = KIND[kindOf(s)], p = prOf(c);
    stageEl.dataset.st = st;
    const tip = $('#mw-title'), sn = $('#mw-skin-name');
    if (tip.dataset.c !== c) {
      tip.dataset.c = c; tip.dataset.pr = p; tip.style.setProperty('--rar', RAR[p]);
      $('#mw-st-tags').innerHTML = tagHtml(c); $('#mw-st-class').textContent = c;
      const pips = $('#mw-pips'); pips.innerHTML = p ? `${'<i class="on"></i>'.repeat(p)}${'<i></i>'.repeat(5 - p)}<span>${ROM[p]}</span>` : ''; pips.title = p ? 'Prestige ' + ROM[p] : '';
      const list = BY[c], got = MW ? list.filter(have).length : 0, pc = CD[c]?.pc || {};
      $('#mw-tip-stats').innerHTML = MW ? [['Wins', n0(pc.wins)], ['Finals', n0(pc.final_kills)], ['FKDR', pc.final_kills != null ? good('fkdr', pc.final_kills, pc.final_deaths) : '—']].map(([l, v]) => `<span>${l} <b>${v}</b></span>`).join('<em> · </em>') : `${list.length} skins`;
      $('#mw-tip-meter').title = MW ? `${got} of ${list.length} skins unlocked` : '';
      $('#mw-tip-meter').style.width = MW ? (got / list.length * 100).toFixed(1) + '%' : '0';
      const cr = $('#mw-crest'); cr.dataset.pr = p; cr.style.setProperty('--rar', RAR[p]);
      $('#mw-crest-ic').innerHTML = icon(c); $('#mw-crest-num').textContent = p ? ROM[p] : '';
      $('#mw-count').textContent = `${CLASSES.indexOf(c) + 1} / ${CLASSES.length}`;
      replay(tip, 'pop');
    } else if (sn.textContent !== s.name) replay($('#mw-tip-skin'), 'swap');
    sn.textContent = s.name; $('#mw-skin-sub').innerHTML = kindIcon(s) + `<span class="mw-tip-kind">${esc((kd ? kd[0] : 'Special skin').replace(/ skin\b/, ''))}</span>`;
    const bd = $('#mw-badge'); bd.dataset.st = st;
    bd.textContent = st === 'equipped' ? '(equipped)' : st === 'owned' ? '(unlocked)' : st === 'locked' ? '(locked)' : ''; bd.hidden = !bd.textContent;
    // a skin you don't have: how to unlock it, and how far along you are (a bar with the count under it)
    const rq = $('#mw-req'), lore = !s.def && (st === 'locked' || st === 'unknown' || !MW), locked = st === 'locked';
    rq.hidden = !lore; tip.classList.toggle('lore', lore && !!MW);             // with the unlock text showing, the class stats step aside
    rq.innerHTML = !lore ? '' : esc(r.text) + (locked && r.pct != null ? `<span class="mw-tip-bar"><i style="width:${Math.min(100, r.pct).toFixed(1)}%"></i></span>` : '')
      + (locked && r.prog ? `<span class="mw-tip-prog">${esc(r.prog)}</span>` : '');
    markGrid();
    if (!viewer) return;
    const apply = t => { if (my !== token) return; $('#mw-canvas').hidden = false; $('#mw-note').hidden = true;
      if (t.img !== lastImg) { lastImg = t.img; viewer.loadSkin(t.img, { model: t.model || 'auto-detect' }); }
      if (!ST.ctor && viewer.skinTexture) { ST.ctor = viewer.skinTexture.constructor; ST.figs.forEach(f => f.c >= 0 && dress(f)); }
      const fresh = ST.mCls !== c; ST.mCls = c; ST.holo = st === 'locked';
      if (fresh && M && Math.abs(M.p) < .05) { M.spawn = 0; burst(); }                     // appearing in place (first load): pop in
      stageEl.dataset.model = t.model || ''; stageEl.dataset.ready = s.key; };              // cached, already-decoded image: no network
    const hit = TEXI.get(s.key); if (hit) return apply(hit);
    loadTex(s).then(apply).catch(() => { if (my === token) { $('#mw-canvas').hidden = true; $('#mw-note').hidden = false; } });
  }

  /* ---------------- the stage: one 3D scene ----------------
     The current class stands on the lit pedestal in front; its neighbours wait on pedestals further back, in the
     shade, turned toward the centre. They are all in skinview3d's one scene (one WebGL canvas, one camera, one light),
     and the floor and pedestals (a 2D canvas behind it) are drawn by projecting the same 3D points, so feet always
     land on the pedestal tops, at any stage size.
     Positions are slots: 0 centre, -1 and +1 the neighbours, further out is off stage. On a class change each class
     keeps where it is on screen and gets a new slot; every frame each figure moves toward its slot, hopping from
     pedestal to pedestal. Scrolling fast only retargets them: nothing restarts and no one blinks out. */
  const FLOOR = -16, PED_H = 3.2, PED_R = 12, CAM = { fov: 38, zoom: .56, deg: 15, ty: 2.5 };
  const ST = { on: false, cur: -1, figs: [], W: 0, H: 0, X: 30, Z: 40, Xo: 90, Zo: 62, d: 90, solo: false, hot: -1, pr: 0, rar: RAR[0], mCls: '', holo: false, ctor: null, mb: null };
  let M = null;                                                        // the centre figure: skinview3d's own player (cape, poses, emotes)
  const yawAt = p => -Math.max(-1, Math.min(1, p)) * .55;             // side figures face the centre
  const wrapYaw = y => Math.atan2(Math.sin(y), Math.cos(y));
  function slotXZ(p) {
    const a = Math.abs(p), s = Math.sign(p);
    if (a <= 1) return [s * a * ST.X, -a * ST.Z];
    const f = Math.min(1, (a - 1) / 1.25); return [s * (ST.X + f * (ST.Xo - ST.X)), -(ST.Z + f * (ST.Zo - ST.Z))];
  }
  let V3 = null;
  const P = (x, y, z) => { V3 ||= viewer.camera.position.clone(); V3.set(x, y, z).project(viewer.camera); return [(V3.x + 1) * ST.W / 2, (1 - V3.y) * ST.H / 2]; };
  const ell = (x, y, z, r) => { const [l] = P(x - r, y, z), [rr] = P(x + r, y, z), [, f] = P(x, y, z + r), [, b] = P(x, y, z - r); return { cx: (l + rr) / 2, cy: (f + b) / 2, rx: Math.abs(rr - l) / 2, ry: Math.abs(f - b) / 2 }; };
  function boxAt(p) {                                                  // a figure standing in slot p, as a box on screen
    const [x, z] = slotXZ(p); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const dx of [-9, 9]) for (const dy of [FLOOR, 17]) for (const dz of [-6, 6]) { const [sx, sy] = P(x + dx, dy, z + dz); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  /* A fixed camera, a little above and looking slightly down. Framed for the stage it's in: the centre figure as big
     as fits between the tooltip and the bottom fifth (left for the pedestal and some floor), with the neighbours just
     clear of it, inside the arrows, and their nametags clear of the tooltip. A smaller stage zooms out until all of
     that fits. */
  function aim() {
    const cam = viewer.camera, a = CAM.deg * Math.PI / 180, W = ST.W, H = ST.H;
    const place = () => { const d = ST.d = 4.5 + 16.5 / Math.tan(CAM.fov * Math.PI / 360) / CAM.zoom;
      viewer.controls.target.set(0, CAM.ty, 0); cam.position.set(0, CAM.ty + Math.sin(a) * d, Math.cos(a) * d); cam.lookAt(0, CAM.ty, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
    const tip = $('#mw-title'), lore = $('#mw-req'), tipB = tip.offsetTop + tip.offsetHeight - (lore.hidden ? 0 : lore.offsetHeight + 8), tipR = W / 2 + Math.min(230, (W - 300) / 2);
    const b0 = Math.max(tipB + 16, Math.min(H * .3, 100)), b1 = H * .8;
    for (let z = .76; z > .43; z -= .02) {
      CAM.zoom = z; CAM.ty = 0; place();
      let h = P(0, 17, 0)[1], f = P(0, -16.5, 0)[1];
      CAM.ty = ((h + f) / 2 - (b0 + b1) / 2) / ((f - h) / 33.5) * -1; place();     // look lower to raise the figure into the band (or higher to drop it)
      h = P(0, 17, 0)[1]; f = P(0, -16.5, 0)[1];
      if (f - h > b1 - b0) continue;
      if (ST.solo) break;
      const mainR = P(11, 0, 0)[0]; let fit = false;
      for (let X = 22; X <= 60 && !fit; X++) {
        const [hx, hy] = P(X, 17, -ST.Z), inner = P(X - 10, 0, -ST.Z)[0], outer = P(X + 10, 0, -ST.Z)[0];
        if (inner < mainR + 12) continue;                                              // still overlapping the centre figure
        if (outer > W - 62) break;                                                     // into the arrow
        if (hx - 75 < tipR + 6 && hy - 30 < tipB + 4) continue;                        // its nametag would run into the tooltip
        ST.X = X; fit = true;
      }
      if (fit) break;
    }
    viewer.controls.update();
  }

  /* The side figures' skins. skinview3d prepares a skin before drawing it (a 64x32 skin gets its left arm and leg
     mirrored in; a skin with no transparency has its outer layer cleared); this does the same, so a class looks the
     same beside the stage as in the middle of it. */
  function skinCanvas(img) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, legacy = w === 2 * h;
    if (!w || (w !== h && !legacy)) return null;
    const c = Object.assign(document.createElement('canvas'), { width: w, height: w }), g = c.getContext('2d', { willReadFrequently: true }), u = w / 64;
    if (legacy) {
      g.drawImage(img, 0, 0, w, w / 2); g.save(); g.scale(-1, 1);
      const m = (sx, sy, sw, sh, dx, dy) => g.drawImage(c, sx * u, sy * u, sw * u, sh * u, -dx * u, dy * u, -sw * u, sh * u);
      m(4, 16, 4, 4, 20, 48); m(8, 16, 4, 4, 24, 48); m(0, 20, 4, 12, 24, 52); m(4, 20, 4, 12, 20, 52); m(8, 20, 4, 12, 16, 52); m(12, 20, 4, 12, 28, 52);
      m(44, 16, 4, 4, 36, 48); m(48, 16, 4, 4, 40, 48); m(40, 20, 4, 12, 40, 52); m(44, 20, 4, 12, 36, 52); m(48, 20, 4, 12, 32, 52); m(52, 20, 4, 12, 44, 52);
      g.restore();
    } else g.drawImage(img, 0, 0, w, w);
    const d = g.getImageData(0, 0, w, legacy ? w / 2 : w).data; let see = false; for (let i = 3; i < d.length; i += 4) if (d[i] !== 255) { see = true; break; }
    if (!see) {
      const clr = (x, y, cw, ch) => g.clearRect(x * u, y * u, cw * u, ch * u);
      [[40, 0, 8, 8], [48, 0, 8, 8], [32, 8, 8, 8], [40, 8, 8, 8], [48, 8, 8, 8], [56, 8, 8, 8]].forEach(a => clr(...a));
      if (!legacy) [[4, 32, 4, 4], [8, 32, 4, 4], [0, 36, 4, 12], [4, 36, 4, 12], [8, 36, 4, 12], [12, 36, 4, 12], [20, 32, 8, 4], [28, 32, 8, 4], [16, 36, 4, 12], [20, 36, 8, 12], [28, 36, 4, 12], [32, 36, 8, 12],
        [44, 32, 4, 4], [48, 32, 4, 4], [40, 36, 4, 12], [44, 36, 4, 12], [48, 36, 4, 12], [52, 36, 12, 12], [4, 48, 4, 4], [8, 48, 4, 4], [0, 52, 4, 12], [4, 52, 4, 12], [8, 52, 4, 12], [12, 52, 4, 12],
        [52, 48, 4, 4], [56, 48, 4, 4], [48, 52, 4, 12], [52, 52, 4, 12], [56, 52, 4, 12], [60, 52, 4, 12]].forEach(a => clr(...a));
    }
    return c;
  }
  const STEX = new Map();                                              // skin key -> { tex, model } for the side figures
  function texFor(s) {
    if (STEX.has(s.key)) return STEX.get(s.key);
    const t = TEXI.get(s.key); if (!t || !ST.ctor) return null;
    const cv = skinCanvas(t.img); if (!cv) return null;
    const tex = new ST.ctor(cv); tex.magFilter = tex.minFilter = 1003; tex.needsUpdate = true;    // 1003: nearest, crisp pixels
    const r = { tex, model: t.model || 'default' }; STEX.set(s.key, r); return r;
  }
  const mats = o => { const k = o.skin; return [k.layer1Material, k.layer1MaterialBiased, k.layer2Material, k.layer2MaterialBiased].filter(Boolean); };
  function newFig() {
    const o = new skinview3d.PlayerObject(), w = new viewer.playerWrapper.constructor();
    o.cape.visible = o.elytra.visible = o.ears.visible = false; w.add(o); w.visible = false; viewer.scene.add(w);
    const f = { o, w, c: -1, key: '', want: '', p: 0, t: 0, v: 0, yaw: 0, ph: Math.random() * 6, k: .5, m: mats(o) }; ST.figs.push(f); return f;
  }
  function dress(f) {                                                  // the class's equipped skin; hidden until its texture is ready
    const s = equipped(CLASSES[f.c]); f.want = s.key; if (f.key === s.key) return;
    const r = texFor(s);
    if (!r) { loadTex(s).then(() => { if (f.want === s.key) dress(f); }).catch(() => {}); return; }
    f.key = s.key; f.o.skin.map = r.tex; f.o.skin.modelType = r.model; f.o.skin.visible = true;
  }
  function stageGo() {
    if (!ST.on) return;
    const b = CLASSES.indexOf(skCls), a = ST.cur, d = b - a;
    ST.pr = prOf(skCls); ST.rar = RAR[ST.pr]; stageEl.style.setProperty('--rar', ST.rar);
    if (a !== b) {
      ST.cur = b;
      const now = performance.now(), fast = now - (ST.at || 0) < 320; ST.at = now;   // steps in quick succession (a scroll wheel)
      const first = a < 0, jump = !first && Math.abs(d) > 2, dir = Math.sign(d) || 1, seen = new Map();
      for (const f of [M, ...ST.figs]) if (f.c >= 0) seen.set(f.c, { p: f.p, yaw: wrapYaw(f.yaw), ph: f.ph });
      const want = [b - 1, b + 1].filter(c => c >= 0 && c < CLASSES.length);
      // a class that wasn't on screen comes in from off stage on its own side (the new centre one from where we're heading)
      const ent = t => first ? { p: t, yaw: yawAt(t) } : { p: (t || dir) * 2.25, yaw: yawAt(t || dir) };
      const take = (f, c, t, s) => { Object.assign(f, s || ent(t)); f.c = c; f.t = t; f.leave = false; f.rush = 1; };
      take(M, b, 0, !jump && seen.get(b));
      for (const f of ST.figs) f.c = -1;
      const pool = [...ST.figs], fig = () => pool.shift() || (ST.figs.length < 9 ? newFig() : null);
      for (const c of want) { const f = fig(); if (f) { take(f, c, c - b, !jump && seen.get(c)); dress(f); } }
      // the rest walk off the side they're on; scrolling fast, they hurry, and only the three nearest the middle stay
      // in the crowd (the ones further out are nearly off stage already)
      const go = [...seen].filter(([c, s]) => c !== b && !want.includes(c) && (jump || Math.abs(s.p) < 2.2)).sort((x, y) => Math.abs(x[1].p) - Math.abs(y[1].p));
      for (const [c, s] of fast ? go.slice(0, 3) : go) {
        const f = fig(); if (!f) continue;
        Object.assign(f, s); f.c = c; f.t = Math.sign(c - b) * 2.25; f.leave = true; f.rush = fast ? 3 : 1; dress(f);
      }
      if (emote) cancelEmote();
    } else ST.figs.forEach(f => f.c >= 0 && dress(f));               // same class: a new player may have other skins on
    sideButtons(); drawFloor();
  }
  /* Clickable areas over the two neighbours (real buttons, so they take focus and hover), each with a nametag above
     the head as Minecraft draws one. */
  function sideButtons() {
    const i = ST.cur;
    [['#mw-prev', i - 1, -1], ['#mw-next', i + 1, 1]].forEach(([sel, c, p]) => {
      const el = $(sel), ok = c >= 0 && c < CLASSES.length && !ST.solo && ST.W > 0; el.hidden = !ok; if (!ok) return;
      const n = CLASSES[c], r = boxAt(p);
      Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
      el.dataset.c = n; el.setAttribute('aria-label', 'Go to ' + n); el.firstElementChild.innerHTML = tagHtml(n) + esc(n);
      if (el.matches(':hover')) ST.hot = c;
    });
    $('#mw-nav-prev').hidden = i <= 0; $('#mw-nav-next').hidden = i >= CLASSES.length - 1;
  }
  function layout() {
    if (!viewer) return;
    const W = stageEl.clientWidth, H = stageEl.clientHeight; if (!W || !H) return;
    ST.W = W; ST.H = H; ST.solo = W < 560 || W / H < .9; viewer.setSize(W, H); aim();
    ST.Xo = (ST.d + ST.Zo) * Math.tan(CAM.fov * Math.PI / 360) * W / H + 30;      // off stage: just past the edge
    for (const c of [$('#mw-floor'), $('#mw-fxb'), $('#mw-fx')]) { c.width = Math.round(W * dpr()); c.height = Math.round(H * dpr()); }
    ST.mb = boxAt(0);
    const [hx, hy] = P(0, FLOOR - PED_H / 2, PED_R); Object.assign($('#mw-holo').style, { left: hx + 'px', top: hy + 'px' });   // LOCKED, on the pedestal's front
    sideButtons(); drawFloor();
  }

  /* Floor and pedestals, behind the 3D canvas: a block grid (one line per block) fading out with distance, a pool
     of light in the class's colour, and three stone pedestals, the centre one rimmed in that colour. Redrawn only on
     a resize, a class change or a neighbour hover. */
  function drawFloor() {
    if (!ST.W) return;
    const cv = $('#mw-floor'), g = cv.getContext('2d'), r = dpr(), W = ST.W, H = ST.H, GY = FLOOR - PED_H, ink = getComputedStyle(stageEl).color;
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
    g.lineWidth = 1; g.strokeStyle = ink;
    const fade = (x, z) => { const u = x / 100, v = (z + 16) / 66; return Math.max(0, 1 - Math.sqrt(u * u + v * v)); };
    const line = (x0, z0, x1, z1) => { const n = 26; for (let i = 0; i < n; i++) {
      const xa = x0 + (x1 - x0) * i / n, za = z0 + (z1 - z0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n, zb = z0 + (z1 - z0) * (i + 1) / n, a = fade((xa + xb) / 2, (za + zb) / 2);
      if (a <= 0) continue; const [sx, sy] = P(xa, GY, za), [ex, ey] = P(xb, GY, zb); g.globalAlpha = a * a * .2; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke(); } };
    for (let k = -7; k <= 6; k++) line(8 + k * 16, 48, 8 + k * 16, -104);
    for (let j = 2; j >= -7; j--) line(-124, 8 + j * 16, 124, 8 + j * 16);
    g.globalAlpha = 1;
    const pool = ell(0, GY, -4, PED_R * 3);
    g.save(); g.translate(pool.cx, pool.cy); g.scale(1, pool.ry / pool.rx);
    const pg = g.createRadialGradient(0, 0, 0, 0, 0, pool.rx); pg.addColorStop(0, rgba(ST.rar, .26)); pg.addColorStop(1, rgba(ST.rar, 0));
    g.fillStyle = pg; g.beginPath(); g.arc(0, 0, pool.rx, 0, 7); g.fill(); g.restore();
    const i = ST.cur;
    if (!ST.solo) [[-1, i - 1], [1, i + 1]].forEach(([p, c]) => { if (c >= 0 && c < CLASSES.length) pedestal(g, ...slotXZ(p), null, ST.hot === c); });
    pedestal(g, 0, 0, ST.rar, false);
  }
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  function pedestal(g, x, z, glow, lit) {
    const top = ell(x, FLOOR, z, PED_R), bot = ell(x, FLOOR - PED_H, z, PED_R), sh = ell(x, FLOOR - PED_H, z, PED_R * 1.5);
    g.save(); g.translate(sh.cx, sh.cy); g.scale(1, sh.ry / sh.rx);                 // contact shadow on the floor
    const s = g.createRadialGradient(0, 0, 0, 0, 0, sh.rx); s.addColorStop(0, 'rgba(0,0,0,.5)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s; g.beginPath(); g.arc(0, 0, sh.rx, 0, 7); g.fill(); g.restore();
    // the side: the front halves of the top and bottom rims, joined up
    g.beginPath(); g.ellipse(top.cx, top.cy, top.rx, top.ry, 0, 0, Math.PI); g.lineTo(bot.cx - bot.rx, bot.cy); g.ellipse(bot.cx, bot.cy, bot.rx, bot.ry, 0, Math.PI, 0, true); g.closePath();
    const sg = g.createLinearGradient(top.cx - top.rx, 0, top.cx + top.rx, 0);
    sg.addColorStop(0, '#120d0c'); sg.addColorStop(.42, lit ? '#3a302b' : '#2b231f'); sg.addColorStop(1, '#100c0b');
    g.fillStyle = sg; g.fill();
    if (glow) { g.globalAlpha = .55; g.strokeStyle = glow; g.lineWidth = 1; g.beginPath(); g.ellipse(bot.cx, (top.cy + bot.cy) / 2, (top.rx + bot.rx) / 2, (top.ry + bot.ry) / 2, 0, .1, Math.PI - .1); g.stroke(); g.globalAlpha = 1; }
    // the top, lit from above
    g.save(); g.translate(top.cx, top.cy); g.scale(1, top.ry / top.rx);
    const tg = g.createRadialGradient(0, -top.rx * .2, 0, 0, 0, top.rx); tg.addColorStop(0, lit ? '#5a4b43' : glow ? '#4a3e38' : '#3a302b'); tg.addColorStop(1, lit ? '#3a302b' : '#241d1a');
    g.fillStyle = tg; g.beginPath(); g.arc(0, 0, top.rx, 0, 7); g.fill(); g.restore();
    g.beginPath(); g.ellipse(top.cx, top.cy, top.rx, top.ry, 0, 0, 7);
    g.lineWidth = glow ? 2 : 1.2; g.strokeStyle = glow || (lit ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.14)');
    if (glow) { g.shadowColor = glow; g.shadowBlur = 16; } g.stroke(); g.shadowBlur = 0;
    if (glow) { const inr = ell(x, FLOOR, z, PED_R * .72); g.globalAlpha = .35; g.lineWidth = 1; g.beginPath(); g.ellipse(inr.cx, inr.cy, inr.rx, inr.ry, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }

  /* Every frame (run inside skinview3d's own draw, just before it renders) */
  function stageTick(dt, now) {
    for (const f of [M, ...ST.figs]) {
      if (f.c < 0) { if (f.w.visible) f.w.visible = false; continue; }
      const d = f.t - f.p, ad = Math.abs(d), main = f === M;
      if (calm || ad < 1e-3) { f.p = f.t; f.v = 0; }
      else { const st = Math.min(ad, Math.max(2.4, ad * 4.2) * (f.rush || 1) * dt); f.p += Math.sign(d) * st; f.v = Math.sign(d) * st / dt; }
      if (f.leave && f.p === f.t) { f.c = -1; f.w.visible = false; continue; }
      const a = Math.abs(f.p), [x, z] = slotXZ(f.p), moving = Math.abs(f.t - f.p) > .02;
      f.w.position.set(x, calm ? 0 : Math.sin(Math.PI * (a % 1)) * 4.2 / (1 + Math.max(0, Math.abs(f.v) - 4) * .5), z);   // a hop between pedestals (a glide when scrolling fast)
      if (main && !moving) {                                           // the centre one turns on its own, or with your drag
        if (spin && !drag.on && !emote) f.yaw += dt * .9;
        if (!drag.on) { f.yaw += f.flick * dt; f.flick *= Math.exp(-dt * 3); }
      } else f.yaw += (yawAt(f.p) - f.yaw) * (1 - Math.exp(-dt * (main ? 7 : 12)));
      f.w.rotation.y = f.yaw;
      if (main && f.spawn < 1) { f.spawn = Math.min(1, f.spawn + dt / .5); const t = f.spawn - 1; f.w.scale.setScalar(Math.max(.01, 1 + 2.7 * t * t * t + 1.7 * t * t)); }
      // light: the further back, the deeper in the shade; a hovered neighbour steps into the light
      const kT = main ? 1 : Math.max(1 - .52 * Math.min(1, a), ST.hot === f.c ? .92 : 0);
      f.k += (kT - f.k) * (1 - Math.exp(-dt * 9));
      look(f, main && ST.holo, now);
      // limbs: everyone walks while moving; the neighbours breathe and glance back at you
      const walk = calm ? 0 : Math.min(1, Math.abs(f.v) / 2.2), sw = Math.sin(now / 1000 * 12 + f.ph) * .8 * walk, sk = f.o.skin;
      if (!main || (pose === 0 && !emote)) { sk.leftLeg.rotation.x = sw; sk.rightLeg.rotation.x = -sw; sk.leftArm.rotation.x = -sw * .9; sk.rightArm.rotation.x = sw * .9; }
      if (!main) { const br = .03 * Math.cos(now / 1000 * 2 + f.ph); sk.leftArm.rotation.z = .06 + br; sk.rightArm.rotation.z = -.06 - br; sk.head.rotation.y = Math.max(-.5, Math.min(.5, -f.yaw * .6)); }
      if (main) { if (moving) f.was = true; else if (f.was) { f.was = false; burst(); } }
      f.w.visible = main ? ST.mCls === skCls : f.key === f.want && !(ST.solo && Math.abs(f.t) > .5);
    }
  }
  /* Colour and see-through: shade for the neighbours, and a flickering cyan hologram for a locked skin */
  function look(f, holo, now) {
    if (f.holo !== holo) { f.holo = holo; const l2 = [f.o.skin.layer2Material, f.o.skin.layer2MaterialBiased];
      for (const m of f.m) { m.transparent = holo || l2.includes(m); if (!holo) m.opacity = 1; m.needsUpdate = true; } }
    const k = f.k, op = holo ? .74 + .07 * Math.sin(now / 55) - (Math.random() < .03 ? .3 : 0) : 1;
    for (const m of f.m) { m.color.setRGB((holo ? .42 : 1) * k, (holo ? .96 : 1) * k, (holo ? 1.12 : 1) * k); if (holo) m.opacity = op; }
  }

  /* Sparks, in front of the 3D canvas: square motes (Minecraft particles) rising off the centre pedestal in the
     class's colour, more of them the higher the prestige; a ring and a burst when a class lands; at Prestige V a glint
     on the figure now and then. Off with reduced motion. */
  /* Two layers, so the figure hides what's behind it: #mw-fxb sits behind the 3D canvas (the rim, the rings on the
     floor, the hologram beam, sparks further back than the figure) and #mw-fx in front (sparks nearer than it). */
  const FX = { m: [], rings: [], sp: [], acc: 0, holo: 0 }, NEAR = 3;
  function fxDraw(dt, now) {
    const r = dpr(), W = ST.W, H = ST.H, [gb, gf] = ['#mw-fxb', '#mw-fx'].map(s => { const g = $(s).getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); return g; });
    if (!W) return;
    // the hologram fades in once the locked skin is standing in the middle
    const h = ST.holo && M.w.visible && Math.abs(M.p) < .05 ? 1 : 0; FX.holo += (h - FX.holo) * Math.min(1, dt * 7);
    if (FX.holo < .01) FX.holo = h;
    const op = FX.holo.toFixed(2); if (FX.op !== op) { FX.op = op; $('#mw-holo').style.opacity = op; }
    if (FX.holo > .01) beam(gb, gf, calm ? 0 : now, FX.holo);
    if (calm) return;
    const pr = ST.pr, col = ST.rar, pick = () => pr === 5 ? PEARL[Math.floor(Math.random() * 3)] : null, layer = z => z > NEAR ? gf : gb;   // Prestige V: each spark one of the pearl tones
    for (const g of [gb, gf]) g.globalCompositeOperation = 'lighter';
    const e = ell(0, FLOOR, 0, PED_R); gb.globalAlpha = .3 + .18 * Math.sin(now / 420); gb.strokeStyle = col; gb.lineWidth = 2;   // the rim breathes
    gb.beginPath(); gb.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, 7); gb.stroke();
    FX.acc += dt * (3 + pr * 2.2);
    while (FX.acc > 1) { FX.acc--; const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * PED_R * .95;
      FX.m.push({ x: Math.cos(a) * d, y: FLOOR + .3, z: Math.sin(a) * d, vy: 4 + Math.random() * 7, t: 0, life: 1.3 + Math.random() * 1.5, s: 1.5 + Math.random() * 2, w: Math.random() * 6, c: pick() }); }
    FX.m = FX.m.filter(m => (m.t += dt) < m.life);
    for (const m of FX.m) { m.y += m.vy * dt; m.x += Math.sin(m.t * 2 + m.w) * dt * 1.5; const [sx, sy] = P(m.x, m.y, m.z), g = layer(m.z);
      g.globalAlpha = Math.sin(Math.PI * m.t / m.life) * .85; g.fillStyle = m.c || col; g.fillRect(sx - m.s / 2, sy - m.s / 2, m.s, m.s); }
    FX.rings = FX.rings.filter(q => (q.t += dt) < q.d);
    for (const q of FX.rings) { if (q.t < 0) continue; const f = q.t / q.d, e2 = ell(0, FLOOR, 0, q.r0 + (q.r1 - q.r0) * (1 - (1 - f) ** 3));
      gb.globalAlpha = (1 - f) * .9; gb.lineWidth = 2.5 * (1 - f) + .5; gb.beginPath(); gb.ellipse(e2.cx, e2.cy, e2.rx, e2.ry, 0, 0, 7); gb.stroke(); }
    FX.sp = FX.sp.filter(s => (s.t += dt) < s.life);
    for (const s of FX.sp) { s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 34 * dt; const [sx, sy] = P(s.x, s.y, s.z), a = 1 - s.t / s.life, z = s.s * (.5 + a * .5), g = layer(s.z);
      g.globalAlpha = a; g.fillStyle = s.c || col; g.fillRect(sx - z / 2, sy - z / 2, z, z); }
    if (pr === 5 && Math.random() < dt * 3) FX.sp.push({ x: (Math.random() - .5) * 14, y: FLOOR + 4 + Math.random() * 28, z: 4, vx: 0, vy: 3, vz: 0, t: 0, life: .5, s: 3.5, c: '#fff6c8' });
    for (const g of [gb, gf]) { g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  /* The locked-skin hologram: a cyan light column standing on the centre pedestal's top, drawn in the stage's own
     perspective so its foot is the pedestal's rim. The column and its emitter ring go behind the figure (which is
     see-through when locked, so it glows through); faint scanlines cross in front. */
  function beam(gb, gf, now, a) {
    const b = ell(0, FLOOR + .1, 0, PED_R * .86), t = ell(0, FLOOR + 40, 0, PED_R * 1.02), A = rgba('#55ffff', 1).slice(0, -2);
    const shape = g => { g.beginPath(); g.moveTo(b.cx - b.rx, b.cy); g.lineTo(t.cx - t.rx, t.cy); g.ellipse(t.cx, t.cy, t.rx, t.ry, 0, Math.PI, 2 * Math.PI);
      g.lineTo(b.cx + b.rx, b.cy); g.ellipse(b.cx, b.cy, b.rx, b.ry, 0, 0, Math.PI); g.closePath(); };
    const fl = a * (.92 + .08 * Math.sin(now / 90));
    // the column: brightest at its foot, gone by the top
    const lg = gb.createLinearGradient(0, b.cy, 0, t.cy); lg.addColorStop(0, A + (.3 * fl) + ')'); lg.addColorStop(.55, A + (.1 * fl) + ')'); lg.addColorStop(1, A + '0)');
    gb.fillStyle = lg; shape(gb); gb.fill();
    // its two edges, like light catching the sides of a beam
    gb.strokeStyle = lg; gb.lineWidth = 1.5; gb.beginPath(); gb.moveTo(b.cx - b.rx, b.cy); gb.lineTo(t.cx - t.rx, t.cy); gb.moveTo(b.cx + b.rx, b.cy); gb.lineTo(t.cx + t.rx, t.cy); gb.stroke();
    // the emitter: a glowing disc and ring on the pedestal top
    gb.save(); gb.translate(b.cx, b.cy); gb.scale(1, b.ry / b.rx);
    const rg = gb.createRadialGradient(0, 0, 0, 0, 0, b.rx); rg.addColorStop(0, A + (.4 * fl) + ')'); rg.addColorStop(1, A + (.08 * fl) + ')');
    gb.fillStyle = rg; gb.beginPath(); gb.arc(0, 0, b.rx, 0, 7); gb.fill(); gb.restore();
    gb.strokeStyle = A + (.85 * fl) + ')'; gb.lineWidth = 2; gb.shadowColor = '#55ffff'; gb.shadowBlur = 12; gb.beginPath(); gb.ellipse(b.cx, b.cy, b.rx, b.ry, 0, 0, 7); gb.stroke(); gb.shadowBlur = 0;
    // scanlines drifting up through the column (behind and, fainter, in front of the figure)
    const off = (now / 40) % 5;
    for (const [g, k] of [[gb, .16], [gf, .07]]) {
      g.save(); shape(g); g.clip(); g.strokeStyle = A + (k * a) + ')'; g.lineWidth = 1; g.beginPath();
      for (let y = b.cy + b.ry - off; y > t.cy - t.ry; y -= 5) { g.moveTo(t.cx - t.rx - 2, y + .5); g.lineTo(t.cx + t.rx + 2, y + .5); }
      g.stroke(); g.restore();
    }
  }
  function burst(n = 24) {
    if (calm) return;
    FX.rings.push({ t: 0, d: .7, r0: 4, r1: PED_R * 2.6 }, { t: -.12, d: .8, r0: 2, r1: PED_R * 1.5 });
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 8 + Math.random() * 14;
      FX.sp.push({ x: Math.cos(a) * 4, y: FLOOR + 1, z: Math.sin(a) * 4, vx: Math.cos(a) * v, vy: 14 + Math.random() * 16, vz: Math.sin(a) * v, t: 0, life: .55 + Math.random() * .45, s: 2 + Math.random() * 2.5, c: ST.pr === 5 ? PEARL[i % 3] : null }); }
  }

  /* Emotes: click the model (or press Space) for a jump, a wave, a spin or a swing, then back to the chosen pose */
  let emote = null, emoteLast = -1;
  const poseAnim = () => new [skinview3d.IdleAnimation, skinview3d.WalkingAnimation, skinview3d.RunningAnimation][pose]();
  const EMOTES = [
    { d: .8, sfx: 'pop', fn: (o, t) => { const up = Math.sin(Math.PI * Math.min(1, t / .8)), s = o.skin; o.position.y = up * 7; s.leftArm.rotation.z = .1 + up * 2.5; s.rightArm.rotation.z = -.1 - up * 2.5; s.leftLeg.rotation.z = up * .2; s.rightLeg.rotation.z = -up * .2; } },
    { d: 1.7, sfx: 'pop', fn: (o, t) => { const s = o.skin, env = Math.max(0, Math.min(1, t / .25, (1.7 - t) / .3)); s.rightArm.rotation.z = -env * (2.5 + .35 * Math.sin(t * 15)); s.leftArm.rotation.z = .06; s.head.rotation.z = env * .12; } },
    { d: 1, sfx: 'xp', fn: (o, t) => { const f = Math.min(1, t), e = f < .5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2, env = Math.sin(Math.PI * f); o.rotation.y = e * Math.PI * 2; o.position.y = env * 1.5; o.skin.leftArm.rotation.z = env * 1.4; o.skin.rightArm.rotation.z = -env * 1.4; } },
    { d: .7, sfx: 'hit', fn: (o, t) => { const f = Math.min(1, t / .7), s = o.skin, x = f < .3 ? -2.6 * Math.sin(f / .3 * Math.PI / 2) : f < .45 ? -2.6 + 2.3 * (f - .3) / .15 : -.3 * (1 - (f - .45) / .55);
      s.rightArm.rotation.x = x; o.rotation.y = f < .3 ? -.3 * f / .3 : f < .45 ? -.3 + .7 * (f - .3) / .15 : .4 * (1 - (f - .45) / .55); } },
  ];
  function playEmote() {
    if (!viewer || !M || Math.abs(M.p) > .05 || !window.skinview3d?.FunctionAnimation) return;
    let i; do i = Math.floor(Math.random() * EMOTES.length); while (i === emoteLast); emoteLast = i;
    const E = EMOTES[i], an = new skinview3d.FunctionAnimation((o, t) => E.fn(o, t));
    emote = an; viewer.animation = an; window.LitSFX?.play?.(E.sfx);
    clearTimeout(playEmote.t); playEmote.t = setTimeout(() => { if (emote === an) { emote = null; viewer.animation = poseAnim(); } }, E.d * 1000 + 40);
    if (i === 0) setTimeout(() => emote === an && burst(14), 760);
  }
  function cancelEmote() { if (!emote) return; emote = null; clearTimeout(playEmote.t); if (viewer) viewer.animation = poseAnim(); }

  /* Drag the centre figure to turn it (it keeps spinning a little when flicked); a click on it plays an emote */
  const drag = { on: false, id: 0, x: 0, x0: 0, y0: 0, t0: 0, tl: 0, moved: false };
  function initDrag(cv) {
    cv.addEventListener('pointerdown', e => { if (e.button) return; const t = performance.now(); Object.assign(drag, { on: true, id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, t0: t, tl: t, moved: false }); if (M) M.flick = 0; try { cv.setPointerCapture(e.pointerId); } catch {} });
    cv.addEventListener('pointermove', e => {
      if (!drag.on || e.pointerId !== drag.id) return;
      const now = performance.now(), dx = e.clientX - drag.x; drag.x = e.clientX;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) drag.moved = true;
      if (drag.moved && M && Math.abs(M.p) < .05) { M.yaw += dx * .012; M.flick = Math.max(-14, Math.min(14, dx * .012 / Math.max(.008, (now - drag.tl) / 1000))); }
      drag.tl = now;
    });
    const end = e => {
      if (!drag.on || e.pointerId !== drag.id) return; drag.on = false;
      if (M && performance.now() - drag.tl > 90) M.flick = 0;                         // held still before letting go: no spin
      if (drag.moved || e.type !== 'pointerup' || performance.now() - drag.t0 > 450 || !ST.mb) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, b = ST.mb;
      if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) playEmote();
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }

  /* Still renders of a skin for the collection cards. One hidden viewer draws them one at a time and each picture is
     kept as a blob URL. */
  const SNAP = new Map(), SNAPJ = new Map(), PORT_ANG = 0.42;
  let snapV = null, snapJobs = [], snapBusy = false, no3d = false;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
  // look down at the model from a little above (about 14 degrees), keeping the camera's distance
  const camUp = (v, deg = 14) => { const a = deg * Math.PI / 180; v.camera.position.set(0, Math.sin(a), Math.cos(a)); v.adjustCameraDistance?.(); v.controls?.update?.(); };
  async function drawSnap(s, ang) {
    if (no3d) return null;
    const t = TEXI.get(s.key) || await loadTex(s);
    if (!snapV) {
      snapV = new skinview3d.SkinViewer({ canvas: document.createElement('canvas'), width: 220, height: 320, zoom: 0.8, pixelRatio: dpr(), preserveDrawingBuffer: true });
      snapV.renderPaused = true; snapV.fov = 38; snapV.controls.enabled = false; camUp(snapV, 12);
      // a relaxed stance instead of arms pinned to the sides: arms a little out, one leg a touch forward
      const k = snapV.playerObject.skin; k.leftArm.rotation.z = 0.1; k.rightArm.rotation.z = -0.1; k.rightArm.rotation.x = -0.12; k.leftArm.rotation.x = 0.08; k.leftLeg.rotation.x = 0.06; k.rightLeg.rotation.x = -0.06;
    }
    snapV.loadSkin(t.img, { model: t.model || 'auto-detect' });
    snapV.playerWrapper.rotation.y = ang; snapV.playerObject.skin.head.rotation.y = -ang * 0.35;   // the head glances back at you
    snapV.controls.update(); snapV.render();
    // crop to the model, so every still is head-to-feet and can stand on the same floor line
    const c = snapV.canvas, w = c.width, h = c.height, g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const out = Object.assign(document.createElement('canvas'), { width: x1 - x0 + 1, height: y1 - y0 + 1 });
    out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    const blob = await new Promise(res => out.toBlob(res, 'image/png'));
    return blob ? URL.createObjectURL(blob) : null;
  }
  /* A still of skin s turned by ang. One at a time, in order; a failed still isn't kept, so it can retry. */
  function snap(s, ang) {
    const k = s.key + '|' + ang; if (SNAP.has(k)) return Promise.resolve(SNAP.get(k));
    if (!window.skinview3d) return new Promise(r => setTimeout(() => r(snap(s, ang)), 80));   // the 3D library is still loading (deferred script)
    let job = SNAPJ.get(k); if (job) return job.p;
    job = { k, s, ang }; job.p = new Promise(r => { job.done = r; }); SNAPJ.set(k, job);
    snapJobs.push(job); pumpSnaps(); return job.p;
  }
  async function pumpSnaps() {
    if (snapBusy) return; snapBusy = true;
    while (snapJobs.length) { const j = snapJobs.shift(); let u = null; try { u = await drawSnap(j.s, j.ang); } catch (e) {} SNAPJ.delete(j.k); if (u) SNAP.set(j.k, u); j.done(u); }
    snapBusy = false;
  }

  /* ---------------- The collection: the Classes tab's main menu ----------------
     Every class as a card framed in its prestige colour (bronze to pearl), best first, with the player's head, name
     and totals on top and litstats.com in the corner: made to be screenshotted. A card opens the class's page. */
  let portSort = store.get('litstats_mw_port_sort', 'best') === 'az' ? 'az' : 'best';
  function renderPort() {
    const rows = CLASSES.map((c, k) => { const list = BY[c]; return { c, k, e: equipped(c), p: prOf(c), cp: CD[c]?.cp || 0, n: list.length, got: MW ? list.filter(have).length : null }; });
    if (portSort === 'best' && MW) rows.sort((a, b) => b.p - a.p || b.cp - a.cp || b.got - a.got || a.k - b.k);
    const tot = rows.reduce((a, r) => a + r.n, 0), got = rows.reduce((a, r) => a + (r.got || 0), 0), pr = rows.filter(r => r.p).length;
    const lv = rows.reduce((a, r) => a + r.p, 0), cp = rows.reduce((a, r) => a + r.cp, 0), five = rows.filter(r => r.p >= 5).length, d = player;
    const kick = '<span class="mw-port-kick">Mega Walls collection</span>';
    if (MW && d) {
      const tag = typeof formatRankText === 'function' ? formatRankText(d.rank, d.rankPlusColor, d.monthlyRankColor) : '', col = typeof rankNameColour === 'function' ? rankNameColour(d.rank, d.monthlyRankColor) : '', u = esc(d.uuid || '');
      $('#mw-port-who').innerHTML = `<img class="mw-port-av" src="https://visage.surgeplay.com/bust/128/${u}" alt="" onerror="this.onerror=null;this.src='https://vzge.me/bust/128/${u}.png'"><span class="mw-port-id">${kick}<span class="mw-port-name">${tag ? `<span class="mw-port-rank">${tag}</span>` : ''}<b${col ? ` style="color:${col}"` : ''}>${esc(d.username)}</b></span></span>`;
    } else $('#mw-port-who').innerHTML = `<span class="mw-port-id">${kick}<span class="mw-port-name"><b>Every class</b></span></span>`;
    const chip = (v, of, l, cls = '') => `<span class="mw-port-chip${cls}"><b>${v}${of != null ? `<i>/${of}</i>` : ''}</b><small>${l}</small></span>`;
    $('#mw-port-sum').innerHTML = MW ? chip(pr, CLASSES.length, 'Prestiged') + chip(lv, CLASSES.length * 5, 'Prestige levels') + chip(n0(got), n0(tot), 'Skins unlocked') + chip(n0(cp), null, 'Class points') + (five ? chip(five, null, 'At Prestige V', ' pv') : '')
      : '<span class="mw-muted">Look up a player to see their collection.</span>';
    $$('#mw-port-sort [data-sort]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sort === portSort));
    $('#mw-port-sort').hidden = !MW;
    // card: art on a small pedestal, the prestige on a shield in the corner, then [TAG] Class, the skin and a skins bar
    $('#mw-port-grid').innerHTML = rows.map((r, i) => `<button type="button" class="mw-pc r-${r.p}${r.c === selCls ? ' on' : ''}" data-c="${r.c}" style="--i:${i}${r.got != null ? `;--own:${(r.got / r.n * 100).toFixed(1)}%` : ''}" title="${r.c}: ${esc(r.e.name)}${r.p ? ` · Prestige ${ROM[r.p]}` : ''}${r.got != null ? ` · ${r.got} of ${r.n} skins` : ''}">
      <span class="mw-pc-art"><i class="mw-pc-ped"></i><img alt="" data-k="${esc(r.e.key)}" decoding="async"></span>${r.p ? `<span class="mw-pc-med" aria-hidden="true"><b>${ROM[r.p]}</b></span>` : ''}
      <span class="mw-pc-foot"><span class="mw-pc-name">${tagHtml(r.c, ' mw-pc-tag')}<b>${r.c}</b></span><span class="mw-pc-skin">${esc(r.e.name)}</span>${r.got != null ? `<span class="mw-pc-own"><span class="mw-pc-bar"><span></span></span><em>${r.got}/${r.n}</em></span>` : ''}</span></button>`).join('');
    // fetch every card's skin at once (small PNGs); the stills are then drawn one by one, in card order
    rows.forEach(r => loadTex(r.e).catch(() => {}));
    $$('#mw-port-grid img[data-k]').forEach(img => { const s = ALL.get(img.dataset.k); if (s) snap(s, PORT_ANG).then(u => { if (u) img.src = u; }); });
  }
  // the 3D viewer's Collection button (and Esc there) go back to the Classes tab's collection
  $('#mw-port-btn').addEventListener('click', () => { cancelEmote(); window.LitSFX?.play?.('close'); goHome(); });
  $('#mw-port-back').addEventListener('click', () => { window.LitSFX?.play?.('open'); show('skins', selCls); });
  $('#mw-port-grid').addEventListener('click', e => { const b = e.target.closest('.mw-pc'); if (!b) return; pinned = hover = null; window.LitSFX?.play?.('open'); show('classes', b.dataset.c); });
  $('#mw-port-sort').addEventListener('click', e => { const b = e.target.closest('[data-sort]'); if (!b || b.dataset.sort === portSort) return; portSort = b.dataset.sort; store.set('litstats_mw_port_sort', portSort); renderPort(); });
  $('#mw-port-copy').addEventListener('click', async e => {
    const btn = e.currentTarget, u = location.origin + location.pathname + (player?.username ? '?player=' + encodeURIComponent(player.username) : '') + '#classes';
    let ok = false; try { await navigator.clipboard.writeText(u); ok = true; } catch {}
    btn.textContent = ok ? 'Link copied' : 'Copy failed'; clearTimeout(btn.t); btn.t = setTimeout(() => { btn.textContent = 'Copy link'; }, 1600);
  });
  // cards lean toward the pointer, and the foil shine follows it
  const pgrid = $('#mw-port-grid');
  pgrid.addEventListener('pointermove', e => {
    if (calm || e.pointerType !== 'mouse') return; const b = e.target.closest('.mw-pc'); if (!b) return;
    const r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    b.style.setProperty('--rx', (-y * 12).toFixed(2) + 'deg'); b.style.setProperty('--ry', (x * 14).toFixed(2) + 'deg'); b.style.setProperty('--mx', ((x + .5) * 100).toFixed(1) + '%');
  });
  pgrid.addEventListener('pointerout', e => { const b = e.target.closest('.mw-pc'); if (b && !b.contains(e.relatedTarget)) ['--rx', '--ry', '--mx'].forEach(p => b.style.removeProperty(p)); });

  const skinOf = e => { const b = e.target.closest('.mw-ski'); return b && ALL.get(b.dataset.k); };
  grid.addEventListener('mouseover', e => { const s = skinOf(e); if (!s) return; clearTimeout(leaveT); if (hover !== s) { hover = s; paintStage(); window.LitSFX?.tick?.(900 + BY[s.cls].indexOf(s) * 40, 20); } });
  grid.addEventListener('mouseout', e => { const b = e.target.closest('.mw-ski'); if (!b || e.relatedTarget?.closest?.('.mw-ski') === b) return; clearTimeout(leaveT); leaveT = setTimeout(() => { hover = null; paintStage(); }, 90); });
  grid.addEventListener('click', e => { const s = skinOf(e); if (s) { pinned = s; hover = null; paintStage(); } });
  rail.addEventListener('click', e => { const b = e.target.closest('.mw-sr'); if (!b || b.dataset.c === skCls) return; goClass(b.dataset.c); window.LitSFX?.play?.('click'); });
  for (const [sel, dir] of [['#mw-prev', -1], ['#mw-next', 1]]) {
    const el = $(sel);
    el.addEventListener('click', () => stepClass(dir));
    el.addEventListener('pointerenter', () => { ST.hot = CLASSES.indexOf(el.dataset.c); drawFloor(); });
    el.addEventListener('pointerleave', () => { ST.hot = -1; drawFloor(); });
  }
  $('#mw-nav-prev').addEventListener('click', () => stepClass(-1));
  $('#mw-nav-next').addEventListener('click', () => stepClass(1));
  $('#mw-spin').addEventListener('click', e => { spin = !spin; e.currentTarget.setAttribute('aria-pressed', spin); });
  $('#mw-spin').setAttribute('aria-pressed', spin);
  $('#mw-pose').addEventListener('click', e => { pose = (pose + 1) % 3; e.currentTarget.textContent = 'Pose: ' + ['idle', 'walk', 'run'][pose]; if (!viewer) return; emote = null; clearTimeout(playEmote.t); viewer.animation = poseAnim(); });
  $('#mw-emote').addEventListener('click', playEmote);
  // A / D (or Q / E) switch class, Space plays an emote, R turns rotation on or off
  window.addEventListener('keydown', e => {
    if (tab !== 'skins' || e.altKey || e.ctrlKey || e.metaKey) return;
    const a = document.activeElement; if (a?.closest?.('input, select, textarea, [contenteditable="true"]')) return;
    const k = (e.key || '').toLowerCase();
    if (k === 'a' || k === 'q') stepClass(-1);
    else if (k === 'd' || k === 'e') stepClass(1);
    else if (k === 'r' && !e.repeat) $('#mw-spin').click();
    else if (k === ' ' && !a?.closest?.('#mw-tabs, .mw-stage-tools, .mw-port-head')) { e.preventDefault(); if (!e.repeat) playEmote(); }
    else if (k === 'escape') { cancelEmote(); goHome(); }                         // back to the collection
  });
  function init3d() {
    const canvas = $('#mw-canvas');
    viewer = new skinview3d.SkinViewer({ canvas, width: stageEl.clientWidth || 600, height: stageEl.clientHeight || 600, zoom: CAM.zoom, pixelRatio: dpr() });
    viewer.fov = CAM.fov; viewer.controls.enabled = false; viewer.autoRotate = false; viewer.animation = poseAnim();
    M = { o: viewer.playerObject, w: viewer.playerWrapper, c: -1, p: 0, t: 0, v: 0, yaw: 0, ph: 0, k: 1, flick: 0, spawn: 1, m: mats(viewer.playerObject) };
    const draw0 = viewer.render.bind(viewer); let last = performance.now();
    viewer.render = () => { const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; stageTick(dt, now); draw0(); fxDraw(dt, now); };
    initDrag(canvas);
    viewer.renderPaused = tab !== 'skins';
    new ResizeObserver(layout).observe(stageEl);
    layout(); ST.on = true;
    if (DEBUG) window.__mwStage = { ST, P, boxAt, get M() { return M; }, viewer };       // ?debug: the stage's state, for checking the layout
    if (tab === 'skins') { paintStage(); stageGo(); }
    if (tab === 'skins') ensureCape();
  }

  /* Capes on the 3D model: the looked-up player's Mojang cape (our API reads the link from their Mojang profile and
     textures.minecraft.net serves it cross-site) or their OptiFine cape (our API passes the PNG through, as OptiFine
     has no https or CORS). The Cape button cycles Mojang, OptiFine and none; by default the Mojang cape, or the
     OptiFine one when there's no Mojang cape. Fetched only once the Skins tab is open. */
  const CAPE_MODES = ['mojang', 'optifine', 'off'], CAPE_LABEL = { mojang: 'Mojang', optifine: 'OptiFine', off: 'none' };
  let capeMode = CAPE_MODES.includes(store.get('litstats_mw_cape', '')) ? store.get('litstats_mw_cape', '') : null, capeShown = 'mojang', capeFor = '';
  const capeCache = {}, ofCache = {};
  async function capeUrl(u) {
    if (u in capeCache) return capeCache[u];
    try {
      const j = await (await fetch(`${api()}/api/search?cape=${u}`)).json();
      return (capeCache[u] = typeof j?.cape === 'string' ? j.cape : null);
    } catch (e) { return (capeCache[u] = null); }
  }
  async function ofUrl(name) {
    const k = name.toLowerCase(); if (k in ofCache) return ofCache[k];
    try {
      const j = await (await fetch(`${api()}/api/search?ofcape=${encodeURIComponent(name)}`)).json();
      return (ofCache[k] = typeof j?.cape === 'string' && j.cape.startsWith('data:image/png;base64,') ? j.cape : null);
    } catch (e) { return (ofCache[k] = null); }
  }
  const capeWho = () => String(player?.uuid || '').replace(/-/g, '') + '|' + (player?.username || '');
  const ensureCape = () => { if (viewer && capeFor !== capeWho() + '|' + capeMode) loadCape(); };
  async function loadCape() {
    if (!viewer) return;
    const who = capeWho(), mode0 = capeMode, [u, name] = who.split('|'), btn = $('#mw-cape'); capeFor = who + '|' + mode0;
    const moj = () => /^[0-9a-f]{32}$/i.test(u) ? capeUrl(u) : null, of = () => /^\w{1,16}$/.test(name) ? ofUrl(name) : null;
    let mode = mode0, url = null;
    if (!player) mode = mode || 'mojang';
    else if (mode === 'mojang') url = await moj();
    else if (mode === 'optifine') url = await of();
    else if (!mode) { url = await moj(); mode = 'mojang'; if (!url) { const o = await of(); if (o) { url = o; mode = 'optifine'; } } }
    if (capeWho() !== who || capeMode !== mode0) return;                       // another player or mode meanwhile
    capeShown = mode; btn.textContent = 'Cape: ' + CAPE_LABEL[mode] + (player && mode !== 'off' && !url ? ' (none)' : '');
    if (!url) { viewer.resetCape?.(); return; }
    try { await viewer.loadCape(url); } catch (e) { viewer.resetCape?.(); }
  }
  $('#mw-cape').addEventListener('click', () => {
    capeMode = CAPE_MODES[(CAPE_MODES.indexOf(capeShown) + 1) % CAPE_MODES.length]; store.set('litstats_mw_cape', capeMode); loadCape();
  });
  // A browser that can't draw 3D (no graphics card, or switched off) still gets the whole page: only the figures are missing.
  (function boot() {
    if (!window.skinview3d) return void setTimeout(boot, 60);
    try { init3d(); } catch (e) {
      no3d = true; viewer = undefined; M = null;
      stageEl.insertAdjacentHTML('beforeend', '<p class="mw-no3d">Your browser can\'t show 3D here, so the skin preview is off. Everything else works.</p>');
    }
  })();

  /* ================= planner ================= */
  let goals = store.get('litstats_mw_goals', {}), cpg = store.get('litstats_mw_cpg', 8);
  let plSort = { k: '', d: 1 };
  const PL_COLS = [['c', 'Class'], ['p', 'Now'], ['t', 'Goal'], ['coins', 'Coins needed'], ['cp', 'Class points needed'], ['cp', 'Games']];
  const saveGoals = () => store.set('litstats_mw_goals', goals);
  function renderPlanner() {
    const rows = Object.keys(goals).filter(c => CLASSES.includes(c)).map(c => {
      const d = CD[c], p = d?.prestige ?? 0, t = Math.max(goals[c], p), coins = Array.from({ length: Math.max(0, t - p) }, (_, i) => MW_PRESTIGE[p + i + 1].coins).reduce((a, b) => a + b, 0);
      const cp = t > p ? Math.max(0, MW_PRESTIGE[t].cp - (d?.cp ?? 0)) : 0;
      return { c, p, t, coins, cp, base: mwBaseCoins(t) - mwBaseCoins(p), known: d?.cp != null, done: t <= p };
    });
    if (plSort.k) rows.sort((a, b) => plSort.d * (plSort.k === 'c' ? a.c.localeCompare(b.c) : a[plSort.k] - b[plSort.k]));
    const tc = rows.reduce((a, r) => a + r.coins, 0), tp = rows.reduce((a, r) => a + r.cp, 0), tb = rows.reduce((a, r) => a + r.base, 0), baseNow = CLASSES.reduce((a, c) => a + mwBaseCoins(CD[c]?.prestige), 0), have = MW?.stats?.coins ?? null;
    $('#pl-root').innerHTML = `<div class="mw-panel"><div class="mw-panel-bar"><h2>Goals</h2><div class="mw-chips"><button type="button" class="mw-chipbtn" id="pl-near">Add closest 5</button><button type="button" class="mw-chipbtn" id="pl-clear">Clear</button></div></div>
        ${rows.length ? `<div class="mw-scroll"><table class="mw-table"><thead><tr>${PL_COLS.map(([k, l]) => `<th data-k="${k}"${plSort.k === k ? ` aria-sort="${plSort.d < 0 ? 'descending' : 'ascending'}"` : ''}>${l}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(r => `<tr class="mw-goal" data-c="${r.c}" style="cursor:default"><td><span class="mw-cn">${face(equipped(r.c))}${icon(r.c)}${r.c}</span></td><td>${r.p ? prPill(r.p) : 'None'}${CD[r.c]?.cp != null ? ` · ${n0(CD[r.c].cp)} CP` : ''}</td>
          <td><select data-c="${r.c}">${[1, 2, 3, 4, 5].map(i => `<option value="${i}" ${i === goals[r.c] ? 'selected' : ''}>Prestige ${ROM[i]}</option>`).join('')}</select></td>
          <td>${r.done ? 'Done' : `<span class="mw-coin">${n0(r.coins)}</span>`}</td><td>${r.done ? 'Done' : `<span class="mw-cp">${n0(r.cp)}</span>`}${r.known || r.done ? '' : ' <span class="mw-muted" title="Class points unknown, showing full requirement">*</span>'}</td><td>${r.done ? '—' : n0(Math.ceil(r.cp / (cpg || 1)))}</td><td><button class="mw-x" type="button" data-rm="${r.c}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="mw-empty">Pick classes below to set prestige goals.</p>'}
        <h2 style="margin-top:18px">Add a class</h2><div class="mw-pick">${CLASSES.map(c => `<button type="button" class="mw-pk" data-c="${c}" title="${c}" aria-pressed="${c in goals}">${face(equipped(c))}</button>`).join('')}</div></div>
      <div class="mw-panel mw-sum"><h2>Totals</h2><dl>
        <dt>Coins needed</dt><dd class="mw-coin">${n0(tc)}</dd>
        <dt>Coins you have</dt><dd><span class="mw-coin">${have == null ? '—' : n0(have)}</span>${have != null && tc ? `<br><small>${have >= tc ? 'Enough for every goal' : n0(tc - have) + ' short'}</small>` : ''}</dd>
        <dt>Bonus base coins</dt><dd><span class="mw-coin">+${n0(baseNow + tb)}</span><br><small>${tb ? `+${n0(baseNow)} now, +${n0(tb)} from these goals` : 'P4 gives +1 and P5 gives +3 per class'}</small></dd>
        <dt>Class points needed</dt><dd class="mw-cp">${n0(tp)}</dd>
        <dt>Estimated games</dt><dd>${n0(Math.ceil(tp / (cpg || 1)))}<br><small>at <input type="number" id="pl-cpg" min="1" max="40" value="${cpg}"> class points per game</small></dd></dl>
        <p class="mw-muted" style="font-size:12px;margin-top:14px">Class points are a requirement, only coins are spent. Wins give 10, being in the game when it ends gives 2, plus small bonuses.</p></div>`;
  }
  $('#pl-root').addEventListener('click', e => {
    const th = e.target.closest('th[data-k]'); if (th) { const k = th.dataset.k; plSort = { k, d: plSort.k === k ? -plSort.d : (k === 'c' ? 1 : -1) }; return renderPlanner(); }
    const pk = e.target.closest('.mw-pk'), rm = e.target.closest('[data-rm]');
    if (pk) { const c = pk.dataset.c; if (c in goals) delete goals[c]; else goals[c] = Math.min(5, (CD[c]?.prestige ?? 0) + 1); }
    else if (rm) delete goals[rm.dataset.rm];
    else if (e.target.id === 'pl-clear') goals = {};
    else if (e.target.id === 'pl-near') CLASSES.filter(c => CD[c] && CD[c].prestige < 5 && CD[c].cp != null).sort((a, b) => (CD[b].cp / MW_PRESTIGE[CD[b].prestige + 1].cp) - (CD[a].cp / MW_PRESTIGE[CD[a].prestige + 1].cp)).slice(0, 5).forEach(c => goals[c] = CD[c].prestige + 1);
    else return; saveGoals(); renderPlanner();
  });
  $('#pl-root').addEventListener('change', e => { if (e.target.matches('select[data-c]')) goals[e.target.dataset.c] = +e.target.value; else if (e.target.id === 'pl-cpg') { cpg = Math.max(1, +e.target.value || 8); store.set('litstats_mw_cpg', cpg); } else return; saveGoals(); renderPlanner(); });

  /* ================= lookup (same endpoints as the cabinet) ================= */
  const api = () => LitAPI.base;
  const status = (t, bad) => { const p = $('#mw-status'); p.hidden = !t; p.textContent = t || ''; p.classList.toggle('bad', !!bad); };
  const isUuid = v => /^[0-9a-f]{32}$/i.test(v.replace(/-/g, ''));
  async function lookup(name) {
    name = name.trim(); if (!name) return; status('Loading…'); $('#mw-hero').classList.add('loading');
    try {
      const q = isUuid(name) ? 'uuid=' + encodeURIComponent(name.replace(/-/g, '')) : 'name=' + encodeURIComponent(name);
      const ask = `${api()}/api/player?${q}${window.litPart ? '&for=' + window.litPart : ''}`, r = await (window.litEarly?.(ask) || fetch(ask));   // lit-boot.js may have asked already
      if (r.status === 404) throw new Error('Player not found'); if (!r.ok) throw new Error('Could not load stats (' + r.status + ')');
      const data = await r.json(); if (data.error) throw new Error(data.error);
      player = data; MW = data.megaWalls || null; hover = pinned = null; skBuilt = false;
      compl = new Set((data.completedAchievements || []).filter(a => a.game.replace('Max ', '') === 'Mega Walls').map(a => norm(a.title)));
      CD = Object.fromEntries(CLASSES.map(c => [c, MW ? classData(c) : null]));
      status(''); renderHero(); renderPin();   // the cape loads when the Skins tab opens
      if (typeof window.syncNavigationLinks === 'function') window.syncNavigationLinks(data.username || name);
      history.replaceState(null, '', '?' + (DEBUG ? 'debug&' : '') + 'player=' + encodeURIComponent(data.username || name) + location.hash);
      show(tab); window.LitSFX?.play?.('xp');
    } catch (e) { status(e.message, true); }
    finally { $('#mw-hero').classList.remove('loading'); window.hideLoader?.(); }
  }
  $('#mw-form').addEventListener('submit', e => { e.preventDefault(); lookup($('#mw-user').value); });
  $('#mw-clear').addEventListener('click', () => { const i = $('#mw-user'); i.value = ''; i.focus(); });
  // Pin: the same button and chip as the AP page (one pinned player shared by every page, see pin.js)
  function renderPin() {
    const pin = window.LitPin?.get(), box = $('#pinned-player-container'), btn = $('#mw-pin'), cur = player?.username || '';
    box.classList.toggle('hidden', !pin); box.textContent = pin ? String.fromCodePoint(0x1F4CC) + ' ' + pin : '';
    const on = !!pin && !!cur && pin.toLowerCase() === cur.toLowerCase();
    btn.classList.toggle('active', on); btn.setAttribute('aria-pressed', on); btn.title = on ? 'Unpin ' + pin : 'Pin this player';
  }
  $('#mw-pin').addEventListener('click', () => { const n = player?.username || $('#mw-user').value.trim(); if (n && window.LitPin) LitPin.toggle(n); renderPin(); });
  const openPin = () => { const p = window.LitPin?.get(); if (p) { $('#mw-user').value = p; lookup(p); } };
  $('#pinned-player-container').addEventListener('click', openPin);
  $('#pinned-player-container').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPin(); } });
  window.addEventListener('litpin:change', renderPin);
  renderPin();

  /* ================= player card (same look as the AP tracker's profile card) ================= */
  const heroStat = (label, value, sub) => `<div class="mw-stat"><span>${label}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  function renderHero() {
    const d = player, av = $('#mw-avatar');
    av.hidden = false; $('#mw-intro-icon').hidden = true;
    av.onerror = function () { this.onerror = null; this.src = `https://vzge.me/bust/256/${d.uuid}.png`; };
    av.src = `https://visage.surgeplay.com/bust/256/${d.uuid}`;
    const rank = $('#mw-rank'), tag = typeof formatRankText === 'function' ? formatRankText(d.rank, d.rankPlusColor, d.monthlyRankColor) : '';
    rank.hidden = !tag; rank.innerHTML = tag;
    const nm = $('#mw-name'); nm.textContent = d.username; nm.dataset.cos = d.uuid || ''; nm.setAttribute('data-cos-profile', '');
    const col = typeof rankNameColour === 'function' ? rankNameColour(d.rank, d.monthlyRankColor) : '';
    nm.style.color = col || ''; nm.classList.toggle('ranked', !!col);
    $('#mw-guild').innerHTML = d.guildTag && typeof guildTagHTML === 'function' ? guildTagHTML(d.guildTag, d.guildColor) : '';
    if (!MW) { $('#mw-subline').textContent = 'No Mega Walls stats for this player yet.'; $('#mw-hero-stats').innerHTML = ''; $('#mw-hero-foot').hidden = true; return; }
    const chosen = MW.chosenClass ? CLASSES.find(c => c.toLowerCase() === String(MW.chosenClass).toLowerCase()) : null;
    const pres = CLASSES.reduce((a, c) => a + (CD[c]?.prestige || 0), 0), maxP = CLASSES.length * 5;
    const cp = CLASSES.reduce((a, c) => a + (CD[c]?.cp || 0), 0), skins = [...ALL.values()].filter(have).length;
    const S = MW.stats || {};
    $('#mw-subline').innerHTML = chosen ? `Playing <b>${icon(chosen, 'mw-ic mw-ic-inline')}${chosen}</b>${CD[chosen]?.prestige ? ` ${prPill(CD[chosen].prestige)}` : ''}` : 'Mega Walls';
    if (d.fetchedAt) $('#mw-subline').insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(d.fetchedAt));
    // milestone gold: prestiges 15+ / 25+ / 50+, skins 100+ / 200+ / 300+
    const tierP = pres >= 50 ? 3 : pres >= 25 ? 2 : pres >= 15 ? 1 : 0, tierS = skins >= 300 ? 3 : skins >= 200 ? 2 : skins >= 100 ? 1 : 0;
    const gold = (t, html) => t ? `<span class="mw-ms mw-ms-${t}">${html}</span>` : html;
    $('#mw-hero-stats').innerHTML = heroStat('Class points', `<span class="mw-cp">${n0(cp)}</span>`) + heroStat('Skins', gold(tierS, `${skins}<i> / ${ALL.size}</i>`))
      + heroStat('FKDR', good('fkdr', S.final_kills, S.final_deaths)) + heroStat('Prestiges', gold(tierP, `${pres}<i> / ${maxP}</i>`)) + heroStat('Coins', `<span class="mw-coin">${n0(S.coins)}</span>`)
      + heroStat('Bonus base coins', `<span class="mw-coin" title="+1 for each Prestige IV class, +3 for each Prestige V class">+${n0(CLASSES.reduce((a, c) => a + mwBaseCoins(CD[c]?.prestige), 0))}</span>`);
    const pct = pres / maxP * 100;
    $('#mw-hero-foot').hidden = false;
    $('#mw-prest-label').textContent = `${pres} / ${maxP} · ${pct.toFixed(1)}%`;
    $('#mw-prest-bar').style.width = pct.toFixed(2) + '%';
  }

  /* ================= keyboard ================= */
  // Classes tab: arrows go to the previous / next class. Skins tab: arrows move through the skin grid
  // (right = next skin, down = the skin below), and running off the top / bottom switches class.
  // Runs in the capture phase so the site-wide shortcut handler (global.js) leaves these keys alone.
  const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  function stepClassView(dir) {
    const i = CLASSES.indexOf(selCls), n = Math.max(0, Math.min(CLASSES.length - 1, i + dir)); if (n === i) return;
    show('classes', CLASSES[n]); window.LitSFX?.tick?.(700 + n * 25, 18);
    const b = $(`.mw-cr[data-c="${CLASSES[n]}"]`); if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); }
  }
  function gridCols(btns) { const top = btns[0].offsetTop; const k = btns.findIndex(b => b.offsetTop !== top); return k === -1 ? btns.length : k; }
  function selectSkinAt(i) {
    const btns = $$('#sk-grid .mw-ski'); if (!btns.length) return;
    const b = btns[Math.max(0, Math.min(btns.length - 1, i))]; pinned = ALL.get(b.dataset.k); hover = null; paintStage();
    b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); window.LitSFX?.tick?.(900 + (+i % 12) * 40, 20);
  }
  function moveSkin(key) {
    const btns = $$('#sk-grid .mw-ski'); if (!btns.length) return;
    const cur = current(), cols = gridCols(btns);
    let i = btns.findIndex(b => b.dataset.k === cur.key); if (i < 0) i = 0;
    const col = i % cols, lastRow = Math.floor((btns.length - 1) / cols);
    if (key === 'ArrowRight') { if (i + 1 < btns.length) return selectSkinAt(i + 1); if (stepClass(1, true)) selectSkinAt(0); return; }
    if (key === 'ArrowLeft') { if (i > 0) return selectSkinAt(i - 1); if (stepClass(-1, true)) selectSkinAt(1e9); return; }
    if (key === 'ArrowDown') {
      if (Math.floor(i / cols) < lastRow) return selectSkinAt(Math.min(i + cols, btns.length - 1));
      if (stepClass(1, true)) selectSkinAt(col); return;
    }
    if (key === 'ArrowUp') {
      if (i - cols >= 0) return selectSkinAt(i - cols);
      if (stepClass(-1, true)) { const nb = $$('#sk-grid .mw-ski'), c2 = gridCols(nb), lr = Math.floor((nb.length - 1) / c2); selectSkinAt(Math.min(lr * c2 + col, nb.length - 1)); }
    }
  }
  window.addEventListener('keydown', e => {
    if (!ARROWS.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = document.activeElement;
    if (a && a.closest && a.closest('input, select, textarea, [contenteditable="true"]')) return;
    if (a && a.closest && a.closest('#mw-tabs') && a.matches(':focus-visible')) return;
    if (tab === 'classes' && !home) { e.preventDefault(); stepClassView(e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1); }
    else if (tab === 'skins' && !(a && a.closest && a.closest('#sk-rail'))) { e.preventDefault(); moveSkin(e.key); }
  }, true);
  // Tabs: left / right between tabs (standard tablist behaviour)
  $('#mw-tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (!e.target.matches(':focus-visible')) return;          // clicked with the mouse: let the page use the arrows
    const tabs = $$('#mw-tabs [data-v]'), i = tabs.findIndex(t => t.dataset.v === tab), n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    e.preventDefault(); openTab(n.dataset.v); n.focus();
  });

  /* ================= start ================= */
  // #classes (and no hash, and the older #skins/portfolio) opens the collection; #classes/<Class> that class's page;
  // #skins/<Class> its skins in 3D
  const [h0, h1] = location.hash.slice(1).split('/'); if (h1 && CLASSES.includes(h1)) selCls = h1;
  const start = !h0 || (h0 === 'skins' && h1 === 'portfolio') ? 'classes' : h0;
  home = !(start === 'classes' && CLASSES.includes(h1));
  show(start);
  const q = new URLSearchParams(location.search).get('player'); if (q) { $('#mw-user').value = q; lookup(q); }
})();