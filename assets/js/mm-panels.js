/* mm-panels.js: the Stats and Knife skins tabs on mm.html. mm.js loads the player and draws the Descent trees.
   Knife prestige: a knife earns XP while it is held (murderer kill 1, Alpha kill 3, Assassins kill 1; a win as murderer
   14, as Alpha 6, in Assassins 2) and prestiges at 500, which gives it the enchanted shine. Hypixel's Descent Into
   Madness post has the numbers. The three free knives prestige at 200, read from players who have done it. */
window.MMPanels = (() => {
  'use strict';
  const K = StatKit, { num, n, share, line, esc } = K, NEED = 500, NEED_FREE = 200;
  const MODES = [['CLASSIC', 'Classic'], ['DOUBLE_UP', 'Double Up!'], ['ASSASSINS', 'Assassins'], ['INFECTION', 'Infection'], ['SHOWDOWN', 'Showdown'], ['HARDCORE', 'Hardcore']];
  // the modes with their own colour steps: [KDR, win rate]. The numbers are in statkit.js.
  const OWN = { CLASSIC: ['mm-kdr', 'mm-rate-classic'], DOUBLE_UP: ['mm-kdr', 'mm-rate-double'], INFECTION: ['mm-kdr-infection', 'mm-rate-infection'], ASSASSINS: ['mm-kdr-assassins', 'mm-rate'] };
  const FREE = ['none', 'vip', 'mvp'];
  // key: [picture, name if it is not just the key]
  const SKINS = {
    none: ['iron_sword', 'Default Knife'], vip: ['golden_sword', 'VIP Knife'], mvp: ['diamond_sword', 'MVP Knife'], cheapo: ['wooden_sword', 'Cheapo Sword'], shovel: ['iron_shovel'], stick: ['stick'], stick_with_hat: ['stone_shovel'], bone: ['bone'], blaze_stick: ['blaze_rod'], scythe: ['diamond_hoe'],
    diamond_shovel: ['diamond_shovel'], carrot_on_stick: ['carrot_on_a_stick', 'Carrot on a Stick'], rudolphs_snack: ['carrot', "Rudolph's Snack"], shiny_snack: ['golden_carrot'], rudolphs_nose: ['red_dye', "Rudolph's Nose"], wood_axe: ['wooden_axe'], feather: ['feather'], sweet_treat: ['cookie'], stake: ['wooden_sword'],
    pumpkin_pie: ['pumpkin_pie'], shears: ['shears'], gold_digger: ['golden_pickaxe'], chewed_bush: ['dead_bush', 'Chewed Up Bush'], basted_turkey: ['cooked_chicken'], ice_shard: ['prismarine_shard'], mouse_trap: ['name_tag'], timber: ['diamond_axe'], cheese: ['bread', 'Freshly Frozen Baguette'], grilled_steak: ['cooked_beef'], salmon: ['salmon'], frisbee: ['music_disc_chirp'], prickly: ['rose_bush'],
    easter_basket: ['oak_boat'], farming_implement: ['stone_hoe'], apple: ['apple'], bloody_brick: ['brick'], glistening_melon: ['glistering_melon_slice'], earthen_dagger: ['jungle_sapling'], campfire_leftovers: ['charcoal'], shred: ['golden_axe'], '10000_spoons': ['lapis_lazuli', '10,000 Spoons'], spray_painted_shovel: ['golden_shovel'], fragile_plant: ['sugar_cane'], double_death_scythe: ['diamond_pickaxe'], grimoire: ['book'],
  };
  const LOCAL = new Set('iron_sword golden_sword diamond_sword wooden_sword iron_shovel stick redstone_torch bone blaze_rod diamond_hoe diamond_shovel carrot_on_a_stick carrot golden_carrot wooden_axe feather cooked_chicken iron_axe cooked_beef stone_hoe apple cookie bread oak_boat golden_axe diamond_axe diamond_pickaxe'.split(' '));
  const nameOf = (k) => SKINS[k]?.[1] || k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const iconOf = (k) => { const id = SKINS[k] ? SKINS[k][0] : 'iron_sword'; return LOCAL.has(id) ? `img/blitz/items/${id}.png` : MCEngine.getApiFallback({ id }); };
  const clock = (s) => (num(s) < 60 ? `${num(s)}s` : `${Math.floor(s / 60)}m ${s % 60}s`);

  /** Every knife with what the player has done to it. Nothing is called owned or prestiged unless the API says so. */
  function knives(raw) {
    const pack = (raw?.packages || []).filter((p) => /^knife_skin_/.test(p)).map((p) => p.slice(11)), pres = raw?.knifeSkinPrestiges || {}, xp = pres.xp || {}, shine = pres.usePrestige || [], active = String(raw?.active_knife_skin || '').replace('knife_skin_', '');
    const keys = [...new Set([...Object.keys(SKINS), ...pack, ...Object.keys(xp)])].filter((k) => !/^random/.test(k));
    return keys.map((k) => { const need = FREE.includes(k) ? NEED_FREE : NEED, have = num(xp[k]), done = have >= need || shine.includes(k), rank = k === 'none' || (k === 'vip' && raw?._rank) || (k === 'mvp' && raw?._rank === 'mvp'); return { k, name: nameOf(k), need, xp: have, done, shine: shine.includes(k), active: k === active, owned: pack.includes(k) || have > 0 || done || k === active || !!rank }; });
  }

  const S = { data: null, filter: 'all' };
  const FILTERS = [['all', 'All', () => true], ['going', 'In progress', (x) => x.owned && !x.done && x.xp > 0], ['new', 'Not started', (x) => x.owned && !x.done && !x.xp], ['done', 'Prestiged', (x) => x.done], ['missing', 'Not owned', (x) => !x.owned]];
  const order = (x) => (x.owned && !x.done && x.xp ? 0 : x.owned && !x.done ? 1 : x.done ? 2 : 3);

  function renderKnives() {
    const el = document.getElementById('tab-knives'), live = !!S.data, all = knives(S.raw), f = FILTERS.find((x) => x[0] === S.filter) || FILTERS[0];
    const list = (live ? all.filter(f[2]) : all).sort((a, b) => (live ? order(a) - order(b) || b.xp / b.need - a.xp / a.need : 0) || a.name.localeCompare(b.name));
    const own = all.filter((x) => x.owned), done = all.filter((x) => x.done), left = own.filter((x) => !x.done).reduce((t, x) => t + x.need - x.xp, 0), near = own.filter((x) => !x.done && x.xp).sort((a, b) => a.need - a.xp - (b.need - b.xp))[0];
    const card = (x) => `<li class="${!live ? '' : x.done ? 'done k-glow' : x.owned ? 'k-glow' : 'none'}${live && x.active ? ' on' : ''}" style="${K.glow(iconOf(x.k))}"><img src="${esc(iconOf(x.k))}" alt="" loading="lazy" width="36" height="36" onerror="this.onerror=null;this.src='img/blitz/items/iron_sword.png'"><div><b>${esc(x.name)}${x.active && live ? '<em>Equipped</em>' : ''}</b>
      ${live ? (x.done ? '<small>Prestiged</small>' : x.owned ? '' : '<small>Not owned</small>') : ''}
      ${live && x.owned ? `<i class="bw-bar"><i style="width:${Math.min(100, 100 * x.xp / x.need).toFixed(1)}%"></i></i>` : ''}</div>${live && !x.owned ? '' : `<strong${live && x.xp ? '' : ' class="zero"'}>${live ? n(x.xp) : x.need}${live && !x.done ? `<u>/${x.need}</u>` : ''}<small>XP</small></strong>`}</li>`;
    el.innerHTML = `<div class="mm-kn">
        <section class="bw-panel"><div class="k-head"><h2 class="bw-h">Knife skins</h2>${!live ? '' : own.length === all.length ? `<p class="k-sum done">${K.TICK}${done.length === all.length ? 'Every knife prestiged' : 'Every knife owned'}</p>` : `<p class="k-sum"><b>${own.length}</b> of ${all.length} owned</p>`}</div>
          ${live ? `<p class="bw-note"><b>${done.length} of ${own.length}</b> owned knives prestiged.${near ? ` Closest: <b>${esc(near.name)}</b>, ${n(near.need - near.xp)} XP to go.` : ''}${left ? ` All of them: ${n(left)} XP.` : ''}</p>
          <div class="mm-chips" role="group" aria-label="Show">${FILTERS.map(([k, name, test]) => { const c = all.filter(test).length; return `<button type="button" data-kf="${k}" aria-pressed="${k === f[0]}"${c ? '' : ' disabled'}>${name} <span>${c}</span></button>`; }).join('')}</div>` : '<p class="bw-note">Search a player to see which knives they own and how far each one is.</p>'}
          ${list.length ? `<ul class="mm-knives">${list.map(card).join('')}</ul>` : '<p class="bw-note">Nothing here.</p>'}</section>
        <aside class="bw-panel"><h2 class="bw-h">Knife XP</h2>
          <p class="bw-note">Only the knife you hold earns XP. At ${NEED} it prestiges and gets the enchanted shine. The three free knives need ${NEED_FREE}.</p>
          <h3 class="bw-sub">Kills</h3>${line('As murderer', '1 XP')}${line('As Alpha in Infection', '3 XP')}${line('In Assassins', '1 XP')}
          <h3 class="bw-sub">Wins</h3>${line('As murderer', '14 XP')}${line('As Alpha in Infection', '6 XP')}${line('In Assassins', '2 XP')}
          ${near ? `<p class="bw-note mm-near">${esc(near.name)} is about <b>${n(Math.ceil((near.need - near.xp) / 14))} murderer wins</b> away, fewer with the kills on top.</p>` : ''}</aside>
      </div>`;
  }

  function renderStats(tree, art) {
    const el = document.getElementById('tab-stats'), live = !!S.data, all = knives(S.raw), own = all.filter((x) => x.owned), done = all.filter((x) => x.done);
    const doors = `<div class="st-doors">${K.door('knives', 'blood', 'img/blitz/items/diamond_sword.png', 'Knife skins', live ? `${done.length} of ${own.length} owned knives prestiged` : 'XP and prestige for every knife', live ? done.length / Math.max(1, own.length) : undefined, ['iron_sword', 'golden_carrot', 'diamond_hoe', 'bone', 'blaze_rod'].map((x) => `<img src="img/blitz/items/${x}.png" alt="">`).join(''), 'See every knife')}${K.door('descent', 'dark', 'img/mm/filled_map.png', 'Descent Into Madness', tree ? `${tree.owned} of ${tree.total} challenges done` : 'All 51 challenges and the way to them', tree ? tree.owned / tree.total : undefined, tree ? tree.art : art, 'Open the trees')}</div>`;
    const m = S.raw || {};
    if (!live || !num(m.games)) { el.innerHTML = `${doors}${K.empty(live ? 'No Murder Mystery games yet.' : 'Search a player to see their Murder Mystery stats.', 'img/games/MurderMystery-64.png')}`; return; }
    const g = (k, mode) => num(m[`${k}_MURDER_${mode}`]), rows = MODES.map(([k, name]) => ({ key: k, name, g: g('games', k), w: g('wins', k), k: g('kills', k), d: g('deaths', k) })).filter((r) => r.g);
    const kills = [['Knife', m.knife_kills], ['Thrown knife', m.thrown_knife_kills], ['Bow', m.bow_kills], ['Trap', m.trap_kills]].map(([name, v]) => ({ name, value: num(v) })).filter((x) => x.value).sort((a, b) => b.value - a.value), ks = kills.reduce((t, x) => t + x.value, 0);
    const maps = Object.keys(m).map((k) => /^games_([a-z0-9_]+)$/.exec(k)).filter(Boolean).map((x) => ({ name: x[1].replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()), g: num(m[x[0]]), w: num(m['wins_' + x[1]]) })).sort((a, b) => b.g - a.g).slice(0, 6);
    const facts = [], add = (big, text, item) => facts.push([big, text, `img/blitz/items/${item}.png`]);
    if (num(m.quickest_murderer_win_time_seconds)) add(clock(m.quickest_murderer_win_time_seconds), 'fastest win as murderer', 'iron_sword');
    if (num(m.quickest_detective_win_time_seconds)) add(clock(m.quickest_detective_win_time_seconds), 'fastest win as detective', 'bow');
    if (num(m.longest_time_as_survivor_seconds)) add(clock(m.longest_time_as_survivor_seconds), 'longest time alive as a survivor', 'golden_apple');
    if (num(m.was_hero)) add(n(m.was_hero), 'times the hero who stopped the murderer', 'diamond_chestplate');
    if (num(m.last_one_alive)) add(n(m.last_one_alive), 'times the last survivor standing', 'player_head');
    el.innerHTML = `${doors}
      <div class="bw-panel" id="every-mode"><h2 class="bw-h">Every mode</h2>${K.table(['Mode', 'Games', 'Kills', 'Deaths', ['KDR', 'Kills per death'], 'Wins', 'Win rate'], rows.map((r) => [r.name, n(r.g), n(r.k), { text: n(r.d), cls: 't-bad' }, K.good.cell(OWN[r.key]?.[0] || 'mm-kdr', r.k, r.d), n(r.w), r.w > r.g ? { text: '<span title="The API counts fewer games than wins here">-</span>', cls: 'r' } : { text: share(r.w, r.g), cls: `r ${K.good(OWN[r.key]?.[1] || 'mm-rate', r.w / (r.g || 1))}` }]))}</div>
      <div class="bw-three">
        ${K.tiles('Murderer', [['Kills', m.kills_as_murderer, 'kill'], ['Wins', m.murderer_wins, 'win'], ['Killed themselves', m.suicides, 'bad']])}
        ${K.tiles('Detective', [['Wins', m.detective_wins, 'win'], ['Gold picked up', m.coins_pickedup, 'coin']])}
        ${K.tiles('Infection', [['Kills as survivor', m.kills_as_survivor, 'kill'], ['Kills as infected', m.kills_as_infected, 'kill'], ['Kills as Alpha', m.kills_as_alpha, 'kill'], ['Wins as survivor', m.survivor_wins, 'win'], ['Wins as Alpha', m.alpha_wins, 'win']])}
      </div>
      ${K.facts(facts)}
      <div class="bw-three">
        ${rows.some((r) => r.w) ? K.panel('Wins by mode', K.bars(rows.filter((r) => r.w).sort((a, b) => b.w - a.w).map((r) => ({ name: r.name, value: r.w, of: Math.max(r.g, r.w), label: n(r.w), note: r.w > r.g ? '' : share(r.w, r.g), tip: `${r.name}: ${n(r.w)} wins in ${n(r.g)} games` }))), '<span>Bright is wins, faint is games played.</span>') : ''}
        ${kills.length ? K.panel('How they get kills', K.bars(kills.map((x) => ({ ...x, label: n(x.value), note: share(x.value, ks) })))) : ''}
        ${maps.length ? K.panel('Most played maps', K.bars(maps.map((x) => ({ name: x.name, value: x.w, of: x.g, label: n(x.g), note: x.w > x.g ? '' : share(x.w, x.g), tip: `${x.name}: ${n(x.w)} wins in ${n(x.g)} games` })))) : ''}
      </div>`;
  }

  /** data = the player, or null for the preview. tree = { owned, total, art } challenges; art alone is for the preview. */
  function render(data, tree, art) {
    S.data = data; S.filter = 'all'; S.raw = data ? { ...(data.rawStats?.MurderMystery || {}), _rank: /MVP/.test(data.rank || '') ? 'mvp' : /VIP/.test(data.rank || '') ? 'vip' : '' } : null;
    renderStats(tree, art); renderKnives();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-kf]'); if (!b) return; S.filter = b.dataset.kf; renderKnives(); document.querySelector(`[data-kf="${S.filter}"]`).focus(); });
  return { render, knives };
})();
