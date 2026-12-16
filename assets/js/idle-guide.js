/* Lit Mines: teaching the game. Three parts, all looks only (nothing here pays anything or goes to the server):
   - the guide: one step at a time under the scene, from the first block to the first raid, with a Show me button;
   - intros: the first time a menu (or a Workshop page) opens, a short card says what it is for;
   - lessons: the first craft, smelt, hand action and crate get a few words on what just happened and what is next.
   What has been seen is kept in the page settings (cfg.intro, cfg.lessons); the guide reads the save, so a step done
   on another device is done here too. The ? button in the header explains the basics and brings the guide back. */
(window.LMParts = window.LMParts || []).push(function (A) {
  'use strict';
  const { $, esc, snd } = A;
  const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
  const cfg = () => A.cfg;
  const S = () => A.S;
  const btn = (attrs, label, cls) => '<button type="button" class="im-btn sm' + (cls ? ' ' + cls : '') + '" ' + attrs + '>' + label + '</button>';

  /* ---------- the guide ---------- */
  /** Light up an element for a few seconds so the eye finds it. */
  function hint(sel) {
    const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return false;
    e.classList.remove('im-hint'); void e.offsetWidth; e.classList.add('im-hint');
    setTimeout(() => e.classList.remove('im-hint'), 4200);
    if (e.scrollIntoView) e.scrollIntoView({ block: 'nearest', behavior: A.reduce ? 'auto' : 'smooth' });
    return true;
  }
  const sceneSay = (text, fx, fy) => { const sc = $('#im-scene'); A.bubble(text, sc.clientWidth * fx, sc.clientHeight * fy, 4200); hint('#im-scene'); };
  const used = (s, ...ids) => ids.some((id) => num(s.uses[id]) > 0);
  const made = (s, id) => num(s.made[id]) > 0;
  const STEPS = [
    { id: 'mine', t: 'Click the block in the middle of the scene to mine it. Each swing cracks it; it breaks after a few.',
      done: (s) => s.breaks >= 1, show: () => hint('#im-block') },
    { id: 'gen', t: 'Buy a Wooden Pickaxe on the Mine tab. Generators mine for you every second, even while you are away.',
      done: (s) => s.gens[0] >= 1 || s.pres > 0, show: () => { A.showTab('mine'); hint('[data-buy="0"]'); } },
    { id: 'goal', t: 'The green bar under the scene is always the cheapest thing to buy next. Click it when it says Click to buy. Own 5 Wooden Pickaxes to unlock an upgrade.',
      done: (s) => s.ups.length >= 1 || s.pres > 0, show: () => hint('#im-goal') },
    { id: 'tree', t: 'Click one of the trees in the village (top right of the scene) to punch it for a log.',
      done: (s) => used(s, 'punch_tree') || made(s, 'planks'), show: () => sceneSay('Punch me for a log!', 0.7, 0.22) },
    { id: 'planks', t: 'Open Workshop, Crafting. Click the log under Your items, then click a grid cell, then Craft. One log makes 4 planks.',
      done: (s) => made(s, 'planks'), show: () => { A.showTab('work', 'craft'); hint('#im-pal'); } },
    { id: 'table', t: 'Fill all 4 cells of the 2 by 2 grid with planks to make a Crafting Table. It opens the 3 by 3 grid.',
      done: (s) => made(s, 'crafting_table'), show: () => { A.showTab('work', 'craft'); hint('.im-grid3'); } },
    { id: 'forge', t: 'Mine 32 stone, then open Workshop, Forge and forge a Stone Pickaxe. A better pickaxe breaks blocks in fewer swings.',
      done: (s) => s.pk >= 1, show: () => { A.showTab('work', 'forge'); hint('#im-fc'); } },
    { id: 'furnace', t: 'Craft a Furnace: 8 stone in a ring on the 3 by 3 grid. Click Furnace in the recipe book to lay it out for you.',
      done: (s) => made(s, 'furnace'), show: () => { A.showTab('work', 'craft'); hint('[data-rec="furnace"]') || hint('.im-grid3'); } },
    { id: 'smelt', t: 'Open Workshop, Furnace and smelt 8 iron ore with 1 coal into 8 iron ingots.',
      done: (s) => made(s, 'smelt_iron'), show: () => { A.showTab('work', 'furnace'); hint('[data-smelt="smelt_iron"]'); } },
    { id: 'shears', t: 'Craft Shears: two iron ingots placed diagonally in the grid.',
      done: (s) => made(s, 'shears'), show: () => { A.showTab('work', 'craft'); hint('[data-rec="shears"]') || hint('.im-grid3'); } },
    { id: 'hold', t: 'Open Workshop, Chest and click the Shears to hold them. Then click a tree, or a sheep walking past.',
      done: (s) => used(s, 'shear_tree', 'shear_sheep'), show: () => { A.showTab('work', 'chest'); hint('[data-hold="shears"]'); } },
    { id: 'raid', t: 'Open Raids and send the crew on the Catacombs Run. Come back in 5 minutes to collect what they found.',
      done: (s) => s.xn >= 1 || !!s.exp, show: () => { A.showTab('raid'); hint('[data-raid="dungeon"]'); } },
  ];
  let shown = '';
  function paintGuide() {
    const box = $('#im-guide'); if (!box || !S() || lessonOn) return;
    const s = S(), k = STEPS.findIndex((st) => !st.done(s));
    if (cfg().guideOff || k < 0) {
      if (!box.hidden) box.hidden = true;
      // finishing it says so once; a player who was past every step before the guide existed is not told
      if (k < 0 && !cfg().guideDone && !shown) { cfg().guideDone = 1; A.saveCfg(); }
      if (k < 0 && !cfg().guideDone && !cfg().guideOff) { cfg().guideDone = 1; A.saveCfg(); A.toast('<span class="c-y">Guide finished!</span><br>You know the basics. The ? button at the top explains the rest.', 'ach', 'i_book'); }
      return;
    }
    const st = STEPS[k], sig = st.id;
    if (shown === sig) return;
    if (shown) { snd('confirm'); A.stars(A.blockFx[0], A.blockFx[1], '#55ff55', 10); }
    shown = sig; box.hidden = false;
    box.innerHTML = '<div class="im-guide-t"><span class="c-y">Guide ' + (k + 1) + ' / ' + STEPS.length + '</span> ' + esc(st.t) + '</div><div class="im-guide-b">' + btn('data-gshow="1"', 'Show me') + btn('data-ghide="1"', 'Hide') + '</div>';
  }
  $('#im-guide').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.gshow) { const s = S(), st = STEPS.find((x) => !x.done(s)); if (st) { snd('select'); st.show(); } }
    if (b.dataset.ghide) { cfg().guideOff = true; A.saveCfg(); snd('tick'); paintGuide(); A.toast('Guide hidden. The ? button at the top brings it back.'); }
  });

  /* ---------- intros: the first visit to each menu ---------- */
  const INTRO = {
    mine: 'Generators mine for you every second, even while you are away. Buy a few cheap ones, then keep buying whatever the green bar under the scene says is cheapest. The slot beside each buy button is a socket: put ore in it to boost that generator.',
    ups: 'Upgrades are one-time buys that multiply a generator. A new one opens each time you own enough of that generator. Synergies, further down, switch on by themselves when two generators work together.',
    'work:forge': 'The Forge makes your real pickaxe. Each one breaks blocks in fewer swings and pays more per click. It is paid in ores from your chest (not your ore count), and you keep it when you prestige. Trade down turns a pile of rare ore into a cheaper one you are short of.',
    'work:craft': 'Crafting works like Minecraft. Click an item under Your items, then click the grid to place it, then Craft. You start with a 2 by 2 grid; a Crafting Table opens the 3 by 3 one. The recipe book fills up as you collect ingredients: click a recipe to lay it out. Right click a cell to empty it.',
    'work:furnace': 'The Furnace turns raw ore from your chest into ingots, using coal as fuel. Ingots make Shears, a Compass, a Clock and more. Craft a Furnace first: 8 stone in a ring.',
    'work:chest': 'Your chest holds everything you own. Click an item to hold it, then click something in the world with it: Shears on a tree or a sheep, a Name Tag on a sheep, Flint and Steel on the TNT tunnel, a Gold Ingot on the Nether Fortress. Food and potions: hold them and click the Hand slot under the scene. Esc or a right click puts it away.',
    'work:ench': 'Enchantments cost Mystery Dust, which comes from crates, Golden Jerry, raids, games and missions. They are yours for good: a prestige never takes them.',
    'work:relics': 'Relics are permanent upgrades built from things found on adventures and around the world. Each opens at a prestige and stays forever.',
    games: 'The Game Menu holds minigames that pay ores, items and dust. Each has its own cooldown, and new ones open as you dig deeper and find landmarks. The Mineshaft can be upgraded to a bigger board at the bottom of the list.',
    journal: 'Missions are small jobs with rewards; hand-ins have a button. Lore pages tell the story of the mine. The Depth map lists every landmark and how far down it is. Adventures open after your first prestige.',
    raid: 'Raids send your crew out in real time, even with the game closed. They come back with ore, dust, crates and ores from your realm. One at a time: start a long one before you leave.',
    pres: 'Prestige starts the run again in exchange for tokens: every token adds to all your income, forever. You keep your pickaxe, chest, dust, charms and advancements. Each prestige also asks for a few trials, and new realms (Nether, End, Deep Dark) open with new ores, landmarks and colours.',
    ach: 'Advancements are worth AP (advancement points): your score on the Leaderboard. Some fun ones and secrets are hidden. Poke around the world and see what happens.',
    board: 'The best players by AP. Log in with Discord at Prestige 1 to join. Scroll down for Looks: pickaxe skins, trails, your charm collection and the supporter perks.',
  };
  A.afterTab = (id, sub) => {
    const key = INTRO[id + ':' + sub] ? id + ':' + sub : id;
    const text = INTRO[key], seen = cfg().intro = cfg().intro || {};
    if (!text || seen[key]) return;
    const card = document.createElement('div'); card.className = 'im-intro';
    card.innerHTML = '<div class="im-intro-t"><span class="c-y">New here?</span> ' + esc(text) + '</div>' + btn('data-intro="' + esc(key) + '"', 'Got it');
    A.panel.insertBefore(card, A.panel.firstChild);
  };
  A.panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-intro]'); if (!b) return;
    cfg().intro = cfg().intro || {}; cfg().intro[b.dataset.intro] = 1; A.saveCfg(); snd('tick');
    const c = b.closest('.im-intro'); if (c) c.remove();
  });

  /* ---------- lessons: the first time you do something ---------- */
  const LESSONS = [
    { id: 'break', test: (s) => s.breaks >= 1, h: 'First block!', t: 'Every block pays ore and lands in your chest as an item. Rarer ores pay more and need more swings. Hold Space or Enter on the block to keep swinging.' },
    { id: 'craft', test: (s) => Object.keys(s.made).some((k) => !/^(smelt_|down_)/.test(k) && num(s.made[k]) > 0), h: 'First craft!', t: 'What you make goes into your chest (Workshop, Chest). Materials go into bigger recipes; tools are held in your hand and used on the world.' },
    { id: 'smelt', test: (s) => Object.keys(s.made).some((k) => /^smelt_/.test(k) && num(s.made[k]) > 0), h: 'First smelt!', t: 'Your ingots are in the chest. Two iron ingots placed diagonally make Shears; iron and redstone make a Compass; gold and redstone make a Clock.' },
    { id: 'hand', test: (s) => D_HAND.some((id) => num(s.uses[id]) > 0), h: 'Used from your hand!', t: 'Tools wear down as you use them: the green line on their chest slot is what is left. Some things in the world only react to the right item, so try holding different ones.' },
    { id: 'crate', test: (s) => A.C.unopened(s) > 0 || s.opened > 0, h: 'A crate!', t: 'Crates drop now and then from blocks. Click Crates under the scene to open one: dust, a Frenzy (7 times the ore for 30 seconds), an Ore Burst, a charm or a pickaxe skin.' },
    { id: 'jerry', test: (s) => s.jerry >= 1, h: 'You caught Golden Jerry!', t: 'He walks across the sky every minute or two. Catch him for a Frenzy, an Ore Burst, dust or a crate.' },
    { id: 'mark', test: (s) => A.C.marks(s).length >= 1, h: 'A landmark!', t: 'Landmarks appear in the wall as you dig. Click one to explore it once for loot and a lore page. Some open minigames; the realm ones give something again if you hold the right item.' },
    { id: 'pres', test: (s) => s.pres >= 1, h: 'Your first prestige!', t: 'Tokens now boost all your income. Bedrock can show up in the mine (it needs a Netherite pickaxe and quick hands), adventures open in the Journal, and karma can be spent on the Prestige tab.' },
  ];
  const D_HAND = ['shear_tree', 'shear_sheep', 'tag_sheep', 'ignite_tnt', 'eat_golden', 'eat_notch', 'drink_potion', 'barter', 'muffle'];
  let lessonOn = null;
  function lessons() {
    const s = S(), box = $('#im-lesson'); if (!s || !box || lessonOn) return;
    const seen = cfg().lessons = cfg().lessons || {};
    // a returning player who did these long ago is not taught them again
    if (!cfg().lessonsInit) { cfg().lessonsInit = 1; LESSONS.forEach((l) => { if (l.test(s)) seen[l.id] = 1; }); A.saveCfg(); return; }
    const l = LESSONS.find((x) => !seen[x.id] && x.test(s)); if (!l) return;
    seen[l.id] = 1; A.saveCfg(); lessonOn = l.id;
    box.innerHTML = '<div class="im-guide-t"><span class="c-g">' + esc(l.h) + '</span> ' + esc(l.t) + '</div><div class="im-guide-b">' + btn('data-lok="1"', 'Got it') + '</div>';
    // one strip at a time: the lesson takes the guide's place for a few seconds, then the guide comes back
    box.hidden = false; $('#im-guide').hidden = true; snd('book');
    clearTimeout(lessonT); lessonT = setTimeout(endLesson, 14000);
  }
  let lessonT = 0;
  function endLesson() { clearTimeout(lessonT); $('#im-lesson').hidden = true; lessonOn = null; shown = ''; paintGuide(); }
  $('#im-lesson').addEventListener('click', (e) => { if (!e.target.closest('[data-lok]')) return; snd('tick'); endLesson(); });

  /* ---------- the ? button: how to play ---------- */
  $('#im-help').addEventListener('click', () => {
    snd('book');
    A.openLayer('<div class="im-modal mc-screen im-howto" role="dialog" aria-modal="true" aria-label="How to play"><h2>How to play</h2>' +
      '<p><span class="c-y">Mine.</span> Click the block. It pays ore, and the ore itself goes in your chest.</p>' +
      '<p><span class="c-y">Build.</span> Spend ore on generators (Mine tab) and upgrades. They mine for you, even offline.</p>' +
      '<p><span class="c-y">Craft.</span> Punch trees for logs, craft tools in the Workshop, smelt ore, forge better pickaxes.</p>' +
      '<p><span class="c-y">Explore.</span> Digging deeper finds landmarks in the wall. They open minigames, missions and lore.</p>' +
      '<p><span class="c-y">Prestige.</span> Start again for tokens that boost everything. New realms open: the Nether, the End and the Deep Dark, each with its own ores, landmarks and colours.</p>' +
      '<p><span class="c-y">Keys.</span> 1 to 9 switch menus, Space or Enter mines, Esc puts away what you hold, F3 shows the debug screen.</p>' +
      '<div class="im-acts">' + btn('id="m-guide"', cfg().guideOff ? 'Show the guide again' : 'Restart the menu intros') + btn('id="m-hx"', 'Done') + '</div></div>');
    $('#m-hx').onclick = A.closeLayer;
    $('#m-guide').onclick = () => {
      if (cfg().guideOff) { cfg().guideOff = false; shown = ''; } else cfg().intro = {};
      A.saveCfg(); A.closeLayer(); paintGuide(); A.showTab(A.tab()); snd('confirm');
    };
  });

  setInterval(() => { if (!S()) return; paintGuide(); lessons(); }, 700);
  setTimeout(paintGuide, 0);
});
