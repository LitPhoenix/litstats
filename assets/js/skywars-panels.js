/* skywars-panels.js: the Stats tab on skywars.html. angel.js loads the player and draws the Angel's Descent tree. */
window.SkyPanels = (() => {
  'use strict';
  const K = StatKit, { num, n, share } = K;
  // key ending in the API, name
  const MODES = [['solo', 'Solo'], ['solo_normal', 'Solo Normal', 1], ['solo_insane', 'Solo Insane', 1], ['team', 'Doubles'], ['team_normal', 'Doubles Normal', 1], ['team_insane', 'Doubles Insane', 1],
    ['mega', 'Mega'], ['mega_doubles', 'Mega Doubles'], ['ranked', 'Ranked'], ['lab', 'Laboratory'], ['mini', 'Mini']];
  const CHALLENGES = [['archer', 'Archer'], ['half_health', 'Half Health'], ['no_block', 'No Block'], ['no_chest', 'No Chest'], ['paper', 'Paper'], ['rookie', 'Rookie'], ['uhc', 'UHC'], ['ultimate_warrior', 'Ultimate Warrior']];
  const time = (s) => { s = num(s); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60 ? `${s % 60}s` : ''}`.trim(); };

  // the longest hit is kept per mode and per kit as well, and the overall number is sometimes behind those
  const bowRecord = (s) => Math.max(0, ...Object.keys(s).filter((k) => /^longest_bow_kill/.test(k)).map((k) => num(s[k])));

  /* ---------------- kit prestiges ----------------
     A kit earns the SkyWars XP you get while playing it, separately in Normal, Insane, Mini and Mega. The level comes from the
     player's own unlocks (kit_..._prestige_N), never from the XP. XP needed: Hypixel's April and September 2025 SkyWars posts,
     checked against nine players. The old Ranked kits keep their XP but have no prestige. */
  const NEED = [1000, 2500, 5000, 10000, 15000, 20000, 25000], NEED_MEGA = [1000, 2000, 3000, 4000, 6000, 8000, 10000];
  const REWARDS = [['White', '50,000 coins'], ['Green', '100,000 coins'], ['Blue', '250,000 coins'], ['Dark purple', '1 opal'], ['Gold', '1 opal'], ['Light purple', '1 opal'], ['Rainbow', '1 opal and a prestige scheme']];
  const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'], KIT_MODES = ['Normal', 'Insane', 'Mini', 'Mega', 'Mythical'], NAMES = { batguy: 'Batguy', enderchest: 'Ender Chest', default: 'Default' };
  const modeOf = (k) => (/^mythical_/.test(k) ? 'Mythical' : /^mini_/.test(k) ? 'Mini' : /^mega_/.test(k) ? 'Mega' : /_team_/.test(k) ? 'Insane' : 'Normal');
  function kitPrestiges(s) {
    const lv = {}, all = {};
    (s?.packages || []).forEach((p) => { const m = /^kit_(.+)_prestige_(\d)$/.exec(p); if (m) { lv[m[1]] = Math.max(lv[m[1]] || 0, Math.min(7, +m[2])); all[m[1]] = 1; } });
    Object.keys(s || {}).forEach((k) => { const m = /^xp_kit_(.+)$/.exec(k); if (m && num(s[k]) > 0) all[m[1]] = 1; });
    return Object.keys(all).filter((k) => !/_ranked_/.test(k)).map((k) => {
      const mode = modeOf(k), need = mode === 'Mega' ? NEED_MEGA : NEED, xp = num(s['xp_kit_' + k]), level = lv[k] || 0, next = need[level] || 0, id = k.replace(/^mythical_|^[a-z]+_[a-z]+_/, '');
      return { k, mode, level, xp, next, left: next ? Math.max(0, next - xp) : 0, part: next ? Math.min(1, xp / next) : 1, name: NAMES[id] || id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') };
    }).sort((a, b) => !a.next - !b.next || b.part - a.part || b.xp - a.xp);
  }
  let kitMode = 'All', kitData = null;
  function renderPrestiges() {
    const el = document.getElementById('tab-prestige'), live = !!kitData, all = kitPrestiges(kitData), max = all.filter((x) => !x.next), some = all.filter((x) => x.level), near = all.find((x) => x.next && x.left);
    if (!all.some((x) => x.mode === kitMode)) kitMode = 'All';
    const list = all.filter((x) => kitMode === 'All' || x.mode === kitMode), started = list.filter((x) => x.level || x.xp >= 250), rest = list.filter((x) => !started.includes(x));
    const row = (x) => `<li><span class="sk-lv p${x.level}">${ROMAN[x.level]}</span><div><b>${K.esc(x.name)}<em>${x.mode}</em></b>${x.next ? `<i class="bw-bar"><i style="width:${(x.part * 100).toFixed(1)}%"></i></i><small>${n(x.xp)} / ${n(x.next)} XP<span>${x.left ? `${n(x.left)} to ${ROMAN[x.level + 1]}` : `Enough XP for ${ROMAN[x.level + 1]}`}</span></small>` : `<small>${n(x.xp)} XP<span>Highest prestige</span></small>`}</div></li>`;
    const rewards = K.table(['Prestige', 'XP', 'Mega XP', 'Trail', 'Also'], REWARDS.map(([trail, also], i) => [`<span class="sk-lv p${i + 1}">${ROMAN[i + 1]}</span>`, n(NEED[i]), n(NEED_MEGA[i]), trail, { text: also, cls: 'wrap' }]), 'What each prestige needs and gives').replace(/<button type="button" class="th-sort">(.*?)<\/button>/g, '$1');
    el.innerHTML = `<div class="sk-pres"><section class="bw-panel"><h2 class="bw-h">Kit prestiges</h2>
        ${!live ? '<p class="bw-note">Search a player to see every kit they have prestiged and how far the next one is.</p>' : !all.length ? '<p class="bw-note">No kit XP yet.</p>' : `<p class="bw-note"><b>${some.length}</b> ${some.length === 1 ? 'kit' : 'kits'} prestiged, <b>${max.length}</b> at the highest level.${near ? ` Closest: <b>${K.esc(near.name)}</b> (${near.mode}), ${n(near.left)} XP to ${ROMAN[near.level + 1]}.` : ''}</p>
        <div class="mm-chips" role="group" aria-label="Show">${['All', ...KIT_MODES].map((m) => { const c = m === 'All' ? all.length : all.filter((x) => x.mode === m).length; return `<button type="button" data-km="${m}" aria-pressed="${m === kitMode}"${c ? '' : ' disabled'}>${m} <span>${c}</span></button>`; }).join('')}</div>
        ${started.length ? `<ul class="sk-kits">${started.map(row).join('')}</ul>` : ''}${rest.length ? `<details class="sk-rest"${started.length ? '' : ' open'}><summary>${rest.length} ${rest.length === 1 ? 'kit' : 'kits'} barely played</summary><ul class="sk-kits">${rest.map(row).join('')}</ul></details>` : ''}`}</section>
      <aside class="bw-panel"><h2 class="bw-h">What each one gives</h2>${rewards}
        <h3 class="bw-sub">Kit XP</h3>${K.line('Kill', '2 XP')}${K.line('Assist', '1 XP')}${K.line('Kill in Mini', '4 XP')}${K.line('Assist in Mini', '2 XP')}${K.line('Win in Mini', '10 XP')}
        <p class="bw-note">Wins in the other modes count too. The Kill XP Boost from Angel's Descent adds 1 XP to every kill and assist.</p></aside></div>`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-km]'); if (!b) return; kitMode = b.dataset.km; renderPrestiges(); document.querySelector(`[data-km="${kitMode}"]`)?.focus(); });

  function render(data, tree) {
    kitData = data ? data.rawStats?.SkyWars || {} : null; renderPrestiges();
    const kits = kitPrestiges(kitData), pres = kits.filter((x) => x.level), top = kits.find((x) => x.next && x.left);
    const el = document.getElementById('tab-stats');
    const art = window.angelTreeArt ? window.angelTreeArt(!!data) : '';
    const door = K.door('descent', 'sky', 'img/skywars/opal.png', "Angel's Descent", tree ? `${tree.owned} of ${tree.total} unlocked, ${n(tree.opals)} ${tree.opals === 1 ? 'opal' : 'opals'} to spend` : 'Every unlock and the way to it', tree ? tree.owned / tree.total : undefined, art, 'Open the tree') + K.door('prestige', 'dark', 'img/skywars/enchantment_table.png', 'Kit prestiges', !data ? 'How far every kit is' : pres.length ? `${pres.length} ${pres.length === 1 ? 'kit' : 'kits'} prestiged, ${pres.filter((x) => !x.next).length}\u00a0at\u00a0VII` : top ? `Closest: ${K.esc(top.name)}, ${n(top.left)} XP to go` : 'No kit prestiged yet', undefined, '', 'See the kits');
    if (!data) { el.innerHTML = `<div class="st-doors sk-doors">${door}</div>${K.empty('Search a player to see their SkyWars stats.', 'img/games/Skywars-64.png')}`; return; }
    const s = data.rawStats?.SkyWars || {}, wins = num(s.wins), losses = num(s.losses), games = wins + losses || 1;
    if (!wins && !losses) { el.innerHTML = `<div class="st-doors sk-doors">${door}</div>${K.empty('No SkyWars games yet.', 'img/games/Skywars-64.png')}`; return; }
    const of = (k) => { const w = num(s['wins_' + k]), l = num(s['losses_' + k]); return { w, l, g: w + l || num(s['games_' + k]), k: num(s['kills_' + k]), d: num(s['deaths_' + k]) }; };
    const rows = MODES.map(([k, name, sub]) => ({ name, sub, ...of(k) })).filter((r) => r.g || r.w), main = rows.filter((r) => !r.sub);
    const known = (kind, a, b) => (b ? K.good.cell(kind, a, b) : a ? { text: '<span title="The API does not say how often they lost here">-</span>', cls: 'r' } : { text: '0.00', cls: 'r good-low' });
    const kills = [['Melee', s.melee_kills], ['Void', s.void_kills], ['Bow', s.bow_kills], ['Mobs', s.mob_kills]].map(([name, v]) => ({ name, value: num(v) })).filter((x) => x.value).sort((a, b) => b.value - a.value), ks = kills.reduce((t, x) => t + x.value, 0);
    const facts = [], add = (big, text, item, part) => facts.push([big, text, `img/blitz/items/${item}.png`, part]);
    if (num(s.arrows_shot) > 50) add(share(num(s.arrows_hit), num(s.arrows_shot)), 'of arrows hit somebody', 'arrow', s.arrows_hit / s.arrows_shot);
    if (num(s.chests_opened)) add((s.chests_opened / games).toFixed(1), 'chests opened in an average game', 'chest');
    if (num(s.fastest_win)) add(time(s.fastest_win), 'fastest win', 'Potion_of_Swiftness');
    if (bowRecord(s)) add(n(bowRecord(s)), 'blocks, the longest bow kill', 'bow');
    if (num(s.highestKillstreak)) add(n(s.highestKillstreak), 'longest killstreak', 'diamond_sword');
    const labs = Object.keys(s).map((k) => /^lab_win_(.+)_lab$/.exec(k)).filter(Boolean).map((m) => [m[1].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace('Tnt', 'TNT').replace(' Vs ', ' vs '), num(s[m[0]])]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
    const done = CHALLENGES.map(([k, name]) => [name, num(s['challenge_wins_' + k]), num(s['challenge_attempts_' + k])]).filter((c) => c[1]).sort((a, b) => b[1] - a[1]);
    el.innerHTML = `<div class="st-doors sk-doors">${door}</div>
      <div class="bw-panel" id="every-mode"><h2 class="bw-h">Every mode</h2>${K.table(['Mode', 'Games', 'Kills', 'Deaths', ['KDR', 'Kills per death'], 'Wins', ['WLR', 'Wins per loss']], rows.map((r) => [r.sub ? `<span class="st-sub">${r.name}</span>` : r.name, n(r.g), n(r.k), { text: n(r.d), cls: 't-bad' }, known('sw-kdr', r.k, r.d), n(r.w), known('sw-wlr', r.w, r.l)]))}</div>
      <div class="st-two">${K.tiles('Collection', [['Souls gathered', s.souls_gathered, 'soul'], ['Heads', data.angelsDescent?.heads, 'head'], ['Tokens', data.angelsDescent?.tokens, 'token'], ['Opals', tree?.opals, 'opal'], ['Potions brewed', data.angelsDescent?.potionsBrewed, 'potion']])}
        ${K.tiles('In the game', [['Assists', s.assists, 'kill'], ['Deaths', s.deaths, 'bad'], ['Blocks placed', s.blocks_placed, 'plank'], ['Eggs thrown', s.egg_thrown, 'egg'], ['Pearls thrown', s.enderpearls_thrown, 'pearl'], ['Time played', num(s.time_played) >= 3600 ? `${n(s.time_played / 3600)} hours` : '', 'time']])}</div>
      ${K.facts(facts)}
      <div class="bw-half">
        ${wins ? K.panel('Wins by mode', K.bars(main.filter((r) => r.w).sort((a, b) => b.w - a.w).map((r) => ({ name: r.name, value: r.w, of: r.g, label: n(r.w), note: r.l ? share(r.w, r.g) : '', tip: `${r.name}: ${n(r.w)} wins in ${n(r.g)} games` }))), '<span>Bright is wins, faint is games played.</span>') : ''}
        ${kills.length ? K.panel('How they get kills', K.bars(kills.map((x) => ({ ...x, label: n(x.value), note: share(x.value, ks) })))) : ''}
        ${done.length ? K.panel('Challenges won', K.bars(done.map(([name, w, a]) => ({ name, value: w, of: a, label: n(w), note: share(w, a), tip: `${name}: ${n(w)} won of ${n(a)} tries` }))), '<span>Bright is won, faint is tried.</span>') : ''}
        ${labs.length ? K.panel('Laboratory wins', K.bars(labs.map(([name, v]) => ({ name, value: v, label: n(v) })))) : ''}
      </div>`;
  }
  return { render, kitPrestiges };
})();
