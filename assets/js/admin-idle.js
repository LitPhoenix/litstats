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
  const COUNTERS = [['breaks', 'Blocks broken'], ['clicks', 'Clicks'], ['jerry', 'Jerrys caught'], ['fz', 'Frenzies'], ['bed', 'Bedrock broken'], ['bif', 'Bursts in a frenzy'],
    ['xn', 'Expeditions sent'], ['spent', 'Dust spent'], ['mega', 'Mega Points']];
  let logRows = [], rows = [], cur = null, opened = false, priv = null, all = null, onlyBad = true;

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
  /** A table cell: plain text, or { t, tone } for a status pill. */
  const TONE = { warn: 'warn', amber: 'soon', off: 'off', on: 'on' };
  const cell = (c) => '<td>' + (c && typeof c === 'object' ? '<span class="pill ' + (TONE[c.tone] || '') + '">' + esc(c.t) + '</span>' : esc(c)) + '</td>';
  const STATE = { active: ['Active', 'soon'], expired: ['Expired', 'off'], cleared: ['Cleared', 'off'] };
  /** Reports the server's plugins offer (a table with a button or two a row). Clicking a row opens that player. */
  async function report() {
    const box = $('gd-rep'); let r;
    try { r = await call('areport'); } catch (e) { box.hidden = false; box.innerHTML = '<div class="empty">Could not load the report: ' + esc(e.message) + '</div>'; return; }
    logRows = r.log || [];
    const tables = r.tables || (r.title ? [r] : []);
    if (!tables.length) { box.hidden = true; return; }
    let h = '';
    tables.forEach((t) => {
      h += '<h3 style="margin:10px 0 6px">' + esc(t.title) + (t.title.includes('(') ? '' : ' (' + t.rows.length + ')') + '</h3>' + (t.note ? '<div class="muted" style="margin-bottom:8px">' + esc(t.note) + '</div>' : '');
      if (!t.rows.length) { h += '<div class="empty">Nobody right now.</div>'; return; }
      h += '<div style="overflow-x:auto"><table><thead><tr>' + t.cols.map((c) => '<th>' + esc(c) + '</th>').join('') + '<th></th></tr></thead><tbody>';
      t.rows.forEach((row) => {
        h += '<tr class="row' + (row.dim ? ' gd-old' : '') + '" data-id="' + esc(row.id) + '">' + row.cells.map(cell).join('') + '<td style="white-space:nowrap">' +
          (row.ops || []).map((o) => '<button class="cp-btn' + (o.op === 'sclear' ? ' dim' : '') + '" type="button" data-op="' + esc(o.op) + '" data-for="' + esc(row.id) + '">' + esc(o.label) + '</button>').join(' ') + '</td></tr>';
      });
      h += '</tbody></table></div>';
    });
    if (logRows.length) h += '<div class="cp-row"><button class="cp-btn" id="gd-csv" type="button">Download strike log (CSV, ' + logRows.length + ' lines)</button></div>';
    box.hidden = false; box.innerHTML = h;
  }
  /* ---- every entry: the scan finds them all (hidden ones, leftovers with no save), with Fix and Delete ---- */
  function paintAll() {
    let h = '<div class="gd-scanrow"><button class="cp-btn pri" id="gd-scan" type="button">' + (all ? 'Scan again' : 'Scan every entry') + '</button>' +
      '<span class="muted">Lists every Lit Mines entry, hidden ones and leftovers with no save included, and anything that does not add up (like the board showing the wrong prestige). It reads every save once, so use it sparingly.</span></div>';
    if (all) {
      const c = all.counts, list = onlyBad ? all.rows.filter((r) => r.issues.length) : all.rows, fixable = all.rows.filter((r) => r.fix).length;
      h += '<div class="cp-row" style="margin-bottom:8px"><span class="muted">' + c.total + ' entries: ' + c.saves + ' with a save, ' + c.board + ' on the board, ' + c.hidden + ' hidden, ' +
        '<b style="color:' + (c.problems ? '#ff8a8a' : 'inherit') + '">' + c.problems + ' with problems</b>' + (all.capped ? ' (stopped at 5,000)' : '') + '.</span>' +
        '<label class="muted" style="display:inline-flex;gap:6px;align-items:center;margin-left:auto"><input type="checkbox" id="gd-onlybad"' + (onlyBad ? ' checked' : '') + '> Problems only</label>' +
        (fixable ? '<button class="cp-btn" id="gd-fixall" type="button">Fix all ' + fixable + '</button>' : '') + '</div>';
      if (!list.length) h += '<div class="empty">' + (onlyBad ? 'Nothing wrong anywhere.' : 'No entries at all.') + '</div>';
      else {
        h += '<div style="overflow:auto;max-height:480px"><table><thead><tr><th>Player</th><th>Save</th><th>Board</th><th>Last saved</th><th>What does not add up</th><th></th></tr></thead><tbody>';
        list.forEach((r) => {
          h += '<tr' + (r.save ? ' class="row" data-id="' + esc(r.id) + '"' : '') + '>' +
            '<td>' + (r.n ? esc(r.n) : '<span class="muted">(no name)</span>') + '<div class="muted">' + esc(r.id) + '</div></td>' +
            '<td class="num">' + (r.save ? 'P' + r.sp + ', ' + r.ap + ' AP' + (r.h ? ' <span class="pill off">hidden</span>' : '') + (r.k ? ' <span class="pill">' + r.k + ' strike' + (r.k === 1 ? '' : 's') + '</span>' : '') : '<span class="muted">none</span>') + '</td>' +
            '<td class="num">' + (r.board != null ? (r.bp != null ? 'P' + r.bp + ', ' : '') + r.board + ' AP' : r.bp != null ? 'P' + r.bp + ', not on it' : '<span class="muted">not on it</span>') + '</td>' +
            '<td class="muted">' + (r.t ? new Date(r.t).toLocaleString() : '') + '</td>' +
            '<td>' + (r.issues.length ? r.issues.map((x) => '<span class="pill warn">' + esc(x) + '</span>').join(' ') : '<span class="pill on">fine</span>') + '</td>' +
            '<td style="white-space:nowrap">' + (r.fix ? '<button class="cp-btn" type="button" data-fix="' + esc(r.id) + '">Fix</button> ' : '') +
            '<button class="cp-btn dim" type="button" data-del="' + esc(r.id) + '">Delete</button></td></tr>';
        });
        h += '</tbody></table></div><span class="muted">Fix rebuilds the board line from the save (points, prestige, name) and leaves the save alone. Click a row to open that player.</span>';
      }
    }
    $('gd-all').innerHTML = h;
  }
  function recount() {
    const r = all.rows;
    all.counts = { total: r.length, saves: r.filter((x) => x.save).length, board: r.filter((x) => x.board != null).length, hidden: r.filter((x) => x.h).length, problems: r.filter((x) => x.issues.length).length };
  }
  async function scan(b) {
    b.disabled = true; b.textContent = 'Scanning...';
    try { all = await call('ascan', null, {}); onlyBad = all.counts.problems > 0; toast('Scanned ' + all.scanned + ' entries.'); }
    catch (e) { toast('Scan failed: ' + e.message); }
    paintAll(); await report();
  }
  /** Rebuild board lines; the rows that come back replace the scan's (a "same name" note stays: fixing cannot change it). */
  async function fix(ids, b) {
    if (b) b.disabled = true;
    try {
      const r = await call('afix', null, { ids });
      (r.rows || []).forEach((row) => {
        const i = all.rows.findIndex((x) => x.id === row.id);
        if (i >= 0) { row.issues.push(...all.rows[i].issues.filter((x) => /^same name/.test(x))); all.rows[i] = row; }
        const lr = rows.find((x) => x.id === row.id); if (lr) { lr.p = row.bp == null ? lr.p : row.bp; lr.ap = row.board; }
      });
      toast(r.msg || 'Fixed.');
    } catch (e) { toast('Not fixed: ' + e.message); }
    recount(); paintAll(); paintList();
  }
  async function delEntry(id, b) {
    const r = all.rows.find((x) => x.id === id); if (!r) return;
    const want = r.n || 'delete';
    const typed = prompt((r.save ? 'Delete ' + (r.n || 'this entry') + ' for good: their save, their board line and every list that names them.' + (r.k ? ' They have strikes: open them first if you want the strike log.' : '')
      : 'Remove this leftover entry. It has no save, only a board or list line.') + '\n\nType ' + want + ' to confirm.');
    if (typed == null) return;
    b.disabled = true;
    try {
      const x = await call('adel', null, { id, confirm: typed });
      toast(x.msg || 'Deleted.');
      all.rows = all.rows.filter((y) => y.id !== id); rows = rows.filter((y) => y.id !== id);
      if (cur && cur.id === id) { cur = null; $('gd-ed').innerHTML = ''; }
      recount(); paintAll(); paintList(); await report();
    } catch (e) { toast('Not deleted: ' + e.message); b.disabled = false; }
  }
  async function del(b) {
    const typed = ($('gd-delname').value || '').trim();
    if (!typed) { toast('Type the player name first.'); return; }
    if (!confirm('Delete ' + typed + ' for good? This cannot be undone.')) return;
    b.disabled = true;
    try {
      if (cur.sl && cur.sl.length) {
        const row = rows.find((r) => r.id === cur.id), name = row ? row.n : cur.id, cols = ['time', 'flags', 'saves', 'gross', 'gap_s', 'action', 'member', 'prestige', 'clamps', 'fields'];
        const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
        const text = [['player'].concat(cols).join(',')].concat(cur.sl.map((e) => [name, new Date(e.t).toISOString(), (e.f || []).join('|'), e.c || 1, e.g ? 1 : 0, e.gap, e.a, e.m, e.p, (e.cl || []).join('|'), JSON.stringify(e.d || {})].map(q).join(','))).join('\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'strikes-' + name + '.csv';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
      const r = await call('adel', null, { id: cur.id, confirm: typed });
      toast(r.msg || 'Deleted.');
      const gone = cur.id; rows = rows.filter((x) => x.id !== gone); cur = null; $('gd-ed').innerHTML = ''; paintList();
      if (all) { all.rows = all.rows.filter((x) => x.id !== gone); recount(); paintAll(); }
      await report();
    } catch (e) { toast('Not deleted: ' + e.message); b.disabled = false; }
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
    const s = cur.s, c = cur.cat, row = rows.find((r) => r.id === cur.id), name = cur.n || (row ? row.n : cur.id), confirmWord = cur.n || 'delete';
    let h = '<h2>' + esc(name) + '</h2><div class="muted">P' + s.pres + ', ' + s.ap + ' AP' + (s.t ? ', last saved ' + new Date(s.t).toLocaleString() : '') +
      (cur.strikes || cur.h ? '. <span style="color:#ff6b6b">' + cur.strikes + ' active strike' + (cur.strikes === 1 ? '' : 's') + ' (of 3)' + (cur.h ? ', hidden from the board' : '') + '</span>' : '') + '</div>';
    (cur.notes || []).forEach((n) => { h += '<div class="muted" style="color:#ff6b6b">' + esc(n) + '</div>'; });
    if (cur.sl && cur.sl.length) {
      h += '<div class="cp-sec"><b>Strikes (' + cur.sl.length + ')</b><span class="muted">Newest first. Active strikes count toward a hide (3 in 24 hours); expired and cleared ones are only a record.</span>' +
        '<div style="overflow-x:auto"><table><thead><tr><th>When</th><th>Status</th><th>What happened</th></tr></thead><tbody>' +
        cur.sl.slice().reverse().map((e) => { const st = STATE[e.st] || STATE.expired;
          return '<tr' + (e.st === 'active' ? '' : ' class="gd-old"') + '><td style="white-space:nowrap">' + new Date(e.t).toLocaleString() + '</td><td><span class="pill ' + st[1] + '">' + st[0] + '</span></td><td>' + esc(e.why || '') +
            '<div class="muted">Prestige ' + (e.p | 0) + ', saved ' + e.gap + 's after the save before' + (e.f && e.f.length ? '; checks: ' + esc(e.f.join(', ')) : '') + '</div></td></tr>'; }).join('') + '</tbody></table></div></div>';
    }
    h += '<div class="cp-sec"><b>Numbers</b><div class="gd-grid">';
    NUMS.forEach(([k, label]) => { h += '<label>' + label + '<input class="cp-in" id="gd-n-' + k + '" inputmode="decimal" value="' + esc(String(s[k] ?? 0)) + '"><span class="muted">' + big(s[k] || 0) + '</span></label>'; });
    h += '<label>Pickaxe<select class="cp-sel" id="gd-pk">' + c.forge.map((f, i) => '<option value="' + i + '"' + (i === s.pk ? ' selected' : '') + '>' + esc(f) + '</option>').join('') + '</select></label></div>' +
      '<span class="muted">Big numbers can be typed like 1e30. A new prestige moves them there the way the game would: a fresh run, ' +
      'with tokens, the prestige shop and the pickaxe brought to what that prestige allows, and prestige advancements above it removed. ' +
      'Dust, items, charms, skins and crates are kept. Any other fields you change are applied after the move.</span></div>';
    h += '<div class="cp-sec"><b>Counters</b><div class="gd-grid">';
    COUNTERS.forEach(([k, label]) => { h += '<label>' + label + '<input class="cp-in" id="gd-c-' + k + '" inputmode="numeric" value="' + esc(String(s[k] ?? 0)) + '"></label>'; });
    h += '</div><span class="muted">Raising a counter gives the advancements it reaches when you save.</span></div>';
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
    h += checks('Skins', 'skin', c.skins.filter((x) => x.id !== 'default'), s.skins);
    h += checks('Relics', 'relic', c.relics, s.rl);
    h += '<details class="cp-sec"><summary><b>Advancements (' + s.ach.length + ' of ' + c.ach.length + ')</b></summary>' +
      '<span class="muted">Untick one to take it away. One the player still qualifies for comes back when you save, so lower its counter too.</span>' +
      checks('', 'ach', c.ach.map((a) => ({ id: a.id, name: a.name + ' (' + a.ap + ' AP)' })), s.ach) + '</details>';
    if (cur.strikes || cur.h || (cur.notes && cur.notes.length)) h += '<label class="cp-row"><input type="checkbox" id="gd-unflag"> Clear the strikes and notes, and show them on the board</label>';
    h += '<div class="cp-sec"><b>Delete this player</b><span class="muted">Removes their save, their board line and every list that names them, for good. Their strike log downloads first. Their LitStats login and purchases are not touched.</span>' +
      '<div class="cp-row"><input class="cp-in" id="gd-delname" placeholder="Type \'' + esc(confirmWord) + '\' to confirm" style="max-width:260px"><button class="cp-btn dim" id="gd-del" type="button">Delete player</button></div></div>';
    h += '<div class="cp-row"><button class="cp-btn pri" id="gd-save" type="button">Save changes</button><button class="cp-btn" id="gd-undo" type="button">Undo edits</button></div>' +
      '<span class="muted">If they have the game open, it pauses and loads your version.</span>';
    if (cur.edits && cur.edits.length) h += '<div class="cp-sec"><b>Recent edits</b>' + cur.edits.slice().reverse().map((e) => '<span class="muted">' + new Date(e.t).toLocaleString() + ': ' + esc(e.f.join(', ')) + '</span>').join('') + '</div>';
    $('gd-ed').innerHTML = h;
  }
  const invRow = (id, name, n) => '<label>' + esc(name) + '<input class="cp-in" data-inv="' + esc(id) + '" inputmode="numeric" value="' + n + '"></label>';
  function checks(title, key, list, on) {
    return '<div class="cp-sec">' + (title ? '<b>' + title + '</b>' : '') + '<div class="gd-checks">' +
      list.map((x) => '<label><input type="checkbox" data-' + key + '="' + esc(x.id) + '"' + (on.includes(x.id) ? ' checked' : '') + '> ' + esc(x.name) + '</label>').join('') + '</div></div>';
  }

  /** What the admin changed, and nothing else. */
  function changes() {
    const s = cur.s, e = {};
    NUMS.forEach(([k]) => { const v = $('gd-n-' + k).value.trim(); if (v !== '' && Number(v) !== Number(s[k] || 0)) e[k] = v; });
    COUNTERS.forEach(([k]) => { const v = $('gd-c-' + k).value.trim(); if (v !== '' && Number(v) !== Number(s[k] || 0)) e[k] = v; });
    if (Number($('gd-pk').value) !== (s.pk | 0)) e.pk = Number($('gd-pk').value);
    const gens = [...document.querySelectorAll('[data-gen]')].map((i) => (i.value.trim() === '' ? 0 : Number(i.value)));
    if (gens.some((v, i) => v !== (s.gens[i] || 0))) e.gens = gens;
    const inv = {}; document.querySelectorAll('[data-inv]').forEach((i) => { const v = i.value.trim() === '' ? 0 : Number(i.value); if (v !== (s.inv[i.dataset.inv] || 0)) inv[i.dataset.inv] = v; });
    if (Object.keys(inv).length) e.inv = inv;
    const picked = (key) => [...$('gd-ed').querySelectorAll('[data-' + key + ']')].filter((i) => i.checked).map((i) => i.dataset[key]);
    const same = (a, b) => a.slice().sort().join() === b.slice().sort().join();
    const karma = picked('karma'), charms = picked('charm');
    if (!same(karma, s.karma)) e.karma = karma;
    if (!same(charms, s.charms)) e.charms = charms;
    const skins = picked('skin'), rl = picked('relic'), ach = picked('ach');
    const known = (list, ids) => { const ok = new Set(list.map((x) => x.id)); return ids.filter((k) => ok.has(k)); }; // a retired id is not a change
    if (!same(skins, known(cur.cat.skins, s.skins).filter((k) => k !== 'default'))) e.skins = skins;
    if (!same(rl, known(cur.cat.relics, s.rl))) e.rl = rl;
    if (!same(ach, known(cur.cat.ach, s.ach))) e.ach = ach;
    return e;
  }
  async function save(btn) {
    let e; try { e = changes(); } catch (err) { toast('Not saved: ' + err.message); return; }
    const unflag = !!($('gd-unflag') && $('gd-unflag').checked);
    if (!Object.keys(e).length && !unflag) { toast('Nothing changed.'); return; }
    btn.disabled = true;
    try {
      const id = cur.id;
      cur = await call('aset', null, { id, s: e, unflag });
      const r = rows.find((x) => x.id === id); if (r) { r.p = cur.s.pres; r.ap = cur.h ? null : cur.s.ap; }
      paintList(); paintEd(); toast('Saved.');
    } catch (err) { toast('Not saved: ' + err.message); btn.disabled = false; }
  }

  /* ---- /mines1337: players the server is watching. Nothing here is visible to them. ---- */
  async function isleList(body) {
    let box = $('gd-isle');
    if (!box) { box = document.createElement('div'); box.id = 'gd-isle'; box.className = 'cp-card'; box.style.cssText = 'padding:12px 16px;margin-bottom:12px'; $('gd-rep').after(box); }
    let l;
    try { l = (await call(body ? 'iact' : 'iwatch', null, body || {})).players || []; }
    catch (e) { box.innerHTML = '<h3 style="margin:0 0 6px">/mines1337</h3><div class="empty">Could not load the list: ' + esc(e.message) + '</div>'; return; }
    const st = (p) => (p.off || (p.due && p.due < Date.now()) ? 'Off the leaderboard' : p.due ? 'Leaves the leaderboard ' + new Date(p.due).toLocaleString() : 'Only watched. You decide.');
    box.innerHTML = '<h3 style="margin:0 0 6px">/mines1337, watched players (' + l.length + ')</h3>' + (l.length ? '<div style="overflow-x:auto"><table><thead><tr><th>Player</th><th>Why</th><th>Since</th><th>What happens</th><th></th></tr></thead><tbody>' +
      l.map((p) => '<tr><td>' + esc(p.n) + '<div class="muted">' + esc(p.id) + '</div></td><td>' + esc((p.say || p.why || []).join(', ')) + '</td><td class="muted">' + new Date(p.t).toLocaleString() + '</td><td>' + esc(st(p)) + '</td><td style="white-space:nowrap">' +
        (p.off ? '' : '<button class="cp-btn" type="button" data-isle="hide" data-who="' + esc(p.id) + '">Take off the board</button> ') + '<button class="cp-btn dim" type="button" data-isle="clear" data-who="' + esc(p.id) + '">They are fine</button></td></tr>').join('') + '</tbody></table></div>' : '<div class="empty">Nobody right now.</div>');
  }

  document.addEventListener('click', (ev) => {
    const t = ev.target;
    if (!t.closest || !t.closest('#cp-idle')) return;
    const ib = t.closest('[data-isle]'); if (ib) { ib.disabled = true; return isleList({ id: ib.dataset.who, op: ib.dataset.isle }); }
    if (t.closest('#gd-find')) return find();
    if (t.closest('#gd-csv')) return csv();
    if (t.closest('#gd-del')) return del(t.closest('#gd-del'));
    if (t.closest('#gd-scan')) return scan(t.closest('#gd-scan'));
    if (t.closest('#gd-onlybad')) { onlyBad = t.closest('#gd-onlybad').checked; return paintAll(); }
    if (t.closest('#gd-fixall')) return fix(all.rows.filter((r) => r.fix).map((r) => r.id), t.closest('#gd-fixall'));
    const fb = t.closest('[data-fix]'); if (fb) return fix([fb.dataset.fix], fb);
    const db = t.closest('[data-del]'); if (db) return delEntry(db.dataset.del, db);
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

  window.CpIdle = { open() { if (!opened) { opened = true; paintList(); paintAll(); find(); } report(); isleList(); } };
})();
