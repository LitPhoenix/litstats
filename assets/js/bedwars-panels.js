/* bedwars-panels.js: the Stats and Slumber Hotel tabs of the Bed Wars page, the item trades and the level bar.
   bedwars.js (loaded first) owns the player and calls BedwarsPanels.render(BW) after every load or reset. */
(function () {
  'use strict';
  const { num, ratio, bars, line, facts, good, table } = window.StatKit;
  const title = (s) => String(s).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const empty = (text) => `<div class="bw-panel bw-empty"><img src="img/bedwars/bed.png" alt="" onerror="this.remove()"><p>${text}</p></div>`;
  const hotelOf = (bw) => bw.data?.rawStats?.Bedwars?.slumber || bw.data?.bedwars?.slumber || {};

  /* ---------------- item trades ---------------- */
  const tradeTickets = (have, per) => Math.floor(have / per) * TRADE_TICKETS;
  function tradesHTML(bw, name) {
    const live = Boolean(bw.data); let total = 0;
    const rows = Object.entries(MATERIALS).map(([k, m]) => {
      const have = num(bw.items[k]), got = tradeTickets(have, m.per); total += got;
      return `<tr${live && !got ? ' class="none"' : ''}><th scope="row"><img src="${escB(materialIcon(k))}" alt="" loading="lazy">${m.name}</th>
        ${live ? `<td>${fmtN(have)}</td>` : ''}<td class="per">${fmtN(m.per)}</td>${live ? `<td class="got">${fmtN(got)}</td>` : ''}</tr>`;
    }).join('');
    return `<h2 class="bw-h">${name}</h2><table class="bw-swap"><thead><tr>${StatKit.sortHead('Item')}${live ? StatKit.sortHead('Has') : ''}${StatKit.sortHead(`For ${TRADE_TICKETS} tickets`, ' class="wrap"')}${live ? StatKit.sortHead('Tickets') : ''}</tr></thead><tbody>${rows}</tbody></table>
      ${live ? `<div class="bw-swap-sum"><div><span>All swapped</span><b>${fmtN(total)}</b></div><div><span>Plus the wallet</span><b>${fmtN(total + bw.tickets)}</b></div></div>` : ''}`;
  }

  /* ---------------- level: the experience bar along the bottom of the player card ---------------- */
  /** Progress inside the current level. Each prestige (100 levels) starts with four cheap levels; the rest cost 5,000. */
  function levelProgress(xp) {
    let left = num(xp) % 487000;
    for (const need of [500, 1000, 2000, 3500]) { if (left < need) return { have: left, need }; left -= need; }
    return { have: left % 5000, need: 5000 };
  }
  function renderXp(bw) {
    const box = $id('bw-xp'); if (!box) return;
    box.hidden = !bw.data; if (!bw.data) return;
    const info = bw.data.bedwars || {}, lvl = num(info.level), p = levelProgress(bw.data.rawStats?.Bedwars?.Experience ?? info.experience), part = Math.min(100, (p.have / p.need) * 100);
    box.innerHTML = `<span class="xp-side">${fmtN(p.have)} / ${fmtN(p.need)} XP</span><b class="xp-level">${lvl}</b><span class="xp-side">${fmtN(p.need - p.have)} XP to ${fmtN(lvl + 1)}</span>
      <span class="xp-track" role="progressbar" aria-label="Progress to level ${lvl + 1}" aria-valuenow="${Math.round(part)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${part.toFixed(1)}%"></i></span>`;
  }

  /* ---------------- Slumber Hotel ----------------
     Rooms and quest names are the ones finished players have in the API. What each guest wants comes from player guides
     on the Hypixel forums; amounts there can be older than the game, and what no guide states is left out. */
  // room: [name, door number, price, guest who lives there, an item from it, the colour of its light]
  const ROOMS = {
    room_pyramid: ['Pyramid', 1, '100 tickets', 'npc_king_flut', 'golden_helmet', '#ffcf5c'], room_hammer: ['Hammer', 2, '', 'npc_hammer', 'anvil', '#c9d4e6'], room_oasis: ['Oasis', 3, '', 'npc_oasis', 'water_bucket', '#5cc8ff'],
    room_executives: ['Executives', 7, '1,000 tickets', 'npc_executives', 'gold_ingot', '#ffd98a'], room_skyblock: ['SkyBlock', 5, '1,000 tickets', 'npc_skyblock_player', 'grass_block', '#8fe07a'], room_quiz: ['Quiz Show', 6, '1,000 tickets', 'npc_quiz_show_host', 'writable_book', '#ff9de0'],
    room_arcade: ['Arcade', 8, '1,000 tickets', 'npc_arcade_player', 'jukebox', '#c38bff'], room_blitz: ['Blitz', 14, '', 'npc_bill_starr', 'nether_star', '#ffe98a'], room_moon: ['Moon', 10, '1,000 tickets', 'npc_spaceman', 'end_stone', '#dfe6ff'],
    room_garage: ['Garage', 12, '1,000 tickets', 'npc_jets_mcturbo', 'minecart', '#ff8f6b'], room_inspector: ['Inspector', 16, '', 'npc_inspector', 'compass', '#e8c39a'], room_limbo: ['Limbo', 0, '', '', 'ender_eye', '#6fe3c4'],
    room_housing: ['Housing', 0, '', '', 'oak_door', '#ffc27a'], room_concert: ['Concert', 0, '', '', 'note_block', '#ff86b0'], room_intricate: ['Intricate', 0, '', '', 'comparator', '#ff7b7b'], room_rooftop: ['Rooftop', 0, '', '', 'feather', '#9fc4ff'],
    owners_office: ["Owner's Office", 0, 'about 40,000 tickets', 'npc_meet_the_sandman', 'gold_block', '#ffd24a'],
  };
  const WALLETS = { MINI_WALLET: 25, LIGHT_SLUMBERS_WALLET: 99, LIGHT_IMPERIAL_WALLET: 500, EXPLORERS_WALLET: 5000, HOTEL_STAFF_WALLET: 10000, PLATINUM_MEMBERSHIP_WALLET: 100000 };
  // an item: [name, how you get it, its name in the API (when known: then the player's own count shows)]
  const I = {
    dust: ['Ender Dust', 'travel with ender pearls', 'ender_dust'], sheet: ['Bed Sheet', 'break beds', 'bed_sheets'], pillow: ['Comfy Pillow', 'take them from enemy generators to your shopkeeper', 'comfy_pillow'],
    nugget: ['Iron Nugget', 'pick up iron at generators', 'iron_nugget'], coin: ['Silver Coin', 'buy things in the item shop', 'silver_coins'], cable: ['Spare Wool Cable', 'break enemy wool', 'cable'], token: ['Token of Ferocity', 'kills and assists', 'token_of_ferocity'],
    soul: ["Dreamer's Soul Fragment", 'knock players into the void', 'soul'], proof: ['Proof of Success', 'win games', 'proof_of_success'], gold: ['Gold Bar', 'win with 25 gold still on you', 'gold_bar'], star: ['Nether Star', 'win games', 'nether_star'],
    box: ['Timeworn Mystery Box', 'finish games', 'timeworn_mystery_box'], dfrag: ['Diamond Fragment', 'a chance when picking up diamonds', 'diamond_fragment'], shard: ['Emerald Shard', 'a chance when picking up emeralds', 'emerald_shard'],
  };
  // [API name, guest, what to do, [[amount, item]...], where]
  const PHASES = [
    { name: 'Checking in', wallet: 99, done: 'phase_two_asc', quests: [
      ['npc_reception_start', 'Hotel Receptionist', 'Give Doorman Dave 25 tickets to get in, then talk to the receptionist.'],
      ['npc_general_daku', 'General Daku', 'Bring the ingredients for his tea.', [[200, 'dust']], 'Right of the entrance'],
      ['npc_john_pireso', 'John Pireso', 'Find the Old Treasure Map by breaking blocks in games: dirt, grass, stone, sand, clay or glass.'],
      ['npc_lady_saichi', 'Lady Saichi', 'Bring a Bed Sheet.', [[1, 'sheet']], 'Left of the entrance'],
      ['phase_two_asc', 'Phase two', 'Go back to the receptionist for a bigger wallet.'],
    ] },
    { name: 'The hammer', wallet: 500, done: 'phase_three_asc', quests: [
      ['npc_bucky', 'Chef Bucky', 'Help with the best soul burger in the city.', [[30, 'dust']], 'Kitchen behind the fountain'],
      ['npc_blacksmith_apprentice', "Blacksmith's Apprentice Roberto", 'Help the new one out.', [[20, 'nugget'], [20, 'coin']], 'Next to the blacksmith'],
      ['npc_laundry', 'Laundry Guy', 'Fill his quota. He gives you the Golden Ticket.', [[10, 'sheet']], 'Laundry room'],
      ['npc_king_flut', 'King Flut', 'Find his amulet in the Oasis (door 3).', [[10, 'pillow']], 'Door 1, 100 tickets'],
      ['npc_oasis', 'Oasis Spirit', 'Free the souls. You get the Oasis Water.', [[250, 'soul']], 'Door 3'],
      ['npc_hammer', 'Hammer', 'Pay for the Hammer Mold.', [[100, 'coin']], 'Door 2'],
      ['npc_blacksmith', 'Blacksmith', 'Bring the Hammer Mold, Amulet, Golden Ticket and Oasis Water.', [[500, 'nugget']], 'Below the fountain'],
      ['npc_john_indigos_hammer', 'John Indigos', "Hand in the Explorer's hammer the blacksmith made."],
      ['phase_three_asc', 'Phase three', 'Go back to the receptionist for a bigger wallet.'],
    ] },
    { name: 'The guests', wallet: 5000, done: 'staff_wallet_upgrade', quests: [
      ['npc_jimmy_bimmy', 'Jimmy and Bimmy', 'Pay 500 tickets and settle their game of checkers.', [[20, 'cable'], [50, 'token']], 'Checkers board, left of the first door'],
      ['npc_executives', 'The Executives', 'Prove you belong in their meeting.', [[10, 'proof']], 'Right of the fountain'],
      ['npc_don_espresso', 'Don Espresso', 'Pay for the coffee.', [[25, 'gold']], 'Room under the fountain'],
      ['npc_hermes', 'Hermes', 'Collect his chests.', [[15, 'box']], 'Door 4'],
      ['npc_skyblock_player', 'SkyBlock Player', 'Fill the collection. You get the Ender Dust minion.', [[200, 'dust']], 'Door 5, 1,000 tickets'],
      ['npc_quiz_show_host', 'Quiz Show Host', 'Answer the questions right.', null, 'Door 6, 1,000 tickets'],
      ['npc_the_ratman', 'The Ratman', 'Also bring the Spark Plug, under the black tarp outside.', [[5, 'pillow'], [4, 'sheet'], [200, 'nugget'], [20, 'cable']], 'Door 7, 1,000 tickets'],
      ['npc_arcade_player', 'Arcade Player', 'Feed the machines.', [[25, 'nugget']], 'Door 8, 1,000 tickets'],
      ['npc_hammer_part_two', 'Hammer, part two', 'Kill a player with the Silver Blade you get at the start of a game.', null, 'Up the stairs, left of the fountain'],
      ['npc_gambler_george', 'Gambler George', 'Win 2 games in a row. Lose and you wait a day.', null, 'Left as you come in'],
      ['npc_jeremy_jagger', 'Jeremy Jagger', 'Get what he needs for the heist.', [[60, 'cable'], [20, 'nugget'], [5, 'gold'], [3, 'dfrag'], [1, 'shard']], 'The vault downstairs'],
      ['npc_bill_starr', 'Bill Starr', 'Pick up a Blitz Star. One appears five minutes into a game.', null, 'Under the fountain'],
      ['npc_wally', 'Wally', 'He gives you the Mega Walls obsidian for door 9.', [[5, 'star'], [100, 'sheet']], 'By the piano'],
      ['npc_peter', 'Peter the Pit Player', 'Lead him onto the glass floor in the kitchen.', null, 'By the piano'],
      ['npc_inspector', 'Inspector Mya Sterling', 'Find 5 clues on the maps she names, then pick the murderer.', null, 'After Peter'],
      ['npc_laundry_gal', 'Laundry Gal', 'Bring pillows.', [[20, 'pillow']], 'Laundry room'],
      ['npc_spaceman', 'Spaceman', 'He gives you the Moon Stone for door 9.', [[10, 'star']], 'Door 10, 1,000 tickets'],
      ['npc_jets_mcturbo', 'Jets McTurbo', 'Repair the kart.', [[30, 'nugget'], [3, 'shard'], [100, 'cable'], [5, 'star']], 'Door 12, 1,000 tickets'],
      ['npc_combat_artist_sally', 'Combat Artist Sally', 'Wool for the war effort.', [[32, 'cable']], 'After door 9'],
      ['npc_master_meyer', 'Master Meyer', 'Show him the art of the fight.', [[20, 'token']], 'Restaurant'],
      ['npc_lester_brody', 'Lester Brody', 'Win some games.', [[10, 'star']], 'Restaurant'],
      ['npc_gizzy_moonpowder', 'Gizzy Moonpowder', 'Bring fragments.', [[5, 'dfrag']], 'Restaurant'],
      ['npc_electrician_russel', 'Electrician Russel', 'Fix the electrical nightmare.', [[5, 'gold']], 'Next to the blacksmith'],
      ['staff_wallet_upgrade', 'Hotel Staff Wallet', 'Help 16 guests, then talk to the receptionist.'],
    ] },
    { name: 'The cave and the owner', wallet: 10000, done: 'npc_meet_the_sandman', quests: [
      ['phase_four_ascension_q1', 'The Great Cave Adventure, part 1', 'Open door 9 with the obsidian, the Moon Stone and 5,000 tickets, then follow John Indigos.', null, 'Door 9'],
      ['phase_four_ascension_q2', 'Part 2', 'Keep following John.'], ['phase_four_ascension_q3', 'Part 3', 'Keep following John.'], ['phase_four_ascension_q4', 'Part 4', 'Keep following John.'], ['phase_four_ascension_q5', 'Part 5', 'Come out the other side.'],
      ['phase_four_ascension_wallet_q', 'Platinum Membership Wallet', 'The last wallet. It holds 100,000 tickets.'],
      ['npc_meet_the_sandman', 'Meet the Sandman', "Open the Owner's Office. Players report about 40,000 tickets.", null, "Owner's Office"],
      ['dreamfeast_appetizers', 'Dreamfeast Appetizers', 'Bake one feastfood and unlock one upgrade in the Dreamfeast.'],
    ] },
  ];
  // daily trades once the hotel is finished: [API name, guest, material, amount, tickets]
  const DAILY = [['npc_general_daku', 'General Daku', 'ender_dust', 256, 150], ['npc_oasis', 'Oasis Spirit', 'void_husk', 16, 150], ['npc_laundry', 'Laundry Guy', 'bed_sheets', 16, 150], ['npc_laundry_gal', 'Laundry Gal', 'potion_bottle', 1, 300], ['npc_arcade_player', 'Arcade Player', 'iron_essence', 640, 150], ['npc_bucky', 'Chef Bucky', 'shop_spice', 64, 150], ['', 'Villager', 'emerald_essence', 32, 150], ['npc_lester_brody', 'Lester Brody', 'nether_star', 4, 300], ['npc_master_meyer', 'Master Meyer', 'player_soul', 32, 150], ['npc_blacksmith_apprentice', "Roberto", 'forge_coal', 8, 150], ['npc_electrician_russel', 'Electrician Russel', 'gold_essence', 128, 150], ['npc_gizzy_moonpowder', 'Gizzy Moonpowder', 'diamond_essence', 32, 150]];
  const ALL = PHASES.flatMap((p) => p.quests), LABEL = Object.fromEntries(ALL.map((q) => [q[0], q[1]]));
  const TOTAL_ROOMS = Object.keys(ROOMS).length;
  /** Everything the tab and its preview need to know about one player's hotel. */
  function readHotel(bw) {
    const s = hotelOf(bw), q = s.quest || {}, done = q.completed || {}, started = q.started || {}, room = s.room || {};
    const open = ALL.filter((x) => !done[x[0]]), at = PHASES.findIndex((p) => !done[p.done]);
    return { s, done, started, room, last: q.lastCompleted || {}, bag: q.item || {}, any: Object.keys(s).length > 0, open, phase: at < 0 ? PHASES.length : at,
      rooms: Object.keys(ROOMS).filter((k) => room[k]).length, quests: ALL.length - open.length, next: [...open.filter((x) => started[x[0]]), ...open.filter((x) => !started[x[0]])] };
  }

  const hotelArt = (room, all) => window.HotelArt.svg(Object.keys(ROOMS).filter((k) => k !== 'owners_office').map((k) => [ROOMS[k][0], !!(all || room[k])]), [ROOMS.owners_office[0], !!(all || room.owners_office)]);   // hotel-art.js
  const plural = (n, item) => `${fmtN(n)} ${I[item][0]}${n === 1 || item === 'dust' || item === 'proof' ? '' : 's'}`;
  function needList(list, bag, live) {
    if (!list) return '';
    return `<ul class="ho-needs">${list.map(([n, k]) => { const id = I[k][2], known = live && (id === 'ender_dust' || `slumber_item_${id}` in bag), have = num(bag['slumber_item_' + id]);
      return `<li class="${known && have >= n ? 'ok' : ''}"><b>${plural(n, k)}</b><span>${I[k][1]}${known ? `, has ${fmtN(have)}` : ''}</span></li>`; }).join('')}</ul>`;
  }
  const easternDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  function dailyHTML(bw, h) {
    let total = 0, ready = 0;
    const today = easternDay(Date.now()), rows = DAILY.map(([key, who, mat, need, pay]) => {
      const have = num(bw.items[mat]), used = key && h.last[key] && easternDay(h.last[key]) === today, ok = !used && have >= need; if (ok) { total += pay; ready++; }
      return `<li class="${used ? 'used' : ok ? 'ok' : ''}"><img src="${escB(materialIcon(mat))}" alt=""><span><b>${who}</b><small>${fmtN(need)} ${MATERIALS[mat].name}</small></span><span class="ho-have">${used ? 'Done today' : `${fmtN(Math.min(have, need))} / ${fmtN(need)}`}</span><span class="ho-pay">+${pay}</span></li>`;
    }).join('');
    return `<div class="bw-panel"><h2 class="bw-h">Daily trades</h2><p class="bw-note">${ready ? `Enough items for <b>${ready} of ${DAILY.length}</b> right now: <b>${fmtN(total)} tickets</b>.` : 'Not enough items for any of them right now.'} Each guest trades once a day, and all of them together pay 2,100.</p><ul class="ho-daily">${rows}</ul></div>`;
  }
  function phaseHTML(p, i, h, live) {
    const n = p.quests.filter((x) => h.done[x[0]]).length, full = n === p.quests.length, now = live ? h.phase === i || (i === PHASES.length - 1 && h.phase > i && !full) : i === 0;
    return `<details class="bw-panel ho-phase${live && full ? ' full' : ''}"${now ? ' open' : ''}><summary><span class="ho-num">${live && full ? '✓' : i + 1}</span><span><b>${p.name}</b><small>Wallet holds ${fmtN(p.wallet)} tickets</small></span>${live ? `<span class="ho-count">${n} / ${p.quests.length}</span>` : `<span class="ho-count">${p.quests.length} quests</span>`}</summary>
      <ol class="ho-quests">${p.quests.map(([k, who, what, needs, where]) => { const ok = h.done[k], on = !ok && h.started[k];
        return `<li data-q="${k}" class="${ok ? 'ok' : on ? 'now' : ''}"><i class="ho-mark" aria-hidden="true">${ok ? '✓' : ''}</i><div><b>${who}${ok ? '<span class="sr-only">, done</span>' : ''}</b>${where ? `<small>${where}</small>` : ''}${on ? '<em>Started</em>' : ''}<p>${what}</p>${ok ? '' : needList(needs, h.bag, live)}</div></li>`; }).join('')}</ol></details>`;
  }
  const priceOf = (r) => Number((r[2].match(/[\d,]+/) || ['0'])[0].replace(/,/g, ''));
  /** The corridor: one door per room. Open ones stand ajar with their light on; the next one to buy is marked. */
  function roomsHTML(h, live) {
    const keys = Object.keys(ROOMS).sort((a, b) => (ROOMS[a][1] || 99) - (ROOMS[b][1] || 99)), shut = keys.filter((k) => !h.room[k]), left = shut.reduce((n, k) => n + priceOf(ROOMS[k]), 0), have = num(h.s.tickets);
    const next = live && shut.filter((k) => ROOMS[k][1] && ROOMS[k][2]).sort((a, b) => ROOMS[a][1] - ROOMS[b][1])[0];
    const doors = keys.map((k) => {
      const [n, no, cost, guest, icon, glow] = ROOMS[k], open = !live || h.room[k], q = guest && ALL.find((x) => x[0] === guest), can = live && !open && cost && have >= priceOf(ROOMS[k]);
      const under = live && open ? (q ? (h.done[guest] ? 'Guest happy' : 'Guest waiting') : 'Open') : can ? 'Can open now' : cost || (live ? 'Closed' : 'Opens with a quest');
      const inner = `<span class="ho-door" style="--glow:${glow}"><span class="ho-in"><img src="${escB(StatKit.iconSrc(icon))}" alt="" loading="lazy" width="30" height="30"></span><span class="ho-leaf"><em>${no || ''}</em></span></span><b>${n}</b><small>${under}</small>${live ? `<span class="sr-only">${open ? ', open' : ', closed'}</span>` : ''}`;
      const tip = [`${n}${no ? `, door ${no}` : ''}`, cost, q && `${q[1]}: ${q[2]}`].filter(Boolean).join('. ');
      return `<li class="${live ? (open ? 'open' : can ? 'can' : 'shut') : 'peek'}${k === next ? ' next' : ''}${live && open && q && !h.done[guest] ? ' wait' : ''}">${q ? `<button type="button" data-guest="${guest}" title="${escB(tip)}">${inner}</button>` : `<div title="${escB(tip)}">${inner}</div>`}</li>`;
    }).join('');
    const say = !live ? 'Hover a door to peek inside. Click one to see what its guest wants.' : !shut.length ? 'Every door is open.' : `<b>${keys.length - shut.length} of ${keys.length}</b> open.${left ? ` The doors with a known price cost <b>${fmtN(left)} tickets</b> more.` : ''}${next ? ` Next door: <b>${ROOMS[next][0]}</b>${have >= priceOf(ROOMS[next]) ? ', and the wallet covers it' : `, ${fmtN(priceOf(ROOMS[next]) - have)} tickets short`}.` : ''}`;
    return `<section class="ho-hall"><div class="ho-hall-head"><h2 class="bw-h">Rooms</h2><p class="bw-note">${say}</p></div><ul class="ho-rooms">${doors}</ul></section>`;
  }
  function renderSlumber(bw) {
    const box = $id('tab-slumber'), live = Boolean(bw.data), h = readHotel(bw);
    if (live && !h.any) { box.innerHTML = `${empty(`${escB(bw.data.username)} has not checked in to the Slumber Hotel yet. Here is what waits inside.`)}<div class="ho-phases">${PHASES.map((p, i) => phaseHTML(p, i, h, false)).join('')}</div>`; return; }
    const { s } = h, m = s.minion || {}, cap = WALLETS[s.bag_type], extra = Object.keys(h.done).filter((k) => h.done[k] && !LABEL[k]);
    const next = h.next[0], finished = live && !h.open.length;
    const worth = `<div class="bw-panel">${tradesHTML(bw, 'What the items are worth')}</div>`;
    const purse = `${live ? `<div class="bw-panel"><h2 class="bw-h">Tickets and minion</h2>${line('Tickets earned in total', s.total_tickets_earned)}${line('Collected by the minion', m.tickets_collected)}${line('Ender Dust from the minion', m.ender_dust_collected)}
        ${num(m.tickets) || num(m.ender_dust) ? `<div class="bw-line bw-line-top"><span>Waiting to be picked up</span><b>${fmtN(m.tickets)} tickets, ${fmtN(m.ender_dust)} dust</b></div>` : ''}</div>` : ''}
        <div class="bw-panel"><h2 class="bw-h">How to earn tickets</h2>${line('Win', '20')}${line('Bed broken', '10')}${line('Final kill', '5')}${line('Time played', '5')}${line('Kill', '1')}</div>`;
    box.innerHTML = `
      <section class="ho-top">
        <div class="ho-scene">${hotelArt(h.room, !live)}</div>
        <div class="ho-info">
          <h2>${live ? (finished ? 'Every guest is happy' : `Phase ${Math.min(h.phase + 1, 4)}: ${PHASES[Math.min(h.phase, 3)].name}`) : 'What the hotel asks for'}</h2>
          <p>${live ? (finished ? `${escB(bw.data.username)} has finished the whole hotel. The daily trades below keep the tickets coming.` : `Next up: <b>${next[1]}</b>. ${next[2]}`) : 'Four phases, 17 rooms and every quest with what it takes. Search a player to see how far they are.'}</p>
          ${live && !finished ? needList(next[3], h.bag, true) : ''}
          ${live ? `<div class="ho-bars">
            <div class="bw-food"><span>Rooms open</span><b>${h.rooms}<small> / ${TOTAL_ROOMS}</small></b>${bar(h.rooms, TOTAL_ROOMS)}</div>
            <div class="bw-food"><span>Quests done</span><b>${h.quests}<small> / ${ALL.length}</small></b>${bar(h.quests, ALL.length)}</div>
            <div class="bw-food"><span>${s.bag_type ? escB(title(s.bag_type.toLowerCase())) : 'Wallet'}</span><b>${fmtN(s.tickets)}${cap ? `<small> / ${fmtN(cap)}</small>` : ''}</b>${cap ? bar(num(s.tickets), cap) : ''}</div></div>` : ''}
        </div>
      </section>
      ${roomsHTML(h, live)}
      <div class="bw-two">
        <div class="bw-col">
          <div class="ho-phases">${PHASES.map((p, i) => phaseHTML(p, i, h, live)).join('')}</div>
          ${extra.length ? `<div class="bw-panel"><h2 class="bw-h">More quests done</h2><p class="bw-note">${extra.map((k) => escB(title(k.replace(/^npc_/, '')))).join(', ')}</p></div>` : ''}
          ${finished ? worth : ''}
        </div>
        <div class="bw-col">
          ${live && h.done.npc_meet_the_sandman ? dailyHTML(bw, h) : ''}
          ${finished ? '' : worth}
          ${purse}
        </div>
      </div>
      <p class="bw-foot">Room and quest progress comes from Hypixel. What each guest wants comes from player guides, so an amount can be out of date.</p>`;
  }

  /* ---------------- stats ---------------- */
  const MODES = [['', 'Overall'], ['eight_one', 'Solo'], ['eight_two', 'Doubles'], ['four_three', '3v3v3v3'], ['four_four', '4v4v4v4'], ['two_four', '4v4']];
  const DREAMS = [['castle', 'Castle'], ['rush', 'Rush'], ['ultimate', 'Ultimate'], ['lucky', 'Lucky Blocks'], ['voidless', 'Voidless'], ['armed', 'Armed'], ['swap', 'Swappage'], ['underworld', 'Underworld'], ['oneblock', 'One Block'], ['totallynormal', 'Totally Normal']];
  const SIZES = ['eight_one', 'eight_two', 'four_three', 'four_four'];
  const FIELDS = ['games_played', 'wins', 'losses', 'final_kills', 'final_deaths', 'kills', 'deaths', 'beds_broken', 'beds_lost'];
  const read = (b, prefixes) => Object.fromEntries(FIELDS.map((f) => [f, prefixes.reduce((n, p) => n + num(b[`${p ? p + '_' : ''}${f}_bedwars`]), 0)]));
  const games = (r) => r.wins + r.losses;
  const OWN = { Solo: '-solo', '4v4': '-4v4', '3v3v3v3': '-teams', '4v4v4v4': '-teams' }, step = (kind, name) => (good.has(kind + OWN[name]) ? kind + OWN[name] : kind);   // some modes have their own colour steps (statkit.js)
  const modeRow = (name, r) => [name, fmtN(games(r)), fmtN(r.final_kills), good.cell(step('fkdr', name), r.final_kills, r.final_deaths), fmtN(r.wins), good.cell(step('wlr', name), r.wins, r.losses), fmtN(r.beds_broken), good.cell(step('bblr', name), r.beds_broken, r.beds_lost), fmtN(r.kills), good.cell('', r.kills, r.deaths)];
  const modeTable = (rows) => table(['Mode', 'Games', 'Final kills', ['FKDR', 'Final kills per final death'], 'Wins', ['WLR', 'Wins per loss'], 'Beds broken', ['BBLR', 'Beds broken per bed lost'], 'Kills', ['KDR', 'Kills per death']], rows);

  /** The two big buttons to the other tabs, each with a small live picture of this player's progress. */
  function doorsHTML(bw) {
    const live = Boolean(bw.data), own = TREE.filter((i) => BW.owned.has(i)).length, U = 7, G = 6;
    const dots = TREE.map((i) => { const c = i % COLS, r = Math.floor(i / COLS), st = !live || BW.owned.has(i) ? 'own' : isNext(i) ? 'next' : 'lock'; return `<rect class="${st}" x="${r * U}" y="${c * U}" width="${G}" height="${G}" rx="1"/>`; }).join('');
    const cols = TREE.map((i) => i % COLS), rows = TREE.map((i) => Math.floor(i / COLS)), x0 = Math.min(...rows) * U, y0 = Math.min(...cols) * U, box = `${x0} ${y0} ${(Math.max(...rows) + 1) * U - 1 - x0} ${(Math.max(...cols) + 1) * U - 1 - y0}`;
    const open = TREE.filter(isNext).sort((a, b) => DEPTH[a] - DEPTH[b]), next = open.find((i) => menuConfig.data[i].main) ?? open[0], h = readHotel(bw);   // the main path first; a branch only when that is finished
    return `<nav class="bw-doors" aria-label="More Bed Wars pages">
      <button type="button" class="bw-door bw-door-feast" data-open="dreamfeast">
        <span class="bw-door-art"><svg viewBox="${box}" aria-hidden="true">${dots}</svg></span>
        <span class="bw-door-text"><b>The Dreamfeast</b><span>${live ? (own === TREE.length ? 'Everything is unlocked' : `<strong>${own}</strong> of ${TREE.length} unlocked`) : `All ${TREE.length} unlocks and what they cost`}</span><small>${live && next !== undefined ? `Next: ${escB(menuConfig.data[next].plainTitle)}` : 'Plan a route, pin goals, count tickets'}</small></span><span class="bw-door-go">Open the tree</span></button>
      <button type="button" class="bw-door bw-door-hotel" data-open="slumber">
        <span class="bw-door-art">${hotelArt(h.room, !live)}</span>
        <span class="bw-door-text"><b>Slumber Hotel</b><span>${live ? (h.any ? `<strong>${h.rooms}</strong> of ${TOTAL_ROOMS} rooms open` : 'Not checked in yet') : '17 rooms and every quest'}</span><small>${live && h.any ? (h.next[0] ? `Next: ${h.next[0][1]}` : `${fmtN(h.s.tickets)} tickets in the wallet`) : 'See what each guest wants'}</small></span><span class="bw-door-go">Step inside</span></button></nav>`;
  }
  function insights(all, modes) {
    const out = [], g = games(all), real = modes.slice(1).filter(([, r]) => games(r) >= 25), add = (big, text, icon, part) => out.push([big, text, icon, part]), item = (id) => `img/blitz/items/${id}.png`;
    if (!g) return '';
    if (real.length > 1) {
      const best = [...real].sort((x, y) => y[1].final_kills / (y[1].final_deaths || 1) - x[1].final_kills / (x[1].final_deaths || 1))[0]; add(best[0], `is their strongest mode, at ${ratio(best[1].final_kills, best[1].final_deaths)} FKDR`, 'img/crown.png');
      const most = [...real].sort((x, y) => games(y[1]) - games(x[1]))[0]; add(`${Math.round((games(most[1]) / g) * 100)}%`, `of their games are ${most[0]}`, item('compass'), games(most[1]) / g);
    }
    add(`${Math.max(0, Math.round((1 - all.beds_lost / g) * 100))}%`, 'of games end with their own bed still standing', 'img/bedwars/bed.png', 1 - all.beds_lost / g);
    const climb = (have, against, what, word, icon) => { if (!against) return; const goal = Math.floor(have / against) + 1; add(fmtN(goal * against - have), `more ${what} without ${word} for ${goal}.00 ${what === 'wins' ? 'WLR' : 'FKDR'}`, icon); };
    climb(all.wins, all.losses, 'wins', 'a loss', 'img/gold_ingot.png'); climb(all.final_kills, all.final_deaths, 'final kills', 'a final death', item('diamond_sword'));
    return facts(out);
  }
  function renderStats(bw) {
    const box = $id('tab-stats'), doors = doorsHTML(bw);
    if (!bw.data) { box.innerHTML = doors + empty('Search a player to see their level, ratios and every mode side by side.'); return; }
    const b = bw.data.rawStats?.Bedwars || {}, all = read(b, ['']);
    if (!all.wins && !all.losses && !all.kills) { box.innerHTML = doors + empty(`${escB(bw.data.username)} has not played Bed Wars yet.`); return; }
    const modes = MODES.map(([k, n]) => [n, read(b, [k])]).filter(([, r]) => r.wins || r.losses || r.kills);
    const dreams = DREAMS.map(([k, n]) => [n, read(b, k === 'castle' ? ['castle'] : SIZES.map((s) => `${s}_${k}`))]).filter(([, r]) => r.wins || r.losses || r.kills);
    const kinds = [['Sword', 'entity_attack'], ['Void', 'void'], ['Magic', 'magic'], ['Fall', 'fall'], ['Explosion', 'entity_explosion'], ['Projectile', 'projectile'], ['Fire', 'fire_tick']].map(([n, k]) => [n, num(b[`${k}_final_kills_bedwars`])]).filter(([, v]) => v).sort((x, y) => y[1] - x[1]);
    const share = (a, of) => `${((a / (of || 1)) * 100).toFixed(a / (of || 1) < .1 ? 1 : 0)}%`, single = modes.slice(1).filter(([, r]) => games(r));
    const res = [['Iron', 'iron', 'iron_ingot'], ['Gold', 'gold', 'gold_ingot'], ['Diamonds', 'diamond', 'diamond'], ['Emeralds', 'emerald', 'emerald']];
    box.innerHTML = `${doors}
      <div class="bw-panel" id="every-mode"><h2 class="bw-h">Every mode</h2>${modeTable(modes.map(([n, r]) => modeRow(n, r)))}</div>
      ${dreams.length ? `<div class="bw-panel"><h2 class="bw-h">Dream modes</h2><p class="bw-note">All team sizes added together.</p>${modeTable(dreams.map(([n, r]) => modeRow(n, r)))}</div>` : ''}
      <div class="bw-half">
        <div class="bw-panel"><h2 class="bw-h">Resources collected</h2>${res.map(([n, k, icon]) => line(StatKit.withIcon(n, icon), b[`${k}_resources_collected_bedwars`])).join('')}</div>
        <div class="bw-panel"><h2 class="bw-h">Extras</h2>${line('Challenges completed', b.total_challenges_completed)}${line('Shop purchases', b.items_purchased_bedwars)}${line('Falls into the void', b.void_deaths_bedwars, 'bad')}${num(b.Bedwars_openedChests) ? line('Loot chests opened<em>Legacy, no longer in the game</em>', b.Bedwars_openedChests) : ''}</div>
      </div>
      ${insights(all, modes)}
      <div class="bw-three">
        ${single.length ? `<div class="bw-panel"><h2 class="bw-h">Wins by mode</h2><p class="bw-key"><i></i>Wins <i class="of"></i>Games <span>% = games won</span></p>${bars(single.filter(([, r]) => r.wins).map(([n, r]) => ({ name: n, value: r.wins, of: games(r), label: fmtN(r.wins), note: share(r.wins, games(r)), tip: `${n}: ${fmtN(r.wins)} wins in ${fmtN(games(r))} games` })))}</div>
        <div class="bw-panel"><h2 class="bw-h">FKDR by mode</h2><p class="bw-key">Final kills for every final death</p>${bars(single.filter(([, r]) => r.final_kills).map(([n, r]) => ({ name: n, value: r.final_kills / (r.final_deaths || 1), label: ratio(r.final_kills, r.final_deaths), tip: `${n}: ${fmtN(r.final_kills)} final kills, ${fmtN(r.final_deaths)} final deaths` })))}</div>` : ''}
        ${kinds.length ? `<div class="bw-panel"><h2 class="bw-h">How they get final kills</h2><p class="bw-key">Share of all final kills</p>${bars(kinds.map(([n, v]) => ({ name: n, value: v, label: share(v, all.final_kills), tip: `${n}: ${fmtN(v)} final kills` })))}</div>` : ''}
      </div>`;
  }

  // a door leads to its guest in the quest list
  $id('tab-slumber').addEventListener('click', (e) => {
    const b = e.target.closest('[data-guest]'); if (!b) return;
    const li = $id('tab-slumber').querySelector(`[data-q="${b.dataset.guest}"]`); if (!li) return;
    li.closest('details').open = true; li.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    li.classList.remove('flash'); void li.offsetWidth; li.classList.add('flash');
  });

  window.BedwarsPanels = {
    render(bw) {
      renderXp(bw); renderSlumber(bw); renderStats(bw);
      const feast = $id('bw-trades'); if (feast) feast.innerHTML = tradesHTML(bw, 'Dreamfeast trades');
    },
  };
})();
