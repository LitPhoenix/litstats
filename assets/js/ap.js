const countryFlags = {
  'Argentina': 'ar', 'Australia': 'au', 'Austria': 'at', 'Belgium': 'be', 'Brazil': 'br',
  'Bulgaria': 'bg', 'Canada': 'ca', 'China': 'cn', 'Croatia': 'hr', 'Czech Republic': 'cz',
  'Denmark': 'dk', 'Ecuador': 'ec', 'Finland': 'fi', 'France': 'fr', 'Germany': 'de',
  'Greece': 'gr', 'Hungary': 'hu', 'India': 'in', 'Iraq': 'iq', 'Ireland': 'ie',
  'Israel': 'il', 'Italy': 'it', 'Japan': 'jp', 'Mexico': 'mx', 'Moldova': 'md',
  'New Zealand': 'nz', 'Norway': 'no', 'Poland': 'pl', 'Portugal': 'pt', 'Romania': 'ro',
  'Russia': 'ru', 'Saudi Arabia': 'sa', 'Serbia': 'rs', 'South Korea': 'kr', 'Spain': 'es',
  'Sweden': 'se', 'Switzerland': 'ch', 'Syria': 'sy', 'Taiwan': 'tw', 'The Netherlands': 'nl',
  'Turkey': 'tr', 'UK': 'gb', 'Ukraine': 'ua', 'USA': 'us', 'Chile': 'cl',
  'Bosnia and Herzegovina': 'ba', 'Slovakia': 'sk', 'Slovenia': 'si', 'Lithuania': 'lt'
};

let currentData = null; let allPlayersList = []; let processedCountries = []; let currentTab = 'players';
let sortCol = 'rank', sortDir = 1; let playerMaxesCache = {};
const BATCH_SIZE = 25; let currentFilteredPlayers = []; let playersRenderCount = 0; let currentFilteredCountries = []; let countriesRenderCount = 0;

// Tabs: Players | Countries | Max Games (maxgames.js loads its data the first time its tab opens).
function showApTab(tab, push = true) {
  currentTab = tab;
  document.querySelectorAll('.tabs > .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  ['players', 'countries', 'maxgames'].forEach(t => document.getElementById(`panel-${t}`)?.classList.toggle('hidden', t !== tab));
  const mg = tab === 'maxgames';
  document.getElementById('ap-search')?.classList.toggle('hidden', mg);         // Max Games has its own search, in the same spot
  document.getElementById('mg-search')?.classList.toggle('hidden', !mg);
  if (mg && window.MaxGames) MaxGames.start();
  if (push) {
    const u = new URL(location.href);
    if (tab === 'players') u.searchParams.delete('tab'); else u.searchParams.set('tab', tab);
    if (!mg) u.hash = '';
    history.replaceState(null, '', u);
  }
}
document.querySelectorAll('.tabs > .tab-btn').forEach(btn => btn.addEventListener('click', () => showApTab(btn.dataset.tab)));
{
  const t = new URLSearchParams(location.search).get('tab');
  if (t === 'countries' || t === 'maxgames') showApTab(t, false);
}

function fmt(n) { return Number(n).toLocaleString(); }
function rankTagHTML(p) {
  // formatRankText lives in global.js. Returns '' for non-ranked players or when the JSON has no rank yet.
  if (!p || typeof formatRankText !== 'function') return '';
  const tag = formatRankText(p.rank, p.rankPlusColor, p.monthlyRankColor);
  return tag ? `${tag} ` : '';
}
function nameAttrs(p, cls, extraStyle = '', fallbackColour = '') {
  // Coloured to match the rank. Falls back to the normal text colour for non-ranked players.
  const col = typeof rankNameColour === 'function' ? rankNameColour(p.rank, p.monthlyRankColor) : '';
  if (col) return `class="${cls} ranked" style="--rank-c:${col};${extraStyle}"`;
  return `class="${cls}" style="${extraStyle}${fallbackColour ? `color:${fallbackColour};` : ''}"`;
}
function getRankClass(r) { return r === 1 ? 'rank-1' : r === 2 ? 'rank-2' : r === 3 ? 'rank-3' : ''; }

function getFlagHTML(c) {
  if (c === 'youtubers') return `<img src="https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/YouTube_full-color_icon_%282017%29.svg/1280px-YouTube_full-color_icon_%282017%29.svg.png" class="flag-img" alt="YT" style="object-fit: contain;">`;
  if (c === 'staff') return `<img src="https://fiverr-res.cloudinary.com/images/t_main1,q_auto,f_auto,q_auto,f_auto/gigs2/317699597/original/fb21937c8742ee5d3de5c9e02b4d340d80a39513/setup-minecraft-server-that-you-pay.jpg" class="flag-img" alt="Staff" style="object-fit: cover;">`;
  const fc = countryFlags[c] || window.LitFlags?.code(c);
  if (fc) return `<img src="https://flagcdn.com/w40/${fc}.png" class="flag-img" alt="${c} flag">`;
  return `<img src="https://upload.wikimedia.org/wikipedia/commons/2/2a/Flag_of_None.svg" class="flag-img" alt="Unknown flag">`;
}

async function togglePlayerExpand(uuid) {
  const expandRow = document.getElementById(`expand-${uuid}`);
  if (!expandRow) return;
  if (expandRow.classList.contains('open')) { expandRow.classList.remove('open'); return; }
  document.querySelectorAll('.player-expanded-row').forEach(row => row.classList.remove('open'));
  expandRow.classList.add('open');

  const container = document.getElementById(`maxes-${uuid}`);
  const localPlayer = allPlayersList.find(p => p.uuid === uuid);
  if (localPlayer && localPlayer.maxGames) { renderMaxesHTML(container, localPlayer.maxGames, uuid); return; }
  if (playerMaxesCache[uuid]) { renderMaxesHTML(container, playerMaxesCache[uuid], uuid); return; }

  container.innerHTML = '<p class="lbx-note">Loading maxed games…</p>';
  try {
    const data = await LitAPI.player(uuid);
    playerMaxesCache[uuid] = data.maxGames || [];
    renderMaxesHTML(container, playerMaxesCache[uuid], uuid);
  } catch (e) {
    container.innerHTML = `<p class="lbx-note">${e.code === 'RATE_LIMIT' ? 'Too many lookups at once. Try again in a few seconds.' : escHTML(e.message)}</p>`;
  }
}

// Icon rules live in global.js (LitIcons): follows Settings > Game Icon Style.
function getGameIconUrl(gameName) { return LitIcons.game(gameName); }

function renderMaxesHTML(container, maxes, uuid) {
  // The four seasonal parts have no icon of their own; "Max Seasonal" represents them.
  const seasonalParts = ["Max Summer", "Max Christmas", "Max Easter", "Max Halloween"];
  maxes = maxes.filter(m => !seasonalParts.includes(m));
  const localPlayer = allPlayersList.find(p => p.uuid === uuid);
  const identifier = localPlayer?.username || uuid;

  const who = encodeURIComponent(identifier);
  const links = `<div class="lbx-links"><a class="lbx-link" href="/quest?player=${who}">Quests</a><a class="lbx-link lbx-main" href="/ap?player=${who}">Open profile</a></div>`;
  const icons = maxes.map((g) => `<span class="lbx-game" title="${escHTML(g)}"><img src="${getGameIconUrl(g)}" data-game-icon="${escHTML(LitIcons.canon(g))}" alt="${escHTML(g)}" width="24" height="24" onerror="this.style.opacity='0'"></span>`).join('');
  container.innerHTML = `<div class="lbx-body"><p class="lbx-cap">${maxes.length ? `<b>${maxes.length}</b> ${maxes.length === 1 ? 'game' : 'games'} maxed` : 'No maxed games yet'}</p>${icons ? `<div class="lbx-games">${icons}</div>` : ''}</div>${links}`;
}

/* The pinned player's own row: marked in the table, with a button that jumps to it. */
function pinnedUuid() { try { const n = (localStorage.getItem('litstats_pinnedPlayer') || '').replace(/^"|"$/g, '').toLowerCase(); return n ? allPlayersList.find(p => p.username.toLowerCase() === n)?.uuid : null; } catch (e) { return null; } }
function initYourRow() {
  const me = allPlayersList.find(p => p.uuid === pinnedUuid()), title = document.querySelector('#panel-players .section-title');
  if (!me || !title || document.querySelector('.lb-you')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'lb-you'; b.title = 'Jump to your pinned player';
  b.innerHTML = `<b>#${me.globalRank}</b> ${me.username}`;
  b.addEventListener('click', () => {
    if (!currentFilteredPlayers.some(p => p.uuid === me.uuid)) { searchInput.value = ''; runLocalSearch(''); }
    while (!document.querySelector('.player-row.is-you') && playersRenderCount < currentFilteredPlayers.length) renderNextPlayersBatch();
    const row = document.querySelector('.player-row.is-you'); if (!row) return;
    row.scrollIntoView({ block: 'center', behavior: 'auto' }); row.classList.remove('you-flash'); void row.offsetWidth; row.classList.add('you-flash');
  });
  title.after(b);
}

function initPlayersRender(players) {
  currentFilteredPlayers = players; playersRenderCount = 0; const tbody = document.getElementById('players-tbody'); tbody.innerHTML = '';
  if (!players.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 30px; color: var(--text-3);">No players found.</td></tr>`;
    document.getElementById('players-sentinel').classList.add('hidden'); return;
  }
  renderNextPlayersBatch();
}

function renderNextPlayersBatch() {
  const tbody = document.getElementById('players-tbody');
  const toRender = currentFilteredPlayers.slice(playersRenderCount, playersRenderCount + BATCH_SIZE);
  if (!toRender.length) return;
  const fragment = document.createDocumentFragment();

  toRender.forEach(p => {
    const rc = getRankClass(p.globalRank);
    let gainHTML = p.monthly_gain === "NEW" ? `<span class="gain-new">NEW</span>` : p.monthly_gain > 0 ? `<span class="gain-pos">+${tabNum(p.monthly_gain)}</span>` : p.monthly_gain < 0 ? `<span class="gain-neg">${tabNum(p.monthly_gain)}</span>` : `<span class="gain-zero">-</span>`;
    let posHTML = p.posChange > 0 ? `<span class="position-indicator pos-up">▲ ${p.posChange}</span>` : p.posChange < 0 ? `<span class="position-indicator pos-down">▼ ${Math.abs(p.posChange)}</span>` : p.previousRank > 0 ? `<span class="position-indicator pos-same">=</span>` : '';

    const tr = document.createElement('tr'); tr.className = p.uuid === pinnedUuid() ? 'player-row is-you' : 'player-row'; tr.onclick = () => togglePlayerExpand(p.uuid);
    tr.innerHTML = `
        <td style="text-align: center;"><span class="rank ${rc}">${p.globalRank || ''} ${posHTML}</span></td>
        <td>
          <div class="player-cell">
            <img class="player-avatar" src="https://minotar.net/helm/${p.username}/100" alt="${p.username} avatar" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='https://vzge.me/face/${p.uuid || ''}.png'">
            <span ${nameAttrs(p, 'player-name')} data-ident="${p.uuid}" data-name="${p.username}">${rankTagHTML(p)}${p.username}</span>
          </div>
        </td>
        <td><div class="flag-cell">${getFlagHTML(p.country)}<span class="country-name">${p.country}</span></div></td>
        <td class="ap-cell" style="text-align: right;">${typeof tabNum === 'function' ? tabNum(p.current_ap) : fmt(p.current_ap)}</td>
        <td style="text-align: right;">${gainHTML}</td>
    `;
    fragment.appendChild(tr);

    const expand = document.createElement('tr'); expand.className = 'player-expanded-row'; expand.id = `expand-${p.uuid}`;
    expand.innerHTML = `<td colspan="5"><div class="maxes-container" id="maxes-${p.uuid}"></div></td>`;
    fragment.appendChild(expand);
  });
  tbody.appendChild(fragment); playersRenderCount += toRender.length;
  if (playersRenderCount < currentFilteredPlayers.length) document.getElementById('players-sentinel').classList.remove('hidden');
  else document.getElementById('players-sentinel').classList.add('hidden');
}

function initCountriesRender(countries) {
  currentFilteredCountries = countries; countriesRenderCount = 0; const tbody = document.getElementById('countries-tbody'); tbody.innerHTML = '';
  if (!countries.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 30px; color: var(--text-3);">No countries found.</td></tr>`;
    document.getElementById('countries-sentinel').classList.add('hidden'); return;
  }
  renderNextCountriesBatch();
}

function renderNextCountriesBatch() {
  const tbody = document.getElementById('countries-tbody');
  const toRender = currentFilteredCountries.slice(countriesRenderCount, countriesRenderCount + BATCH_SIZE);
  if (!toRender.length) return;
  const fragment = document.createDocumentFragment();

  toRender.forEach((c) => {
    const rank = c.globalRank; const topP = c.top_players[0] || {};
    const tr = document.createElement('tr'); tr.className = 'country-row';
    tr.innerHTML = `
      <td style="text-align: center;"><span class="rank ${getRankClass(rank)}">${rank}</span></td>
      <td><div class="flag-cell">${getFlagHTML(c.country)}<span class="country-name" style="font-weight:600; color:var(--text);">${c.country}</span></div></td>
      <td class="ap-cell" style="text-align: right;">${c.score > 0 ? fmt(Math.round(c.score)) : '-'}</td>
      <td style="padding-left: 40px;">
        <div class="player-cell" style="gap:8px;">
          <img class="player-avatar" style="width:24px;height:24px;border-radius:4px;" src="https://minotar.net/helm/${topP.username||'?'}/100" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='https://vzge.me/face/${topP.uuid}.png'">
          <span ${nameAttrs(topP, 'country-name', 'font-weight:600;', 'var(--text)')}>${topP.username ? rankTagHTML(topP) : ''}${topP.username || 'Unknown'}</span>
        </div>
      </td>
      <td style="text-align:right; padding-right:20px;"><span class="expand-icon">▶</span></td>
    `;

    const expandRow = document.createElement('tr'); expandRow.className = 'country-players-row';
    const buildSub = () => c.top_players.slice(0, 10).map((sp, i) => `
        <div class="sub-player">
          <div class="sub-player-left">
            <span class="sub-rank">${i+1}</span>
            <img class="player-avatar" loading="lazy" decoding="async" style="width:20px;height:20px;" src="https://minotar.net/helm/${sp.username}/100" onerror="this.onerror=null;this.src='https://vzge.me/face/${sp.uuid}.png'">
            <span ${nameAttrs(sp, 'sub-name')} data-ident="${sp.uuid}" data-name="${sp.username}">${rankTagHTML(sp)}${sp.username}</span>
          </div>
          <span class="sub-ap">${tabNum(sp.current_ap)} AP</span>
        </div>
      `).join('');

    expandRow.innerHTML = `<td colspan="5"><div class="country-players-inner"><div class="sub-player-list"></div></div></td>`;
    let _filled = false;
    const openCountry = () => {
      if (!_filled) { expandRow.querySelector('.sub-player-list').innerHTML = buildSub(); _filled = true; }
      tr.classList.toggle('open'); expandRow.classList.toggle('open');
    };
    tr.addEventListener('click', openCountry);
    fragment.appendChild(tr); fragment.appendChild(expandRow);
  });
  tbody.appendChild(fragment); countriesRenderCount += toRender.length;
  if (countriesRenderCount < currentFilteredCountries.length) document.getElementById('countries-sentinel').classList.remove('hidden');
  else document.getElementById('countries-sentinel').classList.add('hidden');
}

async function loadData() {
  try {
    const currentHour = Math.floor(Date.now() / (1000 * 60 * 60));
    const res = await fetch(`ap_hunters_data.json?v=${currentHour}`);
    if (!res.ok) throw new Error('Data fetch failed (File not found or network error)');
    currentData = await res.json();

    const tempPlayers = currentData.country_leaderboard.flatMap(c => c.top_players.map(p => ({...p, country: c.country})))
      .filter(p => p.username && p.username !== 'Unknown');   // players the data job couldn't look up
    const sortedByAp = [...tempPlayers].sort((a,b) => b.current_ap - a.current_ap);
    const sortedByPrev = [...tempPlayers].sort((a,b) => (b.last_month_ap||0) - (a.last_month_ap||0));

    const prevIdxMap = new Map(); sortedByPrev.forEach((op, i) => { if (!prevIdxMap.has(op.uuid)) prevIdxMap.set(op.uuid, i); });
    allPlayersList = sortedByAp.map((p, idx) => {
      const prevIdx = prevIdxMap.has(p.uuid) ? prevIdxMap.get(p.uuid) : -1;
      return { ...p, globalRank: idx + 1, previousRank: prevIdx + 1, posChange: prevIdx >= 0 ? ((prevIdx + 1) - (idx + 1)) : 0 };
    });

    const cMap = {};
    allPlayersList.forEach(p => { if(!cMap[p.country]) cMap[p.country] = []; cMap[p.country].push(p); });

    const weights = [1.0, 0.50, 0.25, 0.10, 0.05];
    const baseline = Math.min(...allPlayersList.map(p => p.current_ap)) - 100;

    processedCountries = Object.keys(cMap).map(c => {
      const top5 = cMap[c].slice(0, 5);
      const score = top5.reduce((sum, p, i) => sum + (Math.max(0, p.current_ap - baseline) * weights[i]), 0);
      return { country: c, top_players: cMap[c], score: Math.round(score) };
    });

    const known = processedCountries.filter(c => c.country !== 'Unknown').sort((a,b) => b.score - a.score);
    const unknown = processedCountries.filter(c => c.country === 'Unknown');
    processedCountries = [...known, ...unknown].map((c, idx) => ({ ...c, globalRank: idx + 1 }));

    const d = new Date(currentData.last_update);
    const dateStr = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    document.querySelectorAll('.last-updated-time').forEach(el => el.textContent = `${dateStr} at ${timeStr}`);

    document.getElementById('players-loading').classList.add('hidden');
    document.getElementById('players-table').classList.remove('hidden');
    document.getElementById('countries-loading').classList.add('hidden');
    document.getElementById('countries-table').classList.remove('hidden');

    initPlayersRender(allPlayersList);
    initYourRow();
    initCountriesRender(processedCountries);
  } catch (err) {
    console.error("LitStats Error:", err);
    document.getElementById('players-loading').classList.add('hidden');
    document.getElementById('players-error').textContent = `Script Error: ${err.message}`;
    document.getElementById('players-error').classList.remove('hidden');
  }
}

const searchInput = document.getElementById('searchInput');

function runLocalSearch(q) {
  let fPlayers = allPlayersList; let fCountries = processedCountries;
  if (q) {
    fPlayers = fPlayers.filter(p => p.username.toLowerCase().includes(q) || p.country.toLowerCase().includes(q));
    fCountries = fCountries.filter(c => c.country.toLowerCase().includes(q));

    if (fPlayers.length > 0 || fCountries.length > 0) {
      let res = [];
      if (fPlayers.length) res.push(`${fPlayers.length} player${fPlayers.length === 1 ? '' : 's'}`);
      if (fCountries.length) res.push(`${fCountries.length} countr${fCountries.length === 1 ? 'y' : 'ies'}`);
      document.getElementById('searchResults').innerHTML = `Found ${res.join(' and ')}`;
      document.getElementById('searchResults').classList.remove('hidden');
      initPlayersRender(fPlayers); initCountriesRender(fCountries);
    } else {
      document.getElementById('searchResults').innerHTML = `No local results found. Press <strong>Enter</strong> to search the network live.`;
      document.getElementById('searchResults').classList.remove('hidden');
      initPlayersRender([]); initCountriesRender([]);
    }
  } else {
    document.getElementById('searchResults').classList.add('hidden');
    fPlayers.sort((a, b) => {
      let va = sortCol === 'rank' ? a.globalRank : sortCol === 'ap' ? a.current_ap : sortCol === 'gain' ? (a.monthly_gain === "NEW" ? 0 : a.monthly_gain) : sortCol === 'player' ? a.username.toLowerCase() : a.country.toLowerCase();
      let vb = sortCol === 'rank' ? b.globalRank : sortCol === 'ap' ? b.current_ap : sortCol === 'gain' ? (b.monthly_gain === "NEW" ? 0 : b.monthly_gain) : sortCol === 'player' ? b.username.toLowerCase() : b.country.toLowerCase();
      if (va < vb) return -1 * sortDir; if (va > vb) return 1 * sortDir; return 0;
    });
    initPlayersRender(fPlayers); initCountriesRender(fCountries);
  }
}

let _searchT = null;
searchInput.addEventListener('input', function() {
  const v = this.value;
  clearTimeout(_searchT);
  _searchT = setTimeout(() => runLocalSearch(v.toLowerCase().trim()), 150);   // debounce: don't rebuild the table on every keystroke
});
searchInput.addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    e.preventDefault(); const q = this.value.toLowerCase().trim(); if (!q) return;
    let localPlayers = allPlayersList.filter(p => p.username.toLowerCase().includes(q) || p.country.toLowerCase().includes(q));
    let localCountries = processedCountries.filter(c => c.country.toLowerCase().includes(q));
    if (localPlayers.length === 0 && localCountries.length === 0) {
      document.getElementById('searchResults').textContent = `Searching network for "${q}"...`;
      document.getElementById('searchResults').classList.remove('hidden');
      fetchLivePlayer(q);
    }
  }
});

document.querySelectorAll('#players-table th[data-col]').forEach(th => {
  th.addEventListener('click', () => {
    const col = th.dataset.col;
    if (sortCol === col) sortDir *= -1; else { sortCol = col; sortDir = (col === 'rank' || col === 'ap' || col === 'gain') ? -1 : 1; }
    document.querySelectorAll('#players-table th').forEach(h => h.classList.remove('sort-asc', 'sort-desc'));
    th.classList.add(sortDir === 1 ? 'sort-asc' : 'sort-desc');
    runLocalSearch(document.getElementById('searchInput').value.toLowerCase().trim());
  });
});

async function fetchLivePlayer(username) {
  const qLower = username.toLowerCase();
  const cacheKey = `litstats_live_ap_${qLower}`;
  const searchBox = document.getElementById('searchResults');

  if (typeof window.showLoader === 'function') {
    window.showLoader(`Loading ${username}...`);
  }

  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      const parsedCache = JSON.parse(cached);
      if (Date.now() - parsedCache.timestamp < 10 * 60 * 1000) {
        displayLiveResult(parsedCache.data);
        if (searchBox) { searchBox.textContent = `Showing cached live data for ${parsedCache.data.actualName}`; if (parsedCache.data.fetchedAt) searchBox.insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(parsedCache.data.fetchedAt)); }
        return;
      }
    }
    if (searchBox) searchBox.textContent = `Loading live stats for ${username}...`;
    const vData = await LitAPI.player(username);
    const uuid = LitAPI.clean(vData.uuid);
    const actualName = vData.username || username;

    const finalData = {
      actualName: actualName,
      uuid: uuid,
      fetchedAt: vData.fetchedAt,
      achievementPoints: vData.achievementPoints || 0,
      questsCompleted: vData.questsCompleted || 0,
      maxGames: vData.maxGames || []
    };
    sessionStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data: finalData }));
    playerMaxesCache[uuid] = finalData.maxGames;

    displayLiveResult(finalData);
    if (searchBox) { searchBox.textContent = `Showing live data for ${actualName}`; searchBox.insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(finalData.fetchedAt)); }
  } catch (e) {
    if (searchBox) {
      if (e.code === 'NOT_FOUND' || e.code === 'BAD_NAME') searchBox.textContent = `Player "${username}" not found on Hypixel.`;
      else if (e.code === 'RATE_LIMIT' || e.code === 'HYPIXEL_DOWN' || e.code === 'LOOKUP_DOWN') searchBox.textContent = e.message;
      else searchBox.textContent = `Error fetching data for "${username}". Try again later.`;
    }
  } finally {
    if (typeof window.hideLoader === 'function') {
      window.hideLoader();
    }
  }
}

function displayLiveResult(data) {
  const score = data.achievementPoints; const tbody = document.getElementById('players-tbody');
  const trHTML = `
    <tr class="player-row" style="background: var(--accent-soft); border-left: 3px solid var(--accent);" onclick="togglePlayerExpand('${data.uuid}')">
      <td style="text-align: center;"><span class="rank" style="color: var(--accent); font-weight: bold;">LIVE</span></td>
      <td>
        <div class="player-cell">
          <img class="player-avatar" src="https://minotar.net/helm/${data.actualName}/100">
          <span class="player-name">${data.actualName}</span>
        </div>
      </td>
      <td><div class="flag-cell"><span class="country-name" style="color: var(--text-3); font-style: italic;">Unknown</span></div></td>
      <td class="ap-cell" style="text-align: right;">${Number(score).toLocaleString()}</td>
      <td style="text-align: right;"><span class="gain-new" style="background:var(--surface);border:1px solid var(--accent);">LIVE API</span></td>
    </tr>
    <tr class="player-expanded-row" id="expand-${data.uuid}">
      <td colspan="5"><div class="maxes-container" id="maxes-${data.uuid}"></div></td>
    </tr>
  `;
  tbody.insertAdjacentHTML('afterbegin', trHTML); document.querySelector('[data-tab="players"]').click();
}

const scrollObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      if (entry.target.id === 'players-sentinel' && currentTab === 'players' && playersRenderCount < currentFilteredPlayers.length) renderNextPlayersBatch();
      else if (entry.target.id === 'countries-sentinel' && currentTab === 'countries' && countriesRenderCount < currentFilteredCountries.length) renderNextCountriesBatch();
    }
  });
}, { rootMargin: '800px' });
scrollObserver.observe(document.getElementById('players-sentinel')); scrollObserver.observe(document.getElementById('countries-sentinel'));

const sparkObserver = new ResizeObserver(entries => { entries.forEach(entry => { const height = entry.contentRect.height; entry.target.style.setProperty('--spark-speed', `${Math.max(2.5, height / 100)}s`); }); });
document.querySelectorAll('.table-wrap').forEach(wrap => sparkObserver.observe(wrap));

loadData();