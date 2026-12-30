/* statkit.js: small building blocks for the Bed Wars, SkyWars and Murder Mystery pages: tables, bars, facts, coloured
   ratios and the page tabs. Styles are in statkit.css. Everything returns HTML text; the page decides where it goes. */
window.StatKit = (() => {
  'use strict';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
  const n = (v) => Math.round(num(v)).toLocaleString();
  const ratio = (a, b) => (b ? (a / b).toFixed(2) : num(a).toFixed(2));
  const share = (a, of) => `${((a / (of || 1)) * 100).toFixed(a / (of || 1) < .1 ? 1 : 0)}%`;

  /* above which value a ratio turns yellow, light red, dark red */
  const STEPS = { wlr: [1, 3, 5], fkdr: [3, 5, 10], bblr: [2, 4, 10],
    /* two teams, and often a full party: the same player's ratios are several times higher there. Teams of 3 and 4 are only a little easier, and alike. */
    'fkdr-4v4': [12, 25, 50], 'wlr-4v4': [10, 25, 50], 'bblr-4v4': [4, 7, 15], 'fkdr-teams': [3.5, 6, 12], 'wlr-teams': [1.25, 3.5, 6],
    /* Solo: alone against seven others, so a little less is needed */
    'fkdr-solo': [2, 4, 8], 'wlr-solo': [.6, 1.5, 3], 'bblr-solo': [1.75, 3.5, 8] };
  /* SkyWars and Murder Mystery: from which value on it is white, yellow, light red, red. Below the first it is grey. */
  const GATES = { 'sw-kdr': [1, 2, 4, 9], 'sw-wlr': [.3, .5, 1, 2], 'mm-kdr': [1, 2, 3, 5], 'mm-rate': [.35, .5, .6, .7],
    'mm-rate-classic': [.5, .65, .74, .8], 'mm-rate-double': [.4, .55, .65, .75], 'mm-rate-infection': [.5, .6, .68, .75], 'mm-kdr-infection': [.5, 1, 2, 4], 'mm-kdr-assassins': [2, 3, 5, 8],
    'bz-kdr': [1, 2, 4, 9], 'bz-wlr': [.15, .3, .7, 1.2] };
  const good = (kind, v) => { const g = GATES[kind]; if (g) return ['good-low', 'good-0', 'good-1', 'good-2', 'good-3'][g.filter((x) => v >= x).length]; const s = STEPS[kind]; return !s ? '' : v > s[2] ? 'good-3' : v > s[1] ? 'good-2' : v > s[0] ? 'good-1' : ''; };
  good.has = (kind) => !!(GATES[kind] || STEPS[kind]);
  good.cell = (kind, a, b) => ({ text: ratio(a, b), cls: `r ${good(kind, a / (b || 1))}` });

  const line = (l, v, tone) => `<div class="bw-line"><span>${l}</span><b${tone ? ` class="t-${tone}"` : ''}>${typeof v === 'string' ? v : n(v)}</b></div>`;
  const ICON = { iron_ingot: 1, gold_ingot: 'img/gold_ingot.png', diamond: 'img/diamond.png', emerald: 1 };
  const iconSrc = (id) => (typeof ICON[id] === 'string' ? ICON[id] : window.MCEngine ? MCEngine.getApiFallback({ id }) : '');
  const withIcon = (text, id) => `<span class="ic"><img src="${esc(iconSrc(id))}" alt="" width="18" height="18" loading="lazy">${text}</span>`;

  /* ---------- sorting: any table whose column heads are made with sortHead(). First click: numbers high to low, words A to Z; second
     click turns it round, third click puts the original order back. A row named Overall stays on top. ---------- */
  const sortHead = (html, attrs = '') => `<th scope="col"${attrs}><button type="button" class="th-sort">${html}</button></th>`;
  /** What a cell sorts by: data-v if it has one, else a time (2h 5m), else the number in it, else its words. */
  function sortValue(text) {
    const t = String(text ?? '').trim(); if (!t || t === '-') return -Infinity;
    if (/^(\d+\s*[dhms]\s*,?\s*)+$/.test(t)) return [...t.matchAll(/(\d+)\s*([dhms])/g)].reduce((s, m) => s + m[1] * { d: 86400, h: 3600, m: 60, s: 1 }[m[2]], 0);
    return /^[+-]?[\d,]*\.?\d+\s*%?$/.test(t) ? parseFloat(t.replace(/,/g, '')) : t.toLowerCase();
  }
  const cmp = (a, b) => (typeof a === 'number' && typeof b === 'number' ? (a === b ? 0 : a - b) : typeof a === typeof b ? String(a).localeCompare(String(b)) : typeof a === 'number' ? -1 : 1);
  function sortBy(btn) {
    const th = btn.closest('th'), table = btn.closest('table'), body = table.tBodies[0], rows = [...body.rows], at = th.cellIndex; if (rows.length < 2) return;
    rows.forEach((r, i) => { if (r.dataset.at === undefined) r.dataset.at = i; });
    const val = (r) => { const c = r.cells[at]; return c ? sortValue(c.dataset.v ?? c.textContent) : -Infinity; }, first = rows.some((r) => typeof val(r) === 'string') ? 'ascending' : 'descending', was = th.getAttribute('aria-sort');
    const now = !was ? first : was === first ? (first === 'ascending' ? 'descending' : 'ascending') : '';
    [...th.parentNode.cells].forEach((c) => c.removeAttribute('aria-sort')); if (now) th.setAttribute('aria-sort', now);
    table.classList.toggle('sorted', !!now);
    const pin = (r) => (r.cells[0].textContent.trim() === 'Overall' ? 0 : 1), back = (a, b) => a.dataset.at - b.dataset.at;
    body.append(...rows.sort((a, b) => (!now ? back(a, b) : pin(a) - pin(b) || (now === 'ascending' ? 1 : -1) * cmp(val(a), val(b)) || back(a, b))));
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.th-sort'); if (b) sortBy(b); });

  /** heads: 'Name' or ['Short', 'What it means']. rows: cells of text, or { text, cls }. The first cell names the row. */
  const table = (heads, rows, label = 'Stats by mode') => `<div class="bw-scroll" tabindex="0" role="region" aria-label="${esc(label)}"><table class="bw-table"><thead><tr>${heads.map((h) => sortHead(Array.isArray(h) ? `<abbr title="${esc(h[1])}">${h[0]}</abbr>` : h)).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td${c && c.cls ? ` class="${c.cls}"` : ''}${c && c.v !== undefined ? ` data-v="${c.v}"` : ''}>${c && c.text !== undefined ? c.text : c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;

  /** Bars for one measure: rows = { name, value, label, note, tip }. `of` draws a faint bar behind: what it is part of. */
  function bars(rows, max) {
    const top = max || Math.max(...rows.map((r) => r.of || r.value), 1);
    return `<div class="bw-chart">${rows.map((r) => `<div class="bw-crow" title="${esc(r.tip || `${r.name}: ${r.label}`)}"><span>${r.name}</span><span class="bw-cbar">${r.of ? `<i class="of" style="width:${((r.of / top) * 100).toFixed(2)}%"></i>` : ''}<i style="width:${((r.value / top) * 100).toFixed(2)}%"></i></span><b>${r.label}${r.note ? `<small>${r.note}</small>` : ''}</b></div>`).join('')}</div>`;
  }
  const panel = (title, body, note) => `<div class="bw-panel"><h2 class="bw-h">${title}</h2>${note ? `<p class="bw-key">${note}</p>` : ''}${body}</div>`;
  /** Number tiles. items = [label, value, tone]; a zero or missing number is left out. Tones are the colours in statkit.css. */
  const tiles = (title, items) => { const x = items.filter((i) => (typeof i[1] === 'string' ? i[1] : num(i[1]))); return x.length ? panel(title, `<dl class="st-tiles">${x.map(([l, v, tone]) => `<div${tone ? ` class="t-${tone}"` : ''}><dt>${l}</dt><dd>${typeof v === 'string' ? v : n(v)}</dd></div>`).join('')}</dl>`) : ''; };
  /** Facts worth a look: [number, what it is, picture, part]. part = 0 to 1 draws a bar under it. */
  const facts = (list, title = 'Worth knowing') => (list.length ? `<div class="bw-panel"><h2 class="bw-h">${title}</h2><ul class="bw-facts">${list.map(([big, text, icon, part]) => `<li><span class="bw-fic"><img src="${esc(icon)}" alt="" loading="lazy" width="30" height="30"></span><div><b>${big}</b><p>${text}</p></div>${part === undefined ? '' : `<i class="bw-bar" aria-hidden="true"><i style="width:${(Math.max(0, Math.min(1, part)) * 100).toFixed(1)}%"></i></i>`}</li>`).join('')}</ul></div>` : '');
  const empty = (text, icon) => `<div class="bw-panel bw-empty">${icon ? `<img src="${esc(icon)}" alt="" onerror="this.remove()">` : ''}<p>${text}</p></div>`;
  /** The unlock tree as a small picture, turned on its side. at(i) = 'own', 'next' or 'lock'. */
  function treeArt(cells, cols, at) {
    const U = 7, G = 6, c = cells.map((i) => i % cols), r = cells.map((i) => Math.floor(i / cols)), x0 = Math.min(...r) * U, y0 = Math.min(...c) * U;
    return `<svg viewBox="${x0} ${y0} ${(Math.max(...r) + 1) * U - 1 - x0} ${(Math.max(...c) + 1) * U - 1 - y0}" aria-hidden="true">${cells.map((i) => `<rect class="${at(i)}" x="${Math.floor(i / cols) * U}" y="${(i % cols) * U}" width="${G}" height="${G}" rx="1"/>`).join('')}</svg>`;
  }
  /** A button to another tab. part = 0 to 1 fills its bar, art is a picture for the right-hand side, go is the call to open it. */
  const door = (tab, cls, icon, title, text, part, art, go = 'Open') => `<button type="button" class="st-door ${cls}" data-open="${tab}">${art ? `<span class="st-door-art" aria-hidden="true">${art}</span>` : ''}<img src="${esc(icon)}" alt=""><span class="st-door-text"><b>${title}</b><small>${text}</small>${part === undefined ? '' : `<i aria-hidden="true"><u style="width:${(Math.min(1, part) * 100).toFixed(1)}%"></u></i>`}</span><em class="st-door-go">${go}</em></button>`;

  /** The page's tabs (.st-tab[data-tab] buttons and #tab-NAME sections). Remembers the open one in the address as ?tab=. */
  function tabs(names, first, onShow) {
    const bar = document.querySelector('.st-tabs'), T = { active: first };
    T.url = (player) => { const q = new URLSearchParams(); if (T.active !== names[0]) q.set('tab', T.active); if (player) q.set('player', player); return location.pathname + (q.toString() ? '?' + q : '') + (T.active === 'descent' ? location.hash : ''); };
    // every other tab gets a plain way back to the stats, above its content
    names.slice(1).forEach((t) => { const s = document.getElementById('tab-' + t); if (s && !s.previousElementSibling?.classList.contains('st-back')) s.insertAdjacentHTML('beforebegin', `<button type="button" class="st-back" data-open="${names[0]}" data-back="${t}" hidden><span aria-hidden="true">&larr;</span> Back to stats</button>`); });
    T.show = (tab, push) => {
      const was = T.active;
      T.active = names.includes(tab) ? tab : names[0];
      if (window.MCEngine) MCEngine.hideTooltip();
      names.forEach((t) => { const on = t === T.active, b = bar.querySelector(`[data-tab="${t}"]`); b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; document.getElementById('tab-' + t).hidden = !on; });
      document.querySelectorAll('.st-back').forEach((b) => { b.hidden = b.dataset.back !== T.active; });
      if (push) go(was);
      if (onShow) onShow(T.active);
    };
    /* The browser's Back button: a sub page always goes back to this page's first tab, never past it. Leaving the first tab adds one step
       to the history; moving between sub pages does not. */
    const player = () => new URLSearchParams(location.search).get('player');
    function go(was) {
      if (T.active !== names[0] && was === names[0]) history.pushState({ sub: 1 }, '', T.url(player()));
      else history.replaceState(history.state, '', T.url(player()));
    }
    T.open = (tab) => {                                  // first look at the address: a link straight to a sub page gets the first tab behind it
      T.show(tab); if (T.active === names[0] || history.state?.sub) return;
      const to = T.url(player()), sub = T.active; T.active = names[0]; history.replaceState(null, '', T.url(player())); T.active = sub; history.pushState({ sub: 1 }, '', to);
    };
    let shown = player();                                // the player on screen may be newer than the one in the step we return to
    T.loaded = (name) => { shown = name || null; history.replaceState(history.state, '', T.url(shown)); };
    window.addEventListener('popstate', () => { T.show(new URLSearchParams(location.search).get('tab') || names[0]); history.replaceState(history.state, '', T.url(shown)); });
    bar.addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) T.show(b.dataset.tab, true); });
    bar.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); T.show(names[(names.indexOf(T.active) + d + names.length) % names.length], true); bar.querySelector('.active').focus(); });
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('main [data-open]'); if (!b) return; T.show(b.dataset.open, true); bar.scrollIntoView({ block: 'center' }); bar.querySelector('.active').focus({ preventScroll: true }); });
    return T;
  }
  /** The gold tick of a complete collection. */
  const TICK = '<i class="k-tick" title="Has all of them"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l5 5 9-11"/></svg><span class="sr-only">Has all of them: </span></i>';
  /** The picture a .k-glow tile takes its colours from. A full address: a short one would be looked up beside the stylesheet. */
  const glow = (src) => `--p:url('${esc(new URL(src, document.baseURI).href)}')`;
  return { TICK, glow, esc, num, n, ratio, share, good, line, sortHead, sortValue, withIcon, iconSrc, table, bars, panel, facts, tiles, treeArt, empty, door, tabs };
})();
