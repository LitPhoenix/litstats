/* home.js: page script for index.html (moved out of the HTML so browsers can cache it). Loaded at the same spot, so it runs exactly as before. */
    // ---- Search platforms -------------------------------------------------
    // Edit routes here. {p} is replaced with the URL-encoded username.
    const PLATFORMS = [
      { id: 'ap',    label: 'AP Tracker',     icon: 'img/diamond.png',                 url: '/ap?player={p}' },
      { id: 'quest', label: 'Quest Tracker',  icon: 'img/book.png',                      url: '/quest?name={p}' },
      { id: 'rank',  label: 'Ranking',        icon: 'img/mm/iron_sword.png',           url: '/ranking?player={p}' },
      { id: 'blitz', label: 'Blitz',          icon: 'img/games/SG-64.png', game: 'Blitz',             url: '/blitz?player={p}' },
      { id: 'bw',    label: 'Bed Wars',       icon: 'img/games/BedWars-64.png', game: 'Bed Wars',        url: '/bedwars?player={p}' },
      { id: 'sw',    label: 'SkyWars',        icon: 'img/games/Skywars-64.png', game: 'SkyWars',        url: '/skywars?player={p}' },
      { id: 'mm',    label: 'Murder Mystery', icon: 'img/games/MurderMystery-64.png', game: 'Murder Mystery',  url: '/mm?player={p}' },
      { id: 'bb',    label: 'Build Battle',   icon: 'img/games/BuildBattle-64.png', game: 'Build Battle',    url: '/buildbattle?player={p}' }
    ];

    const DICE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/></svg>';

    let selectedPlatform = PLATFORMS[0];

    function buildUrl(platform, name) {
      return platform.url.replace('{p}', encodeURIComponent(name));
    }

    function getName() {
      return document.getElementById('portSearch').value.trim();
    }

    function showError(msg) {
      const err = document.getElementById('portError');
      err.textContent = msg;
      err.style.display = msg ? 'block' : 'none';
    }

    // ---- Dropdown ---------------------------------------------------------
    function updateTrigger() {
      const trig = document.getElementById('platformTrigger');
      const ti = document.getElementById('triggerIcon'); ti.src = selectedPlatform.game ? LitIcons.game(selectedPlatform.game) : selectedPlatform.icon; if (selectedPlatform.game) ti.dataset.gameIcon = selectedPlatform.game; else delete ti.dataset.gameIcon;
      document.getElementById('triggerLabel').textContent = selectedPlatform.label;
      trig.title = selectedPlatform.label;
      trig.setAttribute('aria-label', 'Search in: ' + selectedPlatform.label);
    }

    function renderPlatformMenu() {
      const menu = document.getElementById('platformMenu');
      menu.innerHTML = '';
      PLATFORMS.forEach(pl => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'platform-item';
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', pl.id === selectedPlatform.id);
        b.innerHTML = `<img src="${pl.game ? LitIcons.game(pl.game) : pl.icon}"${pl.game ? ` data-game-icon="${pl.game}"` : ""} alt=""><span>${pl.label}</span><span class="route">${pl.url.split('?')[0]}</span>`;
        b.onclick = () => selectPlatform(pl);
        menu.appendChild(b);
      });
      const div = document.createElement('div');
      div.className = 'platform-divider';
      menu.appendChild(div);
      const lucky = document.createElement('button');
      lucky.type = 'button';
      lucky.className = 'platform-item lucky';
      lucky.innerHTML = `${DICE_SVG}<span>I'm Feeling Lucky</span><span class="route">random page</span>`;
      lucky.onclick = feelingLucky;
      menu.appendChild(lucky);
    }

    function setMenuOpen(open) {
      const wrap = document.getElementById('platformSelect');
      wrap.classList.toggle('open', open);
      document.getElementById('platformTrigger').setAttribute('aria-expanded', open);
    }

    function togglePlatformMenu(e) {
      e.stopPropagation();
      const open = !document.getElementById('platformSelect').classList.contains('open');
      setMenuOpen(open);
      if (open) {
        const sel = document.querySelector('#platformMenu .platform-item[aria-selected="true"]');
        if (sel) sel.focus();
      }
    }

    function selectPlatform(pl) {
      selectedPlatform = pl;
      updateTrigger();
      renderPlatformMenu();
      setMenuOpen(false);
      document.getElementById('portSearch').focus();
    }

    function initPlatformSelect() {
      updateTrigger();
      renderPlatformMenu();
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#platformSelect')) setMenuOpen(false);
      });
      document.getElementById('platformSelect').addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { setMenuOpen(false); document.getElementById('platformTrigger').focus(); return; }
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        const items = Array.from(document.querySelectorAll('#platformMenu .platform-item'));
        const i = items.indexOf(document.activeElement);
        if (i === -1 && e.key === 'ArrowDown') { setMenuOpen(true); items[0].focus(); }
        else if (i !== -1) { items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
        e.preventDefault();
      });
    }

    // ---- Actions ----------------------------------------------------------
    function goToSearch() {
      const val = getName();
      if (!val) { showError('Please enter a username.'); return; }
      showError('');
      window.location.href = buildUrl(selectedPlatform, val);
    }
    window.goToCabinet = goToSearch; // keep the old name working for any other script

    // Username stays as typed; only the destination page is random.
    function feelingLucky() {
      const name = getName();
      setMenuOpen(false);
      if (!name) {
        showError("Enter a username first, then I'll pick the page.");
        document.getElementById('portSearch').focus();
        return;
      }
      showError('');
      const pick = PLATFORMS[Math.floor(Math.random() * PLATFORMS.length)];
      selectedPlatform = pick;
      updateTrigger();
      renderPlatformMenu();
      document.getElementById('portStatus').textContent = `🎲 Taking ${name} to ${pick.label}...`;
      setTimeout(() => { window.location.href = buildUrl(pick, name); }, 700);
    }

    document.addEventListener('DOMContentLoaded', () => {
      initPlatformSelect();
      const searchInput = document.getElementById('portSearch');
      if (searchInput) {
        if (window.matchMedia('(max-width: 520px)').matches) searchInput.placeholder = 'e.g. litphoenix';   // the long one cuts off on phones
        searchInput.addEventListener('input', (e) => {
          if (typeof window.syncNavigationLinks === 'function') {
            window.syncNavigationLinks(e.target.value.trim());
          }
        });

        // Carryover Auto-Fill
        const params = new URLSearchParams(window.location.search);
        const playerParam = params.get('player') || params.get('uuid') || sessionStorage.getItem('active_player_session') || (window.LitPin && LitPin.get());
        if (playerParam) {
          searchInput.value = playerParam;
          if (typeof window.syncNavigationLinks === 'function') {
            window.syncNavigationLinks(playerParam);
          }
        }
      }
    });

    // ---- Mini leaderboards ------------------------------------------------
    const API_BASE = LitAPI.base;
    const LB_ROWS = 5;
    const hourKey = () => Math.floor(Date.now() / 3600000);
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmtNum = (n) => Number(n || 0).toLocaleString();

    function lbRows(list) {
      if (!list.length) return '<div class="mini-lb-msg">No data yet.</div>';
      return list.slice(0, LB_ROWS).map((p, i) => `
        <a class="mini-lb-row" href="${p.href}" data-cos-row>
          <span class="pos">#${i + 1}</span>
          <img src="https://visage.surgeplay.com/bust/${esc(p.uuid || p.name)}" onerror="this.onerror=null;this.src='https://minotar.net/helm/${esc(p.name)}/24'" alt="">
          <span class="nm" data-cos="${esc(p.uuid || '')}">${esc(p.name)}</span>
          <span class="val">${p.value}</span>
        </a>`).join('');
    }
    function setSlide(key, html, isErr) {
      const body = document.querySelector(`.mini-lb-slide[data-key="${key}"] .mini-lb-body`);
      if (!body) return;
      body.innerHTML = isErr ? `<div class="mini-lb-msg err">${html}</div>` : html;
    }
    const flatPlayers = (data) => (data.country_leaderboard || []).flatMap(c => c.top_players || []);
    const dedupe = (arr) => Array.from(new Map(arr.map(p => [p.uuid || p.username, p])).values());

    async function loadRankLb() {
      try {
        const res = await fetch(`${API_BASE}/api/rank?stat=total&limit=${LB_ROWS}`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const d = await res.json();
        const list = (d.entries || []).map(p => ({
          name: p.username, uuid: p.uuid, value: `${fmtNum(Math.round(p.value))} <small>points</small>`,
          href: `/ranking?player=${encodeURIComponent(p.username)}`
        }));
        if (!list.length) throw new Error('empty');
        setSlide('rank', lbRows(list));
      } catch (err) { setSlide('rank', 'Failed to load ranking preview.', true); }
    }

    async function loadQuestLb() {
      try {
        const res = await fetch(`questers_data.json?v=${hourKey()}`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const list = dedupe(flatPlayers(await res.json()))
          .sort((a, b) => (b.current_quests || 0) - (a.current_quests || 0))
          .map(p => ({ name: p.username, uuid: p.uuid, value: `${fmtNum(p.current_quests)} <small>quests</small>`, href: `/quest?name=${encodeURIComponent(p.username)}` }));
        setSlide('quest', lbRows(list));
      } catch (err) { setSlide('quest', 'Failed to load leaderboard preview.', true); }
    }

    async function loadApLb() {
      try {
        const res = await fetch(`ap_hunters_data.json?v=${hourKey()}`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const list = dedupe(flatPlayers(await res.json()))
          .sort((a, b) => (b.current_ap || 0) - (a.current_ap || 0))
          .map(p => ({ name: p.username, uuid: p.uuid, value: `${fmtNum(p.current_ap)} <small>AP</small>`, href: `/ap?player=${encodeURIComponent(p.username)}` }));
        setSlide('ap', lbRows(list));
      } catch (err) { setSlide('ap', 'Failed to load leaderboard preview.', true); }
    }

    // Same counting rules as maxgames.js: top-level games, SkyClash / Crazy Walls are bonus notches, Seasonal needs every part.
    async function loadMaxGamesLb() {
      try {
        const [staticRes, liveRes] = await Promise.allSettled([
          fetch(`max_games_data.json?v=${hourKey()}`),
          fetch(`${API_BASE}/api/maxgames`).then(r => (r.ok ? r.json() : null)),
        ]);
        if (staticRes.status !== 'fulfilled' || !staticRes.value.ok) throw new Error('Data fetch failed');
        const data = await staticRes.value.json();
        const EXTRA = new Set(['skyclash', 'crazywalls']);
        const byId = Object.fromEntries(data.catalog.map(g => [g.id, g]));
        const badgeToId = Object.fromEntries(data.catalog.filter(g => !g.derived).map(g => [g.badge, g.id]));
        data.games = data.games || {};

        if (liveRes.status === 'fulfilled' && liveRes.value) {
          for (const [uuid, rec] of Object.entries(liveRes.value.players || {})) {
            let added = false;
            for (const [badge, firstSeen] of Object.entries(rec.games || {})) {
              const id = badgeToId[badge], g = id && data.games[id];
              if (!g || (g.lastReset && firstSeen < g.lastReset)) continue;
              const s = (g._in ||= new Set(g.players.map(e => e.uuid)));
              if (!s.has(uuid)) { s.add(uuid); g.players.push({ uuid, firstSeen }); added = true; }
            }
            if (added && !data.players[uuid]) data.players[uuid] = { uuid, username: rec.username, ap: rec.ap || 0 };
          }
        }

        const gamePlayers = (id) => {
          if (data.games[id]) return data.games[id].players || [];
          const g = byId[id];
          return g && g.badge && data.games[g.badge] ? (data.games[g.badge].players || []) : [];
        };
        const seasonalParts = data.catalog.filter(g => g.parent === 'seasonal').map(g => new Set(gamePlayers(g.id).map(e => e.uuid)));
        const seasonalSet = new Set([...(seasonalParts[0] || [])].filter(u => seasonalParts.every(s => s.has(u))));
        const sets = new Map(), of = (id) => { if (!sets.has(id)) sets.set(id, new Set(gamePlayers(id).map(e => e.uuid))); return sets.get(id); };
        const has = (id, uuid) => id === 'seasonal' ? seasonalSet.has(uuid) : of(id).has(uuid);

        const top = data.catalog.filter(g => !g.parent);
        const standard = top.filter(g => !EXTRA.has(g.id));
        const extras = top.filter(g => EXTRA.has(g.id));
        const uuids = new Set();
        top.forEach(g => (g.id === 'seasonal' ? seasonalSet : gamePlayers(g.id).map(e => e.uuid)).forEach(u => uuids.add(u)));

        const list = [...uuids].filter(u => data.players[u]).map(u => {
          const std = standard.filter(g => has(g.id, u)).length;
          const ext = extras.filter(g => has(g.id, u)).length;
          return { uuid: u, std, ext, ap: data.players[u].ap || 0, name: data.players[u].username };
        }).filter(r => r.std + r.ext > 0)
          .sort((a, b) => (b.std + b.ext) - (a.std + a.ext) || b.std - a.std || b.ap - a.ap)
          .map(r => ({ name: r.name, uuid: r.uuid, value: `${r.std}${r.ext ? ` <small>+${r.ext}</small>` : ''} <small>games</small>`, href: `/ap?player=${encodeURIComponent(r.name)}` }));
        setSlide('maxgames', lbRows(list));
      } catch (err) { setSlide('maxgames', 'Failed to load leaderboard preview.', true); }
    }

    // ---- Carousel ---------------------------------------------------------
    function initMiniCarousel() {
      const track = document.getElementById('miniLbTrack');
      const slides = Array.from(track.querySelectorAll('.mini-lb-slide'));
      const dotsWrap = document.getElementById('miniLbDots');
      const titleEl = document.getElementById('miniLbTitle');
      const wrap = document.getElementById('miniLb');
      let idx = 0, timer = null, pausedUntil = 0, hovering = false, maxAsked = false;
      const maxAt = slides.findIndex((s) => s.dataset.key === 'maxgames');
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      slides.forEach((s, i) => {
        s.setAttribute('role', 'group');
        s.setAttribute('aria-label', `${i + 1} of ${slides.length}: ${s.dataset.title}`);
        const d = document.createElement('button');
        d.type = 'button';
        d.className = 'mini-lb-dot';
        d.setAttribute('aria-label', 'Show ' + s.dataset.title);
        d.onclick = () => { goTo(i); pauseAuto(12000); };
        dotsWrap.appendChild(d);
      });
      const dots = Array.from(dotsWrap.children);

      function render() {
        titleEl.textContent = slides[idx].dataset.title;
        dots.forEach((d, i) => d.classList.toggle('active', i === idx));
        if (!maxAsked && idx >= maxAt - 1) { maxAsked = true; loadMaxGamesLb(); }
      }
      function goTo(i) {
        idx = (i + slides.length) % slides.length;
        track.scrollTo({ left: slides[idx].offsetLeft - track.offsetLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
        render();
      }
      function pauseAuto(ms) { pausedUntil = Date.now() + ms; }

      document.getElementById('miniLbPrev').onclick = () => { goTo(idx - 1); pauseAuto(12000); };
      document.getElementById('miniLbNext').onclick = () => { goTo(idx + 1); pauseAuto(12000); };

      // Keep the title/dots in sync when the user swipes or scrolls
      let raf = null;
      track.addEventListener('scroll', () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          const i = Math.round(track.scrollLeft / track.clientWidth);
          if (i !== idx && i >= 0 && i < slides.length) { idx = i; render(); }
        });
      }, { passive: true });
      track.addEventListener('touchstart', () => pauseAuto(12000), { passive: true });
      track.addEventListener('wheel', () => pauseAuto(12000), { passive: true });

      wrap.addEventListener('mouseenter', () => { hovering = true; });
      wrap.addEventListener('mouseleave', () => { hovering = false; });
      wrap.addEventListener('focusin', () => pauseAuto(12000));

      // Gradual auto-advance (off for reduced-motion users)
      if (!reduceMotion) {
        timer = setInterval(() => {
          if (hovering || document.hidden || Date.now() < pausedUntil) return;
          goTo(idx + 1);
        }, 6000);
      }
      window.addEventListener('resize', () => goTo(idx));
      render();
    }

    initMiniCarousel();
    loadRankLb();
    loadQuestLb();
    loadApLb();   // max games, by far the biggest list, waits until its slide is close (see render)

    // The ??? tile: three clicks in a row (each one shatters glass) open the hidden page.
    (() => {
      const tile = document.getElementById('shadowTile');
      if (!tile) return;
      let n = 0, timer = 0;
      tile.addEventListener('click', (e) => {
        e.preventDefault();
        n++; clearTimeout(timer);
        if (window.LitSFX) LitSFX.play('glass', { volume: .35 });
        tile.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 160 });
        if (n >= 3) { n = 0; setTimeout(() => { location.href = 'limbo'; }, 450); return; }
        timer = setTimeout(() => { n = 0; }, 2500);
      });
    })();
  

/* ---- trailer: the video loads only when it is asked for. YouTube's own buttons are switched off; ours talk to it by
   message (its documented iframe API, without loading its script). ---- */
(function () {
  const box = document.getElementById('trailer'), open = document.getElementById('trailerOpen'); if (!box || !open) return;
  const YT = 'https://www.youtube-nocookie.com', I = {
    play: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>', pause: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    on: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>', off: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    x: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' };
  // a flame in pixels, drawn as rows: r red, o ember, y yellow
  const FLAME = ['....r.....', '....rr....', '...rrr..r.', '.r.rorr.r.', '.rrroorrr.', 'rrroooorrr', 'rrooyyoorr', 'rooyyyyoor', 'rooyyyyoor', '.rooyyoor.', '..rrrrrr..'];
  const flame = (c) => `<svg class="tp-flame ${c}" viewBox="0 0 10 11" shape-rendering="crispEdges" aria-hidden="true">${Object.entries({ r: '#d8330c', o: '#ff7a1f', y: '#ffd45e' }).map(([k, f]) => `<path fill="${f}" d="${FLAME.map((row, y) => [...row].map((ch, x) => (ch === k ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('')}"/>`).join('')}</svg>`;
  open.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;            // a new tab still opens YouTube
    e.preventDefault(); box.classList.add('playing'); open.hidden = true; open.style.display = 'none';
    const p = document.createElement('div'); p.className = 'tp loading'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'LitStats trailer');
    p.innerHTML = `<div class="tp-v"><iframe src="${YT}/embed/MrSQXjH-vk4?autoplay=1&controls=0&rel=0&disablekb=1&fs=0&iv_load_policy=3&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" title="LitStats trailer" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" tabindex="-1"></iframe></div>
      <div class="tp-poster">${I.play}</div><button type="button" class="tp-hit" tabindex="-1" aria-hidden="true"></button>
      <div class="tp-bar"><button type="button" data-p="play" aria-label="Pause">${I.pause}</button><button type="button" data-p="mute" aria-label="Mute">${I.on}</button><input type="range" min="0" max="100" value="60" aria-label="Volume"><a href="${open.href}" target="_blank" rel="noopener">Open on YouTube</a></div>
      <button type="button" class="tp-x" aria-label="Close the trailer">${I.x}</button>${flame('a')}${flame('b')}`;
    box.appendChild(p);
    const f = p.querySelector('iframe'), play = p.querySelector('[data-p="play"]'), mute = p.querySelector('[data-p="mute"]'), vol = p.querySelector('input'); let on = true, quiet = false, ready = false;
    const say = (func, ...args) => f.contentWindow && f.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), YT);
    const paint = () => { p.classList.toggle('paused', !on); play.innerHTML = on ? I.pause : I.play; play.setAttribute('aria-label', on ? 'Pause' : 'Play'); mute.innerHTML = quiet || vol.value === '0' ? I.off : I.on; mute.setAttribute('aria-label', quiet ? 'Unmute' : 'Mute'); };
    const flip = () => { on = !on; say(on ? 'playVideo' : 'pauseVideo'); paint(); };
    const heard = (m) => {
      if (m.source !== f.contentWindow || m.origin !== YT) return; let d; try { d = JSON.parse(m.data); } catch (x) { return; }
      if (!ready) { ready = true; say('setVolume', +vol.value); }
      const st = d.event === 'onStateChange' ? d.info : d.info && d.info.playerState; if (typeof st !== 'number') return;
      if (st === 1) { p.classList.remove('loading'); on = true; } else if (st === 2 || st === 0) { p.classList.remove('loading'); on = false; } else return;   // 1 playing, 2 paused, 0 finished
      paint();
    };
    addEventListener('message', heard);
    f.addEventListener('load', () => { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'litstats' }), YT); setTimeout(() => { if (!p.classList.contains('loading')) return; p.classList.remove('loading'); on = false; paint(); }, 6000); });   // the browser refused to start it by itself: show our play button
    p.querySelector('.tp-hit').addEventListener('click', flip); play.addEventListener('click', flip);
    mute.addEventListener('click', () => { quiet = !quiet; say(quiet ? 'mute' : 'unMute'); paint(); });
    vol.addEventListener('input', () => { quiet = false; say('unMute'); say('setVolume', +vol.value); paint(); });
    const close = () => { removeEventListener('message', heard); p.remove(); box.classList.remove('playing'); open.hidden = false; open.style.display = ''; open.focus(); };
    p.querySelector('.tp-x').addEventListener('click', close); p.addEventListener('keydown', (k) => { if (k.key === 'Escape') close(); });
    play.focus({ preventScroll: true });
  });
})();
