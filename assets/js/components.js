/* ==========================================================================
   components.js: site header, footer, settings menu and the settings store.
   This file is the ONLY owner of user settings (theme, colour assist, contrast,
   font, icon style, sound, shortcuts). Pages react to changes by listening for:
     document.addEventListener('lit:settings', e => { e.detail.key, e.detail.value })
   lit-boot.js (in <head>) applies the saved values before first paint.
   ========================================================================== */
(function () {
  if (window.__litComponents) return;           // never wire things twice
  window.__litComponents = true;

  const ICON = {
    sun: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`,
    moon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
    soundOn: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    soundOff: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
    cog: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
    heart: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.3C1.2 8.4 3.3 5 6.8 5c2 0 3.4 1 4.2 2.3h2C13.8 6 15.2 5 17.2 5c3.5 0 5.6 3.4 4.3 6.7C19.5 16.4 12 21 12 21z"/></svg>`,
    chevron: `<svg class="chevron-arrow" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`,
  };
  // Older page code reads these globals.
  window.sunIcon = ICON.sun; window.moonIcon = ICON.moon;

  /* ---------------- settings store ---------------- */
  const LIGHT_THEMES = ['light', 'cherry'];
  const DEFAULTS = { theme: 'dark', a11y: 'default', contrast: 'off', font: 'default', icons: 'theme', sfx: 'on', shortcuts: 'on', music: 'off' };
  const KEYS = { theme: 'litstats_theme', a11y: 'site-a11y', contrast: 'site-a11y-contrast', font: 'litstats_font_mode', icons: 'litstats_icon_mode', sfx: 'litstats_sfx', shortcuts: 'litstats_shortcuts', music: 'litstats_music' };

  function read(key) {
    try {
      const v = localStorage.getItem(KEYS[key]);
      if (key === 'contrast') return v === 'high' ? 'high' : 'off';
      return v || DEFAULTS[key];
    } catch (e) { return DEFAULTS[key]; }
  }
  function store(key, value) {
    try {
      const isDefault = value === DEFAULTS[key] && key !== 'theme' && key !== 'sfx';
      if (key === 'contrast') value === 'high' ? localStorage.setItem(KEYS.contrast, 'high') : localStorage.removeItem(KEYS.contrast);
      else if (isDefault) localStorage.removeItem(KEYS[key]);
      else localStorage.setItem(KEYS[key], value);
    } catch (e) {}
  }
  // Faithful Pixel is a members' font: it applies while litstats_member_until is in the future (lit-cosmetics.js keeps
  // that up to date), otherwise the saved choice shows as Minecraft Pixel until the membership is back.
  const isMember = () => { try { return Number(localStorage.getItem('litstats_member_until') || 0) > Date.now(); } catch (e) { return false; } };
  const effectiveFont = (v) => (v === 'faithful' && !isMember() ? 'minecraft' : v);
  // Put a setting on <html> so CSS can react. Mirrors lit-boot.js.
  function reflect(key, value) {
    const d = document.documentElement;
    if (key === 'theme') {
      d.setAttribute('data-theme', value);
      d.classList.toggle('light-theme', LIGHT_THEMES.includes(value));
    } else if (key === 'a11y') {
      value === 'default' ? d.removeAttribute('data-a11y') : d.setAttribute('data-a11y', value);
    } else if (key === 'contrast') {
      value === 'high' ? d.setAttribute('data-a11y-contrast', 'high') : d.removeAttribute('data-a11y-contrast');
    } else if (key === 'font') {
      // "faithful" reuses every Minecraft-font rule (data-font="minecraft") and swaps the face (data-font-face)
      const f = effectiveFont(value);
      f === 'default' ? d.removeAttribute('data-font') : d.setAttribute('data-font', 'minecraft');
      f === 'faithful' ? d.setAttribute('data-font-face', 'faithful') : d.removeAttribute('data-font-face');
    } else if (key === 'icons') {
      d.setAttribute('data-icons', value);
    }
  }

  const LitSettings = {
    get: read,
    isLightTheme: (t) => LIGHT_THEMES.includes(t || read('theme')),
    set(key, value) {
      if (!(key in KEYS) || read(key) === value) return;
      store(key, value);
      reflect(key, value);
      syncControls();
      document.dispatchEvent(new CustomEvent('lit:settings', { detail: { key, value } }));
    },
    onChange(fn) { document.addEventListener('lit:settings', (e) => fn(e.detail.key, e.detail.value)); },
  };
  window.LitSettings = LitSettings;

  // Legacy entry points kept so old inline handlers keep working.
  window.applyTheme = (t) => LitSettings.set('theme', t);
  window.toggleTheme = () => LitSettings.set('theme', LitSettings.isLightTheme() ? 'dark' : 'light');
  window.toggleSfx = () => {
    const on = read('sfx') === 'off';
    LitSettings.set('sfx', on ? 'on' : 'off');
    if (on && window.LitSFX) window.LitSFX.play('pop');
  };

  /* ---------------- navigation (one source for desktop, mobile and footer) ---------------- */
  const MI = (item) => `https://api.minecraftitems.xyz/api/item/${item}?size=2&glint=false`;
  const NAV = [
    { label: 'Trackers', items: [
      { href: 'ap.html', icon: 'img/diamond.png', label: 'AP Tracker', player: true },
      { href: 'quest.html', icon: 'img/book.png', label: 'Quest Tracker', player: true },
      { href: 'megawalls.html', icon: 'img/games/MegaWalls-64.png', label: 'Mega Walls', player: true },
      { href: 'skywars.html', icon: 'img/games/Skywars-64.png', label: 'SkyWars', player: true },
      { href: 'bedwars.html', icon: 'img/games/BedWars-64.png', label: 'Bed Wars', player: true },
      { href: 'mm.html', icon: 'img/games/MurderMystery-64.png', label: 'Murder Mystery', player: true },
      { href: 'blitz.html', icon: 'img/games/SG-64.png', label: 'Blitz SG', player: true },
    ] },
    { label: 'Leaderboards', items: [
      { href: 'aplb.html', icon: 'img/diamond_block.png', label: 'Achievements' },
      { href: 'questlb.html', icon: 'img/xp.png', label: 'Quests' },
      { href: 'ranking.html', icon: 'img/mm/iron_sword.png', label: 'Global Ranking', player: true },
    ] },
    { href: 'armor.html', label: 'Armor Checker' },
  ];
  // Footer columns: the menu groups, plus one "Tools" column for the single links.
  const FOOTER = [
    ...NAV.filter((n) => n.items),
    { label: 'Tools', items: NAV.filter((n) => !n.items) },
  ];

  const here = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  const isHere = (href) => href.replace(/\.html(\?.*)?$/, '') === here && (href.split('?')[1] || '') === (new URLSearchParams(location.search).get('tab') ? 'tab=' + new URLSearchParams(location.search).get('tab') : '');
  const linkAttrs = (l) => `href="${l.href}"${l.player ? ' data-player-link' : ''}${isHere(l.href) ? ' aria-current="page"' : ''}`;
  const img = (src) => `<img src="${src}" alt="" loading="lazy" decoding="async">`;

  const desktopNav = NAV.map((n) => n.items
    ? `<div class="nav-dropdown-wrapper">
        <button type="button" class="nav-btn nav-dropdown-btn${n.items.some((i) => isHere(i.href)) ? ' active' : ''}" aria-haspopup="true">${n.label} ${ICON.chevron}</button>
        <div class="nav-dropdown-menu">${n.items.map((i) => `<a ${linkAttrs(i)}>${img(i.icon)} ${i.label}</a>`).join('')}</div>
      </div>`
    : `<a class="nav-btn${isHere(n.href) ? ' active' : ''}" ${linkAttrs(n)}>${n.label}</a>`).join('');

  const mobileNav = NAV.map((n) => n.items
    ? `<div class="mobile-accordion">
        <button type="button" class="nav-btn mobile-accordion-header" onclick="toggleMobileAccordion(this)" aria-expanded="false"><span>${n.label}</span>${ICON.chevron}</button>
        <div class="mobile-accordion-body hidden">${n.items.map((i) => `<a class="nav-btn sub-link" ${linkAttrs(i)}>${img(i.icon)} ${i.label}</a>`).join('')}</div>
      </div>`
    : `<a class="nav-btn" ${linkAttrs(n)}>${n.label}</a>`).join('');

  const select = (id, label, opts) => `
    <div class="settings-item">
      <label for="${id}">${label}</label>
      <select id="${id}" class="todo-select" style="width:100%">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
    </div>`;
  const toggle = (id, label) => `
    <div class="settings-item-row">
      <label for="${id}">${label}</label>
      <label class="toggle-switch"><input type="checkbox" id="${id}"><span class="slider"></span></label>
    </div>`;

  function headerHTML() {
    const sfxOn = read('sfx') !== 'off';
    const light = LitSettings.isLightTheme();
    return `
    <header class="site-header">
      <div class="header-inner">
        <a class="logo" href="index.html">
          <img src="img/lq-favicon.png" alt="" style="width:30px;height:30px;border-radius:6px">
          <span class="logo-text">LitStats</span>
        </a>
        <nav class="nav-links desktop-nav" aria-label="Main">${desktopNav}</nav>
        <div class="header-controls">
          <a class="support-btn" id="supportBtn" href="supporter.html" title="Support LitStats: name effects, badges and more">${ICON.heart}<span>Support</span></a>
          <div class="settings-menu-container">
            <button id="global-settings-btn" class="icon-btn settings-toggle-btn" aria-label="Site settings" title="Site settings" aria-expanded="false" aria-controls="global-settings-dropdown" type="button" onclick="toggleGlobalSettings(event)">${ICON.cog}</button>
            <div id="global-settings-dropdown" class="settings-dropdown-menu hidden" role="dialog" aria-label="Site settings">
              <div class="settings-account hidden" id="settings-account">
                <span class="settings-account-who" id="settings-account-who"></span>
                <button type="button" class="settings-signout" id="settings-signout">Sign out</button>
              </div>
              ${select('theme-selector', 'Site Theme', [['dark', 'Dark Ember'], ['midnight', 'Stealth'], ['amethyst', 'Amethyst'], ['light', 'Light Ember'], ['cherry', 'Cherry Blossom'], ['minecraft', 'Minecraft']])}
              ${select('a11y-palette-select', 'Colour Assist', [['default', 'Default'], ['protan-deutan', 'Red-Green Assist'], ['tritan', 'Blue-Yellow Assist']])}
              ${select('global-icon-mode', 'Game Icon Style', [['theme', 'Theme Default'], ['classic', 'Classic Minecraft Items'], ['modern', 'Modern Badges']])}
              ${select('global-font-mode', 'Font Style', [['default', 'Default Modern'], ['minecraft', 'Minecraft Pixel'], ['faithful', 'Faithful Pixel (members)']])}
              ${toggle('sfx-toggle', 'Sound Effects')}
              ${select('music-selector', 'Music', [['off', 'Off'], ['cipher', 'Cipher (all of LitStats)']])}
              ${toggle('shortcuts-toggle', 'Keyboard Shortcuts')}
              ${toggle('a11y-contrast-toggle', 'High Contrast')}
            </div>
          </div>
          <div class="sfx-wrap" id="sfxWrap">
            <button class="theme-toggle sfx-toggle${sfxOn ? '' : ' is-muted'}" id="sfxBtn" type="button"
              aria-pressed="${!sfxOn}" aria-label="${sfxOn ? 'Mute sounds' : 'Unmute sounds'}" title="${sfxOn ? 'Mute sounds' : 'Unmute sounds'}">${sfxOn ? ICON.soundOn : ICON.soundOff}</button>
            <div class="sfx-pop" role="group" aria-label="Volume"><label class="sfx-row"><span>Sound</span><input type="range" id="sfx-volume" min="0" max="100" step="5" value="60" aria-label="Sound volume"></label><label class="sfx-row"><span>Music</span><input type="range" id="music-volume" min="0" max="100" step="5" value="40" aria-label="Music volume"></label></div>
          </div>
          <button class="theme-toggle" id="themeBtn" type="button" onclick="toggleTheme()" aria-label="Toggle light/dark theme" title="Toggle light/dark theme">${light ? ICON.moon : ICON.sun}</button>
          <button class="mobile-menu-btn" type="button" aria-label="Open navigation menu" aria-expanded="false" onclick="toggleMobileNav(event)">☰</button>
        </div>
      </div>
      <nav class="mobile-nav" id="mobileNav" aria-label="Main">${mobileNav}</nav>
    </header>`;
  }

  function footerHTML() {
    return `
    <footer class="site-footer">
      <div class="footer-content">
        <div class="footer-top">
          <div class="footer-about">
            <a class="footer-brand" href="index.html"><img src="img/lq-favicon.png" alt="" class="footer-logo"><span>LitStats</span></a>
            <p class="footer-tagline">Hypixel stats, trackers and leaderboards.</p>
            <a class="footer-support" href="supporter.html"${isHere('supporter.html') ? ' aria-current="page"' : ''}>${ICON.heart}<span>Support LitStats</span></a>
          </div>
          <nav class="footer-cols" aria-label="Footer">${FOOTER.map((g) => `
            <div class="footer-col"><p class="footer-heading">${g.label}</p>${g.items.map((l) => `<a ${linkAttrs(l)}>${l.label}</a>`).join('')}</div>`).join('')}
          </nav>
        </div>
        <div class="footer-bottom">&copy; ${new Date().getFullYear()} LitPhoenix. Not affiliated with Hypixel or Mojang.</div>
      </div>
    </footer>`;
  }

  /* ---------------- "made by" credit ----------------
     On every page, just above the footer. global.css makes it ride the bottom-left corner while you scroll and come to
     rest there; hovering (or tabbing to) it lists the people and services that helped. */
  const CREDITS = [
    ['Brooke', 'Life advice'], ['Stuffy', 'Maxed games logic'], ['Mo', 'Life advice & icon design'], ['tobias49', 'Feature ideas'],
    ['Melongan', "Angel's Descent & MM trees"], ['Unsplash', 'Background textures'], ['Minotar & Vzge', 'Avatar rendering'],
    ['Nadeshiko', 'Data archiving'], ['PlayerDB', 'UUID resolution'], ['Vercel', 'Hosting'],
    ['Kevin MacLeod', '"Cipher" music, CC BY 4.0', 'https://incompetech.com'], ['Kenney', 'Sound effects, CC0', 'https://kenney.nl'],
    ['rubberduck, AntumDeluge', 'Lit Mines sounds, CC0', 'https://opengameart.org'], ['cynicmusic, omfgdude, qubodup', 'Lit Mines songs, CC0', 'https://opengameart.org'],
    ['kurt, looneybits, Zane Little Music', 'Lit Mines songs, CC0', 'https://opengameart.org'],
  ];
  /* RULE: every credit on the site (art, music, sound, data, people) lives in this list and its tooltip, never in a page's own HTML. */
  function creditHTML() {
    return `
    <div class="made-by-tag">
      <img src="https://minotar.net/helm/ddc92083ea134a11a5ddd2a7edcde137/40.png" alt="" width="20" height="20" decoding="async" onerror="this.remove()">
      <span>made by <a href="https://namemc.com/profile/litphoenix.1" target="_blank" rel="noopener" aria-describedby="lit-credits">litphoenix</a></span>
      <div class="credits-tooltip" id="lit-credits" role="tooltip">
        <p class="credits-title">LitStats credits</p>
        <ul>${CREDITS.map((c) => `<li><strong>${c[2] ? `<a href="${c[2]}" target="_blank" rel="noopener">${c[0]}</a>` : c[0]}</strong><span>${c[1]}</span></li>`).join('')}</ul>
      </div>
    </div>`;
  }

  /* ---------------- menus ---------------- */
  window.toggleMobileAccordion = function (btn) {
    const body = btn.nextElementSibling;
    if (!body) return;
    const open = body.classList.toggle('hidden') === false;
    btn.setAttribute('aria-expanded', String(open));
    const arrow = btn.querySelector('.chevron-arrow');
    if (arrow) arrow.style.transform = open ? 'rotate(180deg)' : '';
  };

  function closeSettings() {
    const menu = document.getElementById('global-settings-dropdown');
    if (menu) menu.classList.add('hidden');
    const btn = document.getElementById('global-settings-btn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  window.toggleMobileNav = function (e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    closeSettings();
    const nav = document.getElementById('mobileNav');
    if (!nav) return;
    const open = nav.classList.toggle('open');
    const btn = document.querySelector('.mobile-menu-btn');
    if (btn) btn.setAttribute('aria-expanded', String(open));
  };

  window.toggleGlobalSettings = function (e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    const mobNav = document.getElementById('mobileNav');
    if (mobNav) mobNav.classList.remove('open');
    const menu = document.getElementById('global-settings-dropdown');
    if (!menu) return;
    const open = menu.classList.toggle('hidden') === false;
    const btn = document.getElementById('global-settings-btn');
    if (btn) btn.setAttribute('aria-expanded', String(open));
  };

  document.addEventListener('click', (e) => {
    const menu = document.getElementById('global-settings-dropdown');
    const btn = document.getElementById('global-settings-btn');
    if (menu && !menu.classList.contains('hidden') && !menu.contains(e.target) && !(btn && btn.contains(e.target))) closeSettings();
    const mobNav = document.getElementById('mobileNav');
    const mobBtn = document.querySelector('.mobile-menu-btn');
    if (mobNav && mobNav.classList.contains('open') && !mobNav.contains(e.target) && !(mobBtn && mobBtn.contains(e.target))) mobNav.classList.remove('open');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const menu = document.getElementById('global-settings-dropdown');
    if (menu && !menu.classList.contains('hidden')) { closeSettings(); document.getElementById('global-settings-btn')?.focus(); }
  });

  /* ---------------- player-aware links ---------------- */
  // Rewrites nav/footer links to tracker pages so they open the player being viewed.
  window.syncNavigationLinks = function (name) {
    const n = String(name || '').trim();
    document.querySelectorAll('a[data-player-link]').forEach((a) => {
      const [base, qs] = a.getAttribute('href').split('?');
      const q = new URLSearchParams(qs || '');
      if (n) q.set('player', n); else q.delete('player');
      const rest = q.toString();
      a.setAttribute('href', rest ? `${base}?${rest}` : base);
    });
  };

  /* ---------------- account / support button ---------------- */
  const escText = (t) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function setAccount(u) {
    const b = document.getElementById('supportBtn'); if (!b) return;
    if (u) { b.innerHTML = (u.avatar ? `<img src="${escText(u.avatar)}" alt="">` : ICON.heart) + `<span>${escText(u.name || 'Account')}</span>`; b.title = 'Your supporter perks'; b.classList.add('signed-in'); }
    else { b.innerHTML = ICON.heart + '<span>Support</span>'; b.title = 'Support LitStats: name effects, badges and more'; b.classList.remove('signed-in'); }
    // settings menu: who is signed in + Sign out
    const box = document.getElementById('settings-account'), who = document.getElementById('settings-account-who');
    if (!box || !who) return;
    box.classList.toggle('hidden', !u);
    who.innerHTML = u ? `${u.avatar ? `<img src="${escText(u.avatar)}" alt="" width="28" height="28">` : ''}<span><b>${escText(u.name || 'Account')}</b><small>Signed in with Discord</small></span>` : '';
    const out = document.getElementById('settings-signout');
    if (out) { out.disabled = false; out.textContent = 'Sign out'; }
  }
  function paintAccount(n = 0) {
    if (!window.LitAuth) { if (n < 40) setTimeout(() => paintAccount(n + 1), 250); return; }
    window.LitAuth.getUser().then(setAccount); window.LitAuth.onChange(setAccount);
  }
  document.addEventListener('click', async (e) => {
    const out = e.target.closest('#settings-signout');
    if (!out || !window.LitAuth) return;
    out.disabled = true; out.textContent = 'Signing out…';
    await window.LitAuth.logout();                     // fires litauth:change -> setAccount(null) hides this row
    if (window.LitSFX) window.LitSFX.play('pop');
  });

  /* ---------------- loader ---------------- */
  function initLoader() {
    if (document.getElementById('global-loader')) return;
    const loader = document.createElement('div');
    loader.id = 'global-loader';
    loader.innerHTML = `<img src="img/loading.gif" alt="" class="litstats-loader-gif"><span id="global-loader-text">Loading...</span>`;
    document.body.appendChild(loader);
  }
  window.showLoader = (text = 'Loading...') => {
    initLoader();
    const label = document.getElementById('global-loader-text');
    if (label) label.textContent = text;
    document.getElementById('global-loader')?.classList.add('active');
  };
  window.hideLoader = () => document.getElementById('global-loader')?.classList.remove('active');

  /* ---------------- controls <-> settings ---------------- */
  function syncControls() {
    const $ = (id) => document.getElementById(id);
    if ($('theme-selector')) $('theme-selector').value = read('theme');
    if ($('a11y-palette-select')) $('a11y-palette-select').value = read('a11y');
    if ($('global-icon-mode')) $('global-icon-mode').value = read('icons');
    if ($('global-font-mode')) {
      const fs = $('global-font-mode'), faithful = fs.querySelector('option[value="faithful"]');
      if (faithful) { faithful.disabled = !isMember(); faithful.title = isMember() ? '' : 'For LitStats members (litstats.com/supporter)'; }
      fs.value = effectiveFont(read('font'));
    }
    if ($('sfx-toggle')) $('sfx-toggle').checked = read('sfx') !== 'off';
    if ($('sfx-volume') && window.LitSFX) $('sfx-volume').value = window.LitSFX.volume;
    if ($('music-selector')) $('music-selector').value = read('music');
    if ($('music-volume') && window.LitMusic) $('music-volume').value = window.LitMusic.volume;
    if ($('shortcuts-toggle')) $('shortcuts-toggle').checked = read('shortcuts') !== 'off';
    if ($('a11y-contrast-toggle')) $('a11y-contrast-toggle').checked = read('contrast') === 'high';

    const sfxOn = read('sfx') !== 'off';
    const sfxBtn = $('sfxBtn');
    if (sfxBtn) {
      sfxBtn.innerHTML = sfxOn ? ICON.soundOn : ICON.soundOff;
      const label = sfxOn ? 'Mute sounds' : 'Unmute sounds';
      sfxBtn.title = label; sfxBtn.setAttribute('aria-label', label);
      sfxBtn.setAttribute('aria-pressed', String(!sfxOn));
      sfxBtn.classList.toggle('is-muted', !sfxOn);
    }
    const themeBtn = $('themeBtn');
    if (themeBtn) themeBtn.innerHTML = LitSettings.isLightTheme() ? ICON.moon : ICON.sun;
  }

  function wireControls() {
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('change', fn); };
    on('theme-selector', (e) => LitSettings.set('theme', e.target.value));
    on('a11y-palette-select', (e) => LitSettings.set('a11y', e.target.value));
    on('global-icon-mode', (e) => LitSettings.set('icons', e.target.value));
    on('global-font-mode', (e) => LitSettings.set('font', e.target.value));
    on('sfx-toggle', (e) => { LitSettings.set('sfx', e.target.checked ? 'on' : 'off'); if (e.target.checked && window.LitSFX) window.LitSFX.play('pop'); });
    /* the speaker button: a click mutes, and its volume slider opens on hover or focus.
       A finger cannot hover, so on touch the first tap opens the slider and the next one mutes. */
    const sfxWrap = document.getElementById('sfxWrap'), sfxBtn = document.getElementById('sfxBtn');
    if (sfxWrap && sfxBtn) {
      let touch = false;
      sfxBtn.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; });
      sfxBtn.addEventListener('click', () => {
        if (touch && !sfxWrap.classList.contains('open')) { sfxWrap.classList.add('open'); return; }
        window.toggleSfx();
      });
      document.addEventListener('pointerdown', (e) => { if (!sfxWrap.contains(e.target)) sfxWrap.classList.remove('open'); });
    }
    const vol = document.getElementById('sfx-volume');
    if (vol) {
      let t = 0;
      vol.addEventListener('input', () => { if (window.LitSFX) { window.LitSFX.setVolume(Number(vol.value)); clearTimeout(t); t = setTimeout(() => window.LitSFX.play('pop'), 120); } });
    }
    on('music-selector', (e) => LitSettings.set('music', e.target.value));
    const mvol = document.getElementById('music-volume');
    if (mvol) mvol.addEventListener('input', () => { if (window.LitMusic) window.LitMusic.setVolume(Number(mvol.value)); });
    on('shortcuts-toggle', (e) => LitSettings.set('shortcuts', e.target.checked ? 'on' : 'off'));
    on('a11y-contrast-toggle', (e) => LitSettings.set('contrast', e.target.checked ? 'high' : 'off'));
    syncControls();
  }

  // Apply everything once (covers pages that don't load lit-boot.js yet).
  Object.keys(KEYS).forEach((k) => reflect(k, read(k)));
  // membership checked or changed (sign-in, sign-out, a new month on Ko-fi): re-apply the font and the menu
  document.addEventListener('lit:member', () => { reflect('font', read('font')); syncControls(); });

  function injectLayout() {
    if (!document.querySelector('.site-header')) document.body.insertAdjacentHTML('afterbegin', headerHTML());
    if (!document.querySelector('.made-by-tag')) document.body.insertAdjacentHTML('beforeend', creditHTML());
    // a page with its own compact footer (data-mini-footer, Lit Mines) skips the full one
    if (!document.querySelector('.site-footer') && !document.body.hasAttribute('data-mini-footer')) document.body.insertAdjacentHTML('beforeend', footerHTML());
    initLoader();
    wireControls();
    // Player suggestions (heads, recents, leaderboard names) for any <input data-player-search>.
    if (document.querySelector('input[data-player-search]') && !window.LitSearch && !document.querySelector('script[data-lit-search]')) {
      const s = document.createElement('script'); s.src = 'assets/js/lit-search.js?v=0bd333b6'; s.defer = true; s.dataset.litSearch = '1';
      document.head.appendChild(s);
    }
    // Supporter looks on player names + Discord sign-in (deferred; does nothing when there are no supporters).
    if (!window.LitCosmetics && !document.querySelector('script[data-lit-cosmetics]')) {
      const s = document.createElement('script'); s.src = 'assets/js/lit-cosmetics.js?v=2d304e7c'; s.defer = true; s.dataset.litCosmetics = '1';
      document.head.appendChild(s);
    }
    paintAccount();
    const p = new URLSearchParams(location.search).get('player');
    if (p) window.syncNavigationLinks(p);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectLayout);
  else injectLayout();
})();
