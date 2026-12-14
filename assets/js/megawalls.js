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
    return KICON[k[1]] ? `<img class="mw-kind" src="${KICON[k[1]]}" alt="" title="${k[0]}" onerror="this.style.display='none'">` : `<span class="mw-kind mw-pr" title="${k[0]}">${k[1]}</span>`; };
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
  let tab = 'overview', selCls = store.get('litstats_mw_class', 'Enderman');
  if (!CLASSES.includes(selCls)) selCls = 'Enderman';
  function show(v, cls) {
    if (cls && CLASSES.includes(cls)) selCls = cls;
    tab = ['overview', 'classes', 'skins', 'planner'].includes(v) ? v : 'overview';
    $$('#mw-tabs [data-v]').forEach(b => { b.setAttribute('aria-selected', b.dataset.v === tab); b.tabIndex = b.dataset.v === tab ? 0 : -1; });
    $('#mw-keyhint').textContent = tab === 'classes' ? '↑ ↓ switch class' : tab === 'skins' ? '← → ↑ ↓ browse skins' : '';
    $$('.mw-view').forEach(s => s.hidden = s.id !== 'v-' + tab);
    history.replaceState(null, '', location.search + '#' + tab + (tab === 'classes' || tab === 'skins' ? '/' + selCls : ''));
    if (typeof viewer !== 'undefined' && viewer) viewer.renderPaused = tab !== 'skins' || port;
    ({ overview: renderOverview, classes: renderClasses, skins: renderSkins, planner: renderPlanner })[tab]();
    if (tab === 'skins') fitSkins();
    store.set('litstats_mw_class', selCls);
  }
  // The Skins view is a full-height app: bring the tab bar up under the site header so the 3D stage fits on screen.
  function fitSkins() {
    requestAnimationFrame(() => {
      const head = document.querySelector('.site-header'), y = $('#mw-tabs').getBoundingClientRect().top + scrollY - (head ? head.offsetHeight : 60) - 6;
      if (Math.abs(scrollY - y) > 8) window.scrollTo({ top: Math.max(0, y), behavior: calm ? 'auto' : 'smooth' });
    });
  }
  $('#mw-tabs').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) show(b.dataset.v); });

  /* ================= overview ================= */
  let ovFilter = 'all', ovSort = { k: 'cp', d: -1 };
  const tile = (l, v, s, cls = '') => `<div class="mw-tile${cls ? ' ' + cls : ''}"><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  function renderOverview() {
    const S = MW?.stats;
    $('#ov-tiles').innerHTML = !S ? '<p class="mw-empty">Look up a player to see their Mega Walls stats.</p>' : [
      tile('Mythic favor', n0(S.mythic_favor), '', 'mw-mf-tile'), tile('Games played', n0(S.games_played), '', 'mw-hide-sm'),
      tile('Wins', n0(S.wins), `W/L ${ratio(S.wins, S.losses)}`), tile('Kills', n0(S.kills), `K/D ${ratio(S.kills, S.deaths)}`),
      tile('Final kills', n0(S.final_kills), `FKDR ${ratio(S.final_kills, S.final_deaths)}`), tile('Final assists', n0(S.final_assists), '', 'mw-hide-sm'),
      tile('Wither damage', n0(S.wither_damage), '', 'mw-hide-sm')
    ].join('');
    $('#ov-filter').innerHTML = [['all', 'All'], ['Default', 'Default'], ['Regular', 'Regular'], ['Mythic', 'Mythic'], ['prestiged', 'Prestiged']].map(([k, l]) => `<button type="button" class="mw-chipbtn" data-f="${k}" aria-pressed="${ovFilter === k}">${l}</button>`).join('');
    const cols = [['name', 'Class'], ['prestige', 'Prestige'], ['cp', 'Class points'], ['up', 'Upgrades'], ['games', 'Games'], ['fk', 'Finals'], ['fkdr', 'FKDR'], ['wins', 'Wins'], ['wl', 'W/L'], ['kills', 'Kills'], ['kd', 'K/D']];
    let rows = CLASSES.map(c => { const d = CD[c], pc = d?.pc || {}, up = d ? classLevel(d.lv) : null;   // 5 = MAX
      return { c, name: c, type: MW_KIT[c]?.type, prestige: d?.prestige ?? null, cp: d?.cp ?? null, up, games: pc.games_played ?? null, wins: pc.wins ?? null, wl: d ? pc.wins / (pc.losses || 1) : null, kills: pc.kills ?? null, kd: d ? pc.kills / (pc.deaths || 1) : null, fk: pc.final_kills ?? null, fkdr: d ? pc.final_kills / (pc.final_deaths || 1) : null }; });
    rows = rows.filter(r => ovFilter === 'all' || r.type === ovFilter || (ovFilter === 'prestiged' && r.prestige > 0));
    rows.sort((a, b) => ovSort.k === 'name' ? a.c.localeCompare(b.c) * ovSort.d : ((b[ovSort.k] ?? -1) - (a[ovSort.k] ?? -1)) * -ovSort.d);
    $('#ov-table').innerHTML = `<thead><tr>${cols.map(([k, l]) => `<th data-k="${k}" ${ovSort.k === k ? `aria-sort="${ovSort.d < 0 ? 'descending' : 'ascending'}"` : ''}>${l}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr data-c="${r.c}"><td><span class="mw-cn">${face(equipped(r.c))}${icon(r.c)}${r.c}${tagHtml(r.c)}</span></td>
      <td>${r.prestige ? prPill(r.prestige) : '<span class="mw-muted">—</span>'}</td><td>${n0(r.cp)}</td><td title="${esc(levelTitle(CD[r.c]?.lv, r.c))}">${r.up == null ? '<span class="mw-muted">—</span>' : `<span class="mw-uplv${r.up >= 5 ? ' max' : ''}">${lvLabel(r.up)}</span>`}</td><td>${n0(r.games)}</td><td>${n0(r.fk)}</td><td>${r.fkdr == null ? '—' : r.fkdr.toFixed(2)}</td><td>${n0(r.wins)}</td><td>${r.wl == null ? '—' : r.wl.toFixed(2)}</td><td>${n0(r.kills)}</td><td>${r.kd == null ? '—' : r.kd.toFixed(2)}</td></tr>`).join('')}</tbody>`;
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
      ['Games', [['Games played', pc.games_played], ['Wins', pc.wins], ['Losses', pc.losses], ['W/L', rt(pc.wins, pc.losses)], ['Time played', has(g('time_played')) ? hrs(g('time_played')) : null]]],
      ['Combat', [['Kills', pc.kills], ['Deaths', pc.deaths], ['K/D', rt(pc.kills, pc.deaths)], ['Assists', pc.assists]]],
      ['Finals', [['Final kills', pc.final_kills], ['Final deaths', pc.final_deaths], ['FKDR', rt(pc.final_kills, pc.final_deaths)], ['Final assists', pc.final_assists]]],
      ['Wither and walls', [['Wither damage', g('wither_damage')], ['Defender kills', g('defender_kills')], ['Arrow accuracy', fired ? (hit || 0) / fired * 100 : null, fired ? `${n0(hit)} of ${n0(fired)}` : ''],
        ['Blocks placed', g('blocks_placed')], ['Blocks broken', g('blocks_broken')], ['Treasures found', g('treasures_found')], ['Health healed', g('amount_healed')], ['Distance walked', has(g('meters_walked')) ? km(g('meters_walked')) : null]]]
    ];
    const cell = ([l, v, sub]) => `<div><span>${l}</span><b>${typeof v === 'number' ? (l === 'Arrow accuracy' ? v.toFixed(1) + '%' : n0(v)) : esc(v)}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const html = groups.map(([h, rows]) => { const ok = rows.filter(x => has(x[1])); return ok.length ? `<h3>${h}</h3><div class="mw-cstats">${ok.map(cell).join('')}</div>` : ''; }).join('');
    return html || '<p class="mw-muted">No stats on this class yet.</p>';
  }
  function renderClasses() {
    /* Rail badge: the prestige as a gold pill (PIV), or before the first prestige the Kit upgrade level (IV). */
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
      <div class="mw-panel mw-chead">${face(eq)}<div class="grow"><h2>${icon(c)}${c}</h2><div class="mw-sub"><span class="mw-badge mw-type-${(k.type || 'class').toLowerCase()}">${k.type || 'Class'}</span>${d ? `${p ? prPill(p, ' mw-prs-lg') : '<span>No prestige</span>'}${tagHtml(c)}${classLevel(d.lv) ? `<span title="${esc(levelTitle(d.lv, c))}">Upgrades <span class="mw-uplv${classLevel(d.lv) >= 5 ? ' max' : ''}">${lvLabel(classLevel(d.lv))}</span></span>` : ''}` : '<span>Look up a player to see their upgrades</span>'}</div></div>
        ${d ? `<div class="mw-mini">${stat('FKDR', ratio(pc.final_kills || 0, pc.final_deaths || 0))}${stat('WLR', ratio(pc.wins || 0, pc.losses || 0))}${stat('Class points', `<span class="mw-cp">${n0(d.cp)}</span>`)}${stat('Wins', n0(pc.wins))}${stat('Games', n0(pc.games_played))}</div>` : ''}
        <button class="settings-btn" type="button" data-go="skins">View skins in 3D</button></div>
      <div class="mw-panel"><div class="mw-panel-bar"><h2>Kit &amp; upgrades</h2>${d ? '' : '<span class="mw-muted">Not loaded</span>'}</div>
        ${skill('kit', '', SI.kit && SI.kit.desc)}${skill('ability', k.ability, SI.ability && SI.ability.desc)}${skill('p1', k.p1, SI.p1 && SI.p1.desc)}${skill('p2', k.p2, SI.p2 && SI.p2.desc)}${skill('gt', k.gt, SI.gt && SI.gt.desc)}${ecRow(c)}${energyRows(c)}${kitRow(c)}</div>
      <div class="mw-col">
      <div class="mw-panel mw-prest"><div class="mw-panel-bar"><h2>Prestige progress</h2>${d ? (p ? prPill(p, ' mw-prs-lg') : '<span class="mw-badge">No prestige yet</span>') : ''}</div>
        <div class="mw-steps">${[1, 2, 3, 4, 5].map(i => `${i > 1 ? `<i class="${i <= p ? 'done' : ''}"></i>` : ''}<span class="mw-step ${i <= p ? 'done' : i === next ? 'next' + (canPr ? ' can' : '') : ''}"${i === next && canPr ? ' title="Ready to buy"' : ''}>${ROM[i]}</span>`).join('')}</div>
        ${nx && d ? `<div class="mw-next${canPr ? ' ready' : ''}"><div class="mw-next-h"><span>Next: Prestige ${ROM[next]}</span>${canPr ? '<span class="mw-ready">Ready to buy</span>' : `<span class="mw-muted">${reqMet} of ${reqs.length} met</span>`}</div>${reqs.join('')}</div>`
          : d ? '<p class="mw-muted">Every prestige unlocked on this class.</p>' : '<p class="mw-muted">Look up a player to see their progress. Requirements by prestige:</p>'}
        <ul class="mw-perks">${[1, 2, 3, 4, 5].map(i => `<li class="${d && i <= p ? 'done' : d && i === next ? 'next' : ''}"><span class="n">${d && i <= p ? '✓' : ROM[i]}</span><span class="pk"><small>Prestige ${ROM[i]}</small>${MW_PRESTIGE[i].perk}</span><span class="cost"><span class="mw-coin">${kShort(MW_PRESTIGE[i].coins)}</span><span class="mw-cp">${n0(MW_PRESTIGE[i].cp)} CP</span></span></li>`).join('')}</ul>
        <div class="mw-master">${face(BY[c].find(s => kindOf(s) === 'comp') || BY[c].find(s => kindOf(s) === 'p5') || eq)}<div><b style="font-weight:500">Master Skin</b><div class="mw-muted" style="font-size:12.5px">Unlocked with Prestige V ${p >= 5 ? '(unlocked)' : ''}</div></div></div></div>
      ${d ? `<div class="mw-panel"><div class="mw-panel-bar"><h2>Class stats</h2><span class="mw-muted">${esc(c)} only</span></div>${classStats(c, d)}</div>` : ''}
      </div>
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
  $('#cl-main').addEventListener('click', e => { if (e.target.closest('[data-go="skins"]')) show('skins', selCls); });

  /* ================= skins (3D) ================= */
  let hover = null, pinned = null, viewer, spin = !calm, pose = 0, token = 0, lastImg = null, leaveT = 0, skCls = selCls, skBuilt = false, port = false;
  const current = () => hover || pinned || equipped(skCls);
  const rail = $('#sk-rail');
  function renderSkins() {
    skCls = selCls;
    if (!skBuilt || MW !== renderSkins.mw) {
      renderSkins.mw = MW; skBuilt = true;
      // rail row: equipped skin's face | class name over skin name | prestige pill
      rail.innerHTML = CLASSES.map(c => { const e = equipped(c), p = CD[c]?.prestige || 0;
        return `<button type="button" class="mw-sr" data-c="${c}">${face(e)}<span class="nm">${c}</span><small>${esc(e.name)}</small>${p ? prPill(p) : ''}</button>`; }).join('');
      $('#mw-legend').innerHTML = ['legendary', 'comp', 'p3', 'p5', 'buy', 'ach'].map(k => { const s = { cls: '', name: '', ach: k === 'ach' ? 'x' : k === 'legendary' ? 'Legendary x' : '' };
        const ic = k === 'ach' || k === 'legendary' ? kindIcon(s) : (!KICON[KIND[k][1]] ? `<span class="mw-kind mw-pr">${KIND[k][1]}</span>` : `<img class="mw-kind" src="${KICON[KIND[k][1]]}" alt="">`);
        return `<span>${ic}${k === 'p3' ? 'Prestige III' : k === 'p5' ? 'Master (P5)' : KIND[k][0].replace(' skin', '')}</span>`; }).join('');
    }
    ensureCape();
    if (port) { renderPort(); history.replaceState(null, '', location.search + '#skins/portfolio'); return; }
    paintSkins(); centerRail(true);
  }
  /* One wheel notch = exactly one class. The rail no longer scrolls natively, so it can't overshoot. */
  function stepClass(dir) {
    const i = CLASSES.indexOf(skCls), n = Math.max(0, Math.min(CLASSES.length - 1, i + dir)); if (n === i) return false;
    skCls = selCls = CLASSES[n]; pinned = hover = null; spinStage(dir); paintSkins(); centerRail(); store.set('litstats_mw_class', selCls);
    history.replaceState(null, '', location.search + '#skins/' + selCls); window.LitSFX?.tick?.(700 + n * 25, 18); return true;
  }
  /* Carousel: on a class change the new class walks in from the side it was waiting on (small and dim, growing and
     brightening onto the centre spot) and turns to face you, the old one steps back to the other side, and a new
     neighbour fades in at the far side. CSS keyframes keyed on data-spin, plus the turn on the 3D model. None with
     reduced motion. */
  let turnF = 0;
  function spinStage(dir) {
    if (calm || !dir) return; const st = $('#mw-stage');
    st.removeAttribute('data-spin'); void st.offsetWidth; st.dataset.spin = dir > 0 ? 'next' : 'prev';
    clearTimeout(spinStage.t); spinStage.t = setTimeout(() => st.removeAttribute('data-spin'), 700);
    if (!viewer) return;
    // start turned the way the neighbour faced (toward the centre), then ease round to face the camera
    const from = -dir * 1.1, t0 = performance.now(); let last = 0; cancelAnimationFrame(turnF);
    const step = now => { const t = Math.min(1, (now - t0) / 750), off = from * Math.pow(1 - t, 3); viewer.playerWrapper.rotation.y += off - last; last = off; if (t < 1) turnF = requestAnimationFrame(step); };
    step(t0);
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
    const dy = Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.currentTarget === $('#mw-stage') ? px(e.deltaX) : px(e.deltaY), dir = Math.sign(dy);
    if (!dir) return;
    const i = CLASSES.indexOf(skCls); if ((dir < 0 && i === 0) || (dir > 0 && i === CLASSES.length - 1)) return;
    e.preventDefault();
    if (Math.abs(dy) >= 50) { wAcc = 0; stepClass(dir); return; }
    wAcc += dy; while (Math.abs(wAcc) >= 45) { if (!stepClass(Math.sign(wAcc))) { wAcc = 0; break; } wAcc -= 45 * Math.sign(wAcc); }
  }
  rail.addEventListener('wheel', e => { if (getComputedStyle(rail).flexDirection === 'column') wheelStep(e); }, { passive: false });   // phone layout scrolls sideways natively
  $('#mw-stage').addEventListener('wheel', wheelStep, { passive: false });
  rail.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); stepClass(e.key === 'ArrowDown' ? 1 : -1); $(`.mw-sr[data-c="${skCls}"]`)?.focus({ preventScroll: true }); } });

  function paintSkins() {
    $$('.mw-sr').forEach(b => b.dataset.c === skCls ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    const list = BY[skCls], got = MW ? list.filter(have).length : 0;
    $('#sk-title').textContent = skCls + ' skins'; $('#sk-count').textContent = (MW ? got + ' / ' : '') + list.length;
    $('#sk-grid').innerHTML = list.map(s => { const st = stateOf(s), r = reqOf(s), locked = st === 'locked';
      const sb = st === 'equipped' ? 'Equipped' : locked ? (r.prog || 'Locked') : st === 'owned' ? 'Unlocked' : s.def ? 'Default' : st === 'unknown' ? 'Special' : '';
      return `<button type="button" class="mw-ski" role="gridcell" tabindex="-1" data-k="${esc(s.key)}" data-st="${st}" title="${esc(s.name + (s.def ? '' : ' · ' + r.text))}">${kindIcon(s)}${face(s)}<span class="nm">${esc(s.name)}</span><span class="sb">${esc(sb)}</span>${locked && r.pct != null ? `<span class="mw-bar"><i style="width:${Math.min(100, r.pct).toFixed(1)}%"></i></span>` : ''}</button>`; }).join('');
    paintStage(); paintSides();
    const i = CLASSES.indexOf(skCls), near = [CLASSES[i - 1], CLASSES[i + 1]].filter(Boolean).map(equipped);
    warm([...list, ...near]);                                                      // after the visible skin: the rest of this class + neighbours
  }
  const replay = (el, cls) => { if (calm || !el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  function paintStage() {
    const s = current(), st = stateOf(s), my = ++token, r = reqOf(s), kd = KIND[kindOf(s)], p = CD[s.cls]?.prestige || 0;
    // title: prestige pill and class tag, the class name, the skin name. The class name sweeps in on a class change;
    // hovering another skin only fades the skin name.
    const tl = $('#mw-title'), sn = $('#mw-skin-name');
    $('#mw-stage').dataset.st = st; $('#mw-st-class').textContent = s.cls; $('#mw-st-tags').innerHTML = (p ? prPill(p) : '') + tagHtml(s.cls);
    if (tl.dataset.c !== s.cls) { tl.dataset.c = s.cls; replay(tl, 'swap'); } else if (sn.textContent !== s.name) replay(sn, 'swap');
    sn.textContent = s.name; $('#mw-skin-sub').innerHTML = (kindIcon(s) ? kindIcon(s) : '') + esc(kd ? kd[0] : 'Special skin');
    const rq = $('#mw-req'); rq.hidden = !!s.def; rq.dataset.st = st; rq.innerHTML = s.def ? '' : `<b>${st === 'locked' || st === 'unknown' ? 'How to unlock' : 'Requirement'}</b>${esc(r.text)}`;
    const bd = $('#mw-badge'); bd.hidden = !st; bd.dataset.st = st; bd.textContent = st === 'locked' && r.prog ? `Locked · ${r.prog}` : st;
    const bar = $('#mw-st-bar'), showBar = st === 'locked' && r.pct != null; bar.hidden = !showBar; if (showBar) bar.firstElementChild.style.width = Math.min(100, r.pct) + '%';
    $$('.mw-ski').forEach(b => { const on = b.dataset.k === s.key; b.classList.toggle('on', on); b.tabIndex = on ? 0 : -1; b.setAttribute('aria-selected', on); });
    if (!viewer) return;
    const apply = t => { if (my !== token) return; $('#mw-canvas').hidden = false; $('#mw-note').hidden = true;
      if (t.img !== lastImg) { lastImg = t.img; viewer.loadSkin(t.img, { model: t.model || 'auto-detect' }); } const st = $('#mw-stage'); st.dataset.model = t.model || ''; st.dataset.ready = s.key; };                  // cached, already-decoded image: no network
    const hit = TEXI.get(s.key); if (hit) return apply(hit);
    loadTex(s).then(apply).catch(() => { if (my === token) { $('#mw-canvas').hidden = true; $('#mw-note').hidden = false; } });
  }

  /* Still renders of a skin (the faded neighbours beside the stage, the portfolio cards). One hidden viewer draws them
     one at a time and each picture is kept as a blob URL, so the page only ever holds two WebGL viewers. */
  const SNAP = new Map(), SNAPJ = new Map(), SIDE_ANG = 0.5, PORT_ANG = 0.42;
  let snapV = null, snapJobs = [], snapBusy = false;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);
  // look down at the model from a little above (about 14 degrees), keeping the camera's distance
  const camUp = (v, deg = 14) => { const a = deg * Math.PI / 180; v.camera.position.set(0, Math.sin(a), Math.cos(a)); v.adjustCameraDistance?.(); v.controls?.update?.(); };
  async function drawSnap(s, ang) {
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
  /* A still of skin s turned by ang. One at a time; urgent ones (on screen now) jump the queue so fast scrolling
     never leaves the visible neighbours waiting behind stale requests. A failed still isn't kept, so it can retry. */
  function snap(s, ang, urgent) {
    const k = s.key + '|' + ang; if (SNAP.has(k)) return Promise.resolve(SNAP.get(k));
    if (!window.skinview3d) return Promise.resolve(null);
    let job = SNAPJ.get(k);
    if (job) { if (urgent) { snapJobs = snapJobs.filter(j => j !== job); snapJobs.unshift(job); } return job.p; }
    job = { k, s, ang }; job.p = new Promise(r => { job.done = r; }); SNAPJ.set(k, job);
    urgent ? snapJobs.unshift(job) : snapJobs.push(job); pumpSnaps(); return job.p;
  }
  async function pumpSnaps() {
    if (snapBusy) return; snapBusy = true;
    while (snapJobs.length) { const j = snapJobs.shift(); let u = null; try { u = await drawSnap(j.s, j.ang); } catch (e) {} SNAPJ.delete(j.k); if (u) SNAP.set(j.k, u); j.done(u); }
    snapBusy = false;
  }
  /* The classes either side of the current one wait in the dim at the back of the stage, turned toward the centre.
     Click one (or the arrows, or scroll over the stage) to bring it forward. */
  function paintSides() {
    const i = CLASSES.indexOf(skCls);
    [['#mw-prev', CLASSES[i - 1], SIDE_ANG], ['#mw-next', CLASSES[i + 1], -SIDE_ANG]].forEach(([sel, c, ang]) => {
      const el = $(sel); el.hidden = !c; if (!c) return;
      const s = equipped(c), img = el.querySelector('img'), k = s.key + '|' + ang, hit = SNAP.get(k);
      el.dataset.c = c; el.setAttribute('aria-label', 'Go to ' + c); el.querySelector('span').innerHTML = `${c}<small>${esc(s.name)}</small>`; img.dataset.k = k;
      if (hit) img.src = hit; else { img.removeAttribute('src'); snap(s, ang, true).then(u => { if (u && img.dataset.k === k) img.src = u; }); }
    });
    $('#mw-nav-prev').hidden = i <= 0; $('#mw-nav-next').hidden = i >= CLASSES.length - 1;
    $('#mw-count').textContent = `${i + 1} / ${CLASSES.length}`;
    // ready for the next step either way: this class from both sides, and the classes two away
    if (!calm) [[CLASSES[i], SIDE_ANG], [CLASSES[i], -SIDE_ANG], [CLASSES[i - 2], SIDE_ANG], [CLASSES[i + 2], -SIDE_ANG]].forEach(([c, a]) => c && snap(equipped(c), a));
  }
  $('#mw-prev').addEventListener('click', () => stepClass(-1));
  $('#mw-next').addEventListener('click', () => stepClass(1));
  $('#mw-nav-prev').addEventListener('click', () => stepClass(-1));
  $('#mw-nav-next').addEventListener('click', () => stepClass(1));

  /* All classes: 27 cards on one screen (9 by 3), each the class's equipped skin, prestige pill, class name, skin
     name and how many skins are unlocked (the line along the bottom fills up). */
  function renderPort() {
    const rows = CLASSES.map(c => { const list = BY[c]; return { c, e: equipped(c), p: CD[c]?.prestige || 0, n: list.length, got: MW ? list.filter(have).length : null }; });
    const tot = rows.reduce((a, r) => a + r.n, 0), got = rows.reduce((a, r) => a + (r.got || 0), 0), pr = rows.filter(r => r.p).length;
    $('#mw-port-sum').textContent = MW ? `${pr} of ${CLASSES.length} prestiged · ${n0(got)} / ${n0(tot)} skins unlocked` : `${n0(tot)} skins. Look up a player to see theirs.`;
    $('#mw-port-grid').innerHTML = rows.map((r, i) => `<button type="button" class="mw-pc${r.p ? ` pr-${r.p}` : ''}${r.c === skCls ? ' on' : ''}" data-c="${r.c}" style="--i:${i}${r.got != null ? `;--own:${(r.got / r.n * 100).toFixed(1)}%` : ''}" title="${r.c}: ${esc(r.e.name)}${r.got != null ? ` · ${r.got} of ${r.n} skins` : ''}. Open in the 3D viewer">
      <span class="mw-pc-art"><img alt="" data-k="${esc(r.e.key)}" decoding="async">${tagHtml(r.c, ' mw-pc-tag')}</span>
      <span class="mw-pc-name">${r.p ? prPill(r.p) : ''}<b>${r.c}</b></span>
      <span class="mw-pc-sub"><span>${esc(r.e.name)}</span>${r.got != null ? `<em>${r.got}/${r.n}</em>` : ''}</span></button>`).join('');
    $$('#mw-port-grid img[data-k]').forEach(img => { const s = ALL.get(img.dataset.k); if (s) snap(s, PORT_ANG).then(u => { if (u) img.src = u; }); });
  }
  function setPort(on) {
    port = on; $('#mw-sk').classList.toggle('port', on); $('#mw-port').hidden = !on; $('#mw-port-btn').setAttribute('aria-pressed', on);
    if (viewer) viewer.renderPaused = on || tab !== 'skins';
    history.replaceState(null, '', location.search + '#skins/' + (on ? 'portfolio' : selCls));
    if (on) { renderPort(); $('#mw-port-back').focus({ preventScroll: true }); } else { paintSkins(); centerRail(true); }
  }
  $('#mw-port-btn').addEventListener('click', () => setPort(true));
  $('#mw-port-back').addEventListener('click', () => setPort(false));
  $('#mw-port-grid').addEventListener('click', e => { const b = e.target.closest('.mw-pc'); if (!b) return; skCls = selCls = b.dataset.c; pinned = hover = null; store.set('litstats_mw_class', selCls); setPort(false); window.LitSFX?.play?.('click'); });

  const skinOf = e => { const b = e.target.closest('.mw-ski'); return b && ALL.get(b.dataset.k); };
  const grid = $('#sk-grid');
  grid.addEventListener('mouseover', e => { const s = skinOf(e); if (!s) return; clearTimeout(leaveT); if (hover !== s) { hover = s; paintStage(); window.LitSFX?.tick?.(900 + BY[s.cls].indexOf(s) * 40, 20); } });
  grid.addEventListener('mouseout', e => { const b = e.target.closest('.mw-ski'); if (!b || e.relatedTarget?.closest?.('.mw-ski') === b) return; clearTimeout(leaveT); leaveT = setTimeout(() => { hover = null; paintStage(); }, 90); });
  grid.addEventListener('click', e => { const s = skinOf(e); if (s) { pinned = s; hover = null; paintStage(); } });
  rail.addEventListener('click', e => { const b = e.target.closest('.mw-sr'); if (!b || b.dataset.c === skCls) return; const d = CLASSES.indexOf(b.dataset.c) - CLASSES.indexOf(skCls);
    skCls = selCls = b.dataset.c; pinned = hover = null; spinStage(Math.sign(d)); paintSkins(); centerRail(); window.LitSFX?.play?.('click'); });
  $('#mw-spin').addEventListener('click', e => { spin = !spin; if (viewer) viewer.autoRotate = spin; e.currentTarget.setAttribute('aria-pressed', spin); });
  $('#mw-pose').addEventListener('click', e => { pose = (pose + 1) % 3; if (!viewer) return; viewer.animation = [new skinview3d.IdleAnimation(), new skinview3d.WalkingAnimation(), new skinview3d.RunningAnimation()][pose]; e.currentTarget.textContent = 'Pose: ' + ['idle', 'walk', 'run'][pose]; });
  function init3d() {
    const canvas = $('#mw-canvas'), box = canvas.parentElement;
    viewer = new skinview3d.SkinViewer({ canvas, width: box.clientWidth || 600, height: box.clientHeight || 600, zoom: 0.66, pixelRatio: dpr() });
    viewer.fov = 38; viewer.controls.enableZoom = false; viewer.controls.enablePan = false; viewer.autoRotate = spin; viewer.autoRotateSpeed = 1.2; viewer.animation = new skinview3d.IdleAnimation();
    camUp(viewer);
    viewer.renderPaused = tab !== 'skins' || port;
    new ResizeObserver(() => { if (box.clientWidth) viewer.setSize(box.clientWidth, box.clientHeight); }).observe(box);
    if (tab === 'skins' && !port) { paintStage(); paintSides(); }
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
  (function boot() { window.skinview3d ? init3d() : setTimeout(boot, 60); })();

  /* ================= planner ================= */
  let goals = store.get('litstats_mw_goals', {}), cpg = store.get('litstats_mw_cpg', 8);
  const saveGoals = () => store.set('litstats_mw_goals', goals);
  function renderPlanner() {
    const rows = Object.keys(goals).filter(c => CLASSES.includes(c)).map(c => {
      const d = CD[c], p = d?.prestige ?? 0, t = Math.max(goals[c], p), coins = Array.from({ length: Math.max(0, t - p) }, (_, i) => MW_PRESTIGE[p + i + 1].coins).reduce((a, b) => a + b, 0);
      const cp = t > p ? Math.max(0, MW_PRESTIGE[t].cp - (d?.cp ?? 0)) : 0;
      return { c, p, t, coins, cp, known: d?.cp != null, done: t <= p };
    });
    const tc = rows.reduce((a, r) => a + r.coins, 0), tp = rows.reduce((a, r) => a + r.cp, 0), have = MW?.stats?.coins ?? null;
    $('#pl-root').innerHTML = `<div class="mw-panel"><div class="mw-panel-bar"><h2>Goals</h2><div class="mw-chips"><button type="button" class="mw-chipbtn" id="pl-near">Add closest 5</button><button type="button" class="mw-chipbtn" id="pl-clear">Clear</button></div></div>
        ${rows.length ? `<div class="mw-scroll"><table class="mw-table"><thead><tr><th>Class</th><th>Now</th><th>Goal</th><th>Coins needed</th><th>Class points needed</th><th>Games</th><th></th></tr></thead><tbody>${rows.map(r => `<tr class="mw-goal" data-c="${r.c}" style="cursor:default"><td><span class="mw-cn">${face(equipped(r.c))}${icon(r.c)}${r.c}</span></td><td>${r.p ? prPill(r.p) : 'None'}${CD[r.c]?.cp != null ? ` · ${n0(CD[r.c].cp)} CP` : ''}</td>
          <td><select data-c="${r.c}">${[1, 2, 3, 4, 5].map(i => `<option value="${i}" ${i === goals[r.c] ? 'selected' : ''}>Prestige ${ROM[i]}</option>`).join('')}</select></td>
          <td>${r.done ? 'Done' : `<span class="mw-coin">${n0(r.coins)}</span>`}</td><td>${r.done ? 'Done' : `<span class="mw-cp">${n0(r.cp)}</span>`}${r.known || r.done ? '' : ' <span class="mw-muted" title="Class points unknown, showing full requirement">*</span>'}</td><td>${r.done ? '—' : n0(Math.ceil(r.cp / (cpg || 1)))}</td><td><button class="mw-x" type="button" data-rm="${r.c}" aria-label="Remove">×</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="mw-empty">Pick classes below to set prestige goals.</p>'}
        <h2 style="margin-top:18px">Add a class</h2><div class="mw-pick">${CLASSES.map(c => `<button type="button" class="mw-pk" data-c="${c}" title="${c}" aria-pressed="${c in goals}">${face(equipped(c))}</button>`).join('')}</div></div>
      <div class="mw-panel mw-sum"><h2>Totals</h2><dl>
        <dt>Coins needed</dt><dd class="mw-coin">${n0(tc)}</dd>
        <dt>Coins you have</dt><dd><span class="mw-coin">${have == null ? '—' : n0(have)}</span>${have != null && tc ? `<br><small>${have >= tc ? 'Enough for every goal' : n0(tc - have) + ' short'}</small>` : ''}</dd>
        <dt>Class points needed</dt><dd class="mw-cp">${n0(tp)}</dd>
        <dt>Estimated games</dt><dd>${n0(Math.ceil(tp / (cpg || 1)))}<br><small>at <input type="number" id="pl-cpg" min="1" max="40" value="${cpg}"> class points per game</small></dd></dl>
        <p class="mw-muted" style="font-size:12px;margin-top:14px">Class points are a requirement, only coins are spent. Wins give 10, being in the game when it ends gives 2, plus small bonuses.</p></div>`;
  }
  $('#pl-root').addEventListener('click', e => {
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
      const r = await fetch(`${api()}/api/player?${q}`);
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
    finally { $('#mw-hero').classList.remove('loading'); }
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
      + heroStat('FKDR', ratio(S.final_kills || 0, S.final_deaths || 0)) + heroStat('Prestiges', gold(tierP, `${pres}<i> / ${maxP}</i>`)) + heroStat('Coins', `<span class="mw-coin">${n0(S.coins)}</span>`);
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
    if (key === 'ArrowRight') { if (i + 1 < btns.length) return selectSkinAt(i + 1); if (stepClass(1)) selectSkinAt(0); return; }
    if (key === 'ArrowLeft') { if (i > 0) return selectSkinAt(i - 1); if (stepClass(-1)) selectSkinAt(1e9); return; }
    if (key === 'ArrowDown') {
      if (Math.floor(i / cols) < lastRow) return selectSkinAt(Math.min(i + cols, btns.length - 1));
      if (stepClass(1)) selectSkinAt(col); return;
    }
    if (key === 'ArrowUp') {
      if (i - cols >= 0) return selectSkinAt(i - cols);
      if (stepClass(-1)) { const nb = $$('#sk-grid .mw-ski'), c2 = gridCols(nb), lr = Math.floor((nb.length - 1) / c2); selectSkinAt(Math.min(lr * c2 + col, nb.length - 1)); }
    }
  }
  window.addEventListener('keydown', e => {
    if (!ARROWS.includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = document.activeElement;
    if (a && a.closest && a.closest('input, select, textarea, [contenteditable="true"]')) return;
    if (a && a.closest && a.closest('#mw-tabs') && a.matches(':focus-visible')) return;
    if (tab === 'classes') { e.preventDefault(); stepClassView(e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1); }
    else if (tab === 'skins' && !port && !(a && a.closest && a.closest('#sk-rail'))) { e.preventDefault(); moveSkin(e.key); }
  }, true);
  // Tabs: left / right between tabs (standard tablist behaviour)
  $('#mw-tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (!e.target.matches(':focus-visible')) return;          // clicked with the mouse: let the page use the arrows
    const tabs = $$('#mw-tabs [data-v]'), i = tabs.findIndex(t => t.dataset.v === tab), n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    e.preventDefault(); show(n.dataset.v); n.focus();
  });

  /* ================= start ================= */
  const [h0, h1] = location.hash.slice(1).split('/'); if (h1 && CLASSES.includes(h1)) selCls = h1;
  show(h0 || 'overview'); if (tab === 'skins' && h1 === 'portfolio') setPort(true);
  const q = new URLSearchParams(location.search).get('player'); if (q) { $('#mw-user').value = q; lookup(q); }
})();