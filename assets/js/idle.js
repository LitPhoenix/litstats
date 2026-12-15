/* Lit Mines: the page. Plays with IdleCore, syncs with /api/idle when signed in. */
(function () {
  'use strict';
  const C = window.IdleCore, D = window.IdleData, R = D.RULES, ART = window.IdleArt;
  const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : '';
  const $ = (s, el) => (el || document).querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const rand = (a, b) => a + Math.random() * (b - a);
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = () => Date.now();
  const oreById = {}; D.ORES.forEach((o, i) => { oreById[o.id] = Object.assign({ i }, o); });

  /* ---------- numbers: full below a million, three decimals above ---------- */
  const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  function fmt(n) {
    if (!isFinite(n) || n <= 0) return '0';
    if (n < 10) return (Math.floor(n * 10) / 10).toString();
    if (n < 1e6) return Math.floor(n).toLocaleString('en-US');
    const e = Math.floor(Math.log10(n) / 3);
    if (e >= SUF.length) return n.toExponential(3).replace('+', '');
    return (Math.floor(n / Math.pow(1000, e) * 1000) / 1000).toFixed(3) + SUF[e];
  }
  const int = (n) => Math.floor(n || 0).toLocaleString('en-US');

  /* ---------- sound: the site's samples plus a CC0 pack for the game ---------- */
  const sfx = (n, o) => { try { if (window.LitSFX) LitSFX.play(n, o); } catch (e) { /* sound is optional */ } };
  const SND = {
    mine: ['mine0', 'mine1', 'mine2', 'mine3', 'mine4'], coins: ['coins'], anvil: ['anvil'], latch: ['latch'], tick: ['tick'], select: ['select'],
    confirm: ['confirm'], error: ['error'], power: ['power'], doom: ['doom'], fail: ['fail'], j1: ['jingle1'], j2: ['jingle2'], j3: ['jingle3'],
    prestige: ['prestige'], pluck: ['pluck'], chop: ['chop'], grass: ['grass'], punch: ['punch'], book: ['book'],
  };
  // loudness is evened out when a file is decoded; these only set how loud each kind should feel next to the others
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
    const t = performance.now(); if (t - (slast[name] || 0) < 45) return; slast[name] = t;
    const list = SND[name], f = list[Math.floor(Math.random() * list.length)], c = sctx(); if (!c) return;
    const go = () => {
      const b = sbuf[f]; if (!b || c.state !== 'running') return;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = b.buf; src.playbackRate.value = (o && o.rate) || 1;
      g.gain.value = b.norm * (GAIN[name] || .5) * master() * ((o && o.gain) || 1);
      src.connect(g); g.connect(c.destination); src.start();
    };
    if (sbuf[f]) go(); else sload(f).then(() => { if (performance.now() - t < 250) go(); });
  }
  const preload = () => { if (soundOn() && sctx()) Object.values(SND).forEach((l) => l.forEach(sload)); };
  ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, preload, { once: true, capture: true }));

  /* ---------- pixel art: one atlas drawn by scripts/art/idle/build.py ---------- */
  let ATLAS = null, SCENE = null;
  const sprCache = {};
  function sprite(key, scale) {
    const sc = scale || 1, ck = key + '|' + sc;
    if (sprCache[ck]) return sprCache[ck];
    const m = ART.map[key] || ART.map.missing, cv = document.createElement('canvas'); cv.width = m[2] * sc; cv.height = m[3] * sc;
    const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(ATLAS, m[0], m[1], m[2], m[3], 0, 0, cv.width, cv.height);
    return (sprCache[ck] = cv.toDataURL());
  }
  const spr = (key, cls) => '<span class="im-spr' + (cls ? ' ' + cls : '') + '" style="background-image:url(' + sprite(key) + ')"></span>';
  const sprEl = (key) => { const e = el('span', 'im-spr'); e.style.backgroundImage = 'url(' + sprite(key) + ')'; return e; };
  const setSpr = (e, key) => { if (e && e.dataset.k !== key) { e.dataset.k = key; e.style.backgroundImage = 'url(' + sprite(key) + ')'; } };
  const GENSPR = ART.gens;
  const oreSpr = (id) => 'ore_' + id;
  const pickKey = () => 'fk_' + D.FORGE[S.pk || 0].id;
  const skinKey = (id) => (id === 'default' || !id ? pickKey() : 'pick_' + id);
  const tileOf = (key, g, x, y, w) => { const m = ART.map[key] || ART.map.missing; g.drawImage(ATLAS, m[0], m[1], m[2], m[3], x, y, w || m[2], w || m[3]); };
  const h1 = (a, b) => { let x = Math.imul(a + 1, 0x9E3779B1) ^ Math.imul(b + 7, 0x85EBCA6B); x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 12; return ((x >>> 0) % 1000) / 1000; };

  /* ---------- state ---------- */
  const LS = 'litmines_v1', CFG = 'litmines_cfg';
  let S = null, mode = 'guest', user = null, member = false;
  let cfg = { autoBuy: false, autoOpen: false, autoPrestige: false, autoRaid: false, lastRaid: 'dungeon', target: 10, qty: 1, moon: 0, moons: [], bedAt: null, shaft: null, flagMode: false };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(CFG) || '{}')); } catch (e) { /* defaults */ }
  const saveCfg = () => { try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) { /* storage blocked */ } };
  let buffUntil = 0, hitCount = 0, special = null, tab = 'gens', lastAct = now(), lastRemote = 0, bedDown = false;
  const seedNew = () => (crypto.getRandomValues(new Uint32Array(1))[0] || 1) >>> 0;
  const mult = () => (now() < buffUntil ? R.frenzyMul : 1);

  function loadLocal() {
    try {
      const j = JSON.parse(localStorage.getItem(LS) || 'null');
      if (j && j.s && j.s.v === 1) return C.normalize(Object.assign(C.fresh(1), j.s));
    } catch (e) { /* corrupt save: start over */ }
    return null;
  }
  function saveLocal() {
    if (mode === 'synced' || !S) return;
    S.t = now();
    try { localStorage.setItem(LS, JSON.stringify({ s: S })); } catch (e) { /* storage blocked */ }
  }
  const pack = () => ({
    ore: S.ore, life: S.life, gens: S.gens, ups: S.ups, ench: S.ench, karma: S.karma, bed: S.bed, clicks: S.clicks, breaks: S.breaks, jerry: S.jerry,
    eggs: S.eggs, skin: S.skin, trail: S.trail, pk: S.pk, inv: S.inv, sock: S.sock, tried: S.tried, sh: S.sh, shT: S.shT, shB: S.shB, shw: S.shw,
    ores: { bedrock: S.ores.bedrock || 0 },
  });

  /* ---------- toasts and banners ---------- */
  function toast(msg, cls) {
    const box = $('#im-toasts'); if (!box) return;
    const t = el('div', 'im-toast ' + (cls || ''), msg);
    box.appendChild(t); setTimeout(() => t.remove(), 4300);
    while (box.children.length > 4) box.firstChild.remove();
  }
  function banner(text, color) {
    const sc = $('#im-scene'); sc.querySelectorAll('.im-banner').forEach((x) => x.remove());
    const b = el('div', 'im-banner', text); b.style.setProperty('--c', color || '#55ffff');
    sc.appendChild(b); setTimeout(() => b.remove(), 1600);
  }
  function shake() { if (reduce) return; const s = $('#im-scene'); s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake'); }
  function flash(color) { if (reduce) return; const s = $('#im-scene'); s.style.setProperty('--flash', color || '#fff'); s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash'); }
  function newAch() {
    const got = C.checkAch(S);
    got.forEach((a) => toast('<b>Achievement Get!</b><br>' + esc(a.name) + ' (+' + a.ap + ' AP)', 'ach'));
    if (got.length) { sfx('xp'); paintAP(); }
  }
  function egg(id) {
    if (!C.addEgg(S, id)) return false;
    const e = D.EGGS.find((x) => x.id === id);
    toast('<b>Achievement Get!</b><br>' + esc(e.name) + ' (+' + e.ap + ' AP)', 'ach'); sfx('xp'); paintAP();
    if (tab === 'ach') buildAch();
    return true;
  }

  /* ---------- particles: one canvas over the scene ---------- */
  const fxc = $('#im-fx'), fg = fxc.getContext('2d'), FW = 384, FH = 320, parts = [];
  fg.imageSmoothingEnabled = false;
  function fxXY(ev) { const r = $('#im-scene').getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * FW, (ev.clientY - r.top) / r.height * FH]; }
  const BLOCK_FX = [96 * 2, 80 * 2];
  function emit(x, y, o) {
    if (reduce) return;
    for (let i = 0; i < o.n; i++) {
      if (parts.length > 320) parts.shift();
      const a = o.dir != null ? o.dir + rand(-o.spread, o.spread) : rand(0, Math.PI * 2), sp = rand(o.speed * 0.35, o.speed);
      const life = Math.floor(rand(o.life[0], o.life[1]));
      parts.push({ x: x + rand(-(o.jit || 0), o.jit || 0), y: y + rand(-(o.jit || 0), o.jit || 0), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.lift || 0),
        g: o.g == null ? 0.22 : o.g, life, max: life, s: Math.round(rand(o.size[0], o.size[1])), c: o.colors[i % o.colors.length], glow: !!o.glow, star: !!o.star, drag: o.drag || 0.985 });
    }
  }
  function chips(x, y, ore, n, big) {
    const cols = [ore.c[1], ore.c[2], ore.c[0]];
    emit(x, y, { n, colors: cols, speed: big ? 7 : 4.5, size: big ? [4, 8] : [3, 5], life: [26, 46], g: 0.32, lift: 2.2, jit: big ? 18 : 4 });
    emit(x, y, { n: Math.ceil(n * 0.8), colors: ['#ffffff', '#fff3a0', '#ffb02a'], speed: big ? 9 : 7, size: [2, 3], life: [10, 20], g: 0.12, glow: true, jit: 3 });
  }
  function stars(x, y, color, n) { emit(x, y, { n, colors: [color, '#ffffff'], speed: 5, size: [3, 4], life: [40, 70], g: -0.02, star: true, glow: true, jit: 30, drag: 0.95 }); }
  function stepFx() {
    if (!parts.length) { if (stepFx.dirty) { fg.clearRect(0, 0, FW, FH); stepFx.dirty = false; } return; }
    stepFx.dirty = true;
    fg.clearRect(0, 0, FW, FH);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy;
      if (--p.life <= 0 || p.y > FH + 10) { parts.splice(i, 1); continue; }
      const a = Math.min(1, p.life / p.max * 1.6), x = Math.round(p.x), y = Math.round(p.y);
      fg.globalAlpha = a;
      fg.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
      fg.fillStyle = p.c;
      if (p.star) { fg.fillRect(x - p.s, y, p.s * 2 + 1, 1); fg.fillRect(x, y - p.s, 1, p.s * 2 + 1); fg.fillRect(x - 1, y - 1, 3, 3); }
      else { fg.fillRect(x, y, p.s, p.s); if (!p.glow && p.s > 3) { fg.fillStyle = '#0006'; fg.fillRect(x, y + p.s - 1, p.s, 1); } }
    }
    fg.globalAlpha = 1; fg.globalCompositeOperation = 'source-over';
  }
  /* trails: the pickaxe sheds particles as it moves over the scene */
  const TRAIL_FX = {
    dust: { colors: ['#b4bacb', '#8d93a6'], g: 0.05, size: [2, 3] }, spark: { colors: ['#fff3a0', '#ffd24a', '#ffffff'], g: 0.02, size: [2, 3], glow: true },
    ember: { colors: ['#ff7a1a', '#ffb02a', '#ff4a1a'], g: -0.06, size: [2, 4], glow: true }, heart: { colors: ['#ff5a7a', '#ff9ab0'], g: -0.04, size: [3, 4] },
  };
  let trailT = 0;
  $('#im-scene').addEventListener('pointermove', (e) => {
    if (!S || S.trail === 'none' || !TRAIL_FX[S.trail] || reduce) return;
    const t = performance.now(); if (t - trailT < 24) return; trailT = t;
    const f = TRAIL_FX[S.trail], [x, y] = fxXY(e);
    emit(x - 6, y - 6, { n: 2, colors: f.colors, speed: 0.9, size: f.size, life: [22, 40], g: f.g, glow: f.glow, jit: 3, drag: 0.96 });
  }, { passive: true });

  function popNum(text, x, y, big, color) {
    const box = $('#im-pops'); while (box.children.length > 40) box.firstChild.remove();
    const p = el('div', 'im-pop' + (big ? ' big' : ''), text); p.style.left = x + 'px'; p.style.top = y + 'px'; if (color) p.style.setProperty('--c', color);
    box.appendChild(p); setTimeout(() => p.remove(), 1000);
  }
  function sceneXY(ev) { const r = $('#im-scene').getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
  function blockXY() { const r = $('#im-block').getBoundingClientRect(), s = $('#im-scene').getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.top - s.top + r.height / 2]; }

  /* ---------- the world: sky, village, headframe and the wall you dig ---------- */
  const wc = $('#im-world'), wx = wc.getContext('2d');
  wx.imageSmoothingEnabled = false;
  const BG = ['bg_stone', 'bg_nether', 'bg_end', 'bg_deep'];
  const FILL = [
    [['stone', 60], ['coal', 14], ['iron', 9], ['gold', 5], ['redstone', 5], ['lapis', 3], ['diamond', 3], ['emerald', 1]],
    [['bg', 70], ['quartz', 22], ['debris', 8]], [['bg', 70], ['chorus', 24], ['dragon', 6]], [['bg', 66], ['sculk', 26], ['echo', 6], ['star', 2]],
  ];
  const wallKey = (t, r) => { const f = FILL[t], tot = f.reduce((a, x) => a + x[1], 0); let v = r * tot; for (const x of f) { if ((v -= x[1]) < 0) return x[0] === 'bg' || x[0] === 'stone' ? BG[t] : oreSpr(x[0]); } return BG[t]; };
  let frameN = 0;
  const cloudX = () => Math.floor((frameN / 6) % 236) - 40;
  function drawWorld() {
    if (!ATLAS || !S) return;
    const t = C.tierOf(S), g = wx;
    g.clearRect(0, 0, 192, 160);
    if (SCENE && SCENE.width) g.drawImage(SCENE, 0, 0);
    g.drawImage(ATLAS, ART.map.cloud[0], ART.map.cloud[1], 32, 12, cloudX(), 7, 32, 12);
    tileOf('moon' + (cfg.moon || 0), g, 164, 4);
    tileOf(bedDown ? 'bedx' : 'bed', g, 44, 31);
    // the wall (rows below the dirt)
    for (let r = 0; r < 6; r++) for (let c = 0; c < 12; c++) tileOf(wallKey(t, h1(c + t * 17, r + 3)), g, c * 16, 64 + r * 16);
    // the shaft mouth and the hollow around the block
    g.fillStyle = '#0a0912'; g.fillRect(88, 44, 16, 5);
    for (let r = 0; r < 5; r++) for (let c = 4; c < 8; c++) tileOf('cave', g, c * 16, 48 + r * 16);
    g.fillStyle = '#4a3022'; g.fillRect(88, 48, 1, 80); g.fillRect(103, 48, 1, 80); // ladder rails up to the headframe
    for (let y = 50; y < 128; y += 5) { g.fillStyle = '#6b4630'; g.fillRect(88, y, 16, 1); }
    // crew tunnels: what you own works either side of the block
    const owned = []; for (let i = S.gens.length - 1; i >= 0; i--) if (S.gens[i] > 0 && owned.length < 8) owned.push(i);
    for (let k = 0; k < 8; k++) {
      const left = k % 2 === 0, slot = Math.floor(k / 2), x = left ? (3 - slot) * 16 : 128 + slot * 16, y = 96;
      tileOf('cave', g, x, y);
      if (owned[k] != null) { const bob = ((frameN >> 3) + k) % 2 ? 0 : -1; tileOf(GENSPR[owned[k]], g, x, y + bob); }
    }
    // a miner walks the surface
    tileOf((frameN >> 3) % 2 ? 'miner1' : 'miner0', g, 112 + Math.abs(((frameN / 4) % 40) - 20), 31);
    // the queue: the next three blocks
    g.globalAlpha = 0.8;
    for (let i = 1; i <= 3; i++) { const o = D.ORES[C.oreAt(S.seed, S.breaks + i, t)]; tileOf(oreSpr(o.id), g, 72 + (i - 1) * 16, 108, 16); }
    g.globalAlpha = 1;
    if (hitCount === 0 && !reduce) tileOf('sel', g, 72, 56, 48);
  }
  /* clicking the world itself */
  wc.addEventListener('pointerdown', (e) => {
    const r = wc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 192, y = (e.clientY - r.top) / r.height * 160, [fx, fy] = fxXY(e);
    if (y >= 44 && y <= 50 && !(x >= 86 && x <= 106)) { snd('grass'); emit(fx, fy, { n: 10, colors: ['#78c84a', '#4aa23c', '#b6ee78'], speed: 3, size: [2, 3], life: [20, 34], g: 0.2, lift: 1.5 }); egg('grass'); return; }
    for (const tx of [130, 156, 178]) if (Math.hypot(x - (tx + 1), y - 35) < 7.5) { snd('chop'); emit(fx, fy, { n: 12, colors: ['#4aa23c', '#2f7a35', '#78c84a'], speed: 3, size: [2, 3], life: [30, 50], g: 0.08 }); egg('tree'); return; }
    if (x >= 7 && x <= 39 && y >= 20 && y <= 46) { snd('punch', { gain: 0.5 }); bubble('Nobody is home. Probably mining.', e.clientX - $('#im-scene').getBoundingClientRect().left, y / 160 * $('#im-scene').clientHeight, 2200); egg('cabin'); return; }
    const cx0 = cloudX(); if (x >= cx0 && x <= cx0 + 32 && y >= 6 && y <= 19) { emit(fx, fy, { n: 10, colors: ['#a898d0', '#ffffff'], speed: 2, size: [2, 4], life: [30, 50], g: 0 }); egg('cloud'); }
  });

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
    b.setAttribute('aria-label', 'Mine the ' + o.name + ' (' + need + ' swings)');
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
    $('#im-timer-t').textContent = (need - hitCount) + ' swings left, ' + (left / 1000).toFixed(1) + 's' + (C.bedrockPossible(C.bp(S)) ? '' : ' (pickaxe too weak)');
    $('#im-timer-b').style.width = (left / (o.timed * 1000) * 100).toFixed(1) + '%';
  }
  function bedrockGone() {
    cfg.bedAt = null; saveCfg();
    C.skipBlock(S); snd('fail'); banner('The bedrock sank back into the void', '#aaaaaa');
    toast('Bedrock needs breaking power. Forge a better pickaxe and raise Efficiency.', 'warn');
    egg('soclose'); newBlock(); paint(true);
  }
  function nightCheck() { const h = new Date().getHours(); if (h < 5 && !S.eggs.includes('night')) egg('night'); }
  function hit(ev) {
    lastAct = now();
    const idx = C.nextBlock(S), o = D.ORES[idx], need = C.hitsFor(S, idx);
    if (o.timed && cfg.bedAt && now() > cfg.bedAt.until) { bedrockGone(); return; }
    S.clicks++; hitCount++;
    const b = $('#im-block'); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 70);
    const [x, y] = ev && ev.clientX != null ? sceneXY(ev) : blockXY();
    const [fx, fy] = ev && ev.clientX != null ? fxXY(ev) : BLOCK_FX;
    snd('mine', { rate: 0.85 + Math.random() * 0.3 });
    chips(fx, fy, o, 4, false);
    if (hitCount < need) { drawBlock(); drawWorld(); paintTimer(); return; }
    const wasMissing = special === 'missing';
    const r = C.breakBlock(S, mult());
    if (o.timed) { cfg.bedAt = null; saveCfg(); }
    chips(BLOCK_FX[0], BLOCK_FX[1], r.ore, 22, true);
    sfx('break');
    popNum('+' + fmt(r.gain), x - 20, y - 20, r.ore.v >= 120 || o.timed, r.ore.c[1]);
    if (o.timed) { banner('BEDROCK BROKEN!', '#ffffff'); flash('#ffffff'); shake(); snd('j3'); stars(BLOCK_FX[0], BLOCK_FX[1], '#ffffff', 30); }
    else if (r.ore.v >= 6000) { banner('LEGENDARY ' + r.ore.name.toUpperCase() + '!', '#ffd24a'); flash('#ffd24a'); shake(); snd('j2'); stars(BLOCK_FX[0], BLOCK_FX[1], r.ore.c[1], 24); }
    else if (r.ore.v >= 120) { banner('RARE DROP! ' + r.ore.name, r.ore.c[1]); shake(); snd('j1'); stars(BLOCK_FX[0], BLOCK_FX[1], r.ore.c[1], 14); if (r.ore.v >= 400) flash(r.ore.c[1]); }
    if (r.crate) { banner('A CRATE!', '#ffd24a'); sfx('open'); }
    if (wasMissing) egg('e404');
    nightCheck();
    if (Math.random() < 0.0015) spawnApple();
    newAch(); newBlock(); paint(true);
  }
  $('#im-block').addEventListener('pointerdown', (e) => { if (e.button === 0 || e.pointerType !== 'mouse') hit(e); });
  $('#im-block').addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hit(null); } });
  function setCursor() { $('#im-block').style.cursor = 'url(' + sprite(skinKey(S.skin), 2) + ') 4 4, pointer'; $('#im-scene').style.cursor = 'url(' + sprite(skinKey(S.skin), 2) + ') 4 4, auto'; }

  /* ---------- actors: Jerry, sheep, apple, creeper, ghost ---------- */
  let jerryTimer = 0;
  function jerrySoon(first) { clearTimeout(jerryTimer); const f = S.karma.includes('k_jerry') ? 0.6 : 1; jerryTimer = setTimeout(spawnJerry, (first ? 40000 : rand(70000, 160000)) * f); }
  function bubble(text, x, y, ms) {
    const b = $('#im-bubble'); b.textContent = text; b.hidden = false; b.style.left = Math.max(4, Math.min(x, $('#im-scene').clientWidth - 230)) + 'px'; b.style.top = Math.max(4, y - 40) + 'px';
    clearTimeout(bubble.t); bubble.t = setTimeout(() => { b.hidden = true; }, ms || 2600);
  }
  function spawnJerry() {
    const box = $('#im-actors'), sc = $('#im-scene'), W = sc.clientWidth;
    if (document.hidden) { jerrySoon(); return; }
    const j = el('button', 'im-jerry'); j.type = 'button'; j.setAttribute('aria-label', 'Golden Jerry'); j.appendChild(sprEl('jerry'));
    const y = rand(sc.clientHeight * 0.12, sc.clientHeight * 0.4), line = D.JERRY[Math.floor(Math.random() * D.JERRY.length)];
    j.style.top = y + 'px'; j.style.left = '-60px'; j.style.transition = 'left 11s linear';
    box.appendChild(j); requestAnimationFrame(() => requestAnimationFrame(() => { j.style.left = (W + 10) + 'px'; }));
    bubble(line, 30, y, 3200); snd('pluck');
    let gone = false;
    j.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); if (gone) return; gone = true; j.remove();
      const rw = C.jerryClick(S);
      const [fx, fy] = fxXY(e); stars(fx, fy, '#ffd24a', 18);
      if (/Technoblade/.test(line)) egg('techno');
      applyReward(rw); newAch(); paint(true);
    });
    setTimeout(() => { if (!gone) j.remove(); jerrySoon(); }, 11500);
  }
  function applyReward(rw) {
    if (rw.type === 'frenzy') { buffUntil = now() + R.frenzySecs * 1000; banner('FRENZY x' + R.frenzyMul + '!', '#ffd24a'); flash('#ffd24a'); snd('power'); }
    else if (rw.type === 'burst') { banner('ORE BURST +' + fmt(rw.gain), '#55ffff'); snd('coins'); shake(); }
    else if (rw.type === 'dust') { banner('+' + rw.n + ' MYSTERY DUST', '#d9a8ff'); snd('confirm'); }
    else if (rw.type === 'crate') { banner('A CRATE!', '#ffd24a'); sfx('open'); }
    else if (rw.type === 'charm') toast('Charm found: ' + esc((D.CHARMS.find((c) => c.id === rw.id) || {}).name), 'ach');
    else if (rw.type === 'skin') toast('New pickaxe skin: ' + esc((D.SKINS.find((c) => c.id === rw.id) || {}).name), 'ach');
  }
  function walker(key, cls, secs, onClick) {
    const box = $('#im-actors'), W = $('#im-scene').clientWidth, a = el('button', cls); a.type = 'button';
    a.appendChild(sprEl(key)); a.style.left = '-60px'; a.style.transition = 'left ' + secs + 's linear';
    box.appendChild(a); requestAnimationFrame(() => requestAnimationFrame(() => { a.style.left = (W + 10) + 'px'; }));
    a.addEventListener('pointerdown', (e) => { e.stopPropagation(); onClick(a, e); });
    setTimeout(() => a.remove(), secs * 1000 + 300); return a;
  }
  function sheepSoon(first) { setTimeout(() => { if (!document.hidden) spawnSheep(); sheepSoon(); }, first ? rand(20000, 50000) : rand(120000, 260000)); }
  function spawnSheep() {
    const jeb = Math.random() < 0.25;
    walker('sheep', 'im-sheep' + (jeb ? ' jeb' : ''), 20, (a, e) => {
      const [x, y] = sceneXY(e), [fx, fy] = fxXY(e); snd('pluck');
      if (jeb) { egg('jeb'); emit(fx, fy, { n: 20, colors: ['#ff5555', '#55ff55', '#5555ff', '#ffff55', '#ff55ff'], speed: 4, size: [3, 4], life: [30, 50], g: 0.1 }); }
      else { popNum('Baa', x, y - 10); egg('sheep'); }
      a.remove();
    });
  }
  function spawnApple() {
    const box = $('#im-actors'), W = $('#im-scene').clientWidth, a = el('button', 'im-apple'); a.type = 'button'; a.appendChild(sprEl('apple'));
    a.style.left = rand(40, W - 70) + 'px'; a.style.top = rand(40, 120) + 'px'; box.appendChild(a);
    a.addEventListener('pointerdown', (e) => { e.stopPropagation(); egg('notch'); stars(...fxXY(e), '#ffd24a', 16); a.remove(); });
    setTimeout(() => a.remove(), 12000);
  }
  function creeperVisit() {
    if (document.hidden) return;
    const box = $('#im-actors'), W = $('#im-scene').clientWidth, c = el('div', 'im-creeper'); c.appendChild(sprEl('creeper'));
    c.style.left = (W * 0.72) + 'px'; box.appendChild(c); sfx('fuse'); bubble('Ssssss...', W * 0.62, $('#im-scene').clientHeight * 0.18, 2200);
    setTimeout(() => { c.remove(); flash('#fff'); shake(); snd('punch'); egg('creeper'); }, 2200);
  }
  function ghost() {
    const g = el('div', 'im-ghost'); g.style.left = rand(20, 70) + '%'; $('#im-fog').appendChild(g);
    setTimeout(() => g.remove(), 2500); egg('herobrine');
  }

  /* ---------- HUD, the xp bar, the status slots ---------- */
  let shownOre = 0;
  function paintAP() { $('#im-ap').textContent = C.points(S) + ' AP'; }
  function paintFrenzy() {
    const f = $('#im-frenzy'), left = buffUntil - now();
    f.hidden = left <= 0; document.body.classList.toggle('frenzy', left > 0);
    if (left > 0) f.textContent = 'FRENZY x' + R.frenzyMul + ' ' + Math.ceil(left / 1000) + 's';
  }
  function goal() {
    if (C.canPrestige(S)) return { name: 'Prestige is ready', p: 1, left: 'Open Prestige', act: 'pres', can: true };
    if (C.forgeReady(S)) return { name: 'Forge ready: ' + C.forgeNext(S).name, p: 1, left: 'Open the Forge', act: 'forge', can: true };
    let best = null;
    D.GENS.forEach((g, i) => { const c = C.genCost(i, S.gens[i]); if (!best || c < best.cost) best = { name: 'Buy ' + g.name, cost: c, act: 'gen', i }; });
    D.UPS.forEach((u) => { if (C.upAvailable(S, u) && u.cost < best.cost) best = { name: 'Upgrade: ' + u.name, cost: u.cost, act: 'up', id: u.id }; });
    const can = S.ore >= best.cost;
    return Object.assign(best, { p: Math.min(1, S.ore / best.cost), left: can ? 'Click to buy' : fmt(Math.max(0, best.cost - S.ore)) + ' to go', can });
  }
  $('#im-goal').addEventListener('click', () => {
    const g = goal();
    if (g.act === 'pres' || g.act === 'forge') { showTab(g.act); return; }
    if (g.can && g.act === 'gen' && C.buyGen(S, g.i, 1)) { snd('coins'); afterBuy(); return; }
    if (g.can && g.act === 'up' && C.buyUp(S, g.id)) { snd('confirm'); afterBuy(); return; }
    snd('error'); showTab(g.act === 'up' ? 'ups' : 'gens');
  });
  function afterBuy() { newAch(); paint(true); paintSyn(); drawWorld(); upd(); }
  function paint(force) {
    const target = S.ore; shownOre += (target - shownOre) * (force ? 1 : 0.35); if (Math.abs(target - shownOre) < 0.5) shownOre = target;
    $('#im-ore').textContent = fmt(shownOre);
    const per = C.rate(S) * mult();
    $('#im-per').textContent = fmt(per) + ' ore per second' + (mult() > 1 ? ' (frenzy)' : '');
    const g = goal();
    $('#im-goal-n').textContent = g.cost != null ? 'Cheapest: ' + g.name + ' (' + fmt(g.cost) + ')' : g.name;
    $('#im-goal-p').textContent = g.left; $('#im-goal').classList.toggle('can', !!g.can);
    $('#im-goal-b').style.width = (g.p * 100).toFixed(1) + '%';
    paintFrenzy();
  }
  const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
  const raidReady = () => !!S.exp && C.expReadyAt(S) - now() <= 1500;
  const shaftOpen = () => S.shB < S.sh;
  function paintStatus() {
    const un = C.unopened(S), cb = $('#im-crate');
    cb.disabled = un < 1; $('#im-crate-n').textContent = int(un); cb.classList.toggle('ready', un > 0);
    $('#im-dust').textContent = int(S.dust);
    $('#im-bp').textContent = (Math.round(C.bp(S) * 100) / 100).toString(); setSpr($('#im-bpicon'), pickKey());
    const rc = $('#im-raidchip'), rt = $('#im-raidt');
    if (!S.exp) { rt.textContent = 'Send'; rc.classList.remove('ready'); } else if (raidReady()) { rt.textContent = 'Back!'; rc.classList.add('ready'); } else { rt.textContent = mmss(C.expReadyAt(S) - now()); rc.classList.remove('ready'); }
    const sc = $('#im-shaftchip'), st = $('#im-shaftt'), ready = C.shaftReady(S, now());
    st.textContent = shaftOpen() ? 'Open' : ready ? 'Ready' : mmss(S.shT + D.SHAFT.every * 1000 - now());
    sc.classList.toggle('ready', ready || shaftOpen());
  }
  function paintSyn() {
    const lit = C.synLit(S);
    $('#im-syns').innerHTML = lit.map((y) => '<span class="im-syn" title="' + esc(y.hint) + '">' + esc(y.name) + ' +' + Math.round(y.per * S.gens[y.src] * 1000) / 10 + '%</span>').join('') + (C.setBonus(S) > 1 ? '<span class="im-syn">' + D.SET.name + ' x' + D.SET.mul + '</span>' : '');
  }
  $('#im-crate').addEventListener('click', openOne);
  $('#im-dustslot').addEventListener('click', () => showTab('forge'));
  $('#im-bpslot').addEventListener('click', () => showTab('forge'));
  $('#im-raidchip').addEventListener('click', () => { if (raidReady()) raidCollect(); else showTab('raid'); });
  $('#im-shaftchip').addEventListener('click', () => showTab('shaft'));

  /* ---------- the hotbar ---------- */
  const TABS = [
    ['gens', 'Mine', null, 'Generators dig while you are away. Each one has a socket for ore.'], ['ups', 'Upgrades', 'i_xp', 'One-time buys that multiply a generator.'],
    ['forge', 'Forge', 'i_anvil', 'Your pickaxe, your chest and your enchantments.'], ['shaft', 'Mineshaft', 'tnt', 'A minesweeper puzzle. Dig the safe cells, flag the creepers.'],
    ['raid', 'Raids', 'i_compass', 'Send the crew out for a while.'], ['pres', 'Prestige', 'i_star', 'Reset for tokens and karma.'],
    ['ach', 'Achievements', 'i_medal', 'Every achievement and what it is worth.'], ['board', 'Leaderboard', 'i_sign', 'Ranked by achievement points.'],
    ['cust', 'Looks', 'i_banner', 'Pickaxe skins, trails and automation.'],
  ];
  function buildHotbar() {
    const nav = $('#im-tabs'); nav.innerHTML = '';
    TABS.forEach(([id, name, icon], k) => {
      const b = el('button', 'im-hb'); b.type = 'button'; b.dataset.tab = id; b.setAttribute('role', 'tab'); b.title = name + ' (' + (k + 1) + ')'; b.setAttribute('aria-label', name);
      b.innerHTML = '<span class="k">' + (k + 1) + '</span><span class="dot"></span>'; const s = sprEl(icon || pickKey()); if (!icon) s.id = 'im-hb-pick'; b.appendChild(s);
      nav.appendChild(b);
    });
  }
  function paintHotbar() {
    setSpr($('#im-hb-pick'), pickKey());
    const alert = { forge: C.forgeReady(S), shaft: C.shaftReady(S, now()) || shaftOpen(), raid: raidReady(), pres: C.canPrestige(S), ups: D.UPS.some((u) => C.upAvailable(S, u) && S.ore >= u.cost) };
    document.querySelectorAll('#im-tabs .im-hb').forEach((b) => b.classList.toggle('alert', !!alert[b.dataset.tab] && b.dataset.tab !== tab));
  }
  $('#im-tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) { snd('select'); showTab(b.dataset.tab); } });

  /* ---------- panels ---------- */
  const panel = $('#im-panel');
  let refs = {}, upSig = '';
  function showTab(t) {
    tab = t; refs = {}; upSig = '';
    const def = TABS.find((x) => x[0] === t);
    document.querySelectorAll('#im-tabs .im-hb').forEach((b) => { b.classList.toggle('on', b.dataset.tab === t); b.setAttribute('aria-selected', b.dataset.tab === t); });
    $('#im-ptitle').textContent = def[1]; $('#im-psub').textContent = def[3];
    ({ gens: buildGens, ups: buildUps, forge: buildForge, shaft: buildShaft, raid: buildRaid, pres: buildPres, ach: buildAch, board: buildBoard, cust: buildCust })[t]();
    paintHotbar();
  }
  function upd() {
    if (tab === 'gens' && refs.gens) updGens(); else if (tab === 'ups') { buildUps(); updUps(); } else if (tab === 'raid') updRaid();
    else if (tab === 'forge') updForge(); else if (tab === 'shaft') updShaft();
  }

  /* mine: generators with their sockets */
  function qtyBar() {
    const qs = [['1', 1], ['10', 10], ['100', 100], ['Max', -1]];
    return '<div class="im-qty">' + qs.map(([l, v]) => {
      const lock = !member && (v === 100 || v === -1);
      return '<button type="button" data-qty="' + v + '" class="' + (cfg.qty === v && !lock ? 'on' : '') + (lock ? ' lock' : '') + '" ' + (lock ? 'title="Supporters get bulk buys"' : '') + '>x' + l + '</button>';
    }).join('') + '</div>';
  }
  function qtyFor(i) {
    let q = cfg.qty; if (!member && (q === 100 || q === -1)) q = 10;
    if (q === -1) return Math.max(1, C.maxAfford(i, S.gens[i], S.ore));
    return q;
  }
  function buildGens() {
    panel.innerHTML = qtyBar() + '<div id="im-gl"></div><p class="im-note">The small square on each row is its <b>socket</b>. Put a stack of ore in it: the ore the generator loves triples it, anything else adds 15%. The clue is in its description. Sockets empty when you prestige; what you learn stays.</p>';
    const list = $('#im-gl'); refs.gens = [];
    D.GENS.forEach((g, i) => {
      const row = el('div', 'im-item gen'); row.dataset.gen = i;
      row.appendChild(sprEl(GENSPR[i]));
      const mid = el('div'); mid.innerHTML = '<div class="im-it-n"><span>' + esc(g.name) + '</span><em data-r="n"></em></div><div class="im-it-d" data-r="d"></div>';
      const sock = el('button', 'im-sock'); sock.type = 'button'; sock.dataset.sock = i; sock.appendChild(sprEl('missing'));
      const btn = el('button', 'im-btn im-buy'); btn.type = 'button'; btn.dataset.buy = i; btn.innerHTML = '<span class="c" data-r="c"></span><small data-r="q"></small>';
      row.append(mid, sock, btn); list.appendChild(row);
      refs.gens.push({ row, n: $('[data-r=n]', mid), d: $('[data-r=d]', mid), btn, c: $('[data-r=c]', btn), q: $('[data-r=q]', btn), sock, ss: sock.firstChild });
    });
    updGens();
  }
  function updGens() {
    D.GENS.forEach((g, i) => {
      const r = refs.gens[i], n = S.gens[i], q = qtyFor(i), cost = C.genRun(i, n, q);
      const unlocked = i === 0 || S.ore >= g.cost * 0.2 || n > 0 || S.gens[i - 1] > 0;
      r.row.classList.toggle('off', !unlocked);
      r.n.textContent = n ? 'x' + n : '';
      const rt = C.genRate(S, i) * C.allMult(S) * C.setBonus(S);
      r.d.innerHTML = unlocked ? (n ? '<b>' + fmt(rt) + '/s</b> in total. ' : '') + esc(g.flavor) : 'Locked. Own a ' + esc(D.GENS[i - 1].name) + ' first.';
      r.c.textContent = fmt(cost) + ' ore'; r.q.textContent = q > 1 ? 'Buy ' + q : 'Buy';
      r.btn.classList.toggle('can', S.ore >= cost); r.btn.disabled = !unlocked;
      const id = S.sock[i];
      if (id) setSpr(r.ss, oreSpr(id)); r.ss.style.visibility = id ? '' : 'hidden';
      r.sock.disabled = !n; r.sock.classList.toggle('match', !!id && (g.fav === id || id === 'bedrock'));
      r.sock.title = !n ? 'Own one to use its socket' : id ? 'Socket: ' + oreById[id].name + ' (x' + (Math.round(C.sockMul(S, i) * 100) / 100) + '). Click to change.' : 'Empty socket. Click to put ore in.';
    });
  }
  /* upgrades: what you can buy, then what comes next */
  function buildUps() {
    const av = D.UPS.filter((u) => C.upAvailable(S, u) || (!S.ups.includes(u.id) && S.gens[u.gen] > 0)).sort((a, b) => a.cost - b.cost).slice(0, 16);
    const sig = av.map((u) => u.id + (C.upAvailable(S, u) ? '1' : '0')).join();
    if (sig === upSig && refs.ups) return;
    upSig = sig; refs.ups = [];
    panel.innerHTML = av.length ? '' : '<p class="im-note">Nothing yet. Buy generators: every generator gets four upgrades, at 5, 25, 100 and 200 owned.</p>';
    av.forEach((u) => {
      const open = C.upAvailable(S, u), row = el('div', 'im-item' + (open ? '' : ' dim'));
      const mid = el('div'); mid.innerHTML = '<div class="im-it-n"><span>' + esc(u.name) + '</span></div><div class="im-it-d">' + esc(u.desc) + (open ? '' : ' Unlocks at ' + u.need + ' owned (you have ' + S.gens[u.gen] + ').') + '</div>';
      const btn = el('button', 'im-btn im-buy'); btn.type = 'button'; btn.dataset.up = u.id; btn.disabled = !open;
      btn.innerHTML = '<span class="c">' + fmt(u.cost) + ' ore</span><small>' + (open ? 'Buy' : 'Locked') + '</small>';
      row.append(sprEl(GENSPR[u.gen]), mid, btn); panel.appendChild(row); refs.ups.push({ u, btn });
    });
  }
  function updUps() { (refs.ups || []).forEach((r) => r.btn.classList.toggle('can', !r.btn.disabled && S.ore >= r.u.cost)); }

  /* forge: pickaxe, chest, enchantments, charms */
  const needHTML = (cost) => Object.keys(cost).map((k) => { const have = S.inv[k] || 0; return '<span class="' + (have >= cost[k] ? 'ok' : '') + '">' + spr(oreSpr(k)) + int(Math.min(have, cost[k])) + '/' + int(cost[k]) + ' ' + esc(oreById[k].name) + '</span>'; }).join('');
  function buildForge() {
    const f = D.FORGE[S.pk], nx = C.forgeNext(S), eff = C.levelOf(S, 'eff'), power = C.bp(S);
    const bedNeed = Math.ceil(D.ORES.find((o) => o.timed).hard / power), bedT = D.ORES.find((o) => o.timed).timed;
    let h = '<div class="im-forge">' + spr('fk_' + f.id) + '<div><h3>' + esc(f.name) + '</h3><div class="im-stats"><span>Breaking power <b>' + (Math.round(power * 100) / 100) + '</b>' + (eff ? ' (' + f.bp + ' + ' + (eff * D.EFF_BP) + ' Efficiency)' : '') + '</span><span>Clicks <b>x' + f.click + '</b></span></div>' +
      '<div class="im-it-d">' + esc(f.tip) + ' Stone takes ' + C.hitsFor(S, 0) + ' swing' + (C.hitsFor(S, 0) > 1 ? 's' : '') + ', diamond ' + C.hitsFor(S, 6) + '. Bedrock takes <b>' + bedNeed + '</b> in ' + bedT + ' seconds (' + (bedNeed / bedT).toFixed(1) + ' a second).</div></div></div>';
    if (nx) {
      const realmOk = C.tierOf(S) >= nx.realm;
      h += '<div class="im-sub">Next: ' + esc(nx.name) + '</div><div class="im-item two"><div><div class="im-it-d">Breaking power ' + nx.bp + ', clicks x' + nx.click + (nx.frac ? ', plus ' + nx.frac * 100 + '% of your income on every break' : '') + '. ' + esc(nx.tip) +
        (realmOk ? '' : ' <b>Needs the ' + D.PRESTIGE.tiers[nx.realm] + ' (Prestige ' + D.PRESTIGE.tierAt[nx.realm] + ').</b>') + '</div><div class="im-need" id="im-need">' + needHTML(nx.cost) + '</div></div>' +
        '<button type="button" class="im-btn im-buy' + (C.forgeReady(S) ? ' can' : '') + '" id="im-forgebtn"' + (C.forgeReady(S) ? '' : ' disabled') + '><span class="c">Forge</span><small>keeps through prestige</small></button></div>';
    } else h += '<p class="im-note">You hold the best drill there is. Bedrock is yours.</p>';
    h += '<div class="im-sub">Your chest</div><div class="im-chest" id="im-chest">' + D.ORES.filter((o) => o.tier <= C.tierOf(S) || (S.inv[o.id] || 0) > 0).map((o) => '<div class="im-cell-i' + ((S.inv[o.id] || 0) ? '' : ' none') + '" title="' + esc(o.name) + '">' + spr(oreSpr(o.id)) + '<b>' + int(S.inv[o.id] || 0) + '</b></div>').join('') + '</div>' +
      '<p class="im-note">Ores land here when you mine them or dig them out of the mineshaft. Spend them on the forge and on sockets. You found <b>' + S.known.length + '/' + D.GENS.length + '</b> perfect socket matches.</p>';
    h += '<div class="im-sub">Enchantments (' + int(S.dust) + ' dust)</div>';
    D.ENCH.forEach((e) => {
      const lvl = C.levelOf(S, e.id), cost = C.enchCost(e, lvl);
      h += '<div class="im-item">' + spr('i_dust') + '<div><div class="im-it-n"><span>' + esc(e.name) + '</span><em>' + lvl + '/' + e.max + '</em></div><div class="im-it-d">' + esc(e.desc) + '</div></div>' +
        '<button type="button" class="im-btn im-buy' + (S.dust >= cost && lvl < e.max ? ' can' : '') + '" data-ench="' + e.id + '"' + (lvl >= e.max ? ' disabled' : '') + '><span class="c">' + (lvl >= e.max ? 'Max' : int(cost) + ' dust') + '</span><small>Enchant</small></button></div>';
    });
    h += '<div class="im-sub">Charms (' + S.charms.length + '/' + D.CHARMS.length + ')</div>' + D.CHARMS.map((c) => { const own = S.charms.includes(c.id); return '<div class="im-item two' + (own ? '' : ' dim') + '"><div><div class="im-it-n">' + (own ? esc(c.name) : '???') + '</div><div class="im-it-d">' + (own ? esc(c.desc) : 'Found in crates.') + '</div></div>' + spr('i_charm') + '</div>'; }).join('');
    panel.innerHTML = h; refs.forgeSig = forgeSig();
  }
  const forgeSig = () => [S.pk, JSON.stringify(S.inv), S.dust, JSON.stringify(S.ench), S.charms.length].join('|');
  function updForge() { if (refs.forgeSig !== forgeSig()) { const top = panel.scrollTop; buildForge(); panel.scrollTop = top; } }

  /* the socket picker */
  function openSock(i) {
    const g = D.GENS[i]; if (!S.gens[i]) return;
    const cur = S.sock[i], t = C.tierOf(S);
    const ores = D.ORES.filter((o) => o.tier <= t || (S.inv[o.id] || 0) > 0);
    layer.dataset.lock = '';
    openLayer('<div class="im-modal" role="dialog" aria-modal="true" aria-label="Socket"><h2>' + esc(g.name) + ' socket</h2>' +
      '<div class="im-clue">' + esc(g.flavor) + '</div>' +
      '<p>The ore it loves makes it <b>x' + D.SOCK.match + '</b>. Any other ore gives x' + D.SOCK.any + '. Bedrock fits anything for x' + D.SOCK.bedrock + '. A gold border means you know it is right; a crossed-out name means you tried it and it was not.</p>' +
      '<div class="im-pick">' + ores.map((o) => {
        const key = i + ':' + o.id, yes = S.known.includes(key), no = !yes && S.tried.includes(key), cost = C.sockCost(o.id), have = S.inv[o.id] || 0;
        return '<button type="button" data-pk="' + o.id + '" class="' + (yes ? 'yes' : no ? 'no' : '') + (cur === o.id ? ' cur' : '') + '"' + (have < cost || cur === o.id ? ' disabled' : '') + '>' + spr(oreSpr(o.id)) + '<b>' + esc(o.name) + '</b><span>' + int(have) + '/' + int(cost) + '</span></button>';
      }).join('') + '</div><div class="im-acts"><button type="button" class="im-btn" id="m-close">Close</button></div></div>');
    $('#m-close').onclick = closeLayer;
    layer.querySelectorAll('[data-pk]').forEach((b) => { b.onclick = () => {
      const r = C.socket(S, i, b.dataset.pk); if (!r) { snd('error'); return; }
      closeLayer(); snd('latch');
      if (b.dataset.pk === 'bedrock') { banner('BEDROCK SOCKET x' + D.SOCK.bedrock, '#ffffff'); snd('j2'); }
      else if (r.match) { banner('PERFECT FIT! x' + D.SOCK.match, '#ffd24a'); snd('j1'); stars(BLOCK_FX[0], BLOCK_FX[1] - 40, '#ffd24a', 24); }
      else toast('It works, barely: x' + D.SOCK.any + '. Not what the ' + esc(g.name) + ' wants.');
      newAch(); paint(true); syncSoon(); if (tab === 'gens') updGens();
    }; });
  }

  /* the mineshaft: a minesweeper board */
  const N = D.SHAFT.size;
  function shaftState() {
    if (!shaftOpen()) { if (cfg.shaft) { cfg.shaft = null; saveCfg(); } return null; }
    if (!cfg.shaft || cfg.shaft.n !== S.shB || cfg.shaft.seed !== S.seed) { cfg.shaft = { n: S.shB, seed: S.seed, first: -1, open: [], flags: [], creepers: [], loot: {}, boom: -1 }; saveCfg(); }
    return cfg.shaft;
  }
  const neigh = (k) => { const x = k % N, y = Math.floor(k / N), out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(ny * N + nx); } return out; };
  function buildShaft() {
    const st = shaftState(), ready = C.shaftReady(S, now());
    if (!st) {
      panel.innerHTML = '<div class="im-forge">' + spr('tnt') + '<div><h3>Glacite Mineshaft</h3><div class="im-it-d">A ' + N + ' by ' + N + ' shaft with ' + D.SHAFT.creepers + ' creepers hiding in the stone. Every safe cell you dig gives you its ore. Numbers tell you how many creepers touch that cell. Right-click (or use flag mode) to mark one. Dig every safe cell for <b>+' + D.SHAFT.clearBonus * 100 + '%</b> loot; set one off and you keep half. One shaft every ' + D.SHAFT.every / 60 + ' minutes.</div></div></div>' +
        '<div class="im-shaft-bar"><button type="button" class="im-btn pri" id="im-shaftgo"' + (ready ? '' : ' disabled') + '>' + (ready ? 'Dig a new shaft' : 'Next shaft in ' + mmss(S.shT + D.SHAFT.every * 1000 - now())) + '</button></div>' +
        '<p class="im-note">Shafts cleared: <b>' + S.shw + '</b>. Shafts dug: ' + S.sh + '.</p>';
      refs.shaftIdle = true; return;
    }
    refs.shaftIdle = false;
    const cells = C.shaftCells(S.seed, st.n, C.tierOf(S)), bg = sprite(BG[C.tierOf(S)]), cave = sprite('cave');
    let h = '<div class="im-loot" id="im-loot"></div><div class="im-shaft" style="grid-template-columns:repeat(' + N + ',1fr)">';
    for (let k = 0; k < N * N; k++) {
      const open = st.open.includes(k), flag = st.flags.includes(k), creeper = st.creepers.includes(k) && st.boom >= 0, n = open ? neigh(k).filter((q) => st.creepers.includes(q)).length : 0;
      let inner = '';
      if (creeper) inner = spr('creeper'); else if (open && n) inner = String(n); else if (open && cells[k] !== 'stone') inner = spr(oreSpr(cells[k])); else if (flag) inner = spr('i_torch');
      h += '<button type="button" class="im-sc' + (open ? ' open n' + n : '') + '" data-c="' + k + '" style="background-image:url(' + (open || creeper ? cave : bg) + ')"' + (open || st.boom >= 0 ? ' disabled' : '') + ' aria-label="Cell ' + (k % N + 1) + ',' + (Math.floor(k / N) + 1) + '">' + inner + '</button>';
    }
    h += '</div><div class="im-shaft-bar"><button type="button" class="im-btn' + (cfg.flagMode ? ' pri' : '') + '" id="im-flagmode">Flag mode: ' + (cfg.flagMode ? 'on' : 'off') + '</button><button type="button" class="im-btn" id="im-shaftleave">Leave with the loot</button></div>' +
      '<p class="im-note">Creepers: ' + D.SHAFT.creepers + '. Flags placed: ' + st.flags.length + '. Your first dig is always safe.</p>';
    panel.innerHTML = h; paintLoot();
  }
  function paintLoot() {
    const st = cfg.shaft, box = $('#im-loot'); if (!st || !box) return;
    const ks = Object.keys(st.loot);
    box.innerHTML = ks.length ? ks.map((k) => '<span>' + spr(oreSpr(k)) + int(st.loot[k]) + '</span>').join('') : 'Loot: nothing yet';
  }
  function updShaft() { if (refs.shaftIdle && tab === 'shaft') { const b = $('#im-shaftgo'), ready = C.shaftReady(S, now()); if (b) { b.disabled = !ready; b.textContent = ready ? 'Dig a new shaft' : 'Next shaft in ' + mmss(S.shT + D.SHAFT.every * 1000 - now()); } } }
  function shaftDig(k, flagIt) {
    const st = shaftState(); if (!st || st.boom >= 0 || st.open.includes(k)) return;
    if (flagIt) { const i = st.flags.indexOf(k); if (i >= 0) st.flags.splice(i, 1); else st.flags.push(k); snd('tick'); saveCfg(); buildShaft(); return; }
    if (st.flags.includes(k)) return;
    if (st.first < 0) { st.first = k; st.creepers = C.shaftCreepers(S.seed, st.n, k); }
    const cells = C.shaftCells(S.seed, st.n, C.tierOf(S));
    if (st.creepers.includes(k)) {
      st.boom = k; sfx('fuse'); setTimeout(() => snd('punch'), 300); flash('#ffffff'); shake(); egg('boom');
      Object.keys(st.loot).forEach((q) => { st.loot[q] = Math.floor(st.loot[q] / 2); if (!st.loot[q]) delete st.loot[q]; });
      saveCfg(); buildShaft(); setTimeout(() => shaftFinish(false), 1400); return;
    }
    const stack = [k];
    while (stack.length) {
      const q = stack.pop(); if (st.open.includes(q) || st.creepers.includes(q)) continue;
      st.open.push(q); st.loot[cells[q]] = (st.loot[cells[q]] || 0) + 1;
      if (!neigh(q).some((z) => st.creepers.includes(z))) neigh(q).forEach((z) => { if (!st.open.includes(z) && !st.flags.includes(z)) stack.push(z); });
    }
    snd('mine', { rate: 1.1 }); saveCfg();
    if (st.open.length >= N * N - D.SHAFT.creepers) { Object.keys(st.loot).forEach((q) => { st.loot[q] = Math.ceil(st.loot[q] * (1 + D.SHAFT.clearBonus)); }); buildShaft(); shaftFinish(true); return; }
    buildShaft();
  }
  function shaftFinish(cleared) {
    const st = cfg.shaft; if (!st) return;
    C.shaftBank(S, st.loot, cleared);
    const got = Object.keys(st.loot).map((k) => int(st.loot[k]) + ' ' + oreById[k].name).join(', ');
    if (cleared) { banner('SHAFT CLEARED! +' + D.SHAFT.clearBonus * 100 + '%', '#55ff55'); snd('j2'); stars(BLOCK_FX[0], BLOCK_FX[1], '#55ff55', 24); }
    toast((cleared ? 'Cleared! ' : 'You climb out with ') + (got || 'nothing') + '.', cleared ? 'ach' : '');
    cfg.shaft = null; saveCfg(); newAch(); syncSoon(); if (tab === 'shaft') buildShaft(); paintStatus();
  }
  panel.addEventListener('contextmenu', (e) => { const c = e.target.closest('[data-c]'); if (c) { e.preventDefault(); shaftDig(Number(c.dataset.c), true); } });

  /* raids */
  function buildRaid() {
    panel.innerHTML = '<p class="im-note">Send the crew out. They usually come back with ore and dust, sometimes with less. One raid at a time; the clock runs while you are away.</p><div id="im-rl"></div>';
    const list = $('#im-rl'); refs.raids = [];
    const RAIDSPR = { dungeon: 'chest', stronghold: 'creeper', rush: 'bed' };
    D.EXPS.forEach((x) => {
      const row = el('div', 'im-item'); row.appendChild(sprEl(RAIDSPR[x.id]));
      const mid = el('div'); mid.innerHTML = '<div class="im-it-n">' + esc(x.name) + '</div><div class="im-it-d" data-r="d"></div>';
      const btn = el('button', 'im-btn im-buy'); btn.type = 'button'; btn.dataset.raid = x.id;
      row.append(mid, btn); list.appendChild(row); refs.raids.push({ x, d: $('[data-r=d]', mid), btn });
    });
    updRaid();
  }
  function updRaid() {
    if (!refs.raids) return;
    const r0 = C.rate(S);
    refs.raids.forEach((r) => {
      const x = r.x;
      r.d.innerHTML = Math.round(x.p * 100) + '% to succeed. Win: about <b>' + fmt(r0 * x.mins * 60 * x.win) + '</b> ore and ' + x.dust + ' dust' + (x.crate ? ' and a crate' : '') + '. Lose: about ' + fmt(r0 * x.mins * 60 * x.lose) + ' ore. Takes ' + (x.mins >= 60 ? x.mins / 60 + ' hours' : x.mins + ' minutes') + '.';
      r.btn.classList.remove('can'); r.btn.disabled = false;
      let label = 'Send', sub = 'Go';
      if (S.exp && S.exp.id !== x.id) { label = 'Busy'; sub = 'one at a time'; r.btn.disabled = true; }
      else if (S.exp && raidReady()) { label = 'Collect'; sub = 'they are back'; r.btn.classList.add('can'); }
      else if (S.exp) { label = mmss(C.expReadyAt(S) - now()); sub = 'out raiding'; r.btn.disabled = true; }
      r.btn.innerHTML = '<span class="c">' + label + '</span><small>' + sub + '</small>';
    });
  }
  async function raidSend(id) {
    if (S.exp) return;
    if (mode === 'synced') { const r = await remote('xstart', { s: pack(), id }); if (!r || !r.ok) { toast('Could not send the crew out.', 'warn'); return; } adopt(r.state, r.flags, true); }
    else if (!C.expStart(S, id, now())) return;
    cfg.lastRaid = id; saveCfg(); sfx('portal'); toast('The crew heads out.'); if (tab === 'raid') updRaid();
  }
  async function raidCollect() {
    if (!S.exp) return;
    let res;
    if (mode === 'synced') {
      const r = await remote('xclaim', { s: pack() }); if (!r) return;
      adopt(r.state, r.flags, true); res = r.raid;
    } else res = C.expClaim(S, now());
    if (!res || res.wait) { if (res && res.wait) toast('The crew is not back yet.'); return; }
    if (res.win) { banner('RAID WON +' + fmt(res.ore), '#55ffff'); snd('j2'); flash('#55ffff'); shake(); }
    else { banner('RAID FAILED', '#ff7a7a'); snd('fail'); }
    toast((res.win ? 'The crew came back with ' : 'Rough trip. The crew still brought ') + fmt(res.ore) + ' ore and ' + res.dust + ' dust' + (res.crate ? ' and a crate' : '') + '.', res.win ? 'ach' : '');
    newAch(); paint(true); if (tab === 'raid') updRaid();
  }

  /* prestige */
  function buildPres() {
    const gain = C.tokenGain(S), ok = C.canPrestige(S), need = C.prestigeMin(S), at = D.PRESTIGE.tierAt;
    const pct = Math.min(1, S.life / need), tier = D.PRESTIGE.tiers[C.tierOf(S)];
    let h = '<div class="im-forge">' + spr('i_star') + '<div><h3>Prestige ' + S.pres + ' (' + tier + ')</h3><div class="im-it-d">Reset ore, generators, upgrades and sockets for tokens. Each token adds ' + Math.round(D.PRESTIGE.perToken * 100) + '% income. You hold <b>' + S.tok + '</b>. This run is worth <b>' + gain + '</b>.' +
      (ok ? '' : ' Earn ' + fmt(need) + ' ore in this run to unlock (' + Math.floor(pct * 100) + '%).') + ' Your pickaxe, chest, dust, charms and enchantments stay.<br>The Nether opens at Prestige ' + at[1] + ', the End at ' + at[2] + ' and the Deep Dark at ' + at[3] + '.</div>' +
      '<div class="im-shaft-bar" style="justify-content:flex-start"><button type="button" class="im-btn pri" id="im-prest"' + (ok ? '' : ' disabled') + '>Prestige</button></div></div></div>';
    h += '<div class="im-sub">Karma (' + (C.karmaEarned(S) - C.karmaSpent(S)) + ' to spend)</div>';
    D.KARMA.forEach((k) => {
      const own = S.karma.includes(k.id), can = !own && C.karmaEarned(S) - C.karmaSpent(S) >= k.cost;
      h += '<div class="im-item two"><div><div class="im-it-n">' + esc(k.name) + '</div><div class="im-it-d">' + esc(k.desc) + '</div></div>' +
        '<button type="button" class="im-btn im-buy' + (can ? ' can' : '') + '" data-karma="' + k.id + '"' + (can ? '' : ' disabled') + '><span class="c">' + (own ? 'Owned' : k.cost + ' karma') + '</span><small>' + (own ? 'yours' : 'Buy') + '</small></button></div>';
    });
    if (mode === 'local' && !user) h += '<p class="im-note">Playing on this device only. <button type="button" class="im-btn" id="im-link">Log in to join the board</button> Linking later starts you at a clean Prestige 1.</p>';
    panel.innerHTML = h;
  }

  /* achievements */
  let achFilter = 'all';
  const GROUP = (s) => (s.startsWith('ore:') ? 'ores' : /^g\d+$/.test(s) ? 'gens' : s);
  const NICE = { breaks: 'Mining', clicks: 'Clicking', all: 'Lifetime ore', pres: 'Prestige', jerry: 'Golden Jerry', opened: 'Crates', xn: 'Raids', bed: 'Bed Wars', pk: 'The forge', known: 'Sockets', shw: 'Mineshaft', ores: 'Ores', gens: 'Generators', ench: 'Enchanting', enchmax: 'Enchanting', charms: 'Charms', ups: 'Upgrades', syn: 'Synergies' };
  function buildAch() {
    const done = new Set(S.ach), eggs = new Set(S.eggs);
    const total = D.ACH.reduce((a, x) => a + x.ap, 0) + D.EGGS.reduce((a, x) => a + x.ap, 0);
    const groups = {}; D.ACH.forEach((a) => { const g = GROUP(a.s); (groups[g] = groups[g] || []).push(a); });
    const want = (ok) => achFilter === 'all' || (achFilter === 'done') === ok;
    let h = '<div class="im-apbar"><b>' + C.points(S) + ' AP</b><span>' + done.size + '/' + D.ACH.length + ' achievements, ' + S.eggs.length + '/' + D.EGGS.length + ' fun and secret ones. ' + total + ' AP in all.</span></div>' +
      '<div class="im-filter">' + [['all', 'All'], ['todo', 'To do'], ['done', 'Done']].map((f) => '<button type="button" data-af="' + f[0] + '" class="' + (achFilter === f[0] ? 'on' : '') + '">' + f[1] + '</button>').join('') + '</div><div class="im-ach">';
    const card = (ok, name, desc, ap, prog) => '<div class="im-a' + (ok ? ' done' : '') + '"><div class="im-a-t"><span>' + esc(name) + '</span><span class="im-a-ap">' + ap + ' AP</span></div><small>' + esc(desc) + '</small>' + (prog != null && !ok ? '<div class="im-bar"><i style="width:' + (prog * 100).toFixed(0) + '%"></i></div>' : '') + '</div>';
    const easy = D.EGGS.filter((e) => e.easy && want(eggs.has(e.id)));
    if (easy.length) { h += '<div class="im-sub im-wide">Just for fun</div>'; easy.forEach((e) => { h += card(eggs.has(e.id), e.name, e.desc, e.ap); }); }
    Object.keys(groups).forEach((k) => {
      const list = groups[k].filter((a) => want(done.has(a.id)));
      if (!list.length) return;
      h += '<div class="im-sub im-wide">' + esc(NICE[k] || k) + '</div>';
      list.forEach((a) => { let pr = null; try { pr = Math.min(1, C.stat(S, a.s) / a.n); } catch (e) { /* no progress for this one */ } h += card(done.has(a.id), a.name, a.desc, a.ap, pr); });
    });
    const hid = D.EGGS.filter((e) => !e.easy && want(eggs.has(e.id)));
    if (hid.length) { h += '<div class="im-sub im-wide">Secrets</div>'; hid.forEach((e) => { const ok = eggs.has(e.id); h += card(ok, ok ? e.name : '???', ok ? e.desc : 'Secret: ' + e.hint, e.ap); }); }
    panel.innerHTML = h + '</div>';
  }

  /* board */
  async function buildBoard() {
    panel.innerHTML = '<p class="im-note">Loading the board...</p>';
    try {
      const r = await fetch(API + '/api/idle?action=board'); const d = await r.json();
      if (tab !== 'board') return;
      const me = user ? (user.name || '') : '';
      let h = '<table class="im-board"><tr><th>#</th><th>Player</th><th>Prestige</th><th>AP</th></tr>';
      (d.rows || []).forEach((x, i) => { h += '<tr class="' + (x.n === me ? 'me' : '') + '"><td>' + (i + 1) + '</td><td' + (x.u ? ' data-cos="' + esc(x.u) + '"' : '') + '>' + esc(x.n) + (x.b ? ' <span class="im-syn">Supporter</span>' : '') + '</td><td>' + x.p + '</td><td>' + x.ap + '</td></tr>'; });
      h += '</table>';
      if (!(d.rows || []).length) h = '<p class="im-note">Nobody on the board yet. Link your account at Prestige 1 to be first.</p>';
      if (mode !== 'synced') h += '<p class="im-note">Log in at Prestige 1 to join. Your AP here is ' + C.points(S) + '.</p>';
      panel.innerHTML = h; if (window.LitCosmetics && LitCosmetics.decorate) panel.querySelectorAll('[data-cos]').forEach((n) => LitCosmetics.decorate(n, n.dataset.cos));
    } catch (e) { panel.innerHTML = '<p class="im-note">The board is not reachable right now.</p>'; }
  }

  /* looks */
  function buildCust() {
    let h = '<div class="im-sub">Pickaxe skin</div><div class="im-skins">';
    D.SKINS.forEach((k) => {
      const own = S.skins.includes(k.id) || (k.member && member);
      h += '<button type="button" class="im-skin' + (S.skin === k.id ? ' on' : '') + (own ? '' : ' lock') + '" data-skin="' + k.id + '" ' + (own ? '' : 'disabled') + '>' + spr(skinKey(k.id)) + esc(k.id === 'default' ? 'Forged look' : k.name) + (own ? '' : '<br>' + (k.member ? 'Supporter' : 'Crates')) + '</button>';
    });
    h += '</div><p class="im-note">Skins are only looks. Your real pickaxe is forged in the Forge.</p><div class="im-sub">Trail</div><div class="im-skins">';
    D.TRAILS.forEach((t) => {
      const own = t.free || member;
      h += '<button type="button" class="im-skin' + (S.trail === t.id ? ' on' : '') + (own ? '' : ' lock') + '" data-trail="' + t.id + '" ' + (own ? '' : 'disabled') + '>' + esc(t.name) + (own ? '' : '<br>Supporter') + '</button>';
    });
    h += '</div><p class="im-note">A trail sheds particles behind your pickaxe as it moves over the mine.</p><div class="im-sub">Automation ' + (member ? '' : '(supporters)') + '</div>';
    const ck = (k, label) => '<label class="im-check"><input type="checkbox" data-cfg="' + k + '" ' + (cfg[k] ? 'checked' : '') + (member ? '' : ' disabled') + '> ' + label + '</label>';
    h += ck('autoBuy', 'Buy one generator every 5 seconds (it keeps over half your ore in the bank)') + ck('autoOpen', 'Open crates as they arrive') + ck('autoRaid', 'Collect raids and send the last one again') + ck('autoPrestige', 'Prestige on its own at ' + cfg.target + ' tokens');
    if (member) h += '<label class="im-check">Prestige target <input type="number" min="1" max="999999" value="' + cfg.target + '" data-cfg-n="target" style="width:80px"></label>';
    h += '<p class="im-note">Automation never touches the forge, sockets or the mineshaft: those are your calls. Supporters also get a 12 hour offline limit (4 for everyone else), +10% offline income, bulk buys of 100 and Max, and a leaderboard badge. <a href="supporter" style="color:var(--accent)">Supporter page</a></p>';
    panel.innerHTML = h;
  }

  panel.addEventListener('click', (e) => {
    const t = e.target.closest('button,input'); if (!t) return;
    if (t.dataset.c != null) { shaftDig(Number(t.dataset.c), cfg.flagMode); return; }
    if (t.dataset.qty) { const v = Number(t.dataset.qty); if (!member && (v === 100 || v === -1)) { toast('Bulk buys of 100 and Max are a supporter perk.'); return; } cfg.qty = v; saveCfg(); snd('tick'); showTab('gens'); }
    else if (t.dataset.buy != null) { const i = Number(t.dataset.buy), k = C.buyGen(S, i, qtyFor(i)); if (k) { snd('coins', { rate: 0.9 + Math.min(0.4, S.gens[i] / 300) }); const b = blockXY(); popNum('+' + k + ' ' + D.GENS[i].name, b[0] + rand(-50, 30), b[1] - 30, false, '#ffd24a'); afterBuy(); } else snd('error'); }
    else if (t.dataset.sock != null) { snd('select'); openSock(Number(t.dataset.sock)); }
    else if (t.dataset.up) { if (C.buyUp(S, t.dataset.up)) { snd('confirm'); upSig = ''; afterBuy(); buildUps(); } else snd('error'); }
    else if (t.dataset.ench) { if (C.buyEnch(S, t.dataset.ench)) { snd('book'); newAch(); paint(true); buildForge(); drawBlock(); } else { snd('error'); toast('Not enough dust.'); } }
    else if (t.dataset.karma) { if (C.buyKarma(S, t.dataset.karma)) { snd('confirm'); buildPres(); } }
    else if (t.dataset.raid) { if (S.exp && S.exp.id === t.dataset.raid && raidReady()) raidCollect(); else raidSend(t.dataset.raid); }
    else if (t.dataset.af) { achFilter = t.dataset.af; snd('tick'); buildAch(); }
    else if (t.id === 'im-forgebtn') { if (C.forgeUp(S)) { snd('anvil'); setTimeout(() => snd('j2'), 250); banner(D.FORGE[S.pk].name.toUpperCase() + '!', '#ffffff'); flash('#ffffff'); stars(BLOCK_FX[0], BLOCK_FX[1], '#ffffff', 24); newAch(); setCursor(); buildForge(); drawBlock(); paint(true); syncSoon(); } }
    else if (t.id === 'im-shaftgo') { if (C.shaftStart(S, now()) >= 0) { snd('chop'); syncSoon(); buildShaft(); paintStatus(); } }
    else if (t.id === 'im-flagmode') { cfg.flagMode = !cfg.flagMode; saveCfg(); snd('tick'); buildShaft(); }
    else if (t.id === 'im-shaftleave') shaftFinish(false);
    else if (t.id === 'im-prest') doPrestige();
    else if (t.id === 'im-link') loginModal(true);
    else if (t.dataset.skin) { S.skin = t.dataset.skin; setCursor(); buildCust(); snd('tick'); if (t.dataset.skin !== 'default') egg('dressed'); }
    else if (t.dataset.trail) { S.trail = t.dataset.trail; buildCust(); snd('tick'); }
    else if (t.dataset.cfg) { cfg[t.dataset.cfg] = t.checked; saveCfg(); }
  });
  panel.addEventListener('change', (e) => { const t = e.target; if (t.dataset && t.dataset.cfgN) { cfg[t.dataset.cfgN] = Math.max(1, Math.floor(Number(t.value) || 1)); saveCfg(); } });

  /* ---------- modals ---------- */
  const layer = $('#im-layer');
  function openLayer(html) { layer.innerHTML = html; layer.hidden = false; const f = layer.querySelector('button:not(:disabled)'); if (f) f.focus(); }
  function closeLayer() { layer.hidden = true; layer.innerHTML = ''; }
  layer.addEventListener('click', (e) => { if (e.target === layer && !layer.dataset.lock) closeLayer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !layer.hidden && !layer.dataset.lock) closeLayer(); });

  function loginModal(later) {
    layer.dataset.lock = '';
    openLayer('<div class="im-modal" role="dialog" aria-modal="true" aria-label="Log in"><h2>' + (later ? 'Join the board' : 'Prestige 1 is ready') + '</h2>' +
      '<p>Login with Discord to claim Prestige 1, sync saves and join the Leaderboard.</p>' +
      (later ? '<p>Linking now starts your account at a clean Prestige 1, so nothing here can be copied over.</p>' : '<p>You can also carry on without an account and keep playing on this device.</p>') +
      '<div class="im-acts"><button type="button" class="im-btn pri" id="m-login">Log in with Discord</button><button type="button" class="im-btn" id="m-local">' + (later ? 'Not now' : 'Continue locally') + '</button></div></div>');
    $('#m-login').onclick = () => { try { localStorage.setItem('litmines_claim', '1'); } catch (e) { /* ok */ } saveLocal(); LitAuth.login(); };
    $('#m-local').onclick = () => {
      closeLayer();
      if (!later) { mode = 'local'; try { localStorage.setItem('litmines_local', '1'); } catch (e) { /* ok */ } applyPrestige(); }
    };
  }
  function accountModal() {
    if (!user) { loginModal(true); return; }
    layer.dataset.lock = '';
    openLayer('<div class="im-modal" role="dialog" aria-modal="true"><h2>' + esc(user.name || 'Player') + '</h2><p>Your progress is saved to your account and counts on the board.</p>' +
      '<div class="im-acts"><button type="button" class="im-btn" id="m-close">Close</button><button type="button" class="im-btn" id="m-out">Log out</button></div></div>');
    $('#m-close').onclick = closeLayer;
    $('#m-out').onclick = async () => { await LitAuth.logout(); location.reload(); };
  }
  $('#im-acct').addEventListener('click', accountModal);
  $('#im-ap').addEventListener('click', () => { snd('select'); showTab('ach'); });

  function doPrestige() {
    if (!C.canPrestige(S)) return;
    if (mode === 'guest' && S.pres === 0) { loginModal(false); return; }
    layer.dataset.lock = '';
    openLayer('<div class="im-modal" role="dialog" aria-modal="true"><h2>Prestige?</h2><p>You reset ore, generators, upgrades and sockets and gain <b>' + C.tokenGain(S) + '</b> tokens (income +' + Math.round(C.tokenGain(S) * D.PRESTIGE.perToken * 100) + '%). Your pickaxe, chest, crates, dust, charms, enchantments and achievements are kept.</p>' +
      '<div class="im-acts"><button type="button" class="im-btn pri" id="m-yes">Prestige</button><button type="button" class="im-btn" id="m-no">Not yet</button></div></div>');
    $('#m-yes').onclick = () => { closeLayer(); applyPrestige(); };
    $('#m-no').onclick = closeLayer;
  }
  async function applyPrestige() {
    if (mode === 'synced') {
      const r = await remote('prestige', { s: pack() }); if (!r || !r.ok) { toast('Could not prestige yet.', 'warn'); return; }
      adopt(r.state, r.flags);
    } else { C.prestige(S); saveLocal(); }
    snd('prestige'); flash('#c85cff'); shake(); banner('PRESTIGE ' + S.pres, '#d9a8ff'); stars(BLOCK_FX[0], BLOCK_FX[1], '#d9a8ff', 40);
    newAch(); newBlock(); showTab('gens'); paint(true); paintSyn(); paintAP();
  }

  /* ---------- crates ---------- */
  const RC = { common: 'rc-common', uncommon: 'rc-uncommon', rare: 'rc-rare', epic: 'rc-epic', legendary: 'rc-legendary' };
  function rewardLabel(rw) {
    if (rw.type === 'dust') return rw.n + ' Dust';
    if (rw.type === 'charm') return (D.CHARMS.find((c) => c.id === rw.id) || {}).name || 'Charm';
    if (rw.type === 'skin') return (D.SKINS.find((c) => c.id === rw.id) || {}).name || 'Skin';
    if (rw.type === 'burst') return 'Ore Burst';
    return 'Frenzy';
  }
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
  // decoys look exactly like real rewards, amounts and names included, so the landing cell gives nothing away
  function fakeCell() {
    const r = Math.random();
    if (r < .5) return { rarity: 'common', type: 'dust', label: (4 + Math.floor(Math.random() * 11)) + ' Dust' };
    if (r < .72) return { rarity: 'uncommon', type: 'frenzy', label: 'Frenzy' };
    if (r < .86) return { rarity: 'rare', type: 'burst', label: 'Ore Burst' };
    if (r < .96) return { rarity: 'epic', type: 'charm', label: pickOne(D.CHARMS).name };
    return { rarity: 'legendary', type: 'skin', label: pickOne(D.SKINS.filter((k) => !k.free && !k.member)).name };
  }
  const cellIcon = (c) => (c.type === 'skin' ? 'pick_' + (D.SKINS.find((k) => k.name === c.label) || { id: 'amethyst' }).id : c.type === 'charm' ? 'i_charm' : c.type === 'burst' ? 'i_burst' : c.type === 'frenzy' ? 'i_frenzy' : 'i_dust');
  const cellHTML = (c) => '<div class="im-cell ' + RC[c.rarity] + '">' + spr(cellIcon(c)) + '<span>' + esc(c.label) + '</span></div>';
  async function openOne() {
    if (C.unopened(S) < 1) return;
    let rw;
    if (mode === 'synced') {
      const r = await remote('open', { s: pack(), count: 1 }); if (!r || !r.rewards || !r.rewards.length) { toast('Could not open a crate.', 'warn'); return; }
      rw = r.rewards[0]; adopt(r.state, r.flags, true);
    } else rw = C.openCrate(S);
    if (!rw) return;
    reel(rw);
  }
  function reel(rw) {
    layer.dataset.lock = '1';
    const TARGET = 26, NC = 32, cells = [];
    for (let i = 0; i < NC; i++) cells.push(fakeCell());
    cells[TARGET] = { rarity: rw.rarity, type: rw.type, label: rewardLabel(rw) };
    if (rw.rarity === 'common' || rw.rarity === 'uncommon') cells[TARGET + (Math.random() < .5 ? 1 : -1)] = { rarity: 'legendary', type: 'skin', label: pickOne(D.SKINS.filter((k) => !k.free && !k.member)).name };
    openLayer('<div class="im-reel"><div class="im-reel-win"><div class="im-reel-strip" id="r-strip">' + cells.map(cellHTML).join('') + '</div></div><div class="im-reel-out" id="r-out">Opening...</div><div class="im-acts" style="justify-content:center"><button type="button" class="im-btn" id="r-ok" disabled>Close</button></div></div>');
    const strip = $('#r-strip'), win = strip.parentElement;
    const off = TARGET * 84 + 42 - win.clientWidth / 2 + rand(-30, 30);
    sfx('open');
    if (reduce) strip.style.transform = 'translateX(' + (-off) + 'px)';
    else requestAnimationFrame(() => { strip.style.transition = 'transform 3.4s cubic-bezier(.08,.75,.12,1)'; strip.style.transform = 'translateX(' + (-off) + 'px)'; });
    let ticks = 0, gap = 70; const tk = () => { snd('tick', { rate: 1 + ticks * 0.02 }); if (++ticks < 22) { gap *= 1.11; setTimeout(tk, gap); } }; tk();
    setTimeout(() => {
      $('#r-out').innerHTML = '<span style="color:var(--gold-text,var(--gold))">' + esc(rewardLabel(rw)) + '</span><span class="rr">' + rw.rarity.toUpperCase() + '</span>';
      snd(rw.rarity === 'legendary' ? 'j3' : rw.rarity === 'epic' ? 'j2' : rw.rarity === 'rare' ? 'j1' : 'confirm');
      applyReward(rw);
      if (rw.rarity === 'legendary') flash('#ffd24a');
      const ok = $('#r-ok'); ok.disabled = false; ok.focus(); ok.onclick = () => { layer.dataset.lock = ''; closeLayer(); };
      newAch(); paint(true); paintStatus(); if (tab === 'forge' || tab === 'cust') showTab(tab);
    }, reduce ? 300 : 3600);
  }

  /* ---------- server sync ---------- */
  async function remote(action, body) {
    try {
      const r = await fetch(API + '/api/idle?action=' + action, { method: body ? 'POST' : 'GET', credentials: 'include', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
      if (r.status === 401) { status('Signed out. Playing on this device.'); mode = 'local'; return null; }
      if (!r.ok) { status('Could not reach the server. Your progress is kept here.'); return null; }
      return await r.json();
    } catch (e) { status('Could not reach the server. Your progress is kept here.'); return null; }
  }
  function status(t) { const s = $('#im-status'); if (s) s.textContent = t; }
  function adopt(st, flags, quiet) {
    if (!st) return;
    S = C.normalize(st); shownOre = Math.min(shownOre, S.ore);
    if (flags && flags.length && !quiet) { toast('Watchdog noticed something odd. Progress adjusted.', 'warn'); status('Watchdog noticed something odd. Progress adjusted.'); }
    paintAP(); setCursor();
  }
  async function syncNow() {
    if (mode !== 'synced') return;
    status('Syncing...');
    const r = await remote('save', { s: pack() });
    if (r && r.state) { adopt(r.state, r.flags); if (!(r.flags && r.flags.length)) status('Synced.'); member = !!r.member; lastRemote = now(); }
  }
  // forge, sockets and shafts are worth saving soon, not in four minutes
  function syncSoon() { if (mode === 'synced') lastRemote = Math.min(lastRemote, now() - 230000); else saveLocal(); }

  /* ---------- automation (supporters): a helper, not a player ---------- */
  let openBusy = false, raidBusy = false, autoN = 0;
  function autos() {
    if (!member) return;
    autoN++;
    if (cfg.autoBuy && autoN % 10 === 0) {
      let best = -1, bv = 0;
      D.GENS.forEach((g, i) => { const c = C.genCost(i, S.gens[i]); if (c <= S.ore * 0.4) { const v = g.rate / c; if (v > bv) { bv = v; best = i; } } });
      if (best >= 0) { C.buyGen(S, best, 1); afterBuy(); }
    }
    if (cfg.autoOpen && C.unopened(S) > 0 && layer.hidden && !openBusy) {
      if (mode === 'synced') { openBusy = true; remote('open', { s: pack(), count: Math.min(5, C.unopened(S)) }).then((r) => { if (r && r.rewards) { adopt(r.state, r.flags, true); r.rewards.forEach((w) => applyReward(w)); newAch(); } }).finally(() => { openBusy = false; }); }
      else { const w = C.openCrate(S); if (w) { applyReward(w); toast('Crate: ' + esc(rewardLabel(w))); newAch(); } }
    }
    if (cfg.autoRaid && !raidBusy) {
      if (raidReady()) { raidBusy = true; raidCollect().finally(() => { raidBusy = false; }); }
      else if (!S.exp) { raidBusy = true; raidSend(cfg.lastRaid || 'dungeon').finally(() => { raidBusy = false; }); }
    }
    if (cfg.autoPrestige && C.canPrestige(S) && C.tokenGain(S) >= cfg.target && !(mode === 'guest' && S.pres === 0)) applyPrestige();
  }

  /* ---------- main loop ---------- */
  let last = performance.now(), acc = 0, slow = 0, saveT = 0, hiddenAt = 0, fpsN = 0, fps = 60, fpsT = 0;
  function frame(t) {
    const dt = Math.min(1, (t - last) / 1000); last = t;
    if (!document.hidden) {
      acc += dt;
      while (acc >= 0.1) { C.tick(S, 0.1, mult()); acc -= 0.1; }
      paint(false); stepFx();
      if (++frameN % 6 === 0) drawWorld();
      if (cfg.bedAt) { if (now() > cfg.bedAt.until) bedrockGone(); else paintTimer(); }
      fpsN++; if (t - fpsT > 1000) { fps = fpsN; fpsN = 0; fpsT = t; }
      slow += dt;
      if (slow >= 0.5) { slow = 0; tickSlow(); }
    }
    requestAnimationFrame(frame);
  }
  function tickSlow() {
    upd(); paintStatus(); paintHotbar(); paintF3();
    newAch(); paintSyn(); autos();
    saveT += 0.5; if (saveT >= 5) { saveT = 0; saveLocal(); }
    if (mode === 'synced' && now() - lastRemote > 240000) syncNow();
    if (now() - lastAct > 300000 && !S.eggs.includes('creeper') && !creeperVisit.done) { creeperVisit.done = true; creeperVisit(); }
  }
  ['pointerdown', 'keydown', 'pointermove'].forEach((ev) => window.addEventListener(ev, () => { lastAct = now(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = now(); saveLocal(); if (mode === 'synced') { fetch(API + '/api/idle?action=save', { method: 'POST', credentials: 'include', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: pack() }) }).catch(() => {}); } }
    else {
      last = performance.now();
      const away = hiddenAt ? now() - hiddenAt : 0; hiddenAt = 0;
      if (away > 2000) { if (away < 30000) C.tick(S, away / 1000, 1); else { const g = C.offline(S, away, member); if (g > 0) toast('While you were away: +' + fmt(g) + ' ore'); } paint(true); }
    }
  });

  /* ---------- easter eggs: typed words, keys, clicks ---------- */
  let typed = '';
  function paintF3() {
    const f = $('#im-f3'); if (f.hidden) return;
    const o = curOre();
    f.textContent = 'Lit Mines 1.8.9 (idle/vanilla)\n' + fps + ' fps\nXYZ: 96.000 / ' + (-S.breaks) + '.000 / 80.000\nBlock: ' + o.name + ' (' + C.hitsFor(S, C.nextBlock(S)) + ' swings)\nBiome: ' + D.PRESTIGE.tiers[C.tierOf(S)] + '\nBreaking power: ' + C.bp(S) + '\nParticles: ' + parts.length;
  }
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(input|textarea|select)$/i.test(e.target.tagName)) return;
    if (e.key === 'F3') { e.preventDefault(); const f = $('#im-f3'); f.hidden = !f.hidden; paintF3(); egg('f3'); return; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key) && layer.hidden) { const t = TABS[Number(e.key) - 1]; if (t) { snd('select'); showTab(t[0]); egg('hotbar'); } return; }
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-12);
    if (typed.endsWith('herobrine')) { typed = ''; ghost(); }
    else if (typed.endsWith('diamonds')) { typed = ''; if (egg('diamonds')) banner('DIAMONDS!', '#55ffff'); }
    else if (typed.endsWith('dinnerbone')) { typed = ''; const s = $('#im-scene'); s.classList.add('flip'); setTimeout(() => s.classList.remove('flip'), 5000); egg('dinner'); }
    else if (typed.endsWith('/l')) { typed = ''; egg('lobby'); toast('Sending you to the lobby...'); setTimeout(() => location.reload(), 1300); }
    else if (typed.endsWith('gg')) { typed = ''; toast('GG! +5 Karma (Jerry is keeping it)'); egg('gg'); }
    else if (typed.endsWith('ez')) { typed = ''; toast('<b>You:</b> ' + esc(pickOne(D.EZ))); egg('ez'); }
  });
  document.addEventListener('lit:konami', () => { egg('konami'); banner('UP UP DOWN DOWN', '#d9a8ff'); flash('#000'); sfx('portal'); });
  const MOONS = ['Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent', 'New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous'];
  $('#im-moon').addEventListener('click', () => {
    cfg.moon = ((cfg.moon || 0) + 1) % 8; if (!cfg.moons.includes(cfg.moon)) cfg.moons.push(cfg.moon); saveCfg();
    toast(MOONS[cfg.moon]); snd('tick', { rate: 0.8 + cfg.moon * 0.05 }); drawWorld(); egg('moon');
    if (cfg.moons.length >= 8) egg('lunar');
  });
  $('#im-bed').addEventListener('click', (e) => {
    if (bedDown) return; bedDown = true; S.bed = (S.bed || 0) + 1; sfx('break'); drawWorld();
    const [fx, fy] = fxXY(e); chips(fx, fy, { c: ['#c02a2a', '#f4f0ea', '#e8483e'] }, 14, true);
    const [x, y] = sceneXY(e); popNum('Bed ' + S.bed, x, y - 6, false, '#ff9a9a');
    if (S.bed === 1) toast('<b>BED DESTRUCTION</b><br>Your bed was broken. It grew back. Nobody asked, but here we are.');
    newAch();
    setTimeout(() => { bedDown = false; drawWorld(); }, 900);
  });
  let splashN = 0;
  function newSplash() { $('#im-splash').textContent = pickOne(D.SPLASH); }
  $('#im-splash').addEventListener('click', () => { newSplash(); snd('tick'); if (++splashN >= 10) egg('splash'); });

  /* ---------- boot ---------- */
  function waitAuth() { return new Promise((res) => { let n = 0; const t = setInterval(() => { if (window.LitAuth || ++n > 60) { clearInterval(t); res(window.LitAuth || null); } }, 100); }); }
  function loadArt() {
    const ld = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(i); i.src = src; });
    return Promise.all([ld(ART.atlas), ld(ART.scene)]).then((a) => { ATLAS = a[0]; SCENE = a[1]; });
  }
  function start() {
    document.querySelectorAll('[data-spr]').forEach((e) => setSpr(e, e.dataset.spr));
    buildHotbar(); newSplash(); setCursor(); showTab('gens'); newBlock(); paint(true); paintSyn(); paintAP(); paintStatus();
    if (cfg.bedAt && cfg.bedAt.n === S.breaks && now() > cfg.bedAt.until) bedrockGone();
    last = performance.now(); requestAnimationFrame(frame); jerrySoon(true); sheepSoon(true);
    window.addEventListener('beforeunload', saveLocal);
  }
  async function claimFlow() {
    // returned from Discord at the Prestige 1 gate: turn this device's run into the account's Prestige 1
    layer.dataset.lock = '1';
    const g = loadLocal() || C.fresh(1);
    openLayer('<div class="im-modal" role="dialog" aria-modal="true"><h2>Claim Prestige 1</h2><p>Your account will start at Prestige 1 with ' + Math.min(D.PRESTIGE.importCap, Math.max(1, C.tokenGain(g) + g.tok)) + ' tokens, your pickaxe and the early achievements you earned. The rest begins fresh and counts on the board.</p><div class="im-acts"><button type="button" class="im-btn pri" id="m-claim">Claim</button><button type="button" class="im-btn" id="m-skip">Play on this device instead</button></div></div>');
    return new Promise((res) => {
      $('#m-claim').onclick = async () => {
        const r = await remote('claim', { guest: { tok: C.tokenGain(g) + g.tok, ach: g.ach, eggs: g.eggs, pk: g.pk } });
        layer.dataset.lock = ''; closeLayer(); try { localStorage.removeItem('litmines_claim'); } catch (e) { /* ok */ }
        res(r);
      };
      $('#m-skip').onclick = () => { layer.dataset.lock = ''; closeLayer(); try { localStorage.removeItem('litmines_claim'); } catch (e) { /* ok */ } res(null); };
    });
  }
  async function init() {
    await loadArt();
    const auth = await waitAuth();
    let loaded = null;
    if (auth) user = await auth.getUser();
    if (user) {
      const r = await remote('load');
      if (r && r.none) {
        const wantsClaim = (() => { try { return localStorage.getItem('litmines_claim') === '1'; } catch (e) { return false; } })();
        loaded = wantsClaim ? await claimFlow() : await remote('claim', { guest: null });
      } else loaded = r;
      if (loaded && loaded.state) {
        S = C.normalize(loaded.state); mode = 'synced'; member = !!loaded.member; lastRemote = now();
        if (loaded.gain > 0) setTimeout(() => toast('While you were away: +' + fmt(loaded.gain) + ' ore'), 800);
        status('Synced.'); $('#im-acct').textContent = user.name || 'Account';
      }
    }
    if (!S) {
      S = loadLocal();
      if (!S) { S = C.fresh(seedNew()); S.t = now(); }
      else { const g = C.offline(S, now() - S.t, false); if (g > 0) setTimeout(() => toast('While you were away: +' + fmt(g) + ' ore'), 800); }
      try { if (localStorage.getItem('litmines_local') === '1' || S.pres > 0) mode = 'local'; } catch (e) { /* ok */ }
      if (user) $('#im-acct').textContent = user.name || 'Account';
    }
    if (mode !== 'synced') member = !!(auth && auth.isMember());
    start();
  }
  init();
})();
