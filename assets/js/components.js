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
  const DEFAULTS = { theme: 'dark', a11y: 'default', contrast: 'off', font: 'default', icons: 'theme', sfx: 'on', shortcuts: 'on', music: 'off', season: 'on' };
  const KEYS = { theme: 'litstats_theme', a11y: 'site-a11y', contrast: 'site-a11y-contrast', font: 'litstats_font_mode', icons: 'litstats_icon_mode', sfx: 'litstats_sfx', shortcuts: 'litstats_shortcuts', music: 'litstats_music', season: 'litstats_season' };
  // Seasonal looks: which one is on now, if any (dates in lit-boot.js).
  const SEASON = window.LIT_SEASON || null;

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
    } else if (key === 'season') {
      SEASON && value !== 'off' ? d.setAttribute('data-season', SEASON.id) : d.removeAttribute('data-season');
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
    /** Settings that arrived from another device (lit-sync.js): show them now. */
    reload() { Object.keys(KEYS).forEach((k) => { reflect(k, read(k)); document.dispatchEvent(new CustomEvent('lit:settings', { detail: { key: k, value: read(k) } })); }); syncControls(); },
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
      { href: 'buildbattle.html', icon: 'img/games/BuildBattle-64.png', label: 'Build Battle', player: true },
    ] },
    { label: 'Leaderboards', items: [
      { href: 'aplb.html', icon: 'img/diamond_block.png', label: 'Achievements' },
      { href: 'questlb.html', icon: 'img/xp.png', label: 'Quests' },
      { href: 'ranking.html', icon: 'img/mm/iron_sword.png', label: 'Global Ranking', player: true },
    ] },
    { href: 'armor.html', label: 'Armor Checker' },
  ];
  // Footer: the trackers in three short columns, so every group is three lines tall.
  const FOOTER = [
    ...NAV.filter((n) => n.items),
    { label: 'More', items: [...NAV.filter((n) => !n.items), { href: 'supporter.html', label: 'Supporter shop' }, { href: 'index.html#trailer', label: 'Watch the trailer' }] },
  ];

  const HOWTO = ['index', 'ap', 'quest', 'megawalls', 'ranking', 'blitz', 'aplb', 'questlb', 'armor', 'bedwars', 'skywars', 'mm', 'buildbattle'];   // pages with a "How does this page work?" walk
  const here = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  const tabNow = new URLSearchParams(location.search).get('tab');
  const tabHref = tabNow && NAV.flatMap((n) => n.items || [n]).some((i) => i.href === `${here}.html?tab=${tabNow}`) ? 'tab=' + tabNow : '';   // a tab without its own menu entry marks its page
  const isHere = (href) => href.replace(/\.html(\?.*)?$/, '') === here && (href.split('?')[1] || '') === tabHref;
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
      <select id="${id}" class="todo-select">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
    </div>`;
  /** three picture buttons: opts = [value, name, picture] */
  const picks = (key, label, opts) => `
    <p class="pick-label" id="pick-${key}">${label}</p>
    <div class="pick-row" role="group" aria-labelledby="pick-${key}">${opts.map(([v, t, art]) => `<button type="button" class="pick" data-pick="${key}" data-v="${v}" aria-pressed="false">${art}<span>${t}</span></button>`).join('')}</div>`;
  const toggle = (id, label, hint) => `
    <div class="settings-item-row">
      <label for="${id}">${label}${hint ? `<small>${hint}</small>` : ''}</label>
      <label class="toggle-switch"><input type="checkbox" id="${id}"><span class="slider"></span></label>
    </div>`;

  const THEMES = [['dark', 'Dark Ember'], ['midnight', 'Stealth'], ['amethyst', 'Amethyst'], ['light', 'Light Ember'], ['cherry', 'Cherry'], ['minecraft', 'Minecraft']];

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
              <div class="settings-head"><b>Settings</b><span id="settings-saved">Saved on this device</span></div>
              <button type="button" class="settings-signin" id="settings-signin">Sign in with Discord to save your settings across different devices!</button>
              <p class="settings-group">Look</p>
              <div class="theme-swatches" id="theme-swatches" role="group" aria-label="Site theme">${THEMES.map(([v, t]) => `<button type="button" class="theme-swatch" data-theme-pick="${v}" aria-pressed="false"><i class="sw-${v}" aria-hidden="true"></i><span>${t}</span></button>`).join('')}</div>
              <select id="theme-selector" hidden aria-hidden="true" tabindex="-1">${THEMES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>
              ${picks('icons', 'Game icons', [['theme', 'Default', '<i class="pick-auto"></i>'], ['classic', 'Minecraft', '<img src="img/mc/bed.png" alt="">'], ['modern', 'Badges', '<img src="img/games/BedWars-64.png?pick" alt="">']])}
              ${picks('font', 'Font', [['default', 'Modern', '<i class="pick-aa">Aa</i>'], ['minecraft', 'Minecraft', '<i class="pick-aa mc">Aa</i>'], ['faithful', 'Faithful', '<i class="pick-aa fa">Aa</i>']])}
              <select id="global-icon-mode" hidden aria-hidden="true" tabindex="-1"><option value="theme"></option><option value="classic"></option><option value="modern"></option></select>
              <select id="global-font-mode" hidden aria-hidden="true" tabindex="-1"><option value="default"></option><option value="minecraft"></option><option value="faithful"></option></select>
              ${SEASON ? toggle('season-toggle', 'Seasonal look') : ''}
              <p class="settings-group">Sound</p>
              ${toggle('sfx-toggle', 'Sound effects')}
              ${select('music-selector', 'Music', [['off', 'Off'], ['cipher', 'Cipher']])}
              <p class="settings-group">Ease of use</p>
              ${select('a11y-palette-select', 'Colour assist', [['default', 'Off'], ['protan-deutan', 'Red and green'], ['tritan', 'Blue and yellow']])}
              ${toggle('a11y-contrast-toggle', 'High contrast')}
              ${toggle('shortcuts-toggle', 'Keyboard shortcuts')}
              ${HOWTO.includes(here) ? '<button type="button" class="settings-signin settings-howto" id="settings-howto">How does this page work?</button>' : ''}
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
          </div>
          <nav class="footer-cols" aria-label="Footer">${FOOTER.map((g) => `
            <div class="footer-col${g.items.length > 6 ? ' footer-wide' : ''}"><p class="footer-heading">${g.label}</p><div class="footer-links">${g.items.map((l) => `<a ${linkAttrs(l)}>${l.label}</a>`).join('')}</div></div>`).join('')}
          </nav>
        </div>
        <div class="footer-bottom">&copy; ${new Date().getFullYear()} LitPhoenix. Not affiliated with Hypixel or Mojang.</div>
      </div>
    </footer>`;
  }

  /* ---------------- "made by" credit ----------------
     On every page, just above the footer. global.css makes it ride the bottom-left corner while you scroll and come to
     rest there; hovering (or tabbing to) it lists the people and services that helped. */
  // [name, what for, link, Minecraft UUID]: a UUID puts the player's head in front, and still works after a name change.
  const CREDITS = [
    ['Brooke', 'Life advice', '', '3457688aa57c4d71ab9d22b04f9160db'], ['Stuffy', 'Maxed games logic', '', '2cfc8db571ed4eb3aacd53b8abff5ee2'],
    ['Mo', 'Life advice & icon design', '', '96f645ba026b4e45bc34dd8f0531334c'], ['tobias49', 'Feature ideas', '', '24132c1e1e504da499e1c2953880acd9'],
    ['Melongan', "Angel's Descent & MM trees", '', 'e20c8b534c054c3db9c079a6fd982c9b'], ['Unsplash', 'Background textures'], ['Minotar & Vzge', 'Avatar rendering'],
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
        <ul>${CREDITS.map((c) => `<li><strong>${c[3] ? `<img src="https://minotar.net/helm/${c[3]}/36.png" alt="" width="18" height="18" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'">` : ''}${c[2] ? `<a href="${c[2]}" target="_blank" rel="noopener">${c[0]}</a>` : c[0]}</strong><span>${c[1]}</span></li>`).join('')}</ul>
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
    document.getElementById('settings-signin')?.classList.toggle('hidden', !!u);
    if (u && !window.LitSync && !document.querySelector('script[data-lit-sync]')) {      // settings, pins and goals follow the sign-in
      const s = document.createElement('script'); s.src = 'assets/js/lit-sync.js?v=e2fe7048'; s.dataset.litSync = '1';
      document.head.appendChild(s);
    }
    who.innerHTML = u ? `${u.avatar ? `<img src="${escText(u.avatar)}" alt="" width="28" height="28">` : ''}<span><b>${escText(u.name || 'Account')}</b><small>Signed in with Discord</small></span>` : '';
    const out = document.getElementById('settings-signout');
    if (out) { out.disabled = false; out.textContent = 'Sign out'; }
  }
  function paintAccount(n = 0) {
    if (!window.LitAuth) { if (n < 40) setTimeout(() => paintAccount(n + 1), 250); return; }
    window.LitAuth.getUser().then(setAccount); window.LitAuth.onChange(setAccount);
  }
  document.addEventListener('click', async (e) => {
    if (e.target.closest('#settings-signin')) return window.LitAuth?.login();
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
    loader.innerHTML = `<img alt="" class="litstats-loader-gif"><span id="global-loader-text">Loading...</span>`;
    document.body.appendChild(loader);
    // the picture is fetched after the page itself, or at once if a lookup is quicker than that
    if (document.readyState === 'complete') loaderArt(); else addEventListener('load', () => setTimeout(loaderArt, 600), { once: true });
  }
  function loaderArt() { const i = document.querySelector('#global-loader img'); if (i && !i.src) i.src = 'img/loading.webp'; }
  window.showLoader = (text = 'Loading...') => {
    initLoader(); loaderArt();
    const label = document.getElementById('global-loader-text');
    if (label) label.textContent = text;
    document.getElementById('global-loader')?.classList.add('active');
  };
  window.hideLoader = () => { document.getElementById('global-loader')?.classList.remove('active'); document.documentElement.classList.remove('ls-wait'); };
  // a page that never started a lookup has nothing to wait for (ls-wait comes from lit-boot.js)
  addEventListener('load', () => setTimeout(() => { if (!document.querySelector('#global-loader.active, #mw-hero.loading')) document.documentElement.classList.remove('ls-wait'); }, 1200), { once: true });

  /* ---------------- controls <-> settings ---------------- */
  function syncControls() {
    const $ = (id) => document.getElementById(id);
    if ($('theme-selector')) $('theme-selector').value = read('theme');
    document.querySelectorAll('[data-theme-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themePick === read('theme'))));
    if ($('a11y-palette-select')) $('a11y-palette-select').value = read('a11y');
    if ($('global-icon-mode')) $('global-icon-mode').value = read('icons');
    if ($('global-font-mode')) {
      const fs = $('global-font-mode'), faithful = fs.querySelector('option[value="faithful"]');
      if (faithful) { faithful.disabled = !isMember(); faithful.title = isMember() ? '' : 'For LitStats members (litstats.com/supporter)'; }
      fs.value = effectiveFont(read('font'));
    }
    document.querySelectorAll('[data-pick]').forEach((b) => {
      const v = b.dataset.v, locked = v === 'faithful' && !isMember();
      b.setAttribute('aria-pressed', String(v === (b.dataset.pick === 'font' ? effectiveFont(read('font')) : read('icons'))));
      if (v === 'faithful') { b.setAttribute('aria-disabled', String(locked)); b.title = locked ? 'For LitStats members' : ''; }
    });
    if ($('season-toggle')) $('season-toggle').checked = read('season') !== 'off';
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
    document.getElementById('settings-howto')?.addEventListener('click', () => { document.getElementById('global-settings-dropdown').classList.add('hidden'); document.getElementById('global-settings-btn').setAttribute('aria-expanded', 'false'); LitHowTo(true); });
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('change', fn); };
    on('theme-selector', (e) => LitSettings.set('theme', e.target.value));
    document.getElementById('theme-swatches')?.addEventListener('click', (e) => { const b = e.target.closest('[data-theme-pick]'); if (b) LitSettings.set('theme', b.dataset.themePick); });
    document.getElementById('global-settings-dropdown')?.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b && b.getAttribute('aria-disabled') !== 'true') LitSettings.set(b.dataset.pick, b.dataset.v); });
    on('a11y-palette-select', (e) => LitSettings.set('a11y', e.target.value));
    on('global-icon-mode', (e) => LitSettings.set('icons', e.target.value));
    on('global-font-mode', (e) => LitSettings.set('font', e.target.value));
    on('season-toggle', (e) => LitSettings.set('season', e.target.checked ? 'on' : 'off'));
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

  /* ---------------- seasonal looks ----------------
     Decoration only (styles in global.css under "seasonal looks"): something drifting behind the page and inside the
     header, a strip of scenery along the header's bottom edge, a hat on the logo, and one small greeting per season.
     Every piece gets its own size, speed, sway and start, and the scenery is laid out anew on every visit, so nothing
     repeats. It all moves by transform and translate only, which the browser does without redrawing the page. */
  const LOOKS = {
    winter: { hi: 'Happy holidays!', text: "It's snowing on LitStats", n: 1 },
    easter: { hi: 'Happy Easter!', text: 'Petals are falling, and there are eggs in the grass', n: .7 },
    summer: { hi: "It's summer!", text: 'LitStats went to the beach', n: .6 },
    halloween: { hi: 'Happy Halloween!', text: 'The leaves are falling and the bats are out', n: .6 },
  };
  // scenery sprites: rows of letters, each a colour below
  const INK = { k: '#1d1420', o: '#f08020', O: '#b8500e', y: '#ffd35a', g: '#5fae4a', G: '#3c7a35', w: '#ffffff', p: '#ff9ec4', P: '#e0648f', b: '#7cc6f5', B: '#3a8fd0', v: '#b79aff', V: '#7f5fd6', s: '#8b8798', S: '#5d5a6c', r: '#ff6a5a', R: '#cc3f3f', t: '#e9c98a', n: '#8a5a34' };
  const DECO = {
    winter: { step: [260, 620], list: [['....g....', '...ggG...', '..wggGG..', '...ggG...', '..gggGG..', '.wwggGGw.', '..gggGGG.', '.ggggGGGG', '....n....'], ['...kkk...', '..kkkkk..', '...www...', '..wkwkw..', '...wow...', '..rrrrr..', '.wwwwwww.', '.wwwkwww.', '..wwwww..']] },
    halloween: { step: [130, 420], list: [['.....g...', '....G....', '..oOoOo..', '.okOoOko.', 'ooOoooOoo', 'oykykykyo', '.oykykyo.', '..ooooo..'], ['..sss..', '.ssssS.', '.skkkS.', '.ssssS.', '.skksS.', '.ssssS.', 'gssssSg'], ['...G...', '..oOo..', '.oooOo.', '.OoooO.', '..ooo..']] },
    easter: { step: [90, 300], list: [['..pp..', '.pppP.', 'wpwpwp', 'pwpwpP', 'ppppPP', '.pppP.'], ['..bb..', '.bbbB.', 'yyyyyy', 'bbbbBB', 'wwwwww', '.bbbB.'], ['..vv..', '.vwvV.', 'vvvvwV', 'vwvvVV', 'vvvwVV', '.vvvV.'], ['.w.w..', 'wwyww.', '.w.w..', '..g...', '..g.g.', '..gg..']] },
    summer: { step: [170, 460], list: [['...r...', '..rrR..', '.wrwRw.', 'rrwrwRR', '...n...', '...n...', '...n...', '...n...'], ['...y...', '.y.y.y.', '..yyy..', 'yyyyyyy', '..yyy..', '.yy.yy.'], ['.ppp.', 'pPpPp', 'pPpPp', '.ppp.', '..P..'], ['.G.G...', 'GgGgGG.', '..Gn.gG', '.G.n..G', '...nn..', '....n..', '....n..', '....n..']] },
  };
  const GROUND = { winter: [0, 5, .5], halloween: [1, 3, .35], easter: [1, 4, .8], summer: [1, 3, .22] };   // lowest, highest, how often it changes
  const rnd = (a, b) => a + Math.random() * (b - a);
  /** Pieces drifting down (or, in summer, bubbles rising): n of them, spread by chance. */
  function drift(n, near) {
    return Array.from({ length: Math.round(n) }, () => {
      const deep = Math.random(), size = Math.round((near ? 2 : 3) + deep * deep * (near ? 3 : 5));                 // mostly small, a few big
      const time = (near ? rnd(5, 13) : rnd(15, 36)) * (1.25 - deep * .5);                                          // big ones are closer, so faster
      return `<i class="ss-p ss-p${Math.floor(rnd(0, 3))}" style="left:${rnd(-2, 101).toFixed(1)}%;--s:${size}px;--o:${(.25 + deep * .45).toFixed(2)};--t:${time.toFixed(1)}s;--l:${(-rnd(0, time)).toFixed(1)}s;--w:${Math.round(rnd(6, near ? 16 : 46))}px;--u:${rnd(2.4, 7).toFixed(1)}s;--y:${rnd(0, 96).toFixed(0)}%"><b></b></i>`;
    }).join('');
  }
  /** The grain of the game's snow block: a 16 by 16 tile of short flat runs in three pale blue greys on
   *  white, about half of it covered, painted over every bit of snow. */
  function snowTexture() {
    let sd = 7; const ink = ['', '', ''], r = () => { sd = (sd * 48271) % 2147483647; return sd / 2147483647; };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16;) { const v = r(), n = Math.min(16 - x, 1 + Math.floor(r() * 3)); if (v < .54) { const k = v < .3 ? 0 : v < .46 ? 1 : 2, w = k === 2 ? 1 : n; ink[k] += `M${x} ${y}h${w}v1H${x}z`; x += w; } else x += n; }
    return `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs><pattern id="ss-flakes" width="16" height="16" patternUnits="userSpaceOnUse">${ink.map((d, i) => `<path class="ss-fl${i + 1}" d="${d}"/>`).join('')}</pattern></defs></svg>`;
  }
  /** The strip along the header's bottom edge: uneven ground, with things standing on it at uneven distances. */
  function scenery(id, head) {
    // nothing stands behind the header's words and buttons
    const busy = [...head.querySelectorAll('a, button')].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - 8, r.right + 8]);
    const U = 3, W = Math.ceil(Math.max(screen.width, innerWidth) / U) + 4, H = 14, [lo, hi, often] = GROUND[id];
    const top = []; let h = rnd(lo, hi), aim = h;
    for (let x = 0; x < W; x++) {
      if (Math.random() < often * .22) aim = Math.random() < .35 ? lo : rnd(lo, hi);
      h += (aim - h) * .3; top.push(Math.max(0, Math.round(h + (id === 'easter' ? rnd(-1.2, 1.2) : 0))));
    }
    // the ember marker of the page you are on melts the ground around it
    const on = head.querySelector('.desktop-nav .nav-btn.active'), hot = on && on.getBoundingClientRect();
    if (hot && hot.width) for (let x = 0; x < W; x++) { const far = Math.max(hot.left - 4 - x * U, x * U - hot.right - 4); if (far < 0) top[x] = 0; else if (far < 24) top[x] = Math.min(top[x], Math.floor(far / 8)); }
    const ground = 'M0 ' + H + top.map((v, x) => `V${H - v}H${x + 1}`).join('') + `V${H}z`;
    const by = {}, D = DECO[id]; let last = -1;
    for (let x = Math.round(rnd(4, D.step[1] / U)); x < W - 10; x += Math.round(rnd(...D.step) / U)) {
      let i; do { i = Math.floor(rnd(0, D.list.length)); } while (i === last && D.list.length > 2); last = i;
      const g = D.list[i], flip = Math.random() < .5; if (busy.some(([a, b]) => (x + g[0].length) * U > a && x * U < b)) continue;
      const y0 = H - top[x + 2] - g.length + 1;
      g.forEach((row, y) => [...row].forEach((ch, c) => { if (INK[ch]) (by[ch] = by[ch] || []).push(`M${x + (flip ? row.length - 1 - c : c)} ${y0 + y}h1v1h-1z`); }));
    }
    return `<svg class="ss-edge" width="${W * U}" height="${H * U}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">${Object.entries(by).map(([c, d]) => `<path fill="${INK[c]}" d="${d.join('')}"/>`).join('')}<path class="ss-ground" d="${ground}"/>${id === 'winter' ? `<path fill="url(#ss-flakes)" d="${ground}"/>` : ''}</svg>`;
  }
  function season() {
    if (!SEASON || document.body.classList.contains('lm-page') || document.querySelector('.ss-page')) return;
    const id = SEASON.id, L = LOOKS[id], head = document.querySelector('.site-header'), logo = head && head.querySelector('.logo'), phone = innerWidth < 700;
    const bats = id === 'halloween' ? [0, 1, 2].slice(phone ? 2 : 0).map(() => { const t = rnd(16, 34); return `<i class="ss-bat" style="top:${rnd(8, 62).toFixed(0)}%;--t:${t.toFixed(1)}s;--l:${(-rnd(0, t)).toFixed(1)}s;--w:${Math.round(rnd(14, 60))}px;--u:${rnd(1.6, 3.4).toFixed(1)}s"><b><u></u></b></i>`; }).join('') : '';
    if (id === 'winter') document.body.insertAdjacentHTML('afterbegin', snowTexture());
    if (head) head.insertAdjacentHTML('afterbegin', `<div class="ss-head" aria-hidden="true">${drift((phone ? 8 : 20) * L.n, true)}${scenery(id, head)}</div>`);
    if (head) { let hw = innerWidth, ht = 0; addEventListener('resize', () => { if (innerWidth === hw) return; hw = innerWidth; clearTimeout(ht); ht = setTimeout(() => { const old = head.querySelector('.ss-edge'); if (old) old.outerHTML = scenery(id, head); }, 250); }); }
    if (logo) logo.insertAdjacentHTML('beforeend', '<i class="ss-hat" aria-hidden="true"></i>');
    document.body.insertAdjacentHTML('afterbegin', `<div class="ss-page" aria-hidden="true">${drift((phone ? 14 : 44) * L.n, false)}${bats}</div>`);
    greet(id, L);
    if (id === 'winter') snowCaps();
  }
  /* Snow lying on top of things: any element with data-snow gets a little along its top edge, laid out anew on every
     visit. The wind keeps the middle clear: most of it sits in the corners and thins out from there, and some things
     have snow on one side only, or none. el._cap keeps the columns so lit-eggs.js can brush them off. */
  const CAP = 7;                                                   // room above the edge, in snow pixels
  function drawCap(el) {
    const c = el._cap; if (!c || !c.svg) return;
    let snow = '', shade = '';
    c.h.forEach((v, x) => { if (v < 1) return; const y = CAP + c.drop[x]; snow += `M${x} ${y - v}h1v${v + c.over[x]}h-1z`; if (v) shade += `M${x} ${y + c.over[x]}h1v1h-1z`; });
    c.svg.innerHTML = `<path class="ss-cap-snow" d="${snow}"/><path fill="url(#ss-flakes)" d="${snow}"/><path class="ss-cap-shade" d="${shade}"/>`;
  }
  function snowCap(el) {
    const w = el.offsetWidth; if (!w || (el._cap && el._cap.w === w)) return;
    if (el._cap) el._cap.svg.remove();
    // the same thing gets the same snow all visit long, so a new width reshapes it and does not deal it again
    if (!el._seed) el._seed = 1 + Math.floor(Math.random() * 1e9);
    let sd = el._seed; const luckOf = () => { sd = (sd * 48271) % 2147483647; return sd / 2147483647; }, rnd = (a, b) => a + luckOf() * (b - a);
    const U = 2, W = Math.floor(w / U), small = w < 180, h = new Array(W).fill(0), r = Math.min(8, (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) / U);
    const heap = (from, len, tall, lean) => {                       // lean -1: highest at its left end, 1: at its right end, 0: in the middle
      for (let i = 0; i < len; i++) {
        const t = Math.min(1, (i + .5) / len), k = Math.floor(from + i), s = lean ? Math.pow(lean < 0 ? 1 - t : t, .8) * Math.min(1, (lean < 0 ? t : 1 - t) * len / 2.5) : Math.sin(Math.PI * t);
        if (k >= 0 && k < W) h[k] = Math.max(h[k], Math.round(tall * s + rnd(-.15, .15)));
      }
    };
    const more = el.dataset.snow === 'more', one = () => (small ? rnd(14, W * .46) : rnd(more ? 30 : 18, Math.max(34, W * (more ? .34 : .28)))), tall = () => (small ? rnd(2.2, 3.4) : rnd(more ? 2.8 : 1.8, more ? 4.6 : 3.6));
    const luck = luckOf(), left = more || (small ? luck < .5 : luck < .68), right = more || (small ? luck >= .5 : luck > .36 && luck < .9);
    if (left) heap(1, one(), tall(), -1);
    if (right) { const n = one(); heap(W - 1 - n, n, tall(), 1); }
    if (!small && luckOf() < .22) { const n = rnd(8, 20); heap(rnd(W * .3, W * .7 - n), n, 1.4, 0); }
    let o = 0;
    const over = h.map(() => { if (luckOf() < .16) o = luckOf() < .7 ? 0 : 1; return o; });
    const drop = h.map((_, x) => { const d = Math.max(0, r - Math.min(x, W - 1 - x)); return Math.round(r - Math.sqrt(Math.max(0, r * r - d * d))); });   // follows the rounded corner
    const H = CAP + Math.ceil(r) + 3;
    el.insertAdjacentHTML('beforeend', `<svg class="ss-cap" aria-hidden="true" width="${W * U}" height="${H * U}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges"></svg>`);
    el._cap = { w, U, W, h, over, drop, svg: el.lastElementChild }; drawCap(el);
  }
  function snowCaps() {
    const all = [...document.querySelectorAll('[data-snow]')]; if (!all.length) return;
    window.LitSnow = { all, draw: drawCap, again: (el) => { if (el._cap) el._cap.w = -1; snowCap(el); } };
    if (!window.ResizeObserver) return all.forEach(snowCap);
    // a thing that changes width (a phone turning, the trailer opening) drops its snow at once and gets new snow when it has settled
    const ro = new ResizeObserver((es) => es.forEach(({ target: el }) => {
      if (el._cap && el._cap.w === el.offsetWidth) return;
      clearTimeout(el._capT);
      if (!el._cap || Math.abs(el._cap.w - el.offsetWidth) < 60) return snowCap(el);
      el._cap.svg.style.visibility = 'hidden'; el._capT = setTimeout(() => snowCap(el), 120);
    }));
    all.forEach((el) => ro.observe(el));
  }
  /** One small greeting per season, which leaves by itself. */
  function greet(id, L) {
    const key = 'litstats_season_hi', mark = `${id}-${new Date(SEASON.end).getFullYear()}`;
    try { if (!SEASON.preview && (localStorage.getItem(key) === mark || read('season') === 'off')) return; } catch (e) { return; }
    setTimeout(() => {
      try { if (!SEASON.preview) localStorage.setItem(key, mark); } catch (e) {}
      const until = new Date(SEASON.end - 864e5).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }), el = document.createElement('div');
      el.className = 'ss-hi'; el.setAttribute('role', 'status');
      el.innerHTML = `<i class="ss-hat ss-hi-art" aria-hidden="true"></i><div><b>${L.hi}</b><span>${L.text} until ${until}.</span><span class="ss-hi-acts"><button type="button" data-ok>Nice</button><button type="button" data-off>Turn it off</button></span></div>`;
      const bye = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); };
      let t = setTimeout(bye, 12000);
      el.addEventListener('pointerenter', () => clearTimeout(t)); el.addEventListener('pointerleave', () => { clearTimeout(t); t = setTimeout(bye, 5000); });
      el.addEventListener('focusin', () => clearTimeout(t));
      el.addEventListener('click', (e) => { if (e.target.closest('[data-off]')) { LitSettings.set('season', 'off'); if ($('season-toggle')) $('season-toggle').checked = false; } if (e.target.closest('button')) bye(); });
      document.body.appendChild(el); void el.offsetWidth; el.classList.add('show');
    }, 1600);
  }

  /* ---------------- how does this page work? ---------------- */
  /** Pages with their own walk have a #how-btn; the others get theirs from tours.js, fetched only when it is asked for. */
  window.LitHowTo = (force) => {
    const own = document.getElementById('how-btn'); if (own) return own.click();
    if (!force) { try { if (localStorage.getItem('littour_cabinet')) return; } catch (e) { return; } }
    const need = (src, ready) => (ready() ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }));
    need('assets/js/tour.js?v=f8acd2fd', () => window.LitTour).then(() => need('assets/js/tours.js?v=58f66922', () => window.LitPageTour)).then(() => LitPageTour.start(force)).catch(() => {});
  };

  /* ---------------- back to top ---------------- */
  /** Quicker than the browser's own smooth scroll, and stops the moment the visitor scrolls themselves. */
  function toTop() {
    const from = scrollY, t0 = performance.now(), ms = Math.min(420, 220 + from / 40); let stop = false;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return window.scrollTo({ top: 0, behavior: 'instant' });
    const halt = () => { stop = true; }; ['wheel', 'touchstart', 'keydown'].forEach((e) => addEventListener(e, halt, { passive: true, once: true }));
    requestAnimationFrame(function step(now) {
      if (stop) return;
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      window.scrollTo({ top: from * Math.pow(1 - p, 3), behavior: 'instant' });
      if (p < 1) requestAnimationFrame(step); else ['wheel', 'touchstart', 'keydown'].forEach((e) => removeEventListener(e, halt));
    });
  }
  function backToTop() {
    if (document.body.classList.contains('lm-page')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'to-top'; b.title = 'Back to top'; b.setAttribute('aria-label', 'Back to top'); b.tabIndex = -1;
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    b.addEventListener('click', toTop);
    document.body.appendChild(b);
    let shown = false;
    addEventListener('scroll', () => { const s = scrollY > innerHeight * 1.5; if (s !== shown) { shown = s; b.classList.toggle('show', s); b.tabIndex = s ? 0 : -1; } }, { passive: true });
  }

  // Search boxes get a × while there is text in them. It lies over the box (no layout of any page changes) and clears it the
  // way typing would, so lists filter back by themselves. Boxes that already have their own × are left alone.
  const SEARCH = 'input[data-player-search], input.search-input, .search-container input[type="text"], #sp-name';
  const X_OF = new Map();
  // all measuring first, then all moving: one after the other would lay the page out again for every box
  const placeX = (list) => list.filter((i) => i.offsetWidth).map((i) => [X_OF.get(i), i.offsetLeft + i.offsetWidth - 34 + 'px', i.offsetTop + (i.offsetHeight - 28) / 2 + 'px'])
    .forEach(([b, x, y]) => { if (b.style.left !== x) b.style.left = x; if (b.style.top !== y) b.style.top = y; });
  const placeAll = () => placeX([...X_OF.keys()].filter((i) => i.isConnected)), xRo = window.ResizeObserver && new ResizeObserver(placeAll);
  document.fonts?.addEventListener?.('loadingdone', placeAll);   // a font that comes in late makes the button beside the box wider, which moves the box
  function clearable(input) {
    if (input.dataset.x || input.closest('.search-wrapper, .mg-search-wrap')) return;
    input.dataset.x = '1';
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lit-x'; b.setAttribute('aria-label', 'Clear search'); b.textContent = '×';
    if (!input.placeholder) input.placeholder = ' ';
    input.after(b);
    const place = () => placeX([input]); X_OF.set(input, b);
    b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();                 // inside a label or a clickable bar
      input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus();
    });
    ['input', 'focus', 'pointerenter'].forEach((t) => input.addEventListener(t, place));
    if (xRo) { xRo.observe(input); if (input.parentElement) [input.parentElement, ...input.parentElement.children].forEach((e) => e !== b && xRo.observe(e)); } else { addEventListener('resize', place); place(); }
  }
  function clearButtons() {
    document.querySelectorAll(SEARCH).forEach(clearable);
    document.addEventListener('focusin', (e) => { if (e.target.matches?.(SEARCH)) clearable(e.target); });   // boxes a page adds later
  }

  const addHeader = () => { if (!document.querySelector('.site-header')) document.body.insertAdjacentHTML('afterbegin', headerHTML()); };
  function injectLayout() {
    addHeader();
    if (!document.querySelector('.made-by-tag')) document.body.insertAdjacentHTML('beforeend', creditHTML());
    // a page with its own compact footer (data-mini-footer, Lit Mines) skips the full one
    if (!document.querySelector('.site-footer') && !document.body.hasAttribute('data-mini-footer')) document.body.insertAdjacentHTML('beforeend', footerHTML());
    backToTop();
    initLoader();
    wireControls();
    clearButtons();
    // Player suggestions (heads, recents, leaderboard names) for any <input data-player-search>.
    if (document.querySelector('input[data-player-search]') && !window.LitSearch && !document.querySelector('script[data-lit-search]')) {
      const s = document.createElement('script'); s.src = 'assets/js/lit-search.js?v=0bd333b6'; s.defer = true; s.dataset.litSearch = '1';
      document.head.appendChild(s);
    }
    // Supporter looks on player names + Discord sign-in (deferred; does nothing when there are no supporters).
    if (!window.LitCosmetics && !document.querySelector('script[data-lit-cosmetics]')) {
      const s = document.createElement('script'); s.src = 'assets/js/lit-cosmetics.js?v=4e25a9ec'; s.defer = true; s.dataset.litCosmetics = '1';
      document.head.appendChild(s);
    }
    // Snow and small surprises, once the page has settled: laying them out measures the page, which is slow while it is still
    // loading (not on the game page, which has its own)
    if (!document.body.classList.contains('lm-page')) { const eggs = () => { season(); const s = document.createElement('script'); s.src = 'assets/js/lit-eggs.js?v=6e0005f1'; document.head.appendChild(s); }, idle = () => (window.requestIdleCallback ? requestIdleCallback(eggs, { timeout: 4000 }) : setTimeout(eggs, 1500)); if (document.readyState === 'complete') idle(); else addEventListener('load', idle); }
    paintAccount();
    const p = new URLSearchParams(location.search).get('player');
    if (p) window.syncNavigationLinks(p);
  }

  // The header goes in at once, before the first paint: added later it would push the whole page down.
  if (document.body) addHeader();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectLayout);
  else injectLayout();
})();
