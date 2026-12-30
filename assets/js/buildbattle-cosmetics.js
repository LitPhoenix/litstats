/* buildbattle-cosmetics.js: the Cosmetics tab of the Build Battle page.
   Checked on 17 players: everything bought is in `packages`, with the type in front (hats_, suits_, island_ and so on). Old accounts also
   have some of it without the type. Songs never have a type: the list below fits Hypixel's own "Unlock 25 songs" achievement
   (two players with exactly 25 have it). Hypixel has no full list, so a new item shows up here as soon as one player owns it.
   Prices: hats and songs only, the same ones the Achievements page uses (a test keeps the two lists equal). */
window.BuildBattleCosmetics = (() => {
  'use strict';
  const K = StatKit, { n, esc } = K;
  const list = (s) => s.trim().split(/\s+/).map((x) => x.split(':'));
  /* key:picture:price in tokens. A picture is an item that fits the name, not the one from the game's shop. */
  const HATS = list(`summer_hat:sunflower:900 winter_hat:snow_block:900 desert_hat:cactus:1500 forest_hat:oak_sapling:5000 canada_hat:white_wool:1500 jumpman_hat:red_wool:10000 scotland_hat:green_wool:1500 creeper_head:creeper_head:1200 zombie_skull:zombie_head:1200 skeleton_skull:skeleton_skull:1200
    wither_skull:wither_skeleton_skull:1200 miners_hat:iron_pickaxe:1500 lumberjack_hat:iron_axe:1500 batters_helmet:stick:1800 the_milkman:milk_bucket:1800 the_superfan:fire_charge:1800 the_attendant:minecart:1800 luminous_hat:sea_lantern:1200 bakers_hat:bread:1200 goldigger:golden_shovel:1500
    bankers_draught:gold_block:1500 over_the_rainbow:beacon:2000 frying_pan:iron_ingot:2000 spaceman_helmet:glass:2000 treasure_hat:chest:10000 bounty_hat:leather_helmet:10000 gnome_hat:red_mushroom:20000 let_there_be_light_hat:torch:30000 shocked_hat:redstone_lamp:50000 shiny_hat:diamond:75000
    hardcore_hat:golden_apple:75000 boogie_woogie_hat:jukebox:100000 musician_hat:note_block:100000 scholars_cap:book:900 builder_hat:bricks:1000 master_builder_hat:crafting_table:133337 tnt_hat:tnt emerald_hat:emerald_block ancient_hat:mossy_cobblestone`);
  const SONGS = list(`aztec aztec_track backstreet bad_apple balrog bblc black_notes bleeding_out blockjitsu bohemian_rhapsody cantina carousel_ride cirno_noteblock comptine corpse_party creeper_chase creeper_salsa crossing_field dungeon_drama end_lobby
    entertainer feasibility final_cubic_generator fireflies flight_bumblebee flight_in_fantasia flowering_night fortune_start_jingle fortune_stop_jingle gamemode8 gamemode_88 ghostly_band happy happy_fish hide_and_seek hide_and_seek_sad hilly_escapades
    holiday hoppin_blocks how_you_love_me i_cant_wait i_wish_it_could_be_christmas_everday icy_breeze immortal_smoke interdimensional journey journey_in_the_sky kart_olympus kewl kirby_gourmet larger_than_life last_christmas let_it_go level1 level2
    level3 level4 level5 license_to_infinity lobby lobby_song lunatic_eyes mad_jack mad_world maidens_cappriccio mayan mayan_theme mbison minecraft_is_my_life moonrvg native_faith night_shift nyan_cat nyny olympus onward owen phwee pokemon_theme
    pump_it_up race_away red_brick_house retro retro_track reverse_ideology rockin_around_the_christmas_tree roll santa santa_claus_is_coming_to_town seppette_of_the_dead_princess silent_wish similar sky_of_trees storms suspenseful swd33 traceway
    vessel_of_stars victory voting walking_mega welcome what_ive_done winter_wonderland zelda_chest_opening zinnias_theme`);
  const SUITS = list(`revenge:netherite_chestplate candy_corn:pumpkin_pie santa:red_wool buildbattlesuit:crafting_table soldier:iron_chestplate elite:diamond_chestplate majestic:purple_wool commander:golden_chestplate marine:blue_wool swat:chainmail_chestplate
    special_ops:black_wool invader:iron_sword primary_colors:red_dye all_yellow:yellow_wool space:ender_eye slime:slime_ball snow:snowball fashionista:pink_wool bumbleebee:honeycomb medieval:shield metallic:iron_block budder:gold_ingot disco:jukebox
    monochrome:white_wool blaze:blaze_powder shiny:diamond`);
  const DANCES = list(`heat_wave:magma_cream pumpkin_bomber:jack_o_lantern winter_twister:packed_ice snow_bomber:snowball graveyardrave:skeleton_skull rooted:oak_sapling egg_meteors:egg wither_rider:wither_skeleton_skull twerk_apocalypse:zombie_head toy_stick:stick
    guardians:prismarine_shard special_fireworks:firework_star fireworks:firework_rocket meteor_shower:fire_charge anvil_rain:anvil yeehaw:lead terror:coal rainbow_dolly:beacon night_shift:clock ghast_rider:ghast_tear cold_snap:blue_ice six_seven:paper animal_rain:porkchop`);
  const ISLANDS = list(`easteregg:egg carrot:carrot nether:netherrack desert:sand jungle:jungle_log sci_fi:redstone_lamp snow:snow_block taiga:spruce_sapling mines:iron_pickaxe mycelium:mycelium gothic:nether_bricks mesa:red_sand sand_fort:sandstone steam_punk:piston
    tower:stone_bricks clouds:white_wool mushroom:red_mushroom waterfall:water_bucket pickle_jar:sea_pickle dice:quartz_block greek_temple:quartz_pillar candy_cane:sugar firework:firework_rocket skull:skeleton_skull snow_globe:glass dwarven_king:golden_helmet
    tiki:bamboo tnt:tnt bbq:cooked_beef fish_bowl:tropical_fish jerry:emerald flower:poppy hourglass:clock frog:slime_ball horse:saddle serpent:lime_wool beans:cocoa_beans whale:prismarine barrel:barrel grilled_cheese:bread aqua:heart_of_the_sea`);
  const TRAILS = list('frosty:snowball white_smoke:white_wool notes:note_block black_smoke:coal fire:blaze_powder green_star:emerald magic:enchanted_book rainbow:beacon');
  const PREFIXES = list('default goal reminiscence rich speed star omega alpha podium accurate florin');
  const SONG_PRICE = 5000;
  const COLOURS = { black: '#000000', dark_blue: '#0000aa', dark_green: '#00aa00', dark_aqua: '#00aaaa', dark_red: '#aa0000', dark_purple: '#aa00aa', gold: '#ffaa00', gray: '#aaaaaa', dark_gray: '#555555', blue: '#5555ff', green: '#55ff55', aqua: '#55ffff', red: '#ff5555', light_purple: '#ff55ff', yellow: '#ffff55', white: '#ffffff' };
  /* The signs, pixel for pixel from the font of Minecraft 1.8.9 (newer versions draw omega, alpha and pi thinner): [width, height, shape]. Which sign belongs to which name was read in the game.
     The others are left out until seen there. Nobody we looked up owns `florin`, so that key is not confirmed. */
  const SIGN = {
    reminiscence: [7, 5, 'M1 0h3v1h-3zM5 0h2v1h-2zM0 1h2v1h-2zM3 1h3v1h-3zM1 3h3v1h-3zM5 3h2v1h-2zM0 4h2v1h-2zM3 4h3v1h-3z'],
    alpha: [7, 5, 'M1 0h3v1h-3zM5 0h2v1h-2zM0 1h2v1h-2zM3 1h3v1h-3zM0 2h2v1h-2zM4 2h1v1h-1zM0 3h2v1h-2zM3 3h3v1h-3zM1 4h3v1h-3zM5 4h2v1h-2z'],
    omega: [7, 7, 'M2 0h3v1h-3zM1 1h2v1h-2zM4 1h2v1h-2zM0 2h2v1h-2zM5 2h2v1h-2zM0 3h2v1h-2zM5 3h2v1h-2zM1 4h2v1h-2zM4 4h2v1h-2zM1 5h2v1h-2zM4 5h2v1h-2zM0 6h3v1h-3zM4 6h3v1h-3z'],
    rich: [5, 7, 'M2 0h1v1h-1zM1 1h4v1h-4zM0 2h1v1h-1zM1 3h3v1h-3zM4 4h1v1h-1zM0 5h4v1h-4zM2 6h1v1h-1z'],
    podium: [7, 6, 'M0 0h7v1h-7zM1 1h2v1h-2zM4 1h2v1h-2zM1 2h2v1h-2zM4 2h2v1h-2zM1 3h2v1h-2zM4 3h2v1h-2zM1 4h2v1h-2zM4 4h2v1h-2zM1 5h2v1h-2zM4 5h2v1h-2z'],
    florin: [5, 8, 'M3 0h1v1h-1zM2 1h1v2h-1zM4 1h1v1h-1zM1 3h3v1h-3zM2 4h1v2h-1zM0 6h1v1h-1zM2 6h1v1h-1zM1 7h1v1h-1z'],
  };
  /* How to get one. Podium has no line: the 7,500 wins we were given do not fit, a player with 1,104 owns it. */
  const HOW = { reminiscence: 'Secret achievement Perfectceptionception', alpha: 'Every challenge achievement', omega: 'Max level of every tiered achievement', rich: 'Own 225 shop cosmetics', florin: 'Every icon colour and every other icon' };
  const sign = (k) => { const [w, h, d] = SIGN[k]; return `<svg class="bc-px" viewBox="0 0 ${w} ${h}" style="--w:${w};--h:${h}" aria-hidden="true"><path d="${d}"/></svg>`; };
  const DISCS = ['13', 'cat', 'blocks', 'chirp', 'far', 'mall', 'mellohi', 'stal', 'strad', 'ward', 'wait'];
  const NAMES = { bblc: 'BBLC', tnt: 'TNT', tnt_hat: 'TNT Hat', bbq: 'BBQ', swat: 'SWAT', nyny: 'NYNY', goldigger: 'Gold Digger', bumbleebee: 'Bumblebee', buildbattlesuit: 'Build Battle Suit', graveyardrave: 'Graveyard Rave', easteregg: 'Easter Egg', i_cant_wait: "I Can't Wait",
    i_wish_it_could_be_christmas_everday: 'I Wish It Could Be Christmas Everyday', what_ive_done: "What I've Done", miners_hat: "Miner's Hat", bakers_hat: "Baker's Hat", scholars_cap: "Scholar's Cap", bankers_draught: "Banker's Draught", batters_helmet: "Batter's Helmet", flight_bumblebee: 'Flight of the Bumblebee' };
  const words = (k) => NAMES[k] || k.replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());

  /* [id, name, one of them, what is in front of it in packages, field with the one in use, items] */
  const TYPES = [
    ['hats', 'Hats', 'Hat', 'hats_', 'new_selected_hat', HATS], ['songs', 'Music', 'Song', '', 'last_purchased_song', SONGS], ['suits', 'Suits', 'Suit', 'suits_', 'new_suit', SUITS], ['dances', 'Victory dances', 'Victory dance', 'victory_dance_', 'new_victory_dance', DANCES],
    ['prefixes', 'Prefix icons', 'Prefix icon', 'prefix_icons_', 'selected_prefix_icon', PREFIXES], ['colours', 'Icon colours', 'Icon colour', 'icon_colors_', 'selected_icon_color', list('gray dark_gray black light_purple blue green aqua red yellow dark_green')],
    ['trails', 'Movement trails', 'Movement trail', 'movement_trail_', 'active_movement_trail', TRAILS], ['islands', 'Islands', 'Island', 'island_', 'active_island', ISLANDS],
  ];
  const OLD = { forester_hat: 'forest_hat' }, isSong = new Set(SONGS.map((x) => x[0]));

  /** Every type with its items: what they own, and the one in use. Only what Hypixel lists counts as owned. */
  function read(raw) {
    const pack = raw?.packages || [], plain = new Set(pack.map((p) => OLD[p] || p));
    return TYPES.map(([id, name, one, pre, field, known]) => {
      const strip = (v) => String(v || '').replace(new RegExp('^' + pre), ''), using = strip(raw?.[field]), has = new Set(pre ? pack.filter((p) => p.startsWith(pre)).map(strip) : pack.filter((p) => isSong.has(p)));
      if (pre) known.forEach(([k]) => { if (plain.has(k) && !isSong.has(k)) has.add(k); });
      if (using && using !== 'none' && (pre || isSong.has(using))) has.add(using);
      const pics = Object.fromEntries(known), cost = Object.fromEntries(known.map((x) => [x[0], id === 'songs' ? SONG_PRICE : +x[2] || 0])), items = [...new Set([...Object.keys(pics), ...has])].map((k) => ({ k, name: words(k), pic: pics[k] || '', price: cost[k] || 0, owned: has.has(k), active: k === using }));
      return { id, name, one, items, owned: items.filter((x) => x.owned).length, using: using && using !== 'none' ? using : '' };
    });
  }

  const disc = (k) => 'music_disc_' + DISCS[[...k].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % DISCS.length];
  const src = (type, k, pic) => K.iconSrc(type === 'songs' ? disc(k) : pic || (type === 'prefixes' ? 'name_tag' : 'crafting_table'));
  function art(type, k, pic, colour) {
    if (type === 'colours') return `<i class="bc-dot" style="--c:${COLOURS[k] || 'var(--text-3)'}"></i>`;
    if (type === 'prefixes' && SIGN[k]) return `<i class="bc-sign" style="--c:${colour || 'var(--text)'}">${sign(k)}</i>`;
    return `<img src="${esc(src(type, k, pic))}" alt="" loading="lazy" width="34" height="34" onerror="this.style.visibility='hidden'">`;
  }
  /** What a tile glows with: its own colour or its own picture. Prefix icons stay plain, they would all have the same colour. */
  const glow = (type, x) => (type === 'colours' ? `--c:${COLOURS[x.k] || 'var(--text-3)'}` : type === 'prefixes' ? '--c:none' : K.glow(src(type, x.k, x.pic)));
  const colourOf = (raw) => COLOURS[String(raw?.selected_icon_color || '').replace('icon_colors_', '')] || '';

  /** The prefix icon in its colour, for in front of the name. Nothing when we have not seen the sign. */
  function mark(raw) {
    const k = String(raw?.selected_prefix_icon || '').replace('prefix_icons_', ''); if (!SIGN[k]) return '';
    return `<span class="bc-mark" style="--c:${colourOf(raw) || '#aaaaaa'}" role="img" aria-label="${esc(words(k))}" title="Build Battle prefix icon: ${esc(words(k))}">${sign(k)}</span>`;
  }

  const S = { raw: null, type: 'hats', show: 'all' }, SHOW = [['all', 'All', () => true], ['own', 'Owned', (x) => x.owned], ['not', 'Not owned', (x) => !x.owned]];
  /** The small line under a name: the price, or how to get it. */
  const under = (type, x) => (type === 'prefixes' ? HOW[x.k] || '' : x.price ? `${n(x.price)} tokens` : '');
  function render(raw) {
    if (raw !== undefined) { S.raw = raw; S.show = 'all'; }
    const live = !!S.raw, all = read(S.raw), t = all.find((x) => x.id === S.type), colour = colourOf(S.raw);
    const card = (x) => { const u = x.items.find((i) => i.k === x.using), what = u ? u.name : live ? 'None' : `${x.items.length} to collect`;
      const full = live && x.owned === x.items.length;
      return `<button type="button" class="bc-type${full ? ' full' : ''}" data-bc="${x.id}" aria-pressed="${x.id === S.type}">${u ? art(x.id, u.k, u.pic, colour) : `<i class="bc-none"></i>`}<span><small>${x.id === 'songs' && live ? 'Last song' : x.one}</small><b>${esc(what)}</b></span>${live ? `<em>${full ? `${K.TICK}` : ''}${x.owned}<u>/${x.items.length}</u></em><i class="bw-bar" aria-hidden="true"><i style="width:${(x.owned / x.items.length * 100).toFixed(1)}%"></i></i>` : ''}</button>`; };
    const rows = t.items.filter(live ? SHOW.find((s) => s[0] === S.show)[2] : () => true).sort((a, b) => (live ? b.active - a.active || b.owned - a.owned : 0) || a.name.localeCompare(b.name, undefined, { numeric: true }));
    const left = t.items.filter((x) => !x.owned && x.price), cost = left.reduce((v, x) => v + x.price, 0), all1 = live && t.owned === t.items.length;
    const sum = !live ? '' : all1 ? `<p class="k-sum done">${K.TICK}Every ${t.one.toLowerCase()} owned</p>` : cost ? `<p class="k-sum">Still to buy: <b>${n(cost)} tokens</b> for ${n(left.length)}. They have ${n(S.raw.coins)}.</p>` : '';
    document.getElementById('tab-cosmetics').innerHTML = `<div class="bc-types" role="group" aria-label="Kind of cosmetic">${all.map(card).join('')}</div>
      <section class="bw-panel"><div class="k-head"><h2 class="bw-h">${t.name}</h2>${sum}</div>
        ${live ? `<div class="mm-chips" role="group" aria-label="Show">${SHOW.map(([k, name, test]) => { const c = t.items.filter(test).length; return `<button type="button" data-bcs="${k}" aria-pressed="${k === S.show}"${c ? '' : ' disabled'}>${name} <span>${n(c)}</span></button>`; }).join('')}</div>` : ''}
        <ul class="bb-drops bc-list">${rows.map((x) => `<li class="${!live || x.owned ? 'won k-glow' : 'none'}${live && x.active ? ' on' : ''}" style="${glow(t.id, x)}">${art(t.id, x.k, x.pic, x.active ? colour : '')}<div><b>${esc(x.name)}${live && x.active ? `<em>${t.id === 'songs' ? 'Last bought' : 'In use'}</em>` : ''}</b>${under(t.id, x) ? `<small>${esc(under(t.id, x))}</small>` : ''}</div></li>`).join('')}</ul>
        <p class="bw-note">Hypixel doesn't share a full list, so a very new one can be missing here until somebody we look up owns it.</p></section>`;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('[data-bc]'), b = e.target.closest?.('[data-bcs]'); if (!a && !b) return;
    if (a) { S.type = a.dataset.bc; S.show = 'all'; } else S.show = b.dataset.bcs;
    render(); document.querySelector(a ? `[data-bc="${S.type}"]` : `[data-bcs="${S.show}"]`).focus({ preventScroll: true });
  });
  return { read, render, mark, art, SIGN };
})();
