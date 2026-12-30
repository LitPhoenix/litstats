/* ==========================================================================
   lit-cosmetics.js: supporter looks on every player name, site-wide. Also window.LitAuth.
   Loaded (deferred, after first paint) by components.js on every page.

   Pages opt names in with  data-cos="<uuid>"  (or the older data-ident="<uuid>").
   Optional extras on the same element:
     data-cos-profile   = this is the big profile name: bigger badges, title line, nameplate scene + avatar frame on the card
   and on its .profile-card:
     data-cos-frame     = draw the avatar frame around the whole card (Blitz: its avatar is a 3D canvas, not a picture)
   Everything degrades to nothing: no supporters, API down, or JS off = the page looks exactly as before.

   window.LitCosmetics = { get(uuid), put(uuid, look), decorate(el, uuid), refresh(), map }
   window.LitAuth      = { getUser(), login(), logout(), onChange(fn), isMember(), setMember(until) }
                         events: 'litauth:change' (sign-out), 'lit:member' (membership status updated)
   Members (any active tier) may use Faithful as the whole site's font: localStorage litstats_member_until holds
   when that ends. It is refreshed by /api/auth?action=me, which the header already asks on every page once signed in.
   ========================================================================== */
(function () {
  if (window.LitCosmetics) return;
  const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : '';  // same-origin in prod (no cross-origin preflight)
  const AUTH = API || 'https://api.litstats.com';  // Discord sign-in is a top-level redirect (no CORS), so keep it on the API host
  const CACHE_KEY = 'litstats_cosmap_v3', CACHE_MS = 5 * 60 * 1000;
  const clean = (u) => String(u || '').replace(/-/g, '').toLowerCase();
  const TIER_C = { supporter: 'var(--ls-supporter)', champion: 'var(--ls-champion)', legend: 'var(--ls-legend)' };
  const TIER_NAME = { supporter: 'Ember', champion: 'Ember', legend: 'Phoenix' };
  const NP_NAME = { 'np-ember': 'Ember', 'np-frost': 'Frost', 'np-blossom': 'Blossom', 'np-aurora': 'Aurora', 'np-void': 'Void', 'np-gilded': 'Gilded', 'np-inferno': 'Inferno', 'np-prism': 'Prism' };

  // Badge names and art come with the map (defs): { id: [name, art path, kind] }. Award badges (aw-*) are given out
  // by LitStats for contributing, so they don't link to the shop.
  // Nameplates come the same way, { id: [name, art, kind, colour, card art] }, and are drawn by setting the
  // --plate-c / --plate / --plate-card variables that cosmetics.css uses, so a new nameplate needs no CSS.
  let DEFS = {};
  const escA = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const abs = (p) => '/' + String(p).replace(/^\/+/, '');      // from the site root, wherever the variable is used
  const PLATE_VARS = ['--plate-c', '--plate', '--plate-card'];
  function setPlate(node, id) {
    const d = DEFS[id]; if (!node || !d || !d[3]) return;
    node.style.setProperty('--plate-c', d[3]);
    node.style.setProperty('--plate', `url("${abs(d[1])}")`);
    node.style.setProperty('--plate-card', `url("${abs(d[4] || d[1])}")`);
  }
  const clearPlate = (node) => { if (node) PLATE_VARS.forEach((v) => node.style.removeProperty(v)); };

  let MAP = {}, ready = false, cssLoaded = false;

  async function loadMap(force) {
    if (!force) { try { const c = JSON.parse(sessionStorage.getItem(CACHE_KEY)); if (c && Date.now() - c.t < CACHE_MS) { DEFS = c.defs || {}; return c.players || {}; } } catch (e) {} }
    try {
      const asked = window.litLooks; window.litLooks = null;             // lit-boot.js may have asked already
      const r = await (asked || fetch(API + '/api/cosmetics')); if (!r.ok) return {};
      const d = await r.json(), players = d.players || {};
      DEFS = d.defs || {};
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), players, defs: DEFS })); } catch (e) {}
      return players;
    } catch (e) { return {}; }
  }
  function loadCss() {
    if (cssLoaded) return; cssLoaded = true;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/css/cosmetics.css?v=6057da68'; document.head.appendChild(l);
  }

  const accentOf = (look) => look.ac || TIER_C[look.tier] || 'var(--accent)';
  // Flowing name colours repaint many times a second, so they only run while the name is on screen.
  const seen = window.IntersectionObserver && new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('ls-still', !e.isIntersecting)), { rootMargin: '60px' });
  function badgeTip(id, look) {
    const [name, , kind] = DEFS[id] || [id];
    if (id === 'b-legend') return 'Phoenix member';
    if (id === 'b-supporter' || id === 'b-champion') return 'Ember member';
    return kind && kind !== name ? `${name} · ${kind}` : name;
  }
  // The same (up to) 3 badges everywhere: rows, search, profiles.
  function badgesHTML(look, big) {
    const list = look.b;
    if (!list || !list.length) return '';
    const px = big ? 24 : 16;
    return `<span class="ls-badges${big ? ' ls-big' : ''}">${list.map((id) => {
      const d = DEFS[id]; if (!d) return '';
      const tip = escA(badgeTip(id, look)), img = `<img src="${escA(d[1])}" alt="${tip}" width="${px}" height="${px}" decoding="async">`;
      return /^aw-/.test(id)
        ? `<span class="ls-badge" title="${tip}">${img}</span>`
        : `<a class="ls-badge" href="supporter" title="${tip}">${img}</a>`;
    }).join('')}</span>`;
  }
  const HEAD_IMG = 'img[src*="minotar"], img[src*="visage"], img[src*="vzge"], img[src*="crafatar"], img[src*="mc-heads"], img.player-avatar, img[data-head]';

  // Remove every trace of a previous look (the page reused this element for another player).
  // Class lists are copied before removing: removing while iterating a live classList skips entries.
  const dropClasses = (node, re) => { if (node) [...node.classList].forEach((c) => { if (re.test(c)) node.classList.remove(c); }); };
  function cleanCard(card) {
    if (!card) return;
    card.style.removeProperty('--ls-c');
    clearPlate(card);
    dropClasses(card, /^ls-(bn|plate|rx|fr)(-|$)/);
    card.querySelectorAll(':scope > .ls-card-plate').forEach((p) => p.remove());
    card.querySelectorAll('img.ls-fr').forEach((i) => dropClasses(i, /^ls-fr(-|$)/));
  }
  const BADGES = new WeakMap();      // name element -> the badge strip put after it (a guild tag can land in between)
  function undecorate(el) {
    dropClasses(el, /^ls-(np|font|still)(-|$)/); if (seen) seen.unobserve(el);
    if (/ name style · LitStats /.test(el.title || '')) el.removeAttribute('title');
    BADGES.get(el)?.remove(); BADGES.delete(el);
    const host = el.closest('.player-name-row') || el.parentElement;
    host?.querySelectorAll(':scope > .ls-title').forEach((t) => t.remove());
    if (el.hasAttribute('data-cos-profile')) {
      cleanCard(el.closest('.profile-card'));
    } else {
      const row = el.closest('tr, [data-cos-row]');
      if (row) { dropClasses(row, /^ls-(row|rx-)/); row.style.removeProperty('--ls-c'); clearPlate(row); }
      (row || el.parentElement)?.querySelectorAll('img.ls-fr').forEach((i) => dropClasses(i, /^ls-fr(-|$)/));
    }
    delete el.dataset.cosDone; delete el.dataset.cosTier;
  }

  // What a name's surroundings look like, asked for all names before the first one is changed (scan): asking in between
  // would lay the page out again for every name.
  function around(el) {
    const row = el.closest('tr, [data-cos-row]'), scope = row || el.parentElement, head = scope && scope.querySelector(HEAD_IMG);
    return { flex: !!el.closest('tr, .sub-player') && /flex/.test(getComputedStyle(el.parentElement).display), wide: !!head && head.clientWidth > 56 };
  }
  function decorate(el, uuidArg, seenBefore) {
    const uuid = clean(uuidArg || el.dataset.cos || el.dataset.ident);
    const look = MAP[uuid];
    const sig = look ? JSON.stringify(look) : '-';
    if (el.dataset.cosDone === sig) return;
    if (el.dataset.cosDone) undecorate(el);
    el.dataset.cosDone = sig;
    const profile = el.hasAttribute('data-cos-profile');
    if (profile) cleanCard(el.closest('.profile-card'));      // the page may have written a new name element into a card another player had dressed up
    if (!look) return;
    const at = seenBefore || (profile ? {} : around(el));
    el.dataset.cosTier = look.tier || 'patron';
    if (look.np) { el.classList.add('ls-np', 'ls-' + look.np); if (seen) seen.observe(el); }
    if (look.font) el.classList.add('ls-' + look.font);
    if (look.np && NP_NAME[look.np] && !el.title) el.title = `${NP_NAME[look.np]} name style · LitStats ${TIER_NAME[look.tier] || 'supporter'}`;
    const strip = badgesHTML(look, profile);
    // In a table row the picture, name and badges are laid out side by side. A long name that takes two lines keeps its full
    // width there, which left the badges hanging far to the right: together in one box they follow the last word instead.
    if (strip && !profile && !el.parentElement.matches('.ls-line') && at.flex) {
      const line = document.createElement('span'); line.className = 'ls-line';
      el.replaceWith(line); line.append(el);
    }
    // the guild tag belongs to the name, so the badges come after it
    if (strip) { const next = el.nextElementSibling, last = next && next.matches('.guild-tag, .rk-guild, #mw-guild, #pl-guild') ? next : el; last.insertAdjacentHTML('afterend', strip); BADGES.set(el, last.nextElementSibling); }
    const c = accentOf(look);
    if (profile) {
      const host = el.closest('.player-name-row') || el.parentElement;
      if (look.ti && host && !host.querySelector(':scope > .ls-title')) host.insertAdjacentHTML('beforeend', `<span class="ls-title" style="--ls-c:${c}">${look.ti.replace(/[<>&"]/g, '')}</span>`);
      const card = el.closest('.profile-card');
      if (card) {
        card.style.setProperty('--ls-c', c);
        dropClasses(card, /^ls-(bn|plate|rx|fr)(-|$)/);
        // The nameplate scene gets its own layer on every profile card (cabinet, questing, Mega Walls...), so it fades
        // the same way whatever the page's card already has (a flag, a gradient, hidden layers).
        card.querySelectorAll(':scope > .ls-card-plate').forEach((p) => p.remove());
        clearPlate(card);
        if (look.rx) { card.classList.add('ls-plate', 'ls-' + look.rx); setPlate(card, look.rx); card.insertAdjacentHTML('afterbegin', '<span class="ls-card-plate" aria-hidden="true"></span>'); }
        const av = card.querySelector('img.player-avatar');
        if (look.fr && card.hasAttribute('data-cos-frame')) card.classList.add('ls-fr-card', 'ls-' + look.fr);
        else if (av && look.fr) { av.classList.add('ls-fr', 'ls-fr-big', 'ls-' + look.fr); }
      }
    } else {
      const row = el.closest('tr, [data-cos-row]');
      // the row tint follows the nameplate's own colour unless the player picked an accent
      if (row && look.rx) { row.classList.add('ls-row', 'ls-' + look.rx); setPlate(row, look.rx); row.style.setProperty('--ls-c', look.ac || `var(--plate-c, ${c})`); }
      const scope = row || el.parentElement;
      const head = scope && scope.querySelector(HEAD_IMG);
      // big busts get the outline that follows the image's shape; decided by class too, because an image that hasn't loaded yet measures 0 wide
      if (head && look.fr) head.classList.add('ls-fr', 'ls-' + look.fr, ...(at.wide || head.matches('.ar-av') ? ['ls-fr-big'] : []));
    }
  }

  const SEL = '[data-cos], [data-ident]';
  function scan(root) {
    if (!ready || !Object.keys(MAP).length) return;
    const els = [...(root || document).querySelectorAll(SEL)].filter((el) => el.dataset.cosDone || MAP[clean(el.dataset.cos || el.dataset.ident)]);
    const ats = els.map((el) => (el.dataset.cosDone || el.hasAttribute('data-cos-profile') ? null : around(el)));
    els.forEach((el, i) => decorate(el, null, ats[i]));
  }
  let pending = 0;
  function schedule() { if (pending) return; pending = setTimeout(() => { pending = 0; scan(); }, 120); }

  async function start() {
    loadCss();                                       // side by side with the names: arriving after them it would restyle a full page
    MAP = await loadMap();
    ready = true;
    if (!Object.keys(MAP).length) return;            // nobody to decorate: no observer
    scan();
    new MutationObserver((muts) => {
      // the name on a player card gets its badges before it is drawn, so the card doesn't grow a moment later
      if (muts.some((m) => m.type === 'attributes' && m.target.hasAttribute('data-cos-profile'))) return scan();
      for (const m of muts) if (m.type === 'attributes' || m.addedNodes.length) { schedule(); break; } })
      .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-cos', 'data-ident'] });   // the same name element can be given another player
  }

  window.LitCosmetics = {
    get: (uuid) => MAP[clean(uuid)] || null,
    badges: (look, big) => badgesHTML(look, big),
    defs: () => DEFS,
    setDefs: (d) => { DEFS = { ...DEFS, ...(d || {}) }; },
    decorate: (el, uuid) => { if (el) decorate(el, uuid); },
    /** This browser's own change (save, wear, buy): show it everywhere now instead of after the 5-minute CDN cache. */
    put(uuid, look) {
      const u = clean(uuid); if (!u) return;
      if (look) MAP[u] = look; else delete MAP[u];
      try { const c = JSON.parse(sessionStorage.getItem(CACHE_KEY)); if (c) { c.players = MAP; sessionStorage.setItem(CACHE_KEY, JSON.stringify(c)); } } catch (e) {}
      ready = true; loadCss();
      document.querySelectorAll('[data-cos], [data-ident]').forEach((el) => { if (clean(el.dataset.cos || el.dataset.ident) === u) decorate(el); });
    },
    async refresh() { MAP = await loadMap(true); ready = true; if (Object.keys(MAP).length) loadCss(); document.querySelectorAll('[data-cos-done]').forEach((el) => { delete el.dataset.cosDone; }); scan(); },
    get map() { return MAP; },
  };

  /* ---------------- LitAuth: Discord sign-in (only asks the server when this browser has signed in before) ---------------- */
  const AUTH_FLAG = 'litstats_authed';
  let userPromise = null;
  const flag = (v) => { try { v ? localStorage.setItem(AUTH_FLAG, '1') : localStorage.removeItem(AUTH_FLAG); } catch (e) {} };
  const hasFlag = () => { try { return localStorage.getItem(AUTH_FLAG) === '1'; } catch (e) { return false; } };
  const fire = (u) => document.dispatchEvent(new CustomEvent('litauth:change', { detail: { user: u } }));
  const MEMBER = 'litstats_member_until';
  const setMember = (until) => { try { until > Date.now() ? localStorage.setItem(MEMBER, String(until)) : localStorage.removeItem(MEMBER); } catch (e) {} document.dispatchEvent(new CustomEvent('lit:member')); };
  const isMember = () => { try { return Number(localStorage.getItem(MEMBER) || 0) > Date.now(); } catch (e) { return false; } };
  // coming back from Discord: ?ls_auth=1
  if (new URLSearchParams(location.search).get('ls_auth') === '1') {
    flag(true);
    const u = new URL(location.href); u.searchParams.delete('ls_auth'); history.replaceState(null, '', u.pathname + u.search + u.hash);
  }
  window.LitAuth = {
    getUser(force) {
      if (!hasFlag() && !force) return Promise.resolve(null);
      if (!userPromise || force) {
        userPromise = fetch(API + '/api/auth?action=me', { credentials: 'include' }).then((r) => r.ok ? r.json() : { user: null }).then((d) => {
          if (!d.user) flag(false);
          setMember(d.user && d.user.member ? d.user.member.until : 0);
          return d.user || null;
        }).catch(() => null);
      }
      return userPromise;
    },
    login() {
      const back = new URL(location.href); back.searchParams.set('ls_auth', '1');
      location.href = `${AUTH}/api/auth?action=login&return=${encodeURIComponent(back.toString())}`;
    },
    async logout() {
      try { await fetch(API + '/api/auth?action=logout', { method: 'POST', credentials: 'include' }); } catch (e) {}
      flag(false); setMember(0); userPromise = Promise.resolve(null); fire(null);
    },
    isMember,
    setMember,
    onChange(fn) { document.addEventListener('litauth:change', (e) => fn(e.detail.user)); },
    api: API,
  };

  // after first paint, off the critical path. With a player on the way (lit-boot.js) at once, so the card has its looks from the start
  const go = () => (window.litEarly ? start() : window.requestIdleCallback ? requestIdleCallback(start, { timeout: 1500 }) : setTimeout(start, 300));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
