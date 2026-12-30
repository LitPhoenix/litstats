// The shared stat helpers and the knife tracker: colour steps, and nothing called owned or prestiged without proof.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const ctx = { document: { addEventListener() {}, getElementById() { return {}; } }, location: { search: '', pathname: '/mm', hash: '' }, URLSearchParams };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ['statkit.js', 'mm-panels.js', 'skywars-panels.js', 'buildbattle-cosmetics.js', 'buildbattle.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js', f), 'utf8'), ctx);
const good = (k, v) => vm.runInContext('StatKit', ctx).good(k, v), knives = (raw) => vm.runInContext('MMPanels', ctx).knives(raw);

test('ratios turn yellow, light red and dark red only above their step', () => {
  for (const [k, a, b, c] of [['fkdr', 3, 5, 10], ['wlr', 1, 3, 5], ['bblr', 2, 4, 10], ['fkdr-4v4', 12, 25, 50], ['wlr-4v4', 10, 25, 50], ['bblr-4v4', 4, 7, 15], ['fkdr-teams', 3.5, 6, 12], ['wlr-teams', 1.25, 3.5, 6], ['fkdr-solo', 2, 4, 8], ['wlr-solo', .6, 1.5, 3], ['bblr-solo', 1.75, 3.5, 8]]) {
    assert.equal(good(k, a), ''); assert.equal(good(k, a + .01), 'good-1'); assert.equal(good(k, b), 'good-1');
    assert.equal(good(k, b + .01), 'good-2'); assert.equal(good(k, c), 'good-2'); assert.equal(good(k, c + .01), 'good-3');
  }
});
test('knives: prestige at 500 XP, the free ones at 200, and unknown skins show up by themselves', () => {
  const list = knives({ packages: ['knife_skin_bone', 'knife_skin_brand_new', 'hat_x'], knifeSkinPrestiges: { xp: { bone: 499, scythe: 500, none: 201, mvp: 93 }, usePrestige: ['scythe'] }, active_knife_skin: 'knife_skin_mvp' });
  const of = (k) => list.find((x) => x.k === k);
  assert.equal(of('bone').done, false); assert.equal(of('scythe').done, true); assert.equal(of('none').done, true); assert.equal(of('mvp').done, false);
  assert.equal(of('brand_new').owned, true); assert.equal(of('brand_new').name, 'Brand New'); assert.equal(of('salmon').owned, false); assert.equal(of('hat_x'), undefined);
});
test('knives: works for a player who never played', () => { assert.ok(knives(undefined).length >= 45); assert.ok(knives({}).every((x) => !x.done)); });
test('ratio colours: the owner\'s SkyWars steps, each one inclusive', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../assets/js/statkit.js'), 'utf8');
  const steps = (k) => JSON.parse(src.match(new RegExp(`'${k}':\\s*(\\[[^\\]]+\\])`))[1].replace(/(^|[[,\s])\./g, '$10.'));
  assert.deepEqual(steps('sw-kdr'), [1, 2, 4, 9]); assert.deepEqual(steps('sw-wlr'), [0.3, 0.5, 1, 2]);
});
test('Blitz steps are the owner\'s, each one inclusive', () => {
  for (const [k, steps] of [['bz-kdr', [1, 2, 4, 9]], ['bz-wlr', [.15, .3, .7, 1.2]]]) steps.forEach((v, i) => { assert.equal(good(k, v), 'good-' + i); assert.equal(good(k, v - .001), i ? 'good-' + (i - 1) : 'good-low'); });
});
test('sorting reads numbers, percents, times and words', () => {
  const v = (t) => vm.runInContext('StatKit', ctx).sortValue(t);
  assert.equal(v('1,234'), 1234); assert.equal(v('67%'), 67); assert.equal(v('3d, 19h, 41m'), 330060 - 0 + 0); assert.equal(v('-'), -Infinity); assert.equal(v('0.50'), .5); assert.equal(v('4v4v4v4'), '4v4v4v4'); assert.equal(v('Solo'), 'solo');
});
test('SkyWars kit prestige comes from the unlocks, never from the XP; Mega has its own steps; old Ranked kits are left out', () => {
  const list = vm.runInContext('SkyPanels', ctx).kitPrestiges({ packages: ['kit_basic_solo_frog', 'kit_basic_solo_frog_prestige_1', 'kit_basic_solo_frog_prestige_2', 'kit_mega_mega_knight_prestige_6', 'kit_mythical_end-lord_prestige_7'], xp_kit_basic_solo_frog: 4670, xp_kit_mega_mega_knight: 8112, 'xp_kit_mythical_end-lord': 26790, xp_kit_attacking_team_scout: 1200, xp_kit_ranked_ranked_scout: 9000 });
  const of = (k) => list.find((x) => x.k === k);
  assert.equal(of('basic_solo_frog').level, 2); assert.equal(of('basic_solo_frog').left, 330); assert.equal(of('basic_solo_frog').mode, 'Normal');
  assert.equal(of('mega_mega_knight').next, 10000); assert.equal(of('mythical_end-lord').next, 0); assert.equal(of('mythical_end-lord').name, 'End Lord');
  assert.equal(of('attacking_team_scout').level, 0); assert.equal(of('attacking_team_scout').left, 0); assert.equal(of('attacking_team_scout').mode, 'Insane'); assert.equal(of('ranked_ranked_scout'), undefined);
  assert.equal(vm.runInContext('SkyPanels', ctx).kitPrestiges(undefined).length, 0);
});
test('Build Battle: wins per backdrop come from the API, no backdrop is kept apart, and unknown ones show up by themselves', () => {
  const list = vm.runInContext('BuildBattle', ctx).backdrops({ backdrop_wins: { astro: 3, none: 2, brand_new: 1 }, packages: ['backdrops_city', 'hats_x'], selected_backdrop: 'backdrops_none' });
  const of = (k) => list.find((x) => x.k === k);
  assert.equal(of('astro').wins, 3); assert.equal(of('astro').owned, true); assert.equal(of('city').owned, true); assert.equal(of('city').wins, 0); assert.equal(of('pond').owned, false);
  assert.equal(of('brand_new').name, 'Brand New'); assert.equal(of('none'), undefined); assert.equal(of('hats_x'), undefined); assert.equal(list.length, 47);
  assert.equal(of('monastery').price, 0); assert.equal(of('greyspire').price, 200000); assert.ok(vm.runInContext('BuildBattle', ctx).backdrops(undefined).every((x) => !x.owned && !x.wins));
});
test('Build Battle titles: exact at their score, and none after the last', () => {
  const t = (s) => vm.runInContext('BuildBattle', ctx).title(s);
  assert.equal(t(0).name, 'Rookie'); assert.equal(t(99).next.left, 1); assert.equal(t(100).name, 'Untrained'); assert.equal(t(undefined).name, 'Rookie'); assert.equal(t(500000).name, 'Ascended'); assert.equal(t(6e5).next, null);
});
test('Build Battle: every mode keeps its own wins, most first', () => {
  const list = vm.runInContext('BuildBattle', ctx).modeWins({ wins: 9, wins_solo_pro: 2, wins_teams_normal: 6, wins_halloween: 1, wins_solo_normal: 0, last_won: { TEAMS_NORMAL: 5 } });
  assert.deepEqual(JSON.parse(JSON.stringify(list)), [{ name: 'Teams', w: 6, at: 5 }, { name: 'Pro', w: 2, at: 0 }, { name: 'Halloween', w: 1, at: 0 }]);
});

test('Build Battle cosmetics: only what Hypixel lists is owned, songs are told apart from the rest', () => {
  const C = vm.runInContext('BuildBattleCosmetics', ctx), of = (raw, id) => C.read(raw).find((x) => x.id === id);
  const raw = { packages: ['hats_miners_hat', 'summer_hat', 'forester_hat', 'santa', 'night_shift', 'aztec', 'super_votes', 'bb_stat_flag', 'revenge', 'hats_brand_new'], new_selected_hat: 'hats_none', new_suit: 'suits_shiny', last_purchased_song: 'aztec', selected_prefix_icon: 'prefix_icons_omega', selected_icon_color: 'icon_colors_black' };
  assert.deepEqual(of(raw, 'hats').items.filter((x) => x.owned).map((x) => x.k).sort().join(), 'brand_new,forest_hat,miners_hat,summer_hat');
  assert.equal(of(raw, 'songs').owned, 3); assert.equal(of(raw, 'songs').using, 'aztec'); assert.equal(of(raw, 'hats').using, '');
  assert.equal(of(raw, 'suits').items.filter((x) => x.owned).map((x) => x.k).sort().join(), 'revenge,shiny'); assert.equal(of(raw, 'dances').owned, 0);
  assert.match(C.mark(raw), /#000000.*Omega.*<svg/); Object.values(C.SIGN).forEach(([w, h, d]) => assert.ok(w <= 7 && h <= 8 && /^(M\d \dh\dv\dh-\dz)+$/.test(d))); assert.equal(C.mark({ selected_prefix_icon: 'prefix_icons_goal' }), ''); assert.equal(C.mark(undefined), '');
  // the hat prices live in the Achievements page too: both lists have to say the same
  const cab = fs.readFileSync(path.join(__dirname, '..', 'assets/js/cabinet.js'), 'utf8'), list = [...cab.slice(cab.indexOf('const BB_HATS = ['), cab.indexOf('const bbOwnsHat')).matchAll(/\["(\w+)", "[^"]*", (\d+)\]/g)];
  const price = Object.fromEntries(of(raw, 'hats').items.map((x) => [x.k, x.price])); assert.equal(list.length, 35); list.forEach(([, k, p]) => assert.equal(price[k === 'forester_hat' ? 'forest_hat' : k], +p, k)); assert.equal(price.master_builder_hat, 133337); assert.equal(price.tnt_hat, 0);
  assert.ok(C.read(undefined).every((x) => !x.owned && !x.using && x.items.length > 5));
});
