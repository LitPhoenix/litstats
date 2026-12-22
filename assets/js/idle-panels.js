/* Lit Mines: the menus. Every hotbar tab but the Game Menu (idle-games.js) lives here, plus crates, raids and prestige.
   Plugs into the page through window.LMParts; A is the app object idle.js builds. */
(window.LMParts = window.LMParts || []).push(function (A) {
  'use strict';
  const { C, D, $, el, esc, fmt, int, cnt, mmss, spr, sprEl, setSpr, oreSpr, itemSpr, itemName, oreById, itemById, skinKey, snd, sfx } = A;
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
  const txt = (e, v) => { if (e && e._t !== v) { e._t = v; e.textContent = v; } };
  const htm = (e, v) => { if (e && e._h !== v) { e._h = v; e.innerHTML = v; } };
  const GENSPR = A.ART.gens;
  const btn = (attrs, label, cls, off) => '<button type="button" class="im-btn' + (cls ? ' ' + cls : '') + '" ' + attrs + (off ? ' disabled' : '') + '>' + label + '</button>';
  const price = (v, can, unit) => '<span class="pr' + (can ? '' : ' no') + '">' + v + (unit ? ' ' + unit : '') + '</span>';
  const tipAttr = (name, lines) => ' data-tip="' + esc('<div class="tt-name">' + name + '</div>' + (lines || []).map((l) => '<div class="tt-line">' + l + '</div>').join('')) + '"';
  const nlen = (n) => { const l = cnt(n).length; return l >= 5 ? ' l5' : l >= 4 ? ' l4' : ''; };
  const slot = (key, n, extra) => '<span class="im-slot"' + (extra || '') + '>' + spr(key, 2) + (n != null ? '<span class="n' + nlen(n) + '">' + cnt(n) + '</span>' : '') + '</span>';
  const bar = (p) => '<span class="im-bar"><i style="width:' + (Math.max(0, Math.min(1, p)) * 100).toFixed(1) + '%"></i></span>';
  const setBar = (b, p) => { const w = (Math.max(0, Math.min(1, p)) * 100).toFixed(1) + '%'; const i = b && b.firstChild; if (i && i._w !== w) { i._w = w; i.style.width = w; } };
  const cfg = () => A.cfg;
  const panel = A.panel;
  const rebuild = () => A.showTab(A.tab());
  A.ui = { btn, price, tipAttr, slot, bar, setBar, txt, htm, rebuild };

  /* ---------- the Minecraft tooltip: any element with data-tip ---------- */
  const tip = el('div', 'mc-tooltip im-tip'); tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  const tipOn = () => tip.classList.contains('show');
  const hideTip = () => tip.classList.remove('show');
  function showTip(t, x, y) { tip.innerHTML = t.dataset.tip; tip.classList.add('show'); moveTip(x, y); }
  function moveTip(x, y) {
    const w = tip.offsetWidth, h = tip.offsetHeight, X = x + 14 + w > innerWidth ? x - w - 10 : x + 14, Y = Math.max(4, Math.min(innerHeight - h - 4, y - 18));
    tip.style.transform = 'translate(' + Math.round(X) + 'px,' + Math.round(Y) + 'px)';
  }
  document.addEventListener('pointerover', (e) => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t && e.pointerType === 'mouse') showTip(t, e.clientX, e.clientY); else if (!t) hideTip(); });
  document.addEventListener('pointermove', (e) => { if (tipOn()) moveTip(e.clientX, e.clientY); }, { passive: true });
  document.addEventListener('focusin', (e) => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t && t.matches(':focus-visible')) { const r = t.getBoundingClientRect(); showTip(t, r.right, r.top + 18); } else hideTip(); });
  document.addEventListener('pointerdown', hideTip, true);
  A.hideTip = hideTip;

  /* =================== 1. Mine: generators, sockets, the buy queue =================== */
  let gref = [], qPick = { gen: 0, to: 25 };
  const TARGETS = [10, 25, 50, 100, 150, 200, 250, 300];
  const unlocked = (s, i) => i === 0 || s.gens[i] > 0 || s.gens[i - 1] > 0 || s.ore >= D.GENS[i].cost * 0.2;
  function qtyBar() {
    const qs = [['1', 1], ['10', 10], ['100', 100], ['Max', -1]];
    return '<div class="im-qty" role="group" aria-label="Buy amount">' + qs.map(([l, v]) => {
      const lock = !A.perk('pBulk') && (v === 100 || v === -1);
      return '<button type="button" data-qty="' + v + '" class="im-btn sm' + (cfg().qty === v && !lock ? ' on' : '') + (lock ? ' lock' : '') + '"' + (lock ? tipAttr('x' + l, ['<span class="c-gold">Supporter perk</span>']) : '') + '>x' + l + '</button>';
    }).join('') + '</div>';
  }
  function queueBox() {
    const s = A.S, q = cfg().buyQ;
    if (!A.member) return '<p class="im-note">Supporters can queue a generator: it buys one every 30 seconds while this tab is open, up to the count you set.</p>';
    if (!A.perk('pQueue')) return '';
    if (q && D.GENS[q.gen]) return '<div class="im-qbox">' + slot(GENSPR[q.gen]) + '<div class="im-mid"><div class="im-nm">Buy queue</div><div class="im-ds" id="im-qd"></div></div>' + btn('data-qstop="1"', 'Stop') + '</div>';
    const own = D.GENS.map((g, i) => i).filter((i) => unlocked(s, i));
    if (!own.includes(qPick.gen)) qPick.gen = own[own.length - 1] || 0;
    return '<div class="im-qbox">' + slot(GENSPR[qPick.gen]) + '<div class="im-mid"><div class="im-nm">Buy queue</div><div class="im-ds">One every 30 seconds, tab open only.</div></div>' +
      btn('data-qgen="1"', esc(D.GENS[qPick.gen].name), 'cyc') + btn('data-qto="1"', 'Up to ' + qPick.to, 'cyc') + btn('data-qgo="1"', 'Start') + '</div>';
  }
  const mine = {
    build(p) {
      p.innerHTML = qtyBar() + '<div id="im-qb">' + queueBox() + '</div><div class="im-list" id="im-gl"></div>' +
        '<p class="im-note">The slot beside the buy button is a socket. Put a stack of ore in it: the ore a generator loves triples it, any other ore adds a little. Its description gives the clue. Sockets empty when you prestige; what you learn stays.</p>';
      const list = $('#im-gl', p);
      gref = D.GENS.map((g, i) => {
        const row = el('div', 'im-row gen');
        const sl = el('span', 'im-slot'); sl.appendChild(sprEl(GENSPR[i], 2)); const cnt = el('span', 'n'); sl.appendChild(cnt);
        const mid = el('div', 'im-mid', '<div class="im-nm"></div><div class="im-ds"></div>');
        const sock = el('button', 'im-slot im-sock'); sock.type = 'button'; sock.dataset.sock = i; const ss = sprEl('missing', 2); sock.appendChild(ss);
        const b = el('button', 'im-btn im-buy'); b.type = 'button'; b.dataset.buy = i; b.innerHTML = '<span class="pr"></span><small></small>';
        row.append(sl, mid, sock, b); list.appendChild(row);
        return { row, sl: sl.firstChild, cnt, nm: mid.firstChild, ds: mid.lastChild, sock, ss, b, pr: b.firstChild, sm: b.lastChild };
      });
      this.upd(true);
    },
    upd() {
      const s = A.S;
      const q = cfg().buyQ; if (q && D.GENS[q.gen]) txt($('#im-qd'), 'Buying ' + D.GENS[q.gen].name + ' until you own ' + q.to + '. You own ' + s.gens[q.gen] + '.');
      D.GENS.forEach((g, i) => {
        const r = gref[i]; if (!r) return;
        const n = s.gens[i], k = A.qtyFor(i), cost = C.genRun(i, n, k), open = unlocked(s, i), can = s.ore >= cost;
        if (r.row._open !== open) { r.row._open = open; r.row.classList.toggle('off', !open); r.b.disabled = !open; setSpr(r.sl, open ? GENSPR[i] : 'i_q'); }
        txt(r.cnt, n ? cnt(n) : ''); r.cnt.className = 'n' + nlen(n);
        txt(r.nm, open ? g.name : '???');
        const rt = C.genRate(s, i) * C.allMult(s) * C.setBonus(s);
        htm(r.ds, open ? (n ? '<span class="c-w">' + fmt(rt) + '/s</span> ' : '') + esc(g.flavor) : 'Own a ' + esc(D.GENS[i - 1].name) + ' first.');
        htm(r.pr, fmt(cost)); if (r.pr._can !== can) { r.pr._can = can; r.pr.classList.toggle('no', !can); }
        txt(r.sm, k > 1 ? 'Buy ' + k : 'Buy');
        const id = s.sock[i];
        setSpr(r.ss, id ? oreSpr(id) : 'missing'); r.ss.style.visibility = id ? '' : 'hidden';
        r.sock.disabled = !n; r.sock.classList.toggle('match', !!id && (g.fav === id || id === 'bedrock'));
        const t = !n ? 'Own one to use its socket.' : id ? oreById[id].name + ' socketed (x' + (Math.round(C.sockMul(s, i) * 100) / 100) + '). Click to change.' : 'Empty socket. Click to put ore in.';
        if (r.sock._t !== t) { r.sock._t = t; r.sock.dataset.tip = '<div class="tt-name">Socket</div><div class="tt-line">' + esc(t) + '</div>'; r.sock.setAttribute('aria-label', t); }
      });
    },
  };
  function openSock(i) {
    const s = A.S, g = D.GENS[i];
    // every ore that fits a socket in this realm and below; the ones you cannot pay for yet are greyed out
    const ids = Object.keys(D.SOCK.cost).filter((id) => oreById[id] && (num(oreById[id].tier) <= C.tierOf(s) || num(s.inv[id]) > 0));
    let h = '<div class="im-modal mc-screen" role="dialog" aria-modal="true" aria-label="Socket"><h2>' + esc(g.name) + ': socket</h2><p class="im-ds">' + esc(g.flavor) + '</p><div class="im-inv">';
    ids.forEach((id) => {
      const have = num(s.inv[id]), need = D.SOCK.cost[id], can = have >= need && s.sock[i] !== id, key = i + ':' + id;
      const known = s.known.includes(key), tried = s.tried.includes(key);
      h += '<button type="button" class="im-slot' + (known ? ' match' : tried ? ' tried' : '') + (can ? ' can' : s.sock[i] === id ? ' on' : ' no') + '" data-sk="' + id + '"' + (can ? '' : ' disabled') +
        tipAttr(esc(oreById[id].name), [s.sock[i] === id ? '<span class="c-g">In the socket now.</span>' : have >= need ? '<span class="c-g">Costs ' + need + ', you have ' + int(have) + '.</span>' : '<span class="c-r">Needs ' + need + ', you have ' + int(have) + '.</span>', known ? '<span class="c-g">A perfect fit.</span>' : tried ? '<span class="c-7">Tried here before.</span>' : '']) + '>' + spr(oreSpr(id), 2) + '<span class="n">' + need + '</span></button>';
    });
    if (!ids.length) h += '<p class="im-note">Mine some ore first.</p>';
    h += '</div><p class="im-note">The stack is used up. Bright slots you can afford; grey ones need more ore. A perfect fit shows a green slot next time.</p><div class="im-acts">' + btn('id="m-x"', 'Done') + '</div></div>';
    A.openLayer(h);
    A.layer.querySelectorAll('[data-sk]').forEach((b) => { b.onclick = () => {
      const id = b.dataset.sk, r = C.socket(A.S, i, id); if (!r) { snd('error'); return; }
      A.closeLayer(); A.hideTip(); snd(r.match ? 'j1' : 'latch');
      A.toast(r.match ? 'A perfect fit! ' + esc(g.name) + ' now makes x' + (Math.round(r.mul * 100) / 100) + '.' : 'It fits. A little better.', r.match ? 'ach' : '', oreSpr(id));
      A.newAch(); A.dirty('sock'); mine.upd(); A.paint();
    }; });
    $('#m-x').onclick = A.closeLayer;
  }

  /* =================== 2. Upgrades and synergies =================== */
  let upSig = '', uref = [];
  // one list for build and upd, cheapest first: two different orders never match, and the tab would rebuild itself forever
  const availUps = (s) => D.UPS.filter((u) => C.upAvailable(s, u)).sort((x, y) => x.cost - y.cost);
  const ups = {
    build(p) {
      const s = A.S;
      const avail = availUps(s);
      const next = D.UPS.filter((u) => !s.ups.includes(u.id) && !C.upAvailable(s, u) && (u.gen === 0 || s.gens[u.gen] > 0 || s.gens[u.gen - 1] > 0)).sort((a, b) => a.cost - b.cost).slice(0, 4);
      upSig = avail.map((u) => u.id).join();
      let h = '<div class="im-list">';
      if (!avail.length) h += '<p class="im-note">Nothing to buy yet. Upgrades open as you own more generators.</p>';
      avail.forEach((u) => { h += '<div class="im-row">' + slot(GENSPR[u.gen]) + '<div class="im-mid"><div class="im-nm">' + esc(u.name) + '</div><div class="im-ds">' + esc(u.desc) + '</div></div>' + btn('data-up="' + u.id + '"', '<span class="pr" data-c="' + u.cost + '"></span><small>Buy</small>', 'im-buy') + '</div>'; });
      next.forEach((u) => { h += '<div class="im-row off">' + slot(GENSPR[u.gen]) + '<div class="im-mid"><div class="im-nm">' + esc(u.name) + '</div><div class="im-ds">Own ' + u.need + ' ' + esc(D.GENS[u.gen].name) + ' to unlock. You have ' + s.gens[u.gen] + '.</div></div></div>'; });
      h += '</div><div class="im-h">Synergies</div><div class="im-list" id="im-syl"></div>';
      p.innerHTML = h;
      uref = Array.from(p.querySelectorAll('[data-up]')).map((b) => ({ b, pr: b.firstChild, cost: Number(b.firstChild.dataset.c) }));
      this.upd(true);
    },
    upd() {
      const s = A.S;
      if (availUps(s).map((u) => u.id).join() !== upSig) { const t = panel.scrollTop; rebuild(); panel.scrollTop = t; return; }
      uref.forEach((r) => { const can = s.ore >= r.cost; htm(r.pr, fmt(r.cost)); if (r.pr._can !== can) { r.pr._can = can; r.pr.classList.toggle('no', !can); } });
      htm($('#im-syl'), D.SYN.map((y) => {
        const lit = s.gens[y.src] > 0 && s.gens[y.dst] > 0, seen = s.gens[y.src] > 0 || s.gens[y.dst] > 0;
        return '<div class="im-row' + (lit ? '' : ' off') + '">' + slot(GENSPR[y.dst]) + '<div class="im-mid"><div class="im-nm">' + (seen ? esc(y.name) : '???') + (lit ? ' <span class="c-g">+' + Math.round(y.per * s.gens[y.src] * 1000) / 10 + '%</span>' : '') + '</div><div class="im-ds">' +
          (seen ? esc(y.hint) + ' Every ' + esc(D.GENS[y.src].name) + ' adds ' + Math.round(y.per * 1000) / 10 + '% to ' + esc(D.GENS[y.dst].name) + '.' : 'Own more generators to find out.') + '</div></div></div>';
      }).join(''));
    },
    dot: () => D.UPS.some((u) => C.upAvailable(A.S, u) && A.S.ore >= u.cost),
  };

  /* =================== 3. Workshop =================== */
  const work = {
    subs: [['forge', 'Forge'], ['craft', 'Crafting'], ['furnace', 'Furnace'], ['chest', 'Chest'], ['ench', 'Enchanting'], ['relics', 'Relics']],
    sub: 'forge',
    build(p) { WS[this.sub].build(p); },
    upd(f) { if (WS[this.sub].upd) WS[this.sub].upd(f); },
    dot: () => C.forgeReady(A.S),
  };
  const WS = {};
  WS.relics = { build(p) { if (A.relics) A.relics.build(p); }, upd(f) { if (A.relics) A.relics.upd(f); } }; // idle-adventure.js
  /* forge */
  WS.forge = {
    build(p) {
      const s = A.S, cur = D.FORGE[s.pk | 0], nx = C.forgeNext(s);
      let h = '<div class="im-forge"><span class="im-slot big">' + spr('fk_' + cur.id, 3) + '</span><div class="im-mid"><div class="im-nm">' + esc(cur.name) + '</div><div class="im-ds">Breaking power <span class="c-w" id="im-bpv"></span>. Click value x' + cur.click + '. ' + esc(cur.tip) + '</div></div></div>';
      if (nx) {
        h += '<div class="im-h">Next: ' + esc(nx.name) + '</div><div class="im-forge"><span class="im-slot big">' + spr('fk_' + nx.id, 3) + '</span><div class="im-mid"><div class="im-ds">Breaking power ' + nx.bp + ', click value x' + nx.click + '. ' + esc(nx.tip) + '</div><div class="im-costs" id="im-fc"></div></div></div>' +
          '<div class="im-acts">' + btn('id="im-forgebtn"', 'Forge it') + '</div>';
      } else h += '<p class="im-note">The best drill there is. The stone is scared of you.</p>';
      h += '<p class="im-note">Harder ores take more swings; more breaking power, fewer swings. Bedrock needs a Netherite pickaxe or better, and it sinks after a few seconds.</p>' +
        '<div class="im-h">Trade down</div><p class="im-note">Short of one ore and sitting on a pile of a pricier one? Trade it down. It always costs more than it gives.</p><div class="im-list" id="im-down"></div>';
      p.innerHTML = h; this.upd(true);
    },
    upd() {
      const s = A.S, nx = C.forgeNext(s);
      txt($('#im-bpv'), String(Math.round(C.bp(s) * 100) / 100));
      // for every ore you could make, the trade you can do the most times
      const best = {};
      D.RECIPES.forEach((r) => {
        if (r.station !== 'down') return;
        const from = Object.keys(r.in)[0], to = Object.keys(r.out)[0], times = Math.floor(num(s.inv[from]) / r.in[from]);
        if (times > 0 && (!best[to] || times > best[to].times)) best[to] = { r, from, to, times };
      });
      const rows = D.ORES.filter((o) => best[o.id]).map((o) => { const b = best[o.id], k = b.r.in[b.from];
        return '<div class="im-row">' + slot(oreSpr(o.id)) + '<div class="im-mid"><div class="im-nm">' + esc(o.name) + '</div><div class="im-ds">' + k + ' ' + esc(oreById[b.from].name) + ' each. You can make ' + int(b.times) + '.</div></div>' +
          btn('data-down="' + b.r.id + '" data-n="1"', 'Trade', 'sm') + (b.times > 1 ? btn('data-down="' + b.r.id + '" data-n="' + Math.min(b.times, 64) + '"', 'x' + Math.min(b.times, 64), 'sm') : '') + '</div>'; }).join('');
      htm($('#im-down'), rows || '<p class="im-note">Nothing to trade yet.</p>');
      if (!nx) return;
      const realm = C.tierOf(s) >= nx.realm;
      htm($('#im-fc'), Object.keys(nx.cost).map((k) => { const have = num(s.inv[k]), ok = have >= nx.cost[k]; return '<span class="im-cost">' + slot(oreSpr(k), nx.cost[k], tipAttr(esc(oreById[k].name), ['You have ' + int(have) + '.'])) + '<small class="' + (ok ? 'c-g' : 'c-r') + '">' + int(have) + '</small></span>'; }).join('') +
        (realm ? '' : '<p class="im-note c-r">Needs ' + D.PRESTIGE.tiers[nx.realm] + ' (Prestige ' + D.PRESTIGE.tierAt[nx.realm] + ').</p>'));
      const b = $('#im-forgebtn'); if (b) b.disabled = !C.forgeReady(s);
    },
  };
  /* crafting: a 2 by 2 grid, 3 by 3 once you own a Crafting Table */
  let grid = Array(9).fill(null), brush = null, hit = null, hitTok = 0;
  const SMALL = [0, 1, 3, 4];
  const seen = (s, k) => num(s.inv[k]) > 0 || num(s.got[k]) > 0 || num(s.ores[k]) > 0;
  function recRows(rec) { return rec.grid.map((row) => row.split('').map((ch) => (ch === '_' ? null : rec.key[ch]))); }
  function placeRows(rows) {
    const big = num(A.S.inv.crafting_table) > 0;
    if (!big && (rows.length > 2 || rows.some((r) => r.length > 2))) { A.toast('That needs a Crafting Table.'); snd('error'); return; }
    grid = Array(9).fill(null); rows.forEach((r, y) => r.forEach((c, x) => { grid[y * 3 + x] = c; })); snd('tick'); rebuild();
  }
  /* what can go in the crafting grid: every ingredient of a grid recipe (and two that a hidden recipe needs) */
  const GRIDDY = new Set(['golden_apple', 'diamond']);
  D.RECIPES.forEach((r) => { if (r.grid) Object.values(r.key).forEach((k) => GRIDDY.add(k)); });
  /* what does something when held: tools and food the world reacts to */
  const HANDY = new Set(['compass', 'clock']);
  D.ACTS.forEach((a) => { if (a.tool) HANDY.add(a.tool); Object.keys(a.consume || {}).forEach((k) => HANDY.add(k)); });
  D.GAMES.forEach((g) => { if (g.tool) HANDY.add(g.tool); });
  function maxTimes(s, cost) { let m = Infinity; Object.keys(cost).forEach((k) => { m = Math.min(m, Math.floor(num(s.inv[k]) / cost[k])); }); return m === Infinity ? 0 : m; }
  WS.craft = {
    build(p) {
      const s = A.S, big = num(s.inv.crafting_table) > 0, cells = big ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : SMALL;
      if (!big) [2, 5, 6, 7, 8].forEach((k) => { grid[k] = null; });
      let h = '<div class="im-craft"><div class="im-grid3' + (big ? '' : ' small') + '">' + cells.map((k) => '<button type="button" class="im-slot" data-cell="' + k + '" aria-label="Grid cell">' + (grid[k] ? spr(itemSpr(grid[k]), 2) : '') + '</button>').join('') + '</div>' +
        '<span class="im-arrow" aria-hidden="true"></span><button type="button" class="im-slot big" id="im-res" aria-label="Result"></button>' +
        '<div class="im-craft-b">' + btn('data-craft="1"', 'Craft', 'sm') + btn('data-craft="all"', 'Craft all', 'sm') + btn('data-clear="1"', 'Clear', 'sm') + '</div></div>' +
        '<p class="im-note" id="im-cnote">' + (big ? 'Pick an item below, then click the grid. Right click a cell to empty it.' : 'Your 2 by 2 grid. Four planks make a Crafting Table, which opens the 3 by 3 grid.') + '</p>' +
        '<div class="im-h">Your items' + (brush ? ': ' + esc(itemName(brush)) : '') + '</div><div class="im-inv" id="im-pal">';
      const keys = invKeys(s);
      keys.forEach((k) => { const ok = GRIDDY.has(k); h += '<button type="button" class="im-slot' + (brush === k ? ' on' : '') + (ok ? '' : ' no') + '" data-brush="' + k + '"' + (ok ? '' : ' disabled') + tipAttr(esc(itemName(k)), [ok ? 'Click, then click the grid.' : '<span class="c-7">Not used in crafting.</span>']) + '>' + spr(itemSpr(k), 2) + '<span class="n">' + countTxt(s.inv[k]) + '</span></button>'; });
      if (!keys.length) h += '<p class="im-note">Nothing yet. Punch a tree in the village for logs.</p>';
      h += '</div><div class="im-h">Recipe book</div><div class="im-list">';
      const book = D.RECIPES.filter((r) => r.grid && (num(s.made[r.id]) > 0 || Object.values(r.key).some((k) => seen(s, k))));
      book.forEach((r) => { const o = Object.keys(r.out)[0], can = maxTimes(s, C.recCost(r)) > 0 && (big || r.small); h += '<button type="button" class="im-row im-rec ' + (can ? 'can' : 'no') + '" data-rec="' + r.id + '">' + slot(itemSpr(o), r.out[o] > 1 ? r.out[o] : null) + '<span class="im-mid"><span class="im-nm">' + esc(itemName(o)) + '</span><span class="im-ds">' + Object.entries(C.recCost(r)).map(([k, v]) => v + ' ' + esc(itemName(k))).join(', ') + (r.small ? '' : '. Crafting Table.') + '</span></span></button>'; });
      Object.keys(A.found).forEach((id) => { const pay = A.found[id]; if (!pay || !pay.out) return; const o = Object.keys(pay.out)[0]; h += '<button type="button" class="im-row im-rec secret" data-srec="' + id + '">' + slot(itemSpr(o)) + '<span class="im-mid"><span class="im-nm c-lp">' + esc(itemName(o)) + '</span><span class="im-ds">A recipe you found. ' + Object.entries(pay.in || {}).map(([k, v]) => v + ' ' + esc(itemName(k))).join(', ') + '.</span></span></button>'; });
      if (!book.length) h += '<p class="im-note">Recipes show up here once you have held one of their ingredients.</p>';
      p.innerHTML = h + '</div>';
      craftSig = invSig(s); craftResult();
    },
    upd() { if (invSig(A.S) !== craftSig && !dragFill && Date.now() - sigAt > 400) { sigAt = Date.now(); const t = panel.scrollTop; rebuild(); panel.scrollTop = t; return; } paintResult(); },
  };
  const invSig = (s) => D.ITEMS.map((x) => num(s.inv[x.id])).concat(D.ORES.map((o) => num(s.inv[o.id]))).join(',');
  let craftSig = '', chestSig = '', sigAt = 0;
  const countTxt = (n) => cnt(n);
  function invKeys(s) {
    const items = D.ITEMS.map((x) => x.id).filter((k) => num(s.inv[k]) > 0);
    const ores = D.ORES.map((o) => o.id).filter((k) => num(s.inv[k]) > 0);
    return items.concat(ores);
  }
  /** Work out what the grid makes. A shape that is no public recipe is checked against the sealed ones. */
  async function craftResult() {
    hit = null;
    const rec = C.matchRecipe(grid);
    if (rec) { hit = { rec, id: rec.id }; paintResult(); return; }
    paintResult();
    const canon = C.gridCanon(grid); if (!canon) return;
    const tok = ++hitTok, got = await A.event('craft:' + canon);
    if (tok !== hitTok || !got || !got.pay || !got.pay.out) return;
    hit = { rec: got.pay, id: got.id, secret: true };
    cfg().shapes = cfg().shapes || {}; cfg().shapes[got.id] = canon; A.saveCfg();
    paintResult();
  }
  function paintResult() {
    const r = $('#im-res'); if (!r) return;
    const s = A.S;
    if (!hit) { htm(r, ''); r.disabled = true; panel.querySelectorAll('[data-craft]').forEach((b) => { b.disabled = true; }); return; }
    const o = Object.keys(hit.rec.out)[0], st = C.stationFor(hit.rec), cost = C.recCost(hit.rec), k = maxTimes(s, cost), stOk = !st || num(s.inv[st]) > 0;
    htm(r, spr(itemSpr(o), 3) + (hit.rec.out[o] > 1 ? '<span class="n' + nlen(hit.rec.out[o]) + '">' + cnt(hit.rec.out[o]) + '</span>' : ''));
    r.dataset.tip = '<div class="tt-name' + (hit.secret ? ' c-lp' : '') + '">' + esc(itemName(o)) + '</div><div class="tt-line">' + Object.entries(cost).map(([a, b]) => b + ' ' + esc(itemName(a))).join(', ') + '</div>' + (stOk ? '' : '<div class="tt-line c-r">Needs a ' + esc(itemName(st)) + '.</div>') + (k ? '' : '<div class="tt-line c-r">Not enough items.</div>');
    r.disabled = !(k > 0 && stOk); panel.querySelectorAll('[data-craft]').forEach((b) => { b.disabled = r.disabled; });
  }
  function doCraft(all) {
    if (!hit) return;
    const s = A.S, n = C.craft(s, hit.id, all ? 64 : 1, hit.secret ? hit.rec : undefined);
    if (!n) { snd('error'); return; }
    const o = Object.keys(hit.rec.out)[0];
    snd('latch'); A.toast('Crafted ' + n * hit.rec.out[o] + ' ' + esc(itemName(o)) + '.', '', itemSpr(o));
    if (o === 'crafting_table' && n) A.toast('The 3 by 3 grid is open.', 'ach', 'it_crafting_table');
    C.questAdvance(s); A.newAch(); A.dirty('craft');
    grid = Array(9).fill(null); hit = null; // the items leave the grid, like in Minecraft (the recipe book puts them back in one click)
    const t = panel.scrollTop; rebuild(); panel.scrollTop = t;
  }
  /* furnace */
  WS.furnace = {
    build(p) {
      const s = A.S;
      if (!num(s.inv.furnace)) { p.innerHTML = '<div class="im-forge">' + slot('it_furnace') + '<div class="im-mid"><div class="im-nm">No furnace yet</div><div class="im-ds">Craft one: eight stone in a ring, on a Crafting Table.</div></div></div>'; return; }
      let h = '<div class="im-list">';
      D.RECIPES.filter((r) => r.station === 'furnace').forEach((r) => {
        const o = Object.keys(r.out)[0];
        h += '<div class="im-row">' + slot(itemSpr(o), r.out[o]) + '<div class="im-mid"><div class="im-nm">' + esc(itemName(o)) + '</div><div class="im-ds" data-fin="' + r.id + '"></div></div>' + btn('data-smelt="' + r.id + '" data-n="1"', 'Smelt ' + r.out[o], 'sm') + btn('data-smelt="' + r.id + '" data-n="8"', 'Smelt ' + r.out[o] * 8, 'sm') + '</div>';
      });
      p.innerHTML = h + '</div><p class="im-note">The furnace takes ore straight from your chest.</p>'; this.upd();
    },
    upd() {
      const s = A.S;
      panel.querySelectorAll('[data-fin]').forEach((d) => { const r = D.RECIPES.find((x) => x.id === d.dataset.fin); htm(d, Object.entries(r.in).map(([k, v]) => '<span class="' + (num(s.inv[k]) >= v ? '' : 'c-r') + '">' + v + ' ' + esc(itemName(k)) + '</span>').join(' + ') + ' (you have ' + Object.keys(r.in).map((k) => int(s.inv[k])).join(' and ') + ')'); });
      panel.querySelectorAll('[data-smelt]').forEach((b) => {
        // each press makes one batch (r.out ingots); the big button does up to 8 batches and says how many ingots that is
        const r = D.RECIPES.find((x) => x.id === b.dataset.smelt), k = maxTimes(s, r.in), n = Number(b.dataset.n) || 1, o = Object.keys(r.out)[0];
        if (n > 1) { b.disabled = k < 2; txt(b, 'Smelt ' + r.out[o] * Math.min(n, Math.max(2, k))); } else b.disabled = k < 1;
      });
    },
  };
  /* chest */
  WS.chest = {
    build(p) {
      const s = A.S, keys = invKeys(s);
      let h = '<div class="im-forge">' + slot(s.held ? itemSpr(s.held) : skinKey(s.skin)) + '<div class="im-mid"><div class="im-nm">In your hand: ' + (s.held ? esc(itemName(s.held)) : 'your pickaxe') + '</div><div class="im-ds">Click an item to hold it, then click something in the mine. Esc or a right click puts it away. Food and potions: click them again, or click the hand slot, to use them.</div></div>' + (s.held ? btn('data-hold=""', 'Put away', 'sm') : '') + '</div><div class="im-inv">';
      keys.forEach((k) => {
        const it = itemById[k], dur = it && it.dur ? it.dur - (C.toolUses(s, k) % it.dur) : 0;
        h += '<button type="button" class="im-slot' + (s.held === k ? ' on' : '') + (it ? (HANDY.has(k) ? ' use' : '') : ' no') + '" data-hold="' + (it ? k : '') + '"' + tipAttr(esc(itemName(k)), [it ? esc(it.desc) : '<span class="c-7">Ore: it cannot be held. Used by the forge, sockets and the furnace.</span>', dur ? 'Durability ' + dur + ' / ' + it.dur : '', it ? '<span class="c-7">Click to hold</span>' : '']) + '>' + spr(itemSpr(k), 2) + '<span class="n' + nlen(s.inv[k]) + '">' + countTxt(s.inv[k]) + '</span>' + (dur && dur < it.dur ? '<span class="im-dur"><i style="width:' + Math.round(dur / it.dur * 100) + '%"></i></span>' : '') + '</button>';
      });
      chestSig = invSig(s); p.innerHTML = h + '</div>' + (keys.length ? '' : '<p class="im-note">Empty. Mine some ore.</p>');
    },
    upd() { const s = A.S; if (invSig(s) !== chestSig && Date.now() - sigAt > 400) { sigAt = Date.now(); const t = panel.scrollTop; this.build(panel); panel.scrollTop = t; } },
  };
  /* enchanting */
  WS.ench = {
    build(p) {
      let h = '<div class="im-list">';
      D.ENCH.forEach((e) => { h += '<div class="im-row">' + slot('i_book') + '<div class="im-mid"><div class="im-nm"><span class="c-lp">' + esc(e.name) + '</span> <span data-el="' + e.id + '"></span></div><div class="im-ds">' + esc(e.desc) + '</div></div>' + btn('data-ench="' + e.id + '"', '<span class="pr" data-ec="' + e.id + '"></span><small>Dust</small>', 'im-buy') + '</div>'; });
      p.innerHTML = h + '</div><p class="im-note">Mystery Dust comes from crates, Jerry, raids, games and duplicates. You have <span class="c-lp" id="im-dustn"></span>.</p>'; this.upd();
    },
    upd() {
      const s = A.S;
      txt($('#im-dustn'), int(s.dust));
      D.ENCH.forEach((e) => {
        const lv = C.levelOf(s, e.id), max = lv >= e.max, c = C.enchCost(e, lv);
        txt(panel.querySelector('[data-el="' + e.id + '"]'), lv ? String(lv) + ' / ' + e.max : '');
        const pr = panel.querySelector('[data-ec="' + e.id + '"]'); htm(pr, max ? 'Max' : int(c)); if (pr) pr.classList.toggle('no', !max && s.dust < c);
        const b = panel.querySelector('[data-ench="' + e.id + '"]'); if (b) b.disabled = max;
      });
    },
  };
  /* looks: skins, trails, the charm collection, supporter helpers */
  WS.looks = {
    build(p) {
      const s = A.S, m = A.member;
      let h = '<div class="im-h">Pickaxe skin</div><div class="im-inv">';
      D.SKINS.forEach((k) => { const own = s.skins.includes(k.id) || (k.member && m); h += '<button type="button" class="im-slot' + (s.skin === k.id ? ' on' : '') + (own ? '' : ' lock') + '" data-skin="' + k.id + '"' + (own ? '' : ' disabled') + tipAttr(esc(k.id === 'default' ? 'Your forged pickaxe' : k.name), [own ? 'Click to wear it.' : k.member ? '<span class="c-gold">Supporter skin</span>' : 'Found in crates.']) + '>' + (own ? spr(k.id === 'default' ? 'fk_' + D.FORGE[s.pk | 0].id : 'pick_' + k.id, 2) : spr('i_q', 2)) + '</button>'; });
      h += '</div><div class="im-h">Trail</div><div class="im-qty">';
      D.TRAILS.forEach((t) => { const own = t.free || m; h += btn('data-trail="' + t.id + '"', esc(t.name), 'sm' + (s.trail === t.id ? ' on' : '') + (own ? '' : ' lock'), !own); });
      h += '</div><div class="im-h">Charms ' + s.charms.length + ' / ' + D.CHARMS.length + '</div><div class="im-inv">';
      D.CHARMS.forEach((c) => { const own = s.charms.includes(c.id); h += '<span class="im-slot' + (own ? '' : ' lock') + '"' + tipAttr(own ? esc(c.name) : '???', [own ? esc(c.desc) : 'Somewhere in a crate.', '<span class="c-7">' + (c.w >= 14 ? 'Common' : c.w >= 6 ? 'Uncommon' : c.w >= 2 ? 'Rare' : 'Very rare') + '</span>']) + '>' + spr(own ? 'i_charm' : 'i_q', 2) + '</span>'; });
      // what the charms you own add up to, and how often a crate drops with everything counted
      const tot = { all: 1, click: 1, crate: 1, off: 1 };
      s.charms.forEach((id) => { const c = D.CHARMS.find((x) => x.id === id); if (c) Object.keys(tot).forEach((k) => { if (c[k]) tot[k] *= c[k]; }); });
      const pc = (x) => '+' + Math.round((x - 1) * 100) + '%', every = Math.max(1, Math.round(1 / Math.max(1e-9, C.crateChance(s))));
      h += '</div><p class="im-note">' + (s.charms.length ? 'Your charms together: <span class="c-g">' + pc(tot.all) + '</span> income, <span class="c-g">' + pc(tot.click) + '</span> click value, <span class="c-g">' + pc(tot.crate) +
        '</span> crate chance, <span class="c-g">' + pc(tot.off) + '</span> offline income.' : 'No charms yet: they come from crates.') + ' With everything counted, a crate drops about once every ' + A.int(every) + ' blocks. A charm you already own turns into dust.</p>' + perksHTML(m);
      p.innerHTML = h;
    },
  };
  const toggle = (k, label, ok) => btn('data-tog="' + k + '"', label + ': ' + (cfg()[k] ? 'ON' : 'OFF'), 'sm' + (cfg()[k] ? ' on' : ''), !ok);
  /* Supporter perks: every one can be switched off. Perks are on unless switched off (data-perk); the helpers and
     skipping reels are off until switched on (data-tog). Free players see the list locked, with what each one does. */
  const PERKS = [
    ['pOpenAll', 'Open all crates', 'Every crate at once, no wait. Without it: ' + A.R.crateBatch + ' at a time, a batch a minute.'],
    ['skipReel', 'Skip crate reels', 'Crates show what they gave at once. Without it the reel plays; you can still click it to the end.', true],
    ['autoOpen', 'Open crates by themselves', 'One every two seconds while the tab is open.', true],
    ['autoRaid', 'Repeat raids', 'Collects a raid that is back and sends the same one again.', true],
    ['autoPrestige', 'Auto prestige', 'Prestiges when the next one pays the token count you pick.', true],
    ['pQueue', 'Buy queue', 'Buys one of a generator every 30 seconds, up to the count you set.'],
    ['pBulk', 'Buys of 100 and Max', 'The x100 and xMax buttons on the Mine tab.'],
    ['pOff', 'Longer offline time', Math.round(A.R.offlineCapMember / 3600) + ' hours instead of ' + Math.round(A.R.offlineCap / 3600) + ', +' + Math.round((A.R.memberOffline - 1) * 100) + '% offline income, and prestige shop hours count in full.'],
    ['pBadge', 'Board badge', 'The supporter mark next to your name on the Leaderboard.'],
    ['pAlerts', 'Tab alerts', 'The tab title tells you when a raid is back or a daily reward waits, while you are in another tab.'],
    ['dailyKeep', 'Streak saver', 'Your daily streak survives one missed day.'],
  ];
  function perksHTML(m) {
    let h = '<div class="im-h">Supporter perks' + (m ? '' : ' (supporters)') + '</div><div class="im-perks">';
    PERKS.forEach(([k, name, what, optIn]) => {
      const on = optIn ? !!cfg()[k] : cfg()[k] !== false;
      const b = btn(optIn ? 'data-tog="' + k + '"' : 'data-perk="' + k + '"', on && m ? 'ON' : 'OFF', 'sm' + (on && m ? ' on' : ''), !m);
      h += '<div class="im-perk' + (m ? '' : ' lock') + '">' + b + '<div><div class="im-nm">' + esc(name) + '</div><div class="im-ds">' + esc(what) + '</div></div></div>';
      if (k === 'autoPrestige' && m && cfg().autoPrestige) h += '<div class="im-perk sub">' + btn('data-ptarget="1"', 'At ' + cfg().target + ' tokens', 'sm cyc') + '<div class="im-ds">Click to change the count.</div></div>';
    });
    return h + '</div><p class="im-note">Helpers never touch the forge, sockets, crafting or games. ' + (m ? 'Thank you for supporting LitStats.' : '<a href="supporter">Supporter page</a>') + '</p>';
  }

  /* =================== 5. Journal: missions, lore, the depth map =================== */
  const SHOWQ = { q_tools: () => true, q_wool: (s) => s.qd.includes('q_tools'), q_fish: (s) => C.markReached(s, 'lake'), q_sign: (s) => C.markReached(s, 'dungeon'), q_jerry: (s) => s.jerry >= 5, q_deep: (s) => C.markReached(s, 'city'),
    q_pest: (s) => s.pres >= 1 && C.markReached(s, 'dungeon'), q_ruin: (s) => s.pres >= 2 && C.markReached(s, 'ruin'), q_dig: (s) => s.pres >= 1 && s.qd.includes('q_tools') && num(s.g.shaft && s.g.shaft.b) >= 3,
    q_collect: (s) => s.qd.length >= 3, q_piglin: (s) => C.markReached(s, 'fortress'), q_ship: (s) => C.markReached(s, 'endship'), q_hush: (s) => C.markReached(s, 'shrieker') };
  const qVisible = (s, q) => num(s.q[q.id]) > 0 || s.qd.includes(q.id) || (SHOWQ[q.id] ? SHOWQ[q.id](s) : false);
  function stepProg(s, st) {
    if (st.t === 'made') return [num(s.made[st.id]), st.n];
    if (st.t === 'act') return [num(s.uses[st.id]), st.n];
    if (st.t === 'stat') return [C.stat(s, st.id), st.n];
    if (st.t === 'game') return [num(s.g[st.id] && s.g[st.id].b), st.n];
    if (st.t === 'give') return [num(s.inv[st.item]), st.n];
    if (st.t === 'mark') { const m = D.MARKS.find((x) => x.id === st.id); return [Math.min(s.breaks, m.at), m.at]; }
    return null;
  }
  const journal = {
    subs: [['quests', 'Missions'], ['adv', 'Adventures'], ['lore', 'Lore'], ['map', 'Depth map']],
    sub: 'quests',
    build(p) { JR[this.sub](p); },
    upd(f) { if (this.sub === 'quests') { const sig = qSig(); if (sig !== jSig || f) { const t = panel.scrollTop; JR.quests(panel); panel.scrollTop = t; } } else if (this.sub === 'map') { const sig = A.S.breaks; if (sig !== jSig) JR.map(panel); } else if (this.sub === 'adv' && A.adv) A.adv.upd(f); },
    /* the dot on the Journal tab, and the same dot on the page inside it where the claim waits */
    subDot(k) { return k === 'adv' ? !!(A.adv && A.adv.ready()) : k === 'quests' ? questDot() : false; },
    dot() { return this.subDot('adv') || this.subDot('quests'); },
  };
  const questDot = () => D.QUESTS.some((q) => { const s = A.S, i = num(s.q[q.id]); return !s.qd.includes(q.id) && qVisible(s, q) && (i >= q.steps.length || (q.steps[i].t === 'give' && num(s.inv[q.steps[i].item]) >= q.steps[i].n)); });
  let jSig = '';
  const qSig = () => { const s = A.S; return D.QUESTS.map((q) => { const i = num(s.q[q.id]), st = q.steps[i], pg = st ? stepProg(s, st) : null; return i + ':' + (pg ? Math.min(pg[0], pg[1]) : '') + (s.qd.includes(q.id) ? 'd' : '') + (qVisible(s, q) ? 'v' : ''); }).join('|'); };
  const JR = {
    adv(p) { if (A.adv) A.adv.build(p); }, // idle-adventure.js
    quests(p) {
      const s = A.S; jSig = qSig();
      let h = '';
      D.QUESTS.filter((q) => qVisible(s, q)).forEach((q) => {
        const i = num(s.q[q.id]), done = s.qd.includes(q.id), ready = !done && i >= q.steps.length;
        h += '<div class="im-quest' + (done ? ' done' : '') + '" data-q="' + q.id + '"><div class="im-nm">' + esc(q.name) + ' <span class="c-7">from ' + esc(q.giver) + '</span></div><ol>';
        q.steps.forEach((st, k) => {
          if (k > i) { h += '<li class="later">...</li>'; return; }
          const pg = k === i && !done ? stepProg(s, st) : null;
          h += '<li class="' + (k < i || done ? 'ok' : 'now') + (st.t === 'secret' ? ' secret' : '') + '">' + esc(st.txt) + (pg ? ' <span class="c-7">' + int(Math.min(pg[0], pg[1])) + ' / ' + int(pg[1]) + '</span>' : '') +
            (k === i && !done && st.t === 'give' ? ' ' + btn('data-give="' + q.id + '"', 'Hand over', 'sm', num(s.inv[st.item]) < st.n) : '') + '</li>';
        });
        h += '</ol>' + (ready ? btn('data-claim="' + q.id + '"', 'Claim the reward') : '') + (done ? '<div class="im-ds c-g">Done.</div>' : '') + '</div>';
      });
      p.innerHTML = h || '<p class="im-note">No missions yet.</p>';
    },
    lore(p) {
      const s = A.S;
      let h = '<p class="im-note">' + s.lore.length + ' of ' + D.LORE.length + ' pages found.</p><div class="im-list">';
      D.LORE.forEach((l) => { const ok = s.lore.includes(l.id); h += ok ? '<button type="button" class="im-row im-rec" data-lore="' + l.id + '">' + slot('it_page') + '<span class="im-mid"><span class="im-nm">' + esc(l.title) + '</span><span class="im-ds">' + esc(l.text.slice(0, 64)) + '...</span></span></button>' : '<div class="im-row off">' + slot('i_q') + '<div class="im-mid"><div class="im-nm">???</div></div></div>'; });
      p.innerHTML = h + '</div>';
    },
    map(p) {
      const s = A.S; jSig = s.breaks;
      let h = '<p class="im-note">Depth: ' + int(s.breaks) + ' blocks dug.</p><div class="im-list">';
      D.MARKS.slice().sort((a, b) => (a.tier || 0) - (b.tier || 0) || a.at - b.at).forEach((m) => {
        const ok = C.markReached(s, m.id), deep = s.breaks >= m.at, enc = D.ACTS.find((a) => a.mark === m.id && a.once), seen = enc && num(s.uses[enc.id]) > 0;
        const rep = D.ACTS.find((a) => a.target === m.id && !a.once), realm = m.tier ? D.PRESTIGE.tiers[m.tier] : '';
        h += '<div class="im-row' + (ok ? '' : ' off') + '">' + slot(ok ? 'mk_' + m.id : 'i_q') + '<div class="im-mid"><div class="im-nm">' + (ok ? esc(m.name) : '???') + ' <span class="c-7">' + int(m.at) + ' blocks</span></div><div class="im-ds">' +
          (ok ? esc(m.desc) + (enc ? (seen ? ' <span class="c-g">Explored.</span>' : ' <span class="c-y">Click it in the wall.</span>') : '') + (rep && seen ? ' <span class="c-7">' + esc(rep.name) + ': click it' + (rep.consume ? ' holding ' + Object.keys(rep.consume).map((k) => rep.consume[k] + ' ' + esc(itemName(k))).join(', ') : '') + '.</span>' : '')
            : (deep ? '' : int(m.at - s.breaks) + ' more blocks. ') + (realm ? '<span class="c-gold">Only in ' + esc(realm) + ' (Prestige ' + D.PRESTIGE.tierAt[m.tier] + ').</span>' : '') + (s.held === 'compass' ? ' The needle points down.' : '')) + '</div>' + (ok || deep ? '' : bar(s.breaks / m.at)) + '</div></div>';
      });
      p.innerHTML = h + '</div>';
    },
  };
  A.lorePage = (id) => {
    const s = A.S, list = D.LORE.filter((l) => s.lore.includes(l.id)), k = list.findIndex((l) => l.id === id); if (k < 0) return;
    const l = list[k];
    A.openLayer('<div class="im-modal im-book" role="dialog" aria-modal="true" aria-label="' + esc(l.title) + '"><div class="im-page"><h2>' + esc(l.title) + '</h2><p>' + esc(l.text) + '</p><div class="im-pg">Page ' + (k + 1) + ' of ' + list.length + '</div></div><div class="im-acts">' +
      btn('id="b-prev"', 'Back', 'sm', k === 0) + btn('id="b-done"', 'Done', 'sm') + btn('id="b-next"', 'Next', 'sm', k >= list.length - 1) + '</div></div>');
    sfx('page'); snd('book');
    $('#b-done').onclick = A.closeLayer; $('#b-prev').onclick = () => A.lorePage(list[k - 1].id); $('#b-next').onclick = () => A.lorePage(list[k + 1].id);
  };

  /* =================== 6. Raids =================== */
  const RAIDSPR = { dungeon: 'chest', stronghold: 'creeper', rush: 'bed', dragon: 'ore_dragon' };
  let rref = [];
  const raid = {
    build(p) {
      p.innerHTML = '<p class="im-note">Send the crew out and go do something else. They come back with ore, dust, crates and ores from your realm (the rare ones turn up more than in the wall). One raid at a time; the clock runs while you are away, so start a long one before you leave.</p><div class="im-list" id="im-rl"></div>' +
        (A.member ? '<div class="im-qty">' + toggle('autoRaid', 'Repeat raids', true) + '</div>' : '');
      const list = $('#im-rl', p);
      rref = D.EXPS.map((x) => {
        const row = el('div', 'im-row'); row.innerHTML = slot(RAIDSPR[x.id] || 'chest');
        const mid = el('div', 'im-mid', '<div class="im-nm">' + esc(x.name) + '</div><div class="im-ds"></div>');
        const b = el('button', 'im-btn im-buy'); b.type = 'button'; b.dataset.raid = x.id; b.innerHTML = '<span class="pr"></span><small></small>';
        row.append(mid, b); list.appendChild(row);
        return { x, d: mid.lastChild, b, c: b.firstChild, sm: b.lastChild };
      });
      this.upd();
    },
    upd() {
      const s = A.S, r0 = C.rate(s);
      rref.forEach((r) => {
        const x = r.x;
        const p = Math.min(0.95, x.p + (s.karma.includes('k_raid2') ? 0.15 : 0)), mins = C.expMins(s, x);
        htm(r.d, Math.round(p * 100) + '% to win. Win: about <span class="c-w">' + fmt(r0 * x.mins * 60 * x.win) + '</span> ore, ' + x.dust + ' dust, ' + x.ores + ' ores' + (x.crates ? ' and ' + (x.crates > 1 ? x.crates + ' crates' : 'a crate') : '') + '. Lose: about ' + fmt(r0 * x.mins * 60 * x.lose) + ' ore, ' + Math.ceil(x.dust / 4) + ' dust, ' + Math.floor(x.ores / 3) + (Math.floor(x.ores / 3) === 1 ? ' ore' : ' ores') + '. Takes ' + (mins >= 60 ? Math.round(mins / 6) / 10 + ' hours' : Math.round(mins) + ' minutes') + '. Won ' + num(s.xw[x.id]) + ' times.');
        let label = 'Send', sub = 'Go', off = false;
        if (!s.exp && num(s.pres) < num(x.pres)) { label = 'Locked'; sub = 'Prestige ' + x.pres; off = true; }
        else if (s.exp && s.exp.id !== x.id) { label = 'Busy'; sub = 'one at a time'; off = true; }
        else if (s.exp && A.raidReady()) { label = 'Collect'; sub = 'they are back'; }
        else if (s.exp) { label = mmss(C.expReadyAt(s) - A.srvNow()); sub = 'out raiding'; off = true; }
        txt(r.c, label); txt(r.sm, sub); r.b.disabled = off;
      });
    },
    dot: () => A.raidReady(),
  };
  let raidBusy = false;
  /* the raid and prestige helpers answer true (done), false (failed) or null (busy, nothing tried); quiet skips the
     warning, so the supporter helpers can retry slowly without repeating it */
  A.raidSend = async (id, quiet) => {
    const s = A.S; if (s.exp || raidBusy) return null;
    raidBusy = true;
    try {
      if (A.mode === 'synced') { const r = await A.send('xstart', { id }, true); if (!r || !r.ok) { if (!quiet) A.toast('Could not send the crew out.', 'warn'); return false; } }
      else if (!C.expStart(s, id, A.srvNow())) return false;
      cfg().lastRaid = id; A.saveCfg(); sfx('portal'); A.toast('The crew heads out.', '', RAIDSPR[id]); A.dirty('raid');
      return true;
    } finally { raidBusy = false; if (A.tab() === 'raid') raid.upd(); }
  };
  A.raidCollect = async (quiet) => {
    if (!A.S.exp || raidBusy) return null;
    raidBusy = true; let res;
    try {
      if (A.mode === 'synced') { const r = await A.send('xclaim', {}, true); if (!r) { if (!quiet) A.toast('Could not reach the crew.', 'warn'); return false; } res = r.raid; }
      else { res = C.expClaim(A.S, A.srvNow()); A.dirty('raid'); }
    } finally { raidBusy = false; }
    if (!res || res.wait) { if (res && res.wait && !quiet) A.toast('The crew is not back yet.'); return false; }
    if (res.win) { A.banner('RAID WON +' + fmt(res.ore), '#55ffff'); snd('j2'); A.flash('#55ffff'); A.shake(); }
    else { A.banner('Raid lost. +' + fmt(res.ore), '#aaaaaa'); snd('fail'); }
    const ores = Object.keys(res.loot || {}).sort((a, b) => res.loot[b] - res.loot[a]).map((k) => res.loot[k] + ' ' + esc((D.ORES.find((o) => o.id === k) || {}).name || k)).join(', ');
    A.toast((res.win ? 'Won! ' : 'Lost. ') + '+' + fmt(res.ore) + ' ore, +' + res.dust + ' dust' + (res.crates ? ', ' + (res.crates > 1 ? res.crates + ' crates' : 'a crate') : '') + (ores ? '. Ores: ' + ores : '') + '.', res.win ? 'ach' : '', RAIDSPR[res.def.id]);
    A.newAch(); A.paint(); A.paintStatus(); if (A.tab() === 'raid') raid.upd();
    return true;
  };
  panel.addEventListener('click', (e) => { const b = e.target.closest('[data-raid]'); if (!b) return; const s = A.S; if (s.exp && s.exp.id === b.dataset.raid && A.raidReady()) A.raidCollect(); else A.raidSend(b.dataset.raid); });

  /* =================== 7. Prestige and karma =================== */
  const pres = {
    build(p) {
      const s = A.S, at = D.PRESTIGE.tierAt;
      let h = '<div class="im-stick"><div class="im-forge">' + slot('i_xp') + '<div class="im-mid"><div class="im-nm">Prestige ' + s.pres + ' <span class="c-7">' + D.PRESTIGE.tiers[C.tierOf(s)] + '</span></div><div class="im-ds" id="im-pd"></div><span id="im-pb"></span></div></div>' +
        '<div class="im-acts">' + btn('id="im-prest"', 'Prestige') + '</div></div><div class="im-h">Trials for Prestige ' + (s.pres + 1) + '</div><div class="im-list im-trials" id="im-tr"></div>' +
        '<p class="im-note">You keep your pickaxe, chest, crates, dust, charms, enchantments, missions and advancements. The Nether opens at Prestige ' + at[1] + ', the End at ' + at[2] + ', the Deep Dark at ' + at[3] + '. Bedrock starts showing up after your first prestige.</p>' +
        '<div class="im-h">Karma <span id="im-kl"></span></div><div class="im-list">';
      D.KARMA.forEach((k) => { h += '<div class="im-row">' + slot('i_star') + '<div class="im-mid"><div class="im-nm">' + esc(k.name) + '</div><div class="im-ds">' + esc(k.desc) + '</div></div>' + btn('data-karma="' + k.id + '"', '<span class="pr">' + k.cost + '</span><small>karma</small>', 'im-buy') + '</div>'; });
      h += '</div>';
      if (A.mode !== 'synced' && !A.user) h += '<p class="im-note">Playing on this device only. ' + btn('id="im-link"', 'Log in to join the board', 'sm') + ' Linking later starts you at a clean Prestige 1.</p>';
      p.innerHTML = h; this.upd();
    },
    upd() {
      const s = A.S, need = C.prestigeMin(s), ok = C.canPrestige(s), gain = C.tokenGain(s), left = C.karmaEarned(s) - C.karmaSpent(s);
      htm($('#im-pd'), 'Each token adds ' + Math.round(D.PRESTIGE.perToken * 100) + '% income. You hold <span class="c-w">' + int(C.tokens(s)) + '</span>; this run is worth <span class="c-w">' + int(gain) + '</span>. ' + (ok ? 'Ready.' : s.life < need ? 'Earn ' + fmt(need) + ' ore this run to unlock.' : 'Finish the trials below to unlock.'));
      paintTrials(s);
      const pb = $('#im-pb'); if (pb && !pb.firstChild) pb.innerHTML = bar(0); setBar(pb && pb.firstChild, s.life / need);
      const b = $('#im-prest'); if (b) b.disabled = !ok;
      txt($('#im-kl'), '(' + left + ' to spend)');
      panel.querySelectorAll('[data-karma]').forEach((k) => { const own = s.karma.includes(k.dataset.karma), def = D.KARMA.find((x) => x.id === k.dataset.karma); k.disabled = own; k.firstChild.classList.toggle('no', !own && left < def.cost); txt(k.lastChild, own ? 'owned' : 'karma'); });
    },
    dot: () => C.canPrestige(A.S),
  };
  /** What this prestige asks for besides ore: done ones ticked, hand-ins taken when you prestige. */
  function paintTrials(s) {
    const list = C.trialsFor(s), box = $('#im-tr'); if (!box) return;
    htm(box, list.length ? list.map((x) => { const ok = x.have >= x.need;
      return '<div class="im-row' + (ok ? ' done' : '') + '">' + slot(ok ? 'i_medal' : x.give ? itemSpr(x.give) : 'i_q') + '<div class="im-mid"><div class="im-nm">' + esc(x.txt) + '</div><div class="im-ds">' +
        (ok ? '<span class="c-g">Done.</span>' : int(Math.min(x.have, x.need)) + ' / ' + int(x.need)) + (x.give ? ' <span class="c-7">Taken when you prestige.</span>' : '') + '</div></div></div>'; }).join('')
      : '<p class="im-note">Nothing but ore this time.</p>');
  }
  function doPrestige() {
    const s = A.S; if (!C.canPrestige(s)) return;
    if (A.mode === 'guest' && s.pres === 0) { A.loginModal(false); return; }
    A.openLayer('<div class="im-modal mc-screen" role="dialog" aria-modal="true" aria-label="Prestige"><h2>Prestige?</h2><p>Ore, generators, upgrades and sockets reset. You gain <span class="c-w">' + C.tokenGain(s) + '</span> tokens (income +' + Math.round(C.tokenGain(s) * D.PRESTIGE.perToken * 100) + '%).</p>' +
      '<div class="im-acts">' + btn('id="m-yes"', 'Prestige') + btn('id="m-no"', 'Not yet') + '</div></div>');
    $('#m-yes').onclick = () => { A.closeLayer(); A.applyPrestige(); };
    $('#m-no').onclick = A.closeLayer;
  }
  let presBusy = false;
  A.applyPrestige = async (quiet) => {
    if (presBusy) return null; presBusy = true;
    try {
      if (A.mode === 'synced') { const r = await A.send('prestige', {}, true); if (!r || !r.ok) { if (!quiet) A.toast('Could not prestige yet.', 'warn'); return false; } }
      else { if (!C.prestige(A.S)) return false; A.dirty('prestige'); }
    } finally { presBusy = false; }
    sfx('challenge'); // the Minecraft challenge complete sound
    A.flash('#c85cff'); A.shake(); A.banner('PRESTIGE ' + A.S.pres, '#d9a8ff'); A.stars(A.blockFx[0], A.blockFx[1], '#d9a8ff', 40);
    A.newAch(); A.newBlock(); A.showTab('mine'); A.paint(); A.paintSyn(); A.paintAP();
    return true;
  };

  /* =================== 8. Advancements =================== */
  const GROUP = (k) => (k.indexOf(':') > 0 ? k.slice(0, k.indexOf(':')) : /^g\d+$/.test(k) ? 'gens' : k);
  const NICE = { breaks: 'Mining', clicks: 'Mining', all: 'Lifetime ore', life: 'Lifetime ore', pres: 'Prestige', jerry: 'Golden Jerry', bif: 'Golden Jerry', opened: 'Crates', xn: 'Raids', xw: 'Raids', bed: 'Bed Wars', pk: 'The forge',
    known: 'Sockets', perfect: 'Sockets', shw: 'Game Menu', g: 'Game Menu', ore: 'Ores', gens: 'Generators', gmin: 'Generators', ench: 'Enchanting', enchmax: 'Enchanting', charms: 'Collecting', got: 'Collecting', fishtypes: 'Collecting',
    ups: 'Upgrades', syn: 'Upgrades', made: 'Crafting', madeall: 'Crafting', uses: 'The world', mark: 'Exploring', lore: 'Exploring', quests: 'Exploring' };
  const FR = { t: 'task', g: 'goal', c: 'challenge' };
  let aref = [], aSig = '';
  const ach = {
    build(p) {
      const s = A.S, f = cfg().ach || 'all', done = new Set(s.ach);
      const want = (ok) => f === 'all' || (f === 'done') === ok;
      const sec = (A.secrets || []).length, secFound = Object.keys(s.sk || {}).length;
      let h = '<div class="im-apline"><span class="im-xp">' + C.points(s) + '</span><span>' + done.size + ' / ' + D.ACH.length + ' advancements, ' + s.eggs.length + ' / ' + D.EGGS.length + ' fun ones, ' + secFound + ' / ' + sec + ' secrets.</span></div>' +
        '<div class="im-qty">' + [['all', 'All'], ['todo', 'To do'], ['done', 'Done']].map(([k, n]) => btn('data-af="' + k + '"', n, 'sm' + (f === k ? ' on' : ''))).join('') + '</div>';
      const groups = {}; D.ACH.forEach((a) => { const g = NICE[GROUP(a.s)] || 'Other'; (groups[g] = groups[g] || []).push(a); });
      aref = [];
      Object.keys(groups).forEach((g) => {
        const list = groups[g].filter((a) => want(done.has(a.id))); if (!list.length) return;
        h += '<div class="im-h">' + esc(g) + '</div><div class="im-advs">';
        list.forEach((a) => { const ok = done.has(a.id); h += '<div class="im-adv' + (ok ? ' done' : '') + '" data-a="' + a.id + '"><span class="im-frame">' + spr('fr_' + FR[a.f] + (ok ? '_on' : '_off'), 2) + spr(a.i, 2, 'in') + '</span><div class="im-mid"><div class="im-nm"><span class="' + (a.f === 'c' ? 'c-lp' : 'c-g') + '">' + esc(a.name) + '</span> <span class="ap">' + a.ap + ' AP</span></div><div class="im-ds">' + esc(a.desc) + '</div>' + (ok ? '' : '<div class="im-pg">' + bar(0) + '<small></small></div>') + '</div></div>'; });
        h += '</div>';
      });
      const eggs = D.EGGS.filter((e) => want(s.eggs.includes(e.id)));
      if (eggs.length) { h += '<div class="im-h">Just for fun</div><div class="im-advs">'; eggs.forEach((e) => { const ok = s.eggs.includes(e.id); h += '<div class="im-adv' + (ok ? ' done' : '') + '" data-a="egg:' + e.id + '"><span class="im-frame">' + spr('fr_task' + (ok ? '_on' : '_off'), 2) + spr('i_star', 2, 'in') + '</span><div class="im-mid"><div class="im-nm"><span class="c-g">' + esc(e.name) + '</span> <span class="ap">' + e.ap + ' AP</span></div><div class="im-ds">' + esc(e.desc || e.hint || '') + (!ok && num(s.pres) < num(e.pres) ? ' <span class="c-gold">Shows up at Prestige ' + e.pres + '.</span>' : '') + '</div></div></div>'; }); h += '</div>'; }
      const found = Object.keys(s.sk || {}).filter((id) => A.found[id]);
      if (f !== 'todo' && found.length) { h += '<div class="im-h">Secrets</div><div class="im-advs">'; found.forEach((id) => { const p2 = A.found[id], e = (A.secrets || []).find((x) => x.id === id) || {}; h += '<div class="im-adv done" data-a="sec:' + esc(id) + '"><span class="im-frame">' + spr('fr_challenge_on', 2) + spr('i_eye', 2, 'in') + '</span><div class="im-mid"><div class="im-nm"><span class="c-lp">' + esc(p2.n || 'Secret') + '</span> <span class="ap">' + (e.ap || 0) + ' AP</span></div><div class="im-ds">' + esc(p2.d || '') + '</div></div></div>'; }); h += '</div>'; }
      if (f !== 'done' && sec > secFound) h += '<p class="im-note">' + (sec - secFound) + ' secrets are still hidden somewhere in the mine. Nobody wrote them down.</p>';
      p.innerHTML = h;
      p.querySelectorAll('.im-adv[data-a]').forEach((r) => { const a = D.ACH.find((x) => x.id === r.dataset.a); if (!a) return; aref.push({ a, r, b: $('.im-bar', r), t: $('.im-pg small', r) }); });
      aSig = s.ach.length + ':' + s.eggs.length + ':' + Object.keys(s.sk || {}).length;
      this.upd();
    },
    upd() {
      const s = A.S;
      if (s.ach.length + ':' + s.eggs.length + ':' + Object.keys(s.sk || {}).length !== aSig) { const t = panel.scrollTop; rebuild(); panel.scrollTop = t; return; }
      aref.forEach((x) => { if (!x.b) return; let v = 0; try { v = C.stat(s, x.a.s); } catch (e) { v = 0; } setBar(x.b, v / x.a.n); txt(x.t, (x.a.n >= 1e5 ? fmt(Math.min(v, x.a.n)) : int(Math.min(v, x.a.n))) + ' / ' + (x.a.n >= 1e5 ? fmt(x.a.n) : int(x.a.n))); });
    },
  };

  /* =================== 9. Leaderboard: the Tab player list =================== */
  let boardAt = 0, boardRows = null;
  const board = {
    build(p) {
      // the board on top, and under it (scroll down) the Looks: skins, trails, charms and the supporter perks
      p.innerHTML = '<div class="im-tablist" id="im-tl"><div class="im-tl-h">Loading...</div></div><div class="im-h im-looks-h" id="im-looks-h">Looks</div><div id="im-looks"></div>';
      WS.looks.build($('#im-looks', p));
      if (boardRows && Date.now() - boardAt < 60000) { paintBoard(); return; }
      fetch(A.api + '/api/idle?action=board').then((r) => r.json()).then((d) => { boardRows = d.rows || []; boardAt = Date.now(); if (A.tab() === 'board') paintBoard(); })
        .catch(() => { if (A.tab() === 'board') htm($('#im-tl'), '<div class="im-tl-h">The board is not reachable right now.</div>'); });
    },
  };
  function paintBoard() {
    const me = A.user ? A.user.name || '' : '';
    let h = '<div class="im-tl-h">Lit Mines <span class="c-7">' + boardRows.length + ' players</span></div>';
    boardRows.forEach((x, i) => { h += '<div class="im-tl-r' + (x.n === me ? ' me' : '') + '"><span class="rk">' + (i + 1) + '</span><span class="nm"><span class="who"' + (x.u ? ' data-cos="' + esc(x.u) + '"' : '') + '>' + esc(x.n) + '</span>' + (x.b ? '<span class="c-gold sp">[S]</span>' : '') + '</span><span class="pp">P' + x.p + '</span><span class="ap">' + x.ap + '</span></div>'; });
    if (!boardRows.length) h += '<div class="im-tl-r"><span class="nm">Nobody yet. Link your account at Prestige 1 to be first.</span></div>';
    if (A.mode !== 'synced') h += '<div class="im-tl-f">Log in at Prestige 1 to join. Your AP here: ' + C.points(A.S) + '</div>';
    const t = $('#im-tl'); if (!t) return; t.innerHTML = h;
    if (window.LitCosmetics && LitCosmetics.decorate) t.querySelectorAll('[data-cos]').forEach((n) => LitCosmetics.decorate(n, n.dataset.cos));
  }

  /* =================== crates: one reel, or up to 10 at once =================== */
  const RC = { common: 'rc-common', uncommon: 'rc-uncommon', rare: 'rc-rare', epic: 'rc-epic', legendary: 'rc-legendary' };
  function label(rw) {
    if (rw.type === 'dust') return rw.n + ' Dust';
    if (rw.type === 'charm') return (D.CHARMS.find((c) => c.id === rw.id) || {}).name || 'Charm';
    if (rw.type === 'skin') return (D.SKINS.find((c) => c.id === rw.id) || {}).name || 'Skin';
    if (rw.type === 'burst') return 'Ore Burst';
    return 'Frenzy';
  }
  const crateSkins = D.SKINS.filter((k) => !k.free && !k.member);
  function fakeCell() {
    const r = Math.random();
    if (r < 0.5) return { rarity: 'common', type: 'dust', label: (4 + Math.floor(Math.random() * 11)) + ' Dust' };
    if (r < 0.72) return { rarity: 'uncommon', type: 'frenzy', label: 'Frenzy' };
    if (r < 0.86) return { rarity: 'rare', type: 'burst', label: 'Ore Burst' };
    if (r < 0.95) return { rarity: 'epic', type: 'charm', label: A.pickOne(D.CHARMS).name };
    const k = A.pickOne(crateSkins); return { rarity: 'legendary', type: 'skin', id: k.id, label: k.name };
  }
  const cellIcon = (c) => (c.type === 'skin' ? 'pick_' + (c.id || 'amethyst') : c.type === 'charm' ? 'i_charm' : c.type === 'burst' ? 'i_burst' : c.type === 'frenzy' ? 'i_frenzy' : 'i_dust');
  const cellHTML = (c) => '<div class="im-cell ' + RC[c.rarity] + '">' + spr(cellIcon(c), 3) + '<span>' + esc(c.label) + '</span></div>';
  let crateBusy = false;
  /* Crates. With the supporter perk: every crate at once, and reels that can be clicked to the end (or skipped outright
     with Skip crate reels). Without it: at most R.crateBatch at a time, a batch at most once every R.crateBatchCd
     seconds, and every reel plays to the end. A single crate can always be opened, reel and all. */
  const allAtOnce = () => A.perk('pOpenAll');
  const batchWait = () => (allAtOnce() ? 0 : Math.max(0, num(cfg().batchAt) - A.srvNow()));
  const RANKS = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const jingle = (rarity) => snd(rarity === 'legendary' ? 'j3' : rarity === 'epic' ? 'j2' : rarity === 'rare' ? 'j1' : 'confirm');
  /** Show what a crate gave (the engine has applied it already). */
  function landed(rw, wasFz, quiet) {
    A.reward(rw, wasFz);
    if (rw.dup) A.toast('A repeat: +' + rw.dup + ' dust instead.', '', 'i_dust');
    if (!quiet) jingle(rw.rarity);
    A.newAch(); A.paint(); A.paintStatus(); A.dirty('crate');
  }
  A.openCrate = () => {
    const s = A.S; if (crateBusy || C.unopened(s) < 1) return;
    crateBusy = true;
    const wasFz = A.inFrenzy(), nth = s.opened, rw = C.openCrate(s, wasFz);
    if (!rw) { crateBusy = false; return; }
    if (rw.type === 'frenzy') s.fzP = (s.fzP || 0) + 1; // the server waits for this frenzy until the reel lands
    spin(rw, 'Crate', 'Opening a crate', (out, acts) => {
      htm(out, '<span class="' + RC[rw.rarity] + '-t">' + esc(label(rw)) + '</span> <span class="c-7">' + rw.rarity.toUpperCase() + '</span>');
      if (rw.rarity === 'legendary') A.flash('#ffd24a');
      const got = C.reelLanded(A.S, nth, rw, wasFz); // the save may have been swapped while the reel was spinning
      if (got) landed(got, wasFz, false);
      crateActs(acts);
    });
  };
  /** The buttons under a landed reel: done, another one, and a batch (all of them with the perk). */
  function crateActs(acts) {
    const more = C.unopened(A.S), all = allAtOnce(), n = all ? more : Math.min(more, A.R.crateBatch);
    htm(acts, btn('id="r-ok"', 'Done') + (more ? btn('id="r-again"', 'Open another') : '') + (more > 1 ? btn('id="r-ten"', (all ? 'Open all ' : 'Open ') + n) : ''));
    let tick = 0;
    const paintTen = () => {
      const b = $('#r-ten'); if (!b) { clearInterval(tick); return; }
      const w = batchWait(); b.disabled = w > 0;
      txt(b, w > 0 ? 'Next ' + n + ' in ' + mmss(w) : (all ? 'Open all ' : 'Open ') + n);
      if (!w) clearInterval(tick);
    };
    if (more > 1) { paintTen(); if (batchWait() > 0) tick = setInterval(paintTen, 250); }
    if (!all && more > A.R.crateBatch && !A.member) acts.insertAdjacentHTML('afterend', '<p class="im-note im-reel-note">Supporters open every crate at once.</p>');
    const close = () => { clearInterval(tick); crateBusy = false; A.closeLayer(); };
    $('#r-ok').onclick = close;
    if ($('#r-again')) $('#r-again').onclick = () => { close(); A.openCrate(); };
    if ($('#r-ten')) $('#r-ten').onclick = () => { if (batchWait() > 0) return; close(); openMany(n); };
    setTimeout(() => { const ok = $('#r-ok'); if (ok) ok.focus(); }, 350); // a held Enter must not close it at once
  }
  /** The reel: a fast spin, then a long slow creep past the cell next to yours. A supporter can click it to the end
      after a second (or skip it outright with Skip crate reels); without the perk it always plays to the end.
      onLand(out, acts) fills in the result and the buttons. */
  function spin(rw, title, aria, onLand) {
    const TARGET = 34, NC = 40, W = 96, cells = [];
    for (let i = 0; i < NC; i++) cells.push(fakeCell());
    cells[TARGET] = { rarity: rw.rarity, type: rw.type, id: rw.id, label: label(rw) };
    const tease = rw.rarity === 'legendary' ? null : A.pickOne(crateSkins);
    if (tease) cells[TARGET + (Math.random() < 0.6 ? -1 : 1)] = { rarity: 'legendary', type: 'skin', id: tease.id, label: tease.name };
    const canSkip = A.member, instant = A.member && cfg().skipReel === true;
    A.openLayer('<div class="im-reel mc-screen" role="dialog" aria-modal="true" aria-label="' + esc(aria) + '"><h2>' + esc(title) + '</h2><div class="im-reel-win' + (canSkip ? '' : ' noskip') + '"><div class="im-reel-strip" id="r-strip">' + cells.map(cellHTML).join('') + '</div><i class="im-reel-mark"></i></div>' +
      '<div class="im-reel-out" id="r-out">Rolling...</div><div class="im-acts" id="r-acts"></div></div>', true);
    const strip = $('#r-strip'), win = strip.parentElement;
    const end = TARGET * W + W / 2 - win.clientWidth / 2 + A.rand(-W * 0.38, W * 0.38);
    const T = A.reduce || instant ? 200 : 5600, t0 = A.pnow();
    const ease = (x) => 1 - Math.pow(1 - x, 4.2);
    let lastCell = -1, done = false, raf = 0;
    sfx('open');
    const step = () => {
      const x = Math.min(1, (A.pnow() - t0) / T), pos = end * ease(x), c = Math.floor((pos + win.clientWidth / 2) / W);
      strip.style.transform = 'translate3d(' + (-pos).toFixed(1) + 'px,0,0)';
      if (c !== lastCell) { lastCell = c; snd('tick', { rate: 0.8 + (1 - x) * 0.5, gain: 0.8 }); }
      if (x < 1) raf = A.raf(step); else finish();
    };
    raf = A.raf(step);
    let early = 0;
    const skip = (e) => {
      if (done) return;
      const at = A.pnow() - t0; if (!canSkip || at < 1000) { early++; return; }
      if (A.tally) A.tally('skip', e, at - 1000, early);
      cancelAnimationFrame(raf); strip.style.transform = 'translate3d(' + (-end).toFixed(1) + 'px,0,0)'; finish(); };
    win.addEventListener('click', skip);
    const onKey = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); skip(e); } };
    A.layer.addEventListener('keydown', onKey);
    function finish() {
      if (done) return; done = true;
      A.layer.removeEventListener('keydown', onKey); // from here Enter and Space work the buttons again
      onLand($('#r-out'), $('#r-acts'));
    }
  }
  /** Open up to n crates: a reel for the best of them, then everything on one screen. */
  function openMany(n) {
    const s = A.S; if (crateBusy) return; crateBusy = true;
    const got = [], wasFz = A.inFrenzy();
    for (let i = 0; i < n && C.unopened(s) > 0; i++) { const rw = C.openCrate(s, wasFz || A.inFrenzy()); if (!rw) break; got.push(rw); }
    if (!got.length) { crateBusy = false; return; }
    if (!allAtOnce()) { cfg().batchAt = A.srvNow() + A.R.crateBatchCd * 1000; A.saveCfg(); }
    let fz = 0; got.forEach((rw) => { if (rw.type === 'frenzy') fz++; });
    if (fz) A.frenzy(fz);
    A.newAch(); A.paint(); A.paintStatus(); A.dirty('crate');
    const best = got.reduce((b, r) => (RANKS.indexOf(r.rarity) > RANKS.indexOf(b) ? r.rarity : b), 'common');
    const top = got.find((r) => r.rarity === best) || got[0];
    const showAll = () => {
      // the summary shows everything; only something new gets its own toast
      got.forEach((rw) => { if ((rw.type === 'charm' || rw.type === 'skin') && !rw.dup) A.reward(rw, wasFz); });
      if (fz) { A.banner('FRENZY x' + A.R.frenzyMul + (fz > 1 ? ' for ' + fz * A.R.frenzySecs + 's' : '') + '!', '#ffd24a'); snd('power'); }
      // one cell per kind of reward, with a count, so a hundred crates still fit on one screen
      const groups = new Map();
      got.forEach((rw) => {
        const key = rw.type === 'dust' ? 'dust' : rw.type + ':' + (rw.id || '') + (rw.dup ? ':dup' : ''), g = groups.get(key);
        if (g) { g.n++; g.dust += (rw.type === 'dust' ? rw.n : 0) + (rw.dup || 0); } else groups.set(key, { rw, n: 1, dust: (rw.type === 'dust' ? rw.n : 0) + (rw.dup || 0) });
      });
      const cells = [...groups.values()].sort((a, b) => RANKS.indexOf(b.rw.rarity) - RANKS.indexOf(a.rw.rarity)).map((g) => {
        const rw = g.rw, name = rw.type === 'dust' ? g.dust + ' Dust' : label(rw) + (g.n > 1 ? ' x' + g.n : '') + (rw.dup ? ' (repeat, +' + g.dust + ' dust)' : '');
        return '<div class="im-cell ' + RC[rw.rarity] + '">' + spr(cellIcon({ type: rw.type, id: rw.id }), 3) + '<span>' + esc(name) + '</span></div>';
      }).join('');
      A.openLayer('<div class="im-reel mc-screen" role="dialog" aria-modal="true" aria-label="Crates opened"><h2>' + got.length + ' crates</h2><div class="im-many">' + cells + '</div><div class="im-acts" id="r-acts"></div></div>', true);
      crateActs($('#r-acts'));
    };
    if (got.length === 1) { spin(top, 'Crate', 'Opening a crate', (out, acts) => { htm(out, esc(label(top))); jingle(best); showAll(); }); return; }
    spin(top, got.length + ' crates', 'Opening ' + got.length + ' crates', (out, acts) => {
      htm(out, '<span class="' + RC[top.rarity] + '-t">' + esc(label(top)) + '</span> <span class="c-7">BEST OF ' + got.length + '</span>');
      if (best === 'legendary') A.flash('#ffd24a');
      jingle(best);
      htm(acts, btn('id="r-all"', 'See all ' + got.length));
      $('#r-all').onclick = showAll;
      setTimeout(() => { const b = $('#r-all'); if (b) b.focus(); }, 350);
    });
  }
  /** Auto-open (supporters): one crate, no reel, a toast. */
  A.quickOpen = () => {
    if (crateBusy) return; const wasFz = A.inFrenzy(), rw = C.openCrate(A.S, wasFz); if (!rw) return;
    A.toast('Crate: ' + esc(label(rw)) + (rw.dup ? ' (repeat, +' + rw.dup + ' dust)' : ''), '', cellIcon({ type: rw.type, id: rw.id }));
    landed(rw, wasFz, true);
  };

  /* =================== one click handler for the menus =================== */
  panel.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t || t.disabled) return;
    const s = A.S, d = t.dataset;
    if (d.qty) { const v = Number(d.qty); if (!A.member && (v === 100 || v === -1)) { A.toast('Buys of 100 and Max are a supporter perk.'); return; } cfg().qty = v; A.saveCfg(); snd('tick'); rebuild(); A.paint(); }
    else if (d.buy != null) { const i = Number(d.buy), k = C.buyGen(s, i, A.qtyFor(i)); if (k) { snd('coins', { rate: 0.9 + Math.min(0.4, s.gens[i] / 300) }); const r = t.getBoundingClientRect(), sc = $('#im-scene').getBoundingClientRect(); A.popNum('+' + k, Math.min(sc.width - 60, r.left - sc.left), 20, false, '#ffd24a'); A.afterBuy(); } else snd('error'); }
    else if (d.sock != null) { snd('select'); openSock(Number(d.sock)); }
    else if (d.qgen) { const own = D.GENS.map((g, i) => i).filter((i) => unlocked(s, i)); qPick.gen = own[(own.indexOf(qPick.gen) + 1) % own.length]; snd('tick'); htm($('#im-qb'), queueBox()); }
    else if (d.qto) { qPick.to = TARGETS[(TARGETS.indexOf(qPick.to) + 1) % TARGETS.length]; snd('tick'); htm($('#im-qb'), queueBox()); }
    else if (d.qgo) { if (s.gens[qPick.gen] >= qPick.to) { A.toast('You already own ' + qPick.to + '.'); return; } cfg().buyQ = { gen: qPick.gen, to: qPick.to }; A.saveCfg(); snd('confirm'); htm($('#im-qb'), queueBox()); mine.upd(); }
    else if (d.qstop) { cfg().buyQ = null; A.saveCfg(); snd('tick'); htm($('#im-qb'), queueBox()); }
    else if (d.up) { if (C.buyUp(s, d.up)) { snd('confirm'); A.afterBuy(); } else snd('error'); }
    else if (t.id === 'im-forgebtn') { if (C.forgeUp(s)) { snd('anvil'); setTimeout(() => snd('j2'), 250); A.banner(D.FORGE[s.pk].name.toUpperCase() + '!', '#ffffff'); A.flash('#ffffff'); A.stars(A.blockFx[0], A.blockFx[1], '#ffffff', 24); A.newAch(); A.held(s.held); A.drawBlock(); A.paint(); A.dirty('forge'); rebuild(); } }
    else if (d.cell != null) { const k = Number(d.cell); grid[k] = grid[k] === brush || !brush ? null : brush; snd('tick'); t.innerHTML = grid[k] ? spr(itemSpr(grid[k]), 2) : ''; craftResult(); }
    else if (d.brush) { brush = brush === d.brush ? null : d.brush; snd('tick'); panel.querySelectorAll('[data-brush]').forEach((b) => b.classList.toggle('on', b.dataset.brush === brush)); }
    else if (d.clear) { grid = Array(9).fill(null); snd('tick'); rebuild(); }
    else if (d.craft) doCraft(d.craft === 'all');
    else if (t.id === 'im-res') doCraft(e.shiftKey);
    else if (d.rec) { const r = D.RECIPES.find((x) => x.id === d.rec); placeRows(recRows(r)); }
    else if (d.srec) { const c = (cfg().shapes || {})[d.srec]; if (!c) { A.toast('You found this one somewhere else. Make the shape again to use it here.'); return; } placeRows(c.split('/').map((r) => r.split(',').map((x) => (x === '_' ? null : x)))); }
    else if (d.down) { const n = C.craft(s, d.down, Number(d.n) || 1); if (n) { const r = D.RECIPES.find((x) => x.id === d.down), o = Object.keys(r.out)[0]; snd('anvil'); A.toast('Traded for ' + n + ' ' + esc(itemName(o)) + '.', '', oreSpr(o)); A.dirty('craft'); WS.forge.upd(); } else snd('error'); }
    else if (d.smelt) { const n = C.craft(s, d.smelt, Number(d.n) || 1); if (n) { snd('latch'); sfx('fire'); const r = D.RECIPES.find((x) => x.id === d.smelt), o = Object.keys(r.out)[0]; A.toast('Smelted ' + n * r.out[o] + ' ' + esc(itemName(o)) + '.', '', itemSpr(o)); C.questAdvance(s); A.newAch(); A.dirty('craft'); WS.furnace.upd(); } else snd('error'); }
    else if (d.hold != null) {
      // clicking food or a potion that is already in your hand eats it
      const eat = d.hold && s.held === d.hold && D.ACTS.find((a) => a.target === 'me' && a.consume && a.consume[d.hold]);
      if (eat) { A.doAct(eat.id); const tp0 = panel.scrollTop; rebuild(); panel.scrollTop = tp0; return; }
      A.held(d.hold || null); snd(d.hold ? 'select' : 'tick'); const tp = panel.scrollTop; rebuild(); panel.scrollTop = tp; }
    else if (d.ench) { if (C.buyEnch(s, d.ench)) { snd('book'); A.newAch(); A.paint(); A.drawBlock(); A.dirty('ench'); WS.ench.upd(); } else { snd('error'); A.toast('Not enough dust.'); } }
    else if (d.skin) { s.skin = d.skin; A.held(s.held); snd('tick'); if (d.skin !== 'default') A.egg('dressed'); rebuild(); }
    else if (d.trail) { s.trail = d.trail; snd('tick'); rebuild(); }
    else if (d.tog) { cfg()[d.tog] = !cfg()[d.tog]; A.saveCfg(); snd('tick'); rebuild(); }
    else if (d.perk) { cfg()[d.perk] = cfg()[d.perk] === false; A.saveCfg(); snd(cfg()[d.perk] === false ? 'tick' : 'select'); if (d.perk === 'pBadge') A.dirty('badge'); rebuild(); }
    else if (d.ptarget) { const L = [1, 2, 5, 10, 25, 50, 100, 250, 1000]; cfg().target = L[(L.indexOf(cfg().target) + 1) % L.length] || 10; A.saveCfg(); snd('tick'); rebuild(); }
    else if (d.give) { if (C.questGive(s, d.give)) { snd('confirm'); A.toast('Handed over.'); A.newAch(); A.dirty('quest'); journal.upd(true); } else snd('error'); }
    else if (d.claim) { const q = D.QUESTS.find((x) => x.id === d.claim); if (C.questClaim(s, d.claim)) { snd('j2'); A.achToast(q.name, 'i_book', 'g', 0, 'Mission Complete!', 'quest:' + q.id); if (q.reward.lore) setTimeout(() => A.lorePage(q.reward.lore), 600); A.newAch(); A.dirty('quest'); journal.upd(true); } }
    else if (d.lore) A.lorePage(d.lore);
    else if (d.karma) { if (C.buyKarma(s, d.karma)) { snd('confirm'); A.dirty('karma'); pres.upd(); } else snd('error'); }
    else if (t.id === 'im-prest') doPrestige();
    else if (t.id === 'im-link') A.loginModal(true);
    else if (d.af) { cfg().scroll['ach:' + (cfg().ach || 'all')] = panel.scrollTop; cfg().ach = d.af; A.saveCfg(); snd('tick'); panel.innerHTML = ''; ach.build(panel); panel.scrollTop = cfg().scroll['ach:' + d.af] || 0; }
  });
  /* drag across the grid with an item picked to fill every cell you pass over */
  let dragFill = false;
  const fillCell = (c) => { const k = Number(c.dataset.cell); if (!brush || grid[k] === brush) return; grid[k] = brush; c.innerHTML = spr(itemSpr(brush), 2); snd('tick'); };
  panel.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('[data-cell]'); if (!c || !brush || e.button !== 0) return;
    dragFill = { start: c, moved: false };
  });
  panel.addEventListener('pointermove', (e) => {
    if (!dragFill || !(e.buttons & 1)) return;
    const c = document.elementFromPoint(e.clientX, e.clientY), cell = c && c.closest && c.closest('[data-cell]');
    if (!cell || !panel.contains(cell) || (cell === dragFill.start && !dragFill.moved)) return;
    if (!dragFill.moved) { dragFill.moved = true; fillCell(dragFill.start); }
    fillCell(cell);
  });
  const endDrag = () => { if (!dragFill) return; const moved = dragFill.moved; dragFill = false; if (moved) { suppressClick = true; setTimeout(() => { suppressClick = false; }, 0); craftResult(); } };
  let suppressClick = false;
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  panel.addEventListener('click', (e) => { if (suppressClick && e.target.closest('[data-cell]')) { e.stopImmediatePropagation(); } }, true);
  panel.addEventListener('contextmenu', (e) => { const c = e.target.closest('[data-cell]'); if (c) { e.preventDefault(); grid[Number(c.dataset.cell)] = null; c.innerHTML = ''; snd('tick'); craftResult(); } });

  /* Looks (skins, trails, charms and the supporter perks) sit under the Leaderboard, so the hotbar has 9 slots like Minecraft's. */
  Object.assign(A.tabs, { mine, ups, work, journal, raid, pres, ach, board });
  /* the advancements tab keeps one scroll position per filter */
  Object.defineProperty(ach, 'sub', { get: () => cfg().ach || 'all' });
});