/* Lit Mines: adventures (real time, supplies, a puzzle at the end) and relics (made once, kept for good).
   The Journal's Adventures tab and the Workshop's Relics tab call in here. Signed in, the server makes each puzzle from a
   seed the page never sees and checks the answer; playing on this device only, the page does both itself.
   Plugs into the page through window.LMParts; A is the app object idle.js builds, A.ui the builders idle-panels.js shares. */
(window.LMParts = window.LMParts || []).push(function (A) {
  'use strict';
  const { C, D, $, esc, int, cnt, mmss, spr, snd, sfx, itemSpr, itemName } = A;
  const { btn, tipAttr, bar, setBar, txt, rebuild } = A.ui;
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
  const cfg = () => A.cfg;
  const panel = A.panel;
  const advById = {}; D.ADVS.forEach((a) => { advById[a.id] = a; });
  const synced = () => A.mode === 'synced';
  const left = (s) => Math.max(0, C.advReadyAt(s) - A.srvNow());
  const nameOf = (id) => (advById[id] ? advById[id].name : id);

  /** A bag of items as slots: have / need in white, red when short. */
  function bagSlots(s, bag, need) {
    return Object.keys(bag || {}).map((id) => {
      const have = num(s.inv[id]), short = need && have < bag[id];
      return '<span class="im-slot' + (short ? ' short' : '') + '"' + tipAttr(esc(itemName(id)), need ? [(short ? '<span class="c-r">' : '<span class="c-g">') + int(have) + ' / ' + int(bag[id]) + '</span>'] : []) + '>' +
        spr(itemSpr(id), 2) + '<span class="n' + (cnt(bag[id]).length >= 5 ? ' l5' : cnt(bag[id]).length >= 4 ? ' l4' : '') + '">' + cnt(bag[id]) + '</span></span>';
    }).join('');
  }
  const canPack = (s, bag) => Object.keys(bag || {}).every((id) => num(s.inv[id]) >= bag[id]);
  const mins = (m) => (m >= 60 ? (m % 60 ? Math.floor(m / 60) + ' h ' + Math.round(m % 60) + ' min' : m / 60 + ' h') : Math.round(m) + ' min');

  /* ---------- the puzzle you are working on, kept on this device so a reload keeps it ---------- */
  function work(s) {
    const av = s.av, key = av.id + ':' + av.t0, pz = av.pz, c = cfg();
    if (!c.advWork || c.advWork.k !== key) c.advWork = { k: key, sol: pz.k === 'rail' ? pz.o.slice() : Array(pz.n * pz.n).fill(0), at: 0 };
    return c.advWork;
  }

  /* ---------- the rail yard: turn the pieces until the cart reaches the chest ---------- */
  const STEP = { 1: [-1, 0, 4], 2: [0, 1, 8], 4: [1, 0, 1], 8: [0, -1, 2] };
  /** The cells the cart rolls over with the pieces turned this way, and whether it gets to the chest. */
  function railRun(pz, rot) {
    const n = pz.n, lit = new Set(); let y = pz.r0, x = 0, from = 8;
    for (let k = 0; k <= n * n; k++) {
      if (y < 0 || x < 0 || y >= n || x >= n) return { lit, ok: false };
      const i = y * n + x, m = C.RAIL[pz.t[i]][((rot[i] % 4) + 4) % 4];
      if (!(m & from) || lit.has(i)) return { lit, ok: false };
      lit.add(i);
      const out = m & ~from;
      if (x === n - 1 && out === 2) return { lit, ok: y === pz.r1 };
      const st = STEP[out]; if (!st) return { lit, ok: false };
      y += st[0]; x += st[1]; from = st[2];
    }
    return { lit, ok: false };
  }
  function drawRail(cv, pz, sol, focus) {
    const n = pz.n, cs = n <= 6 ? 32 : 28, g = cv.getContext('2d'), run = railRun(pz, sol);
    cv.width = (n + 2) * cs; cv.height = n * cs; g.imageSmoothingEnabled = false;
    g.fillStyle = '#4a3022'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#6b4630'; g.fillRect(cs, 0, n * cs, n * cs);
    const u = cs / 16; // one art pixel
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = (x + 1) * cs, Y = y * cs, i = y * n + x, m = C.RAIL[pz.t[i]][((sol[i] % 4) + 4) % 4], on = run.lit.has(i);
      g.fillStyle = (x + y) % 2 ? '#5e3e2a' : '#6b4630'; g.fillRect(X, Y, cs, cs);
      if (!m) { g.fillStyle = '#8a7a6a'; [[3, 4], [10, 3], [6, 11], [12, 12]].forEach(([a, b]) => g.fillRect(X + a * u, Y + b * u, 2 * u, u)); continue; }
      const half = (side) => { // sleepers and two rails from the middle to one side
        const horiz = side === 2 || side === 8, x0 = side === 2 ? 8 : 0, y0 = side === 4 ? 8 : 0;
        g.fillStyle = '#8a5f3f';
        for (let k = 1; k < 8; k += 3) { if (horiz) g.fillRect(X + (x0 + k) * u, Y + 4 * u, 2 * u, 8 * u); else g.fillRect(X + 4 * u, Y + (y0 + k) * u, 8 * u, 2 * u); }
        g.fillStyle = on ? (run.ok ? '#ffd24a' : '#f0c060') : '#b4bacb';
        if (horiz) { g.fillRect(X + x0 * u, Y + 5 * u, 8 * u, u); g.fillRect(X + x0 * u, Y + 10 * u, 8 * u, u); } else { g.fillRect(X + 5 * u, Y + y0 * u, u, 8 * u); g.fillRect(X + 10 * u, Y + y0 * u, u, 8 * u); }
      };
      [1, 2, 4, 8].forEach((sd) => { if (m & sd) half(sd); });
      g.fillStyle = on ? '#ffd24a' : '#b4bacb'; g.fillRect(X + 5 * u, Y + 5 * u, 6 * u, 6 * u); g.fillStyle = (x + y) % 2 ? '#5e3e2a' : '#6b4630'; g.fillRect(X + 6 * u, Y + 6 * u, 4 * u, 4 * u);
    }
    // the cart on the left, the chest on the right
    const cy = pz.r0 * cs, hy = pz.r1 * cs, R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x * u, y * u, w * u, h * u); };
    g.save(); g.translate(0, cy); R(2, 5, 12, 7, '#14121f'); R(3, 6, 10, 5, '#8d93a6'); R(3, 6, 10, 1, '#c9d0e0'); R(4, 12, 3, 2, '#14121f'); R(9, 12, 3, 2, '#14121f'); g.restore();
    g.save(); g.translate((n + 1) * cs, hy); R(2, 4, 12, 10, '#14121f'); R(3, 5, 10, 8, '#a8794f'); R(3, 8, 10, 1, '#4a3022'); R(7, 7, 2, 3, '#ffd24a'); g.restore();
    if (focus != null) { const fx = (focus % n + 1) * cs, fy = Math.floor(focus / n) * cs; g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(fx + 1, fy + 1, cs - 2, cs - 2); }
    return run;
  }

  /* ---------- the picture lock: fill tiles so every row and column matches its numbers ---------- */
  const runsOf = (line) => { const out = []; let k = 0; line.forEach((v) => { if (v === 1) k++; else if (k) { out.push(k); k = 0; } }); if (k) out.push(k); return out; };
  const sameRuns = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  function pixGeo(pz) {
    const n = pz.n, cs = n <= 7 ? 26 : 22, mr = Math.max(1, ...pz.rows.map((r) => r.length)), mc = Math.max(1, ...pz.cols.map((c) => c.length));
    return { n, cs, ox: mr * 18 + 8, oy: mc * 16 + 8 };
  }
  function drawPix(cv, pz, sol, focus) {
    const { n, cs, ox, oy } = pixGeo(pz), g = cv.getContext('2d');
    cv.width = ox + n * cs + 2; cv.height = oy + n * cs + 2; g.imageSmoothingEnabled = false;
    g.fillStyle = '#e8dcb0'; g.fillRect(0, 0, cv.width, cv.height);
    g.font = '16px ' + (getComputedStyle(panel).fontFamily || 'monospace'); g.textBaseline = 'middle'; // the pixel font is crisp at 16px
    for (let y = 0; y < n; y++) {
      const done = sameRuns(runsOf(sol.slice(y * n, y * n + n)), pz.rows[y]), cl = pz.rows[y].length ? pz.rows[y] : [0];
      g.fillStyle = done ? '#a8946a' : '#2a1a14'; g.textAlign = 'right';
      cl.forEach((v, k) => g.fillText(String(v), ox - 6 - (cl.length - 1 - k) * 18, oy + y * cs + cs / 2 + 1));
    }
    for (let x = 0; x < n; x++) {
      const col = []; for (let y = 0; y < n; y++) col.push(sol[y * n + x]);
      const done = sameRuns(runsOf(col), pz.cols[x]), cl = pz.cols[x].length ? pz.cols[x] : [0];
      g.fillStyle = done ? '#a8946a' : '#2a1a14'; g.textAlign = 'center';
      cl.forEach((v, k) => g.fillText(String(v), ox + x * cs + cs / 2, oy - 9 - (cl.length - 1 - k) * 16));
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const X = ox + x * cs, Y = oy + y * cs, v = sol[y * n + x];
      g.fillStyle = v === 1 ? '#3a3a3a' : '#f4ecd0'; g.fillRect(X, Y, cs, cs);
      if (v === 1) { g.fillStyle = '#5a5a5a'; g.fillRect(X + 2, Y + 2, cs - 4, 2); }
      if (v === 2) { g.fillStyle = '#a8946a'; for (let k = 5; k < cs - 5; k++) { g.fillRect(X + k, Y + k, 2, 2); g.fillRect(X + cs - k - 2, Y + k, 2, 2); } }
    }
    g.fillStyle = '#8a7450';
    for (let k = 0; k <= n; k++) { const w = k % 5 === 0 || k === n ? 2 : 1; g.fillRect(ox + k * cs - (w > 1 ? 1 : 0), oy, w, n * cs); g.fillRect(ox, oy + k * cs - (w > 1 ? 1 : 0), n * cs, w); }
    if (focus != null) { g.strokeStyle = '#c02a2a'; g.lineWidth = 2; g.strokeRect(ox + (focus % n) * cs + 1, oy + Math.floor(focus / n) * cs + 1, cs - 2, cs - 2); }
  }

  /* ---------- one board on screen at a time ---------- */
  let board = null; // { cv, pz, w, focus, paint }
  function mountBoard(s) {
    const pz = s.av.pz, w = work(s), cv = $('#im-pz');
    board = { cv, pz, w, focus: null, paint: null, mode: cfg().pixMode || 1 };
    board.draw = () => { if (pz.k === 'rail') { const run = drawRail(cv, pz, w.sol, board.focus); txt($('#im-pzs'), run.ok ? 'The cart reaches the chest. Check it!' : 'The cart rolls ' + run.lit.size + ' piece' + (run.lit.size === 1 ? '' : 's') + ' and stops.'); } else drawPix(cv, pz, w.sol, board.focus); };
    const cellAt = (e) => {
      const r = cv.getBoundingClientRect(), sx = cv.width / r.width, px = (e.clientX - r.left) * sx, py = (e.clientY - r.top) * (cv.height / r.height);
      if (pz.k === 'rail') { const cs = cv.height / pz.n, x = Math.floor(px / cs) - 1, y = Math.floor(py / cs); return x >= 0 && y >= 0 && x < pz.n && y < pz.n ? y * pz.n + x : -1; }
      const { n, cs, ox, oy } = pixGeo(pz), x = Math.floor((px - ox) / cs), y = Math.floor((py - oy) / cs);
      return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
    };
    const keep = () => { cfg().advWork = w; A.saveCfg(); };
    const act = (i, back) => {
      if (i < 0) return;
      if (pz.k === 'rail') { if (!pz.t[i]) return; w.sol[i] = (w.sol[i] + (back ? 3 : 1)) % 4; snd('tick', { rate: back ? 0.9 : 1.1 }); }
      else { const want = back ? 2 : board.mode; w.sol[i] = w.sol[i] === want ? 0 : want; board.paint = w.sol[i]; snd('tick', { rate: w.sol[i] ? 1.1 : 0.9 }); }
      keep(); board.draw();
    };
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); board.focus = null; act(cellAt(e), e.button === 2); if (pz.k === 'pix') cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => { // drag to paint a row of tiles the same way
      if (pz.k !== 'pix' || board.paint == null || !e.buttons) return;
      const i = cellAt(e); if (i >= 0 && w.sol[i] !== board.paint) { w.sol[i] = board.paint; keep(); board.draw(); }
    });
    cv.addEventListener('pointerup', () => { board.paint = null; });
    cv.addEventListener('keydown', (e) => {
      const n = pz.n; let f = board.focus == null ? 0 : board.focus;
      const mv = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
      if (mv) { e.preventDefault(); const y = Math.min(n - 1, Math.max(0, Math.floor(f / n) + mv[0])), x = Math.min(n - 1, Math.max(0, f % n + mv[1])); board.focus = y * n + x; board.draw(); return; }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); board.focus = f; act(f, e.shiftKey); }
      else if (e.key === 'x' || e.key === 'X') { e.preventDefault(); board.focus = f; act(f, true); }
    });
    cv.addEventListener('focus', () => { if (board.focus == null) { board.focus = 0; board.draw(); } });
    cv.addEventListener('blur', () => { board.focus = null; board.draw(); });
    board.draw();
  }

  /* ---------- the Adventures tab ---------- */
  let busy = false, shownReady = '';
  A.adv = {
    ready: () => { const s = A.S; return !!(s && s.av && left(s) <= 0); },
    build(p) {
      const s = A.S; board = null;
      let h = '<p class="im-note">Adventures take real time: pack the supplies, set off, and when you get there a puzzle stands between you and the finds. ' +
        'One at a time. The finds go into relics, and the trials for later prestiges ask for adventures.</p>';
      if (s.av && advById[s.av.id]) {
        const a = advById[s.av.id], ready = left(s) <= 0;
        h += '<div class="im-forge">' + A.ui.slot(a.icon) + '<div class="im-mid"><div class="im-nm">' + esc(a.name) + '</div><div class="im-ds">' + esc(ready ? a.end : a.go) + '</div>' +
          (ready ? '' : '<div class="im-ds">Back in <span class="c-w" id="im-avt"></span></div><span id="im-avb">' + bar(0) + '</span>') + '</div></div>';
        if (ready) {
          const pz = s.av.pz;
          h += '<div class="im-pzbox"><canvas id="im-pz" class="im-pz" tabindex="0" aria-label="' + esc(pz.k === 'rail'
            ? 'Rail puzzle, ' + pz.n + ' by ' + pz.n + '. Arrow keys move, Enter turns a piece, Shift and Enter turns it back.'
            : 'Picture lock, ' + pz.n + ' by ' + pz.n + '. Arrow keys move, Enter fills a tile, X marks one as empty.') + '"></canvas></div>' +
            '<p class="im-note" id="im-pzs">' + (pz.k === 'rail' ? '' : 'Fill tiles so each row and column has the runs of filled tiles its numbers list, in order. Numbers turn pale when their line matches.') + '</p>' +
            '<p class="im-note">' + (pz.k === 'rail' ? 'Click a piece to turn it, right click to turn it back. Lay a track from the cart to the chest.' : 'Click to fill, right click to mark a tile empty, drag to do a line.') + '</p>' +
            '<div class="im-acts">' + btn('data-aclaim="1"', 'Check') + (pz.k === 'pix' ? btn('data-pixmode="1"', 'Tap: ' + ((cfg().pixMode || 1) === 1 ? 'fill' : 'mark'), 'sm') : '') + btn('data-areset="1"', 'Start over', 'sm') + btn('data-aquit="1"', 'Turn back', 'sm') + '</div>';
        } else h += '<div class="im-acts">' + btn('data-aquit="1"', 'Turn back', 'sm') + '</div>';
      } else {
        h += '<div class="im-list">';
        D.ADVS.forEach((a) => {
          const open = C.advOpen(s, a), done = num(s.adv[a.id]), pack = canPack(s, a.supplies), seen = open || done || (s.pres | 0) >= a.pres - 1;
          const lock = (s.pres | 0) < a.pres ? 'Prestige ' + a.pres : a.after && !num(s.adv[a.after]) ? 'after ' + esc(nameOf(a.after)) : '';
          h += '<div class="im-row' + (open ? '' : ' off') + '">' + A.ui.slot(seen ? a.icon : 'i_q') + '<div class="im-mid"><div class="im-nm">' + (seen ? esc(a.name) : '???') +
            (lock ? ' <span class="c-7">' + lock + '</span>' : '') + (done ? ' <span class="c-g">' + done + ' done</span>' : '') + '</div>' +
            (seen ? '<div class="im-ds">' + esc(a.go) + ' Takes ' + mins(C.advMins(s, a)) + ', then a ' + (a.puz === 'rail' ? 'rail' : 'picture') + ' puzzle (' + a.size + ' by ' + a.size + ').</div>' +
              '<div class="im-bag"><span class="c-7">Pack</span>' + bagSlots(s, a.supplies, true) + '<span class="c-7">Find</span>' + bagSlots(s, a.reward, false) + '<span class="c-7">+' + a.dust + ' dust</span></div>' : '') +
            '</div>' + btn('data-astart="' + a.id + '"', 'Set off', '', !open || !pack || busy) + '</div>';
        });
        h += '</div>';
      }
      p.innerHTML = h;
      if (s.av && left(s) <= 0 && $('#im-pz')) mountBoard(s);
      this.upd();
    },
    upd() {
      const s = A.S; if (!s.av) return;
      const ms = left(s), a = advById[s.av.id];
      if (ms <= 0 && !$('#im-pz')) { rebuild(); return; }
      txt($('#im-avt'), mmss(ms)); const b = $('#im-avb'); if (b && a) setBar(b.firstChild, 1 - ms / (C.advMins(s, a) * 60000));
    },
  };
  async function start(id) {
    const s = A.S, a = advById[id]; if (!a || busy || s.av) return;
    busy = true;
    try {
      if (synced()) { const r = await A.send('astart', { id }, true); if (!r || !r.ok) { A.toast('Could not set off.', 'warn'); return; } }
      else if (!C.advStart(s, id, A.srvNow(), (Math.random() * 4294967296) >>> 0)) { A.toast('Could not set off.', 'warn'); return; }
      else A.dirty('adv');
      sfx('portal'); A.toast('You set off: ' + esc(a.name) + '. Back in ' + mins(C.advMins(A.S, a)) + '.', '', a.icon);
    } finally { busy = false; rebuild(); }
  }
  async function claim() {
    const s = A.S; if (!s.av || busy) return;
    const w = work(s), sol = s.av.pz.k === 'rail' ? w.sol.slice() : w.sol.map((v) => (v === 1 ? 1 : 0));
    busy = true; let res = null;
    try {
      if (synced()) { const r = await A.send('aclaim', { sol }, true); if (!r) { A.toast('Could not reach the mine right now.', 'warn'); return; } res = r.adv; }
      else { res = C.advClaim(s, sol, A.srvNow()); if (res && res.ok) A.dirty('adv'); }
    } finally { busy = false; }
    if (!res) return;
    if (res.wait) { A.toast('Not there yet.'); return; }
    if (res.wrong) { snd('error'); A.toast(s.av.pz.k === 'rail' ? 'Not yet: the cart does not reach the chest.' : 'Not yet: some rows or columns do not match their numbers.', 'warn'); return; }
    cfg().advWork = null; A.saveCfg();
    const finds = Object.keys(res.items || {}).map((k) => res.items[k] + ' ' + esc(itemName(k))).join(', ');
    A.banner('ADVENTURE DONE!', '#55ffff'); sfx('challenge'); A.flash('#55ffff');
    A.toast('Back from ' + esc(nameOf(res.id)) + ' with ' + finds + (res.dust ? ' and ' + res.dust + ' dust' : '') + '.', 'ach', (advById[res.id] || {}).icon);
    A.newAch(); A.paint(); rebuild();
  }
  function quit() {
    const s = A.S; if (!s.av) return;
    A.openLayer('<div class="im-modal mc-screen" role="dialog" aria-modal="true" aria-label="Turn back"><h2>Turn back?</h2><p>The supplies you packed are gone and nothing is found.</p><div class="im-acts">' +
      btn('id="m-yes"', 'Turn back') + btn('id="m-no"', 'Keep going') + '</div></div>');
    $('#m-no').onclick = A.closeLayer;
    $('#m-yes').onclick = async () => {
      A.closeLayer(); if (busy) return; busy = true;
      try { if (synced()) { const r = await A.send('aquit', {}, true); if (!r || !r.ok) { A.toast('Could not turn back.', 'warn'); return; } } else { C.advQuit(A.S); A.dirty('adv'); } }
      finally { busy = false; }
      cfg().advWork = null; A.saveCfg(); snd('fail'); rebuild();
    };
  }

  /* ---------- the Relics tab ---------- */
  let relBusy = false;
  A.relics = {
    build(p) {
      const s = A.S;
      let h = '<p class="im-note">Relics are made once and kept for good, through every prestige. Each one asks for things from a different part of the mine: ' +
        'the furnace, the lake, the shaft, adventures. ' + (s.rl || []).length + ' of ' + D.RELICS.length + ' made.</p><div class="im-list">';
      D.RELICS.forEach((r) => {
        const own = (s.rl || []).includes(r.id), open = C.relicOpen(s, r), can = !own && open && canPack(s, r.cost);
        h += '<div class="im-row' + (open || own ? '' : ' off') + '">' + A.ui.slot(open || own ? r.icon : 'i_q') + '<div class="im-mid"><div class="im-nm">' + (open || own ? esc(r.name) : '???') +
          (own ? ' <span class="c-g">Made</span>' : open ? '' : ' <span class="c-7">Prestige ' + r.pres + '</span>') + '</div><div class="im-ds">' + esc(r.desc) + '</div>' +
          (own ? '' : '<div class="im-bag">' + bagSlots(s, r.cost, true) + '</div>') + '</div>' + (own ? '' : btn('data-relic="' + r.id + '"', 'Make', '', !can || relBusy)) + '</div>';
      });
      p.innerHTML = h + '</div>';
    },
    upd() {},
  };
  async function makeRelic(id) {
    const r = D.RELICS.find((x) => x.id === id); if (!r || relBusy) return;
    relBusy = true;
    try {
      if (synced()) { const x = await A.send('relic', { id }, true); if (!x || !x.ok) { A.toast('Could not make it.', 'warn'); return; } }
      else if (!C.buyRelic(A.S, id)) { A.toast('Could not make it.', 'warn'); return; } else A.dirty('relic');
      snd('anvil'); setTimeout(() => snd('j2'), 250); A.banner(r.name.toUpperCase() + '!', '#ffd24a');
      A.toast('Made: ' + esc(r.name) + '. ' + esc(r.desc), 'ach', r.icon);
      A.newAch(); A.paint();
    } finally { relBusy = false; rebuild(); }
  }

  panel.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.astart) start(d.astart);
    else if (d.aclaim) claim();
    else if (d.aquit) quit();
    else if (d.areset) { const s = A.S; if (s.av) { cfg().advWork = null; A.saveCfg(); snd('tick'); rebuild(); } }
    else if (d.pixmode) { cfg().pixMode = (cfg().pixMode || 1) === 1 ? 2 : 1; A.saveCfg(); snd('tick'); if (board) board.mode = cfg().pixMode; t.textContent = 'Tap: ' + (cfg().pixMode === 1 ? 'fill' : 'mark'); }
    else if (d.relic) makeRelic(d.relic);
  });

  // a note when you are back, wherever you are in the game
  setInterval(() => {
    const s = A.S; if (!s || !s.av || document.hidden) return;
    const key = s.av.id + ':' + s.av.t0;
    if (left(s) <= 0 && shownReady !== key) { shownReady = key; A.toast('You reached ' + esc(nameOf(s.av.id)) + '. Solve the puzzle in the Journal.', 'ach', (advById[s.av.id] || {}).icon); snd('j1'); }
  }, 2000);
});
