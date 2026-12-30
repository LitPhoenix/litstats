/* ==========================================================================
   global.js: shared page helpers (no settings code; components.js owns settings).
   - Minecraft colour codes, rank formatting, tabular numbers
   - Identity painter: [data-ident] names get live rank colours + guild tags
   - Card edge light, LitSFX sound engine, keyboard shortcuts
   ========================================================================== */

/* ==========================================================================
   LitAPI: the one way page scripts talk to the LitStats API.
   LitAPI.url('/api/quest?name=x')  -> localhost:3000 in dev; in production a same-origin /api path
                                      (the edge routes /api/* to the API, so writes need no cross-origin preflight)
   await LitAPI.player('name|uuid') -> /api/player JSON. Names are resolved by the API itself
                                      (memory -> Redis -> Mojang -> playerdb), so one request, no playerdb call.
   Errors carry e.code: 'NOT_FOUND' | 'RATE_LIMIT' | 'BAD_NAME' | 'API_ERROR' | 'NETWORK', and a readable e.message.
   ========================================================================== */
window.LitAPI = window.LitAPI || (() => {
  // Production: a same-origin base ('' -> relative /api/*, which the edge serves from the API). This avoids the
  // cross-origin CORS preflight to api.litstats.com, which fails in privacy-hardened and some mobile browsers that
  // don't send a usable Origin header (the server can then emit no Access-Control-Allow-Origin, so the POST is blocked).
  const base = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : '';
  const clean = (v) => String(v || '').trim().replace(/-/g, '').toLowerCase();
  const isUuid = (v) => /^[0-9a-f]{32}$/.test(clean(v));
  const fail = (code, message, status) => Object.assign(new Error(message), { code, status });
  const url = (path) => base + path;
  const inflight = new Map();
  async function getPlayer(id) {
    const s = String(id || '').trim();
    if (!s) throw fail('BAD_NAME', 'Enter a username.');
    if (!isUuid(s) && !/^[A-Za-z0-9_]{1,16}$/.test(s)) throw fail('BAD_NAME', 'That doesn\'t look like a Minecraft username.');
    let r;
    const ask = url('/api/player?' + (isUuid(s) ? 'uuid=' + clean(s) : 'name=' + encodeURIComponent(s)) + (window.litPart ? '&for=' + window.litPart : ''));   // a game page asks for its own part only (lit-boot.js)
    try { r = await (window.litEarly?.(ask) || fetch(ask)); }   // lit-boot.js may have asked already
    catch (e) { throw fail('NETWORK', 'Could not reach LitStats. Check your connection.'); }
    const d = await r.json().catch(() => null);
    const code = d && d.code;
    if (r.status === 429) throw fail('RATE_LIMIT', code === 'HYPIXEL_RATE_LIMIT' ? d.error : 'Too many lookups. Try again in a minute.', 429);
    if (r.status === 404) throw fail('NOT_FOUND', (d && d.error) || 'Player not found.', 404);
    if (r.status === 400 && d && /username/i.test(d.error || '')) throw fail('BAD_NAME', d.error, 400);
    if (code === 'HYPIXEL_DOWN' || code === 'LOOKUP_DOWN') throw fail(code, d.error, r.status);
    if (r.status >= 500 && !code) throw fail('API_ERROR', 'LitStats is having trouble right now. Try again in a minute.', r.status);
    if (!r.ok || !d || d.error) throw fail('API_ERROR', (d && d.error) || 'The API returned HTTP ' + r.status + '.', r.status);
    if (!d.fetchedAt) d.fetchedAt = Date.now();
    return d;
  }
  /** Same player asked twice at once (e.g. two widgets) shares one request, and an answer is reused for 2 minutes
      (switching tabs on /blitz loads the same player into each tab without asking the API again). */
  const recent = new Map();
  function player(id) {
    const k = clean(id), hit = recent.get(k);
    if (hit && Date.now() - hit.t < 120000) return Promise.resolve(hit.d);
    if (!inflight.has(k)) inflight.set(k, getPlayer(id).then((d) => {
      const e = { t: Date.now(), d };
      [k, clean(d.username || ''), clean(d.uuid || '')].filter(Boolean).forEach((x) => recent.set(x, e));
      return d;
    }).finally(() => inflight.delete(k)));
    return inflight.get(k);
  }
  // "Updated 4 min ago". fresh(ts) returns a label that stays current by itself (every [data-fresh] is repainted twice a minute).
  // Player responses carry fetchedAt (when Hypixel was asked), so a CDN-cached copy shows its real age.
  function ago(ts) {
    const s = Math.max(0, (Date.now() - Number(ts)) / 1000);
    if (s < 45) return 'just now';
    const m = Math.round(s / 60); if (m < 60) return m + ' min ago';
    const h = Math.round(m / 60); if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    const dd = Math.round(h / 24); return dd + (dd === 1 ? ' day ago' : ' days ago');
  }
  const stamp = (ts) => new Date(Number(ts)).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  function fresh(ts, prefix = 'Updated') {
    if (!ts) return '';
    return `<span class="lit-fresh" data-fresh="${Number(ts)}" data-fresh-prefix="${prefix}" title="Stats from ${stamp(ts)}">${prefix} ${ago(ts)}</span>`;
  }
  setInterval(() => document.querySelectorAll('[data-fresh]').forEach((el) => {
    el.textContent = (el.dataset.freshPrefix || 'Updated') + ' ' + ago(el.dataset.fresh);
  }), 30000);
  return { base, url, player, isUuid, clean, ago, fresh };
})();

function parseMinecraftColors(text) {
  if (!text || text.trim() === '') return '&nbsp;';
  const colorMap = { 
    '0': '#000000', '1': '#0000AA', '2': '#00AA00', '3': '#00AAAA', 
    '4': '#AA0000', '5': '#AA00AA', '6': '#FFAA00', '7': '#AAAAAA', 
    '8': '#555555', '9': '#5555FF', 'a': '#55FF55', 'b': '#3fe5e5', 
    'c': '#FF5555', 'd': '#FF55FF', 'e': '#FFFF55', 'f': '#FFFFFF' 
  };
  
  let html = '';
  let state = { color: '#9d9da0', bold: false, italic: false, underline: false, strikethrough: false };

  function buildStyleString(s) {
    let styles = `color: ${s.color};`;
    if (s.bold) styles += ' font-weight: bold;';
    if (s.italic) styles += ' font-style: italic;';
    let decoration = [];
    if (s.underline) decoration.push('underline');
    if (s.strikethrough) decoration.push('line-through');
    if (decoration.length > 0) {
      styles += ` text-decoration: ${decoration.join(' ')}; text-decoration-skip-ink: none;`;
    }
    return styles;
  }

  let parts = text.split(/(?=[&§][0-9a-flmno-r])/i);
  for (let part of parts) {
    if ((part.startsWith('&') || part.startsWith('§')) && part.length >= 2) {
      let code = part[1].toLowerCase();
      let textContent = part.substring(2);
      if (colorMap[code]) { 
        state.color = colorMap[code]; 
        // Do not wipe modifier states when color changes to allow persistent styling
      } 
      else if (code === 'l') { state.bold = true; } 
      else if (code === 'm') { state.strikethrough = true; }
      else if (code === 'n') { state.underline = true; }
      else if (code === 'o') { state.italic = true; }
      else if (code === 'r') { 
        state.color = '#AAAAAA'; 
        state.bold = state.italic = state.underline = state.strikethrough = false;
      }
      html += `<span style="${buildStyleString(state)}">${textContent}</span>`;
    } else {
      html += `<span style="${buildStyleString(state)}">${part}</span>`;
    }
  }
  return html;
}

// Minecraft colours are CSS tokens (themes.css: --mc-*), so every theme gets a readable shade:
// bright on dark themes, deepened on light ones. Never hard-code the hex values in page code.
const MC_COL = {
  BLACK: 'var(--mc-black)', DARK_BLUE: 'var(--mc-dark-blue)', DARK_GREEN: 'var(--mc-dark-green)', DARK_AQUA: 'var(--mc-dark-aqua)',
  DARK_RED: 'var(--mc-dark-red)', DARK_PURPLE: 'var(--mc-dark-purple)', GOLD: 'var(--mc-gold)', GRAY: 'var(--mc-gray)',
  DARK_GRAY: 'var(--mc-dark-gray)', BLUE: 'var(--mc-blue)', GREEN: 'var(--mc-green)', AQUA: 'var(--mc-aqua)',
  RED: 'var(--mc-red)', LIGHT_PURPLE: 'var(--mc-pink)', YELLOW: 'var(--mc-yellow)', WHITE: 'var(--mc-white)',
};
// True for a real rank colour (as opposed to the neutral text colour used for non-ranked players).
const isRankColour = (col) => /^(#|var\(--mc-)/.test(String(col || ''));

function getPlusColourHex(colourName) {
  return MC_COL[colourName] || MC_COL.RED;
}

function getRankBaseColourHex(rank, monthlyRankColor) {
  if (!rank || rank === 'NON') return 'var(--text-3)';
  const clean = rank.replace(/\[|\]/g, '');
  if (clean.includes('++')) return monthlyRankColor === 'AQUA' ? MC_COL.AQUA : MC_COL.GOLD;
  if (clean === 'MOJANG' || clean === 'EVENTS') return MC_COL.GOLD;
  if (clean.includes('MVP')) return MC_COL.AQUA;
  if (clean.includes('VIP')) return MC_COL.GREEN;
  if (clean.includes('YOUTUBE') || clean === 'STAFF') return MC_COL.RED;
  if (clean.includes('PIG') || clean.includes('INNIT')) return MC_COL.LIGHT_PURPLE;
  return 'var(--text-2)';
}

// The rank "+" is always shown in its real in-game colour (a black + must never turn grey: grey is a different
// colour code). The dark codes get a small white glow (.mc-plus-dark in global.css) so they stay readable.
const PLUS_TRUE = { BLACK: '#000000', DARK_BLUE: '#0000AA', DARK_GREEN: '#00AA00', DARK_AQUA: '#00AAAA', DARK_RED: '#AA0000', DARK_PURPLE: '#AA00AA', DARK_GRAY: '#555555' };
function plusSpan(colourName, text) {
  const name = MC_COL[colourName] ? colourName : 'RED', dark = !!PLUS_TRUE[name];
  return `<span class="mc-plus${dark ? ' mc-plus-dark' : ''}" style="color:${dark ? PLUS_TRUE[name] : MC_COL[name]}">${text}</span>`;
}

function formatRankText(rank, plusColour, monthlyRankColor) {
  if (!rank || rank === 'NON') return '';
  const cleanRank = rank.replace(/\[|\]/g, '');
  const baseColor = getRankBaseColourHex(rank, monthlyRankColor);
  const plusName = cleanRank.includes('VIP') ? 'GOLD' : plusColour;

  let formatted = cleanRank;
  if (cleanRank === 'STAFF' || cleanRank.includes('staff')) formatted = `<span style="color:${MC_COL.GOLD}">ዞ</span>`;
  else if (cleanRank === 'YOUTUBE' || cleanRank.includes('youtube')) formatted = `<span style="color:${MC_COL.WHITE}">YOUTUBE</span>`;
  else if (cleanRank.includes('PIG')) formatted = `PIG<span style="color:${MC_COL.AQUA}">+++</span>`;
  else if (cleanRank.includes('++')) formatted = `MVP${plusSpan(plusName, '++')}`;
  else if (cleanRank.includes('+')) formatted = `${cleanRank.split('+')[0]}${plusSpan(plusName, '+')}`;

  return `<span class="mc-rk" style="color:${baseColor}; font-weight:700;">[${formatted}]</span>`;
}

// Username colour that matches the rank (VIP green, MVP aqua, MVP++ gold...). '' for non-ranked players.
function rankNameColour(rank, monthlyRankColor) {
  const col = getRankBaseColourHex(rank, monthlyRankColor);
  return isRankColour(col) ? col : '';
}

// Numbers that line up in columns. Styled once in global.css (.tn, Geist Mono).
function tabNum(n) {
  return `<span class="tn">${Number(n).toLocaleString().replace(/[0-9]/g, '<i>$&</i>').replace(/[,.]/g, '<b>$&</b>')}</span>`;
}

// Older pages call formatRankHtml; keep it pointing at the same formatter.
function formatRankHtml(rank, plusColour, monthlyRankColor) { return formatRankText(rank, plusColour, monthlyRankColor); }


// ---- Guild tags + live rank colours (shared by every page) --------------------------------------
// Put data-ident="<uuid>" on a name element (and data-name="<name>" if the page should also get the coloured [RANK] + name).
// Identities come from /api/rank?ids= (Redis, no Hypixel calls) and are painted in automatically, also for rows rendered later.
const GUILD_COL = { ...MC_COL, BLACK: MC_COL.DARK_GRAY };   // a black tag would vanish on dark themes
const escHTML = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function guildTagHTML(tag, color) { return tag ? `<span class="guild-tag" style="color:${GUILD_COL[color] || GUILD_COL.GRAY}">[${escHTML(tag)}]</span>` : ''; }
const IDENT = {}, identAsked = new Set(), cleanUuid = (u) => String(u || '').replace(/-/g, '').toLowerCase();
function paintIdents() {
  document.querySelectorAll('[data-ident]:not([data-painted])').forEach(el => {
    const id = IDENT[cleanUuid(el.dataset.ident)]; if (!id) return;
    el.dataset.painted = '1';
    if (el.dataset.name) {
      const col = rankNameColour(id.rank, id.monthlyRankColor), tag = formatRankText(id.rank, id.rankPlusColor, id.monthlyRankColor);
      if (col) { el.classList.add('ranked'); el.style.setProperty('--rank-c', col); }
      el.innerHTML = (tag ? tag + ' ' : '') + escHTML(el.dataset.name);
    }
    if (id.guildTag) el.insertAdjacentHTML('afterend', guildTagHTML(id.guildTag, id.guildColor));
  });
}
async function loadIdents(uuids) {
  const need = [...new Set(uuids.map(cleanUuid))].filter(u => u && !identAsked.has(u));
  need.forEach(u => identAsked.add(u));
  for (let i = 0; i < need.length; i += 150) {
    const chunk = need.slice(i, i + 150);
    try {
      const r = await fetch(LitAPI.url('/api/rank?ids=' + chunk.join(',')));
      if (!r.ok) throw new Error(r.status);
      Object.assign(IDENT, (await r.json()).identities || {});
    } catch (e) { chunk.forEach(u => identAsked.delete(u)); }   // retry on the next render
  }
  paintIdents();
}
(function watchIdents() {
  let t; new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => {
    const els = [...document.querySelectorAll('[data-ident]:not([data-painted])')]; if (!els.length) return;
    paintIdents(); loadIdents(els.map(e => e.dataset.ident));
  }, 80); }).observe(document.body, { childList: true, subtree: true });
})();

/* ==========================================================================
   Card edge light (shared by every page)
   Sets --cx / --cy on the hovered card, read by .ach-card:hover etc.
   Mouse + motion-OK devices only.
   ========================================================================== */
(function initPointerFx() {
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!fine.matches || calm.matches) return;

  const LIT = '.ach-card, .filter-pill-btn, .game-badge, .bp-lit';
  let raf = 0, x = 0, y = 0, card = null;

  function paint() {
    raf = 0;
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--cx', (x - r.left) + 'px');
    card.style.setProperty('--cy', (y - r.top) + 'px');
  }

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    card = e.target && e.target.closest ? e.target.closest(LIT) : null;
    if (card && !raf) raf = requestAnimationFrame(paint);
  }, { passive: true });

  document.documentElement.classList.add('has-pointer-fx');
})();

/* ==========================================================================
   LitIcons: the ONE game-icon resolver. Honours Settings > Game Icon Style
   (theme / classic / modern) on every page.
     LitIcons.game('Bed Wars')  -> '/img/games/BedWars-64.png' or '/img/mc/bed.png'
   Accepts "Max X" badge names and a few aliases. When the theme or icon style
   changes, every <img> already showing a game icon is swapped in place.
   ========================================================================== */
const LitIcons = (() => {
  const CLASSIC = {
    'Arcade': 'slime_ball.png', 'Wool Games': 'wool.png', 'SkyBlock': 'skyblock.png', 'Bed Wars': 'bed.png', 'SkyWars': 'eye_of_ender.png',
    'Murder Mystery': 'bow.png', 'Housing': 'dark_oak_door.png', 'TNT Games': 'tnt.png', 'Build Battle': 'crafting_table.png', 'Duels': 'fishing_rod.png',
    'UHC': 'golden_apple.png', 'Speed UHC': 'golden_carrot.png', 'Cops and Crims': 'iron_bars.png', 'Mega Walls': 'soul_sand.png', 'Pit': 'dirt.png',
    'Smash Heroes': 'smash.png', 'Warlords': 'stone_axe.png', 'Blitz': 'diamond_sword.png', 'VampireZ': 'wither_skeleton_skull.png', 'Quake': 'firework.png',
    'Paintball': 'snowball.png', 'Arena Brawl': 'blaze_powder.png', 'Walls': 'sand.png', 'TKR': 'minecart.png', 'Seasonal': 'cookie.png',
    'Easter': 'easter.png', 'Christmas': 'christmas.png', 'Summer': 'summer.png', 'Halloween': 'halloween.png', 'General': 'book.png',
    'Crazy Walls': 'crazywalls.png', 'SkyClash': 'fire_charge.png',
  };
  const MODERN = {
    'Seasonal': 'seasonal.png', 'Summer': 'summer.png', 'Christmas': 'christmas.png', 'Easter': 'easter.png', 'Halloween': 'halloween.png',
    'Arcade': 'Arcade-64.png', 'Bed Wars': 'BedWars-64.png', 'Build Battle': 'BuildBattle-64.png', 'Cops and Crims': 'CVC-64.png', 'Duels': 'Duels-64.png',
    'Mega Walls': 'MegaWalls-64.png', 'Murder Mystery': 'MurderMystery-64.png', 'Pit': 'Pit-64.png', 'Blitz': 'SG-64.png', 'SkyBlock': 'SkyBlock-64.png',
    'SkyWars': 'Skywars-64.png', 'Smash Heroes': 'SmashHeroes-64.png', 'Speed UHC': 'SpeedUHC-64.png', 'TNT Games': 'TNT-64.png', 'UHC': 'UHC-64.png',
    'Warlords': 'Warlords-64.png', 'Wool Games': 'WoolGames-64.png', 'Arena Brawl': 'Arena-64.png', 'Paintball': 'Paintball-64.png', 'Quake': 'Quakecraft-64.png',
    'VampireZ': 'VampireZ-64.png', 'Walls': 'Walls-64.png', 'TKR': 'TurboKartRacers-64.png', 'Crazy Walls': 'CrazyWalls-64.png', 'SkyClash': 'SkyClash-64.png',
    'Housing': 'Housing-64.png', 'General': 'General-64.png',
  };
  const ALIAS = { 'The Pit': 'Pit', 'Quakecraft': 'Quake', 'Blitz SG': 'Blitz', 'Survival Games': 'Blitz', 'Turbo Kart Racers': 'TKR', 'Smash': 'Smash Heroes', 'Cops & Crims': 'Cops and Crims', 'Holiday': 'Christmas' };
  const canon = (name) => { const n = String(name || '').replace(/^Max\s+/, '').trim(); return ALIAS[n] || n; };

  // The name people see. Saved data, icons and achievement keys keep Hypixel's own "Christmas".
  const label = (name) => String(name || '').replace(/^Max\s+/, '').replace(/^Christmas$/, 'Holiday');

  function useClassic() {
    const pref = document.documentElement.getAttribute('data-icons') || localStorage.getItem('litstats_icon_mode') || 'theme';
    return pref === 'classic' || (pref === 'theme' && document.documentElement.getAttribute('data-theme') === 'minecraft');
  }
  function game(name) {
    const n = canon(name);
    if (useClassic() && CLASSIC[n]) return `/img/mc/${CLASSIC[n]}`;
    return `/img/games/${MODERN[n] || n.replace(/\s/g, '') + '-64.png'}`;
  }

  // Swap already-rendered icons in place. Only modern badges (img/games/...) or images explicitly
  // tagged data-game-icon="Name" are touched; img/mc/ is also used for plain item pictures.
  const BY_FILE = {};
  Object.entries(MODERN).forEach(([g, f]) => { BY_FILE[f] = g; });
  function refresh(root = document) {
    root.querySelectorAll('img').forEach((img) => {
      let g = img.dataset.gameIcon;
      if (!g) {
        const m = (img.getAttribute('src') || '').match(/img\/games\/([^/?#]+)$/);
        g = m && BY_FILE[m[1]];
        if (!g) return;
        img.dataset.gameIcon = g;
      }
      const next = game(g);
      if (!(img.getAttribute('src') || '').endsWith(next.slice(1))) img.src = next;
    });
  }
  document.addEventListener('lit:settings', (e) => { if (e.detail.key === 'icons' || e.detail.key === 'theme') refresh(); });
  // Static icons in page markup (e.g. the homepage tiles) follow the setting from the start.
  const initial = () => { if (useClassic()) refresh(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initial); else initial();

  return { game, refresh, useClassic, canon, label };
})();
window.LitIcons = LitIcons;


/* ==========================================================================
   LitSFX: quiet UI sounds. Files live in /sounds/. Muted when the
   "sfx" setting is off (localStorage litstats_sfx = 'off').
     LitSFX.play('pop')                     one-shot sample
     LitSFX.play('click', { volume, rate, pan }) (a plain number still works as volume)
     LitSFX.tick(freq, ms)                  tiny synthesised tick
     LitSFX.synth('whoosh', { gain, pan })  synthesised game sound (list in SYN below)
     LitSFX.warm(['hit'])                   preload samples that will play without a click
   Or add data-sfx="click" to any element.
   ========================================================================== */
const LitSFX = (() => {
  const BASE = '/sounds/';
  const FILES = { click: 'click.ogg', pop: 'pop.ogg', open: 'chestopen.ogg', close: 'chestclosed.ogg',
    break: 'break.ogg', glass: 'glass1.ogg', hit: 'successful_hit.ogg', portal: 'portal.ogg', fuse: 'fuse.ogg',
    levelup: 'levelup.ogg', challenge: 'challenge_complete.ogg', xp: 'exp-multi.mp3' };
  // Kept low on purpose: these are UI ticks, not game audio. glass (the splash-like smash) is the harshest, so it's quietest.
  const VOL = { click: .12, pop: .14, open: .16, close: .14, break: .13, glass: .07, hit: .13, portal: .11, fuse: .13, levelup: .18, challenge: .2, xp: .15 };
  const COOLDOWN = 150;                         // ms: the same sound never plays twice inside this window
  // A sound belongs to the click that caused it. One that can't start within this time (file still downloading,
  // audio waking up) is dropped: a late sound out of nowhere is worse than none.
  const MAX_LATE = 200;
  const WARM = ['click', 'pop', 'glass', 'hit'];  // decoded on the first gesture, so the common ones are instant
  const lastPlayed = {}, buffers = {}, loading = {}, broken = {};
  let ctx = null, lastTick = 0;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => { try { return localStorage.getItem('litstats_sfx') !== 'off'; } catch (e) { return true; } };
  // Master volume: the settings slider (0 to 100, default 60). The top of the slider is 70% of the old fixed level.
  const VOL_KEY = 'litstats_sfx_vol', MAX_GAIN = .7;
  const level = () => { try { const v = localStorage.getItem(VOL_KEY); return Math.max(0, Math.min(100, v == null ? 60 : Number(v) || 0)); } catch (e) { return 60; } };
  const master = () => (level() / 100) * MAX_GAIN;

  function audio() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; try { ctx = new AC(); } catch (e) { return null; } }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }
  // Fetch and decode a sample once; afterwards it plays with no network or decoding in the way.
  function load(name) {
    if (buffers[name] || broken[name]) return Promise.resolve(buffers[name]);
    const c = audio(); if (!c) { broken[name] = true; return Promise.resolve(null); }
    return (loading[name] ||= fetch(BASE + FILES[name])
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .then((data) => new Promise((ok, fail) => c.decodeAudioData(data, ok, fail)))
      .then((buf) => (buffers[name] = buf))
      .catch(() => { broken[name] = true; return null; }));        // e.g. a browser that can't decode .ogg: <audio> below
  }
  // { pan: -1 (left) to 1 (right) }: a node that places the sound, or the speakers when there's no pan
  function panTo(c, pan) {
    if (!pan || !c.createStereoPanner) return c.destination;
    const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(c.destination); return p;
  }
  // Browsers only allow audio after a user gesture; unlock on the first one and warm the common sounds.
  ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, () => { if (enabled() && audio()) WARM.forEach(load); }, { once: true, capture: true }));

  function start(name, o, at) {
    if (performance.now() - at > MAX_LATE) return;                // too late to belong to the click: skip it
    const vol = Math.max(0, Math.min(1, o.volume ?? VOL[name] ?? .14)) * master();
    if (buffers[name] && ctx && ctx.state === 'running') {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buffers[name]; g.gain.value = vol;
      if (o.rate) src.playbackRate.value = o.rate;
      src.connect(g); g.connect(panTo(ctx, o.pan)); src.start();
      return;
    }
    if (!broken[name]) return;
    // fallback: a plain <audio> element, stopped at once if it only gets going late
    const a = new Audio(BASE + FILES[name]);
    a.volume = vol;
    if (o.rate) { a.playbackRate = o.rate; a.preservesPitch = false; }
    a.play().then(() => { if (performance.now() - at > MAX_LATE) a.pause(); }).catch(() => {});
  }

  function play(name, opts) {
    if (!enabled() || !FILES[name]) return;
    const now = performance.now();
    if (now - (lastPlayed[name] || 0) < COOLDOWN) return;
    lastPlayed[name] = now;
    const o = typeof opts === 'number' ? { volume: opts } : (opts || {});
    try {
      const c = audio();
      if (buffers[name] && c && c.state === 'running') return start(name, o, now);
      // not ready yet: wait for the file and for audio to wake up, but only as long as MAX_LATE allows
      const woke = c && c.state !== 'running' ? c.resume().catch(() => {}) : null;
      Promise.all([load(name), woke]).then(() => start(name, o, now));
    } catch (e) {}
  }

  function tick(freq = 1400, ms = 28) {
    if (!enabled() || calm.matches) return;
    const now = performance.now();
    if (now - lastTick < 40) return;            // guards against bursts, never against moving card to card
    lastTick = now;
    try {
      const c = ctx; if (!c || c.state !== 'running') return;   // never start audio from a hover
      const osc = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      osc.type = 'sine'; osc.frequency.value = freq;
      g.gain.setValueAtTime(.025, t); g.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000);
      osc.connect(g); g.connect(c.destination); osc.start(t); osc.stop(t + ms / 1000);
    } catch (e) {}
  }

  // One delegated click listener for the whole site.
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const tagged = t.closest('[data-sfx]');
    if (tagged) return play(tagged.dataset.sfx);
    if (t.closest('#themeBtn')) return play('glass');
    if (t.closest('#sfxBtn, #sfx-toggle')) return;            // components.js plays its own confirmation
    if (t.closest('.tier-dot, .bookmark-btn, .ach-action-btn')) return play('pop');
    if (t.closest('.primary-btn')) return play('hit');
    if (t.closest('.filter-pill-btn, .view-switch button, .nav-btn, .settings-btn, .btn-toggle-view')) return play('click');
  }, true);

  // Hover tick: once when the pointer moves onto a different card, never for movement inside one.
  let hovered = null;
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = e.target.closest && e.target.closest('.ach-card');
    if (card === hovered) return;
    hovered = card;
    if (card) tick();
  }, { passive: true });

  // Small synthesised game sounds (no files): thud, crunch, plink, coin, whoosh. Same master volume as everything else.
  // The ranking battle adds tick (opts.freq), slam, riser and draw.
  const NOISE = {};
  let OUT = null;                                  // where burst/tone send their sound: set by synth() for a pan, else the speakers
  function noise(c, secs) {
    const k = secs.toFixed(2); if (NOISE[k]) return NOISE[k];
    const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * secs)), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (NOISE[k] = b);
  }
  const SYN = {
    thud:   (c, t, g) => { burst(c, t, .09, 'lowpass', 520, .9 * g); tone(c, t, 'sine', 120, 60, .1, .7 * g); },
    crunch: (c, t, g) => { burst(c, t, .16, 'bandpass', 1500, 1.1 * g); burst(c, t, .08, 'lowpass', 380, .7 * g); },
    plink:  (c, t, g) => tone(c, t, 'square', 740, 1110, .1, .22 * g),
    coin:   (c, t, g) => { tone(c, t, 'square', 988, 988, .07, .2 * g); tone(c, t + .07, 'square', 1319, 1319, .16, .2 * g); },
    whoosh: (c, t, g) => burst(c, t, .4, 'bandpass', 700, .5 * g, 280, 2200),
    sparkle: (c, t, g) => { [1568, 2093, 2637].forEach((f, i) => tone(c, t + i * .05, 'triangle', f, f, .14, .18 * g)); },
    tick:   (c, t, g, o) => tone(c, t, 'triangle', o.freq || 1200, o.freq || 1200, .035, .12 * g),
    slam:   (c, t, g) => { tone(c, t, 'sine', 150, 38, .45, .9 * g); burst(c, t, .22, 'lowpass', 900, .8 * g); burst(c, t, .06, 'highpass', 2500, .25 * g); },
    riser:  (c, t, g) => { burst(c, t, .7, 'bandpass', 400, .32 * g, 300, 4200); tone(c, t, 'sawtooth', 110, 440, .7, .045 * g); },
    draw:   (c, t, g) => { tone(c, t, 'triangle', 523, 523, .22, .16 * g); tone(c, t + .16, 'triangle', 523, 523, .3, .16 * g); },
  };
  function burst(c, t, dur, type, freq, gain, f0, f1) {
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noise(c, dur + .02); f.type = type; f.frequency.setValueAtTime(f0 || freq, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(OUT || c.destination); src.start(t); src.stop(t + dur + .02);
  }
  function tone(c, t, type, f0, f1, dur, gain) {
    const o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(OUT || c.destination); o.start(t); o.stop(t + dur + .02);
  }
  const lastSyn = {};
  // synth(name, { gain, pan, freq }): pan -1 (left) to 1 (right)
  function synth(name, opts) {
    if (!enabled() || !SYN[name]) return;
    const now = performance.now(); if (now - (lastSyn[name] || 0) < 30) return; lastSyn[name] = now;
    try {
      const c = audio(); if (!c || c.state !== 'running') return;
      const o = opts || {};
      OUT = o.pan ? panTo(c, o.pan) : null;
      SYN[name](c, c.currentTime, master() * (o.gain || 1), o);
    } catch (e) {} finally { OUT = null; }
  }
  // Fetch and decode samples ahead of time, for sounds that play without a click (a cutscene, a reveal).
  function warm(names) { if (enabled()) (names || []).forEach((n) => { if (FILES[n]) load(n); }); }

  return { play, tick, synth, warm, get enabled() { return enabled(); },
    get volume() { return level(); },
    setVolume(v) { try { localStorage.setItem(VOL_KEY, String(Math.max(0, Math.min(100, Math.round(v))))); } catch (e) {} },
    toggle(v) { if (window.LitSettings) window.LitSettings.set('sfx', v ? 'on' : 'off'); else localStorage.setItem('litstats_sfx', v ? 'on' : 'off'); if (v) play('pop'); } };
})();
window.LitSFX = LitSFX;

/* ==========================================================================
   Keyboard shortcuts (can be turned off in settings: "Keyboard Shortcuts")
     /      focus the page's search box (only when there is one)
     Esc    leave the search box
     1 / 2  leaderboard tabs
   Easter egg: up up down down left right left right B A. Arrow keys are never
   blocked or made noisy: nothing shows until the first four keys match, a wrong
   key resets silently, and focus inside any form control or keyboard widget is ignored.
   ========================================================================== */
(function initShortcuts() {
  const shortcutsOn = () => { try { return localStorage.getItem('litstats_shortcuts') !== 'off'; } catch (e) { return true; } };
  const visible = (el) => el && el.offsetParent !== null ? el : null;     // aplb's Max Games tab has its own search box
  const searchBox = () => visible(document.getElementById('mg-searchInput')) || document.getElementById('searchInput') || document.getElementById('achSearch') || document.getElementById('top-search-input');
  const WIDGETS = 'input, select, textarea, [contenteditable=""], [contenteditable="true"], [role="listbox"], [role="grid"], [role="slider"], [role="tablist"], [role="menu"], .mw-rail, .mw-sr';
  const inWidget = () => { const a = document.activeElement; return !!(a && a !== document.body && a.closest && a.closest(WIDGETS)); };

  const SEQ = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  const GLYPH = { arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', b: 'B', a: 'A' };
  let pos = 0, toastEl = null, toastT = 0;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'lit-key-toast'; toastEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 1400);
  }

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !shortcutsOn()) return;
    const key = (e.key || '').toLowerCase();

    if (key === 'escape') {
      const box = searchBox();
      if (box && document.activeElement === box) { box.blur(); if (typeof runLocalSearch === 'function') runLocalSearch(''); }
      return;
    }
    if (inWidget()) { pos = 0; return; }

    if (key === '/') { const box = searchBox(); if (box) { e.preventDefault(); box.focus(); } return; }
    if (key === '1' || key === '2' || key === '3') {
      const tab = document.querySelector(`[data-tab="${{ 1: 'players', 2: 'countries', 3: 'maxgames' }[key]}"]`);
      if (tab) tab.click();
      return;
    }

    // Easter egg: never preventDefault, never a sound until it's clearly intentional
    if (key === SEQ[pos]) {
      pos++;
      if (pos >= 4) toast(SEQ.slice(0, pos).map((k) => GLYPH[k]).join(' '));
      if (pos === SEQ.length) {
        pos = 0;
        if (/\/(limbo|idle)(\.html)?$/.test(location.pathname)) { document.dispatchEvent(new CustomEvent('lit:konami')); return; }
        LitSFX.play('levelup'); setTimeout(() => { location.href = 'limbo'; }, 350);
      }
    } else {
      pos = key === SEQ[0] ? 1 : 0;
    }
  });
})();

/* ==========================================================================
   LitMusic: the site's background music ("Cipher", credited in the made-by tooltip).
     Settings > Music: Off (default) or Cipher on every page. The volume slider sits under the sound slider in the
     speaker pop-out. A page can take over with LitMusic.force(true): Lit Mines plays it whenever the volume is above 0.
   It starts on the first real click or key, fades in and out, and rests while the tab is hidden.
   ========================================================================== */
const LitMusic = (() => {
  const SRC = '/sounds/music/cipher.mp3', KEY = 'litstats_music', VOL = 'litstats_music_vol', MAXG = 0.55;
  let el = null, ctx = null, gain = null, want = false, stopT = 0, back = false, forced = false, kicked = false;
  const mode = () => { try { return localStorage.getItem(KEY) === 'cipher' ? 'cipher' : 'off'; } catch (e) { return 'off'; } };
  const level = () => {
    try {
      const v = localStorage.getItem(VOL) != null ? localStorage.getItem(VOL) : localStorage.getItem('lm_music');   // lm_music: Lit Mines' old own setting
      return v == null ? 40 : Math.max(0, Math.min(100, Math.round(Number(v)) || 0));
    } catch (e) { return 40; }
  };
  const wanted = () => (forced || mode() === 'cipher') && level() > 0 && !document.hidden;
  const g = (v) => Math.pow(v / 100, 2) * MAXG;
  function fade(to, sec) {
    if (gain && ctx) { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(to, t + sec); }
    else if (el) el.volume = Math.min(1, to / MAXG);
  }
  function go() {
    if (!kicked || !wanted()) return;
    if (!el) {
      const AC = window.AudioContext || window.webkitAudioContext;
      el = new Audio(); el.loop = true; el.preload = 'auto'; el.src = SRC;
      try { ctx = new AC(); gain = ctx.createGain(); gain.gain.value = 0; ctx.createMediaElementSource(el).connect(gain); gain.connect(ctx.destination); } catch (e) { ctx = gain = null; el.volume = 0; }
    }
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    clearTimeout(stopT); want = true; fade(g(level()), 2.5);
    const p = el.play(); if (p && p.catch) p.catch(() => { want = false; });
  }
  function rest(sec) {
    if (!el) return; want = false; fade(0, sec);
    clearTimeout(stopT); stopT = setTimeout(() => { if (!want && el) el.pause(); }, sec * 1000 + 60);
  }
  function sync() { if (wanted()) { if (el && want) fade(g(level()), 0.15); else go(); } else rest(0.4); }
  function kick(e) {
    if (!e.isTrusted) return;                     // only real input starts it
    kicked = true; document.removeEventListener('pointerdown', kick, true); document.removeEventListener('keydown', kick, true);
    go();
  }
  document.addEventListener('pointerdown', kick, true); document.addEventListener('keydown', kick, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (want) { back = true; rest(0.3); } } else if (back) { back = false; go(); }
  });
  document.addEventListener('lit:settings', (e) => { if (e.detail && e.detail.key === 'music') sync(); });
  window.addEventListener('storage', (e) => { if (!e.key || e.key === KEY || e.key === VOL) sync(); });
  return {
    get mode() { return mode(); }, get volume() { return level(); },
    setVolume(v) { try { localStorage.setItem(VOL, String(Math.max(0, Math.min(100, Math.round(v))))); } catch (e) { /* this visit only */ } sync(); },
    force(on) { forced = !!on; sync(); },
  };
})();
window.LitMusic = LitMusic;
