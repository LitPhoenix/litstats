/* lit-eggs.js: small surprises. components.js loads it when the page has nothing better to do.
   Nothing here runs by itself: every one of them waits for a click, a word or the pointer, draws a few pixels that are
   gone within a second, and stays still for people who prefer less motion. */
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), rnd = (a, b) => a + Math.random() * (b - a);
  const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  document.head.insertAdjacentHTML('beforeend', `<style>
    .lsx-px { position: fixed; z-index: 1500; left: 0; top: 0; pointer-events: none; }
    .lsx-chat { position: fixed; z-index: 1500; left: 12px; bottom: 74px; display: grid; gap: 2px; pointer-events: none; }
    .lsx-chat p { width: max-content; max-width: min(520px, calc(100vw - 40px)); margin: 0; padding: 4px 8px; background: rgba(0, 0, 0, .72); color: #fff; font: 15px/1.35 var(--font-mc); text-shadow: 1px 1px 0 #3f3f3f; animation: lsx-chat 5.5s linear forwards; }
    .lsx-chat b { font-weight: normal; }
    @keyframes lsx-chat { 90% { opacity: 1; } to { opacity: 0; } }
    html body input.lsx-jeb.lsx-jeb { color: transparent !important; -webkit-text-fill-color: transparent !important; caret-color: var(--text); background-image: linear-gradient(90deg, #ff5555, #ffaa00, #ffff55, #55ff55, #55ffff, #7f8cff, #ff55ff, #ff5555) !important; background-size: 72px 100% !important; -webkit-background-clip: text !important; background-clip: text !important; animation: lsx-jeb 3s linear infinite; }
    @keyframes lsx-jeb { to { background-position: 72px 0; } }
    input.lsx-flip { transform: rotate(180deg); }
    .lsx-eyes { position: fixed; z-index: 1; top: 34%; display: flex; gap: 34px; transform: rotate(-9deg); pointer-events: none; opacity: 0; animation: lsx-eyes 3.4s ease-in-out; }
    .lsx-eyes i { width: 46px; height: 23px; background: #fff; box-shadow: 0 0 18px 4px #ffffffb0, 0 0 70px 18px #dfe9ff66; }
    .light-theme .lsx-eyes { padding: 60px 40px; margin: -60px -40px; background: radial-gradient(closest-side, #0b0b10e0, #0b0b1000); }
    @keyframes lsx-eyes { 0%, 100% { opacity: 0; } 22% { opacity: .35; } 45%, 58% { opacity: 1; } 80% { opacity: .15; } }
    @media (max-width: 700px) { .lsx-eyes { top: 16%; gap: 18px; } .lsx-eyes i { width: 24px; height: 12px; } }
    @media (prefers-reduced-motion: reduce) { input.lsx-jeb { animation: none; } }
  </style>`);

  /* ---------------- the two tools: a handful of pixels, and a line of Minecraft chat ---------------- */
  let alive = 0;
  function puff(x, y, { n = 10, inks = ['#fff'], size = [3, 6], up = 60, wide = 60, drop = 90, time = 650 } = {}) {
    if (calm.matches) return;
    for (let i = 0; i < n && alive < 60; i++) {
      const p = document.createElement('i'), s = Math.round(rnd(size[0], size[1])), dx = rnd(-wide, wide), h = rnd(up * .4, up); alive++;
      p.className = 'lsx-px'; p.style.cssText = `width:${s}px;height:${s}px;background:${inks[Math.floor(Math.random() * inks.length)]}`;
      document.body.appendChild(p);
      p.animate([{ transform: `translate(${x}px,${y}px)`, easing: 'cubic-bezier(.2,.7,.5,1)' }, { transform: `translate(${x + dx * .6}px,${y - h}px)`, offset: .4, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${x + dx}px,${y + drop}px)`, opacity: 0 }], { duration: time * rnd(.8, 1.25), fill: 'forwards' })
        .onfinish = () => { p.remove(); alive--; };
    }
  }
  function chat(...lines) {
    let box = document.querySelector('.lsx-chat');
    if (!box) { box = document.createElement('div'); box.className = 'lsx-chat'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    lines.forEach((l) => {
      const p = document.createElement('p');
      l.forEach(([t, c]) => { const b = document.createElement('b'); b.textContent = t; if (c) b.style.color = c; p.appendChild(b); });
      box.appendChild(p); setTimeout(() => p.remove(), 5500);
    });
    while (box.children.length > 5) box.firstElementChild.remove();
  }
  const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  /** Calls fn on every nth click of el in a row (a pause starts the count again). */
  const clicks = (el, n, fn) => { let c = 0, t = 0; if (el) el.addEventListener('click', (e) => { clearTimeout(t); t = setTimeout(() => { c = 0; }, 1500); if (++c >= n) { c = 0; fn(e); } }); };
  const me = () => { try { const v = (window.LitPin && LitPin.get()) || localStorage.getItem('litstats_pinnedPlayer') || ''; return v.replace(/^"|"$/g, '').trim() || 'You'; } catch (e) { return 'You'; } };
  const RED = '#ff5555', GOLD = '#ffaa00', GREY = '#aaaaaa', GREEN = '#55ff55', AQUA = '#55ffff';

  /* ---------------- snow: brush it off with the pointer ---------------- */
  const S = window.LitSnow;
  if (S && !matchMedia('(hover: none)').matches) {
    let last = null, frame = 0, now = null, wiped = 0, back = 0;
    const brush = () => {
      frame = 0; const a = last || now, b = now; last = now;
      if (document.documentElement.dataset.season !== 'winter') return;
      S.all.forEach((el) => {
        const c = el._cap; if (!c) return;
        const r = c.svg.getBoundingClientRect(); if (b.y < r.top - 4 || b.y > r.top + 26 || Math.max(a.x, b.x) < r.left || Math.min(a.x, b.x) > r.right) return;
        const x0 = Math.floor((Math.min(a.x, b.x) - r.left) / c.U) - 4, x1 = Math.ceil((Math.max(a.x, b.x) - r.left) / c.U) + 4; let gone = 0;
        for (let x = Math.max(0, x0); x <= Math.min(c.W - 1, x1); x++) if (c.h[x]) { gone += c.h[x]; c.h[x] = 0; }
        if (!gone) return;
        wiped += gone; S.draw(el); puff(b.x, r.top + 10, { n: Math.min(5, 1 + Math.floor(gone / 8)), inks: ['#ffffff', '#e8f1fb', '#c9dcf0'], size: [2, 5], up: 22, wide: 34, drop: 60, time: 600 });
        clearTimeout(back); back = setTimeout(() => S.all.forEach(S.again), 60000);              // a minute of peace and it has snowed again
        if (S.all.every((e) => !e._cap || !e._cap.h.some(Boolean))) { chat([['You cleared all the snow! ', GREEN], [`(${wiped} flakes)`, GREY]], [['It will be back in a minute.', GREY]]); wiped = 0; }
      });
    };
    document.addEventListener('pointermove', (e) => { now = { x: e.clientX, y: e.clientY }; if (!frame) frame = requestAnimationFrame(brush); }, { passive: true });
    document.addEventListener('scroll', () => { last = null; }, { passive: true });
  }

  /* ---------------- names every Minecraft player has tried once ---------------- */
  /** Two white eyes in the dark beside the page. They light up once, and are gone. */
  function eyes() {
    if (document.querySelector('.lsx-eyes')) return;
    const el = document.createElement('div');
    el.className = 'lsx-eyes'; el.setAttribute('aria-hidden', 'true'); el.style.right = `${Math.max(16, Math.round(innerWidth * .055))}px`; el.innerHTML = '<i></i><i></i>';
    document.body.appendChild(el); setTimeout(() => el.remove(), 3600);
  }
  const BOX = 'input[data-player-search], input[type="search"], input#username, input[id*="search" i]';
  function named(el) {
    if (!el.matches || !el.matches(BOX)) return;
    const v = el.value.trim().toLowerCase();
    el.classList.toggle('lsx-jeb', v === 'jeb_'); el.classList.toggle('lsx-flip', v === 'dinnerbone' || v === 'grumm');
    if (v === 'herobrine') { eyes(); chat([['Removed Herobrine', GREY]]); }
  }
  document.addEventListener('input', (e) => named(e.target));
  document.querySelectorAll(BOX).forEach((el) => { if (el === document.activeElement) named(el); });   // typed before this file had loaded

  /* ---------------- one for each place ---------------- */
  const h1 = document.querySelector('main h1, h1');
  if (page === 'index') {
    const logo = document.querySelector('.portfolio-center h1 img'); let heat = 0, cool = 0;
    if (logo) logo.addEventListener('click', () => {
      heat = Math.min(8, heat + 1); clearTimeout(cool); cool = setTimeout(() => { heat = 0; }, 2500);
      const [x, y] = middle(logo); puff(x, y, { n: 3 + heat * 2, inks: ['#ff5100', '#ff8a3d', '#ffc247', '#fff0c2'], up: 40 + heat * 16, wide: 24 + heat * 9, drop: -10, time: 700 });
      if (heat === 8) { heat = 0; chat([[me(), GOLD], [me() === 'You' ? ' are on fire. Literally.' : ' is on fire. Literally.', '#ffffff']]); }
    });
  }
  if (page === 'bedwars') clicks(h1, 3, () => {
    const [team, ink, wool] = [['Red', RED, '#b02e26'], ['Blue', '#5555ff', '#3c44aa'], ['Green', GREEN, '#5e7c16'], ['Yellow', '#ffff55', '#fed83d'], ['Aqua', AQUA, '#3ab3da'], ['Pink', '#ff55ff', '#f38baa']][Math.floor(rnd(0, 6))];
    const [x, y] = middle(h1); puff(x, y, { n: 26, inks: [wool, wool, '#f9fffe', '#8a6a3c'], size: [4, 9], up: 90, wide: 130, drop: 140, time: 800 });
    chat([['BED DESTRUCTION > ', '#ffffff'], [`${team} Bed `, ink], [['was iced by ', 'got memed by ', 'was dismantled by ', 'had to raise the white flag to '][Math.floor(rnd(0, 4))], GREY], [me(), GOLD], ['!', GREY]]);
  });
  if (page === 'mm') clicks(h1, 3, () => {
    const r = Math.random(), [role, c, line] = r < .12 ? ['MURDERER', RED, 'Kill all players!'] : r < .3 ? ['DETECTIVE', AQUA, 'Find and kill the Murderer!'] : ['INNOCENT', GREEN, 'Stay alive as long as possible!'];
    chat([['ROLE: ', '#ffffff'], [role, c]], [[line, '#ffff55']]);
  });
  if (page === 'skywars') clicks(h1, 3, () => {
    if (!calm.matches) h1.animate([{ transform: 'none' }, { transform: `translateY(${innerHeight}px) rotate(24deg)`, easing: 'step-end' }, { transform: 'translateY(-160px)', offset: .75 }, { transform: 'none' }], { duration: 1500, easing: 'cubic-bezier(.6,0,.9,.5)' });
    chat([[me(), GOLD], [' fell into the void.', '#ffff55']]);
  });
  if (page === 'aplb' || page === 'questlb' || page === 'ranking') document.addEventListener('click', (e) => {
    const r = e.target.closest && e.target.closest('.rank-1'); if (!r) return;
    const [x, y] = middle(r); puff(x, y, { n: 22, inks: ['#ffd84a', '#fff3b0', '#ff8a3d', '#ffffff'], up: 95, wide: 95, drop: 60, time: 850 });
  });
  if (page === 'supporter') { const g = document.querySelector('.sp-glow'); if (g) g.addEventListener('click', (e) => puff(e.clientX, e.clientY, { n: 12, inks: ['#ff5c8a', '#ff8fb0', '#ff5100', '#ffc247'], up: 90, wide: 60, drop: 10, time: 800 })); }
  if (page === 'armor') {
    let hits = 0, t = 0;
    document.addEventListener('click', (e) => {
      const d = e.target.closest && e.target.closest('.ar-doll'); if (!d) return;
      d.classList.add('hurt'); setTimeout(() => d.classList.remove('hurt'), 260); clearTimeout(t); t = setTimeout(() => { hits = 0; }, 4000); hits++;
      const set = d.closest('.ar-set'), hud = set && set.querySelector('.ar-hud'); if (hud) { hud.classList.remove('hurt'); void hud.offsetWidth; hud.classList.add('hurt'); }
      puff(e.clientX, e.clientY, { n: 4, inks: ['#e3262b', '#a0141b'], size: [3, 5], up: 26, wide: 26, drop: 40, time: 450 });
      if (hits === 5) chat([[`<${me()}> `, '#ffffff'], ['ow', '#ffffff']]);
      if (hits === 12) { hits = 0; chat([[me(), '#ffffff'], [me() === 'You' ? ' were slain by curiosity' : ' was slain by curiosity', '#ffffff']]); }
    });
  }
  window.LitEggs = { puff, chat };
})();
