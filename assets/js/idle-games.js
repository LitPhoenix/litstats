/* Lit Mines: the Game Menu. Seven small games (Silverfish whack-a-mole and Ore Memory pairs joined later), each opened by a landmark: the Mineshaft (minesweeper), Fishing,
   Redstone lamps (lights out), Brewing (guess the four ingredients) and Note Blocks (play the tune back).
   Every board comes from the save's seed; the server caps what a round can pay. */
(window.LMParts = window.LMParts || []).push(function (A) {
  'use strict';
  const { C, D, $, el, esc, int, mmss, spr, snd, sfx, oreSpr, itemSpr, itemName } = A;
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
  const txt = (e, v) => { if (e && e._t !== v) { e._t = v; e.textContent = v; } };
  const btn = (attrs, label, cls, off) => '<button type="button" class="im-btn' + (cls ? ' ' + cls : '') + '" ' + attrs + (off ? ' disabled' : '') + '>' + label + '</button>';
  const panel = A.panel;
  const cfg = () => A.cfg;
  const G = {}; D.GAMES.forEach((g) => { G[g.id] = g; });
  const BG = ['bg_stone', 'bg_nether', 'bg_end', 'bg_deep'];
  const ING = ['Sugar', 'Glowstone Dust', 'Redstone', 'Blaze Powder', 'Dragon Dust', 'Slimeball'];
  let cur = null, timers = [];
  const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; };
  const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };

  /* ---------- the round that is open, kept on this device so a reload picks it up ---------- */
  function open(id) {
    const s = A.S, st = s.g[id];
    if (!st) return null;
    let r = cfg().games[id];
    if (st.b < st.n) {
      if (!r || r.n !== st.b || r.seed !== s.seed) { r = cfg().games[id] = fresh(id, st.b); A.saveCfg(); }
      return r;
    }
    if (r) { delete cfg().games[id]; A.saveCfg(); }
    return null;
  }
  function fresh(id, n) {
    const s = A.S, b = { id, n, seed: s.seed };
    if (id === 'shaft') Object.assign(b, { L: C.shaftLevel(s), first: -1, open: [], flags: [], creepers: [], loot: {}, boom: -1 });
    if (id === 'fish') Object.assign(b, { k: 0, caught: [] });
    if (id === 'lamps') Object.assign(b, { lit: C.gameBoard(s.seed, 'lamps', n, C.tierOf(s)).lit.slice(), moves: 0 });
    if (id === 'brew') Object.assign(b, { rows: [], guess: [] });
    if (id === 'notes') Object.assign(b, { len: 1, pos: 0 });
    if (id === 'silver') Object.assign(b, { go: 0, score: 0, hit: [] });
    if (id === 'pairs') Object.assign(b, { got: [], flip: [], turns: 0 });
    return b;
  }
  // a mineshaft keeps the size it was started at (r.L), even if the shaft is upgraded while it is open
  const board = (r) => C.gameBoard(A.S.seed, r.id, r.n, C.tierOf(A.S), r.id === 'shaft' ? r.L || 0 : 0);
  function start(id) {
    const s = A.S;
    if (open(id)) { cur = id; render(); return; }
    if (C.gameStart(s, id, A.srvNow()) < 0) { snd('error'); return; }
    open(id); cur = id; snd('select'); A.dirty('game'); render();
  }
  /** Bank a finished round: what it pays is worked out by the engine, then capped. */
  function finish(id, res, tag) {
    const s = A.S, r = cfg().games[id]; if (!r) return;
    const rw = C.gameReward(id, board(r), res);
    if (!C.gameBank(s, id, rw)) return;
    delete cfg().games[id]; A.saveCfg();
    const got = Object.keys(rw.loot).filter((k) => rw.loot[k] > 0).map((k) => '+' + int(rw.loot[k]) + ' ' + esc(k === 'page' ? 'Torn Page' : itemName(k)));
    if (rw.dust) got.push('+' + rw.dust + ' dust');
    A.toast((rw.win ? '<span class="c-g">' + esc(G[id].name) + ': well played.</span><br>' : esc(G[id].name) + ': ') + (got.join(', ') || 'nothing this time.'), rw.win ? 'ach' : '', G[id].icon);
    if (rw.win) snd('j1');
    A.event('game:' + id + ':' + tag);
    C.questAdvance(s); A.newAch(); A.dirty('game'); A.paintStatus();
    if (rw.loot.page) setTimeout(() => { const l = A.S.lore[A.S.lore.length - 1]; if (l) A.lorePage(l); }, 800);
    render();
  }

  /* ---------- the menu ---------- */
  let mref = [];
  function why(s, g) {
    if (num(s.pres) < num(g.pres)) return 'Opens at Prestige ' + g.pres + '.';
    if (g.mark && !C.markReached(s, g.mark)) return 'Find the ' + D.MARKS.find((m) => m.id === g.mark).name + ' first.';
    if (g.tool && num(s.inv[g.tool]) < 1) return 'Needs a ' + itemName(g.tool) + '.';
    return '';
  }
  function menu(p) {
    const s = A.S;
    let h = '<div class="im-list">';
    D.GAMES.forEach((g) => {
      const lock = why(s, g), seen = !g.mark || C.markReached(s, g.mark), st = s.g[g.id] || {};
      h += '<div class="im-row' + (lock ? ' off' : '') + '"><span class="im-slot">' + spr(seen ? g.icon : 'i_q', 2) + '</span><div class="im-mid"><div class="im-nm">' + (seen ? esc(g.name) : '???') + '</div><div class="im-ds">' +
        (seen ? esc(g.desc) : 'Keep digging.') + (st.b ? ' <span class="c-7">Played ' + st.b + ', won ' + st.w + (g.len ? ', best ' + st.best + ' ' + (g.unit || 'notes') : '') + '.</span>' : '') + (lock && seen ? ' <span class="c-r">' + esc(lock) + '</span>' : '') + '</div></div>' +
        btn('data-gp="' + g.id + '"', '<span class="pr"></span><small></small>', 'im-buy', !!lock) + '</div>';
    });
    p.innerHTML = h + '</div>' + shaftShop(s) + '<p class="im-note">Each game has its own cooldown. A round you leave stays open until you finish it.</p>';
    mref = D.GAMES.map((g) => ({ g, b: p.querySelector('[data-gp="' + g.id + '"]') }));
    upMenu();
  }
  function upMenu() {
    const s = A.S;
    mref.forEach(({ g, b }) => {
      if (!b) return;
      const st = s.g[g.id] || {}, going = st.b < st.n, ready = C.gameReady(s, g.id, A.srvNow()), lock = why(s, g);
      const label = lock ? 'Locked' : going ? 'Continue' : ready ? 'Play' : mmss((st.t || 0) + g.every * 1000 - A.srvNow());
      txt(b.firstChild, label); txt(b.lastChild, lock ? '' : going ? 'a round is open' : ready ? 'ready' : 'cooldown');
      b.disabled = !!lock || (!going && !ready);
    });
  }

  /* ---------- 1. Mineshaft ---------- */
  /** The upgrade shop under the menu: how big the shaft is now, and what the next size costs. */
  function shaftShop(s) {
    const L = C.shaftLevel(s), now = C.shaftLv(L), nx = (D.SHAFT.ups || [])[L];
    let h = '<div class="im-h">Mineshaft upgrades</div><div class="im-row">' + '<span class="im-slot">' + spr('tnt', 2) + '</span><div class="im-mid"><div class="im-nm">' + (L ? esc(now.name) : 'Old Shaft') + ' <span class="c-7">' + now.size + ' by ' + now.size + ', ' + now.creepers + ' creepers</span></div><div class="im-ds">';
    if (!nx) return h + 'The biggest shaft there is. More cells, more loot.</div></div></div>';
    if (num(s.pres) < num(nx.pres)) return h + 'The next size, the <span class="c-y">' + esc(nx.name) + '</span> (' + nx.size + ' by ' + nx.size + '), opens at <span class="c-gold">Prestige ' + nx.pres + '</span>.</div></div></div>';
    const cost = Object.keys(nx.cost).map((k) => '<span class="' + (num(s.inv[k]) >= nx.cost[k] ? '' : 'c-r') + '">' + nx.cost[k] + ' ' + esc(itemName(k)) + '</span>').join(', ');
    return h + 'Next: <span class="c-y">' + esc(nx.name) + '</span>, ' + nx.size + ' by ' + nx.size + ' with ' + nx.creepers + ' creepers (about ' + Math.round((nx.size * nx.size - nx.creepers) / (now.size * now.size - now.creepers) * 100 - 100) + '% more loot). Costs ' + cost + '.</div></div>' +
      btn('data-gshup="1"', 'Build', 'sm', !C.canAfford(s, nx.cost)) + '</div>';
  }
  let N = D.SHAFT.size;
  const neigh = (k) => { const x = k % N, y = Math.floor(k / N), out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(ny * N + nx); } return out; };
  function shaft(p, r) {
    const bd = board(r), cells = bd.cells, bg = BG[C.tierOf(A.S)]; N = bd.size;
    const M = r.creepers.length || C.shaftLv(r.L || 0).creepers;
    let h = '<div class="im-loot" id="g-loot"></div><div class="im-shaft" style="grid-template-columns:repeat(' + N + ',auto)">';
    for (let k = 0; k < N * N; k++) {
      const op = r.open.includes(k), flag = r.flags.includes(k), cr = r.creepers.includes(k) && r.boom >= 0, n = op ? neigh(k).filter((q) => r.creepers.includes(q)).length : 0;
      let inner = '';
      if (cr) inner = spr('creeper', 2, 'on'); else if (op && n) inner = '<b class="n' + n + '">' + n + '</b>'; else if (op && cells[k] !== 'stone') inner = spr(oreSpr(cells[k]), 2, 'on'); else if (flag) inner = spr('i_torch', 2, 'on');
      h += '<button type="button" class="im-sc' + (op ? ' open' : '') + '" data-sc="' + k + '"' + (op || r.boom >= 0 ? ' disabled' : '') + ' aria-label="Cell ' + (k % N + 1) + ', ' + (Math.floor(k / N) + 1) + '">' + spr(op || cr ? 'cave' : bg, 2) + inner + '</button>';
    }
    h += '</div><div class="im-acts">' + btn('data-gflag="1"', 'Flag mode: ' + (cfg().flagMode ? 'ON' : 'OFF'), 'sm' + (cfg().flagMode ? ' on' : '')) + btn('data-gleave="shaft"', 'Climb out with the loot', 'sm') + '</div>' +
      '<p class="im-note">' + M + ' creepers hide in the stone. A number counts the creepers touching that cell. Right click, or flag mode, marks one with a torch. Dig every safe cell for +' + D.SHAFT.clearBonus * 100 + '% loot; set one off and you keep half. Your first dig is always safe, and every board can be read without a lucky guess. Placing a flag at any point, even one you take off again, means the run no longer counts as flagless.</p>';
    p.innerHTML = h;
    const ks = Object.keys(r.loot);
    $('#g-loot').innerHTML = ks.length ? ks.map((k) => '<span>' + spr(oreSpr(k), 2) + int(r.loot[k]) + '</span>').join('') : 'Loot: nothing yet';
  }
  // a flag placed at any point in the run counts, even if it is taken off again before the end
  const flagsUsed = (r) => (r.flagged ? Math.max(1, r.flags.length) : r.flags.length);
  function dig(k, flagIt) {
    const r = cfg().games.shaft; if (!r || r.boom >= 0 || r.open.includes(k)) return;
    if (flagIt) { const i = r.flags.indexOf(k); if (i >= 0) r.flags.splice(i, 1); else { r.flags.push(k); r.flagged = 1; } snd('tick'); A.saveCfg(); render(); return; }
    if (r.flags.includes(k)) return;
    const bd = board(r), cells = bd.cells; N = bd.size;
    if (r.first < 0) { r.first = k; r.creepers = C.shaftCreepers(A.S.seed, r.n, k, r.L || 0); }
    if (r.creepers.includes(k)) {
      r.boom = k; sfx('fuse'); later(() => snd('punch'), 300); A.flash('#ffffff'); A.shake(); A.egg('boom');
      Object.keys(r.loot).forEach((q) => { r.loot[q] = Math.floor(r.loot[q] / 2); if (!r.loot[q]) delete r.loot[q]; });
      A.saveCfg(); render(); later(() => finish('shaft', { loot: r.loot, cleared: false, flags: flagsUsed(r) }, 'boom'), 1400); return;
    }
    const stack = [k];
    while (stack.length) {
      const q = stack.pop(); if (r.open.includes(q) || r.creepers.includes(q)) continue;
      r.open.push(q); r.loot[cells[q]] = (r.loot[cells[q]] || 0) + 1;
      if (!neigh(q).some((z) => r.creepers.includes(z))) neigh(q).forEach((z) => { if (!r.open.includes(z) && !r.flags.includes(z)) stack.push(z); });
    }
    snd('mine', { rate: 1.1 }); A.saveCfg();
    if (r.open.length >= N * N - r.creepers.length) {
      Object.keys(r.loot).forEach((q) => { r.loot[q] = Math.ceil(r.loot[q] * (1 + D.SHAFT.clearBonus)); });
      A.banner('SHAFT CLEARED! +' + D.SHAFT.clearBonus * 100 + '%', '#55ff55'); snd('j2'); A.stars(A.blockFx[0], A.blockFx[1], '#55ff55', 24);
      finish('shaft', { loot: r.loot, cleared: true, flags: flagsUsed(r) }, 'clear'); return;
    }
    render();
  }

  /* ---------- 2. Fishing ---------- */
  let fish = null; // { phase: 'idle' | 'wait' | 'bite', biteAt }
  function fishing(p, r) {
    const g = G.fish, b = board(r), k = r.k;
    let h = '<div class="im-water" id="g-water"><span class="im-bob" id="g-bob">' + spr('bobber', 3) + '</span></div><div class="im-loot">';
    r.caught.forEach((ok, i) => { const it = Object.keys(b.casts[i].catch)[0]; h += '<span>' + (ok ? spr(it === 'dust' ? 'i_dust' : it === 'page' ? 'it_page' : itemSpr(it), 2) : spr('i_slot', 2)) + '</span>'; });
    for (let i = r.caught.length; i < g.casts; i++) h += '<span class="c-7">' + (i + 1) + '</span>';
    h += '</div><div class="im-acts">' + btn('data-gfish="1" id="g-cast"', fish && fish.phase !== 'idle' ? 'Reel in' : 'Cast (' + (k + 1) + ' of ' + g.casts + ')') + '</div><p class="im-note" id="g-fn">Cast, then wait. When the bobber dips, reel in fast. Too early and it swims off.</p>';
    p.innerHTML = h;
    $('#g-water').classList.toggle('cast', !!fish && fish.phase !== 'idle');
  }
  function fishClick() {
    const r = cfg().games.fish; if (!r) return;
    const b = board(r), g = G.fish;
    if (!fish || fish.phase === 'idle') {
      fish = { phase: 'wait' }; snd('pluck'); render();
      later(() => { if (!fish || fish.phase !== 'wait') return; fish.phase = 'bite'; fish.biteAt = A.pnow(); const w = $('#g-water'); if (w) w.classList.add('bite'); snd('pluck', { rate: 0.6 }); sfx('splash');
        later(() => { if (fish && fish.phase === 'bite') landCast(false, 'It got away.'); }, g.window); }, b.casts[r.k].bite);
      return;
    }
    if (fish.phase === 'wait') { landCast(false, 'Too early. It swam off.'); return; }
    landCast(A.pnow() - fish.biteAt <= g.window, '');
  }
  function landCast(ok, msg) {
    const r = cfg().games.fish, b = board(r), it = Object.keys(b.casts[r.k].catch)[0];
    stopTimers(); fish = { phase: 'idle' };
    r.caught.push(ok); r.k += 1; A.saveCfg();
    if (ok) { snd('confirm'); A.toast('Caught: ' + esc(it === 'dust' ? 'Mystery Dust' : it === 'page' ? 'a Torn Page' : itemName(it)) + '!', '', it === 'dust' ? 'i_dust' : it === 'page' ? 'it_page' : itemSpr(it)); A.event('catch:' + it); }
    else { snd('error'); if (msg) A.toast(msg); }
    if (r.k >= G.fish.casts) { finish('fish', { caught: r.caught }, String(r.caught.filter(Boolean).length)); fish = null; return; }
    render();
  }

  /* ---------- 3. Redstone lamps ---------- */
  function lamps(p, r) {
    const L = G.lamps.size, b = board(r);
    let h = '<div class="im-lamps" style="grid-template-columns:repeat(' + L + ',auto)">';
    r.lit.forEach((on, c) => { h += '<button type="button" class="im-lp" data-lp="' + c + '" aria-label="Lever ' + (c + 1) + (on ? ', lit' : '') + '">' + spr(on ? 'lamp_on' : 'lamp_off', 3) + '</button>'; });
    h += '</div><div class="im-acts"><span class="im-ds">Moves: ' + r.moves + ' (par ' + b.par + ')</span>' + btn('data-gleave="lamps"', 'Give up', 'sm') + '</div><p class="im-note">Every lever flips its lamp and the four next to it. Turn every lamp off.</p>';
    p.innerHTML = h;
  }
  function press(c) {
    const r = cfg().games.lamps; if (!r) return;
    C.lampPress(r.lit, c, G.lamps.size); r.moves += 1; A.saveCfg(); A.note(c % 8, 160); snd('latch', { gain: 0.6 });
    if (r.lit.every((x) => !x)) { A.banner('ALL DARK!', '#ff5555'); snd('j2'); finish('lamps', { solved: true, moves: r.moves }, String(r.moves)); return; }
    render();
  }

  /* ---------- 4. Brewing ---------- */
  function brewing(p, r) {
    const g = G.brew;
    let h = '<div class="im-brew">';
    // like Wordle: green is the right ingredient in the right slot, yellow is in the brew but in another slot, grey is not in it
    const code = board(r).code, SAY = { g: 'right slot', y: 'wrong slot', x: 'not in the brew' };
    r.rows.forEach((row) => { const mk = C.brewMarks(code, row.g); h += '<div class="im-brow">' + row.g.map((c, i) => '<span class="im-slot mk-' + mk[i] + '" aria-label="' + esc(ING[c] + ': ' + SAY[mk[i]]) + '">' + spr('ing' + c, 2) + '</span>').join('') + '</div>'; });
    if (r.rows.length < g.tries) {
      h += '<div class="im-brow now">';
      for (let i = 0; i < g.pegs; i++) h += '<button type="button" class="im-slot" data-gslot="' + i + '" aria-label="Slot ' + (i + 1) + '">' + (r.guess[i] != null ? spr('ing' + r.guess[i], 2) : '') + '</button>';
      h += '</div>';
    }
    h += '</div><div class="im-inv">';
    for (let c = 0; c < g.colors; c++) h += '<button type="button" class="im-slot" data-ig="' + c + '" data-tip="' + esc('<div class="tt-name">' + ING[c] + '</div>') + '" aria-label="' + ING[c] + '">' + spr('ing' + c, 2) + '</button>';
    h += '</div><div class="im-acts"><span class="im-ds">Try ' + Math.min(g.tries, r.rows.length + 1) + ' of ' + g.tries + '</span>' + btn('data-gbrew="1"', 'Brew', '', r.guess.filter((x) => x != null).length < g.pegs) + btn('data-gleave="brew"', 'Give up', 'sm') + '</div>' +
      '<p class="im-note">Pick four ingredients in order, then Brew. <span class="c-g">Green</span> is the right ingredient in the right slot, <span class="c-y">yellow</span> is in the brew but in another slot, <span class="c-7">grey</span> is not in it. Click a slot to empty it.</p>';
    p.innerHTML = h;
  }
  function brewAdd(c) { const r = cfg().games.brew; if (!r) return; const i = [0, 1, 2, 3].find((k) => r.guess[k] == null); if (i == null || i >= G.brew.pegs) return; r.guess[i] = c; snd('tick'); A.saveCfg(); render(); }
  function brewGo() {
    const r = cfg().games.brew, code = board(r).code; if (!r || r.guess.filter((x) => x != null).length < G.brew.pegs) return;
    const sc = C.brewScore(code, r.guess);
    r.rows.push({ g: r.guess.slice(0, G.brew.pegs), right: sc.right, close: sc.close }); r.guess = []; A.saveCfg(); sfx('brew'); snd('pluck');
    if (sc.right === G.brew.pegs) { A.banner('POTION BREWED!', '#d9a8ff'); snd('j2'); finish('brew', { solved: true, tries: r.rows.length }, String(r.rows.length)); return; }
    if (r.rows.length >= G.brew.tries) { A.toast('The brew went grey. It was ' + code.map((c) => ING[c]).join(', ') + '.'); finish('brew', { solved: false, tries: r.rows.length }, 'fail'); return; }
    render();
  }

  /* ---------- 5. Note blocks ---------- */
  let playing = false;
  function notes(p, r) {
    let h = '<div class="im-notes">';
    for (let n = 0; n < 8; n++) h += '<button type="button" class="im-nb n' + n + '" data-nb="' + n + '" aria-label="Note ' + (n + 1) + '"' + (playing ? ' disabled' : '') + '>' + spr('i_note', 3) + '</button>';
    h += '</div><div class="im-acts"><span class="im-ds" id="g-nl">' + (playing ? 'Listen...' : 'Your turn: ' + r.pos + ' / ' + r.len) + '</span>' + btn('data-greplay="1"', 'Play it again', 'sm', playing) + btn('data-gleave="notes"', 'Stop here', 'sm') + '</div>' +
      '<p class="im-note">The crystals play a tune. Play it back. Each time you get it right, it grows by one note, up to ' + G.notes.len + '.</p>';
    p.innerHTML = h;
  }
  function playTune() {
    const r = cfg().games.notes; if (!r) return;
    const seq = board(r).seq, gap = Math.max(300, 560 - r.len * 16);
    playing = true; r.pos = 0; render();
    for (let i = 0; i < r.len; i++) later(() => { A.note(seq[i], gap - 60); const b = panel.querySelector('[data-nb="' + seq[i] + '"]'); if (b) { b.classList.add('lit'); later(() => b.classList.remove('lit'), gap - 90); } }, 500 + i * gap);
    later(() => { playing = false; render(); }, 500 + r.len * gap);
  }
  function noteHit(n) {
    const r = cfg().games.notes; if (!r || playing) return;
    const seq = board(r).seq; A.note(n, 300);
    const b = panel.querySelector('[data-nb="' + n + '"]'); if (b) { b.classList.add('lit'); setTimeout(() => b.classList.remove('lit'), 180); }
    if (seq[r.pos] !== n) { snd('fail'); A.toast('Wrong note. You played ' + (r.len - 1) + ' back.'); finish('notes', { len: r.len - 1 }, String(r.len - 1)); return; }
    r.pos += 1;
    if (r.pos >= r.len) {
      if (r.len >= G.notes.len) { A.banner('PERFECT MELODY!', '#d9a8ff'); snd('j3'); finish('notes', { len: r.len }, String(r.len)); return; }
      r.len += 1; r.pos = 0; A.saveCfg(); snd('confirm', { gain: 0.6 }); later(playTune, 700);
    }
    A.saveCfg(); txt($('#g-nl'), 'Your turn: ' + r.pos + ' / ' + r.len);
  }

  /* ---------- drawing the tab ---------- */
  /* ---------- 6. Silverfish ---------- */
  let silverLive = false;
  function silver(p, r) {
    const b = board(r), g = G.silver;
    if (r.go && !silverLive) { later(() => finish('silver', { score: r.score }, String(r.score)), 0); p.innerHTML = '<p class="im-note">Counting up...</p>'; return; }
    let h = '<div class="im-whack">';
    for (let c = 0; c < g.holes; c++) h += '<button type="button" class="im-hole" data-wh="' + c + '" aria-label="Hole ' + (c + 1) + '">' + spr(BG[C.tierOf(A.S)], 4) + '<span class="im-fish">' + spr('silverfish', 4) + '</span></button>';
    h += '</div><div class="im-acts"><span class="im-ds" id="g-ws">' + (r.go ? 'Score ' + r.score : 'Best possible: ' + b.max) + '</span><span class="im-ds" id="g-wt"></span>' +
      (r.go ? '' : btn('data-wgo="1"', 'Start', 'sm')) + btn('data-gleave="silver"', r.go ? 'Stop' : 'Skip', 'sm') + '</div>' +
      '<p class="im-note">' + g.secs + ' seconds. Each silverfish you hit is a point; the gold ones are worth 3. Points pay iron and coal.</p>';
    p.innerHTML = h;
  }
  function silverGo() {
    const r = cfg().games.silver; if (!r || r.go) return;
    const b = board(r), g = G.silver; r.go = Date.now(); r.score = 0; r.hit = []; A.saveCfg(); silverLive = true; render(); snd('select');
    const up = (k, on) => { const e = panel.querySelector('[data-wh="' + b.pops[k].c + '"]'); if (!e) return; e.classList.toggle('up', on); e.classList.toggle('gold', on && b.pops[k].v > 1); e.dataset.pop = on ? k : ''; };
    b.pops.forEach((pp, k) => { later(() => { up(k, true); A.note(pp.c % 8, 60); }, pp.at); later(() => { if (!r.hit.includes(k)) up(k, false); }, pp.at + pp.up); });
    const tick = () => { const left = Math.max(0, g.secs - Math.floor((Date.now() - r.go) / 1000)); const t = $('#g-wt'); if (t) t.textContent = left + 's'; if (left > 0) later(tick, 250); };
    tick();
    later(() => { silverLive = false; A.banner(r.score >= b.max * 0.85 ? 'EXTERMINATED!' : 'TIME!', '#d8d8d8'); finish('silver', { score: r.score }, r.score >= b.max ? 'perfect' : String(r.score)); }, g.secs * 1000);
  }
  function whack(c) {
    const r = cfg().games.silver, e = panel.querySelector('[data-wh="' + c + '"]'); if (!r || !r.go || !e) return;
    const k = e.dataset.pop;
    if (k === '' || k == null) { snd('punch', { gain: 0.3 }); return; }
    const pp = board(r).pops[Number(k)]; r.hit.push(Number(k)); r.score += pp.v; e.dataset.pop = ''; e.classList.remove('up', 'gold');
    snd(pp.v > 1 ? 'j1' : 'pluck'); A.saveCfg(); const sc = $('#g-ws'); if (sc) sc.textContent = 'Score ' + r.score;
  }

  /* ---------- 7. Ore Memory ---------- */
  const PAIR_ORES = ['coal', 'iron', 'gold', 'redstone', 'lapis', 'diamond', 'emerald', 'quartz'];
  let pairWait = false;
  function pairs(p, r) {
    const b = board(r);
    let h = '<div class="im-pairs">';
    b.cards.forEach((o, i) => {
      const up = r.got.includes(o) || r.flip.includes(i);
      h += '<button type="button" class="im-card' + (r.got.includes(o) ? ' got' : up ? ' up' : '') + '" data-pc="' + i + '"' + (up ? ' disabled' : '') + ' aria-label="Card ' + (i + 1) + '">' + spr(up ? oreSpr(PAIR_ORES[o]) : 'ore_stone', 3) + '</button>';
    });
    h += '</div><div class="im-acts"><span class="im-ds">Turns: ' + r.turns + ' (10 or fewer is perfect, ' + G.pairs.par + ' is par). Pairs: ' + r.got.length + ' / ' + G.pairs.pairs + '</span>' + btn('data-gleave="pairs"', 'Give up', 'sm') + '</div>' +
      '<p class="im-note">Turn two blocks. A match stays face up. A miss turns back over, so remember where everything was.</p>';
    p.innerHTML = h;
  }
  function pairPick(i) {
    const r = cfg().games.pairs; if (!r || pairWait || r.flip.includes(i)) return;
    const b = board(r); if (r.got.includes(b.cards[i])) return;
    r.flip.push(i); snd('tick');
    if (r.flip.length === 2) {
      r.turns += 1; const [x, y] = r.flip;
      if (b.cards[x] === b.cards[y]) {
        r.got.push(b.cards[x]); r.flip = []; snd('confirm'); A.note(r.got.length, 140);
        if (r.got.length >= G.pairs.pairs) { A.saveCfg(); A.banner(r.turns <= 10 ? 'PERFECT MEMORY!' : 'ALL PAIRS!', '#5a8aff'); finish('pairs', { solved: true, turns: r.turns }, String(r.turns)); return; }
      } else { pairWait = true; later(() => { pairWait = false; r.flip = []; A.saveCfg(); render(); }, 750); }
    }
    A.saveCfg(); render();
  }

  const DRAW = { shaft, fish: fishing, lamps, brew: brewing, notes, silver, pairs };
  function render() {
    if (A.tab() !== 'games') return;
    const p = panel, r = cur ? open(cur) : null;
    if (!cur || !r) { cur = null; menu(p); return; }
    const t = p.scrollTop;
    p.innerHTML = '';
    const head = el('div', 'im-gtop', '<span class="im-slot">' + spr(G[cur].icon, 2) + '</span><span class="im-nm">' + esc(G[cur].name) + '</span>' + btn('data-gback="1"', 'Back', 'sm'));
    const body = el('div', 'im-game');
    p.append(head, body); DRAW[cur](body, r); p.scrollTop = t;
  }
  A.tabs.games = {
    build() { render(); if (cur === 'notes' && cfg().games.notes && !playing && cfg().games.notes.pos === 0) playTune(); },
    upd() { if (!cur) upMenu(); },
    leave() { stopTimers(); playing = false; silverLive = false; pairWait = false; if (fish && fish.phase !== 'idle') fish = { phase: 'idle' }; },
    dot: () => D.GAMES.some((g) => C.gameReady(A.S, g.id, A.srvNow()) || (A.S.g[g.id] && A.S.g[g.id].b < A.S.g[g.id].n)),
  };
  panel.addEventListener('click', (e) => {
    if (A.tab() !== 'games') return;
    const t = e.target.closest('button'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.gp) { start(d.gp); if (d.gp === 'notes' && cfg().games.notes && cfg().games.notes.pos === 0) playTune(); }
    else if (d.gback) { stopTimers(); playing = false; silverLive = false; pairWait = false; fish = null; cur = null; snd('tick'); render(); }
    else if (d.sc != null) dig(Number(d.sc), cfg().flagMode);
    else if (d.gflag) { cfg().flagMode = !cfg().flagMode; A.saveCfg(); snd('tick'); render(); }
    else if (d.gshup) {
      if (!C.shaftUp(A.S)) { snd('error'); return; }
      const lv = C.shaftLv(C.shaftLevel(A.S));
      snd('anvil'); A.banner(lv.name.toUpperCase() + '!', '#ffaa00'); A.toast('The mineshaft is now ' + lv.size + ' by ' + lv.size + '. Your next round uses it.', 'ach', 'tnt');
      A.newAch(); A.dirty('shaft'); render();
    }
    else if (d.gleave) {
      const id = d.gleave, r = cfg().games[id]; if (!r) return;
      if (id === 'shaft') finish('shaft', { loot: r.loot, cleared: false, flags: flagsUsed(r) }, 'leave');
      else if (id === 'lamps') finish('lamps', { solved: false, moves: r.moves }, 'fail');
      else if (id === 'brew') finish('brew', { solved: false, tries: r.rows.length }, 'fail');
      else if (id === 'notes') { stopTimers(); playing = false; finish('notes', { len: r.len - 1 }, String(r.len - 1)); }
      else if (id === 'silver') { stopTimers(); silverLive = false; finish('silver', { score: r.score }, String(r.score)); }
      else if (id === 'pairs') { stopTimers(); pairWait = false; finish('pairs', { solved: false, turns: r.turns }, 'fail'); }
    }
    else if (d.wgo) silverGo();
    else if (d.pc != null) pairPick(Number(d.pc));
    else if (d.gfish) fishClick();
    else if (d.lp != null) press(Number(d.lp));
    else if (d.ig != null) brewAdd(Number(d.ig));
    else if (d.gslot != null) { const r = cfg().games.brew; if (r) { r.guess[Number(d.gslot)] = null; snd('tick'); render(); } }
    else if (d.gbrew) brewGo();
    else if (d.nb != null) noteHit(Number(d.nb));
    else if (d.greplay) { const r = cfg().games.notes; if (r) { r.pos = 0; playTune(); } }
  });
  panel.addEventListener('pointerdown', (e) => { const h = e.target.closest('[data-wh]'); if (h && A.tab() === 'games') { e.preventDefault(); whack(Number(h.dataset.wh)); } });
  panel.addEventListener('contextmenu', (e) => { const c = e.target.closest('[data-sc]'); if (c && A.tab() === 'games') { e.preventDefault(); dig(Number(c.dataset.sc), true); } });
});