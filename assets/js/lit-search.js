/* ==========================================================================
   lit-search.js: player suggestions (with heads) for every player search box.
   Opt in with  <input data-player-search>  — components.js loads this file when one exists.
   Sources, best first:
     1. your recent searches + pinned player (instant, offline)
     2. players on the AP / Quest leaderboards (static JSON the site already ships)
     3. everyone LitStats has looked up (GET /api/search?q=, Redis name index, CDN cached)
   Picking a suggestion submits the box the same way the page already does (form submit or Enter),
   so no page code has to change. Keyboard: ↓ ↑ to move, Tab / Shift+Tab to fill in the next / previous name, Enter to pick, Esc to close.
   ========================================================================== */
(function () {
  if (window.LitSearch) return;
  const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : '';  // same-origin in prod (no cross-origin preflight)
  const RECENT_KEY = 'litstats_recent', MAX_RECENT = 8, MAX_SHOWN = 8;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;
  const headUrl = (p) => `https://minotar.net/helm/${encodeURIComponent(p.uuid || p.name)}/32.png`;
  const headFallback = (p) => p.uuid ? `https://vzge.me/face/32/${p.uuid}.png` : '';

  /* ---------- sources ---------- */
  const store = {
    get() { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch (e) { return []; } },
    set(v) { try { localStorage.setItem(RECENT_KEY, JSON.stringify(v.slice(0, MAX_RECENT))); } catch (e) {} },
  };
  function remember(name, uuid) {
    if (!NAME_RE.test(name || '')) return;
    const list = store.get().filter((p) => p.name.toLowerCase() !== name.toLowerCase());
    list.unshift({ name, uuid: uuid || null, t: Date.now() });
    store.set(list);
  }
  function pinned() { try { const v = localStorage.getItem('litstats_pinnedPlayer'); return v ? { name: String(v).replace(/^"|"$/g, '') } : null; } catch (e) { return null; } }   // stored as a plain name (pin.js)

  let board = null, boardLoading = null;          // [{ name, uuid, lname, tag }]
  function loadBoard() {
    if (board || boardLoading) return boardLoading;
    const files = [['ap_hunters_data.json', 'Top AP'], ['questers_data.json', 'Top questers']];
    boardLoading = Promise.all(files.map(([f, tag]) => fetch(f).then((r) => r.ok ? r.json() : null).catch(() => null).then((d) => {
      const out = [];
      (d?.country_leaderboard || []).forEach((c) => (c.top_players || []).forEach((p) => { if (p.username && p.username !== 'Unknown') out.push({ name: p.username, uuid: p.uuid, tag }); }));
      return out;
    }))).then((lists) => {
      const seen = new Set(); board = [];
      lists.flat().forEach((p) => { const k = p.name.toLowerCase(); if (!seen.has(k)) { seen.add(k); board.push({ ...p, lname: k }); } });
      board.sort((a, b) => a.lname.localeCompare(b.lname));
      return board;
    });
    return boardLoading;
  }

  const remote = new Map();                        // prefix -> Promise<players[]>
  function searchRemote(q) {
    const k = q.toLowerCase();
    if (!remote.has(k)) remote.set(k, fetch(`${API}/api/search?q=${encodeURIComponent(k)}`).then((r) => r.ok ? r.json() : { players: [] }).then((d) => d.players || []).catch(() => []));
    return remote.get(k);
  }

  /* ---------- dropdown ---------- */
  let box = null, active = null, items = [], hi = -1, timer = 0, seq = 0;
  // After a search the list stays shut until the person types again. Without this, the page's own reaction to the
  // search (its synthetic input event, a late network answer, the name just added to "Recent") reopened it.
  let quietSince = 0;
  function ensureBox() {
    if (box) return box;
    box = document.createElement('div');
    box.className = 'lit-suggest'; box.id = 'lit-suggest'; box.setAttribute('role', 'listbox'); box.hidden = true;
    box.addEventListener('mousedown', (e) => e.preventDefault());            // keep focus in the input
    box.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) pick(+li.dataset.i); });
    document.body.appendChild(box);
    return box;
  }
  function place() {
    if (!active || !box || box.hidden) return;
    const host = active.closest('.search-wrapper, .search-group, .search-bar-container') || active;
    const r = host.getBoundingClientRect();
    box.style.left = Math.round(r.left) + 'px'; box.style.top = Math.round(r.bottom + 6) + 'px';
    box.style.width = Math.round(Math.max(260, r.width)) + 'px';
  }
  function close() { if (box) box.hidden = true; hi = -1; clearTimeout(timer); seq++; if (active) active.setAttribute('aria-expanded', 'false'); }
  function settle() { quietSince = Date.now(); close(); }
  function render(list, q) {
    items = list.slice(0, MAX_SHOWN); hi = -1;
    if (!items.length || !active || quietSince) return close();
    const ql = q.toLowerCase();
    const mark = (n) => { const i = n.toLowerCase().indexOf(ql); return ql && i === 0 ? `<b>${esc(n.slice(0, ql.length))}</b>${esc(n.slice(ql.length))}` : esc(n); };
    ensureBox().innerHTML = items.map((p, i) => {
      const col = p.rank && typeof rankNameColour === 'function' ? rankNameColour(p.rank, p.monthlyRankColor) : '';
      return `<div class="lit-suggest-item" role="option" id="lit-sug-${i}" data-i="${i}" aria-selected="false">
        <img src="${headUrl(p)}" alt="" width="24" height="24" loading="lazy" ${headFallback(p) ? `onerror="this.onerror=null;this.src='${headFallback(p)}'"` : ''}>
        <span class="lit-suggest-name" data-cos="${esc(p.uuid || '')}"${col ? ` style="color:${col}"` : ''}>${mark(p.name)}</span>
        ${p.tag ? `<span class="lit-suggest-tag">${esc(p.tag)}</span>` : ''}
      </div>`;
    }).join('');
    box.hidden = false; active.setAttribute('aria-expanded', 'true'); active.setAttribute('aria-controls', 'lit-suggest');
    place();
  }
  function highlight(i) {
    if (!items.length) return;
    hi = (i + items.length) % items.length;
    box.querySelectorAll('.lit-suggest-item').forEach((el, k) => el.setAttribute('aria-selected', String(k === hi)));
    active.setAttribute('aria-activedescendant', 'lit-sug-' + hi);
  }

  async function update() {
    if (!active || quietSince) return;
    const my = ++seq, q = active.value.trim(), ql = q.toLowerCase();
    const out = [], seen = new Set();
    const add = (p, tag) => { const k = (p.name || '').toLowerCase(); if (!k || seen.has(k)) return; seen.add(k); out.push({ ...p, tag: p.tag || tag }); };
    const match = (n) => !ql || n.toLowerCase().startsWith(ql);
    const pin = pinned(); if (pin && pin.name && match(pin.name)) add({ name: pin.name, uuid: pin.uuid }, 'Pinned');
    store.get().forEach((p) => { if (match(p.name)) add(p, 'Recent'); });
    if (ql) {
      const b = board || await loadBoard();
      if (my !== seq) return;
      for (const p of b || []) { if (p.lname.startsWith(ql)) add(p); if (out.length >= MAX_SHOWN) break; }
    }
    render(out, q);
    if (ql.length >= 2 && out.length < MAX_SHOWN) {
      const r = await searchRemote(ql);
      if (my !== seq || !active) return;
      r.forEach((p) => add(p));
      render(out, q);
    }
  }

  function submit(input) {
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (input.form && typeof input.form.requestSubmit === 'function') { input.form.requestSubmit(); return; }
    input.__litSynthetic = true;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true }));
    input.__litSynthetic = false;
  }
  function pick(i) {
    const p = items[i], input = active; if (!p || !input) return;
    input.value = p.name; remember(p.name, p.uuid); settle();
    window.LitSFX?.play?.('click');
    submit(input);
  }

  /* ---------- wiring (event delegation: works for inputs added later too) ---------- */
  const isTarget = (el) => el && el.matches && el.matches('input[data-player-search]');
  document.addEventListener('focusin', (e) => {
    if (!isTarget(e.target)) return;
    active = e.target; active.setAttribute('autocomplete', 'off'); active.setAttribute('role', 'combobox'); active.setAttribute('aria-autocomplete', 'list');
    if (quietSince && Date.now() - quietSince < 1500) return;      // the page refocused the box right after a search
    quietSince = 0;
    loadBoard(); update();
  });
  document.addEventListener('focusout', (e) => { if (e.target === active) setTimeout(() => { if (document.activeElement !== active) close(); }, 120); });
  document.addEventListener('input', (e) => {
    if (e.target !== active || !e.isTrusted) return;               // ignore the input event submit() fires itself
    quietSince = 0; clearTimeout(timer); timer = setTimeout(update, 120);
  });
  document.addEventListener('pointerdown', (e) => { if (isTarget(e.target) && e.target === active && quietSince) { quietSince = 0; update(); } });
  // Capture phase: runs before the page's own Enter handlers, so a highlighted suggestion wins.
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (!isTarget(t) || t.__litSynthetic) return;
    const open = box && !box.hidden && items.length;
    if (e.key === 'ArrowDown' && !open && quietSince) { quietSince = 0; update(); }
    else if (e.key === 'ArrowDown' && open) { e.preventDefault(); e.stopPropagation(); highlight(hi + 1); }
    else if (e.key === 'ArrowUp' && open) { e.preventDefault(); e.stopPropagation(); highlight(hi - 1); }
    else if (e.key === 'Tab' && open) {
      // Tab autocompletes: it fills the box with the next suggestion down (Shift+Tab: back up) without searching yet.
      e.preventDefault(); e.stopPropagation();
      highlight(hi < 0 && !e.shiftKey ? 0 : hi + (e.shiftKey ? -1 : 1));
      if (items[hi]) { t.value = items[hi].name; t.setSelectionRange?.(t.value.length, t.value.length); }
    }
    else if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Enter') {
      if (open && hi >= 0) { e.preventDefault(); e.stopImmediatePropagation(); pick(hi); }
      else { const v = t.value.trim(); if (NAME_RE.test(v)) remember(v); settle(); }
    }
  }, true);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, true);

  window.LitSearch = { remember, close };
})();
