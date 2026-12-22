/* Lit Mines: the page. Plays with IdleCore, saves with /api/idle when signed in. The menus are in idle-panels.js,
   the games in idle-games.js; both plug in through window.LMParts and share the app object A. */
(function () {
  'use strict';
  const C = window.IdleCore, D = window.IdleData, R = D.RULES, ART = window.IdleArt, SEC = window.IdleSecrets || { S: [] };
  const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = LOCAL ? 'http://localhost:3000' : '';
  const $ = (s, el) => (el || document).querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const rand = (a, b) => a + Math.random() * (b - a);
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The game keeps its own copies of the clocks it reads, taken as the page loads: a script that swaps
  // performance.now, Date.now or requestAnimationFrame later changes nothing in here.
  const CLOCK = { pn: performance.now, dn: Date.now, raf: window.requestAnimationFrame };
  const pnow = CLOCK.pn.bind(performance), raf = CLOCK.raf.bind(window);
  const now = () => CLOCK.dn.call(Date);
  let srvOff = 0; // the server's clock minus ours: cooldowns and frenzies are kept in server time
  const srvNow = () => now() + srvOff;
  const oreById = {}; D.ORES.forEach((o, i) => { oreById[o.id] = Object.assign({ i }, o); });
  const itemById = {}; D.ITEMS.forEach((x) => { itemById[x.id] = x; });

  /* ---------- numbers ---------- */
  const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'sx', 'sp', 'Oc', 'No', 'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'sxDc', 'spDc', 'OcDc', 'NoDc', 'Vg']; // lower case s: a capital S reads as 5 in the pixel font
  function fmt(n) {
    if (!isFinite(n) || n <= 0) return '0';
    if (n < 10) return (Math.floor(n * 10) / 10).toString();
    if (n < 1e6) return Math.floor(n).toLocaleString('en-US');
    const e = Math.floor(Math.log10(n) / 3);
    if (e >= SUF.length) return n.toExponential(3).replace('+', '');
    return (Math.floor(n / Math.pow(1000, e) * 1000) / 1000).toFixed(3) + SUF[e];
  }
  const int = (n) => Math.floor(n || 0).toLocaleString('en-US');
  /** A short count for an item slot: 999, 1K, 12.5K, 3M, 1B, 1T, 1Qa (one decimal at most, rounded down). */
  const CNT = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'sx', 'sp', 'Oc', 'No', 'Dc'];
  function cnt(n) {
    n = Math.floor(Number(n) || 0); if (!isFinite(n)) return '0'; if (n < 1000) return String(Math.max(0, n));
    const e = Math.min(CNT.length - 1, Math.floor(Math.log10(n) / 3)), v = Math.floor(n / Math.pow(1000, e) * 10) / 10;
    return (v >= 100 ? String(Math.floor(v)) : String(v)) + CNT[e];
  }
  const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };

  /* ---------- sound: the site's samples plus a CC0 pack for the game ---------- */
  const sfx = (n, o) => { try { if (window.LitSFX) LitSFX.play(n, o); } catch (e) { /* sound is optional */ } };
  const SND = {
    mine: ['mine0', 'mine1', 'mine2', 'mine3', 'mine4'], coins: ['coins'], anvil: ['anvil'], latch: ['latch'], tick: ['tick'], select: ['select'],
    confirm: ['confirm'], error: ['error'], power: ['power'], doom: ['doom'], fail: ['fail'], j1: ['jingle1'], j2: ['jingle2'], j3: ['jingle3'],
    prestige: ['prestige'], pluck: ['pluck'], chop: ['chop'], grass: ['grass'], punch: ['punch'], book: ['book'],
  };
  const GAIN = { mine: .55, coins: .5, anvil: .45, latch: .6, tick: .35, select: .4, confirm: .45, error: .4, power: .45, doom: .55, fail: .5, j1: .45, j2: .45, j3: .5, prestige: .5, pluck: .45, chop: .55, grass: .6, punch: .45, book: .5 };
  let actx = null; const sbuf = {}, sload_ = {}, slast = {};
  const soundOn = () => { try { return !window.LitSFX || LitSFX.enabled; } catch (e) { return true; } };
  const master = () => { try { return window.LitSFX && LitSFX.volume != null ? (LitSFX.volume / 100) * 0.7 : 0.42; } catch (e) { return 0.42; } };
  function sctx() {
    if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { actx = new AC(); } catch (e) { return null; } }
    if (actx.state !== 'running') actx.resume().catch(() => {});
    return actx;
  }
  function sload(f) {
    if (sbuf[f]) return Promise.resolve(sbuf[f]);
    const c = sctx(); if (!c) return Promise.resolve(null);
    return (sload_[f] ||= fetch('sounds/idle/' + f + '.ogg').then((r) => r.arrayBuffer()).then((d) => new Promise((ok, no) => c.decodeAudioData(d, ok, no))).then((buf) => {
      const ch = buf.getChannelData(0), n = Math.min(ch.length, Math.floor(buf.sampleRate * 0.6));
      let sum = 0; for (let i = 0; i < n; i++) sum += ch[i] * ch[i];
      const rms = Math.sqrt(sum / Math.max(1, n)) || 0.05;
      return (sbuf[f] = { buf, norm: Math.max(0.15, Math.min(3, 0.09 / rms)) });
    }).catch(() => null));
  }
  function snd(name, o) {
    if (!soundOn() || !SND[name]) return;
    const t = pnow(); if (t - (slast[name] || 0) < 45) return; slast[name] = t;
    const list = SND[name], f = list[Math.floor(Math.random() * list.length)], c = sctx(); if (!c) return;
    const go = () => {
      const b = sbuf[f]; if (!b || c.state !== 'running') return;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = b.buf; src.playbackRate.value = (o && o.rate) || 1;
      g.gain.value = b.norm * (GAIN[name] || .5) * master() * ((o && o.gain) || 1);
      src.connect(g); g.connect(c.destination); src.start();
    };
    if (sbuf[f]) go(); else sload(f).then(() => { if (pnow() - t < 250) go(); });
  }
  /** A short square-wave note, for the note blocks and the lamps. n: 0..7 on a major scale. */
  function note(n, ms) {
    if (!soundOn()) return; const c = sctx(); if (!c) return;
    const f = 261.63 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12][n % 8] / 12), o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
    o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * master() * 2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (ms || 380) / 1000); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + (ms || 380) / 1000 + 0.02);
  }
  const preload = () => { if (soundOn() && sctx()) Object.values(SND).forEach((l) => l.forEach(sload)); };
  ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, preload, { once: true, capture: true }));

  /* ---------- music: the site's LitMusic ("Cipher", credited in the made-by tooltip). Here it plays whenever its volume is
     above 0, whatever the site's Music setting says; the slider below is the same volume as the one in the site bar. ---------- */
  const musicLevel = () => { try { return window.LitMusic ? LitMusic.volume : 40; } catch (e) { return 40; } };
  const setMusic = (v) => { try { if (window.LitMusic) LitMusic.setVolume(v); } catch (e) { /* music is optional */ } };
  try { if (window.LitMusic) LitMusic.force(true); } catch (e) { /* music is optional */ }

  /* ---------- the Music and SFX sliders in the header. SFX is the site's own sound setting (the speaker in the site
     bar changes the same thing), so the two always agree. Sliding SFX to the left end mutes; the volume is kept. ---------- */
  const sfxLevel = () => (soundOn() && window.LitSFX ? LitSFX.volume : 0);
  function paintSnd() {
    for (const [id, name, v] of [['im-music', 'Music', musicLevel()], ['im-sfx', 'SFX', sfxLevel()]]) {
      const i = $('#' + id), t = $('#' + id + '-t'); if (!i || !t) continue;
      i.value = v; i.setAttribute('aria-valuetext', v > 0 ? v + '%' : 'Off');
      t.textContent = name + ': ' + (v > 0 ? v + '%' : 'OFF');
    }
  }
  if ($('#im-music')) {
    let sfxT = 0;
    $('#im-music').addEventListener('input', (e) => { setMusic(Number(e.target.value) || 0); paintSnd(); const mv = document.getElementById('music-volume'); if (mv) mv.value = e.target.value; });
    $('#im-sfx').addEventListener('input', (e) => {
      const v = Number(e.target.value) || 0;
      if (window.LitSFX) {
        if (v <= 0) { if (soundOn()) LitSFX.toggle(false); }
        else {
          LitSFX.setVolume(v);
          if (!soundOn()) { if (window.LitSettings) LitSettings.set('sfx', 'on'); else try { localStorage.setItem('litstats_sfx', 'on'); } catch (er) { /* ok */ } }
          const hv = document.getElementById('sfx-volume'); if (hv) hv.value = v;
          clearTimeout(sfxT); sfxT = setTimeout(() => snd('select'), 120);
        }
      }
      paintSnd();
    });
    // the site bar's speaker and volume, and another tab, can change these too
    document.addEventListener('lit:settings', (e) => { if (e.detail && e.detail.key === 'sfx') paintSnd(); });
    document.addEventListener('input', (e) => { if (e.target && (e.target.id === 'sfx-volume' || e.target.id === 'music-volume')) paintSnd(); });
    window.addEventListener('storage', (e) => { if (!e.key || /^litstats_(sfx|music)/.test(e.key)) paintSnd(); });
    paintSnd();
  }

  /* ---------- pixel art: CSS sprites cut from one atlas, always at whole-number scales ---------- */
  let ATLAS = null, SCENE = null;
  // an absolute URL: a relative one in a custom property would be read from the stylesheet's folder
  document.documentElement.style.setProperty('--im-atlas', 'url("' + new URL(ART.atlas + (ART.v ? '?v=' + ART.v : ''), location.href).href + '")');
  const sprStyle = (key, sc) => { const m = ART.map[key] || ART.map.missing; return 'width:' + m[2] * sc + 'px;height:' + m[3] * sc + 'px;background-size:' + ART.aw * sc + 'px ' + ART.ah * sc + 'px;background-position:-' + m[0] * sc + 'px -' + m[1] * sc + 'px'; };
  const spr = (key, sc, cls) => '<span class="im-spr' + (cls ? ' ' + cls : '') + '" style="' + sprStyle(key, sc || 2) + '"></span>';
  const sprEl = (key, sc) => { const e = el('span', 'im-spr'); e.style.cssText = sprStyle(key, sc || 2); e.dataset.k = key; return e; };
  const setSpr = (e, key, sc) => { if (e && e.dataset.k !== key + (sc || 2)) { e.dataset.k = key + (sc || 2); e.style.cssText = sprStyle(key, sc || 2); } };
  const GENSPR = ART.gens;
  const oreSpr = (id) => 'ore_' + id;
  const itemSpr = (id) => (oreById[id] ? oreSpr(id) : ART.map['it_' + id] ? 'it_' + id : 'missing');
  const itemName = (id) => (oreById[id] ? oreById[id].name : itemById[id] ? itemById[id].name : id);
  const pickKey = () => 'fk_' + D.FORGE[S.pk || 0].id;
  const skinKey = (id) => (id === 'default' || !id ? pickKey() : 'pick_' + id);
  const tileOf = (key, g, x, y, w) => { const m = ART.map[key] || ART.map.missing; g.drawImage(ATLAS, m[0], m[1], m[2], m[3], x, y, w || m[2], w ? w * m[3] / m[2] : m[3]); };
  const curCache = {};
  /** A cursor picture: the only place a sprite becomes an image URL, once per sprite. */
  function cursorOf(key) {
    if (curCache[key]) return curCache[key];
    const m = ART.map[key] || ART.map.missing, cv = document.createElement('canvas'); cv.width = m[2] * 2; cv.height = m[3] * 2;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(ATLAS, m[0], m[1], m[2], m[3], 0, 0, cv.width, cv.height);
    return (curCache[key] = cv.toDataURL());
  }
  const h1 = (a, b) => { let x = Math.imul(a + 1, 0x9E3779B1) ^ Math.imul(b + 7, 0x85EBCA6B); x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 12; return ((x >>> 0) % 1000) / 1000; };

  /* ---------- state ---------- */
  const LS = 'litmines_v2', CFG = 'litmines_cfg2';
  let S = null, mode = 'guest', user = null, member = false, paused = false;
  let cfg = { buyQ: null, autoOpen: false, autoPrestige: false, autoRaid: false, lastRaid: 'dungeon', target: 10, qty: 1, moon: 0, moons: [], bedAt: null, games: {}, flagMode: false, scroll: {}, ach: 'all' };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(CFG) || '{}')); } catch (e) { /* defaults */ }
  const saveCfg = () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) { /* storage blocked */ } };
  /* Supporter perks are on unless the supporter switched one off (Looks > Supporter perks): pOpenAll, pQueue, pBulk,
     pOff (longer offline time and income), pBadge (board badge), pAlerts (tab title alerts). skipReel is opt-in. */
  const perk = (k) => member && cfg[k] !== false;
  let hitCount = 0, special = null, lastAct = now(), bedDown = 0, noRender = false;
  const TAB = Math.random().toString(36).slice(2, 10);
  const seedNew = () => (crypto.getRandomValues(new Uint32Array(1))[0] || 1) >>> 0;
  const inFrenzy = () => srvNow() < (S.fzU || 0);
  const mult = () => (inFrenzy() ? R.frenzyMul : 1);
  /** Start (or lengthen) a frenzy: n of them, back to back. */
  function frenzy(n) { S.fzU = Math.max(S.fzU || 0, srvNow()) + R.frenzySecs * 1000 * n; }

  function loadLocal() {
    try {
      const j = JSON.parse(localStorage.getItem(LS) || 'null');
      if (j && j.s && j.s.v >= 2) return C.migrate(j.s);
    } catch (e) { /* corrupt save: start over */ }
    return null;
  }
  let localAt = 0;
  function saveLocal() {
    if (!S || paused) return;
    S.hitB = hitCount;
    if (mode !== 'synced') S.t = now();
    try { localStorage.setItem(LS, JSON.stringify({ s: S })); } catch (e) { /* storage blocked */ }
    localAt = now();
  }

  /* ---------- the app object the other files plug into ---------- */
  const A = {
    C, D, R, ART, $, el, esc, fmt, int, cnt, mmss, rand, pickOne, reduce, now, pnow, raf, srvNow, snd, sfx, note, spr, sprEl, setSpr, oreSpr, itemSpr, itemName, oreById, itemById, skinKey,
    get S() { return S; }, get cfg() { return cfg; }, get member() { return member; }, perk, get mode() { return mode; }, get user() { return user; },
    saveCfg, toast, banner, shake, flash, stars, emit, fxAt, newAch, dirty, event: fire, egg, achToast, held: setHeld, frenzy, inFrenzy, mult, api: API, secrets: SEC.S || [],
    tabs: {}, games: {}, showTab: null, upd: null, layer: null, openLayer: null, closeLayer: null, blockFx: [192, 160], paint: () => paint(true), status, send: null, refreshAll: null,
  };
  // Only a local test build hands the whole game to the page (the smoke tests drive it through LM; ?live=1 shows what the site gets).
  window.LM = LOCAL && !/[?&]live=1(&|$)/.test(location.search) ? A : { get dev() { return A.dev; }, get qa() { return A.qa; } };

  /* ---------- toasts, banners, effects ---------- */
  function toast(msg, cls, icon) {
    const box = $('#im-toasts'); if (!box) return;
    const t = el('div', 'im-toast ' + (cls || ''), (icon ? spr(icon, 2) : '') + '<div>' + msg + '</div>');
    box.appendChild(t); setTimeout(() => t.remove(), 4300);
    while (box.children.length > 4) box.firstChild.remove();
  }
  /** The Minecraft "Advancement Made!" toast: the item in its frame, the name in yellow. */
  function achToast(name, icon, frame, ap, head, id) {
    const fr = 'fr_' + (frame === 'c' ? 'challenge' : frame === 'g' ? 'goal' : 'task') + '_on';
    toast('<span class="c-y">' + esc(head || (frame === 'c' ? 'Challenge Complete!' : frame === 'g' ? 'Goal Reached!' : 'Advancement Made!')) + '</span><br>' + esc(name) + (ap ? ' <span class="c-a">+' + ap + ' AP</span>' : ''),
      'ach' + (frame === 'c' ? ' ch' : ''), null);
    const box = $('#im-toasts'), t = box && box.lastChild;
    if (t) {
      const f = el('span', 'im-frame'); f.innerHTML = spr(fr, 2) + spr(icon || 'i_star', 2, 'in'); t.insertBefore(f, t.firstChild);
      // click it to open the Advancements menu and land on this one
      t.classList.add('go'); t.title = 'Show in Advancements'; t.addEventListener('click', () => { snd('select'); showAdvancement(id); t.remove(); });
    }
    sfx(frame === 'c' ? 'levelup' : 'xp'); paintAP();
  }
  /** Open the Advancements menu with the filter off if it would hide this one, scroll to it and flash it. */
  /** id: an achievement id, 'egg:<id>', 'sec:<id>' or 'quest:<id>' (a mission opens the Journal instead). */
  function showAdvancement(id) {
    if (layer && !layer.hidden && !layer.dataset.lock) closeLayer();
    const q = /^quest:/.test(id || '');
    if (!q && cfg.ach && cfg.ach !== 'all') { cfg.ach = 'all'; saveCfg(); }
    if (q) showTab('journal', 'quests');
    else if (tab === 'ach') { panel.innerHTML = ''; A.tabs.ach.build(panel); } else showTab('ach');
    const sel = q ? '.im-quest[data-q="' + id.slice(6) + '"]' : '.im-adv[data-a="' + id + '"]';
    const r = id && panel.querySelector(sel); if (!r) return;
    const pr = panel.getBoundingClientRect(), rr = r.getBoundingClientRect();
    panel.scrollTop += rr.top - pr.top - (panel.clientHeight - rr.height) / 2;
    r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash');
  }
  function banner(text, color) {
    const sc = $('#im-scene'); sc.querySelectorAll('.im-banner').forEach((x) => x.remove());
    const b = el('div', 'im-banner', esc(text)); b.style.setProperty('--c', color || '#55ffff');
    sc.appendChild(b); setTimeout(() => b.remove(), 1600);
  }
  function shake() { if (reduce) return; const s = $('#im-scene'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); }
  function flash(color) { if (reduce) return; const s = $('#im-scene'); s.style.setProperty('--flash', color || '#fff'); s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); }
  function newAch() {
    const got = C.checkAch(S);
    got.forEach((a) => achToast(a.name, a.i, a.f, a.ap, null, a.id));
    if (got.length) { dirty('ach'); if (A.tabs.ach && tab === 'ach') A.tabs.ach.upd(true); }
    return got.length;
  }
  function egg(id) {
    if (!C.addEgg(S, id)) return false;
    const e = D.EGGS.find((x) => x.id === id);
    achToast(e.name, 'i_star', 't', e.ap, null, 'egg:' + id); dirty('egg');
    return true;
  }

  /* ---------- particles: one canvas, a pool of particles, drawn only while something moves ---------- */
  const fxc = $('#im-fx'), fg = fxc.getContext('2d'), FW = 384, FH = 320, parts = [];
  fg.imageSmoothingEnabled = false;
  function fxAt(ev) { const r = $('#im-scene').getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * FW, (ev.clientY - r.top) / r.height * FH]; }
  const BLOCK_FX = A.blockFx;
  function emit(x, y, o) {
    if (reduce) return;
    for (let i = 0; i < o.n; i++) {
      const p = parts.length >= 260 ? parts.shift() : {};
      const a = o.dir != null ? o.dir + rand(-o.spread, o.spread) : rand(0, Math.PI * 2), sp = rand(o.speed * 0.35, o.speed), life = Math.floor(rand(o.life[0], o.life[1]));
      p.x = x + rand(-(o.jit || 0), o.jit || 0); p.y = y + rand(-(o.jit || 0), o.jit || 0); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - (o.lift || 0);
      p.g = o.g == null ? 0.22 : o.g; p.life = life; p.max = life; p.s = Math.round(rand(o.size[0], o.size[1])); p.c = o.colors[i % o.colors.length]; p.glow = !!o.glow; p.star = !!o.star; p.drag = o.drag || 0.985;
      parts.push(p);
    }
  }
  function chips(x, y, ore, n, big) {
    emit(x, y, { n, colors: [ore.c[1], ore.c[2], ore.c[0]], speed: big ? 7 : 4.5, size: big ? [4, 8] : [3, 5], life: [26, 46], g: 0.32, lift: 2.2, jit: big ? 18 : 4 });
    if (big) emit(x, y, { n: Math.ceil(n * 0.6), colors: ['#ffffff', '#fff3a0', '#ffb02a'], speed: 9, size: [2, 3], life: [10, 20], g: 0.12, glow: true, jit: 3 });
  }
  function stars(x, y, color, n) { emit(x, y, { n, colors: [color, '#ffffff'], speed: 5, size: [3, 4], life: [40, 70], g: -0.02, star: true, glow: true, jit: 30, drag: 0.95 }); }
  let fxDirty = false;
  function stepFx() {
    if (!parts.length) { if (fxDirty) { fg.clearRect(0, 0, FW, FH); fxDirty = false; } return; }
    fxDirty = true; fg.clearRect(0, 0, FW, FH);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy;
      if (--p.life <= 0 || p.y > FH + 10) { parts.splice(i, 1); continue; }
      const x = Math.round(p.x), y = Math.round(p.y);
      fg.globalAlpha = Math.min(1, p.life / p.max * 1.6); fg.globalCompositeOperation = p.glow ? 'lighter' : 'source-over'; fg.fillStyle = p.c;
      if (p.star) { fg.fillRect(x - p.s, y, p.s * 2 + 1, 1); fg.fillRect(x, y - p.s, 1, p.s * 2 + 1); fg.fillRect(x - 1, y - 1, 3, 3); }
      else fg.fillRect(x, y, p.s, p.s);
    }
    fg.globalAlpha = 1; fg.globalCompositeOperation = 'source-over';
  }
  const TRAIL_FX = {
    dust: { colors: ['#b4bacb', '#8d93a6'], g: 0.05, size: [2, 3] }, spark: { colors: ['#fff3a0', '#ffd24a', '#ffffff'], g: 0.02, size: [2, 3], glow: true },
    ember: { colors: ['#ff7a1a', '#ffb02a', '#ff4a1a'], g: -0.06, size: [2, 4], glow: true }, heart: { colors: ['#ff5a7a', '#ff9ab0'], g: -0.04, size: [3, 4] },
  };
  let trailT = 0;
  $('#im-scene').addEventListener('pointermove', (e) => {
    if (!S || S.trail === 'none' || !TRAIL_FX[S.trail] || reduce) return;
    const t = pnow(); if (t - trailT < 40) return; trailT = t;
    const f = TRAIL_FX[S.trail], [x, y] = fxAt(e);
    emit(x - 6, y - 6, { n: 2, colors: f.colors, speed: 0.9, size: f.size, life: [22, 40], g: f.g, glow: f.glow, jit: 3, drag: 0.96 });
  }, { passive: true });
  function popNum(text, x, y, big, color) {
    const box = $('#im-pops'); while (box.children.length > 30) box.firstChild.remove();
    const p = el('div', 'im-pop' + (big ? ' big' : ''), esc(text)); p.style.left = x + 'px'; p.style.top = y + 'px'; if (color) p.style.setProperty('--c', color);
    box.appendChild(p); setTimeout(() => p.remove(), 1000);
  }
  A.popNum = popNum;
  function sceneXY(ev) { const r = $('#im-scene').getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
  function blockXY() { const r = $('#im-block').getBoundingClientRect(), s = $('#im-scene').getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.top - s.top + r.height / 2]; }

  /* ---------- secrets: the page hashes what you do; a match opens a sealed entry ---------- */
  const SECID = {}; (SEC.S || []).forEach((e) => { SECID[e.id] = e; });
  const enc = new TextEncoder(), hashCache = new Map();
  const subtle = window.crypto && crypto.subtle;
  const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
  async function sha(s) { return subtle ? subtle.digest('SHA-256', enc.encode(s)) : null; }
  async function idOf(on) {
    if (hashCache.has(on)) return hashCache.get(on);
    const d = await sha('lm1:id:' + on), id = d ? hex(d).slice(0, 12) : '';
    if (hashCache.size > 4000) hashCache.clear();
    hashCache.set(on, id); return id;
  }
  /** Open a sealed entry with the trigger that matched it: { key, pay } or null. */
  async function openSecret(e, on) { const kb = await sha('lm1:key:' + on); return kb ? openWith(e, new Uint8Array(kb)) : null; }
  async function openWith(e, kb) {
    try {
      const raw = Uint8Array.from(atob(e.c), (c) => c.charCodeAt(0));
      const key = await subtle.importKey('raw', kb, 'AES-GCM', false, ['decrypt']);
      const pt = await subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12) }, key, raw.subarray(12));
      return { key: hex(kb), pay: JSON.parse(new TextDecoder().decode(pt)) };
    } catch (err) { return null; }
  }
  /** Open the secrets this save already found, with the keys it kept (for their names and recipes). */
  async function openKnown() {
    if (!subtle || !S) return;
    for (const id of Object.keys(S.sk || {})) {
      const e = SECID[id], k = S.sk[id]; if (!e || FOUND[id] || !/^[0-9a-f]{64}$/.test(k)) continue;
      const got = await openWith(e, Uint8Array.from(k.match(/../g), (h) => parseInt(h, 16)));
      if (got) FOUND[id] = got.pay;
    }
    if (A.tabs[tab] && (tab === 'ach' || tab === 'work' || tab === 'board')) showTab(tab);
  }
  const FOUND = {}; // payloads opened this visit (recipes the crafting grid can now make)
  A.found = FOUND;
  /** Something happened. Checks it, with what you hold, the hour and the moon, against the sealed list. */
  async function fire(base) {
    if (!subtle || !SEC.S || !SEC.S.length || !S) return null;
    const vars = [base];
    if (new Date().getHours() < 5) vars.push(base + '#night');
    vars.push(base + '#moon' + (cfg.moon || 0));
    if (S.held) vars.push(base + '#hold:' + S.held);
    for (const on of vars) {
      const id = await idOf(on), e = SECID[id];
      if (!e) continue;
      const got = await openSecret(e, on); if (!got) continue;
      FOUND[id] = got.pay;
      if (S.sk[id]) return { id, pay: got.pay }; // already found: still opens the recipe
      S.sk[id] = got.key;
      secretFx(got.pay, e, id); dirty('secret');
      C.questAdvance(S); newAch();
      return { id, pay: got.pay };
    }
    return null;
  }
  function secretFx(p, e, id) {
    achToast(p.n || 'Secret', e.k === 'recipe' ? itemSpr(Object.keys(p.out || {})[0] || 'i_book') : 'i_eye', 'c', e.ap, 'Secret Found!', id ? 'sec:' + id : null);
    if (p.msg) setTimeout(() => toast(esc(p.msg)), 700);
    const fx = p.fx, sc = $('#im-scene');
    if (fx === 'ghost') ghost();
    else if (fx === 'flip') { sc.classList.add('flip'); setTimeout(() => sc.classList.remove('flip'), 5000); }
    else if (SHEEP_FX[fx]) sheepLook(fx);
    else if (fx === 'lobby') { saveLocal(); setTimeout(() => location.reload(), 1500); }
    else if (fx === 'creeper') creeperVisit(true);
    else if (fx === 'glow') { flash('#c85cff'); stars(BLOCK_FX[0], BLOCK_FX[1], '#d9a8ff', 30); }
    else { banner(String(p.n || 'SECRET').toUpperCase(), '#d9a8ff'); flash('#d9a8ff'); }
  }
  /* pokes: every click on something in the world is counted; some counts mean something */
  const lastPokes = [];
  function poke(target, ev) {
    S.pok[target] = (S.pok[target] || 0) + 1;
    lastPokes.push(target); if (lastPokes.length > 3) lastPokes.shift();
    fire('poke:' + target); fire('poke:' + target + ':' + S.pok[target]);
    if (lastPokes.length === 3) fire('seq:' + lastPokes.join('>'));
    if (S.held) fire('use:' + S.held + '@' + target);
    return ev;
  }
  /* groups: touching every member of one (every tree, every ore in the wall, every landmark...) is an event too,
     and so is using what you hold on every member. used: the held item did something (false when it was refused). */
  const groupSeen = {}, groupFired = new Set();
  function touch(group, member, all, used) {
    const once = (k, set) => { set.add(member); if (!groupFired.has(k) && all.every((m) => set.has(m))) { groupFired.add(k); fire(k); } };
    once('pokeall:' + group, groupSeen[group] || (groupSeen[group] = new Set()));
    if (!S.held || used === false) return;
    const k = S.held + '@' + group; once('useall:' + k, groupSeen[k] || (groupSeen[k] = new Set()));
  }

  /* ---------- held items: click one in the chest, then click the world ---------- */
  function setHeld(id) {
    S.held = id && (S.inv[id] || 0) > 0 ? id : null;
    const h = $('#im-hand'); setSpr($('.im-spr', h), S.held ? itemSpr(S.held) : skinKey(S.skin));
    $('#im-hand-n').textContent = S.held ? itemName(S.held) : 'Hand';
    h.classList.toggle('on', !!S.held);
    setCursor();
  }
  function setCursor() {
    if (!ATLAS) return;
    const k = S.held ? itemSpr(S.held) : skinKey(S.skin), c = 'url(' + cursorOf(k) + ') 4 4';
    $('#im-block').style.cursor = c + ', pointer'; $('#im-scene').style.cursor = c + ', auto';
  }
  $('#im-hand').addEventListener('click', () => {
    if (!S.held) { snd('select'); showTab('work', 'chest'); return; }
    const use = D.ACTS.find((a) => a.target === 'me' && a.consume && a.consume[S.held]);
    if (use) { doAct(use.id); return; }
    setHeld(null); snd('tick');
  });
  $('#im-scene').addEventListener('contextmenu', (e) => { if (S.held) { e.preventDefault(); setHeld(null); } });
  /** Do a world action now; shows what it gave. */
  function doAct(id, ev) {
    const a = D.ACTS.find((x) => x.id === id);
    const r = C.act(S, id, srvNow());
    if (!r) {
      const left = a && S.last[id] ? a.every * 1000 - (srvNow() - S.last[id]) : 0;
      if (left > 0 && a.every > 2) toast(esc(a.name) + ': ready in ' + Math.ceil(left / 1000) + 's.');
      snd('error'); return null;
    }
    const gotTxt = Object.keys(r.loot).map((k) => '+' + r.loot[k] + ' ' + itemName(k)).join(', ');
    if (ev) { const [x, y] = sceneXY(ev); if (gotTxt) popNum(gotTxt, x - 20, y - 16, false, '#fff3a0'); }
    else if (gotTxt) toast(esc(gotTxt), '', itemSpr(Object.keys(r.loot)[0]));
    if (r.fz) { frenzy(r.fz); banner('FRENZY x' + R.frenzyMul + '!', '#ffd24a'); flash('#ffd24a'); snd('power'); }
    if (r.dust) toast('+' + r.dust + ' Mystery Dust', '', 'i_dust');
    if (r.broke) { toast('Your ' + esc(itemName(a.tool)) + ' broke.', 'warn', itemSpr(a.tool)); sfx('break'); if (S.held === a.tool && !S.inv[a.tool]) setHeld(null); }
    if (S.held && !S.inv[S.held]) setHeld(null);
    if (r.lore) setTimeout(() => A.lorePage && A.lorePage(r.lore), 400);
    C.questAdvance(S); newAch(); dirty('act');
    if (A.tabs[tab] && A.tabs[tab].upd) A.tabs[tab].upd(true);
    return r;
  }
  A.doAct = doAct;
  A.paintAP = () => paintAP(); A.paintStatus = () => paintStatus(); A.paintSyn = () => paintSyn(); A.newBlock = () => newBlock(); A.drawBlock = () => drawBlock(); A.drawWorld = () => drawWorld();

  /* ---------- the world: sky, village, headframe, the wall, landmarks ---------- */
  const wc = $('#im-world'), wx = wc.getContext('2d');
  wx.imageSmoothingEnabled = false;
  const BG = ['bg_stone', 'bg_nether', 'bg_end', 'bg_deep'];
  const FILL = [
    [['stone', 60], ['coal', 14], ['iron', 9], ['gold', 5], ['redstone', 5], ['lapis', 3], ['diamond', 3], ['emerald', 1]],
    [['bg', 70], ['quartz', 22], ['debris', 8]], [['bg', 70], ['chorus', 24], ['dragon', 6]], [['bg', 66], ['sculk', 26], ['echo', 6], ['star', 2]],
  ];
  const wallKey = (t, r) => { const f = FILL[t], tot = f.reduce((a, x) => a + x[1], 0); let v = r * tot; for (const x of f) { if ((v -= x[1]) < 0) return x[0] === 'bg' || x[0] === 'stone' ? BG[t] : oreSpr(x[0]); } return BG[t]; };
  /* where the landmarks show in the wall once you have dug that far (tile column, row) */
  const MARKPOS = { lake: [1, 3], dungeon: [10, 3], temple: [2, 0], hut: [9, 0], geode: [0, 5], city: [11, 5], hold: [5, 5], ruin: [0, 1], fortress: [11, 1], endship: [3, 4], shrieker: [8, 4] };
  /* The village grass and leaves take the colours of the realm you mine in: green, crimson nylium, chorus purple, sculk. */
  const GRASS_FROM = ['#b6ee78', '#78c84a', '#4aa23c', '#2f7a35', '#1f4a2a'];
  const GRASS_TO = [null,
    ['#f0707a', '#c0303e', '#8a1a2a', '#5e1020', '#3a0a14'],
    ['#ecdcff', '#b48ad8', '#8a5fa8', '#6a4088', '#3e2458'],
    ['#6ff6e6', '#22a0a0', '#0f6a72', '#0b4450', '#062a32']];
  const SCENES = [];
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  /** The village backdrop for realm t (made once from the scene picture, by swapping the grass colours). */
  function sceneFor(t) {
    if (!t || !SCENE || !SCENE.width || !GRASS_TO[t]) return SCENE;
    if (SCENES[t]) return SCENES[t];
    const c = document.createElement('canvas'); c.width = SCENE.width; c.height = SCENE.height;
    const g = c.getContext('2d'); g.drawImage(SCENE, 0, 0);
    try {
      const im = g.getImageData(0, 0, c.width, c.height), d = im.data, map = new Map();
      GRASS_FROM.forEach((f, i) => map.set(hexRgb(f).join(','), hexRgb(GRASS_TO[t][i])));
      for (let i = 0; i < d.length; i += 4) { const to = map.get(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); if (to) { d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; } }
      g.putImageData(im, 0, 0);
    } catch (e) { return SCENE; }
    return (SCENES[t] = c);
  }
  /** The repeat find at a realm landmark, if it has one. */
  const markAct = (id) => D.ACTS.find((a) => a.target === id && !a.once) || null;
  const TORCH = [8, 1];
  const covered = (c, r) => (c >= 4 && c <= 7 && r <= 3) || (r === 2);
  let frameN = 0, wallOres = [], worldTier = -1;
  const wallKind = 'ore';
  const cloudX = () => Math.floor((frameN / 2) % 236) - 40;
  const TREES = [[131, 35], [157, 35], [179, 35]];
  const sheared = {}; // tree index -> until (the leaves grow back)
  function drawWorld() {
    if (!ATLAS || !S || noRender) return;
    const t = C.tierOf(S), g = wx;
    if (t !== worldTier) { worldTier = t; Object.keys(groupSeen).forEach((k) => { if (k.indexOf('wall-') >= 0) delete groupSeen[k]; }); groupFired.clear(); }
    g.clearRect(0, 0, 192, 160);
    const sc = sceneFor(t); if (sc && sc.width) g.drawImage(sc, 0, 0);
    TREES.forEach(([x, y], i) => { if (sheared[i] > now()) { g.fillStyle = '#0c1030'; g.globalAlpha = 0.55; g.fillRect(x - 6, y - 12, 13, 10); g.globalAlpha = 1; } });
    g.drawImage(ATLAS, ART.map.cloud[0], ART.map.cloud[1], 32, 12, cloudX(), 7, 32, 12);
    tileOf('moon' + (cfg.moon || 0), g, 164, 4);
    tileOf(bedDown > now() ? 'bedx' : 'bed', g, 44, 31);
    const ores = [];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 12; c++) {
      const k = wallKey(t, h1(c + t * 17, r + 3)); tileOf(k, g, c * 16, 64 + r * 16);
      if (!covered(c, r) && k.indexOf('ore_') === 0) ores.push(c + ',' + r);
    }
    g.fillStyle = '#0a0912'; g.fillRect(88, 44, 16, 5);
    for (let r = 0; r < 5; r++) for (let c = 4; c < 8; c++) tileOf('cave', g, c * 16, 48 + r * 16);
    g.fillStyle = '#4a3022'; g.fillRect(88, 48, 1, 80); g.fillRect(103, 48, 1, 80);
    for (let y = 50; y < 128; y += 5) { g.fillStyle = '#6b4630'; g.fillRect(88, y, 16, 1); }
    const owned = []; for (let i = S.gens.length - 1; i >= 0; i--) if (S.gens[i] > 0 && owned.length < 8) owned.push(i);
    tunnels = [];
    for (let k = 0; k < 8; k++) {
      const left = k % 2 === 0, slot = Math.floor(k / 2), x = left ? (3 - slot) * 16 : 128 + slot * 16, y = 96;
      tileOf('cave', g, x, y);
      if (owned[k] != null) { const bob = ((frameN >> 2) + k) % 2 ? 0 : -1; tileOf(GENSPR[owned[k]], g, x, y + bob); tunnels.push({ x, y, gen: owned[k] }); }
    }
    // landmarks you have reached sit in the wall; the ones you have not visited glint
    D.MARKS.forEach((m) => {
      if (!C.markReached(S, m.id) || !MARKPOS[m.id]) return; const [c, r] = MARKPOS[m.id];
      tileOf('mk_' + m.id, g, c * 16, 64 + r * 16);
      const k = ores.indexOf(c + ',' + r); if (k >= 0) ores.splice(k, 1);
      const enc = D.ACTS.find((a) => a.mark === m.id && a.once), rep = markAct(m.id);
      // a glint: a first visit waiting, or a repeat find that is ready again
      const glint = (enc && !S.uses[enc.id]) || (rep && enc && S.uses[enc.id] && !(S.last[rep.id] && srvNow() - S.last[rep.id] < rep.every * 1000));
      if (glint && (frameN >> 2) % 2) { g.fillStyle = '#fff3a0'; g.fillRect(c * 16 + 13, 64 + r * 16 + 1, 2, 2); }
    });
    if (C.markReached(S, 'hut')) { tileOf('it_rtorch', g, TORCH[0] * 16, 64 + TORCH[1] * 16); const k = ores.indexOf(TORCH.join(',')); if (k >= 0) ores.splice(k, 1); }
    wallOres = ores;
    drawLife(g);
    const mx = 112 + Math.abs(((frameN / 2) % 40) - 20);
    tileOf((frameN >> 2) % 2 ? 'miner1' : 'miner0', g, mx, 31);
    const hk = S.skin && S.skin !== 'default' && ART.map['held_' + S.skin] ? 'held_' + S.skin : 'held_' + D.FORGE[S.pk || 0].id;
    if (ART.map[hk]) tileOf(hk, g, mx + 10, 34); // the pickaxe in his hand: the forge's, or the skin you wear
    g.globalAlpha = 0.8;
    for (let i = 1; i <= 3; i++) { const o = D.ORES[C.oreAt(S.seed, S.breaks + i, t, S.pres)]; tileOf(oreSpr(o.id), g, 72 + (i - 1) * 16, 108, 16); }
    g.globalAlpha = 1;
    if (hitCount === 0 && !reduce) tileOf('sel', g, 72, 56, 48);
  }
  let tunnels = [];
  /* clicking the world itself */
  wc.addEventListener('pointerdown', (e) => {
    if (paused) return;
    const r = wc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 192, y = (e.clientY - r.top) / r.height * 160, [fx, fy] = fxAt(e);
    lastAct = now();
    if (lifeClick(x, y, e, fx, fy)) return;
    // landmarks and the torch
    for (const m of D.MARKS) {
      if (!C.markReached(S, m.id) || !MARKPOS[m.id]) continue; const [c, rr] = MARKPOS[m.id];
      if (x >= c * 16 && x < c * 16 + 16 && y >= 64 + rr * 16 && y < 80 + rr * 16) { landmark(m, e); touch('mark', m.id, C.marks(S)); return; }
    }
    if (C.markReached(S, 'hut') && x >= TORCH[0] * 16 && x < TORCH[0] * 16 + 16 && y >= 64 + TORCH[1] * 16 && y < 80 + TORCH[1] * 16) { poke('redstone_torch'); snd('latch'); emit(fx, fy, { n: 8, colors: ['#ff2a1a', '#ff8a74'], speed: 2, size: [2, 3], life: [20, 40], g: -0.05, glow: true }); return; }
    // the generators in the tunnels
    for (const tn of tunnels) if (x >= tn.x && x < tn.x + 16 && y >= tn.y && y < tn.y + 16) {
      const id = GENSPR[tn.gen]; poke(id); touch('tunnel', tn.gen, tunnels.map((q) => q.gen));
      if (id === 'tnt' && S.held === 'flint_steel') { if (doAct('ignite_tnt', e)) { flash('#ffffff'); shake(); snd('punch'); emit(fx, fy, { n: 30, colors: ['#ffb02a', '#ff4a1a', '#ffffff', '#8d93a6'], speed: 7, size: [3, 6], life: [20, 40], g: 0.2 }); } }
      else snd('tick');
      return;
    }
    // ore in the wall: click every one for Full House
    const c = Math.floor(x / 16), rr = Math.floor((y - 64) / 16), key = c + ',' + rr;
    if (y >= 64 && wallOres.includes(key)) {
      snd('mine', { rate: 1.3, gain: 0.5 }); emit(fx, fy, { n: 5, colors: ['#b4bacb', '#8d93a6'], speed: 3, size: [2, 3], life: [14, 26], g: 0.3 });
      touch('wall-' + wallKind, key, wallOres);
      return;
    }
    if (y >= 44 && y <= 50 && !(x >= 86 && x <= 106)) { poke('grass'); snd('grass'); emit(fx, fy, { n: 10, colors: ['#78c84a', '#4aa23c', '#b6ee78'], speed: 3, size: [2, 3], life: [20, 34], g: 0.2, lift: 1.5 }); egg('grass'); return; }
    for (let i = 0; i < TREES.length; i++) {
      const [tx, ty] = TREES[i];
      if (Math.hypot(x - tx, y - ty) >= 8) continue;
      poke('tree');
      let did = true;
      if (S.held === 'shears') {
        did = !!doAct('shear_tree', e);
        if (did) { sheared[i] = now() + 15000; snd('chop'); emit(fx, fy, { n: 14, colors: ['#4aa23c', '#2f7a35', '#78c84a'], speed: 3, size: [2, 3], life: [30, 50], g: 0.08 }); }
      } else if (doAct('punch_tree', e)) { snd('chop'); emit(fx, fy, { n: 8, colors: ['#6b4630', '#8a5f3f'], speed: 3, size: [2, 3], life: [20, 34], g: 0.25 }); }
      touch('tree', i, TREES.map((q, j) => j), did);
      egg('tree'); return;
    }
    if (x >= 7 && x <= 39 && y >= 20 && y <= 46) { poke('cabin'); snd('punch', { gain: 0.5 }); bubble('Nobody is home. Probably mining.', e.clientX - $('#im-scene').getBoundingClientRect().left, y / 160 * $('#im-scene').clientHeight, 2200); egg('cabin'); return; }
    const cx0 = cloudX(); if (x >= cx0 && x <= cx0 + 32 && y >= 6 && y <= 19) { poke('cloud'); emit(fx, fy, { n: 10, colors: ['#a898d0', '#ffffff'], speed: 2, size: [2, 4], life: [30, 50], g: 0 }); egg('cloud'); }
  });
  /* ---------- village life: a cat on the roof, a chicken, a campfire, bats in the mine, fireflies at night ---------- */
  // the cat sits warming itself by the campfire, between the bed and the shaft (feet on the grass line, row 47)
  const CAT = [72, 33], FIRE = [60, 32];
  /* the village grows with you: each of these shows up at the prestige its egg names (P0 chicken, P1 campfire,
     P2 bats, P3 the cat, P5 fireflies) */
  const lifeOn = (id) => { const e = D.EGGS.find((x) => x.id === id); return !!S && (S.pres || 0) >= ((e && e.pres) || 0); };
  const chickX = () => { const p = (frameN / 3) % 80; return 140 + (p < 40 ? p : 80 - p); };
  const chickFlip = () => (frameN / 3) % 80 >= 40;
  // a bat crosses the mine every 40 seconds or so, for 5 seconds; its path is the same for everyone at that moment
  function batAt() {
    const t = now() / 1000, cyc = Math.floor(t / 40), ph = t - cyc * 40; if (ph > 5) return null;
    const dir = cyc % 2 ? 1 : -1, x = dir > 0 ? -16 + ph * 42 : 192 - ph * 42, y = 54 + Math.sin(ph * 5) * 6 + (cyc % 3) * 14;
    return [x, y];
  }
  const batFlight = { n: -1, hits: 0 }; // clicks on the bat of the current flight
  const nightNow = () => { const h = new Date().getHours(); return h >= 19 || h < 6; };
  const FLIES = [[120, 30], [146, 26], [170, 30], [60, 26], [186, 22]];
  const flyAt = (i) => { const [bx, by] = FLIES[i], t = frameN / 8 + i * 2; return [bx + Math.sin(t) * 5, by + Math.cos(t * 1.3) * 4]; };
  let flyGone = {};
  function drawLife(g) {
    if (lifeOn('cat')) tileOf('cat', g, CAT[0], CAT[1]);
    if (lifeOn('campfire')) tileOf((frameN >> 1) % 2 ? 'fire0' : 'fire1', g, FIRE[0], FIRE[1]);
    if (lifeOn('campfire') && !reduce && frameN % 3 === 0) { g.fillStyle = 'rgba(200,200,210,.35)'; g.fillRect(FIRE[0] + 7 + ((frameN >> 2) % 3), FIRE[1] - ((frameN >> 1) % 8), 2, 2); }
    const cx = chickX();
    if (chickFlip()) { g.save(); g.translate(cx * 2 + 16, 0); g.scale(-1, 1); tileOf('chicken', g, cx, 33); g.restore(); } else tileOf('chicken', g, cx, 33);
    const b = lifeOn('bat') && batAt(); if (b) tileOf((frameN >> 1) % 2 ? 'bat0' : 'bat1', g, Math.round(b[0]), Math.round(b[1]));
    if (lifeOn('firefly') && nightNow()) FLIES.forEach((f, i) => { if (flyGone[i] > now()) return; const [x, y] = flyAt(i); g.fillStyle = (frameN + i * 3) % 6 < 4 ? '#f6ff8a' : '#8a9a30'; g.fillRect(Math.round(x), Math.round(y), 1, 1); });
  }
  const STORIES = ['The hermit says the first miner never came back up. He also says that about Tuesdays.', 'Somebody carved "never dig straight down" into the log. Then dug straight down.',
    'They say Jerry was a villager once. He says he was a mayor.', 'The cat turned up one night and sat by the fire. Nobody knows who feeds it.', 'Listen. The creepers are quiet tonight.',
    'A miner once found a diamond in the campfire ashes. Probably a lie. Keep looking.', 'If the bed explodes, you are in the Nether. Or you are playing Bed Wars.'];
  /** Village life clicks. Returns true when something was hit. */
  function lifeClick(x, y, e, fx, fy) {
    const sc = $('#im-scene'), bx = (px) => px / 192 * sc.clientWidth, by = (py) => py / 160 * sc.clientHeight;
    if (lifeOn('firefly') && nightNow()) for (let i = 0; i < FLIES.length; i++) {
      if (flyGone[i] > now()) continue; const [fxp, fyp] = flyAt(i);
      if (Math.hypot(x - fxp, y - fyp) < 5) { flyGone[i] = now() + 30000; poke('firefly'); stars(fx, fy, '#f6ff8a', 8); snd('tick', { rate: 1.6 }); egg('firefly'); return true; }
    }
    const b = lifeOn('bat') && batAt();
    if (b && x >= b[0] && x < b[0] + 16 && y >= b[1] + 4 && y < b[1] + 12) { poke('bat'); const flight = Math.floor(now() / 40000); if (batFlight.n !== flight) { batFlight.n = flight; batFlight.hits = 0; } if (++batFlight.hits >= 10) egg('aim'); snd('tick', { rate: 2 }); emit(fx, fy, { n: 6, colors: ['#4a3a2a', '#ff4040'], speed: 3, size: [2, 2], life: [14, 24], g: 0 }); egg('bat'); return true; }
    if (lifeOn('cat') && x >= CAT[0] + 1 && x < CAT[0] + 15 && y >= CAT[1] + 6 && y < CAT[1] + 15) {
      poke('cat'); egg('cat'); snd('pluck', { rate: 1.5 });
      bubble(S.held === 'cod' || S.held === 'salmon' ? 'The cat stares at the fish. Then at you.' : ['Meow.', 'Mrrp?', 'Purrrr.', 'The cat ignores you.', '*slow blink*'][S.pok.cat % 5], bx(CAT[0] + 8), by(CAT[1] + 4), 2000);
      return true;
    }
    const cx = chickX();
    if (x >= cx + 4 && x < cx + 15 && y >= 37 && y < 48) { poke('chicken'); egg('chicken'); snd('pluck', { rate: 1.8 }); emit(fx, fy, { n: 6, colors: ['#ffffff', '#f4f4f4'], speed: 2, size: [2, 2], life: [20, 34], g: 0.1 }); bubble('Bawk!', bx(cx + 8), by(36), 1200); return true; }
    if (lifeOn('campfire') && x >= FIRE[0] + 2 && x < FIRE[0] + 14 && y >= FIRE[1] + 5 && y < FIRE[1] + 16) {
      poke('campfire'); egg('campfire'); snd('tick', { rate: 0.7 }); emit(fx, fy, { n: 8, colors: ['#ffe060', '#ff9a2a', '#ff4a1a'], speed: 2, size: [1, 2], life: [20, 40], g: -0.05 });
      bubble(S.held === 'flint_steel' ? 'It is already lit.' : STORIES[S.pok.campfire % STORIES.length], bx(FIRE[0] + 8), by(FIRE[1] + 2), 3600);
      return true;
    }
    return false;
  }
  function landmark(m, e) {
    poke(m.id); const enc = D.ACTS.find((a) => a.mark === m.id && a.once);
    if (enc && !S.uses[enc.id]) {
      const r = doAct(enc.id, e);
      if (r) { banner(m.name.toUpperCase(), '#fff3a0'); snd('j1'); stars(...fxAt(e), '#fff3a0', 18); const rep = markAct(m.id); if (rep) setTimeout(() => toast(esc(rep.name) + ': click the ' + esc(m.name) + ' again' + (rep.consume ? ' while holding ' + esc(Object.keys(rep.consume).map((k) => rep.consume[k] + ' ' + itemName(k)).join(', ')) : '') + '. It works again every ' + (rep.every >= 60 ? Math.round(rep.every / 60) + ' minutes' : rep.every + ' seconds') + '.', 'ach', 'mk_' + m.id), 1200); }
      return;
    }
    const rep = markAct(m.id);
    if (rep) {
      const need = rep.consume ? Object.keys(rep.consume)[0] : null;
      if (need && S.held !== need) { toast(esc(rep.name) + ': hold ' + (rep.consume[need] > 1 ? rep.consume[need] + ' ' : 'a ') + esc(itemName(need)) + ' (Workshop, Chest) and click it.', '', itemSpr(need)); snd('tick'); return; }
      if (doAct(rep.id, e)) { snd('confirm'); stars(...fxAt(e), '#fff3a0', 10); }
      return;
    }
    snd('select'); A.showTab && showTab('journal', 'map');
  }

  /* ---------- the block ---------- */
  const cv = $('#im-cv'), cx = cv.getContext('2d');
  cx.imageSmoothingEnabled = false;
  const curOre = () => D.ORES[C.nextBlock(S)];
  function drawBlock() {
    const o = curOre(), need = C.hitsFor(S, C.nextBlock(S));
    cx.clearRect(0, 0, 16, 16);
    tileOf(special === 'missing' && !o.timed ? 'missing' : oreSpr(o.id), cx, 0, 0);
    if (hitCount > 0) tileOf('crack' + Math.min(2, Math.floor(hitCount / need * 3)), cx, 0, 0);
    const b = $('#im-block');
    b.classList.toggle('rare', o.v >= 120 && !special && !o.timed);
    b.classList.toggle('bedrock', !!o.timed);
    b.style.setProperty('--rare', o.c[1]);
    b.setAttribute('aria-label', o.timed && !C.bedrockPossible(C.bp(S)) ? 'The ' + o.name + ' (your pickaxe cannot break it)' : 'Mine the ' + o.name + ' (' + need + ' swings)');
  }
  function newBlock() {
    const o = curOre();
    special = !o.timed && Math.random() < 1 / 400 ? 'missing' : null;
    hitCount = 0;
    if (o.timed) {
      if (!cfg.bedAt || cfg.bedAt.n !== S.breaks) { cfg.bedAt = { n: S.breaks, until: now() + o.timed * 1000 }; saveCfg(); snd('doom'); banner('BEDROCK! You have ' + o.timed + ' seconds', '#ff7a7a'); shake(); }
    } else if (cfg.bedAt) { cfg.bedAt = null; saveCfg(); }
    drawBlock(); drawWorld(); paintTimer();
    const b = $('#im-block'); b.classList.remove('pop-in'); void b.offsetWidth; b.classList.add('pop-in');
  }
  function paintTimer() {
    const box = $('#im-timer'), o = curOre();
    if (!o.timed || !cfg.bedAt) { box.hidden = true; return; }
    const left = Math.max(0, cfg.bedAt.until - now()), need = C.hitsFor(S, C.nextBlock(S));
    box.hidden = false;
    $('#im-timer-t').textContent = C.bedrockPossible(C.bp(S))
      ? Math.max(1, need - hitCount) + ' swings left, ' + (left / 1000).toFixed(1) + 's'
      : 'Your pickaxe cannot break this, ' + (left / 1000).toFixed(1) + 's';
    $('#im-timer-i').style.width = (left / (o.timed * 1000) * 100).toFixed(1) + '%';
  }
  function bedrockGone() {
    cfg.bedAt = null; saveCfg();
    C.skipBlock(S); snd('fail'); banner('The bedrock sank back into the void', '#aaaaaa');
    toast('Bedrock needs a Netherite pickaxe or better, and quick hands.', 'warn');
    egg('soclose'); newBlock(); paint(true);
  }
  function nightCheck() { const h = new Date().getHours(); if (h < 5 && !S.eggs.includes('night')) egg('night'); }
  /* the click limiter: at most R.clickLimit swings in any second, whatever does the clicking */
  /* ---------- how play feels: a running tally of input, sent with each save to tune timings ---------- */
  const PACE = { sid: Math.random().toString(36).slice(2, 10), n: 0, k: 0, u: 0, z: 0, zk: '', iv: [0, 0, 0], same: 0, hn: 0, sh: 0, js: 0, jc: 0, jr: [0, 0, 0, 0, 0], bt: 0, bq: 0, sk: 0, sq: 0, brk: 0, cw: 0 };
  const real = (e) => e instanceof Event && e.isTrusted;
  /* Only real input plays. Browsers mark mouse, touch, keyboard and screen reader input as trusted; clicks and keys a page
     script makes up (el.click(), dispatchEvent) are dropped here, before anything in the game sees them, and only counted. */
  const FAKE_IN = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'touchstart', 'touchend', 'keydown', 'keyup', 'keypress'];
  const inGame = (t) => t === window || t === document || t === document.body || t === document.documentElement || (t instanceof Element && !!t.closest('#im, #im-layer'));
  const keysSeen = []; // the last ten real keys, for the Konami code below
  FAKE_IN.forEach((type) => window.addEventListener(type, (e) => {
    if (e.isTrusted) { if (type === 'keydown' && typeof e.key === 'string') { keysSeen.push(e.key.toLowerCase()); if (keysSeen.length > 10) keysSeen.shift(); } return; }
    const t = e.target;
    if (t instanceof Element && t.closest('.im-x')) return;
    if (!inGame(t) && type.slice(0, 3) !== 'key') return;
    e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); PACE.u++;
  }, { capture: true }));
  // whether the page's clocks were swapped after the game settled in (the game keeps its own, so a swap changes nothing)
  let clockBase = null;
  function clockCheck() {
    const c = { pn: performance.now, dn: Date.now, raf: window.requestAnimationFrame };
    if (!clockBase) { if (started && pnow() - startedAt > 10000) clockBase = c; return; }
    if (c.raf !== clockBase.raf) PACE.cw |= 1;
    if (c.pn !== clockBase.pn) PACE.cw |= 2;
    if (c.dn !== clockBase.dn) PACE.cw |= 4;
  }
  let paceT = 0, paceXY = null, paceMoved = true, paceDown = null;
  window.addEventListener('pointermove', () => { paceMoved = true; }, { passive: true, capture: true });
  // how long a swing holds the button down
  window.addEventListener('pointerup', (e) => {
    if (paceDown && e.pointerId === paceDown[0] && real(e)) { PACE.hn++; if (e.timeStamp - paceDown[1] < 15) PACE.sh++; }
    paceDown = null;
  }, { passive: true, capture: true });
  const paceBin = (ms) => (ms < 300 ? 0 : ms < 600 ? 1 : ms < 1000 ? 2 : ms < 2000 ? 3 : 4);
  /** A swing at the block: from a real mouse, finger or key or not, how long since the last, and whether the pointer moved between. */
  function paceHit(e, key) {
    if (!real(e)) { PACE.u++; return; }
    if (key) { PACE.k++; return; }
    PACE.n++;
    const t = e.timeStamp;
    if (paceT && t - paceT < 1000) { const d = t - paceT; PACE.iv[0]++; PACE.iv[1] += d; PACE.iv[2] += d * d; }
    paceT = t;
    if (paceXY && !paceMoved && e.clientX === paceXY[0] && e.clientY === paceXY[1]) PACE.same++;
    paceXY = [e.clientX, e.clientY]; paceMoved = false; paceDown = [e.pointerId, t];
  }
  /** Other timed moments (the crate reel uses this): ms since it could first be done, and how many tries came before. */
  A.tally = (kind, e, ms, early) => {
    if (!real(e)) { PACE.u++; return; }
    if (kind === 'skip') { PACE.sk++; if (!early && ms < 60) PACE.sq++; }
  };
  document.querySelectorAll('.im-x [data-k]').forEach((b) => ['pointerdown', 'click'].forEach((ev) => b.addEventListener(ev, () => { PACE.z++; if (!PACE.zk.split(',').includes(b.dataset.k)) PACE.zk += (PACE.zk ? ',' : '') + b.dataset.k; })));
  const hitTimes = [];
  function canHit() {
    const t = pnow();
    while (hitTimes.length && t - hitTimes[0] > 1000) hitTimes.shift();
    if (hitTimes.length >= R.clickLimit) return false;
    hitTimes.push(t); return true;
  }
  /* ---------- the combo: quick swings in a row. Looks and sound only: it pays nothing, so the server never hears of it ---------- */
  let combo = 0, comboT = 0, comboHide = 0;
  const COMBO_MARKS = [25, 50, 100, 200, 500];
  function comboUp(x, y) {
    const t = pnow(); combo = t - comboT < 750 ? combo + 1 : 1; comboT = t;
    const c = $('#im-combo'); if (!c) return;
    if (combo >= 5) {
      c.hidden = false; c.textContent = 'x' + combo;
      c.className = 'im-combo' + (combo >= 100 ? ' t3' : combo >= 50 ? ' t2' : combo >= 25 ? ' t1' : '');
      void c.offsetWidth; c.classList.add('pop');
    }
    if (COMBO_MARKS.includes(combo)) { banner('COMBO x' + combo + '!', combo >= 100 ? '#55ffff' : '#ffd24a'); snd(combo >= 100 ? 'j2' : 'j1'); stars(BLOCK_FX[0], BLOCK_FX[1], combo >= 100 ? '#55ffff' : '#ffd24a', 10 + Math.min(30, combo / 5)); if (combo >= 100) shake(); }
    clearTimeout(comboHide);
    comboHide = setTimeout(() => {
      if (combo >= 20 && combo > (cfg.bestCombo || 0)) { const first = !cfg.bestCombo; cfg.bestCombo = combo; saveCfg(); if (!first) toast('New best combo: x' + combo + '!', 'ach', 'i_star'); }
      c.hidden = true; combo = 0;
    }, 800);
  }
  function hit(ev) {
    if (paused || !canHit()) return;
    lastAct = now();
    const idx = C.nextBlock(S), o = D.ORES[idx], need = C.hitsFor(S, idx);
    if (o.timed && cfg.bedAt && now() > cfg.bedAt.until) { bedrockGone(); return; }
    // a pickaxe that cannot break bedrock only bounces off it: no progress, so it can never reach 0 swings and break
    if (o.timed && !C.bedrockPossible(C.bp(S))) {
      const bb = $('#im-block'); bb.classList.add('hit'); setTimeout(() => bb.classList.remove('hit'), 70);
      snd('error'); paintTimer(); return;
    }
    S.clicks++; hitCount++;
    const b = $('#im-block'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 70);
    const [x, y] = ev && ev.clientX != null ? sceneXY(ev) : blockXY();
    const [fx, fy] = ev && ev.clientX != null ? fxAt(ev) : BLOCK_FX;
    comboUp(x, y);
    snd('mine', { rate: 0.85 + Math.random() * 0.3 + Math.min(combo, 60) * 0.006 });
    chips(fx, fy, o, 3, false);
    if (hitCount < need) { drawBlock(); paintTimer(); return; }
    const sp = special;
    const r = C.breakBlock(S, mult());
    if (o.timed) { cfg.bedAt = null; saveCfg(); dirty('bedrock'); }
    chips(BLOCK_FX[0], BLOCK_FX[1], r.ore, 18, true);
    sfx('break');
    popNum('+' + fmt(r.gain), x - 20, y - 20, r.ore.v >= 120 || o.timed, r.ore.c[1]);
    if (o.timed) { banner('BEDROCK BROKEN!', '#ffffff'); flash('#ffffff'); shake(); snd('j3'); stars(BLOCK_FX[0], BLOCK_FX[1], '#ffffff', 30); }
    else if (r.ore.v >= 6000) { banner('LEGENDARY ' + r.ore.name.toUpperCase() + '!', '#ffd24a'); flash('#ffd24a'); shake(); snd('j2'); stars(BLOCK_FX[0], BLOCK_FX[1], r.ore.c[1], 24); }
    else if (r.ore.v >= 120) { banner('RARE DROP! ' + r.ore.name, r.ore.c[1]); shake(); snd('j1'); stars(BLOCK_FX[0], BLOCK_FX[1], r.ore.c[1], 14); if (r.ore.v >= 400) flash(r.ore.c[1]); }
    if (r.crate) { banner('A CRATE!', '#ffd24a'); sfx('open'); paintStatus(); }
    if (sp || o.timed) fire('break:' + (sp || o.id));
    nightCheck();
    if (Math.random() < 0.0015) spawnApple();
    newAch(); newBlock(); paint(true); markWatch();
  }
  /* New landmarks: found by digging, and the realm ones by reaching their realm too (a prestige can open one). */
  let marksKnown = null;
  function markWatch() {
    const now = C.marks(S);
    if (!marksKnown) { marksKnown = new Set(now); return; }
    now.filter((id) => !marksKnown.has(id)).forEach((id) => {
      marksKnown.add(id); const m = D.MARKS.find((x) => x.id === id);
      banner('FOUND: ' + m.name.toUpperCase(), '#fff3a0'); snd('j2');
      toast('<span class="c-y">' + esc(m.name) + '</span><br>' + esc(m.desc) + ' It is in the wall now. Click it.', 'ach', 'mk_' + m.id); dirty('mark'); drawWorld();
    });
  }
  $('#im-block').addEventListener('pointerdown', (e) => { if (e.button === 0 || e.pointerType !== 'mouse') { paceHit(e); hit(e); } });
  let keyHitAt = 0;
  $('#im-block').addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    const t = pnow();
    if (e.repeat && t - keyHitAt < C.keyRepeatMs(S)) return; // holding the key mines at a walking pace, not a machine gun
    keyHitAt = t; paceHit(e, true); hit(null);
  });

  /* ---------- actors: Jerry, sheep, apple, creeper, ghost ---------- */
  let jerryTimer = 0;
  /* The sheep wears the name in S.sheep, and the look that name gives (one at a time: a new name replaces the old look). */
  const SHEEP_FX = { rainbow: 'jeb', sheepflip: 'flip', sheepglow: 'glow' };
  let sheepFx = null;
  function dressSheep(a) {
    Object.keys(SHEEP_FX).forEach((k) => a.classList.toggle(SHEEP_FX[k], sheepFx === k));
    let tag = a.querySelector('.im-nametag');
    if (S.sheep) { if (!tag) { tag = el('span', 'im-nametag'); a.appendChild(tag); } tag.textContent = S.sheep; a.title = S.sheep; }
    else if (tag) { tag.remove(); a.removeAttribute('title'); }
  }
  function sheepLook(fx) { sheepFx = SHEEP_FX[fx] ? fx : null; document.querySelectorAll('.im-sheep').forEach(dressSheep); }
  /** After a reload: the saved name's look, only for a secret this player already found (never awards one). */
  async function restoreSheep() {
    if (!S || !S.sheep || !subtle || !SEC.S) return;
    const on = 'name:' + S.sheep.toLowerCase() + '@sheep', id = await idOf(on), e = SECID[id];
    if (!e || !S.sk[id]) { sheepLook(null); return; }
    const got = await openSecret(e, on); sheepLook(got && got.pay.fx);
  }
  function jerrySoon(first) { clearTimeout(jerryTimer); const f = S.karma.includes('k_jerry') ? 0.6 : 1; jerryTimer = setTimeout(spawnJerry, (first ? 40000 : rand(70000, 160000)) * f); }
  A.bubble = (t, x, y, ms) => bubble(t, x, y, ms);
  function bubble(text, x, y, ms) {
    const b = $('#im-bubble'); b.textContent = text; b.hidden = false; b.style.left = Math.max(4, Math.min(x, $('#im-scene').clientWidth - 230)) + 'px'; b.style.top = Math.max(4, y - 40) + 'px';
    clearTimeout(bubble.t); bubble.t = setTimeout(() => { b.hidden = true; }, ms || 2600);
  }
  function spawnJerry() {
    const box = $('#im-actors'), sc = $('#im-scene'), W = sc.clientWidth;
    if (document.hidden || paused) { jerrySoon(); return; }
    const j = el('button', 'im-jerry'); j.type = 'button'; j.setAttribute('aria-label', 'Golden Jerry'); j.appendChild(sprEl('jerry', 3));
    const y = rand(sc.clientHeight * 0.12, sc.clientHeight * 0.4), line = pickOne(D.JERRY);
    j.style.top = y + 'px'; j.style.left = '-60px'; j.style.transition = 'left 11s linear';
    box.appendChild(j); raf(() => raf(() => { j.style.left = (W + 10) + 'px'; }));
    bubble(line, 30, y, 3200); snd('pluck'); fire('say:' + line.toLowerCase());
    let gone = false; const born = pnow(); PACE.js++;
    j.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); if (gone) return;
      poke('jerry');
      if (real(e)) { PACE.jc++; PACE.jr[paceBin(e.timeStamp - born)]++; } else PACE.u++;
      gone = true; j.remove();
      const wasFz = inFrenzy(), rw = C.jerryClick(S, wasFz);
      stars(...fxAt(e), '#ffd24a', 18);
      reward(rw, wasFz); newAch(); paint(true); dirty('jerry');
    });
    setTimeout(() => { if (!gone) j.remove(); jerrySoon(); }, 11500);
  }
  /** Show a Jerry or crate reward (the engine already applied it). */
  function reward(rw, wasFz) {
    if (rw.type === 'frenzy') { frenzy(1); banner('FRENZY x' + R.frenzyMul + '!', '#ffd24a'); flash('#ffd24a'); snd('power'); }
    else if (rw.type === 'burst') { banner('ORE BURST +' + fmt(rw.gain), '#55ffff'); snd('coins'); shake(); if (wasFz) toast('An Ore Burst in a Frenzy!', 'ach', 'i_burst'); }
    else if (rw.type === 'dust') { banner('+' + rw.n + ' MYSTERY DUST', '#d9a8ff'); snd('confirm'); }
    else if (rw.type === 'crate') { banner('A CRATE!', '#ffd24a'); sfx('open'); }
    else if (rw.type === 'charm') toast(rw.dup ? 'A repeat ' + esc((D.CHARMS.find((c) => c.id === rw.id) || {}).name) + ': +' + rw.dup + ' dust' : 'Charm found: ' + esc((D.CHARMS.find((c) => c.id === rw.id) || {}).name), 'ach', 'i_charm');
    else if (rw.type === 'skin') toast(rw.dup ? 'A repeat skin: +' + rw.dup + ' dust' : 'New pickaxe skin: ' + esc((D.SKINS.find((c) => c.id === rw.id) || {}).name), 'ach', 'pick_' + rw.id);
  }
  A.reward = reward;
  function walker(key, cls, secs, onClick) {
    const box = $('#im-actors'), W = $('#im-scene').clientWidth, a = el('button', cls); a.type = 'button';
    a.appendChild(sprEl(key, 3)); a.style.left = '-60px'; a.style.transition = 'left ' + secs + 's linear';
    box.appendChild(a); raf(() => raf(() => { a.style.left = (W + 10) + 'px'; }));
    a.addEventListener('pointerdown', (e) => { e.stopPropagation(); onClick(a, e); });
    setTimeout(() => a.remove(), secs * 1000 + 300); return a;
  }
  A.spawnSheep = () => spawnSheep(); // for the local test build only (the live page never hands A out)
  function sheepSoon(first) { setTimeout(() => { if (!document.hidden && !paused) spawnSheep(); sheepSoon(); }, first ? rand(15000, 35000) : rand(60000, 140000)); }
  function spawnSheep() {
    let clicks = 0; // clicks on this one sheep, before it walks off
    const sheep = walker('sheep', 'im-sheep', 24, (a, e) => {
      const [x, y] = sceneXY(e), [fx, fy] = fxAt(e);
      poke('sheep');
      if (++clicks >= 50) egg('bamboozled');
      if (clicks >= 100) egg('bamboozled2');
      if (S.held === 'shears') { if (doAct('shear_sheep', e)) { snd('pluck'); emit(fx, fy, { n: 14, colors: ['#f4f0ea', '#dcdce6'], speed: 3, size: [3, 4], life: [30, 50], g: 0.15 }); a.classList.add('shorn'); } return; }
      if (S.held === 'name_tag') { nameSheep(a); return; }
      snd('pluck'); popNum('Baa', x, y - 10); egg('sheep');
    });
    dressSheep(sheep);
  }
  function nameSheep(a) {
    A.openLayer('<div class="im-modal mc-screen" role="dialog" aria-modal="true" aria-label="Name tag"><h2>Name Tag</h2><p>What is this sheep called?</p>' +
      '<input class="im-input" id="m-name" maxlength="20" autocomplete="off" spellcheck="false"><div class="im-acts"><button type="button" class="im-btn" id="m-ok">Done</button><button type="button" class="im-btn" id="m-no">Cancel</button></div></div>');
    const inp = $('#m-name'); inp.focus();
    const done = async () => {
      const name = C.sheepName(inp.value); A.closeLayer(); if (!name) return;
      if (!doAct('tag_sheep')) return;
      S.sheep = name; sheepLook(null); snd('confirm'); dirty('sheep');
      const r = await fire('name:' + name.toLowerCase() + '@sheep');
      sheepLook(r && r.pay && r.pay.fx);
    };
    $('#m-ok').onclick = done; $('#m-no').onclick = A.closeLayer; inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); e.stopPropagation(); });
  }
  function spawnApple() {
    const box = $('#im-actors'), W = $('#im-scene').clientWidth, a = el('button', 'im-apple'); a.type = 'button'; a.appendChild(sprEl('it_notch_apple', 2));
    a.style.left = rand(40, W - 70) + 'px'; a.style.top = rand(40, 120) + 'px'; box.appendChild(a);
    a.addEventListener('pointerdown', (e) => { e.stopPropagation(); poke('notch_apple'); stars(...fxAt(e), '#ffd24a', 16); a.remove(); });
    setTimeout(() => a.remove(), 12000);
  }
  function creeperVisit(force) {
    if (document.hidden && !force) return;
    const box = $('#im-actors'), W = $('#im-scene').clientWidth, c = el('button', 'im-creeper'); c.type = 'button'; c.appendChild(sprEl('creeper', 3));
    c.style.left = (W * 0.72) + 'px'; box.appendChild(c); sfx('fuse'); bubble('Ssssss...', W * 0.62, $('#im-scene').clientHeight * 0.18, 2200);
    c.addEventListener('pointerdown', (e) => { e.stopPropagation(); poke('creeper'); });
    setTimeout(() => { c.remove(); flash('#fff'); shake(); snd('punch'); }, 2600);
  }
  function ghost() { const g = el('div', 'im-ghost'); g.style.left = rand(20, 70) + '%'; $('#im-fog').appendChild(g); setTimeout(() => g.remove(), 2500); }

  /* ---------- HUD: the ore counter, the xp bar, the status slots ---------- */
  let shownOre = 0;
  const txt = (e, s) => { if (e && e._t !== s) { e._t = s; e.textContent = s; } };
  function paintAP() { txt($('#im-ap-n'), String(C.points(S))); }
  function paintFrenzy() {
    const f = $('#im-frenzy'), left = (S.fzU || 0) - srvNow(), on = left > 0;
    if (f.hidden === on) { f.hidden = !on; document.body.classList.toggle('frenzy', on); }
    if (on) txt(f, 'FRENZY x' + R.frenzyMul + ' ' + Math.ceil(left / 1000) + 's');
  }
  const qtyFor = (i) => { let q = cfg.qty; if (!perk('pBulk') && (q === 100 || q === -1)) q = 10; if (q === -1) return Math.max(1, C.maxAfford(i, S.gens[i], S.ore)); return q; };
  A.qtyFor = qtyFor;
  const qtyMode = () => { const q = cfg.qty; return !perk('pBulk') && (q === 100 || q === -1) ? 10 : q; };
  function goal() {
    if (C.canPrestige(S)) return { name: 'Prestige is ready', p: 1, left: 'Open Prestige', act: 'pres', can: true };
    if (C.forgeReady(S)) return { name: 'Forge ready: ' + C.forgeNext(S).name, p: 1, left: 'Open the Forge', act: 'forge', can: true };
    const c = C.cheapest(S, qtyMode());
    const name = c.kind === 'gen' ? 'Buy ' + (c.k > 1 ? c.k + ' x ' : '') + D.GENS[c.i].name : 'Upgrade: ' + D.UPS.find((u) => u.id === c.id).name;
    const can = S.ore >= c.cost;
    return Object.assign(c, { name, p: Math.min(1, S.ore / c.cost), left: can ? 'Click to buy' : fmt(Math.max(0, c.cost - S.ore)) + ' to go', can });
  }
  $('#im-goal').addEventListener('click', () => {
    const g = goal();
    if (g.act === 'pres') { showTab('pres'); return; }
    if (g.act === 'forge') { showTab('work', 'forge'); return; }
    if (g.can && g.kind === 'gen' && C.buyGen(S, g.i, g.k)) { snd('coins'); afterBuy(); return; }
    if (g.can && g.kind === 'up' && C.buyUp(S, g.id)) { snd('confirm'); afterBuy(); return; }
    snd('error'); showTab(g.kind === 'up' ? 'ups' : 'mine');
  });
  function afterBuy() { newAch(); paint(true); paintSyn(); drawWorld(); upd(); }
  A.afterBuy = afterBuy;
  function paint(force) {
    const target = S.ore; shownOre += (target - shownOre) * (force ? 1 : 0.35); if (Math.abs(target - shownOre) < 0.5) shownOre = target;
    txt($('#im-ore'), fmt(shownOre));
    const m = mult();
    txt($('#im-per'), fmt(C.rate(S) * m) + ' ore per second' + (m > 1 ? ' (frenzy)' : '') + (S.boost > 0 ? ' (x' + (1 + S.boost) + ' boost)' : '') + (S.mega > 0 ? ' (+' + Math.round(S.mega * R.megaPer * 100) + '% Mega Points)' : ''));
    const g = goal();
    txt($('#im-goal-n'), g.cost != null ? 'Cheapest: ' + g.name + ' (' + fmt(g.cost) + ')' : g.name);
    txt($('#im-goal-p'), g.left); const gb = $('#im-goal'); if (gb._can !== !!g.can) { gb._can = !!g.can; gb.classList.toggle('can', !!g.can); }
    const w = (g.p * 100).toFixed(1) + '%', bar = $('#im-goal-b'); if (bar._w !== w) { bar._w = w; bar.style.width = w; }
    paintFrenzy();
  }
  const raidReady = () => !!S.exp && C.expReadyAt(S) - srvNow() <= 1500;
  A.raidReady = raidReady;
  function gamesReady() { return D.GAMES.filter((g) => C.gameReady(S, g.id, srvNow())).length; }
  function paintStatus() {
    const un = C.unopened(S), cb = $('#im-crate');
    cb.disabled = un < 1; txt($('#im-crate-n'), cnt(un)); cb.classList.toggle('ready', un > 0);
    txt($('#im-dust'), cnt(S.dust));
    txt($('#im-bp'), String(Math.round(C.bp(S) * 100) / 100)); setSpr($('#im-bpicon'), pickKey());
    const rc = $('#im-raidchip');
    if (!S.exp) { txt($('#im-raidt'), 'Send'); rc.classList.remove('ready'); } else if (raidReady()) { txt($('#im-raidt'), 'Back!'); rc.classList.add('ready'); } else { txt($('#im-raidt'), mmss(C.expReadyAt(S) - srvNow())); rc.classList.remove('ready'); }
    const n = gamesReady(); txt($('#im-gamest'), n ? n + ' ready' : 'Later'); $('#im-gamechip').classList.toggle('ready', n > 0);
  }
  function paintSyn() {
    const lit = C.synLit(S), h = lit.map((y) => '<span class="im-syn" title="' + esc(y.hint) + '">' + esc(y.name) + ' +' + Math.round(y.per * S.gens[y.src] * 1000) / 10 + '%</span>').join('') + (C.setBonus(S) > 1 ? '<span class="im-syn">' + D.SET.name + ' x' + D.SET.mul + '</span>' : '');
    const box = $('#im-syns'); if (box._h !== h) { box._h = h; box.innerHTML = h; }
  }
  $('#im-crate').addEventListener('click', () => { $('#im-crate').blur(); A.openCrate && A.openCrate(); });
  $('#im-dustslot').addEventListener('click', () => showTab('work', 'ench'));
  $('#im-bpslot').addEventListener('click', () => showTab('work', 'forge'));
  $('#im-raidchip').addEventListener('click', () => { if (raidReady() && A.raidCollect) A.raidCollect(); else showTab('raid'); });
  $('#im-gamechip').addEventListener('click', () => showTab('games'));

  /* ---------- the hotbar and the menu window ---------- */
  const TABS = [['mine', 'Mine', 'pick'], ['ups', 'Upgrades', 'i_anvil'], ['work', 'Workshop', 'i_table'], ['games', 'Game Menu', 'i_compass'], ['journal', 'Journal', 'i_book'],
    ['raid', 'Raids', 'bed'], ['pres', 'Prestige', 'i_xp'], ['ach', 'Advancements', 'i_star'], ['board', 'Leaderboard and Looks', 'i_banner']];
  A.TABS = TABS;
  let tab = 'mine';
  const panel = $('#im-panel');
  A.panel = panel;
  function buildHotbar() {
    const bar = $('#im-tabs'); bar.innerHTML = '';
    TABS.forEach(([id, name, icon], i) => {
      const b = el('button', 'im-hb'); b.type = 'button'; b.dataset.tab = id; b.setAttribute('role', 'tab'); b.title = name + ' (' + (i + 1) + ')';
      b.appendChild(sprEl(icon, 3)); b.appendChild(el('span', 'im-hb-n', String(i + 1))); b.appendChild(el('i', 'im-hb-dot'));
      bar.appendChild(b);
    });
    bar.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { snd('select'); showTab(b.dataset.tab); } });
  }
  function paintHotbar() {
    $('#im-tabs').querySelectorAll('[data-tab]').forEach((b) => {
      const t = A.tabs[b.dataset.tab], dot = t && t.dot ? !!t.dot() : false;
      b.classList.toggle('on', b.dataset.tab === tab); b.classList.toggle('dot', dot); b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false');
    });
    paintSubDots();
  }
  /** The same yellow dot on the page inside a menu (Missions, Adventures...) where the thing to claim is. */
  function paintSubDots() {
    const t = A.tabs[tab]; if (!t || !t.subDot) return;
    $('#im-subs').querySelectorAll('[data-sub]').forEach((b) => b.classList.toggle('dot', !!t.subDot(b.dataset.sub)));
  }
  /** Open a menu. sub picks a page inside it (Workshop and Journal have several). */
  function showTab(id, sub) {
    const t = A.tabs[id]; if (!t) return;
    if (A.tabs[tab] && A.tabs[tab].leave) A.tabs[tab].leave();
    cfg.scroll[tab + ':' + (A.tabs[tab] && A.tabs[tab].sub ? A.tabs[tab].sub : '')] = panel.scrollTop;
    tab = id; if (sub && t.subs) t.sub = sub;
    const name = TABS.find((x) => x[0] === id)[1];
    txt($('#im-ptitle'), name);
    const sb = $('#im-subs');
    if (t.subs) { sb.hidden = false; sb.innerHTML = t.subs.map(([k, n]) => '<button type="button" class="im-subb' + (k === t.sub ? ' on' : '') + '" data-sub="' + k + '">' + esc(n) + '</button>').join(''); }
    else { sb.hidden = true; sb.innerHTML = ''; }
    panel.innerHTML = ''; t.build(panel);
    if (A.afterTab) A.afterTab(id, t.sub || ''); // idle-guide.js: the first-visit intro for this menu
    panel.scrollTop = cfg.scroll[id + ':' + (t.sub || '')] || 0;
    paintHotbar();
  }
  $('#im-subs').addEventListener('click', (e) => { const b = e.target.closest('[data-sub]'); if (!b) return; snd('tick'); showTab(tab, b.dataset.sub); });
  panel.addEventListener('scroll', () => { const t = A.tabs[tab]; cfg.scroll[tab + ':' + (t && t.sub ? t.sub : '')] = panel.scrollTop; }, { passive: true });
  function upd(force) { const t = A.tabs[tab]; if (t && t.upd) t.upd(force); }
  A.showTab = showTab; A.upd = upd; A.tab = () => tab;

  /* ---------- modals ---------- */
  const layer = $('#im-layer');
  A.layer = layer;
  function openLayer(html, lock) {
    layer.innerHTML = html; layer.hidden = false; layer.dataset.lock = lock ? '1' : '';
    document.body.classList.add('im-modal-open'); $('#im').inert = true;
    const f = layer.querySelector('input, button:not(:disabled)'); if (f) f.focus();
  }
  function closeLayer() { layer.hidden = true; layer.innerHTML = ''; layer.dataset.lock = ''; document.body.classList.remove('im-modal-open'); $('#im').inert = false; }
  A.openLayer = openLayer; A.closeLayer = closeLayer;
  layer.addEventListener('click', (e) => { if (e.target === layer && !layer.dataset.lock) closeLayer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !layer.hidden && !layer.dataset.lock) closeLayer(); else if (e.key === 'Escape' && S && S.held && layer.hidden) setHeld(null); });

  function loginModal(later) {
    openLayer('<div class="im-modal mc-screen" role="dialog" aria-modal="true" aria-label="Log in"><h2>' + (later ? 'Join the board' : 'Prestige 1 is ready') + '</h2>' +
      '<p>Log in with Discord to claim Prestige 1, keep your save on every device and join the Leaderboard.</p>' +
      (later ? '<p>Linking now starts your account at a clean Prestige 1, so nothing here can be copied over.</p>' : '<p>You can also carry on without an account and keep playing on this device.</p>') +
      '<div class="im-acts"><button type="button" class="im-btn" id="m-login">Log in with Discord</button><button type="button" class="im-btn" id="m-local">' + (later ? 'Not now' : 'Continue locally') + '</button></div></div>');
    $('#m-login').onclick = () => { try { localStorage.setItem('litmines_claim', '1'); } catch (e) { /* ok */ } saveLocal(); LitAuth.login(); };
    $('#m-local').onclick = () => {
      closeLayer();
      if (!later) { mode = 'local'; try { localStorage.setItem('litmines_local', '1'); } catch (e) { /* ok */ } A.applyPrestige && A.applyPrestige(); }
    };
  }
  A.loginModal = loginModal;
  function accountModal() {
    if (!user) { loginModal(true); return; }
    openLayer('<div class="im-modal mc-screen" role="dialog" aria-modal="true"><h2>' + esc(user.name || 'Player') + '</h2><p>Your progress is saved to your account and counts on the board.</p>' +
      '<div class="im-acts"><button type="button" class="im-btn" id="m-close">Done</button><button type="button" class="im-btn" id="m-out">Log out</button></div></div>');
    $('#m-close').onclick = closeLayer;
    $('#m-out').onclick = async () => { await LitAuth.logout(); location.reload(); };
  }
  $('#im-acct').addEventListener('click', accountModal);
  $('#im-ap').addEventListener('click', () => { snd('select'); showTab('ach'); });

  /* ---------- saving to the server: one request at a time, backing off when it fails ---------- */
  // snap: when (game clock) the state the server last answered for was taken; the next save says how long ago that was
  const Q = { busy: null, fails: 0, nextAt: 0, lastSave: 0, want: 0, keep: null, keepAt: 0, snap: 0, reloaded: false };
  function status(t) { txt($('#im-status'), t); }
  async function remote(action, body, query) {
    try {
      const r = await fetch(API + '/api/idle?action=' + action + (query || ''), { method: body ? 'POST' : 'GET', credentials: 'include', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
      if (r.status === 401) { status('Signed out. Playing on this device.'); mode = 'local'; return null; }
      if (r.status === 429) { Q.nextAt = now() + (Number(r.headers.get('Retry-After')) || 30) * 1000; status('Saving a little later.'); return null; }
      if (!r.ok) { backoff(); return null; }
      Q.fails = 0; return await r.json();
    } catch (e) { backoff(); return null; }
  }
  function backoff() { const steps = [30, 60, 120, 300]; Q.nextAt = now() + steps[Math.min(Q.fails, steps.length - 1)] * 1000; Q.fails++; status('Could not reach the server. Your progress is kept here and saves when it can.'); }
  const body = (extra) => {
    S.hitB = hitCount; if (S.mult == null) S.mult = 1;
    S.nb = member && cfg.pBadge === false ? 1 : 0;
    const pace = { ...PACE, iv: PACE.iv.slice(), jr: PACE.jr.slice(), idle: Math.round(now() - lastAct) };
    return Object.assign({ s: S, rev: S.rev || 0, tab: TAB, dv: C.DV, pace, el: Q.snap ? Math.round(pnow() - Q.snap) : null }, extra || {});
  };
  /** Take the server's answer. Returns false when this page should stop. */
  function absorb(r, whole, at) {
    if (!r || !r.state) return false;
    if (r.now) srvOff = r.now - now();
    member = !!r.member;
    if (r.stale) { pauseHere('Your save moved on in another tab or device.'); return false; }
    // the page now plays on from the server's copy (taken just now) or from its own snapshot (taken at `at`)
    const fixedNow = whole || (r.flags && r.flags.length) || (r.clamps && r.clamps.length);
    Q.snap = fixedNow ? pnow() : at || Q.snap;
    if (r.reload && !Q.reloaded) {
      Q.reloaded = true; let done = false; try { done = sessionStorage.getItem('litmines_dv') === C.DV; sessionStorage.setItem('litmines_dv', C.DV); } catch (e) { /* ok */ }
      if (!done) { toast('Lit Mines was updated. Reloading with your save.'); setTimeout(() => location.reload(), 1800); }
    }
    const fixed = (r.flags && r.flags.length) || (r.clamps && r.clamps.length);
    if (whole || fixed) {
      const keepHeld = S && S.held;
      S = C.adoptFrenzy(C.migrate(r.state), S); hitCount = Math.min(S.hitB || 0, hitCount);
      if (keepHeld && S.inv[keepHeld]) S.held = keepHeld;
      shownOre = Math.min(shownOre, S.ore);
      if (r.flags && r.flags.length) { toast('Watchdog adjusted your progress.', 'warn'); status('Watchdog adjusted your progress.'); }
      paintAP(); setCursor(); paintStatus(); drawBlock();
    } else { S.rev = r.state.rev; S.t = r.state.t; }
    if (!r.flags || !r.flags.length) status('Saved.');
    return true;
  }
  /** Save now (or run a server action). Requests never overlap. */
  function send(action, extra, whole) {
    const run = async () => {
      if (mode !== 'synced' || paused) return null;
      const at = pnow(), r = await remote(action, body(extra));
      Q.lastSave = now(); Q.want = 0;
      if (r) absorb(r, whole || action !== 'save', at);
      return r;
    };
    Q.busy = (Q.busy || Promise.resolve()).then(run, run);
    return Q.busy;
  }
  A.send = send;
  /** Something worth saving happened: save in a few seconds, at most once every 20. */
  function dirty() {
    if (!S) return;
    if (mode !== 'synced') { if (now() - localAt > 2000) saveLocal(); return; }
    const at = Math.max(now() + 3000, Q.lastSave + 20000);
    if (!Q.want || at < Q.want) Q.want = at;
  }
  function syncTick() {
    if (mode !== 'synced' || paused || document.hidden) return;
    if (!Q.want && now() - Q.lastSave > 120000) Q.want = now();
    if (Q.want && now() >= Q.want && now() >= Q.nextAt) { Q.want = 0; send('save'); }
  }
  function keepalive() {
    if (mode !== 'synced' || paused || !S) return;
    try {
      Q.keepAt = pnow();
      Q.keep = fetch(API + '/api/idle?action=save', { method: 'POST', credentials: 'include', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body()) })
        .then((r) => (r.ok ? r.json() : null)).catch(() => null);
      Q.lastSave = now();
    } catch (e) { Q.keep = null; }
  }

  /* ---------- one tab at a time ---------- */
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('litmines') : null;
  let started = false, startedAt = 0, otherTab = false;
  if (bc) bc.onmessage = (e) => {
    const m = e.data || {}; if (m.id === TAB) return;
    if (m.t === 'hello' && started && !paused) bc.postMessage({ t: 'here', id: TAB });
    if (m.t === 'here') otherTab = true;
    if (m.t === 'take' && started && !paused) { saveLocal(); if (mode === 'synced') keepalive(); pauseHere('You are playing in another tab.'); }
  };
  function pauseHere(why) {
    paused = true;
    openLayer('<div class="im-modal mc-screen" role="dialog" aria-modal="true"><h2>Game paused</h2><p>' + esc(why) + '</p><div class="im-acts"><button type="button" class="im-btn" id="m-here">Play here</button></div></div>', true);
    $('#m-here').onclick = () => { if (bc) bc.postMessage({ t: 'take', id: TAB }); setTimeout(() => location.reload(), 600); };
  }
  function checkOtherTabs() {
    return new Promise((res) => {
      if (!bc) { res(); return; }
      bc.postMessage({ t: 'hello', id: TAB });
      setTimeout(() => {
        if (!otherTab) { res(); return; }
        openLayer('<div class="im-modal mc-screen" role="dialog" aria-modal="true"><h2>Already open</h2><p>Lit Mines is open in another tab. Play here instead?</p><div class="im-acts"><button type="button" class="im-btn" id="m-here">Play here</button></div></div>', true);
        $('#m-here').onclick = () => { bc.postMessage({ t: 'take', id: TAB }); closeLayer(); setTimeout(res, 1200); };
      }, 250);
    });
  }

  /* ---------- supporter helpers: a buy queue, crates, raids, prestige ---------- */
  let qAt = 0, openAt = 0;
  function autos() {
    if (!member || paused || document.hidden) return;
    const q = perk('pQueue') ? cfg.buyQ : null;
    if (q && D.GENS[q.gen]) {
      if (S.gens[q.gen] >= q.to) { toast('Buy queue done: ' + q.to + ' ' + esc(D.GENS[q.gen].name) + '.', 'ach', GENSPR[q.gen]); cfg.buyQ = null; saveCfg(); upd(true); }
      else if (now() - qAt >= 30000 && C.buyGen(S, q.gen, 1)) { qAt = now(); afterBuy(); }
    }
    if (cfg.autoOpen && C.unopened(S) > 0 && layer.hidden && now() - openAt > 2000 && A.quickOpen) { openAt = now(); A.quickOpen(); }
    // the helpers that ask the server wait after a failure (30 s, 60, 120, 300) and warn once per streak
    if (now() < helpNext || (mode === 'synced' && now() < Q.nextAt)) return;
    const quiet = helpFails > 0, run = (p) => { helpBusy = true; return p.then(helped, () => helped(false)).finally(() => { helpBusy = false; }); };
    if (helpBusy) return;
    if (cfg.autoRaid && A.raidSend) {
      if (raidReady()) return run(A.raidCollect(quiet));
      if (!S.exp) return run(A.raidSend(cfg.lastRaid || 'dungeon', quiet));
    }
    if (cfg.autoPrestige && C.canPrestige(S) && C.tokenGain(S) >= cfg.target && !(mode === 'guest' && S.pres === 0) && A.applyPrestige) run(A.applyPrestige(quiet));
  }
  let helpNext = 0, helpFails = 0, helpBusy = false;
  /** true: it worked; false: it failed, so wait longer; null: nothing was tried */
  function helped(ok) {
    if (ok == null) return;
    if (ok) { helpFails = 0; helpNext = 0; return; }
    const steps = [30, 60, 120, 300]; helpNext = now() + steps[Math.min(helpFails, steps.length - 1)] * 1000; helpFails++;
  }

  /* ---------- main loop: logic in 0.1 s steps, the world at 8 frames a second ---------- */
  let last = pnow(), acc = 0, slow = 0, worldT = 0, hiddenAt = 0, fpsN = 0, fps = 60, fpsT = 0;
  const IDLE_MARKS = [1, 2, 3, 5, 10];
  let idleFired = 0;
  function frame() {
    const t = pnow(), dt = Math.min(1, Math.max(0, t - last) / 1000); last = t;
    if (!document.hidden && !paused) {
      acc += dt;
      while (acc >= 0.1) { C.tick(S, 0.1, mult()); acc -= 0.1; }
      paint(false); stepFx();
      worldT += dt; if (worldT >= 0.125) { worldT = 0; frameN++; drawWorld(); }
      if (cfg.bedAt) { if (now() > cfg.bedAt.until) bedrockGone(); else paintTimer(); }
      fpsN++; if (t - fpsT > 1000) { fps = fpsN; fpsN = 0; fpsT = t; }
      slow += dt; if (slow >= 0.5) { slow = 0; tickSlow(); }
    }
    raf(frame);
  }
  function tickSlow() {
    upd(); paintStatus(); paintHotbar(); paintF3(); paintAP(); clockCheck(); markWatch();
    newAch(); paintSyn(); autos(); syncTick();
    if (mode !== 'synced' && now() - localAt > 5000) saveLocal();
    const idleMin = (now() - lastAct) / 60000;
    while (idleFired < IDLE_MARKS.length && idleMin >= IDLE_MARKS[idleFired]) { fire('idle:' + IDLE_MARKS[idleFired]); idleFired++; }
  }
  ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { if (now() - lastAct >= 300000) PACE.brk++; lastAct = now(); idleFired = 0; }, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => {
    if (!S || paused) return;
    if (document.hidden) { hiddenAt = now(); saveLocal(); keepalive(); }
    else {
      last = pnow();
      if (Q.keep) { const p = Q.keep, at = Q.keepAt; Q.keep = null; p.then((r) => { if (r) absorb(r, false, at); }); }
      const away = hiddenAt ? now() - hiddenAt : 0; hiddenAt = 0;
      if (away > 2000) { if (away < 30000) C.tick(S, away / 1000, 1); else { const g = C.offline(S, away, perk('pOff')); if (g > 0) toast('While you were away: +' + fmt(g) + ' ore'); } paint(true); }
    }
  });

  /* ---------- typed words, keys, the moon, the bed, the splash ---------- */
  let typed = '';
  function paintF3() {
    const f = $('#im-f3'); if (f.hidden) return;
    const o = curOre();
    f.textContent = 'Lit Mines 1.8.9 (idle/vanilla)\n' + fps + ' fps\nXYZ: 96.000 / ' + (-S.breaks) + '.000 / 80.000\nBlock: ' + o.name + ' (' + C.hitsFor(S, C.nextBlock(S)) + ' swings)\nBiome: ' + D.PRESTIGE.tiers[C.tierOf(S)] + '\nBreaking power: ' + C.bp(S) + '\nParticles: ' + parts.length;
  }
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(input|textarea|select)$/i.test(e.target.tagName)) return;
    if (!S || paused) return;
    if (e.key === 'F3') { e.preventDefault(); const f = $('#im-f3'); f.hidden = !f.hidden; paintF3(); egg('f3'); return; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key) && layer.hidden) { const t = TABS[Number(e.key) - 1]; if (t) { snd('select'); showTab(t[0]); egg('hotbar'); } return; }
    if (e.key.length !== 1 || e.repeat) return;
    typed = (typed + e.key.toLowerCase()).slice(-16);
    for (let n = 2; n <= typed.length; n++) fire('type:' + typed.slice(-n));
    if (typed.endsWith('gg')) { typed = ''; toast('GG! +5 Karma (Jerry is keeping it)'); egg('gg'); }
    else if (typed.endsWith('ez')) { typed = ''; toast('<b>You:</b> ' + esc(pickOne(D.EZ))); egg('ez'); }
  });
  const KONAMI = 'arrowup,arrowup,arrowdown,arrowdown,arrowleft,arrowright,arrowleft,arrowright,b,a';
  document.addEventListener('lit:konami', () => { if (keysSeen.join(',') !== KONAMI) return; keysSeen.length = 0; fire('key:' + 'konami'); flash('#000'); sfx('portal'); });
  const MOONS = ['Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent', 'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous'];
  $('#im-moon').addEventListener('click', () => {
    cfg.moon = ((cfg.moon || 0) + 1) % 8; if (!cfg.moons.includes(cfg.moon)) cfg.moons.push(cfg.moon); saveCfg();
    toast(MOONS[cfg.moon]); snd('tick', { rate: 0.8 + cfg.moon * 0.05 }); drawWorld(); egg('moon'); poke('moon');
    if (cfg.moons.length >= 8) egg('lunar');
  });
  let bedEarly = false;
  $('#im-bed').addEventListener('click', (e) => {
    if (!real(e)) PACE.u++;
    if (bedDown > now() || paused) { bedEarly = true; return; }
    if (real(e) && bedDown) { PACE.bt++; if (!bedEarly && now() - bedDown < 150) PACE.bq++; }
    bedEarly = false;
    poke('bed'); bedDown = now() + R.bedEvery * 1000; S.bed = (S.bed || 0) + 1; sfx('break'); drawWorld();
    chips(...fxAt(e), { c: ['#c02a2a', '#f4f0ea', '#e8483e'] }, 14, true);
    const [x, y] = sceneXY(e); popNum('Bed ' + S.bed, x, y - 6, false, '#ff9a9a');
    if (S.bed === 1) toast('<b>BED DESTRUCTION</b><br>Your bed was broken. It grows back in ' + R.bedEvery + ' seconds.');
    newAch(); upd(true);
  });
  let splashN = 0;
  function newSplash() { txt($('#im-splash'), pickOne(D.SPLASH)); }
  $('#im-splash').addEventListener('click', () => { newSplash(); snd('tick'); splashN++; poke('splash'); });

  /* ---------- the daily reward: a 7 day track (D.DAILY), on the server for an account, on this device for a guest ---------- */
  const dailyNow = () => C.daily(S, srvNow(), perk('dailyKeep'));
  function paintDaily() {
    const b = $('#im-daily'); if (!b || !S) return;
    const st = dailyNow(); b.classList.toggle('ready', st.ready);
    txt($('#im-dailyt'), st.ready ? 'Day ' + st.cycle + '!' : mmss(st.opens - srvNow()));
  }
  function dailyModal() {
    const st = dailyNow(), L = D.DAILY.length;
    const at = st.ready ? st.cycle : (st.streak % L) + 1; // the day the next claim lands on
    const done = st.ready ? (st.lost ? 0 : at - 1) : ((st.streak - 1) % L) + 1;
    const track = D.DAILY.map((d, i) => {
      const k = i + 1, cls = k <= done && !(st.ready && k === at) ? ' got' : k === at ? (st.ready ? ' now' : ' next') : '';
      return '<div class="im-day' + cls + (k === L ? ' big' : '') + '"><small>Day ' + k + '</small>' + spr(k === L ? 'ender' : 'chest', 2) +
        '<span class="dc">' + d.crates + ' crate' + (d.crates > 1 ? 's' : '') + '</span><span class="c-lp">' + d.dust + ' dust</span></div>';
    }).join('');
    const line = st.ready ? (st.lost ? '<p class="c-r">You missed a day, so the streak starts again.</p>' : st.kept ? '<p class="c-g">You missed a day, and the Streak saver kept your streak.</p>' : '')
      + '<p>Today makes a <span class="c-y">' + st.next + ' day</span> streak.</p>'
      : '<p>Streak: <span class="c-y">' + st.streak + ' day' + (st.streak === 1 ? '' : 's') + '</span>. The next reward opens in <span id="m-dwait">' + mmss(st.opens - srvNow()) + '</span>.</p>';
    openLayer('<div class="im-modal mc-screen im-dailyw" role="dialog" aria-modal="true" aria-label="Daily reward"><h2>Daily reward</h2>' + line + '<div class="im-days">' + track + '</div>' +
      '<p class="im-note">' + (member ? (perk('dailyKeep') ? 'Your Streak saver keeps the streak through one missed day.' : 'Your Streak saver is switched off.') : 'A new day starts at midnight UTC. Supporters keep their streak through a missed day.') + '</p>' +
      '<div class="im-acts">' + (st.ready ? '<button type="button" class="im-btn" id="m-dclaim">Claim day ' + at + '</button>' : '') + '<button type="button" class="im-btn" id="m-dclose">' + (st.ready ? 'Later' : 'Done') + '</button></div></div>');
    $('#m-dclose').onclick = closeLayer;
    if ($('#m-dclaim')) $('#m-dclaim').onclick = claimDaily;
    snd('book');
  }
  let dailyBusy = false;
  async function claimDaily() {
    if (dailyBusy) return; dailyBusy = true;
    try {
      let res = null;
      if (mode === 'synced') {
        const r = await send('daily', { keep: cfg.dailyKeep !== false }, true);
        if (!r || !r.ok) { toast('Could not claim it right now. Try again in a moment.', 'warn'); return; }
        res = r.daily;
      } else { res = C.dailyClaim(S, srvNow(), perk('dailyKeep')); saveLocal(); }
      closeLayer(); if (!res) return;
      banner('DAY ' + res.n + ' STREAK!', res.day === D.DAILY.length ? '#55ffff' : '#ffd24a'); flash('#ffd24a'); snd(res.day === D.DAILY.length ? 'j3' : 'j2');
      stars(BLOCK_FX[0], BLOCK_FX[1], '#ffd24a', res.day === D.DAILY.length ? 36 : 18);
      toast('Daily reward: +' + res.crates + ' crate' + (res.crates > 1 ? 's' : '') + ' and ' + res.dust + ' dust.', 'ach', res.day === D.DAILY.length ? 'ender' : 'chest');
      fire('daily:' + res.n); newAch(); paint(true); paintStatus(); paintDaily();
    } finally { dailyBusy = false; }
  }
  $('#im-daily').addEventListener('click', () => { $('#im-daily').blur(); dailyModal(); });
  /** Once a visit, a moment after the mine opens: today's reward, if it is waiting and nothing else is on screen. */
  function dailyPrompt() { setTimeout(() => { if (S && !paused && layer.hidden && dailyNow().ready && !document.hidden) dailyModal(); }, 2500); }

  /* ---------- tab alerts (a supporter perk): the tab title says what is waiting while you are in another tab ---------- */
  const TITLE = document.title;
  function alertTitle() {
    let t = TITLE;
    if (S && document.hidden && perk('pAlerts')) {
      const m = raidReady() ? 'Raid is back' : dailyNow().ready ? 'Daily reward' : C.canPrestige(S) ? 'Prestige ready' : '';
      if (m) t = '(!) ' + m + ' | ' + TITLE;
    }
    if (document.title !== t) document.title = t;
  }
  setInterval(() => { alertTitle(); if (S && !document.hidden) { paintDaily(); const w = $('#m-dwait'); if (w) { const st = dailyNow(); txt(w, mmss(st.opens - srvNow())); } } }, 1000);
  document.addEventListener('visibilitychange', alertTitle);

  /* ---------- boot ---------- */
  function waitAuth() { return new Promise((res) => { let n = 0; const t = setInterval(() => { if (window.LitAuth || ++n > 60) { clearInterval(t); res(window.LitAuth || null); } }, 100); }); }
  function loadArt() {
    const ld = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(i); i.src = src; });
    return Promise.all([ld(ART.atlas + (ART.v ? '?v=' + ART.v : '')), ld(ART.scene + (ART.v ? '?v=' + ART.v : ''))]).then((a) => { ATLAS = a[0]; SCENE = a[1]; });
  }
  /* the walkers (Jerry, sheep, the apple, the creeper) grow with the scene, so they stay the same size against the world */
  function actScale() { const w = $('#im-scene').clientWidth || 430; $('#im-scene').style.setProperty('--act', String(Math.max(1, Math.min(2.4, w / 430)).toFixed(2))); }
  if (window.ResizeObserver) new ResizeObserver(actScale).observe($('#im-scene')); else window.addEventListener('resize', actScale);
  function start() {
    (window.LMParts || []).forEach((f) => f(A));
    document.querySelectorAll('[data-spr]').forEach((e) => setSpr(e, e.dataset.spr, Number(e.dataset.sc) || 2));
    hitCount = Math.max(0, S.hitB || 0);
    buildHotbar(); newSplash(); setHeld(S.held); showTab('mine'); newBlock(); paint(true); paintSyn(); paintAP(); paintStatus();
    if (cfg.bedAt && cfg.bedAt.n === S.breaks && now() > cfg.bedAt.until) bedrockGone();
    C.refreshLore(S); C.questAdvance(S);
    started = true; startedAt = last = pnow(); raf(frame); jerrySoon(true); sheepSoon(true); openKnown(); restoreSheep(); qaTools();
    paintDaily(); dailyPrompt();
    window.addEventListener('pagehide', () => { saveLocal(); keepalive(); });
  }
  async function claimFlow() {
    const g = loadLocal() || C.fresh(1);
    openLayer('<div class="im-modal mc-screen" role="dialog" aria-modal="true"><h2>Claim Prestige 1</h2><p>Your account will start at Prestige 1 with ' + Math.min(D.PRESTIGE.importCap, Math.max(1, C.tokenGain(g) + g.tok)) + ' tokens, your pickaxe, your secrets and the early advancements you earned. The rest begins fresh and counts on the board.</p><div class="im-acts"><button type="button" class="im-btn" id="m-claim">Claim</button><button type="button" class="im-btn" id="m-skip">Play on this device instead</button></div></div>', true);
    return new Promise((res) => {
      $('#m-claim').onclick = async () => {
        const r = await remote('claim', { guest: { tok: C.tokenGain(g) + g.tok, ach: g.ach, eggs: g.eggs, pk: g.pk, sk: g.sk }, tab: TAB });
        closeLayer(); try { localStorage.removeItem('litmines_claim'); } catch (e) { /* ok */ }
        res(r);
      };
      $('#m-skip').onclick = () => { closeLayer(); try { localStorage.removeItem('litmines_claim'); } catch (e) { /* ok */ } res(null); };
    });
  }
  /* Dev build helpers (see the dev notes in idle-data.js). */
  async function devCall(op, args) {
    if (mode !== 'synced') { toast('Dev helpers need a signed-in save.', 'warn'); return false; }
    const r = await send('dev', { op, args: args == null ? null : args }, true);
    if (r && r.msg) toast(esc(r.msg)); else if (r && r.error) toast(esc(r.error), 'warn');
    return !!(r && r.ok);
  }
  A.dev = {
    unlock: (code) => devCall('unlock', String(code || '')),
    render: async (on) => { const ok = await devCall('render', on !== false); if (ok) noRender = on === false; return ok; },
    mega: async (n) => { const v = Math.max(0, Number(n) || 0); const ok = await devCall('mega', v); if (ok) { S.mega = v; dirty('mega'); paint(true); } return ok; },
  };
  /* QA helpers for test builds: ?qa=1 (or localStorage lm_qa = 1) puts them on LM.qa. The server only honours them on test accounts. */
  function qaTools() {
    let on = /[?&]qa=1(&|$)/.test(location.search);
    try { on = on || localStorage.getItem('lm_qa') === '1'; } catch (e) { /* ok */ }
    if (!on) return;
    const call = async (op, args) => {
      if (mode !== 'synced') { toast('QA helpers need a signed-in save.', 'warn'); return false; }
      const r = await send('qa', { op, args: args || null }, true);
      if (r && r.msg) toast(esc(r.msg)); else if (r && r.error) toast(esc(r.error), 'warn');
      return !!(r && r.ok);
    };
    A.qa = { boost: () => call('boost'), give: (id, n) => call('give', { id, n }), crates: (n) => call('give', { id: 'crate', n }), prestige: () => call('prestige') };
    console.info('[Lit Mines] QA helpers on: LM.qa.boost(), LM.qa.give(id, n), LM.qa.crates(n)');
  }
  async function init() {
    await Promise.all([loadArt(), checkOtherTabs()]);
    const auth = await waitAuth();
    let loaded = null;
    if (auth) user = await auth.getUser();
    if (user) {
      const r = await remote('load', null, '&tab=' + TAB + (cfg.pOff === false ? '&lean=1' : ''));
      if (r && r.none) {
        const wantsClaim = (() => { try { return localStorage.getItem('litmines_claim') === '1'; } catch (e) { return false; } })();
        loaded = wantsClaim ? await claimFlow() : await remote('claim', { guest: null, tab: TAB });
      } else loaded = r;
      if (loaded && loaded.state) {
        S = C.migrate(loaded.state); mode = 'synced'; member = !!loaded.member; Q.lastSave = now(); Q.snap = pnow();
        if (loaded.now) srvOff = loaded.now - now();
        if (loaded.gain > 0) setTimeout(() => toast('While you were away: +' + fmt(loaded.gain) + ' ore'), 800);
        status('Saved to your account.'); txt($('#im-acct-n'), user.name || 'Account');
      }
    }
    if (!S) {
      S = loadLocal();
      if (!S) { S = C.fresh(seedNew()); S.t = now(); }
      else { const g = C.offline(S, now() - S.t, false); if (g > 0) setTimeout(() => toast('While you were away: +' + fmt(g) + ' ore'), 800); }
      try { if (localStorage.getItem('litmines_local') === '1' || S.pres > 0) mode = 'local'; } catch (e) { /* ok */ }
      if (user) txt($('#im-acct-n'), user.name || 'Account');
      status(mode === 'guest' ? 'Saved on this device. Log in at Prestige 1 to join the board.' : 'Saved on this device.');
    }
    S.fzP = 0; // no reel survives a reload
    if (mode !== 'synced') member = !!(auth && auth.isMember());
    start();
  }
  init();
})();