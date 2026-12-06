/* armour.js: the Armor Checker (armor.html).
   A set = four armour pieces + the weapon hitting it + hearts, scored with the 1.8 rules in kits.js ArmourCalc.
   "Compare" adds a second set that starts as a copy of the first. Each set carries the weapon it wields (a kit's own
   weapon, or none): alone, a set is hit by its own weapon; when comparing, each set is hit by the other set's weapon. Presets: basic sets, any Blitz kit at any level
   (kits.js KIT_DATABASE, optional Max Blitz Loot) and any Mega Walls class's Kit V armour (mw-classes.js MW_KIT,
   Max iron armour on by default, 20 hearts, +2 when prestiged). Saved sets and the board live in this browser only. */
(() => {
  const C = window.ArmourCalc, SLOTS = C.SLOTS;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ROM = ['None', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const BOARD_KEY = 'litstats_armour_board', SAVED_KEY = 'litstats_armour_saved', PREF_KEY = 'litstats_armour_prefs';

  /* ================= items ================= */
  const SLOT_NAME = { helmet: 'Helmet', chestplate: 'Chestplate', leggings: 'Leggings', boots: 'Boots' };
  const MATS = ['leather', 'golden', 'chainmail', 'iron', 'diamond'];
  const MAT_LABEL = { leather: 'Leather', golden: 'Gold', chainmail: 'Chain', iron: 'Iron', diamond: 'Diamond', head: 'Head' };
  const LEATHER = { helmet: 'Leather Cap', chestplate: 'Leather Tunic', leggings: 'Leather Pants', boots: 'Leather Boots' };
  const W_MATS = ['wooden', 'stone', 'iron', 'golden', 'diamond'];
  const W_LABEL = { wooden: 'Wooden', stone: 'Stone', iron: 'Iron', golden: 'Golden', diamond: 'Diamond' };
  const WEAPON_RE = /^(wooden|stone|iron|golden|diamond)_(sword|axe)$/;

  const itemName = (p, slot) => p.name || (p.mat === 'leather' ? LEATHER[slot] : p.mat === 'head' ? 'Player Head'
    : `${{ golden: 'Golden', chainmail: 'Chain', iron: 'Iron', diamond: 'Diamond' }[p.mat]} ${SLOT_NAME[slot]}`);
  const weaponName = w => `${W_LABEL[w.mat]} ${w.kind === 'sword' ? 'Sword' : 'Axe'}`;
  const pieceArt = (p, slot) => p.art || (p.mat === 'head' ? 'img/blitz/items/player_head.png' : `img/blitz/items/${p.mat}_${slot}.png`);
  const weaponArt = w => `img/blitz/items/${w.mat}_${w.kind}.png`;
  const isHeadArt = a => /(shark|skull|player_head)\.png$/.test(a);
  // What ArmourCalc reads: an item id and its enchant lines. _p points back at the piece.
  const calcItem = (p, slot) => p && { id: p.mat === 'head' ? 'player_head' : `${p.mat}_${slot}`, lines: p.prot ? [{ text: 'Protection ' + ROM[p.prot] }] : [], _p: p };

  // A kit item (Blitz KIT_DATABASE entry, a free loot piece, or a Mega Walls kit entry) as a piece.
  function fromKit(it, tag) {
    if (!it) return null;
    const id = it.id || '', head = /skull|head|shark/.test(id), mat = head ? 'head' : id.split('_')[0];
    if (!head && !MATS.includes(mat)) return null;
    const lines = (it.lines || []).map(l => (l && l.text) || l).filter(Boolean);
    const prot = lines.reduce((m, t) => Math.max(m, C.lineProtLevel(t)), 0);
    const extra = lines.filter(t => !C.lineProtLevel(t) && !/^(Max Blitz Loot|Crafted iron)$/.test(t));
    const art = it.customImg || (id === 'wither_skeleton_skull' ? 'img/blitz/wither_skeleton_skull.png' : (id === 'shark' || id === 'player_head') ? 'img/blitz/shark.png' : null);
    return { mat, prot, art, name: head || it.customImg ? it.name || null : null, extra, tag: tag || null };
  }
  const basic = (mat, prot) => Object.fromEntries(SLOTS.map(s => [s, mat ? { mat, prot } : null]));
  // The strongest sword or axe in a kit (Sharpness read from its enchant lines), or null if it has none.
  function kitWeapon(items) {
    let best = null, bestDmg = -1;
    (items || []).forEach(it => {
      const m = it && WEAPON_RE.exec(it.id || '');
      if (!m) return;
      const line = (it.lines || []).map(l => (l && l.text) || l).find(t => /Sharpness/.test(t || ''));
      const sm = line && /Sharpness\s+([IVX]+)/.exec(line), sharp = sm ? Math.min(5, C.romanToInt(sm[1])) : 0;
      const d = C.hitDamage(it.id, sharp).normal;
      if (d > bestDmg) { bestDmg = d; best = { mat: m[1], kind: m[2], sharp }; }
    });
    return best;
  }
  const mwWeapon = cls => kitWeapon((MW_KIT[cls]?.kit || []).map(([id, , , ench]) => ({ id, lines: String(ench || '').split(', ').filter(Boolean) })));

  /* ================= presets ================= */
  // Blitz kits in Kit Selector order, with their icon (an item id, or an image path).
  const KIT_ICON = {
    Horsetamer: 'saddle', Ranger: 'arrow', Archer: 'bow', Astronaut: 'iron_boots', Troll: 'witch_spawn_egg', MeatMaster: 'cooked_beef',
    Reaper: 'iron_hoe', Shark: '/img/blitz/shark.png', RedDragon: 'flint_and_steel', Toxicologist: '/img/blitz/items/Splash_Potion_of_Poison.png',
    Donkeytamer: '/img/blitz/chest.png', Rogue: 'wooden_sword', Warlock: '/img/blitz/items/Splash_Potion_of_Harming.png', 'Slimey Slime': 'slime_ball',
    Jockey: 'ghast_spawn_egg', Golem: 'golden_apple', Viking: 'oak_boat', Speleologist: 'iron_pickaxe', 'Shadow Knight': '/img/blitz/wither_skeleton_skull.png',
    Baker: 'cake', Knight: 'golden_sword', Pigman: 'cooked_porkchop', Guardian: '/img/blitz/items/Potion_of_Fire_Resistance.png', Phoenix: 'feather',
    Paladin: 'iron_chestplate', Necromancer: 'rotten_flesh', Scout: '/img/blitz/items/Potion_of_Swiftness.png', Hunter: '/img/blitz/items/Grass.png',
    Warrior: 'stone_sword', 'Hype Train': 'minecart', Fisherman: 'fishing_rod', Milkman: 'milk_bucket', Florist: '/img/blitz/cactus.png',
    Diver: 'diamond_boots', Arachnologist: 'spider_spawn_egg', Blaze: 'blaze_rod', Wolftamer: 'bone', Tim: 'experience_bottle', Snowman: 'snowball',
    Rambo: 'stick', Farmer: 'egg', Armorer: '/img/blitz/leather_armor/armorer_leather_chestplate.png', Creepertamer: '/img/blitz/tnt.png',
  };
  const kitIcon = k => { const v = KIT_ICON[k] || 'stick'; return v[0] === '/' ? v.slice(1) : `img/blitz/items/${v}.png`; };
  const KITS = Object.keys(KIT_ICON).filter(k => window.KIT_DATABASE?.[k]);
  const lvLabel = i => i >= 10 ? 'P2' : ROM[i + 1];
  const mwIcon = c => `img/megawalls/classes/${c.toLowerCase()}.png`;
  const MW_CLASSES = typeof MW_KIT === 'object' ? Object.keys(MW_KIT).sort() : [];
  function mwArmour(cls) {
    const out = Object.fromEntries(SLOTS.map(s => [s, null]));
    (MW_KIT[cls]?.kit || []).forEach(([art, name, , ench]) => {
      const m = /^(leather|golden|chainmail|iron|diamond)_(helmet|chestplate|leggings|boots)$/.exec(art);
      if (m && !out[m[2]]) out[m[2]] = fromKit({ id: art, name: null, lines: String(ench || '').split(', ').filter(Boolean) });
    });
    return out;
  }
  const BASICS = [['Empty', null, 0], ['Leather', 'leather', 0], ['Gold', 'golden', 0], ['Chain', 'chainmail', 0], ['Iron', 'iron', 0],
    ['Diamond', 'diamond', 0], ['Diamond, Protection II', 'diamond', 2], ['Diamond, Protection IV', 'diamond', 4]];

  function presetSet(kind, a, b) {
    if (kind === 'basic') { const [label, mat, prot] = BASICS[a]; return { name: mat ? `Full ${label[0].toLowerCase()}${label.slice(1)}` : 'Empty', src: { type: 'basic' }, base: basic(mat, prot), fill: false, edited: false, hearts: 10 }; }
    if (kind === 'blitz') {
      const lvl = window.KIT_DATABASE[a][b] || { armour: {} };
      return { name: `${a} ${lvLabel(b)}`, src: { type: 'blitz', kit: a, lv: b }, base: Object.fromEntries(SLOTS.map(s => [s, fromKit(lvl.armour[s])])),
        fill: !!prefs.loot, edited: false, hearts: (20 + C.bonusHealth(lvl)) / 2, weapon: kitWeapon([...(lvl.hotbar || []), ...(lvl.inv || [])]) };
    }
    if (kind === 'mw') return { name: a, src: { type: 'mw', cls: a, prestige: !!b }, base: mwArmour(a), fill: true, edited: false, hearts: 20 + (b ? 2 : 0), weapon: mwWeapon(a) };
    return null;
  }

  /* ================= state ================= */
  let prefs = store.get(PREF_KEY, { tab: 'blitz', lv: 9, prestige: false, loot: false });
  let saved = store.get(SAVED_KEY, []);
  if (!Array.isArray(saved)) saved = [];
  const fresh = () => ({ ...presetSet('basic', 5), weapon: null });
  let sets = [];

  const FREE = { blitz: C.BLITZ_LOOT, mw: C.IRON_SET };
  const FREE_TAG = { blitz: 'Max Blitz Loot', mw: 'Crafted iron' };
  // The armour actually worn: the set's own pieces, or (Max Blitz Loot / Max iron armour) the best mix with the free pieces.
  function worn(set) {
    const free = set.fill && FREE[set.src?.type];
    if (!free) return set.base;
    const items = Object.fromEntries(SLOTS.map(s => [s, set.base[s] && calcItem(set.base[s], s)]));
    const best = C.bestFill(items, free);
    return Object.fromEntries(SLOTS.map(s => [s, best[s]._p || fromKit(best[s], FREE_TAG[set.src.type])]));
  }

  // The weapon hitting set i: its own when alone, the other set's when comparing. owner(i) is the set that wields it.
  const owner = i => (sets.length > 1 ? 1 - i : i);
  const hitFor = i => sets[owner(i)]?.weapon || null;

  function calc(set, hit) {
    const w = worn(set);
    const P = C.protectionPercent(Object.fromEntries(SLOTS.map(s => [s, w[s] && calcItem(w[s], s)])));
    const hp = set.hearts * 2;
    if (!hit) return { w, P, hit: null, dmg: null, hp, per: 0, crit: 0, hits: 0, fewest: 0, most: 0 };
    const dmg = C.hitDamage(`${hit.mat}_${hit.kind}`, hit.sharp), per = dmg.normal * P.damageMultiplier;
    const whole = x => Math.max(1, Math.ceil(hp / x - 1e-9));
    return { w, P, hit, dmg, hp, per, crit: dmg.crit * P.damageMultiplier, hits: whole(per),
      fewest: whole(dmg.normal * P.worst), most: whole(dmg.normal * P.best) };
  }

  /* ================= pixel HUD icons (Minecraft's 9x8 heart and armour sprites, drawn as SVG) ================= */
  const HEART = ['.kkk.kkk.', 'kwwrkrrrk', 'kwrrrrrrk', 'krrrrrrdk', '.krrrrdk.', '..krrdk..', '...kdk...', '....k....'];
  const ARMOR = ['kkk...kkk', 'kwskkkssk', 'kwssssssk', '.kssssdk.', '.kssssdk.', '.kssssdk.', '.kdddddk.', '.kkkkkkk.'];
  function sprite(map, colour) {
    let r = '';
    map.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        const c = colour(row[x], x); let n = 1;
        while (x + n < row.length && colour(row[x + n], x + n) === c) n++;
        if (c) r += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${c}"/>`;
        x += n;
      }
    });
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 8" shape-rendering="crispEdges">${r}</svg>`)}")`;
  }
  const HEART_FILL = { f: { w: '#ff9a9a', r: '#e3262b', d: '#a0141b' }, l: { w: '#ffffff', r: '#ffd6d6', d: '#f0b0b0' }, e: { w: '#3b2424', r: '#3b2424', d: '#3b2424' } };
  const ARMOR_FILL = { f: { w: '#ffffff', s: '#d0d0d0', d: '#8e8e8e' }, e: { w: '#333', s: '#333', d: '#333' } };
  // Heart halves: f full, l lost to one hit (the white flash), e empty. Armour halves: f full, e empty.
  const css = [];
  for (const L of 'fle') for (const R of 'fle') {
    css.push(`.ar-h-${L}${R}{background-image:${sprite(HEART, (ch, x) => ch === '.' ? null : ch === 'k' ? (L === 'l' || R === 'l' ? '#fff' : '#000') : HEART_FILL[x <= 4 ? L : R][ch])}}`);
  }
  for (const [k, L, R] of [['f', 'f', 'f'], ['h', 'f', 'e'], ['e', 'e', 'e']]) {
    css.push(`.ar-a-${k}{background-image:${sprite(ARMOR, (ch, x) => ch === '.' ? null : ch === 'k' ? '#000' : ARMOR_FILL[x <= 4 ? L : R][ch])}}`);
  }
  document.head.insertAdjacentHTML('beforeend', `<style>${css.join('')}</style>`);

  function armourRow(points) {
    let h = '';
    for (let i = 0; i < 10; i++) { const u = points - i * 2; h += `<i class="ar-a-${u >= 2 ? 'f' : u === 1 ? 'h' : 'e'}"></i>`; }
    return h;
  }
  // Hearts as the game draws them after one hit: what is left (rounded up, like the HUD), what that hit took, empty.
  function heartRows(hp, per) {
    const left = Math.max(0, Math.ceil(hp - per - 1e-9)), st = u => u <= left ? 'f' : u <= hp ? 'l' : 'e';
    const n = Math.ceil(hp / 2), rows = [];
    for (let r = 0; r < Math.ceil(n / 10); r++) {
      let h = '';
      for (let j = r * 10; j < Math.min(n, r * 10 + 10); j++) {
        const a = st(2 * j + 1), b = st(2 * j + 2);
        h += `<i class="ar-h-${a}${b}${a === 'l' || b === 'l' ? ' ar-lost' : ''}"></i>`;
      }
      rows.push(`<div class="ar-row">${h}</div>`);
    }
    return rows.join('');
  }
  const heartIcon = '<i class="ar-hi ar-h-ff" aria-hidden="true"></i>';

  /* ================= rendering ================= */
  const fmt = (n, d = 1) => Number(n.toFixed(d)).toString();
  const hearts = hp => `${fmt(hp / 2)} ${hp === 2 ? 'heart' : 'hearts'}`;
  const tierColour = p => p >= 80 ? 'var(--mc-aqua)' : p >= 65 ? 'var(--mc-green)' : p >= 45 ? 'var(--mc-yellow)' : p >= 25 ? 'var(--mc-gold)' : 'var(--mc-red)';
  const multi = () => sets.length > 1;
  const SVG = {
    chev: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    x: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    minus: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 8h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    plus: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 3.5v9M3.5 8h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    save: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4 2.5h6.5L13 5v8.5H3V2.5h1zm1 0v3.5h5V2.5M5 13.5V9h6v4.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    trash: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 9h5.8l.6-9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  function srcLine(s) {
    const t = s.src?.type, ed = s.edited ? ' · edited' : '';
    if (t === 'blitz') return `Blitz kit${ed}`;
    if (t === 'mw') return `Mega Walls Kit V${s.src.prestige ? ', prestiged' : ''}${ed}`;
    if (t === 'saved') return `Saved set${ed}`;
    return s.edited ? 'Your own set' : 'Basic set';
  }
  function srcIcon(s, r) {
    const t = s.src?.type;
    const src = t === 'blitz' ? kitIcon(s.src.kit) : t === 'mw' ? mwIcon(s.src.cls) : r.w.chestplate ? pieceArt(r.w.chestplate, 'chestplate') : 'img/blitz/Empty_Armor_Slot_Chestplate.png';
    return `<span class="ar-src-ic${t === 'mw' ? ' ar-src-ic-class' : ''}"><img src="${src}" alt=""></span>`;
  }
  function fillSwitch(s, i) {
    const t = s.src?.type;
    if (s.edited || !FREE[t]) return '';
    const label = t === 'blitz' ? 'Max Blitz Loot' : 'Max iron armor';
    const tip = t === 'blitz' ? 'Swaps in iron helmet, chestplate and boots and chain leggings wherever they beat the kit piece.' : 'Swaps in crafted iron armor wherever it beats the kit piece.';
    return `<button type="button" class="ar-switch" role="switch" aria-checked="${!!s.fill}" data-act="fill" data-i="${i}" data-fk="${i}:fill" title="${tip}"><span class="ar-switch-track" aria-hidden="true"><span></span></span>${label}</button>`;
  }
  function pieceSlot(s, i, slot, p) {
    const label = p ? `${SLOT_NAME[slot]}: ${itemName(p, slot)}${p.prot ? `, Protection ${ROM[p.prot]}` : ''}` : `${SLOT_NAME[slot]}: empty`;
    let html;
    if (!p) html = MCEngine.makeSlotHtml(null, null, slot);
    else {
      const pts = C.BASE_ARMOUR[`${p.mat}_${slot}`] || 0, epf = C.protectionEpf(p.prot);
      const lines = [...(p.prot ? [{ text: `Protection ${ROM[p.prot]}`, cls: 'c-grey' }] : []), ...(p.extra || []).map(t => ({ text: esc(t), cls: 'c-grey' })),
        ...(p.tag ? [{ text: p.tag, cls: 'c-dgrey' }] : []), { text: ' ' }, { text: `${pts} armor ${pts === 1 ? 'point' : 'points'}${epf ? `, ${epf} EPF` : ''}`, cls: 'c-grey' }, { text: 'Click to change', cls: 'c-yellow' }];
      const enchanted = p.prot > 0 || (p.extra || []).length > 0;
      const art = pieceArt(p, slot);
      html = MCEngine.makeSlotHtml({ id: p.art ? null : `${p.mat === 'head' ? 'player_head' : `${p.mat}_${slot}`}`, customImg: p.art || null, name: `<span class="${enchanted ? 'c-aqua' : 'c-white'}">${esc(itemName(p, slot))}</span>`, rarity: 'common', lines, enchanted },
        art, null, isHeadArt(art) ? { cls: 'mc-head' } : undefined);
    }
    return `<button type="button" class="ar-slotbtn" data-act="edit" data-i="${i}" data-slot="${slot}" data-fk="${i}:${slot}" aria-label="${esc(label)}. Change" aria-haspopup="dialog">${html}</button>`;
  }
  function weaponSlot(i, r) {
    const w = r.hit, from = multi() ? `Set ${'AB'[owner(i)]}'s weapon` : '';
    if (!w) {
      return `<button type="button" class="ar-slotbtn" data-act="edit" data-i="${i}" data-slot="hit" data-fk="${i}:hit" aria-label="Hit by: no weapon${from ? ` (${from})` : ''}. Choose one" aria-haspopup="dialog" title="No weapon. Click to choose one">${MCEngine.makeSlotHtml(null, null, null, { cls: 'ar-noweapon' })}</button>`;
    }
    const name = weaponName(w) + (w.sharp ? `, Sharpness ${ROM[w.sharp]}` : '');
    const lines = [...(w.sharp ? [{ text: `Sharpness ${ROM[w.sharp]}`, cls: 'c-grey' }] : []), { text: ' ' },
      { text: `${fmt(r.dmg.normal, 2)} damage a hit, ${fmt(r.dmg.crit, 2)} on a crit`, cls: 'c-grey' }, ...(from ? [{ text: from, cls: 'c-dgrey' }] : []), { text: 'Click to change', cls: 'c-yellow' }];
    const html = MCEngine.makeSlotHtml({ id: `${w.mat}_${w.kind}`, name: `<span class="${w.sharp ? 'c-aqua' : 'c-white'}">${weaponName(w)}</span>`, rarity: 'common', lines, enchanted: w.sharp > 0 },
      weaponArt(w));
    return `<button type="button" class="ar-slotbtn" data-act="edit" data-i="${i}" data-slot="hit" data-fk="${i}:hit" aria-label="Hit by ${esc(name)}${from ? ` (${from})` : ''}. Change" aria-haspopup="dialog">${html}</button>`;
  }

  function setHtml(s, i, r) {
    const pct = r.P.percent, col = tierColour(pct), letter = 'AB'[i];
    const varies = r.fewest !== r.most;
    return `<article class="ar-set" data-i="${i}" aria-label="${multi() ? `Set ${letter}: ` : ''}${esc(s.name)}">
      <div class="ar-set-bar">
        ${multi() ? `<span class="ar-letter" aria-hidden="true">${letter}</span>` : ''}
        <div class="ar-src">${srcIcon(s, r)}<div class="ar-src-txt"><b>${esc(s.name)}</b><span>${srcLine(s)}</span></div></div>
        <div class="ar-acts">
          ${fillSwitch(s, i)}
          <button type="button" class="ar-btn" data-act="presets" data-i="${i}" data-fk="${i}:presets" aria-haspopup="dialog">Presets ${SVG.chev}</button>
          <button type="button" class="ar-btn" data-act="save" data-i="${i}" data-fk="${i}:save" aria-haspopup="dialog">${SVG.save}Save</button>
          ${i ? `<button type="button" class="ar-icon-btn" data-act="remove" data-i="${i}" data-fk="${i}:remove" aria-label="Remove set B" title="Remove set B">${SVG.x}</button>` : ''}
        </div>
      </div>
      <div class="ar-set-body">
        <div class="ar-gear mc-container">
          ${SLOTS.map(slot => pieceSlot(s, i, slot, r.w[slot])).join('')}
          <div class="ar-hitby"><span class="ar-gear-label mc-title">Hit by</span>${weaponSlot(i, r)}${multi() ? `<span class="ar-hitby-from">Set ${'AB'[owner(i)]}'s weapon</span>` : ''}</div>
        </div>
        <div class="ar-read">
          <div class="ar-score">
            <div class="ar-score-top"><span class="ar-k">Damage blocked</span><b class="ar-score-n" style="color:${col}">${pct.toFixed(1)}%</b></div>
            <div class="ar-meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct.toFixed(1)}" aria-label="Blocks ${pct.toFixed(1)}% of melee damage"><i style="width:${pct.toFixed(1)}%;background:${col}"></i></div>
            <p class="ar-score-sub">${r.P.points} armor ${r.P.points === 1 ? 'point' : 'points'} · ${r.P.epf} Protection EPF</p>
          </div>
          <div class="ar-hud${r.hit ? '' : ' no-weapon'}" role="img" aria-label="${r.P.points} of 20 armor points. ${s.hearts} hearts${r.hit ? `; one hit takes ${fmt(r.per / 2)}` : ''}.">
            <div class="ar-row ar-armor">${armourRow(r.P.points)}</div>
            <div class="ar-hearts">${heartRows(r.hp, r.per)}</div>
            ${r.hit ? '<span class="ar-hud-note">White hearts: one hit</span>' : ''}
          </div>
          <div class="ar-hits${r.hit ? '' : ' no-weapon'}">
            ${r.hit ? `<div class="ar-hits-main"><b class="ar-hits-n">${r.hits}</b><span>${r.hits === 1 ? 'hit' : 'hits'} to kill</span></div>` : `<div class="ar-hits-main ar-hits-empty"><button type="button" class="ar-linkbtn" data-act="edit" data-i="${i}" data-slot="hit" data-fk="${i}:hit-cta" aria-haspopup="dialog">Select a weapon to see damage</button></div>`}
            <div class="ar-hp" role="group" aria-label="Health">
              <button type="button" class="ar-step" data-act="hp" data-d="-1" data-i="${i}" data-fk="${i}:hp-" aria-label="One heart less" ${s.hearts <= 1 ? 'disabled' : ''}>${SVG.minus}</button>
              <output class="ar-hp-n" aria-live="off">${s.hearts}${heartIcon}</output>
              <button type="button" class="ar-step" data-act="hp" data-d="1" data-i="${i}" data-fk="${i}:hp+" aria-label="One heart more" ${s.hearts >= 40 ? 'disabled' : ''}>${SVG.plus}</button>
            </div>
            ${r.hit ? `<p class="ar-hits-sub"><b>${hearts(r.per)}</b> a hit (crit ${hearts(r.crit)})${varies ? ` · ${r.fewest} to ${r.most} hits` : ''}</p>` : ''}
          </div>
        </div>
      </div>
    </article>`;
  }

  function verdictHtml(R) {
    const [a, b] = R, d = b.P.percent - a.P.percent, armed = a.hit && b.hit, dh = armed ? b.hits - a.hits : 0;
    let t;
    if (!armed) {
      t = Math.abs(d) < 0.05 ? 'Both sets block the same.' : `<b>Set ${d > 0 ? 'B' : 'A'}</b> blocks ${fmt(Math.max(a.P.percent, b.P.percent))}% of each hit to set ${d > 0 ? 'A' : 'B'}'s ${fmt(Math.min(a.P.percent, b.P.percent))}%.`;
      return `<p class="ar-verdict">${t} <span>Give both sets a weapon to see who wins the fight.</span></p>`;
    }
    if (Math.abs(d) < 0.05 && !dh) t = 'Both sets protect the same.';
    else {
      const win = d > 0.05 || (Math.abs(d) <= 0.05 && dh > 0) ? 'B' : 'A';
      const hh = win === 'B' ? dh : -dh;
      const pw = (win === 'B' ? b : a).P.percent, pl = (win === 'B' ? a : b).P.percent;
      t = `<b>Set ${win}</b> blocks ${fmt(pw)}% of each hit to set ${win === 'B' ? 'A' : 'B'}'s ${fmt(pl)}%` + (hh > 0 ? `, and takes ${hh} more ${hh === 1 ? 'hit' : 'hits'} to kill.` : hh < 0 ? `, but dies ${-hh} ${hh === -1 ? 'hit' : 'hits'} sooner to its weapon.` : ', for the same number of hits to kill.');
    }
    return `<p class="ar-verdict">${t}</p>`;
  }

  // The game blinks the hearts a hit just took: only a set whose hit changed blinks.
  let lastHit = [];
  function render() {
    const board = $('#ar-board'), R = sets.map((s, i) => calc(s, hitFor(i)));
    const hurt = R.map((r, i) => lastHit[i] !== undefined && Math.abs(lastHit[i] - r.per) > 1e-9);
    lastHit = R.map(r => r.per);
    board.classList.toggle('compare', multi());
    board.innerHTML = sets.map((s, i) => setHtml(s, i, R[i])).join('') + (multi() ? verdictHtml(R) : '');
    hurt.forEach((h, i) => { if (h) board.querySelectorAll('.ar-set')[i]?.querySelector('.ar-hud')?.classList.add('hurt'); });
    $('#ar-compare').hidden = multi();
    store.set(BOARD_KEY, sets);
  }

  /* ================= popovers (item editor, presets, save) ================= */
  const pop = document.createElement('div');
  pop.className = 'ar-pop';
  pop.setAttribute('role', 'dialog');
  pop.hidden = true;
  document.body.appendChild(pop);
  let popState = null;   // { kind: 'edit' | 'presets' | 'save', i, slot?, anchorKey }

  const choice = (on, act, attrs, art, label, head) => `<button type="button" class="ar-choice${on ? ' on' : ''}" data-act="${act}" ${attrs} aria-pressed="${on}"><span class="ar-mini${head ? ' mc-head' : ''}">${art ? `<img src="${art}" alt="">` : ''}</span><span>${label}</span></button>`;
  const seg = (cur, act, max, disabled) => `<div class="ar-seg" role="group">${Array.from({ length: max + 1 }, (_, n) =>
    `<button type="button" class="${n === cur ? 'on' : ''}" data-act="${act}" data-v="${n}" data-fk="pop:${act}${n}" aria-pressed="${n === cur}" ${disabled ? 'disabled' : ''}>${n ? ROM[n] : 'None'}</button>`).join('')}</div>`;
  const head = (title) => `<div class="ar-pop-head"><b>${title}</b><button type="button" class="ar-icon-btn" data-act="close" aria-label="Close">${SVG.x}</button></div>`;

  function editHtml() {
    const s = sets[popState.i], slot = popState.slot;
    if (slot === 'hit') {
      const w = hitFor(popState.i), d = w && C.hitDamage(`${w.mat}_${w.kind}`, w.sharp);
      const row = kind => W_MATS.map(m => choice(!!w && w.mat === m && w.kind === kind, 'weapon', `data-mat="${m}" data-kind="${kind}" data-fk="pop:${m}${kind}"`, `img/blitz/items/${m}_${kind}.png`, W_LABEL[m])).join('');
      const note = multi() ? `Set ${'AB'[owner(popState.i)]}'s weapon, hitting set ${'AB'[popState.i]}.` : 'The weapon hitting this armor.';
      return `${head('Hit by')}<p class="ar-pop-note">${note}</p>
        <div class="ar-choices">${choice(!w, 'weapon', 'data-mat="" data-fk="pop:noweapon"', '', 'No weapon')}</div>
        <div class="ar-opt">Sword</div><div class="ar-choices">${row('sword')}</div>
        <div class="ar-opt">Axe</div><div class="ar-choices">${row('axe')}</div>
        <div class="ar-opt">Sharpness</div>${seg(w ? w.sharp : 0, 'sharp', 5, !w)}
        <p class="ar-pop-foot">${w ? `${fmt(d.normal, 2)} damage a hit (${fmt(d.normal / 2, 2)} hearts), ${fmt(d.crit, 2)} on a crit.` : 'No weapon picked.'}</p>`;
    }
    const p = s.base[slot] && !(s.fill && !s.edited && FREE[s.src?.type]) ? s.base[slot] : worn(s)[slot];
    const mats = [...MATS, ...(slot === 'helmet' ? ['head'] : [])];
    const pts = p ? C.BASE_ARMOUR[`${p.mat}_${slot}`] || 0 : 0, epf = p ? C.protectionEpf(p.prot) : 0;
    const keepArt = p && p.art && (p.mat === 'head' || p.mat === 'leather') ? p.art : null;
    return `${head(SLOT_NAME[slot])}
      <div class="ar-opt">Material</div>
      <div class="ar-choices">${choice(!p, 'mat', 'data-v="" data-fk="pop:mat-none"', '', 'None')}${mats.map(m => choice(p && p.mat === m, 'mat', `data-v="${m}" data-fk="pop:mat-${m}"`,
        p && p.mat === m && keepArt ? keepArt : m === 'head' ? 'img/blitz/items/player_head.png' : `img/blitz/items/${m}_${slot}.png`, MAT_LABEL[m], m === 'head')).join('')}</div>
      <div class="ar-opt">Protection</div>${seg(p ? p.prot : 0, 'prot', 5, !p)}
      <p class="ar-pop-foot">${p ? `${pts} armor ${pts === 1 ? 'point' : 'points'}${epf ? `, ${epf} EPF` : ''}.${(p.extra || []).length ? ` Also ${esc(p.extra.join(', '))}, which ${p.extra.length > 1 ? 'do' : 'does'} nothing against melee.` : ''}` : 'Empty slot.'}</p>`;
  }

  function presetsHtml() {
    const tabs = [['basic', 'Basics'], ['blitz', 'Blitz kits'], ['mw', 'Mega Walls'], ['saved', `Saved${saved.length ? ` (${saved.length})` : ''}`]];
    const tab = tabs.some(t => t[0] === prefs.tab) ? prefs.tab : 'blitz';
    let body = '';
    if (tab === 'basic') {
      body = `<div class="ar-choices ar-basics">${BASICS.map(([label, mat, prot], n) => choice(false, 'load-basic', `data-n="${n}" data-fk="pop:basic${n}"`, mat ? `img/blitz/items/${mat}_chestplate.png` : '', label)).join('')}</div>`;
    } else if (tab === 'blitz') {
      const lv = Math.min(10, Math.max(0, prefs.lv | 0));
      body = `<div class="ar-lvls" role="group" aria-label="Kit level">${Array.from({ length: 11 }, (_, n) =>
        `<button type="button" class="${n === lv ? 'on' : ''}" data-act="lv" data-v="${n}" data-fk="pop:lv${n}" aria-pressed="${n === lv}">${n === 10 ? '<img src="img/blitz/star_texture.png" alt="Prestige II"><img src="img/blitz/star_texture.png" alt="">' : ROM[n + 1]}</button>`).join('')}</div>
        <div class="ar-grid mc-container">${KITS.map(k => {
          const lvl = window.KIT_DATABASE[k][lv] || { armour: {} }, pct = C.protectionPercent(lvl.armour).percent;
          const pieces = SLOTS.map(s => lvl.armour[s]?.name).filter(Boolean);
          const it = { id: KIT_ICON[k][0] === '/' ? null : KIT_ICON[k], customImg: KIT_ICON[k][0] === '/' ? kitIcon(k) : null, name: `<span class="c-green">${esc(k)} ${lvLabel(lv)}</span>`, rarity: 'common',
            lines: [...(pieces.length ? pieces.map(t => ({ text: esc(t), cls: 'c-grey' })) : [{ text: 'No armor', cls: 'c-grey' }]), { text: ' ' }, { text: `Blocks ${pct.toFixed(1)}%`, cls: 'c-yellow' }] };
          return `<button type="button" class="ar-kitbtn" data-act="load-blitz" data-kit="${esc(k)}" data-fk="pop:kit-${esc(k)}" aria-label="${esc(k)} ${lvLabel(lv)}">${MCEngine.makeSlotHtml(it, kitIcon(k), null, isHeadArt(kitIcon(k)) ? { cls: 'mc-head' } : undefined)}</button>`;
        }).join('')}</div>
        <label class="ar-check"><input type="checkbox" data-act="loot-pref" ${prefs.loot ? 'checked' : ''}> Start with Max Blitz Loot on</label>`;
    } else if (tab === 'mw') {
      body = `<div class="ar-grid mc-container">${MW_CLASSES.map(c => {
          const a = mwArmour(c), pieces = SLOTS.map(s => a[s] && itemName(a[s], s) + (a[s].prot ? ` (Protection ${ROM[a[s].prot]})` : '')).filter(Boolean);
          const it = { customImg: mwIcon(c), name: `<span class="c-gold">${esc(c)}</span>`, rarity: 'common', lines: [...(pieces.length ? pieces.map(t => ({ text: esc(t), cls: 'c-grey' })) : [{ text: 'No kit armor', cls: 'c-grey' }]), { text: ' ' }, { text: 'Plus crafted iron where it helps', cls: 'c-dgrey' }] };
          return `<button type="button" class="ar-kitbtn" data-act="load-mw" data-cls="${c}" data-fk="pop:mw-${c}" aria-label="${c}">${MCEngine.makeSlotHtml(it, mwIcon(c))}</button>`;
        }).join('')}</div>
        <label class="ar-check"><input type="checkbox" data-act="prestige-pref" ${prefs.prestige ? 'checked' : ''}> Prestiged (22 hearts instead of 20)</label>
        <p class="ar-pop-note">Each class's Kit V armor, with Max iron armor on.</p>`;
    } else {
      body = saved.length ? `<ul class="ar-saved">${saved.map(x => {
        const r = calc({ ...x.set, fill: false, edited: false, src: { type: 'saved' } }, null);
        return `<li><button type="button" class="ar-saved-load" data-act="load-saved" data-id="${esc(x.id)}" data-fk="pop:sv-${esc(x.id)}">
          <span class="ar-saved-ic">${SLOTS.map(s => r.w[s] ? `<img src="${pieceArt(r.w[s], s)}" alt="">` : '<i></i>').join('')}</span>
          <b>${esc(x.name)}</b><span class="ar-saved-pct" style="color:${tierColour(r.P.percent)}">${r.P.percent.toFixed(1)}%</span></button>
          <button type="button" class="ar-icon-btn" data-act="del-saved" data-id="${esc(x.id)}" data-fk="pop:del-${esc(x.id)}" aria-label="Delete ${esc(x.name)}" title="Delete">${SVG.trash}</button></li>`;
      }).join('')}</ul><p class="ar-pop-note">Saved in this browser only.</p>`
        : '<p class="ar-empty">Nothing saved yet. Press Save on a set to keep it here. Saved sets stay in this browser.</p>';
    }
    return `${head(multi() ? `Load into set ${'AB'[popState.i]}` : 'Load a set')}
      <div class="ar-tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-act="tab" data-v="${k}" data-fk="pop:tab-${k}">${l}</button>`).join('')}</div>
      <div class="ar-tabpanel" role="tabpanel">${body}</div>`;
  }

  function saveHtml() {
    const s = sets[popState.i];
    return `${head('Save this set')}<form class="ar-save" data-act="save-form">
      <label for="ar-save-name">Name</label>
      <div class="ar-save-row"><input id="ar-save-name" maxlength="40" value="${esc(s.name)}" autocomplete="off" required>
      <button type="submit" class="ar-btn ar-btn-primary">Save</button></div>
      <p class="ar-pop-note">Saved in this browser. Find it under Presets, Saved.</p></form>`;
  }

  function fillPop() {
    pop.className = `ar-pop ar-pop-${popState.kind}`;
    pop.setAttribute('aria-label', popState.kind === 'edit' ? 'Change item' : popState.kind === 'presets' ? 'Load a set' : 'Save this set');
    pop.innerHTML = popState.kind === 'edit' ? editHtml() : popState.kind === 'presets' ? presetsHtml() : saveHtml();
  }
  function placePop(anchor) {
    const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, vw = document.documentElement.clientWidth;
    let left = r.left + scrollX, top = r.bottom + scrollY + 8;
    if (popState.kind === 'edit') { left = r.right + scrollX + 10; top = r.top + scrollY - 8; }
    if (left + pw > scrollX + vw - 12) left = popState.kind === 'edit' && r.left - pw - 10 > 12 ? r.left + scrollX - pw - 10 : scrollX + vw - pw - 12;
    if (popState.kind === 'edit' && top + ph > scrollY + innerHeight - 12) top = Math.max(scrollY + 12, scrollY + innerHeight - ph - 12);
    pop.style.left = Math.max(scrollX + 12, left) + 'px';
    pop.style.top = top + 'px';
  }
  function openPop(state, anchor) {
    MCEngine.hideTooltip();
    popState = { ...state, anchorKey: anchor.dataset.fk };
    fillPop();
    pop.hidden = false;
    placePop(anchor);
    (pop.querySelector('input') || pop.querySelector('.ar-choice.on, .ar-seg .on') || pop.querySelector('[aria-selected="true"]') || pop.querySelector('button:not([data-act="close"])') || pop).focus({ preventScroll: true });
  }
  function closePop(refocus = true) {
    if (!popState) return;
    const key = popState.anchorKey;
    popState = null;
    pop.hidden = true;
    MCEngine.hideTooltip();
    if (refocus) document.querySelector(`[data-fk="${key}"]`)?.focus({ preventScroll: true });
  }

  /* After a change: redraw the board (and the open popover), keeping keyboard focus on the same control. */
  function update() {
    const fk = document.activeElement?.dataset?.fk;
    render();
    if (popState) fillPop();
    if (fk) document.querySelector(`[data-fk="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true });
  }

  // Any edit turns a preset's derived armour (Max Blitz Loot / Max iron) into the set's own pieces.
  function touch(s) {
    if (s.fill && FREE[s.src?.type]) { s.base = worn(s); s.fill = false; }
    if (!s.src || s.src.type === 'basic') s.name = 'Custom set';
    s.edited = true;
  }

  let toastT = 0;
  function toast(msg) {
    let t = $('.ar-toast');
    if (!t) { t = document.createElement('div'); t.className = 'ar-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ================= actions ================= */
  const savePrefs = () => store.set(PREF_KEY, prefs);
  // Kits bring their own weapon; a basic set keeps whatever the set was holding.
  function load(i, set) { sets[i] = { ...set, weapon: 'weapon' in set ? set.weapon : sets[i]?.weapon ?? null }; closePop(); update(); }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el) { if (popState && !pop.contains(e.target)) closePop(false); return; }
    const act = el.dataset.act, inPop = pop.contains(el);
    if (inPop && !popState) return;
    const i = inPop ? popState.i : +el.dataset.i, s = sets[i];
    if (!inPop && popState && !['edit', 'presets', 'save'].includes(act)) closePop(false);
    switch (act) {
      case 'edit': case 'presets': case 'save': {
        const same = popState && popState.kind === act && popState.i === i && (act !== 'edit' || popState.slot === el.dataset.slot);
        if (same) return closePop();
        return openPop({ kind: act, i, slot: el.dataset.slot }, el);
      }
      case 'close': return closePop();
      case 'remove': sets.splice(1); return update();
      case 'fill': s.fill = !s.fill; return update();
      case 'hp': s.hearts = Math.max(1, Math.min(40, s.hearts + +el.dataset.d)); return update();
      case 'mat': {
        const slot = popState.slot, m = el.dataset.v, cur = worn(s)[slot];
        touch(s);
        if (!m) s.base[slot] = null;
        else if (!cur || cur.mat !== m) s.base[slot] = { mat: m, prot: cur ? cur.prot : 0 };
        return update();
      }
      case 'prot': { touch(s); const slot = popState.slot; if (s.base[slot]) s.base[slot] = { ...s.base[slot], prot: +el.dataset.v }; return update(); }
      case 'weapon': { const o = sets[owner(i)]; o.weapon = el.dataset.mat ? { mat: el.dataset.mat, kind: el.dataset.kind, sharp: o.weapon ? o.weapon.sharp : 0 } : null; return update(); }
      case 'sharp': { const o = sets[owner(i)]; if (o.weapon) o.weapon = { ...o.weapon, sharp: +el.dataset.v }; return update(); }
      case 'tab': prefs.tab = el.dataset.v; savePrefs(); fillPop(); return pop.querySelector(`[data-fk="pop:tab-${el.dataset.v}"]`)?.focus();
      case 'lv': prefs.lv = +el.dataset.v; savePrefs(); fillPop(); return pop.querySelector(`[data-fk="pop:lv${el.dataset.v}"]`)?.focus();
      case 'load-basic': return load(i, presetSet('basic', +el.dataset.n));
      case 'load-blitz': return load(i, presetSet('blitz', el.dataset.kit, Math.min(10, prefs.lv | 0)));
      case 'load-mw': return load(i, presetSet('mw', el.dataset.cls, prefs.prestige));
      case 'load-saved': {
        const x = saved.find(v => v.id === el.dataset.id);
        if (x) load(i, { ...JSON.parse(JSON.stringify(x.set)), name: x.name, src: { type: 'saved' }, fill: false, edited: false, weapon: x.set.weapon ?? x.set.hit ?? null });
        return;
      }
      case 'del-saved': {
        const x = saved.find(v => v.id === el.dataset.id);
        saved = saved.filter(v => v.id !== el.dataset.id); store.set(SAVED_KEY, saved);
        fillPop(); pop.querySelector('.ar-saved-load, [data-act="tab"]')?.focus();
        return x && toast(`Deleted ${x.name}`);
      }
    }
  });
  document.addEventListener('change', e => {
    const a = e.target.dataset?.act;
    if (a === 'loot-pref') { prefs.loot = e.target.checked; savePrefs(); }
    if (a === 'prestige-pref') { prefs.prestige = e.target.checked; savePrefs(); }
  });
  document.addEventListener('submit', e => {
    if (!e.target.matches('.ar-save')) return;
    e.preventDefault();
    const s = sets[popState.i], name = $('#ar-save-name').value.trim().slice(0, 40) || s.name;
    saved = [{ id: Date.now().toString(36), name, set: { name, base: worn(s), weapon: s.weapon ?? null, hearts: s.hearts }, at: Date.now() },
      ...saved.filter(v => v.name !== name)].slice(0, 40);
    store.set(SAVED_KEY, saved);
    s.name = name;
    closePop(); update(); toast(`Saved ${name}`);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && popState) { e.preventDefault(); closePop(); } });
  // Keep an open popover next to its control when the window changes size (a phone keyboard opening, rotating).
  window.addEventListener('resize', () => {
    if (!popState) return;
    const a = document.querySelector(`[data-fk="${popState.anchorKey}"]`);
    if (a) placePop(a); else closePop(false);
  });

  $('#ar-compare').addEventListener('click', () => {
    sets[1] = JSON.parse(JSON.stringify(sets[0]));
    update();
    document.querySelector('[data-fk="1:presets"]')?.focus({ preventScroll: true });
  });

  /* ================= start: link (?kit=&lv=&loot=1 or ?mw=&p=1), else the last board, else full diamond ================= */
  const q = new URLSearchParams(location.search);
  const kit = q.get('kit') && KITS.find(k => k.toLowerCase().replace(/\s+/g, '') === q.get('kit').toLowerCase().replace(/[\s-]+/g, ''));
  const cls = q.get('mw') && MW_CLASSES.find(c => c.toLowerCase() === q.get('mw').toLowerCase());
  const valid = s => s && s.base && typeof s.hearts === 'number' && SLOTS.every(k => k in s.base);
  if (kit) {
    const lv = Math.min(10, Math.max(0, (parseInt(q.get('lv'), 10) || 10) - 1));
    sets = [{ ...presetSet('blitz', kit, lv), fill: q.get('loot') === '1' }];
  } else if (cls) {
    sets = [presetSet('mw', cls, q.get('p') === '1')];
  } else {
    const b = store.get(BOARD_KEY, null);
    sets = Array.isArray(b) && b.length && b.every(valid) ? b.slice(0, 2) : [fresh()];
    // boards saved before sets carried their own weapon stored the weapon hitting them as `hit`
    sets.forEach(x => { if (!('weapon' in x)) x.weapon = x.hit || null; delete x.hit; });
  }
  if (kit || cls) history.replaceState(null, '', location.pathname);
  render();
})();
