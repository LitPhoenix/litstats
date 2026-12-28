/* lit-sync.js: site settings that follow the Discord sign-in (loaded by components.js, only when signed in).
   Pinned player, pinned goals, sorting, filters, theme and the rest still live in this browser, so every page keeps
   reading them the way it always did. This file compares them with what was last synced, sends what changed and takes
   what is newer (/api/auth?action=prefs). One small request when something changed, else at most one every ten minutes. */
(function () {
  'use strict';
  const KEYS = ['litstats_theme', 'site-a11y', 'site-a11y-contrast', 'litstats_font_mode', 'litstats_icon_mode', 'litstats_sfx', 'litstats_shortcuts', 'litstats_music', 'litstats_season',
    'litstats_pinnedPlayer', 'litstats_bw_goals', 'litstats_bw_view', 'litstats_flag',
    'litstats_sorts', 'litstats_anaPrefs2', 'litstats_bookmarked', 'litstats_ignored', 'litstats_density', 'litstats_display', 'litstats_excludeComp', 'litstats_filterLabelMode', 'litstats_filterStyle',
    'litstats_gold_ap', 'litstats_highestTier', 'litstats_historyHidden', 'litstats_maxesHidden', 'litstats_multiExclude', 'litstats_multiSelect', 'litstats_progressMode', 'litstats_qt_rail',
    'litstats_showBroken', 'litstats_showCompleted', 'litstats_showSecret', 'litstats_tierStyle'];
  const LIVE = 13;                         // the first ones apply right away; pages read the others when they open
  const STATE = 'litstats_sync', EVERY = 10 * 60000;
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const state = () => { try { return JSON.parse(get(STATE)) || null; } catch (e) { return null; } };
  const signedIn = () => get('litstats_authed') === '1';
  const tell = (text) => { const el = document.getElementById('settings-saved'); if (el) el.textContent = text; };

  /** What changed here since the last sync. The first time on a device everything counts as old, so the account wins. */
  function changes(st) {
    const out = {}, now = Date.now(), pend = (st && st.pend) || {};
    for (const k of KEYS) {
      const v = get(k); if (v && v.length > 8000) continue;
      if (!st) { if (v !== null) out[k] = [v, 1]; }
      else if (v !== (st.base[k] ?? null)) out[k] = pend[k] && pend[k][0] === v ? pend[k] : [v, now];      // keeps the time it was first noticed
    }
    if (st && JSON.stringify(out) !== JSON.stringify(pend)) put(STATE, JSON.stringify({ ...st, pend: out }));
    return out;
  }
  let busy = false;
  async function sync(leaving) {
    if (!signedIn() || busy || !window.LitAuth) return;
    const st = state(), mine = changes(st);
    if (st && !Object.keys(mine).length && (leaving || Date.now() - st.at < EVERY)) return;
    const before = Object.fromEntries(KEYS.map((k) => [k, get(k)]));
    busy = true;
    try {
      const r = await fetch(LitAuth.api + '/api/auth?action=prefs', { method: 'POST', credentials: 'include', keepalive: !!leaving, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ changes: mine }) });
      if (!r.ok) { tell('Saved on this device'); return; }
      const { prefs } = await r.json(), base = {}, moved = [];
      for (const k of KEYS) {
        const v = prefs[k] ? prefs[k][0] : before[k]; base[k] = v;
        if (v !== before[k] && get(k) === before[k]) { put(k, v); moved.push(k); }      // changed again meanwhile: goes out next time
      }
      put(STATE, JSON.stringify({ at: Date.now(), base }));
      tell('Follows your Discord sign-in');
      if (!moved.length) return;
      window.LitSettings?.reload?.();
      if (moved.includes('litstats_pinnedPlayer')) window.dispatchEvent(new Event('litpin:change'));
      document.dispatchEvent(new CustomEvent('lit:synced', { detail: { keys: moved } }));
      // first sync on this device: open the page again so its sorting and filters are the account's (never in the shop, mid-purchase)
      if (!st && moved.some((k) => KEYS.indexOf(k) >= LIVE) && !document.querySelector('main.sp')) location.reload();
    } catch (e) { /* offline or blocked: it all stays in this browser and goes out next time */ } finally { busy = false; }
  }

  let t = 0;
  const soon = () => { clearTimeout(t); t = setTimeout(() => sync(), 2500); };
  ['change', 'click', 'lit:settings'].forEach((e) => document.addEventListener(e, soon, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sync(true); });
  document.addEventListener('litauth:change', (e) => { if (!e.detail.user) { put(STATE, null); tell('Saved on this device'); } });
  if (state()) tell('Follows your Discord sign-in');
  sync();
  window.LitSync = { sync, KEYS };
})();
