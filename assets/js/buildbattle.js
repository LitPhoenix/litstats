/* buildbattle.js: the Build Battle page (buildbattle.html): the Stats tab and the wins per backdrop.
   Hypixel keeps `backdrop_wins` since the spring of 2026 and only for Solo, Teams and Pro: players who won Guess the Build or
   Speed Builders after that have nothing in it. A win without a backdrop is counted under `none`. */
window.BuildBattle = (() => {
  'use strict';
  const K = StatKit, { num, n, share, line, esc } = K;
  const MODES = { solo_normal: 'Solo', teams_normal: 'Teams', solo_pro: 'Pro', guess_the_build: 'Guess the Build', speed_builders: 'Speed Builders' };
  const TITLES = [['Rookie', 0, '#ffffff'], ['Untrained', 100, '#aaaaaa'], ['Amateur', 250, '#8a8a8a'], ['Prospect', 500, '#55ff55'], ['Apprentice', 1000, '#00aa00'], ['Experienced', 2000, '#55ffff'], ['Seasoned', 3500, '#00aaaa'],
    ['Trained', 5000, '#7c7cff'], ['Skilled', 7500, '#5a5ae6'], ['Talented', 10000, '#d04bd0'], ['Professional', 15000, '#ff55ff'], ['Artisan', 20000, '#ff5555'], ['Expert', 30000, '#e03c3c'], ['Master', 50000, '#ffaa00'],
    ['Legend', 100000, '#55ff55'], ['Grandmaster', 200000, '#55ffff'], ['Celestial', 300000, '#ff55ff'], ['Divine', 400000, '#ff5555'], ['Ascended', 500000, '#ffaa00']];
  const PRICE = { common: 10000, rare: 20000, epic: 50000, legendary: 200000 };
  /* key: [name, picture, rarity, where it comes from]. No fourth part = in the shop at the price of its rarity.
     '?' = we have not seen for certain how to get it, so nothing is said about it. */
  const DROPS = {
    city: ['City', 'stone_bricks', 'common'], vanilla: ['Vanilla', 'grass_block', 'common'], desert: ['Desert', 'cactus', 'common'], mountains: ['Mountain', 'stone', 'common'], snowflake: ['Snowflake', 'snowball', 'common'], web: ['Web', 'cobweb', 'common'],
    royale: ['Royale', 'golden_helmet', 'common'], monastery: ['Monastery', 'bell', 'common', 'Battle Pass, season 1'],
    ruins: ['Ruins', 'mossy_cobblestone', 'rare'], back_to_school: ['Classroom', 'book', 'rare'], artifact: ['Artifact', 'amethyst_shard', 'rare'], fireplace: ['Fireplace', 'campfire', 'rare'], coffee: ['Coffee', 'cocoa_beans', 'rare'],
    graveyard: ['Graveyard', 'skeleton_skull', 'rare'], haunted_room: ['Haunted Room', 'soul_lantern', 'rare'], at_the_beach: ['Beach', 'sand', 'rare'], townpocalypse: ['Townpocalypse', 'zombie_head', 'rare'], midnighttown: ['Midnight Town', 'clock', 'rare'], study: ['Study', 'bookshelf', 'rare'],
    ten_anniversary: ['10th Anniversary', 'cake', 'rare', '10th Anniversary Bingo'], cozy: ['Cozy', 'red_bed', 'rare', 'Holidays Event Shop'],
    happy_world: ['Happy World', 'honey_block', 'epic'], potionmaking: ['Potionmaking', 'brewing_stand', 'epic'], art: ['Art', 'painting', 'epic'], hypixel_lobby: ['Hypixel', 'nether_star', 'epic'], pumpkin_god: ['Pumpkin God', 'jack_o_lantern', 'epic'], year_of_the_snake: ['Year of the Snake', 'emerald', 'epic'],
    astro: ['Astro', 'ender_eye', 'epic'], pond: ['Lakeside', 'lily_pad', 'epic'], airship: ['Airship', 'elytra', 'epic'], pizza: ['Pizza', 'bread', 'epic'], year_of_the_horse: ['Year of the Horse', 'saddle', 'epic', 'Lunar Event 2026'], knights_hall: ["Knight's Hall", 'iron_sword', 'epic', 'Battle Pass, season 1'],
    tropical_sands: ['Tropical Sands', 'tropical_fish', 'epic', 'Summer Event Shop'], fireworks: ['Fireworks', 'firework_rocket', 'epic', 'Summer Event Shop'],
    skyline: ['Skyline', 'glass', 'legendary'], greyspire: ['Grey Spire', 'cobblestone_wall', 'legendary'], village: ['Village', 'emerald_block', 'legendary'], dirigible: ['Dirigible', 'feather', 'legendary'],
    aquarium: ['Windowsill', 'flower_pot', 'rare'], bunny: ['Bunny', 'rabbit_foot', '', 'Easter Event 2026'], lunar1: ['Lunar 1', 'red_dye', '', '?'], lunar2: ['Lunar 2', 'red_candle', '', '?'], candy_cane: ['Candy Cane', 'sugar', '', '?'], cemetery: ['Cemetery', 'soul_sand', '', '?'], gingerbread: ['Gingerbread', 'cookie', '', '?'],
  };
  const words = (k) => k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const art = (k) => K.iconSrc(DROPS[k]?.[1] || 'crafting_table');

  /** Every backdrop with the wins on it. One we do not know yet shows up by itself. Owned only when the API says so. */
  function backdrops(raw) {
    const wins = raw?.backdrop_wins || {}, on = String(raw?.selected_backdrop || '').replace('backdrops_', ''), pack = (raw?.packages || []).filter((p) => /^backdrops_/.test(p)).map((p) => p.slice(10));
    return [...new Set([...Object.keys(DROPS), ...pack, ...Object.keys(wins)])].filter((k) => !/^(none|random.*)$/.test(k)).map((k) => {
      const [name, , rarity, from] = DROPS[k] || [words(k), '', '', '?'], w = num(wins[k]);
      return { k, name, rarity, from: from === '?' ? '' : from || '', price: from ? 0 : PRICE[rarity] || 0, wins: w, owned: w > 0 || pack.includes(k) || k === on, active: k === on };
    });
  }
  /** Wins in every mode they have won, most first, with the day of the last one. */
  function modeWins(m) {
    return Object.keys(m).filter((k) => /^wins_/.test(k) && num(m[k])).map((k) => k.slice(5)).map((k) => ({ name: MODES[k] || words(k), w: num(m['wins_' + k]), at: num(m.last_won?.[k.toUpperCase()]) })).sort((a, b) => b.w - a.w);
  }
  /** The chat title for a score, and what the next one takes. */
  function title(score) {
    const at = TITLES.filter((t) => num(score) >= t[1]).length - 1, next = TITLES[at + 1];
    return { name: TITLES[at][0], color: TITLES[at][2], next: next ? { name: next[0], color: next[2], left: next[1] - num(score), part: (num(score) - TITLES[at][1]) / (next[1] - TITLES[at][1]) } : null };
  }

  const S = { data: null, raw: null, filter: 'all' }, $ = (id) => document.getElementById(id);
  const FILTERS = [['all', 'All', () => true], ['won', 'Won with', (x) => x.wins], ['todo', 'No win yet', (x) => x.owned && !x.wins], ['missing', 'Not owned', (x) => !x.owned]];
  const chip = (t) => `<span class="bb-title" style="--bt:${t.color}">${t.name}</span>`;

  function renderDrops() {
    const live = !!S.data, all = backdrops(S.raw), f = FILTERS.find((x) => x[0] === S.filter), won = all.filter((x) => x.wins), total = won.reduce((t, x) => t + x.wins, 0), plain = num(S.raw?.backdrop_wins?.none), RANK = Object.keys(PRICE);
    const group = (x) => (x.wins ? 0 : x.owned ? 1 : 2), rare = (x) => (x.rarity ? RANK.indexOf(x.rarity) : 9);
    const list = all.filter(live ? f[2] : () => true).sort((a, b) => (live ? group(a) - group(b) || b.wins - a.wins : 0) || (live && a.owned ? 0 : rare(a) - rare(b)) || a.name.localeCompare(b.name));
    const how = (x) => [x.rarity && `<span class="bb-r ${x.rarity}">${words(x.rarity)}</span>`, x.price ? `${n(x.price)} tokens` : esc(x.from)].filter(Boolean).join(', ');
    const card = (x) => `<li class="${!live ? '' : x.wins ? 'won k-glow' : x.owned ? '' : 'none'}${live && x.active ? ' on' : ''}" style="${K.glow(art(x.k))}"><img src="${esc(art(x.k))}" alt="" loading="lazy" width="34" height="34" onerror="this.style.visibility='hidden'"><div><b>${esc(x.name)}${live && x.active ? '<em>In use</em>' : ''}</b><small>${live && x.owned ? (x.rarity ? `<span class="bb-r ${x.rarity}">${words(x.rarity)}</span>` : x.wins ? 'Won' : 'No win yet') : how(x) || (live ? 'Not owned' : '')}</small></div>${live && x.owned ? `<strong>${n(x.wins)}<span class="sr-only"> wins</span></strong>` : ''}</li>`;
    const shop = all.filter((x) => !x.owned && x.price), cost = shop.reduce((t, x) => t + x.price, 0), older = ['solo_normal', 'teams_normal', 'solo_pro'].reduce((t, k) => t + num(S.raw?.['wins_' + k]), 0) - total - plain;
    $('tab-backdrops').innerHTML = `<div class="bb-side">
        <section class="bw-panel"><h2 class="bw-h">Wins per backdrop</h2>
          <p class="bw-note">${!live ? 'Search a player to see their wins on each backdrop.' : total ? `Won with <b>${won.length} of ${all.length}</b> backdrops.` : 'No win with a backdrop has been counted for them yet.'}</p>
          ${live ? `<div class="mm-chips" role="group" aria-label="Show">${FILTERS.map(([k, name, test]) => { const c = all.filter(test).length; return `<button type="button" data-bf="${k}" aria-pressed="${k === S.filter}"${c ? '' : ' disabled'}>${name} <span>${c}</span></button>`; }).join('')}</div>` : ''}
          <ul class="bb-drops">${list.map(card).join('')}</ul></section>
        <div class="bw-col">
          ${live ? `<aside class="bw-panel"><h2 class="bw-h">Counted wins</h2>${line('With a backdrop', total, 'win')}${line('Without one', plain)}${older > 0 ? line('Before the count started', older) : ''}</aside>` : ''}
          <aside class="bw-panel"><h2 class="bw-h">What counts</h2><p class="bw-note">Wins in Solo, Teams and Pro. Hypixel only started counting in spring 2026, so older wins can't be linked to a backdrop.</p></aside>
          ${live && shop.length ? `<aside class="bw-panel"><h2 class="bw-h">Missing from the shop</h2>${line('Backdrops', shop.length)}${line('All of them', `${n(cost)} tokens`, 'token')}${line('They have', `${n(S.raw.coins)} tokens`, 'token')}</aside>` : ''}
        </div></div>`;
  }

  function cosDoor(live) {
    const all = BuildBattleCosmetics.read(S.raw), own = all.reduce((t, x) => t + x.owned, 0), of = all.reduce((t, x) => t + x.items.length, 0);
    return K.door('cosmetics', 'dark', K.iconSrc('jukebox'), 'Cosmetics', live ? `${own} of ${of} owned` : 'Hats, music, suits and more', live ? own / of : undefined, ['creeper_head', 'music_disc_cat', 'firework_rocket', 'diamond_chestplate', 'note_block'].map((k) => `<img src="${esc(K.iconSrc(k))}" alt="" onerror="this.remove()">`).join(''), 'See cosmetics');
  }

  /* solo_most_points and teams_most_points are left out on purpose: about half of the players have no Solo number, and the Teams one
     (159 to 1,110 on 12 players) does not look like the score of one game. */
  function renderStats() {
    const live = !!S.data, m = S.raw || {}, all = backdrops(S.raw), won = all.filter((x) => x.wins).length;
    const door = `<div class="st-doors">${K.door('backdrops', 'sky', 'img/games/BuildBattle-64.png', 'Backdrops', live ? `Won with ${won} of ${all.length}` : 'Wins on every backdrop', live ? won / all.length : undefined, ['at_the_beach', 'happy_world', 'astro', 'pumpkin_god', 'village'].map((k) => `<img src="${esc(art(k))}" alt="" onerror="this.remove()">`).join(''), 'See backdrops')}${window.BuildBattleCosmetics ? cosDoor(live) : ''}</div>`;
    if (!live || !num(m.games_played)) { $('tab-stats').innerHTML = `${door}${K.empty(live ? 'No Build Battle games yet.' : 'Search a player to see their Build Battle stats.', 'img/games/BuildBattle-64.png')}`; return; }
    const modes = modeWins(m);
    const day = (t) => (t ? { text: new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }), v: t } : '-');
    const t = title(m.score), pace = num(m.score) / num(m.games_played);
    $('tab-stats').innerHTML = `${door}
      <div class="bb-top">
        <section class="bw-panel"><h2 class="bw-h">Title</h2><div class="bb-now">${chip(t)}${t.next ? `<span class="bb-next">next is ${chip(t.next)}</span>` : ''}</div>
          ${t.next ? `<i class="bw-bar"><i style="width:${(t.next.part * 100).toFixed(1)}%"></i></i>${line('Score to go', t.next.left)}${pace > 0 ? line('At their pace', `${n(Math.ceil(t.next.left / pace))} games`) : ''}` : '<p class="bw-note">The highest title there is.</p>'}${line('Score per game', pace.toFixed(1))}</section>
        <section class="bw-panel" id="every-mode"><h2 class="bw-h">Every mode</h2>${K.table(['Mode', 'Wins', ['Share', 'Part of all their wins'], 'Last win'], modes.map((x) => [x.name, { text: n(x.w), cls: 't-win' }, share(x.w, num(m.wins)), day(x.at)]))}</section>
      </div>
      <div class="bw-three">
        ${K.tiles('Building', [['Votes given', m.total_votes], ['Legendary votes received', m.votes_received?.legendary], ['Super votes left', m.super_votes]])}
        ${K.tiles('Guess the Build', [['Right guesses', m.correct_guesses, 'kill'], ['First to guess', m.first_guesses, 'win']])}
        ${K.tiles('Speed Builders', [['Insane builds done perfectly', (m.perfect_insane_builds || []).length]])}
      </div>`;
  }

  function render(data) { S.data = data; S.raw = data ? data.rawStats?.BuildBattle || {} : null; S.filter = 'all'; renderStats(); renderDrops(); window.BuildBattleCosmetics?.render(S.raw); }

  let tabs = null, turn = 0;
  const say = (text, tone) => { const el = $('search-status'); el.textContent = text; el.className = 'status-' + tone; };
  function reset() { turn++; $('player-input').value = ''; $('player-summary-panel').style.display = 'none'; say('Search a player to see their Build Battle', 'gray'); render(null); }
  async function load(name) {
    if (!name) return;
    const mine = ++turn; say('Loading player stats...', 'gray'); window.showLoader?.('Loading Build Battle...');
    try {
      const data = await LitAPI.player(name); if (mine !== turn) return;
      const m = data.rawStats?.BuildBattle || {}, img = $('player-avatar-img'), u = $('player-username-text'), games = num(m.games_played);
      img.onerror = () => { img.onerror = null; img.src = `https://vzge.me/bust/${data.uuid}.png`; }; img.src = `https://visage.surgeplay.com/bust/${data.uuid}`;
      $('bb-mark').innerHTML = window.BuildBattleCosmetics?.mark(m) || '';
      $('player-rank-html').innerHTML = formatRankHtml(data.rank, data.rankPlusColor, data.monthlyRankColor);
      u.textContent = data.username; u.style.color = getRankBaseColourHex(data.rank, data.monthlyRankColor); u.dataset.cos = data.uuid || '';
      u.parentNode.querySelectorAll('.guild-tag').forEach((e) => e.remove()); if (data.guildTag) u.insertAdjacentHTML('afterend', guildTagHTML(data.guildTag, data.guildColor));
      $('pill-wins').textContent = n(m.wins); $('pill-rate').textContent = num(m.wins) > games ? '-' : games ? share(num(m.wins), games) : '0%';   /* old accounts have more wins than counted games */ $('pill-score').textContent = n(m.score); $('pill-coins').textContent = n(m.coins); $('pill-games').textContent = n(games);
      render(data); tabs.loaded(data.username); $('player-summary-panel').style.display = 'flex';
      say(`Showing ${data.username}`, 'green'); $('search-status').insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(data.fetchedAt));
    } catch (e) { if (mine === turn) say(e.message || 'Failed to fetch player data.', 'red'); }
    finally { if (mine === turn) window.hideLoader?.(); }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const q = new URLSearchParams(location.search), who = (q.get('player') || '').trim(), input = $('player-input');
    tabs = K.tabs(['stats', 'backdrops', 'cosmetics'], 'stats'); render(null); tabs.open(q.get('tab') || 'stats');
    const tour = typeof LitTour === 'undefined' ? null : new LitTour('buildbattle', () => ({
      stats: [{ target: '#player-input', title: 'Search a player', desc: 'Any username or UUID.' }, { target: '.st-door', title: 'Backdrops', desc: 'Which backdrops they have won with, and how often.' }],
      backdrops: [{ target: '#player-input', title: 'Search a player', desc: 'Their wins show up on every backdrop, the most used first.' }, { target: '.bb-drops', title: 'Every backdrop', desc: 'The number is wins. A faded one is not owned, with its price if the shop sells it.', pad: 4 }],
      cosmetics: [{ target: '#player-input', title: 'Search a player', desc: 'What they wear in Build Battle, and everything they own.' }, { target: '.bc-types', title: 'Pick a kind', desc: 'Each box shows the one in use. Press it to see the whole collection.', pad: 4 }],
    })[tabs.active]);
    $('how-btn').addEventListener('click', () => tour?.start(true));
    $('search-btn').addEventListener('click', () => load(input.value.trim())); input.addEventListener('keydown', (e) => { if (e.key === 'Enter') load(input.value.trim()); });
    $('reset-btn').addEventListener('click', () => { reset(); tabs.loaded(); });
    document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-bf]'); if (!b) return; S.filter = b.dataset.bf; renderDrops(); document.querySelector(`[data-bf="${S.filter}"]`).focus(); });
    if (who) { input.value = who; load(who); }
  });
  return { backdrops, title, modeWins, DROPS };
})();
