/* Admin page, Lit Mines tab (the god dash): find a player, change their save.
   Only the fields you change are sent, so a player who keeps playing while you look loses nothing else.
   A save edited here counts as a save from another device: a game they have open pauses and loads it. */
(() => {
  const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : '';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const token = () => { try { return sessionStorage.getItem('ls_admin') || ''; } catch (e) { return ''; } };
  const toast = (m) => { const t = $('cp-toast'); if (!t) return; t.textContent = m; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = 'none'), 3200); };
  async function call(action, q, body) {
    const r = await fetch(API + '/api/idle?' + new URLSearchParams({ action, ...(q || {}) }), {
      method: body ? 'POST' : 'GET',
      headers: { 'X-Admin-Token': token(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  }
  const big = (n) => (Math.abs(n) >= 1e15 ? Number(n).toExponential(3) : Math.floor(n).toLocaleString('en-US'));
  const NUMS = [['pres', 'Prestige'], ['tok', 'Tokens'], ['boost', 'Boost (1 = x2 income)'], ['ore', 'Ore'], ['life', 'Lifetime ore (this run)'], ['all', 'All time ore'], ['dust', 'Mystery dust'], ['crates', 'Unopened crates']];
  let logRows = [], rows = [], cur = null, opened = false, priv = null;

  function paintList() {
    let h = '<div class="cp-quick"><input class="cp-in" id="gd-q" placeholder="Player name, or empty for the top 50" style="flex:1;min-width:180px">' +
      '<button class="cp-btn pri" id="gd-find" type="button">Find</button></div>';
    if (priv) h += priv.save && priv.mod ? '<div class="muted gd-priv">Private checks: on.</div>'
      : '<div class="muted gd-priv" style="color:#ff6b6b">Private checks: ' + (priv.save ? 'moderation off' : 'save check OFF, so saves are paused') + '. Run npm run ship on your computer to send them.</div>';
    if (!rows.length) h += '<div class="empty">No players found.</div>';
    else {
      h += '<table><thead><tr><th>Player</th><th>Prestige</th><th>AP</th></tr></thead><tbody>';
      rows.forEach((r) => { h += '<tr class="row' + (cur && cur.id === r.id ? ' sel' : '') + '" data-id="' + esc(r.id) + '"><td>' + esc(r.n) + '</td><td class="num">P' + r.p + '</td><td class="num">' + (r.ap == null ? '<span class="pill off">hidden</span>' : r.ap) + '</td></tr>'; });
      h += '</tbody></table>';
    }
    const q = $('gd-q') ? $('gd-q').value : '';
    $('gd-list').innerHTML = h; $('gd-q').value = q;
  }
  async function find() {
    try { const r = await call('afind', { q: $('gd-q') ? $('gd-q').value : '' }); rows = r.rows || []; priv = r.checks || null; paintList(); }
    catch (e) { $('gd-list').innerHTML = '<div class="empty">Could not search: ' + esc(e.message) + '</div>'; }
  }
  /** Reports the server's plugins offer (a table with a button or two a row). Clicking a row opens that player. */
  async function report() {
    const box = $('gd-rep'); let r;
    try { r = await call('areport'); } catch (e) { box.hidden = false; box.innerHTML = '<div class="empty">Could not load the report: ' + esc(e.message) + '</div>'; return; }
    logRows = r.log || [];
    const tables = r.tables || (r.title ? [r] : []);
    if (!tables.length) { box.hidden = true; return; }
    let h = '<div class="gd-scanrow"><button class="cp-btn pri" id="gd-scan" type="button">Scan all players for hidden ones</button><span class="muted">Finds players hidden or struck before this list existed. Reads every save once, so use it sparingly.</span></div>';
    tables.forEach((t) => {
      h += '<h3 style="margin:10px 0 6px">' + esc(t.title) + (t.title.includes('(') ? '' : ' (' + t.rows.length + ')') + '</h3>' + (t.note ? '<div class="muted" style="margin-bottom:8px">' + esc(t.note) + '</div>' : '');
      if (!t.rows.length) { h += '<div class="empty">Nobody right now.</div>'; return; }
      h += '<div style="overflow-x:auto"><table><thead><tr>' + t.cols.map((c) => '<th>' + esc(c) + '</th>').join('') + '<th></th></tr></thead><tbody>';
      t.rows.forEach((row) => {
        h += '<tr class="row" data-id="' + esc(row.id) + '">' + row.cells.map((c) => '<td>' + esc(c) + '</td>').join('') + '<td style="white-space:nowrap">' +
          (row.ops || []).map((o) => '<button class="cp-btn' + (o.op === 'sclear' ? ' dim' : '') + '" type="button" data-op="' + esc(o.op) + '" data-for="' + esc(row.id) + '">' + esc(o.label) + '</button>').join(' ') + '</td></tr>';
      });
      h += '</tbody></table></div>';
    });
    if (logRows.length) h += '<div class="cp-row"><button class="cp-btn" id="gd-csv" type="button">Download strike log (CSV, ' + logRows.length + ' lines)</button></div>';
    box.hidden = false; box.innerHTML = h;
  }
  async function scan(b) {
    b.disabled = true; b.textContent = 'Scanning...';
    try { const r = await call('ascan', null, {}); toast('Scanned ' + r.scanned + ' players, ' + r.found + ' with strikes or hidden' + (r.capped ? ' (stopped at 2000)' : '') + '.'); }
    catch (e) { toast('Scan failed: ' + e.message); }
    await report();
  }
  function csv() {
    const cols = Object.keys(logRows[0] || {});
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const text = [cols.join(',')].concat(logRows.map((r) => cols.map((c) => q(r[c])).join(','))).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'lit-mines-strikes.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function doOp(b) {
    if (b.dataset.op === 'now' && !confirm('Take this player off the board now?')) return;
    b.disabled = true;
    try { const r = await call('aop', null, { id: b.dataset.for, op: b.dataset.op }); toast(r.msg || 'Done.'); }
    catch (e) { toast('Not done: ' + e.message); }
    await report();
    if (cur && cur.id === b.dataset.for) pick(cur.id);
  }
  async function pick(id) {
    try { cur = await call('aget', { id }); paintList(); paintEd(); }
    catch (e) { toast('Could not load that player: ' + e.message); }
  }

  function paintEd() {
    const s = cur.s, c = cur.cat, row = rows.find((r) => r.id === cur.id), name = row ? row.n : cur.id;
    let h = '<h2>' + esc(name) + '</h2><div class="muted">P' + s.pres + ', ' + s.ap + ' AP' + (s.t ? ', last saved ' + new Date(s.t).toLocaleString() : '') +
      (cur.strikes || cur.h ? '. <span style="color:#ff6b6b">' + cur.strikes + ' watchdog strike' + (cur.strikes === 1 ? '' : 's') + (cur.h ? ', hidden from the board' : '') + '</span>' : '') + '</div>';
    (cur.notes || []).forEach((n) => { h += '<div class="muted" style="color:#ff6b6b">' + esc(n) + '</div>'; });
    if (cur.sl && cur.sl.length) {
      h += '<div class="cp-sec"><b>Strike log (' + cur.sl.length + ')</b><div style="overflow-x:auto"><table><thead><tr><th>When (UTC)</th><th>Checks</th><th>Saves</th><th>Gap</th><th>What it claimed (prev > sent)</th></tr></thead><tbody>' +
        cur.sl.slice().reverse().map((e) => '<tr><td>' + new Date(e.t).toISOString().slice(0, 16).replace('T', ' ') + '</td><td>' + esc((e.f || []).join(', ')) + (e.g ? ' (gross)' : '') + '</td><td>' + (e.c || 1) + '</td><td>' + e.gap + 's</td><td>' +
          esc(Object.keys(e.d || {}).map((k) => k + ' ' + e.d[k][0] + ' > ' + e.d[k][1]).join('; ')) + (e.cl && e.cl.length ? ' <span class="muted">(also fixed: ' + esc(e.cl.join(', ')) + ')</span>' : '') + '</td></tr>').join('') + '</tbody></table></div></div>';
    }
    h += '<div class="cp-sec"><b>Numbers</b><div class="gd-grid">';
    NUMS.forEach(([k, label]) => { h += '<label>' + label + '<input class="cp-in" id="gd-' + k + '" inputmode="decimal" value="' + esc(String(s[k] ?? 0)) + '"><span class="muted">' + big(s[k] || 0) + '</span></label>'; });
    h += '<label>Pickaxe<select class="cp-sel" id="gd-pk">' + c.forge.map((f, i) => '<option value="' + i + '"' + (i === s.pk ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></label></div>' +
      '<span class="muted">Big numbers can be typed like 1e30. A new prestige moves them there the way the game would: a fresh run, ' +
      'with tokens, the prestige shop and the pickaxe brought to what that prestige allows, and prestige advancements above it removed. ' +
      'Dust, items, charms, skins and crates are kept. Any other fields you change are applied after the move.</span></div>';
    h += '<div class="cp-sec"><b>Generators</b><div class="gd-grid">';
    c.gens.forEach((g, i) => { h += '<label>' + esc(g) + '<input class="cp-in" data-gen="' + i + '" inputmode="numeric" value="' + (s.gens[i] || 0) + '"></label>'; });
    h += '</div></div>';
    const nameOf = {}; c.items.forEach((x) => { nameOf[x.id] = x.name; });
    h += '<div class="cp-sec"><b>Items and ores</b><div class="gd-grid" id="gd-inv">';
    Object.keys(s.inv).filter((k) => nameOf[k] && s.inv[k] > 0).forEach((k) => { h += invRow(k, nameOf[k], s.inv[k]); });
    h += '</div><div class="cp-row"><select class="cp-sel" id="gd-add">' + c.items.map((x) => '<option value="' + esc(x.id) + '">' + esc(x.name) + '</option>').join('') + '</select>' +
      '<input class="cp-in" id="gd-addn" inputmode="numeric" value="1" style="width:90px"><button class="cp-btn" id="gd-addb" type="button">Add</button></div></div>';
    h += checks('Prestige shop', 'karma', c.karma.map((k) => ({ id: k.id, name: k.name + ' (' + k.cost + ')' })), s.karma);
    h += checks('Charms', 'charm', c.charms, s.charms);
    if (cur.strikes || cur.h || (cur.notes && cur.notes.length)) h += '<label class="cp-row"><input type="checkbox" id="gd-unflag"> Clear the strikes and notes, and show them on the board</label>';
    h += '<div class="cp-row"><button class="cp-btn pri" id="gd-save" type="button">Save changes</button><button class="cp-btn" id="gd-undo" type="button">Undo edits</button></div>' +
      '<span class="muted">If they have the game open, it pauses and loads your version.</span>';
    if (cur.edits && cur.edits.length) h += '<div class="cp-sec"><b>Recent edits</b>' + cur.edits.slice().reverse().map((e) => '<span class="muted">' + new Date(e.t).toLocaleString() + ': ' + esc(e.f.join(', ')) + '</span>').join('') + '</div>';
    $('gd-ed').innerHTML = h;
  }
  const invRow = (id, name, n) => '<label>' + esc(name) + '<input class="cp-in" data-inv="' + esc(id) + '" inputmode="numeric" value="' + n + '"></label>';
  function checks(title, key, list, on) {
    return '<div class="cp-sec"><b>' + title + '</b><div class="gd-checks">' +
      list.map((x) => '<label><input type="checkbox" data-' + key + '="' + esc(x.id) + '"' + (on.includes(x.id) ? ' checked' : '') + '> ' + esc(x.name) + '</label>').join('') + '</div></div>';
  }

  /** What the admin changed, and nothing else. */
  function changes() {
    const s = cur.s, e = {};
    NUMS.forEach(([k]) => { const v = $('gd-' + k).value.trim(); if (v !== '' && Number(v) !== Number(s[k] || 0)) e[k] = v; });
    if (Number($('gd-pk').value) !== (s.pk | 0)) e.pk = Number($('gd-pk').value);
    const gens = [...document.querySelectorAll('[data-gen]')].map((i) => (i.value.trim() === '' ? 0 : Number(i.value)));
    if (gens.some((v, i) => v !== (s.gens[i] || 0))) e.gens = gens;
    const inv = {}; document.querySelectorAll('[data-inv]').forEach((i) => { const v = i.value.trim() === '' ? 0 : Number(i.value); if (v !== (s.inv[i.dataset.inv] || 0)) inv[i.dataset.inv] = v; });
    if (Object.keys(inv).length) e.inv = inv;
    const picked = (key) => [...document.querySelectorAll('[data-' + key + ']')].filter((i) => i.checked).map((i) => i.dataset[key]);
    const same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
    const karma = picked('karma'), charms = picked('charm');
    if (!same(karma, s.karma)) e.karma = karma;
    if (!same(charms, s.charms)) e.charms = charms;
    return e;
  }
  async function save(btn) {
    const e = changes(), unflag = !!($('gd-unflag') && $('gd-unflag').checked);
    if (!Object.keys(e).length && !unflag) { toast('Nothing changed.'); return; }
    btn.disabled = true;
    try {
      const id = cur.id;
      cur = await call('aset', null, { id, s: e, unflag });
      const r = rows.find((x) => x.id === id); if (r) { r.p = cur.s.pres; r.ap = cur.h ? null : cur.s.ap; }
      paintList(); paintEd(); toast('Saved.');
    } catch (err) { toast('Not saved: ' + err.message); btn.disabled = false; }
  }

  document.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!t.closest || !t.closest('#cp-idle')) return;
    if (t.closest('#gd-find')) return find();
    if (t.closest('#gd-csv')) return csv();
    if (t.closest('#gd-scan')) return scan(t.closest('#gd-scan'));
    const ob = t.closest('[data-op]'); if (ob) return doOp(ob);
    const tr = t.closest('tr[data-id]'); if (tr) return pick(tr.dataset.id);
    if (t.closest('#gd-save')) return save(t.closest('#gd-save'));
    if (t.closest('#gd-undo')) return paintEd();
    if (t.closest('#gd-addb')) {
      const id = $('gd-add').value, n = $('gd-addn').value.trim() || '1', have = document.querySelector('[data-inv="' + id + '"]');
      if (have) have.value = String(Number(have.value || 0) + Number(n));
      else $('gd-inv').insertAdjacentHTML('beforeend', invRow(id, $('gd-add').selectedOptions[0].textContent, esc(n)));
    }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'gd-q') find(); });

  window.CpIdle = { open() { if (!opened) { opened = true; paintList(); find(); } report(); } };
})();
