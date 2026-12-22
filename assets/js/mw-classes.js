/* mw-classes.js: static Mega Walls data (prestige rules, tag colours, class kit info, API field map).
   Edit freely. Anything left '' shows as "Not added yet" in the UI. */

/* Prestige costs: `coins` is the price of that prestige, `cp` the class points you need to reach it. */
const MW_PRESTIGE = [null,
  { coins: 250000,  cp: 250,  perk: '+2 Hearts Permanently.' },
  { coins: 500000,  cp: 500,  perk: 'Skill Aura (pick a particle effect) and 4x coins from Warcries.' },
  { coins: 500000,  cp: 1000, perk: 'Prestige 3 skin for the class and the Class Points Showcase setting.' },
  { coins: 750000,  cp: 2000, perk: '+1 base coin from all sources. Class Tag colours unlocked with class points.' },
  { coins: 1000000, cp: 5000, perk: '+2 base coins from all sources, +1 Ender Chest row and the Master Skin.' }
];

/* Bonus base coins from prestiges: every Prestige IV class adds 1, and Prestige V adds 2 more on top (3 in all). */
const MW_BASE_COINS = { 4: 1, 5: 3 };
const mwBaseCoins = p => MW_BASE_COINS[Math.min(5, p || 0)] || 0;

/* Class tag colours (Prestige IV+). [name, class points, swatch hex, Minecraft colour name]. The API stores the pick as
   classes.<class>.prestige_tag.type (e.g. "GOLD"); an empty prestige_tag means the best colour the class points unlock
   (the Mega Walls Enhancements mod reads it the same way). The Chroma and Custom type names are a guess. */
const MW_TAGS = [
  ['Default', 0, '#aaaaaa', 'GRAY'], ['Dark Gray', 2000, '#555555', 'DARK_GRAY'], ['White', 2000, '#ffffff', 'WHITE'], ['Gold', 2000, '#ffaa00', 'GOLD'],
  ['Green', 4000, '#55ff55', 'GREEN'], ['Aqua', 6000, '#55ffff', 'AQUA'], ['Light Purple', 8000, '#ff55ff', 'LIGHT_PURPLE'], ['Red', 10000, '#ff5555', 'RED'],
  ['Blue', 12000, '#5555ff', 'BLUE'], ['Yellow', 14000, '#ffff55', 'YELLOW'], ['Dark Green', 16000, '#00aa00', 'DARK_GREEN'], ['Dark Aqua', 18000, '#00aaaa', 'DARK_AQUA'],
  ['Dark Blue', 20000, '#0000aa', 'DARK_BLUE'], ['Dark Purple', 25000, '#aa00aa', 'DARK_PURPLE'], ['Dark Red', 30000, '#aa0000', 'DARK_RED'], ['Black', 40000, '#000000', 'BLACK'],
  ['Chroma', 50000, 'chroma', 'CHROMA'], ['Custom', 100000, 'custom', 'CUSTOM']
];
/* The tag text the game shows for each class, e.g. [PHX]. */
const MW_TAG_ABBR = {
  Angel: 'ANG', Arcanist: 'ARC', Assassin: 'ASN', Automaton: 'ATN', Blaze: 'BLA', Cow: 'COW', Creeper: 'CRE', Dragon: 'DRG',
  Dreadlord: 'DRE', Enderman: 'END', Golem: 'GOL', Herobrine: 'HBR', Hunter: 'HUN', Moleman: 'MOL', Phoenix: 'PHX', Pigman: 'PIG',
  Pirate: 'PIR', Renegade: 'REN', Shaman: 'SHA', Shark: 'SRK', Sheep: 'SHP', Skeleton: 'SKE', Snowman: 'SNO', Spider: 'SPI',
  Squid: 'SQU', Werewolf: 'WER', Zombie: 'ZOM'
};

/* Where the upgrade levels / prestige / class points live in the Walls3 API object.
   The loader tries each key on classes.<class> and also as <class>_<key> / <key>_<class> on the flat object.
   Open the page with ?debug to see the real keys and adjust these lists. */
const MW_FIELDS = {
  prestige: ['prestige', 'prestige_level'],
  classPoints: ['class_points'],
  enderchest: ['enderchest_rows'],
  /* Upgrade levels are classes.<class>.skill_level_<letter> (d = Kit, a = Ability, b = Passive 1, c = Passive 2,
     g = Gathering). Kit and Ability go to V (5), the rest to III (3): a fully upgraded class is exactly 5/5/3/3/3.
     A missing key on a class that has others means the base level (I). Angel and Dragon have no classes.* entry at
     all; any class at Prestige I+ has max upgrades (prestiging requires them), so megawalls.js fills those in.
     (The flat <class>_<letter>_infused keys are something else and are not upgrade levels.) */
  slots: {
    kit:     { label: 'Kit',       max: 5, keys: ['skill_level_d'] },
    ability: { label: 'Ability',   max: 5, keys: ['skill_level_a'] },
    p1:      { label: 'Passive 1', max: 3, keys: ['skill_level_b'] },
    p2:      { label: 'Passive 2', max: 3, keys: ['skill_level_c'] },
    gt:      { label: 'Gathering', max: 3, keys: ['skill_level_g'] }
  }
};

/* Upgrade prices, for tiers II up to the max (Kit and Ability go to V, the passives and Gathering to III).
   coins[i] = price of tier i + 2. need[i] = [Finals/Final assists, wins] on that class (mythic only).
   Mythic max tiers can be bought with Mythic Favor instead of coins and stats: one favor per upgrade still to buy
   (mf = the full count, from tier I). Default classes (Cow, Hunter, Shark; free to play) are cheaper.
   Source: "The Complete Mega Walls Guide" on hypixel.net. Edit here if Hypixel changes them. */
const MW_UPGRADES = {
  default: { kit: { coins: [200, 600, 2000, 5000] }, ability: { coins: [500, 1000, 2000, 3000] }, passive: { coins: [1000, 3500] } },
  regular: { kit: { coins: [500, 2000, 7000, 15000] }, ability: { coins: [1000, 2000, 4000, 7500] }, passive: { coins: [2000, 5000] } },
  mythic: {
    kit:     { coins: [200, 600, 2000, 5000], need: [[10, 1], [25, 5], [75, 10], [250, 25]], mf: 4 },
    ability: { coins: [500, 1000, 2000, 3000], need: [[10, 1], [40, 10], [100, 20], [175, 40]], mf: 4 },
    passive: { coins: [1000, 3500], need: [[50, 7], [200, 30]], mf: 2 }
  }
};

/* Class kit info.
   type: Default (free starter classes) | Regular | Mythic.
   ability / p1 / p2 / gt: Skill, Passive I, Passive II and Gathering names ('' shows "Not added yet").
   energy: [per melee hit, per bow shot].
   kit: the Kit V items in hotbar order, each [item, name, count, enchantments]. item is a texture id (megawalls.js
   KIT_ART maps the potions and salmon; anything else is img/blitz/items/<item>.png).
   Sources: "The Complete Mega Walls Guide" (hypixel.net), and the June 2024 Mega Walls patch for Dragon and Sheep
   energy, the Shark helmet and Skeleton's Power III bow. Angel, Dragon and Sheep kits aren't covered there yet. */
const UX = 'Unbreaking X';
const MW_KIT = {
  Angel:     { type: 'Mythic',  ability: 'Divine Intervention', p1: 'Halo', p2: 'Retribution', gt: 'Leniency', energy: [12, 12], kit: [] },
  Arcanist:  { type: 'Regular', ability: 'Arcane Beam', p1: 'Tempest', p2: 'Arcane Explosion', gt: 'Arcane Mining', energy: [34, 34],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Blast Protection II, Protection II`]] },
  Assassin:  { type: 'Mythic',  ability: 'Shadow Cloak', p1: 'Shadow Step', p2: 'Master Alchemist', gt: 'Arrow Catch', energy: [10, 10],
    kit: [['diamond_sword', 'Diamond Sword', 1, `${UX}, Sharpness I`], ['bow', 'Bow'], ['potion_regen', 'Potion of Regen III & Speed II (0:06)', 5], ['cooked_beef', 'Steak', 3], ['iron_boots', 'Iron Boots', 1, `${UX}, Projectile Protection II, Feather Falling II`]] },
  Automaton: { type: 'Mythic',  ability: 'EMP', p1: 'Power Storage', p2: 'Calculus', gt: 'Consumption', energy: [4, 4],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 6.5❤', 3], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Protection II`], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection II`]] },
  Blaze:     { type: 'Regular', ability: 'Immolating Burst', p1: 'Call of the Blazes', p2: 'Melting Core', gt: 'Fossil Fuels', energy: [8, 4],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow', 1, 'Power II'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['arrow', 'Arrow', 64], ['arrow', 'Arrow', 64], ['cooked_beef', 'Steak', 3], ['iron_leggings', 'Iron Leggings', 1, `${UX}, Protection III, Fire Protection II, Projectile Protection II`]] },
  Cow:       { type: 'Default', ability: 'Soothing Moo', p1: 'Bucket Barrier', p2: 'Refreshing Sip', gt: 'Ultra Pasteurized', energy: [20, 20],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 10❤', 1], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['milk_bucket', 'Milk Bucket', 3], ['bread', 'Bread', 6], ['diamond_chestplate', 'Diamond Chestplate', 1, `${UX}, Protection I`]] },
  Creeper:   { type: 'Regular', ability: 'Detonate', p1: 'Fission Heart', p2: 'Willpower', gt: 'TNT Mining', energy: [30, 20],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['tnt', 'TNT', 5], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Blast Protection V, Protection II`]] },
  Dragon:    { type: 'Mythic',  ability: 'Scorching Breath', p1: 'Hellfire', p2: 'Frenzied Flames', gt: 'Dwarven Gold', energy: [12, 8], kit: [] },
  Dreadlord: { type: 'Regular', ability: 'Shadow Burst', p1: 'Soul Eater', p2: 'Soul Siphon', gt: 'Dark Matter', energy: [10, 10],
    kit: [['diamond_sword', 'Diamond Sword', 1, `${UX}, Smite I`], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_helmet', 'Diamond Helmet', 1, `${UX}, Fire Protection I, Blast Protection II`]] },
  Enderman:  { type: 'Regular', ability: 'Teleport', p1: 'Ender Heart', p2: 'Soul Charge', gt: 'Enderblocks', energy: [20, 20],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection I`]] },
  Golem:     { type: 'Regular', ability: 'Iron Punch', p1: 'Iron Heart', p2: 'Iron Constitution', gt: 'Momentum', energy: [10, 10],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_regen', 'Potion of Regen III (0:12)', 2], ['splash_slow', 'Splash Potion of Slowness I & Weakness IV', 2], ['iron_axe', 'Iron Axe'], ['cooked_beef', 'Steak', 3], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection I`], ['diamond_chestplate', 'Diamond Chestplate', 1, `${UX}, Protection I`]] },
  Herobrine: { type: 'Regular', ability: 'Wrath', p1: 'Power', p2: 'Flurry', gt: 'Treasure Hunter', energy: [25, 25],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 7❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['iron_helmet', 'Iron Helmet', 1, `${UX}, Protection II, Aqua Affinity I`]] },
  Hunter:    { type: 'Default', ability: "Eagle's Eye", p1: 'Animal Companion', p2: 'Force of Nature', gt: 'Golden Glasses', energy: [4, 8],
    kit: [['iron_sword', 'Iron Sword', 1, `${UX}, Sharpness I`], ['bow', 'Bow', 1, 'Infinity I, Power I'], ['golden_apple', 'Golden Apple', 5], ['arrow', 'Arrow', 1], ['cooked_beef', 'Steak', 1], ['carrot_on_a_stick', 'Carrot on a Stick'], ['diamond_helmet', 'Diamond Helmet', 1, `${UX}, Projectile Protection II, Protection II`], ['iron_boots', 'Iron Boots', 1, `${UX}, Protection II`]] },
  Moleman:   { type: 'Mythic',  ability: 'Dig', p1: 'Shortcut', p2: 'Junk Food', gt: 'Stockpile', energy: [10, 10],
    kit: [['diamond_shovel', 'Diamond Shovel', 1, `${UX}, Efficiency II, Sharpness III`], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 9❤', 2], ['cooked_beef', 'Steak', 3], ['golden_helmet', 'Golden Helmet', 1, `${UX}, Protection I`], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Protection III`]] },
  Phoenix:   { type: 'Mythic',  ability: 'Spirit Bond', p1: 'Sun Ray', p2: 'Resurrection', gt: 'Phoenix Tear', energy: [8, 16],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow', 1, 'Infinity I, Power II'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_salmon', 'Cooked Salmon', 6], ['iron_chestplate', 'Iron Chestplate', 1, `${UX}, Protection II, Projectile Protection I`], ['iron_leggings', 'Iron Leggings', 1, `${UX}, Protection II, Projectile Protection I`]] },
  Pigman:    { type: 'Regular', ability: 'Burning Soul', p1: 'Valor', p2: 'Endurance', gt: 'Resourcefulness', energy: [10, 10],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 10❤', 1], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_chestplate', 'Diamond Chestplate', 1, `${UX}, Protection II`]] },
  Pirate:    { type: 'Regular', ability: 'Cannon Fire', p1: 'Angry Birds', p2: 'Sea Legs', gt: 'Treasure Looter', energy: [12, 12],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_regen', 'Potion of Regen III & Absorption I (0:09)', 2], ['cooked_beef', 'Steak', 3], ['diamond_helmet', 'Diamond Helmet', 1, `${UX}, Protection I`], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection I`]] },
  Renegade:  { type: 'Mythic',  ability: 'Rend', p1: 'Grappling Hook', p2: 'Looting', gt: 'Ammo Bin', energy: [13, 17],
    kit: [['iron_sword', 'Iron Sword', 1, `${UX}, Sharpness I`], ['bow', 'Bow', 1, 'Power I'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['arrow', 'Arrow', 48], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Feather Falling II, Protection II`]] },
  Shaman:    { type: 'Regular', ability: 'Tornado', p1: 'Heroism', p2: 'Wolf Pack', gt: 'Spirit Gathering', energy: [10, 10],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection II, Feather Falling II`]] },
  Shark:     { type: 'Default', ability: 'From the Depths', p1: 'Blood Rage', p2: 'Food Hunt', gt: 'Sea Treasure', energy: [18, 18],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed (0:15)', 2], ['cooked_cod', 'Cooked Fish', 6], ['iron_helmet', 'Iron Helmet', 1, 'Aqua Affinity I, Respiration II, Protection I'], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Depth Strider III, Protection II`]] },
  Sheep:     { type: 'Regular', ability: 'Wool War', p1: 'Dyed Disguise', p2: 'Thick Coat', gt: 'Magical Wool', energy: [10, 5],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['iron_chestplate', 'Iron Chestplate', 1, `${UX}, Protection III`], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Protection I`]] },
  Skeleton:  { type: 'Regular', ability: 'Explosive Arrow', p1: 'Salvaging', p2: 'Agile', gt: 'Efficiency', energy: [0, 25],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow', 1, 'Power III'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['arrow', 'Arrow', 64], ['cooked_beef', 'Steak', 3], ['iron_axe', 'Iron Axe', 1, `${UX}, Efficiency I`], ['diamond_helmet', 'Diamond Helmet', 1, `${UX}, Projectile Protection III`]] },
  Snowman:   { type: 'Mythic',  ability: 'Ice Bolts', p1: 'Blizzard', p2: 'Snowman Companion', gt: 'Winter Treasure', energy: [8, 8],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II & Absorption II (0:15)', 2], ['diamond_shovel', 'Diamond Shovel', 1, UX], ['cooked_beef', 'Steak', 3], ['diamond_leggings', 'Diamond Leggings', 1, `${UX}, Protection III`]] },
  Spider:    { type: 'Regular', ability: 'Leap', p1: 'Venom Strike', p2: 'Skitter', gt: 'Iron Rush', energy: [8, 8],
    kit: [['diamond_sword', 'Diamond Sword', 1, `${UX}, Bane of Arthropods IV`], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 2], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['iron_shovel', 'Iron Shovel', 1, `${UX}, Efficiency I`], ['cooked_beef', 'Steak', 3], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Feather Falling I, Protection I`]] },
  Squid:     { type: 'Regular', ability: 'Squid Splash', p1: 'Inner Ink', p2: 'Rejuvenate', gt: 'Luck of the Sea', energy: [10, 10],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 6❤', 3], ['potion_speed', 'Potion of Speed II (0:15)', 1], ['cooked_salmon', 'Cooked Salmon', 6], ['diamond_boots', 'Diamond Boots', 1, `${UX}, Protection III, Depth Strider II`]] },
  Werewolf:  { type: 'Mythic',  ability: 'Lycanthropy', p1: 'Blood Lust', p2: 'Devour', gt: 'Carnivore', energy: [8, 8],
    kit: [['diamond_sword', 'Diamond Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 8❤', 1], ['potion_speed', 'Potion of Speed II & Jump V (0:15)', 3], ['cooked_beef', 'Steak', 5], ['diamond_chestplate', 'Diamond Chestplate', 1, UX]] },
  Zombie:    { type: 'Regular', ability: 'Circle of Healing', p1: 'Toughness', p2: 'Berserk', gt: 'Well Trained', energy: [12, 12],
    kit: [['iron_sword', 'Iron Sword', 1, UX], ['bow', 'Bow'], ['potion_heal', 'Potion of Heal 10❤', 1], ['potion_speed', 'Potion of Speed II (0:15)', 2], ['cooked_beef', 'Steak', 3], ['diamond_chestplate', 'Diamond Chestplate', 1, `${UX}, Protection III`]] }
};

/* Per-class skill text for the Kit & upgrades panel. Keyed by class, then slot (kit/ability/p1/p2/gt).
     desc = one-line summary shown in grey under the skill name;
     up   = the upgrade description (skills). Wrap each value that changes per tier in {a/b/c}: the tooltip shows
            that tier's value in green, and from tier II up the previous value before it in dark grey with an arrow.
            Give as many values as there are tiers (5 for ability, 3 for passives/gathering).
     lv   = per-tier text used for kits (lv[0] = tier I … lv[4] = Kit V), shown in grey.
   Anything absent falls back to the old behaviour: no description, and a cost-only upgrade tooltip.
   Source: Hypixel Wiki (hypixel.fandom.com) Mega Walls class pages. */
const MW_SKILL_INFO = {
  Arcanist: {
    ability: { desc: 'Right-click your sword (100 energy) to fire a piercing beam that hits every enemy in a line up to 34 blocks and can mine ore.',
      up: 'Cast a beam that hits players for {1.5/1.625/1.75/1.875/2} damage. It pierces, does splash damage, reaches 34 blocks and can mine ore.' },
    p1: { desc: 'Kills and assists grant Speed, plus Regeneration on kills and a little healing on assists.',
      up: 'On a kill, gain Regeneration II for {3/4/5}s and Speed {II/II/III} for 6s. On an assist, gain Speed {I/II/II} for 3s and heal 1 HP.' },
    p2: { desc: 'Taking enough hits makes you explode for area damage and refund energy (1s cooldown).',
      up: 'After being hit {7/6/5} times, explode for 2 damage in a 5×5 and gain 34 energy.' },
    gt: { desc: 'Mining ore grants energy; during prep you mine ore in a 3×3 and earn bonus energy.',
      up: 'Mining ore grants {10/15/20} energy. During prep, +40 energy per ore and mine stone in a 3×3.' },
    kit: { desc: 'Blast-protected leggings, basic weapons and potions; upgrades add protection, speed and healing.',
      lv: ['Iron Sword, Bow, Iron Leggings (Blast Prot I), Heal 8❤, Steak', 'Leggings gain Protection I, add a Speed II potion, Steak ×2', 'Leggings Protection II, a second Speed II potion', 'Diamond Leggings (Prot II, Blast Prot II), Heal ×2, Steak ×3', 'Diamond Sword, leggings Protection III'] }
  },
  Blaze: {
    ability: { desc: 'Right-click your sword (100 energy) to shoot three fireballs that explode on impact.',
      up: 'Shoot three fireballs that explode on impact, each dealing {2/2.25/2.5/2.75/3} damage.' },
    p1: { desc: 'Killing players summons blazes to fight at your side.',
      up: 'After killing {3/2/1} player(s), spawn {1/1/2} blaze(s) to fight for you.' },
    p2: { desc: 'Repeated melee hits grant Regeneration and ignite the last enemy; bow shots count double.',
      up: 'Every {12/10/8} melee hits grant Regeneration I and ignite the enemy for 3s. Bow shots count as 2 and give Regeneration II.' },
    gt: { desc: 'Mining ore grants Regeneration III (10s cooldown).',
      up: 'Every {3/2/1} ore mined, gain Regeneration III for 2.5s.' },
    kit: { desc: 'Sword, a Power bow, fire-protected leggings, arrows and potions.',
      lv: ['Iron Sword, Power I Bow, Iron Leggings (Prot I, Fire Prot I), Heal 8❤, 32 arrows, Steak', 'Leggings +Projectile Prot I, +Speed II potion, 56 arrows, Steak ×2', 'Diamond Sword, leggings Prot II + Fire Prot II, 80 arrows', 'Bow Power II, leggings Proj Prot II, Heal ×2, 104 arrows, Steak ×3', 'Leggings Protection III'] }
  },
  Cow: {
    ability: { desc: 'Right-click your sword (100 energy) for Resistance I and Regeneration II; allies within 7 blocks get Regeneration II.',
      up: 'Moo for Resistance I and Regeneration II; allies within 7 blocks get Regeneration II for {1.5/1.75/2/2.25/2.5}s.' },
    p1: { desc: 'Below 20 HP a milk-bucket shield forms, softening the next 4 hits and healing you.',
      up: 'After falling below 20 HP, a milk shield forms for 20s, blocking the next 4 hits by {12.5/18.75/25}%. Each block heals {1/1.5/2} HP.' },
    p2: { desc: 'Drinking milk heals nearby non-Cow allies and refills their hunger.',
      up: 'Drinking milk heals allies within 7 blocks for {2/3/4} HP and refills their hunger. Other Cows are not healed.' },
    gt: { desc: 'Mining stone before the walls fall gives milk buckets (Resistance + Regen).',
      up: 'Every {100/80/60} stone mined gives 2 milk buckets (before the walls fall).' },
    kit: { desc: 'Chestplate, basic weapons, milk buckets, healing and speed.',
      lv: ['Iron Sword, Bow, Iron Chestplate, Heal 6❤, Milk, Bread ×2', 'Chestplate Prot I, Heal 8❤, +Speed II potion, Bread ×4', 'Chestplate Prot II, Speed ×2, Milk ×2', 'Chestplate Prot III, Heal 10❤, Bread ×6', 'Diamond Chestplate (Prot I), Milk ×3'] }
  },
  Creeper: {
    ability: { desc: 'Right-click your sword (100 energy); after 3 seconds you explode, hitting enemies within 6 blocks (less damage farther out).',
      up: 'After 3s, explode for up to {6/7/8/9/10} damage within 6 blocks, losing {0.2/0.4/0.6/0.8/1} per block of distance (min 5).' },
    p1: { desc: 'Dying spawns a Resistance creeper; your placed TNT auto-primes and only hurts you and enemies.',
      up: 'Every {3/2/1} deaths spawn a Resistance creeper. Placed TNT auto-primes, dealing {62.5/75/87.5}% damage to you and enemies only (sneak for normal TNT).' },
    p2: { desc: 'Below 20 HP gain Speed II and Regeneration; your own blasts trigger a shorter, half-cooldown burst.',
      up: 'Below 20 HP, gain Speed II and Regeneration I for {8/10/12}s. Self-blasts at 20+ HP give {2/3/4}s at half cooldown.' },
    gt: { desc: 'Mining coal ore drops TNT; coal blocks drop 9.',
      up: 'Every {3/2/1} coal ore mined drops a TNT (coal blocks drop 9).' },
    kit: { desc: 'Leggings, basic weapons, potions and TNT.',
      lv: ['Iron Sword, Bow, Iron Leggings (Blast Prot I), Heal 8❤, Steak, TNT', 'Leggings Blast Prot II, +Speed II potion, Steak ×2, TNT ×2', 'Leggings Prot I + Blast Prot III, Speed ×2, TNT ×3', 'Leggings Prot II + Blast Prot IV, Heal ×2, Steak ×3, TNT ×4', 'Diamond Leggings (Prot II, Blast Prot V), TNT ×5'] }
  },
  Dreadlord: {
    ability: { desc: 'Right-click your sword (100 energy) to launch three wither skulls that explode on impact.',
      up: 'Launch three wither skulls dealing {5/5.75/6.5/7.25/8} total damage.' },
    p1: { desc: 'Hitting enemies restores your hunger and health.',
      up: 'Every {6/5/4} hits on players restore 3 hunger and 2 HP.' },
    p2: { desc: 'Killing an enemy grants bonus damage and Regeneration I.',
      up: 'On kill, gain +{55/70/85}% damage and Regeneration I for {2/3.5/5}s.' },
    gt: { desc: 'Mining iron auto-smelts it and periodically drops a piece of iron armour.',
      up: 'Every {3/2/1} iron ore auto-smelts to an ingot; every {30/25/20} ore also drops a rotating iron armour piece.' },
    kit: { desc: 'Helmet, a strong sword and potions.',
      lv: ['Iron Sword, Bow, Iron Helmet, Heal 8❤, Steak', 'Helmet Fire Prot I, +Speed II potion, Steak ×2', 'Diamond Sword, helmet +Blast Prot I, Speed ×2', 'Diamond Helmet, Heal ×2, Steak ×3', 'Sword Smite I, helmet Blast Prot II'] }
  },
  Enderman: {
    ability: { desc: 'Right-click your sword (100 energy) to teleport to the nearest player (through walls) and gain Speed; long teleports give Weakness.',
      up: 'Teleport up to {15/17.5/20/22.5/25} blocks to the nearest player with Speed {I/I/II/II/III} for 5s. Through 10+ blocks also gives Weakness IV.' },
    p1: { desc: 'Periodically keep your inventory on death; heal on kills and assists.',
      up: 'Every {5/4/3} deaths, keep your inventory (non-kit diamonds still drop). Heal {1/2/3} HP on kill and {0.5/1/1.5} on assist.' },
    p2: { desc: 'Reaching 100 energy grants Regeneration I.',
      up: 'Reaching 100 energy grants Regeneration I for {5/7.5/10}s (cooldown {10/12/15}s).' },
    gt: { desc: 'Mining a block also breaks adjacent blocks of the same type (off in Deathmatch).',
      up: 'Every {5/4/3} ore, stone or logs broken, also destroy adjacent blocks of the same type (off in Deathmatch).' },
    kit: { desc: 'Boots, basic weapons and potions.',
      lv: ['Iron Sword, Bow, Iron Boots, Heal 8❤, Steak', '+Speed II potion, Steak ×2', 'Speed ×2', 'Boots Projectile Prot I, Heal ×2, Steak ×3', 'Diamond Boots (Projectile Prot II)'] }
  },
  Golem: {
    ability: { desc: 'Right-click your sword (100 energy); a shockwave deals true damage and pulls enemies within 4.5 blocks inward.',
      up: 'A shockwave deals {4/4.5/5/5.5/6} true damage within 4.5 blocks and pulls enemies inward.' },
    p1: { desc: 'Killing a player grants Absorption II.',
      up: 'Killing a player grants Absorption II for {5/7.5/10}s.' },
    p2: { desc: 'Permanent resistance to true damage; projectiles grant Resistance I.',
      up: 'Take {10/15/20}% less true damage; arrows or snowballs grant Resistance I for {6/7.5/9}s.' },
    gt: { desc: 'Chopping logs also drops iron blocks.',
      up: 'Every {6/5/4} logs chopped also drops an iron block.' },
    kit: { desc: 'Strong boots and chestplate, an Efficiency axe, Regeneration and debuff potions.',
      lv: ['Iron Sword, Bow, Iron Boots (Prot I), Iron Axe (Eff I), Regen III potion, Steak', '+Iron Chestplate (Prot I), +Slow/Weakness splash, Steak ×2', 'Diamond Boots, splash ×2', 'Diamond Chestplate, Regen ×2, Steak ×3', 'Chestplate and boots Protection I'] }
  },
  Herobrine: {
    ability: { desc: 'Right-click your sword (100 energy); strike all enemies within 5 blocks for true damage.',
      up: 'Strike all enemies within 5 blocks for {3/3.5/4/4.5/5} true damage.' },
    p1: { desc: 'Killing a player boosts melee damage by 85% briefly.',
      up: 'Killing a player grants +85% melee damage for {4/5/6}s.' },
    p2: { desc: 'Repeated attacks grant Speed II and Regeneration I.',
      up: 'Every {5/4/3} attacks grant Speed II (3s) and Regeneration I (5s).' },
    gt: { desc: 'Greatly raises your chance to find a loot chest while mining.',
      up: 'Raises your mining loot-chest chance by +{200/250/300}%.' },
    kit: { desc: 'Helmet, basic weapons and Heal + Regen potions.',
      lv: ['Iron Sword, Bow, Chainmail Helmet, Heal 6❤ + Regen V, Steak', '+Speed II potion, Steak ×2', 'Iron Helmet (Prot I), Speed ×2', 'Helmet +Aqua Affinity I, potions ×2, Steak ×3', 'Diamond Sword, helmet Prot II'] }
  },
  Hunter: {
    ability: { desc: 'Left-click your bow (100 energy); fully charged bows fire homing arrows and your hits heal you.',
      up: 'For {8/8.5/9/9.5/10}s, fully charged bows fire homing arrows; hits heal you (0.25 HP melee, 1 HP homing).' },
    p1: { desc: 'Being hit may spawn an animal ally; a carrot on a stick summons a rideable pig.',
      up: 'When hit, {10/15/20}% chance to spawn a random animal ally. A carrot on a stick summons a rideable pig.' },
    p2: { desc: 'Periodically grants a random positive buff.',
      up: 'Every {40/30/20}s, gain a random buff (Speed, Regen, Resistance, Haste, Absorption or double damage).' },
    gt: { desc: 'Loot chests may hold Regeneration/Absorption golden apples.',
      up: '{25/37.5/50}% chance for a loot chest to hold a golden apple (Regeneration III + Absorption I).' },
    kit: { desc: 'Helmet, boots, an Infinity bow, golden apples and a carrot on a stick.',
      lv: ['Iron Sword, Infinity Bow, Iron Helmet, Iron Boots, Golden Apple, Steak, Carrot on a Stick', 'Helmet Proj Prot I, boots Prot I, Apple ×2, Steak ×2', 'Bow +Power I, helmet +Prot I, Apple ×3', 'Diamond Helmet, boots Prot II, Apple ×4, Steak ×3', 'Sword Sharpness I, helmet Prot II + Proj Prot II, Apple ×5'] }
  },
  Moleman: {
    ability: { desc: 'Charge forward, instantly breaking blocks in your path and damaging enemies you hit.' },
    p1: { desc: 'Chance to gain Speed and Haste for a few seconds while mining a block.' },
    p2: { desc: 'All food restores more saturation.' }
  },
  Pigman: {
    ability: { desc: 'Right-click your sword (100 energy); flame vortices hit enemies within 7 blocks and your next melee hits deal +25%.',
      up: 'Flame vortices hit enemies within 7 blocks for up to {4/4.5/5/5.5/6} damage; your next {2/2/3/3/4} melee hits deal +25%.' },
    p1: { desc: 'Repeated attacks grant you Regeneration and heal low-health nearby allies.',
      up: 'Every {8/7/6} attacks grant you Regeneration I; nearby allies under 20 HP gain Resistance I and Regeneration I.' },
    p2: { desc: 'Below 20 HP, gain Resistance II.',
      up: 'Below 20 HP, gain Resistance II for {5/6/7}s.' },
    gt: { desc: 'Loot chests periodically contain a set of iron armour.',
      up: 'Every {3/2/1} loot chests contain a set of iron armour (helmet, leggings, boots).' },
    kit: { desc: 'Chestplate, an improved sword and potions.',
      lv: ['Iron Sword, Bow, Iron Chestplate, Heal 6❤, Steak', 'Chestplate Prot I, Heal 8❤, +Speed II potion, Steak ×2', 'Diamond Sword, Speed ×2', 'Chestplate Prot II, Heal 10❤, Steak ×3', 'Diamond Chestplate'] }
  },
  Pirate: {
    ability: { desc: 'Right-click your sword (100 energy) to fire a piercing cannonball; after the first hit it explodes and knocks back.',
      up: 'Fire a cannonball for {5/5.75/6.5/7.25/8} damage; it pierces (half to the next) then explodes with knockback.' },
    p1: { desc: 'Companion parrots spawn over time (max 6) and attack on command.',
      up: 'A companion parrot spawns every {40/30/20}s (max 6); set them to guard, lock on, or hold.' },
    p2: { desc: 'Below a health threshold, gain Speed II and Absorption II.',
      up: 'Below {18/21/24} HP, gain Speed II (15s) and Absorption II (5s).' },
    gt: { desc: 'Kills periodically drop a random treasure (kills count double in Deathmatch).',
      up: 'Every {6/4/2} kills drops a random Matey treasure (doubled in Deathmatch).' },
    kit: { desc: 'Helmet, boots, basic weapons and Regen-Absorption potions.',
      lv: ['Iron Sword, Bow, Iron Helmet, Iron Boots, Regen + Absorption potion (3s), Steak', 'Helmet and boots Prot I, potion 6s, Steak ×2', 'Prot II, potion 9s', 'Diamond Helmet (Prot I), potion ×2, Steak ×3', 'Diamond Boots (Prot I)'] }
  },
  Shaman: {
    ability: { desc: 'Right-click your sword (100 energy) to summon a destructive tornado that damages enemies within 6 blocks and tears up blocks (max 3 at once).',
      up: 'Summon a tornado dealing {1.25/1.375/1.5/1.625/1.75} damage/sec within 6 blocks for 5s, destroying blocks (max 3).' },
    p1: { desc: 'Every 6 attacks, your next hit grants Speed II and applies Weakness.',
      up: 'Every 6 attacks, your next hit grants Speed II and applies Weakness I for {3/4/5}s.' },
    p2: { desc: 'Taking hits spawns a guardian wolf (max 3).',
      up: 'Every {8/7/6} hits taken spawns a guardian wolf for {6/9/12}s (max 3; 14 HP, 65% damage).' },
    gt: { desc: 'Mining iron ore also drops an oak log and a piece of coal.',
      up: 'Every {4/3/2} iron ore mined also drops an oak log and a coal.' },
    kit: { desc: 'Boots, basic weapons and potions.',
      lv: ['Iron Sword, Bow, Iron Boots, Heal 8❤, Steak', 'Boots Feather Falling I, +Speed II potion, Steak ×2', 'Boots +Prot I, Speed ×2', 'Diamond Boots (Feather Falling II), Heal ×2, Steak ×3', 'Diamond Sword, boots Prot II'] }
  },
  Shark: {
    ability: { desc: 'Right-click your sword (100 energy) to make a water pool: allies get Speed + Depth Strider, enemies get Slowness, you get Regeneration.',
      up: 'Create a water pool for {3/3.5/4/4.5/5}s: allies get Speed and Depth Strider, enemies get Slowness, you get Regeneration I.' },
    p1: { desc: 'Below 20 HP, deal more damage per low-health player nearby; you and allies hit harder in water.',
      up: 'Below 20 HP, deal +{12/16/20}% damage per low-HP player nearby (max 5). You and allies deal +{0.25/0.5/0.75} in water.' },
    p2: { desc: 'Kills and assists heal you and refill hunger.',
      up: 'Kills grant Regeneration III for {2/3/4}s; assists heal {2/3/4} HP.' },
    gt: { desc: 'Every few loot chests, the next doubles its contents.',
      up: 'Every {4/3/2} loot chests, the next doubles its contents.' },
    kit: { desc: 'Aquatic helmet and boots, basic weapons and potions.',
      lv: ['Iron Sword, Bow, Iron Helmet (Aqua Affinity I), Iron Boots (Depth Strider I), Heal 8❤, Cooked Fish ×2', 'Helmet +Respiration I, boots Prot I, +Speed II potion, Fish ×4', 'Respiration II, Depth Strider II, Speed ×2', 'Diamond Sword, boots Prot II, Heal ×2, Fish ×6', 'Helmet Prot I, Diamond Boots (Depth Strider III, Prot II)'] }
  },
  Sheep: {
    ability: { desc: 'Right-click your sword (100 energy); gain Regeneration II and Speed I and turn blocks you touch into team-colour wool that heals allies.',
      up: 'For {4/5/6/7/8}s, gain Regeneration II and Speed I and turn blocks you touch into team-colour wool that heals allies.' },
    p1: { desc: 'Disguise your nametag as the nearest enemy; your first hit while disguised deals +150% and Slowness.',
      up: 'Disguise your nametag as the nearest enemy within 20 blocks for {6/8/10}s; your first hit then deals +150% and Slowness I.' },
    p2: { desc: 'The next incoming hit is fully absorbed and gives you 20 energy.',
      up: 'The next incoming hit is fully absorbed and grants 20 energy (cooldown {25/20/15}s).' },
    gt: { desc: 'Loot chests and kills grant Magical Wool that buffs allies who pick it up.',
      up: 'Every {6/5/4} loot chests or kills grants Magical Wool that buffs allies who pick it up (final kills always drop it).' },
    kit: { desc: 'Chestplate, leggings, basic weapons, potions and Efficiency V shears.',
      lv: ['Iron Sword, Bow, Iron Leggings, Heal 4❤, Shears (Eff V), Steak', 'Leggings Prot I, Heal 8❤, +Speed II potion, Steak ×2', '+Iron Chestplate (Prot I), Speed ×2', 'Chestplate Prot II, Heal ×2, Steak ×3', 'Chestplate Prot III, Diamond Leggings (Prot I)'] }
  },
  Skeleton: {
    ability: { desc: 'Right-click your bow (100 energy); your next arrow explodes on impact, damaging enemies and breaking blocks.',
      up: 'Your next arrow explodes for {4/4.5/5/5.5/6} damage within 6 blocks and breaks blocks.' },
    p1: { desc: 'Landing bow shots returns arrows and some saturation.',
      up: 'Every {3/2/1} bow hits on enemies returns 2 arrows and some saturation.' },
    p2: { desc: 'Bow hits grant Speed II and Regeneration I.',
      up: 'Bow hits grant Speed II and Regeneration I for {5/6/7}s.' },
    gt: { desc: 'Mining ore or logs triples the next block drops (diamonds doubled).',
      up: 'Every {3/2/1} iron, coal or logs mined triples the next block drops (diamonds doubled).' },
    kit: { desc: 'Helmet, a powerful bow, an Efficiency axe, potions and arrows.',
      lv: ['Iron Sword, Power I Bow, Gold Helmet, Iron Axe (Eff I), Heal 8❤, 30 arrows, Steak', 'Bow Power II, helmet Proj Prot I, +Speed II potion, 45 arrows, Steak ×2', 'Chainmail Helmet (Proj Prot II), 60 arrows', 'Bow Power III, Iron Helmet (Proj Prot III), Heal ×2, 64 arrows, Steak ×3', 'Diamond Helmet (Prot I, Proj Prot III)'] }
  },
  Snowman: {
    ability: { desc: 'Right-click your bow (60 energy) to fire three piercing ice bolts; two or more hits also apply Slowness II.' }
  },
  Spider: {
    ability: { desc: 'Right-click your sword (100 energy) to leap; on landing, damage and slow nearby enemies, building damage with distance (direct hits deal 1.5×).',
      up: 'On landing, deal 3 damage and Slowness I within 4 blocks, +1 per 4 blocks travelled (max +{3/3.5/4/4.5/5}). Direct hits deal 1.5×.' },
    p1: { desc: 'Periodically your next melee hit poisons the enemy.',
      up: 'Every {6/5/4} melee hits, your next poisons the enemy for 3 damage over 5s.' },
    p2: { desc: 'After a leap, four quick melee hits grant energy and Speed; toggle Arced/Arrowed leap on your shovel.',
      up: 'Four melee hits within 3s of a leap grant {10/15/20} energy and Speed I for {3/4/5}s. Toggle Arced/Arrowed leap on the shovel.' },
    gt: { desc: 'Mining blocks with a shovel drops iron ingots.',
      up: 'Every {3/2/1} blocks mined with a shovel gives an iron ingot.' },
    kit: { desc: 'Boots, basic weapons, an Efficiency shovel and potions (Bane of Arthropods sword at max).',
      lv: ['Iron Sword, Bow, Iron Boots (Feather Falling I), Iron Shovel (Eff I), Heal 8❤, Steak', 'Boots Prot I, +Speed II potion, Steak ×2', 'Boots Prot II, Speed ×2', 'Diamond Boots, Heal ×2, Steak ×3', 'Diamond Sword (Bane of Arthropods IV), boots Prot I'] }
  },
  Squid: {
    ability: { desc: 'Right-click your sword (100 energy) to pull in enemies within 5.25 blocks, deal 3.5 damage and heal from it.',
      up: 'Pull in enemies within 5.25 blocks for 3.5 damage and heal {50/55/60/65/70}% of it (max 7 HP).' },
    p1: { desc: 'Drinking a potion blinds nearby enemies.',
      up: 'Drinking a potion blinds enemies within {3/4/5} blocks for {1/2/3}s.' },
    p2: { desc: 'Below 21 HP, gain strong Regeneration V and Resistance I.',
      up: 'Below 21 HP, gain Regeneration V and Resistance I for {0.9/1.2/1.5}s (2 HP every 0.3s).' },
    gt: { desc: 'Every few loot chests, the next holds three Absorption II potions.',
      up: 'Every {7/6/5} loot chests, the next holds 3 Absorption II potions (1 min).' },
    kit: { desc: 'Boots, basic weapons and potions.',
      lv: ['Iron Sword, Bow, Iron Boots (Prot I), Heal 6❤, Cooked Salmon ×2', 'Boots Prot II, Heal ×2, Salmon ×4', '+Speed II potion', 'Boots Prot III + Depth Strider I, Heal ×3, Salmon ×6', 'Diamond Boots (Depth Strider II)'] }
  },
  Werewolf: {
    ability: { desc: 'Right-click your sword (100 energy) for Speed II; damaging unique enemies builds burst damage released when Speed ends, and you heal from damage dealt.',
      up: 'Gain Speed II for {4/4.5/5/5.5/6}s; each unique enemy hit adds {0.67/0.84/1/1.34/1.67} burst (1–5) released when Speed ends. Heal 25% of damage dealt (max 10 HP).' },
    p1: { desc: 'Two consecutive hits without taking damage grant Speed I and Resistance I.',
      up: 'Two consecutive hits without taking damage grant Speed I and Resistance I for {3/4.5/6}s.' },
    p2: { desc: 'Eating steak has a chance to grant Regeneration I.' },
    gt: { desc: 'Enemies may drop steak when killed (more on final kills).' },
    kit: { desc: 'Chestplate, basic weapons and Speed + Jump potions (kit tiers unlock with class points).',
      lv: ['Iron Sword, Bow, Iron Chestplate, Heal 6❤, Speed II + Jump V potion, Steak', 'Chestplate Prot I, Steak ×2', 'Chestplate Prot II, Heal 8❤, potion ×2, Steak ×3', 'Diamond Sword, Chestplate Prot III, Heal 10❤, Steak ×4', 'Diamond Chestplate, potion ×3, Steak ×5'] }
  },
  Zombie: {
    ability: { desc: 'Right-click your sword (100 energy) to instantly heal yourself and allies within 5 blocks.',
      up: 'Instantly heal {5/5.75/6.5/7.25/8} HP; allies within 5 blocks heal {3/3.5/4/4.5/5} HP.' },
    p1: { desc: 'Taking hits grants a second of Resistance I.',
      up: 'Every {5/4/3} hits taken grants Resistance I for 1s.' },
    p2: { desc: 'Being hit by an arrow boosts melee damage and gives Speed II.',
      up: 'After an arrow hits you, gain +{50/62.5/75}% melee damage and Speed II for {4/5/6}s.' },
    gt: { desc: 'Permanent Haste III before the walls fall; mining grants Haste II bursts.',
      up: 'Permanent Haste III before the walls fall; breaking {3/2/1} blocks grants Haste II for {3/4/5}s.' },
    kit: { desc: 'Helmet and a high-Protection chestplate, basic weapons and potions.',
      lv: ['Iron Sword, Bow, Iron Chestplate, Heal 6❤, Steak', 'Chestplate Prot II, Heal 8❤, +Speed II potion, Steak ×2', 'Chestplate Prot IV, Speed ×2', 'Iron Helmet, Diamond Chestplate (Prot II), Heal 10❤, Steak ×3', 'Helmet Prot I, chestplate Prot III'] }
  }
};

/* ---------- Skin metadata for the Skins tab ----------
   Achievement skins and Legendary skins are detected automatically from mw-data.js.
   This table covers the skins that are NOT achievements. Key = "Class/Skin name".
     type: 'p3' (Prestige III skin) | 'p5' (Master skin, Prestige V) | 'comp' (Completionist) | 'buy' (shop)
     price: coins for 'buy' skins (optional)
   Confirmed from the Hypixel API: Dark Herobrine, Baby Chick and Ender Dragon are shop purchases.
   Skins left unlisted show as "Special skin" until you add them here. */
const MW_SKIN_META = {
  'Herobrine/Dark Herobrine': { type: 'buy' },
  'Phoenix/Baby Chick':       { type: 'buy' },
  'Dragon/Ender Dragon':      { type: 'buy' },
  'Enderman/Baron':      { type: 'p3' },
  'Enderman/Follower':      { type: 'p5' },
  'Enderman/Jumper':      { type: 'buy' },
  'Enderman/Entity_303':      { type: 'buy' },
  'Enderman/Warden':      { type: 'comp' },
};

/* Display names whose manifest spelling lost a space. Key = normalised name. */
const MW_SKIN_RENAME = { sheepinwolfsclothing: "Sheep in Wolf's Clothing", wolfinsheepsclothing: "Wolf in Sheep's Clothing" };

/* Textures that can't be found by name (backtick / accent in the file name). Files live in img/megawalls/skins/. */
const MW_TEX_OVERRIDE = {
  sheepinwolfsclothing: 'Sheep in Wolf`s Clothing.png',
  wolfinsheepsclothing: 'Wolf in Sheep`s Clothing.png',
  ktulu: 'K`Tulu.png',
  kingdainn: 'King Dáinn.png'
};
/* Ender Chest rows per class: 3 by default, 4 and 5 bought with coins.
   null = price not added yet (shows "Cost: not added yet"). Fill these in from the Mega Walls shop. */
const MW_ENDERCHEST = { rows: [3, 4, 5], coins: [10000, 25000] };   // 3 rows is the default; coins = [price of 4 rows, price of 5 rows]
