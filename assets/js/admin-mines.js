/* Admin page, Lit Mines tab: the player manager for /mines1337. Find a player, change their island.
   Only the fields you change are sent. If they have the game open, it pauses and loads your version. */
(() => {
  const API = ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://localhost:3000' : '';
  const $ = (id) => document.getElementById(id), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const token = () => { try { return sessionStorage.getItem('ls_admin') || ''; } catch (e) { return ''; } };
  const toast = (m) => { const t = $('cp-toast'); if (!t) return; t.textContent = m; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => (t.style.display = 'none'), 3200); };
  async function call(body) {
    const r = await fetch(API + '/api/idle?action=iact', { method: 'POST', headers: { 'X-Admin-Token': token(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status); return j;
  }
  const nf = (n) => Math.floor(Number(n) || 0).toLocaleString('en-US'), when = (t) => new Date(t).toLocaleString(), hrs = (s) => (s < 3600 ? Math.round(s / 60) + ' min' : nf(s / 3600) + 'h ' + Math.round(s % 3600 / 60) + 'm');
  let rows = [], cur = null, opened = false;

  function list(more) {
    $('im-list').innerHTML = !rows.length ? '<div class="empty">No players found.</div>' : '<table><thead><tr><th>Player</th><th>Prestige</th><th>AP</th></tr></thead><tbody>' + rows.map((r) => '<tr class="row' + (cur && cur.id === r.id ? ' sel' : '') + '" data-im="' + esc(r.id) + '"><td>' + esc(r.n) + '</td><td class="num">P' + r.p + (r.stage == null ? '' : ' <span class="muted">' + r.stage + '/5</span>') + '</td><td class="num">' + (r.off ? '<span class="pill off">off the board</span>' : nf(r.ap)) + '</td></tr>').join('') + '</tbody></table>' + (more ? '<div class="muted">' + nf(more) + ' more. Type more of the name.</div>' : '');
  }
  async function find() {
    try { const r = await call({ op: 'find', q: $('im-q').value }); rows = r.rows || []; list(r.more); } catch (e) { $('im-list').innerHTML = '<div class="empty">Could not search: ' + esc(e.message) + '</div>'; }
  }
  const num = (g, k, label, v, note) => '<label>' + esc(label) + '<input class="cp-in" data-g="' + g + '" data-k="' + esc(k) + '" inputmode="numeric" value="' + Math.floor(v || 0) + '">' + (note ? '<span class="muted">' + note + '</span>' : '') + '</label>';
  const pickOne = (g, k, label, l, v) => '<label>' + esc(label) + '<select class="cp-sel" data-g="' + g + '" data-k="' + esc(k) + '">' + l.map((t, i) => '<option value="' + i + '"' + (i === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>';
  const ticks = (g, title, l, on) => '<details class="cp-sec"><summary><b>' + title + ' (' + l.filter((x) => on.includes(x[0])).length + ' of ' + l.length + ')</b></summary><div class="gd-checks">' + l.map(([id, n]) => '<label><input type="checkbox" data-t="' + g + '" value="' + esc(id) + '"' + (on.includes(id) ? ' checked' : '') + '> ' + esc(n) + '</label>').join('') + '</div></details>';
  const sec = (t, h, note) => '<div class="cp-sec"><b>' + t + '</b><div class="gd-grid">' + h + '</div>' + (note ? '<span class="muted">' + note + '</span>' : '') + '</div>';
  function paint() {
    const p = cur, s = p.s, c = p.cat, red = (t) => '<div class="muted" style="color:#ff6b6b">' + esc(t) + '</div>', nameOf = Object.fromEntries(c.items); let h = '<h2>' + esc(p.n || p.id) + '</h2><div class="muted">P' + s.pres + ', ' + nf(p.ap) + ' AP, ' + s.crew + ' workers, ' + nf(s.vis) + ' people helped. This island: ' + hrs(s.t) + ' played. Last saved ' + when(p.at) + '.</div>';
    if (p.h || (p.judge && p.judge.h)) h += red('Off the leaderboard. "They are fine" in the watched list puts them back.'); else if (p.watch) h += red('On the watched list.');
    h += sec('Progress', num('', 'pres', 'Prestige', s.pres) + pickOne('', 'gate', 'Stages of the Gate built', ['None', ...c.stages], s.gate) + c.skills.map(([k, n]) => num('sk', k, n + ' level', s.sk[k])).join(''), 'A new prestige starts them on a new island, like the game does. Anything else you change is applied after that.');
    h += sec('Tools and armor', c.tools.map(([k, n, l]) => pickOne('tools', k, n, l, s.tools[k])).join('')) + sec('Island upgrades', c.builds.map(([k, n, top]) => pickOne('builds', k, n, Array.from({ length: top + 1 }, (_, i) => 'Level ' + i), s.builds[k])).join(''));
    h += '<div class="cp-sec"><b>Items</b><div class="gd-grid" id="im-inv">' + Object.keys(s.inv).map((k) => num('inv', k, nameOf[k] || k, s.inv[k])).join('') + '</div><div class="cp-row"><select class="cp-sel" id="im-add">' + c.items.map(([k, n]) => '<option value="' + esc(k) + '">' + esc(n) + '</option>').join('') + '</select><input class="cp-in" id="im-addn" inputmode="numeric" value="1" style="width:90px"><button class="cp-btn" id="im-addb" type="button">Add</button></div></div>';
    h += sec('Counters', c.counts.map(([k, n]) => num('counts', k, n, s.counts[k])).join(''), 'Achievements follow these numbers.') + ticks('pets', 'Pets', c.pets, s.pets) + ticks('charms', 'Charms', c.charms, s.charms) + ticks('relics', 'Relics', c.relics, s.relics);
    const w = p.n || 'delete'; h += '<div class="cp-row"><button class="cp-btn pri" id="im-save" type="button">Save changes</button><button class="cp-btn" id="im-undo" type="button">Undo edits</button></div><span class="muted">If they have the game open, it pauses and loads your version.</span>';
    if (p.ed.length) h += '<div class="cp-sec"><b>Your last edits</b>' + p.ed.slice().reverse().map((e) => '<span class="muted">' + when(e.t) + ': ' + esc(e.f.join(', ')) + '</span>').join('') + '</div>';
    h += '<div class="cp-sec"><b>Delete this player</b><span class="muted">Removes their island and their place on the leaderboard for good. Their LitStats login and purchases are not touched.</span><div class="cp-row"><input class="cp-in" id="im-delname" placeholder="Type \'' + esc(w) + '\' to confirm" style="max-width:260px"><button class="cp-btn dim" id="im-del" type="button">Delete player</button></div></div>';
    $('im-ed').innerHTML = h;
  }
  /** What was changed, and nothing else. */
  function changes() {
    const s = cur.s, e = {};
    $('im-ed').querySelectorAll('[data-k]').forEach((i) => { const g = i.dataset.g, k = i.dataset.k, was = (g ? s[g][k] : s[k]) || 0, t = i.value.trim().replace(/,/g, ''), v = t === '' ? 0 : Number(t); if (!Number.isFinite(v)) throw new Error('"' + t + '" is not a number.'); if (v === was) return; if (g) (e[g] = e[g] || {})[k] = v; else e[k] = v; });
    ['pets', 'charms', 'relics'].forEach((g) => { const all = [...$('im-ed').querySelectorAll('[data-t="' + g + '"]')], on = all.filter((i) => i.checked).map((i) => i.value), known = all.map((i) => i.value); if (on.slice().sort().join() !== s[g].filter((k) => known.includes(k)).sort().join()) e[g] = on; });
    return e;
  }
  const sync = () => { const r = rows.find((x) => x.id === cur.id); if (r) { r.p = cur.s.pres; if (r.stage != null) r.stage = cur.s.gate; if (r.ap != null) r.ap = cur.ap; } list(); };
  async function pick(id) { try { cur = await call({ op: 'get', id }); list(); paint(); } catch (e) { toast('Could not load that player: ' + e.message); } }
  async function save(b) {
    let e; try { e = changes(); } catch (x) { return toast('Not saved: ' + x.message); } if (!Object.keys(e).length) return toast('Nothing changed.');
    if (e.pres !== undefined && !confirm('Move them from Prestige ' + cur.s.pres + ' to ' + e.pres + '? ' + (e.pres > cur.s.pres ? 'They start on a new island.' : 'Relics from later prestiges are taken away.'))) return;
    b.disabled = true; try { cur = await call({ op: 'set', id: cur.id, e }); sync(); paint(); toast('Saved.'); } catch (x) { toast('Not saved: ' + x.message); b.disabled = false; }
  }
  async function del(b) {
    const t = $('im-delname').value.trim(); if (!t) return toast('Type the player name first.'); if (!confirm('Delete ' + (cur.n || 'this player') + ' for good? This cannot be undone.')) return;
    b.disabled = true; try { await call({ op: 'del', id: cur.id, confirm: t }); rows = rows.filter((r) => r.id !== cur.id); cur = null; list(); $('im-ed').innerHTML = '<div class="empty">Deleted.</div>'; toast('Deleted.'); } catch (x) { toast('Not deleted: ' + x.message); b.disabled = false; }
  }
  function build() {
    const box = document.createElement('div'); box.id = 'im'; box.style.marginBottom = '20px';
    box.innerHTML = '<h3 style="margin:0 0 8px">/mines1337, players</h3><div class="cp-quick"><input class="cp-in" id="im-q" placeholder="Player name, or empty for the top 50" style="flex:1;min-width:180px"><button class="cp-btn pri" id="im-find" type="button">Find</button></div><div class="cp-wrap" style="margin-top:8px"><div class="cp-card" id="im-list"><div class="empty">Loading…</div></div><div class="cp-card cp-panel" id="im-ed"><div class="empty">Pick a player to change their island.</div></div></div><h3 style="margin:20px 0 0">/limbo, the old game</h3>';
    $('cp-idle').prepend(box);
    box.addEventListener('click', (ev) => {
      const t = ev.target, r = t.closest('[data-im]'); if (r) return pick(r.dataset.im); if (t.closest('#im-find')) return find(); if (t.closest('#im-save')) return save(t.closest('#im-save')); if (t.closest('#im-undo')) return paint(); if (t.closest('#im-del')) return del(t.closest('#im-del'));
      if (t.closest('#im-addb')) { const k = $('im-add').value, n = Math.max(0, Math.floor(Number($('im-addn').value) || 0)), have = $('im-inv').querySelector('[data-k="' + k + '"]'); if (have) have.value = String(Number(have.value || 0) + n); else $('im-inv').insertAdjacentHTML('beforeend', num('inv', k, $('im-add').selectedOptions[0].textContent, n)); }
    });
    box.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'im-q') find(); });
  }
  /* opens together with the rest of the tab */
  const was = window.CpIdle; window.CpIdle = { ...was, open() { if (!opened) { opened = true; build(); find(); } if (was) was.open(); } };
})();
