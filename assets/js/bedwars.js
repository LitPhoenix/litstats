/* bedwars.js: page script for bedwars.html (moved out of the HTML so browsers can cache it). Loaded at the same spot, so it runs exactly as before. */
let isMultiSelect = false;
let showRawMats = false;
let selectedNodes = new Set();
let currentPathNodes = new Set();

const defaultDiamondImg = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'diamond'}) : '';

const glass = { "id": "black_stained_glass_pane", "texture": "img/bedwars/black_stained_glass_pane.png", "rawName": "&r", "baseLore": "", "enchanted": false, "isLocked": false, "apiKey": "glass" };

const menuConfig = {
  "title": "The Dreamfeast",
  "cols": 9,
  "rows": 21,
  "data": [
    glass, glass, null, null, null,
    { "id": "pumpkin_pie", "texture": "img/bedwars/pumpkin_pie.png", "apiKey": "appetizer_boon", "isBoon": true, "costVal": 1, "rawCost": "&e1 Ticket Tart", "baseTitle": "Appetizer Boon", "rawName": "&aAppetizer Boon", "baseLore": "&8Permanent Upgrade\n\n&7Earn an extra &b+5% Bed Wars XP&7.\n&8(Originally from Tournament Hall)", "enchanted": false },
    null, null, null,

    glass, glass,
    { "id": "jungle_log", "texture": "img/bedwars/jungle_log.png", "apiKey": "woodSkin_jungle_log", "rawCost": "&a5 Snoring Nachos\n&c5 Jars of Soul Salsa", "baseTitle": "Jungle Log Wood Skin", "rawName": "&aJungle Log Wood Skin", "baseLore": "&8New Cosmetic\n\n&7Selectable Wood Skin.", "enchanted": false },
    { "id": "birch_log", "texture": "img/bedwars/birch_log.png", "apiKey": "woodSkin_birch_log", "rawCost": "&a3 Snoring Nachos\n&c3 Jars of Soul Salsa", "baseTitle": "Birch Log Wood Skin", "rawName": "&aBirch Log Wood Skin", "baseLore": "&8New Cosmetic\n\n&7Selectable Wood Skin.", "enchanted": false },
    { "id": "oak_log", "texture": "img/bedwars/oak_log.png", "apiKey": "woodSkin_oak_log", "rawCost": "&a2 Snoring Nachos\n&c2 Jars of Soul Salsa", "baseTitle": "Oak Log Wood Skin", "rawName": "&aOak Log Wood Skin", "baseLore": "&8New Cosmetic\n\n&7Selectable Wood Skin.", "enchanted": false },
    { "id": "sapling", "texture": "img/bedwars/sapling.png", "apiKey": "first_dream_of_wood_skins", "costVal": 5, "rawCost": "&e5 Ticket Tarts", "baseTitle": "First Dream of Wood Skins", "rawName": "&aFirst Dream of Wood Skins", "baseLore": "&8Feast Extension\n\n&7Lucid will dream up 3 new Wood Skins\n&7that can be purchased:\n &a1. &6Oak Log &7Wood Skin\n &a2. &6Birch Log &7Wood Skin\n &a3. &6Jungle Log &7Wood Skin", "enchanted": false },
    null, null, null,

    { "id": "cauldron", "texture": "img/bedwars/cauldron.png", "apiKey": "feastfoods_cauldron", "rawName": "&aFeastfoods", "baseLore": "&8Edible Dreams\n\n&7Cooked up in the &9Midnight Crucible&7,\n&6Feastfoods &7allow you to progress\n&7through the &dDreamfeast&7.\n\n&7You have:\n&c{SOUL_SALSA} Jars of Soul Salsa\n&6{NIGHTMARE_NOODLES} Bowls of Nightmare Noodles\n&e{TICKET_TARTS} Ticket Tarts\n&a{SNORING_NACHOS} Snoring Nachos\n&d{DREAMCAKES} Dreamcakes\n\n&eClick to teleport!", "enchanted": false }, 
    glass, null, null, null,
    { "id": "carrot", "texture": "img/bedwars/carrot.png", "apiKey": "dream_of_animals", "costVal": 10, "rawCost": "&e10 Ticket Tarts", "baseTitle": "Dream of Animals", "rawName": "&aDream of Animals", "baseLore": "&8Feast Extension\n\n&7Unlocks animal related cosmetics.", "enchanted": false },
    { "id": "beef", "texture": "img/bedwars/beef.png", "apiKey": "animal_beef", "rawCost": "&d5 Dreamcakes", "baseTitle": "Cow Pyramid Shopkeeper Skin", "rawName": "&aCow Pyramid Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7Has gone unexplained by physicists\n&7and mathematicians alike for years.", "enchanted": false },
    { "id": "egg", "texture": "img/bedwars/egg.png", "apiKey": "animal_egg_1", "rawCost": "&d10 Dreamcakes", "baseTitle": "Chicken Apocalypse Victory Dance", "rawName": "&aChicken Apocalypse Victory Dance", "baseLore": "&8New Cosmetic\n\n&7Tons of chickens, lots of eggs, it's\n&7the end of the world unless you like\n&7chicken.\n&8(Originally from Tournament Hall)", "enchanted": false },
    { "id": "egg", "texture": "img/bedwars/egg.png", "apiKey": "animal_egg_2", "rawCost": "&d20 Dreamcakes", "baseTitle": "Cluck Stack Shopkeeper Skin", "rawName": "&aCluck Stack Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7An entirely explainable phenomenon\n&7by our current understanding of\n&7science.\n&8(Originally from Tournament Hall)", "stack": 5, "enchanted": false },

    glass, glass,
    { "id": "lime_wool", "texture": "img/bedwars/lime_wool.png", "apiKey": "challenge_no_dreaming", "rawCost": "&625 Bowls of Nightmare Noodles", "baseTitle": "No Dreaming", "rawName": "&aNo Dreaming", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7If you kill a player before their\n &7bed is broken, you'll fail the\n &7challenge\n &62. &7If you die for any reason, you\n &7fail the challenge\n\n&6Reward:\n &8- &cEvil Laugh Death Cry", "enchanted": false },
    { "id": "stone_brick_stairs", "texture": "img/bedwars/stone_brick_stairs.png", "apiKey": "challenge_anchor", "rawCost": "&615 Bowls of Nightmare Noodles", "baseTitle": "Anchor", "rawName": "&aAnchor", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7You are completely unable to jump\n &62. &7Jump Boost Potions will allow you\n &7to jump as normal temporarily\n\n&6Reward:\n &8- &cAnvil Ascension Victory Dance", "enchanted": false },
    { "id": "bed", "texture": "img/bedwars/bed.png", "apiKey": "challenge_wool_warrior", "rawCost": "&610 Bowls of Nightmare Noodles", "baseTitle": "Wool Warrior", "rawName": "&aWool Warrior", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7Wool is the only thing you can\n &7purchase from the Item Shop\n &62. &7You cannot pick up any items\n &7dropped by other players\n\n&6Reward:\n &8- &cWoolnado Victory Dance", "enchanted": false },
    { "id": "11-disc", "texture": "img/bedwars/11-disc.png", "apiKey": "first_nightmare_of_challenges", "costVal": 15, "rawCost": "&e15 Ticket Tarts", "baseTitle": "First Nightmare of Challenges", "rawName": "&aFirst Nightmare of Challenges", "baseLore": "&8Feast Extension\n\n&7Lucid will dream up 3 new Bed Wars\n&7Challenges that can be purchased:\n &a1. &eWool Warrior Challenge\n &a2. &6Anchor Challenge\n &a3. &cNo Dreaming Challenge", "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "glistering_melon", "texture": "img/bedwars/glistering_melon.png", "apiKey": "first_course_boon", "isBoon": true, "costVal": 20, "rawCost": "&e20 Ticket Tarts", "baseTitle": "First Course Boon", "rawName": "&aFirst Course Boon", "baseLore": "&8Permanent Upgrade\n\n&7Earn an extra &b+1% Bed Wars XP&7.", "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "nether_star", "texture": "img/bedwars/nether_star.png", "apiKey": "dream_of_prestige_stars", "costVal": 25, "rawCost": "&e25 Ticket Tarts", "baseTitle": "Dream of Prestige Stars", "rawName": "&aDream of Prestige Stars", "baseLore": "&8Feast Extension\n\n&7Unlocks selectable prestige stars.", "enchanted": false },
    { "id": "prismarine_shard", "texture": "img/bedwars/prismarine_shard.png", "apiKey": "prestige_star_four_pointed", "rawCost": "&a15 Snoring Nachos\n&d15 Dreamcakes", "baseTitle": "Four-Pointed Prestige Star", "rawName": "&aFour-Pointed Prestige Star", "baseLore": "&8New Cosmetic\n\n&7Customize the star icon in your\n&7prestige.\n\n&7Preview: &c[&61&e7&a6&b2&d★&5] &7→ &c[&61&e7&a6&b2&d✦&5]", "enchanted": false },
    { "id": "hopper", "texture": "img/bedwars/hopper.png", "apiKey": "prestige_star_hollow", "rawCost": "&a20 Snoring Nachos\n&d20 Dreamcakes", "baseTitle": "Hollow Prestige Star", "rawName": "&aHollow Prestige Star", "baseLore": "&8New Cosmetic\n\n&7Customize the star icon in your\n&7prestige.\n\n&7Preview: &c[&61&e7&a6&b2&d★&5] &7→ &c[&61&e7&a6&b2&d✰&5]", "enchanted": false },
    { "id": "oak_boat", "texture": "img/bedwars/oak_boat.png", "apiKey": "prestige_star_nautical", "rawCost": "&a30 Snoring Nachos\n&d30 Dreamcakes", "baseTitle": "Nautical Prestige Star", "rawName": "&aNautical Prestige Star", "baseLore": "&8New Cosmetic\n\n&7Customize the star icon in your\n&7prestige.\n\n&7Preview: &c[&61&e7&a6&b2&d★&5] &7→ &c[&61&e7&a6&b2&d✯&5]", "enchanted": false },

    glass, glass,
    { "id": "barrier", "texture": "img/bedwars/barrier.png", "apiKey": "shopkeeper_the_everyman", "rawCost": "&a35 Snoring Nachos\n&c35 Jars of Soul Salsa", "baseTitle": "The Everyman Shopkeeper Skin", "rawName": "&aThe Everyman Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7To be everyone is to lack identity.", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/charged_creeper.png", "apiKey": "shopkeeper_skin_2", "rawCost": "&a25 Snoring Nachos\n&c25 Jars of Soul Salsa", "baseTitle": "Invisible Shopkeeper Skin", "rawName": "&aInvisible Shopkeeper Skin", "baseLore": "&8Shopkeeper Cosmetic", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/upside_down.png", "apiKey": "shopkeeper_you_upside_down", "rawCost": "&a20 Snoring Nachos\n&c20 Jars of Soul Salsa", "baseTitle": "You! Upside-Down Shopkeeper Skin", "rawName": "&aYou! Upside-Down Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7Despite inversion, it's still You!", "enchanted": false },
    { "id": "villager_spawn_egg", "apiKey": "first_dream_of_shopkeeper_skins", "costVal": 30, "rawCost": "&e30 Ticket Tarts", "baseTitle": "First Dream of Shopkeeper Skins", "rawName": "&aFirst Dream of Shopkeeper Skins", "baseLore": "&8Feast Extension\n\n&7Unlocks new shopkeeper skin selections.", "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "11-disc", "texture": "img/bedwars/11-disc.png", "apiKey": "second_nightmare_of_challenges", "costVal": 35, "rawCost": "&e35 Ticket Tarts", "baseTitle": "Second Nightmare of Challenges", "rawName": "&aSecond Nightmare of Challenges", "baseLore": "&8Feast Extension\n\n&7Unlocks tier 2 challenges.", "stack": 2, "enchanted": false },
    { "id": "daylight_sensor", "texture": "img/bedwars/daylight_sensor.png", "apiKey": "challenge_quick_maths", "rawCost": "&625 Bowls of Nightmare Noodles", "baseTitle": "Quick Maths", "rawName": "&aQuick Maths", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7Answer math questions that will\n &7occasionally show up in chat\n &62. &7If you don't answer them within 10\n &7seconds you fail the challenge\n\n&6Reward:\n &8- &cPinwheel Prestige Star", "enchanted": false },
    { "id": "furnace_minecart", "apiKey": "challenge_block_repellent_beds", "rawCost": "&630 Bowls of Nightmare Noodles", "baseTitle": "Blockrepellent Beds", "rawName": "&aBlockrepellent Beds", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7You cannot place anything within\n &710 blocks of ANY unbroken bed\n\n&6Reward:\n &8- &cUncraft Bed Destroy", "enchanted": false },
    { "id": "comparator", "texture": "img/bedwars/comparator.png", "apiKey": "challenge_midnight", "rawCost": "&640 Bowls of Nightmare Noodles", "baseTitle": "Midnight", "rawName": "&aMidnight", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7For the duration of the game you\n &7have the Blindness effect\n &62. &7You must break at least 2 enemy\n &7Beds before winning\n\n&6Reward:\n &8- &cInsomnia Victory Dance", "enchanted": false },

    glass, glass, null, null, null,
    { "id": "glistering_melon", "texture": "img/bedwars/glistering_melon.png", "apiKey": "second_course_boon", "isBoon": true, "costVal": 40, "rawCost": "&e40 Ticket Tarts", "baseTitle": "Second Course Boon", "rawName": "&aSecond Course Boon", "baseLore": "&8Permanent Upgrade\n\n&7Earn an extra &b+1% Bed Wars XP&7.", "stack": 2, "enchanted": false },
    null, null, null,

    glass, glass,
    { "id": "acacia_log", "texture": "img/bedwars/acacia_log.png", "apiKey": "woodSkin_acacia_log", "rawCost": "&a45 Snoring Nachos\n&c45 Jars of Soul Salsa", "baseTitle": "Acacia Log Wood Skin", "rawName": "&aAcacia Log Wood Skin", "baseLore": "&8New Cosmetic\n\n&7Selectable Wood Skin.", "enchanted": false },
    { "id": "dark_oak_log", "texture": "img/bedwars/dark_oak_log.png", "apiKey": "woodSkin_dark_oak_log", "rawCost": "&a35 Snoring Nachos\n&c35 Jars of Soul Salsa", "baseTitle": "Dark Oak Log Wood Skin", "rawName": "&aDark Oak Log Wood Skin", "baseLore": "&8New Cosmetic\n\n&7Selectable Wood Skin.", "enchanted": false },
    { "id": "spruce_log", "texture": "img/bedwars/spruce_log.png", "apiKey": "woodSkin_spruce_log", "rawCost": "&a30 Snoring Nachos\n&c30 Jars of Soul Salsa", "baseTitle": "Spruce Log Wood Skin", "rawName": "&aSpruce Log Wood Skin", "baseLore": "&8New Cosmetic\n\n&7Selectable Wood Skin.", "enchanted": false },
    { "id": "acacia_sapling", "texture": "img/bedwars/acacia_sapling.png", "apiKey": "second_dream_of_wood_skins", "costVal": 45, "rawCost": "&e45 Ticket Tarts", "baseTitle": "Second Dream of Wood Skins", "rawName": "&aSecond Dream of Wood Skins", "baseLore": "&8Feast Extension\n\n&7Lucid dreams up remaining Wood Skins.", "stack": 2, "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "dark_oak_fence", "texture": "img/bedwars/dark_oak_fence.png", "apiKey": "dream_of_prestige_brackets", "costVal": 50, "rawCost": "&e50 Ticket Tarts", "baseTitle": "Dream of Prestige Brackets", "rawName": "&aDream of Prestige Brackets", "baseLore": "&8Feast Extension\n\n&7Lucid will dream up 3 new Prestige\n&7Brackets that can be purchased.", "enchanted": false },
    { "id": "spruce_fence", "texture": "img/bedwars/spruce_fence.png", "apiKey": "prestige_bracket_parenthesis", "rawCost": "&c35 Jars of Soul Salsa\n&d35 Dreamcakes", "baseTitle": "Parenthesis Prestige Bracket", "rawName": "&aParenthesis Prestige Bracket", "baseLore": "&8New Cosmetic\n\n&7Customize the brackets in your\n&7prestige.\n\n&7Preview: &c[&e1762&d★&c] &7→ &c(&e1762&d★&c)", "enchanted": false },
    { "id": "oak_fence", "texture": "img/bedwars/oak_fence.png", "apiKey": "prestige_bracket_curly_brace", "rawCost": "&c40 Jars of Soul Salsa\n&d40 Dreamcakes", "baseTitle": "Curly Brace Prestige Bracket", "rawName": "&aCurly Brace Prestige Bracket", "baseLore": "&8New Cosmetic\n\n&7Customize the brackets in your\n&7prestige.\n\n&7Preview: &c[&e1762&d★&c] &7→ &c{&e1762&d★&c}", "enchanted": false },
    { "id": "birch_fence", "texture": "img/bedwars/birch_fence.png", "apiKey": "prestige_bracket_angled", "rawCost": "&c50 Jars of Soul Salsa\n&d50 Dreamcakes", "baseTitle": "Angled Prestige Bracket", "rawName": "&aAngled Prestige Bracket", "baseLore": "&8New Cosmetic\n\n&7Customize the brackets in your\n&7prestige.\n\n&7Preview: &c[&e1762&d★&c] &7→ &c<&e1762&d★&c>", "enchanted": false },

    glass, glass,
    { "id": "feather", "texture": "img/bedwars/feather.png", "apiKey": "challenge_halved_and_doubled", "rawCost": "&655 Bowls of Nightmare Noodles", "baseTitle": "Halved & Doubled", "rawName": "&aHalved & Doubled", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7You deal half the damage and\n &7take double the damage\n &62. &7Items in the shop cost double and\n &7give half as much\n\n&6Reward:\n &8- &cYin & Yang Shopkeeper Skin\n &8- &cArrow Spiral Projectile Trail", "enchanted": false },
    { "id": "block_of_emerald", "texture": "img/bedwars/block_of_emerald.png", "apiKey": "challenge_beg_and_barter", "rawCost": "&645 Bowls of Nightmare Noodles", "baseTitle": "Beg & Barter", "rawName": "&aBeg & Barter", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7You can't purchase any items,\n &7upgrades, or traps directly\n &62. &7Interacting with a Shopkeeper\n &7now spends your materials on\n &7random items, upgrades, and traps\n\n&6Reward:\n &8- &cPiglin Shopkeeper Skin\n &8- &cStrider Shopkeeper Skin\n &8- &cBlaze Stack Shopkeeper Skin", "enchanted": false },
    { "id": "brick_slab", "texture": "img/bedwars/brick_slab.png", "apiKey": "challenge_beds_and_bloodlust", "rawCost": "&640 Bowls of Nightmare Noodles", "baseTitle": "Beds & Bloodlust", "rawName": "&aBeds & Bloodlust", "baseLore": "&8New Challenge\n\n&7A new Bed Wars Challenge:\n &61. &7You must kill at least one player\n &7every 60 seconds to not fail\n &62. &7You must break at least one Bed\n &7every 3 minutes to not fail\n\n&6Reward:\n &8- &cDouble Angle Quotation Mark\n &cPrestige Bracket", "enchanted": false },
    { "id": "11-disc", "texture": "img/bedwars/11-disc.png", "apiKey": "third_nightmare_of_challenges", "costVal": 55, "rawCost": "&e55 Ticket Tarts", "baseTitle": "Third Nightmare of Challenges", "rawName": "&aThird Nightmare of Challenges", "baseLore": "&8Feast Extension\n\n&7Lucid will dream up 3 new Bed Wars\n&7Challenges that can be purchased:\n &a1. &6Beds & Bloodlust\n &a2. &6Beg & Barter\n &a3. &6Halved & Doubled", "stack": 3, "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "glistering_melon", "texture": "img/bedwars/glistering_melon.png", "apiKey": "third_course_boon", "isBoon": true, "costVal": 60, "rawCost": "&e60 Ticket Tarts", "baseTitle": "Third Course Boon", "rawName": "&aThird Course Boon", "baseLore": "&8Permanent Upgrade\n\n&7Earn an extra &b+1% Bed Wars XP&7.", "stack": 3, "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "red_wool", "texture": "img/bedwars/red_wool.png", "apiKey": "team_color_selector", "costVal": 65, "rawCost": "&e65 Ticket Tarts", "baseTitle": "Team Color Selector", "rawName": "&aTeam Color Selector", "baseLore": "&8Cosmetic Feature\n\n&7Choose your team wool colour preference.", "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "activator_rail", "texture": "img/bedwars/activator_rail.png", "apiKey": "dream_of_prestige_formatting", "costVal": 70, "rawCost": "&e70 Ticket Tarts", "baseTitle": "Dream of Prestige Formatting", "rawName": "&aDream of Prestige Formatting", "baseLore": "&8Feast Extension\n\n&7Prestige badge format styles.", "enchanted": false },
    { "id": "ladder", "apiKey": "toggle_bold_numbers", "rawCost": "&d50 Dreamcakes", "baseTitle": "Toggle &lBOLD&r Numbers", "rawName": "&aToggle &lBOLD&r&a Numbers", "baseLore": "&8Prestige Formatting\n\n&7Toggle whether you want the\n&7numbers in your Prestige bolded or\n&7not!\n\n&7Preview: &c[&e1762&d✪&c] &7→ &c[&e&l1762&d&l✪&c]", "enchanted": false },
    { "id": "rail", "texture": "img/bedwars/rail.png", "apiKey": "toggle_underlined_prestige", "rawCost": "&d55 Dreamcakes", "baseTitle": "Toggle &nUnderlined&r Prestiges", "rawName": "&aToggle &nUnderlined&r&a Prestiges", "baseLore": "&8Prestige Formatting\n\n&7Toggle whether you want your\n&7Prestige underlined or not!\n\n&7Preview: &c[&e1762&d✪&c] &7→ &n&c[&e1762&d✪&c]&r", "enchanted": false },
    { "id": "powered_rail", "texture": "img/bedwars/powered_rail.png", "apiKey": "toggle_strikethrough_brackets", "rawCost": "&d65 Dreamcakes", "baseTitle": "Toggle &mStrikethrough&r Brackets", "rawName": "&aToggle &mStrikethrough&r&a Brackets", "baseLore": "&8Prestige Formatting\n\n&7Toggle whether you want the\n&7brackets in your Prestige\n&7struckthrough or not!\n\n&7Preview: &c[&e1762&d✪&c] &7→ &c&m[&r&e1762&d✪&c&m]&r", "enchanted": false },

    glass, glass,
    { "id": "golden_helmet", "texture": "img/bedwars/golden_helmet.png", "apiKey": "killmessages_glorious", "rawCost": "&c70 Jars of Soul Salsa", "baseTitle": "Glorious Kill Messages", "rawName": "&aGlorious Kill Messages", "baseLore": "&8New Cosmetic\n\n&7Shouts your number of final kills and\n&7bed destroys.\n&8(Originally from Tournament Hall)", "enchanted": false },
    { "id": "yellow_wool", "texture": "img/bedwars/yellow_wool.png", "apiKey": "toggle_rainbow_kill_messages", "rawCost": "&c60 Jars of Soul Salsa", "baseTitle": "Toggle Rainbow Kill Messages", "rawName": "&aToggle Rainbow Kill Messages", "baseLore": "&8New Cosmetic\n\n&7Toggle whether you want your kill\n&7messages &cR&6a&ei&an&bb&do&5w &7or not!", "enchanted": false },
    { "id": "red_wool", "texture": "img/bedwars/red_wool.png", "apiKey": "killmessages_lucid", "rawCost": "&c55 Jars of Soul Salsa", "baseTitle": "Lucid Kill Messages", "rawName": "&aLucid Kill Messages", "baseLore": "&8New Cosmetic\n\n&7Knock your enemies into a good\n&7night's rest.", "enchanted": false },
    { "id": "oak_sign", "texture": "img/bedwars/oak_sign.png", "apiKey": "dream_of_kill_messages", "costVal": 75, "rawCost": "&e75 Ticket Tarts", "baseTitle": "Dream of Kill Messages", "rawName": "&aDream of Kill Messages", "baseLore": "&8Feast Extension\n\n&7Lucid will dream up 3 new Kill\n&7Messages that can be purchased:\n &a1. &6Lucid &7Kill Messages\n &a2. &7Toggle &cR&6a&ei&an&bb&do&5w &7Kill Messages\n &a3. &6Glorious &7Kill Messages", "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "glistering_melon", "texture": "img/bedwars/glistering_melon.png", "apiKey": "fourth_course_boon", "isBoon": true, "costVal": 80, "rawCost": "&e80 Ticket Tarts", "baseTitle": "Fourth Course Boon", "rawName": "&aFourth Course Boon", "baseLore": "&8Permanent Upgrade\n\n&7Earn an extra &b+1% Bed Wars XP&7.", "stack": 4, "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "villager_spawn_egg", "apiKey": "second_dream_of_shopkeeper_skins", "costVal": 85, "rawCost": "&e85 Ticket Tarts", "baseTitle": "Second Dream of Shopkeeper Skins", "rawName": "&aSecond Dream of Shopkeeper Skins", "baseLore": "&8Feast Extension\n\n&7Lucid will dream up 3 new Shopkeeper\n&7Skins that can be purchased.", "stack": 2, "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/baker.png", "apiKey": "shopkeeper_aiden_allpillow", "rawCost": "&a65 Snoring Nachos\n&d65 Dreamcakes", "baseTitle": "Aiden Allpillow Shopkeeper Skin", "rawName": "&aAiden Allpillow Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7Anyone who enters Lucid's chamber\n&7is at risk of falling asleep. Aiden\n&7doesn't want to take any chances\n&7falling over.", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/wizard.png", "apiKey": "shopkeeper_hotel_owner", "rawCost": "&a75 Snoring Nachos\n&d75 Dreamcakes", "baseTitle": "Hotel Owner Shopkeeper Skin", "rawName": "&aHotel Owner Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7He built up the Slumber Hotel to what\n&7it is today along with Lucid.", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/galaxy.png", "apiKey": "shopkeeper_visions_of_lucid", "rawCost": "&a90 Snoring Nachos\n&d90 Dreamcakes", "baseTitle": "Visions of Lucid Shopkeeper Skin", "rawName": "&aVisions of Lucid Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7The one who originally dreamt up Bed\n&7Wars. At risk of destroying his own\n&7creation, he put himself in an eternal\n&7slumber.", "enchanted": false },

    glass, glass,
    { "id": "feather", "texture": "img/bedwars/feather.png", "apiKey": "prestige_ascension_cloak", "rawCost": "&a100 Snoring Nachos\n&6100 Bowls of Nightmare Noodles\n&d100 Dreamcakes\n&c100 Jars of Soul Salsa", "baseTitle": "Prestige Ascension Cloak", "rawName": "&aPrestige Ascension Cloak", "baseLore": "&8New Lobby Cosmetic\n\n&7Show off your current Bed Wars\n&7Level with this Cloak, available in all\n&7lobbies.", "enchanted": false },
    { "id": "arrow", "texture": "img/bedwars/arrow.png", "apiKey": "prestige_projectile_trail", "rawCost": "&a85 Snoring Nachos\n&685 Bowls of Nightmare Noodles\n&d85 Dreamcakes\n&c85 Jars of Soul Salsa", "baseTitle": "Prestigious Projectile Trail", "rawName": "&aPrestigious Projectile Trail", "baseLore": "&8New Cosmetic\n\n&7The particle trail matches the color\n&7of your current Prestige!", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/tophat.png", "apiKey": "prestige_island_topper", "rawCost": "&a75 Snoring Nachos\n&675 Bowls of Nightmare Noodles\n&d75 Dreamcakes\n&c75 Jars of Soul Salsa", "baseTitle": "Prestigious Island Topper", "rawName": "&aPrestigious Island Topper", "baseLore": "&8New Cosmetic\n\n&7The Island Topper matches the color\n&7of your current Prestige!", "enchanted": false },
    { "id": "diamond", "texture": "img/bedwars/diamond.png", "apiKey": "dream_of_prestige", "costVal": 90, "rawCost": "&e90 Ticket Tarts", "baseTitle": "Dream of Prestige", "rawName": "&aDream of Prestige", "baseLore": "&8Feast Extension\n\n&7Lucid will dream up 3 new prestigious\n&7cosmetics that can be purchased:\n &a1. &6Prestigious &7Island Topper\n &a2. &6Prestigious &7Projectile Trail\n &a3. &6Prestige Ascension &7Cloak", "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "wooden_sword", "texture": "img/bedwars/wooden_sword.png", "apiKey": "golden_starting_sword", "costVal": 95, "rawCost": "&e95 Ticket Tarts", "baseTitle": "Golden Starting Sword", "rawName": "&aGolden Starting Sword", "baseLore": "&8Cosmetic Upgrade\n\n&7Spawn with a golden sword look.", "enchanted": false },
    null, null, null,

    glass, glass, null, null, null,
    { "id": "glistering_melon", "texture": "img/bedwars/glistering_melon.png", "apiKey": "dessert_boon", "isBoon": true, "costVal": 100, "rawCost": "&e100 Ticket Tarts", "baseTitle": "Dessert Boon", "rawName": "&aDessert Boon", "baseLore": "&8The Final Boon\n\n&7Earn an extra &b+1% Bed Wars XP&7.", "stack": 5, "enchanted": false },
    null, null, null
  ]
};

const defaultItemsBackup = JSON.parse(JSON.stringify(menuConfig.data));
const starMap = {
  '✰': 'hollow',
  '✯': 'nautical',
  '✦': 'four_pointed', 
  '✥': 'four_clubs',
  '✵': 'pinwheel',
  '✫': 'black_open',
  '✭': 'black_outlined',
  '⚝': 'white_outlined',
  '✪': 'white_circled',
  '❀': 'flower'
};
let isLivePlayerLoaded = false;

function formatNumberCompact(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return num.toLocaleString();
}

function parseMinecraftColors(text) {
  if (!text || text.trim() === '') return '&nbsp;';
  const colorMap = { 
    '0': '#000000', '1': '#0000AA', '2': '#00AA00', '3': '#00AAAA', 
    '4': '#AA0000', '5': '#AA00AA', '6': '#FFAA00', '7': '#AAAAAA', 
    '8': '#555555', '9': '#5555FF', 'a': '#55FF55', 'b': '#55FFFF', 
    'c': '#FF5555', 'd': '#FF55FF', 'e': '#FFFF55', 'f': '#FFFFFF' 
  };
  
  let html = '';
  let state = { color: '#AAAAAA', bold: false, italic: false, underline: false, strikethrough: false };

  function buildStyleString(s) {
    let styles = `color: ${s.color};`;
    if (s.bold) styles += ' font-weight: bold;';
    if (s.italic) styles += ' font-style: italic;';
    let decoration = [];
    if (s.underline) decoration.push('underline');
    if (s.strikethrough) decoration.push('line-through');
    if (decoration.length > 0) {
      styles += ` text-decoration: ${decoration.join(' ')}; text-decoration-skip-ink: none;`;
    }
    return styles;
  }

  let parts = text.split(/(?=[&§][0-9a-flmno-r])/i);
  for (let part of parts) {
    if ((part.startsWith('&') || part.startsWith('§')) && part.length >= 2) {
      let code = part[1].toLowerCase();
      let textContent = part.substring(2);
      if (colorMap[code]) { 
        state.color = colorMap[code]; 
      } 
      else if (code === 'l') { state.bold = true; } 
      else if (code === 'm') { state.strikethrough = true; }
      else if (code === 'n') { state.underline = true; }
      else if (code === 'o') { state.italic = true; }
      else if (code === 'r') { 
        state.color = '#AAAAAA'; 
        state.bold = state.italic = state.underline = state.strikethrough = false;
      }

      for (const [symbol, filename] of Object.entries(starMap)) {
        if (textContent.includes(symbol)) {
          textContent = textContent.replaceAll(symbol, `<span class="custom-star" style="-webkit-mask-image: url('img/bedwars/stars/${filename}.png'); mask-image: url('img/bedwars/stars/${filename}.png');"></span>`);
        }
      }

      html += `<span style="${buildStyleString(state)}">${textContent}</span>`;
    } else {
      let textContent = part;
      for (const [symbol, filename] of Object.entries(starMap)) {
        if (textContent.includes(symbol)) {
          textContent = textContent.replaceAll(symbol, `<span class="custom-star" style="-webkit-mask-image: url('img/bedwars/stars/${filename}.png'); mask-image: url('img/bedwars/stars/${filename}.png');"></span>`);
        }
      }
      html += `<span style="${buildStyleString(state)}">${textContent}</span>`;
    }
  }
  return html;
}

function renderGrid() {
  const grid = document.getElementById('menu-grid');
  grid.style.setProperty('--cols', menuConfig.cols);
  grid.style.setProperty('--rows', menuConfig.rows);
  
  let html = '';
  const totalSlots = menuConfig.cols * menuConfig.rows;
  
  const defaultFallbackImg = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'diamond'}) : '';

  for (let i = 0; i < totalSlots; i++) {
    const item = menuConfig.data[i];
    if (!item) {
      html += `<div class="slot" data-index="${i}"></div>`;
    } else {
      let texture = item.texture;
      if (item.isLocked) {
        texture = "img/skywars/coal_block.png";
      } else if (!item.isLocked && item.texture) {
        texture = item.texture;
      } else {
        texture = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: item.originalId || item.id}) : defaultFallbackImg;
      }
      
      const itemToRender = { ...item };
      if (item.isLocked) {
        delete itemToRender.stack;
        itemToRender.id = "coal_block"; 
      }

      const slotHtml = typeof MCEngine !== 'undefined' 
        ? MCEngine.makeSlotHtml(itemToRender, texture)
        : `<div class="slot"><img src="${texture}"></div>`;
      
      html += slotHtml.replace('<div class="slot', `<div class="slot" data-index="${i}"`);
    }
  }
  grid.innerHTML = html;
  updateSelectedVisuals();
}

function updateSelectedVisuals() {
  document.querySelectorAll('.slot').forEach(el => {
    const idx = parseInt(el.getAttribute('data-index'));
    
    // Wipe inline tracking styles
    el.style.removeProperty('background-color');
    el.style.removeProperty('box-shadow');
    el.style.removeProperty('z-index');

    if (selectedNodes.has(idx)) {
        el.style.setProperty('background-color', 'rgba(85, 255, 255, 0.6)', 'important');
        el.style.setProperty('box-shadow', 'inset 0 0 10px rgba(0, 0, 0, 0.8)', 'important');
        el.style.setProperty('z-index', '3', 'important');
    } else if (currentPathNodes.has(idx)) {
        el.style.setProperty('background-color', 'rgba(85, 255, 85, 0.45)', 'important');
        el.style.setProperty('box-shadow', 'inset 0 0 6px rgba(0, 0, 0, 0.5)', 'important');
        el.style.setProperty('z-index', '2', 'important');
    }
  });
}

function closePathPanel() {
  const panel = document.getElementById('path-side-panel');
  if (panel) panel.style.display = 'none';
  selectedNodes.clear();
  currentPathNodes.clear();
  updateSelectedVisuals();
}

function getBaseItemTextureUrl(idx, item) {
  const defaultItem = defaultItemsBackup[idx] || item;
  if (defaultItem.texture) return defaultItem.texture;
  if (typeof MCEngine !== 'undefined' && typeof MCEngine.getApiFallback === 'function') {
    return MCEngine.getApiFallback({id: defaultItem.originalId || defaultItem.id});
  }
  return typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'diamond'}) : '';
}

function handleSlotClick(index) {
  const targetItem = menuConfig.data[index];
  if (!targetItem || !targetItem.apiKey || targetItem.apiKey === "glass") return;
  if (targetItem.apiKey === "feastfoods_cauldron") return;

  if (isMultiSelect) {
    if (selectedNodes.has(index)) {
        selectedNodes.delete(index);
    } else {
        selectedNodes.add(index);
    }
  } else {
    if (selectedNodes.has(index)) {
        selectedNodes.clear();
    } else {
        selectedNodes.clear();
        selectedNodes.add(index);
    }
  }

  if (selectedNodes.size === 0) {
    closePathPanel();
    return;
  }

  calculateCombinedPaths();
}

function renderUnlockedPanel() {
  const panel = document.getElementById('path-side-panel');
  const targetNameEl = document.getElementById('path-target-name');
  const stepsContainer = document.getElementById('path-steps-container');
  const totalCostEl = document.getElementById('path-total-cost');
  const defaultFallbackImg = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'diamond'}) : '';

  currentPathNodes.clear();
  updateSelectedVisuals();

  let titleStr = "Selected Item";
  let imgStr = defaultFallbackImg;
  let headerFallback = defaultFallbackImg;
  
  if(selectedNodes.size === 1) {
      const idx = Array.from(selectedNodes)[0];
      const item = menuConfig.data[idx];
      titleStr = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(item.baseTitle) : item.baseTitle;
      imgStr = getBaseItemTextureUrl(idx, item);
      headerFallback = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: item.originalId || item.id}) : defaultFallbackImg;
  } else {
      titleStr = `${selectedNodes.size} Items Selected`;
  }

  targetNameEl.innerHTML = `
    <div class="path-header-badge">
      <img src="${imgStr}" alt="" onerror="this.onerror=null; this.src='${headerFallback}'">
      <div style="overflow:hidden;">
        <div class="path-header-title">${titleStr}</div>
        <div style="font-size:11px; color:var(--text-2);">Progression</div>
      </div>
    </div>
  `;

  stepsContainer.innerHTML = `
    <div class="path-unlocked-tag">✓ Already Unlocked</div>
    <div style="font-size:12px; color:var(--text-2); padding: 6px 2px; text-align:center;">
      The selected unlock(s) are already active.
    </div>
  `;

  totalCostEl.innerHTML = '<div style="color:var(--stat-green);">0</div>';
  panel.style.display = 'flex';
}

function renderPathPanel(pathIndices) {
  const panel = document.getElementById('path-side-panel');
  const targetNameEl = document.getElementById('path-target-name');
  const stepsContainer = document.getElementById('path-steps-container');
  const totalCostEl = document.getElementById('path-total-cost');
  const defaultFallbackImg = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'diamond'}) : '';

  let titleStr = "Selected Unlock";
  let imgStr = defaultFallbackImg;
  let headerFallback = defaultFallbackImg;

  if(selectedNodes.size === 1) {
      const idx = Array.from(selectedNodes)[0];
      const item = menuConfig.data[idx];
      titleStr = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(item.baseTitle) : item.baseTitle;
      imgStr = getBaseItemTextureUrl(idx, item);
      headerFallback = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: item.originalId || item.id}) : defaultFallbackImg;
  } else {
      titleStr = `${selectedNodes.size} Items Selected`;
  }

  targetNameEl.innerHTML = `
    <div class="path-header-badge">
      <img src="${imgStr}" alt="" onerror="this.onerror=null; this.src='${headerFallback}'">
      <div style="overflow:hidden;">
        <div class="path-header-title">${titleStr}</div>
        <div style="font-size:11px; color:var(--text-2);">${pathIndices.length} step${pathIndices.length === 1 ? '' : 's'} away</div>
      </div>
    </div>
  `;

  let reqTarts = 0, reqCakes = 0, reqSalsa = 0, reqNoodles = 0, reqNachos = 0;
  let stepsHtml = '';

  pathIndices.forEach((idx, stepNum) => {
    const it = menuConfig.data[idx];
    const stepTexture = getBaseItemTextureUrl(idx, it); 
    const trueId = it.originalId || it.id;
    const itemFallback = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: trueId}) : defaultFallbackImg;

    if (it.rawCost && it.rawCost.toLowerCase().includes("free")) {
      return; 
    }

    const plainCost = it.rawCost ? it.rawCost.replace(/&[0-9a-fk-or]/gi, '') : '';
    
    let tMatch = plainCost.match(/([0-9,]+)\s*(Ticket\s)?Tarts?/i);
    if (!tMatch) {
      tMatch = plainCost.match(/([0-9,]+)\s*Ticket\sTart/i);
    }
    
    let val = 0;
    if (tMatch) {
      val = parseInt(tMatch[1].replace(/,/g, ''));
      reqTarts += val;
    } else if (it.costVal) {
      val = it.costVal;
      reqTarts += val;
    }

    const cMatch = plainCost.match(/([0-9,]+)\s*Dreamcakes?/i);
    if (cMatch) reqCakes += parseInt(cMatch[1].replace(/,/g, ''));

    const sMatch = plainCost.match(/([0-9,]+)\s*Jars?\sof\sSoul\sSalsa/i);
    if (sMatch) reqSalsa += parseInt(sMatch[1].replace(/,/g, ''));

    const nMatch = plainCost.match(/([0-9,]+)\s*Bowls?\sof\sNightmare\sNoodles/i);
    if (nMatch) reqNoodles += parseInt(nMatch[1].replace(/,/g, ''));

    const naMatch = plainCost.match(/([0-9,]+)\s*Snoring\sNachos/i);
    if (naMatch) reqNachos += parseInt(naMatch[1].replace(/,/g, ''));

    let shortCost = it.rawCost;
    
    if (!shortCost && val > 0) {
      shortCost = `&e${val} Ticket Tarts`;
    }
    
    if (shortCost) {
      shortCost = shortCost
        .replace(/Jars of Soul Salsa/gi, 'Salsa')
        .replace(/Bowls of Nightmare Noodles/gi, 'Noodles')
        .replace(/Snoring Nachos/gi, 'Nachos')
        .replace(/Ticket Tarts/gi, 'Tarts')
        .replace(/Ticket Tart/gi, 'Tart');

      shortCost = shortCost.replace(/\n/g, '\n');
    }

    let formattedCost = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(shortCost || '') : (shortCost || '');

    formattedCost = formattedCost.replace(/color:\s*#FFFF55/gi, 'color: var(--stat-yellow)');
    formattedCost = formattedCost.replace(/color:\s*#FF55FF/gi, 'color: var(--stat-pink)');
    formattedCost = formattedCost.replace(/color:\s*#FF5555/gi, 'color: var(--stat-red, #ef4444)');
    formattedCost = formattedCost.replace(/color:\s*#FFAA00/gi, 'color: var(--stat-gold)');
    formattedCost = formattedCost.replace(/color:\s*#55FF55/gi, 'color: var(--stat-green)');

    let formattedTitle = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(it.baseTitle) : it.baseTitle;

    stepsHtml += `
      <div class="path-step-item">
        <div class="path-step-left">
          <img class="path-step-img" src="${stepTexture}" alt="" onerror="this.onerror=null; this.src='${itemFallback}'">
          <span class="path-step-name">${stepNum + 1}. ${formattedTitle}</span>
        </div>
        <div class="path-step-cost">${formattedCost}</div>
      </div>
    `;
  });

  stepsContainer.innerHTML = stepsHtml;

  let totalHtml = '';
  
  if (showRawMats) {
      let tickets = (reqTarts * 750) + (reqCakes * 500) + (reqSalsa * 500) + (reqNoodles * 500) + (reqNachos * 500);
      let shopSpice = reqCakes * 550;
      let ironEssence = reqCakes * 4000;
      let forgeCoal = reqCakes * 15;
      let playerSouls = reqSalsa * 40;
      let enderDust = reqSalsa * 100;
      let potionBottles = reqSalsa * 5;
      let voidHusks = reqNoodles * 30;
      let goldEssence = reqNoodles * 400;
      let bedSheets = reqNoodles * 20;
      let emeraldEssence = reqNachos * 35;
      let diamondEssence = reqNachos * 150;
      let netherStars = reqNachos * 5;

      if(tickets > 0) totalHtml += `<div style="color:var(--stat-aqua);">${tickets.toLocaleString()} Tickets</div>`;
      if(shopSpice > 0) totalHtml += `<div style="color:#ef4444;">${shopSpice.toLocaleString()} Shop Spice</div>`;
      if(ironEssence > 0) totalHtml += `<div style="color:var(--text);">${ironEssence.toLocaleString()} Iron Essence</div>`;
      if(forgeCoal > 0) totalHtml += `<div style="color:#ffa500;">${forgeCoal.toLocaleString()} Forge Coal</div>`;
      if(playerSouls > 0) totalHtml += `<div style="color:#ef4444;">${playerSouls.toLocaleString()} Player Souls</div>`;
      if(enderDust > 0) totalHtml += `<div style="color:#00aaaa;">${enderDust.toLocaleString()} Ender Dust</div>`;
      if(potionBottles > 0) totalHtml += `<div style="color:var(--text);">${potionBottles.toLocaleString()} Potion Bottles</div>`;
      if(voidHusks > 0) totalHtml += `<div style="color:#a855f7;">${voidHusks.toLocaleString()} Void Husks</div>`;
      if(goldEssence > 0) totalHtml += `<div style="color:#ffa500;">${goldEssence.toLocaleString()} Gold Essence</div>`;
      if(bedSheets > 0) totalHtml += `<div style="color:var(--text);">${bedSheets.toLocaleString()} Bed Sheets</div>`;
      if(emeraldEssence > 0) totalHtml += `<div style="color:#22c55e;">${emeraldEssence.toLocaleString()} Emerald Essence</div>`;
      if(diamondEssence > 0) totalHtml += `<div style="color:#00aaaa;">${diamondEssence.toLocaleString()} Diamond Essence</div>`;
      if(netherStars > 0) totalHtml += `<div style="color:#3b82f6;">${netherStars.toLocaleString()} Nether Stars</div>`;
  } else {
      if (reqTarts > 0) totalHtml += `<div style="color:var(--stat-yellow);">${reqTarts.toLocaleString()} ${reqTarts===1?'Tart':'Tarts'}</div>`;
      if (reqCakes > 0) totalHtml += `<div style="color:var(--stat-pink);">${reqCakes.toLocaleString()} ${reqCakes===1?'Dreamcake':'Dreamcakes'}</div>`;
      if (reqSalsa > 0) totalHtml += `<div style="color:#ef4444;">${reqSalsa.toLocaleString()} Salsa</div>`;
      if (reqNoodles > 0) totalHtml += `<div style="color:var(--stat-gold);">${reqNoodles.toLocaleString()} Noodles</div>`;
      if (reqNachos > 0) totalHtml += `<div style="color:var(--stat-green);">${reqNachos.toLocaleString()} Nachos</div>`;
  }

  if (totalHtml === '') totalHtml = '<div style="color:var(--stat-green);">Free</div>';

  totalCostEl.innerHTML = `<div style="display:flex; flex-direction:column; align-items:flex-end; gap:2px;">${totalHtml}</div>`;
  panel.style.display = 'flex';
}

function calculateCombinedPaths() {
  let allRemaining = new Set();
  let anyLocked = false;
  let globalDepths = {};
  
  let queue = [{ current: 5, depth: 0 }];
  let visitedBFS = new Set([5]);
  globalDepths[5] = 0;

  while(queue.length > 0) {
      const { current, depth } = queue.shift();
      const r = Math.floor(current / menuConfig.cols);
      const c = current % menuConfig.cols;
      const neighbours = [ { r: r - 1, c: c }, { r: r + 1, c: c }, { r: r, c: c - 1 }, { r: r, c: c + 1 } ];

      for (const nb of neighbours) {
          if (nb.r >= 0 && nb.r < menuConfig.rows && nb.c >= 0 && nb.c < menuConfig.cols) {
              const nextIdx = nb.r * menuConfig.cols + nb.c;
              const nextItem = menuConfig.data[nextIdx];
              if (nextItem && nextItem.apiKey && nextItem.apiKey !== "glass" && nextItem.apiKey !== "feastfoods_cauldron" && !visitedBFS.has(nextIdx)) {
                  visitedBFS.add(nextIdx);
                  globalDepths[nextIdx] = depth + 1;
                  queue.push({ current: nextIdx, depth: depth + 1 });
              }
          }
      }
  }

  selectedNodes.forEach(targetIndex => {
      let pQueue = [{ current: 5, path: [5] }];
      let pVisited = new Set([5]);
      let shortestPath = null;

      while (pQueue.length > 0) {
          const { current, path } = pQueue.shift();
          if (current === targetIndex) {
              shortestPath = path;
              break;
          }
          const r = Math.floor(current / menuConfig.cols);
          const c = current % menuConfig.cols;
          const neighbours = [ { r: r - 1, c: c }, { r: r + 1, c: c }, { r: r, c: c - 1 }, { r: r, c: c + 1 } ];

          for (const nb of neighbours) {
              if (nb.r >= 0 && nb.r < menuConfig.rows && nb.c >= 0 && nb.c < menuConfig.cols) {
                  const nextIdx = nb.r * menuConfig.cols + nb.c;
                  const nextItem = menuConfig.data[nextIdx];
                  if (nextItem && nextItem.apiKey && nextItem.apiKey !== "glass" && nextItem.apiKey !== "feastfoods_cauldron" && !pVisited.has(nextIdx)) {
                      pVisited.add(nextIdx);
                      pQueue.push({ current: nextIdx, path: [...path, nextIdx] });
                  }
              }
          }
      }

      if (!shortestPath) shortestPath = [targetIndex];
      
      let targetLocked = false;
      for (let i = 0; i < shortestPath.length; i++) {
          const item = menuConfig.data[shortestPath[i]];
          // Force path calculation if no live player is loaded, OR if the item is locked
          if (!isLivePlayerLoaded || (item && item.isLocked)) {
              targetLocked = true;
              anyLocked = true;
              for (let j = i; j < shortestPath.length; j++) {
                  allRemaining.add(shortestPath[j]);
              }
              break;
          }
      }
  });

  if (!anyLocked) {
      currentPathNodes.clear();
      renderUnlockedPanel();
  } else {
      let sortedRemaining = Array.from(allRemaining).sort((a,b) => globalDepths[a] - globalDepths[b]);
      currentPathNodes = new Set(sortedRemaining);
      updateSelectedVisuals();
      renderPathPanel(sortedRemaining);
  }
}

function resetToDefault() {
  isLivePlayerLoaded = false;
  closePathPanel();
  menuConfig.data = JSON.parse(JSON.stringify(defaultItemsBackup));
  menuConfig.data.forEach(item => {
    if (item && item.apiKey !== "glass") {
      item.isLocked = false;

      if (item.apiKey === "feastfoods_cauldron") {
        item.rawLore = item.baseLore
          .replace("{SOUL_SALSA}", "0")
          .replace("{NIGHTMARE_NOODLES}", "0")
          .replace("{TICKET_TARTS}", "0")
          .replace("{SNORING_NACHOS}", "0")
          .replace("{DREAMCAKES}", "0");
      } else {
        const costText = item.rawCost ? `\n\n&7Cost:\n${item.rawCost}` : '';
        item.rawLore = (item.baseLore || '') + costText + "\n\n&aUNLOCKED";
      }
    }
  });

  const defaultCard = document.getElementById('default-info-card');
  const summaryPanel = document.getElementById('player-summary-panel');
  if (defaultCard) defaultCard.style.display = 'flex';
  if (summaryPanel) summaryPanel.style.display = 'none';

  const sideTitle = document.getElementById('side-panel-title');
  if (sideTitle) sideTitle.textContent = "Tree Overview";

  const setLbl = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setLbl('lbl-1', 'Unlocks');
  setLbl('lbl-2', 'Spent');
  setLbl('lbl-3', 'Main Path Items');
  setLbl('lbl-4', 'Branch Items');

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setVal('bw-val-1', '51 / 51');
  setVal('bw-val-2', '1,051 Tarts');
  setVal('bw-val-3', '885 Dreamcakes');
  setVal('bw-val-4', '750 Salsa');
  setVal('bw-val-5', '545 Noodles');
  setVal('bw-val-6', '755 Nachos');
  setVal('bw-val-6b', '2,218,500 Tickets');
  setVal('bw-val-7', '21 / 21');
  setVal('bw-val-8', '39 / 39');
  setVal('stash-tickets', '');

  setVal('stash-tarts', '');
  setVal('stash-cakes', '');
  setVal('stash-salsa', '');
  setVal('stash-noodles', '');
  setVal('stash-nachos', '');

  const statusEl = document.getElementById('search-status');
  if (statusEl) {
    statusEl.textContent = "Previewing all max unlocked items";
    statusEl.className = "status-gray";
  }

  renderGrid();
}

function getSlumberItem(obj, exactKey) {
  if (!obj) return 0;
  let total = 0;
  for (const key in obj) {
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      total += getSlumberItem(obj[key], exactKey);
    } else if (key === exactKey && typeof obj[key] === 'number') {
      total += obj[key];
    }
  }
  return total;
}

async function fetchPlayerUnlocks(searchTerm) {
  if (!searchTerm) return;
  closePathPanel();
  const statusEl = document.getElementById('search-status');
  if (statusEl) {
    statusEl.textContent = "Loading player stats...";
    statusEl.className = "status-gray";
  }

  if (typeof window.showLoader === 'function') {
    window.showLoader("Loading Bedwars Dreamfeast...");
  }

  try {
    const data = await LitAPI.player(searchTerm);   // one request; friendly errors (not found, Hypixel down, rate limit)

    isLivePlayerLoaded = true;
    history.replaceState(null, '', '?player=' + encodeURIComponent(data.username)); // keeps the URL shareable

    const bwData = data.bedwars || {};
    const boonMap = bwData.boon || {};
    const dreamfeastMap = bwData.dreamfeast || {};
    const togglesMap = bwData.toggles || {};
    
    const slumb = bwData.slumber || {};
    const userSalsa = getSlumberItem(slumb, "slumber_item_soul_salsa");
    const userNoodles = getSlumberItem(slumb, "slumber_item_nightmare_noodles");
    const userTarts = getSlumberItem(slumb, "slumber_item_ticket_tart");
    const userNachos = getSlumberItem(slumb, "slumber_item_snoring_nachos");
    const userCakes = getSlumberItem(slumb, "slumber_item_dreamcake");
    let userTickets = slumb.slumber_ticket !== undefined ? slumb.slumber_ticket : (slumb.tickets || 0);

    const avatarImg = document.getElementById('player-avatar-img');
    if (avatarImg) {
      avatarImg.src = `https://visage.surgeplay.com/bust/${data.uuid}`;
      avatarImg.onerror = function() {
        this.src = `https://vzge.me/bust/${data.uuid}.png`;
      };
    }

    const rankHtml = typeof formatRankHtml === 'function' ? formatRankHtml(data.rank, data.rankPlusColor, data.monthlyRankColor) : '';
    const lvlBadge = document.getElementById('player-level-badge');
    
    if (lvlBadge) {
      if (bwData.levelFormatted && bwData.levelFormatted.includes('<span')) {
        lvlBadge.innerHTML = bwData.levelFormatted;
      } else {
        lvlBadge.innerHTML = typeof parseMinecraftColors === 'function' 
            ? parseMinecraftColors(bwData.levelFormatted || `[${bwData.level || 1}✫]`) 
            : (bwData.levelFormatted || `[${bwData.level || 1}✫]`);
      }
    }

    const rankEl = document.getElementById('player-rank-html');
    if (rankEl) rankEl.innerHTML = rankHtml;
    const uText = document.getElementById('player-username-text');
    if (uText) {
      uText.textContent = data.username;
      uText.style.color = typeof getRankBaseColourHex === 'function' ? getRankBaseColourHex(data.rank, data.monthlyRankColor) : '#AAAAAA';
      uText.dataset.cos = data.uuid || '';   // supporter look (lit-cosmetics.js)

      uText.parentNode.querySelectorAll('.guild-tag').forEach(e => e.remove());
      if (data.guildTag && typeof guildTagHTML === 'function') {
        uText.insertAdjacentHTML('afterend', guildTagHTML(data.guildTag, data.guildColor));
      }
    }

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setVal('pill-wins', (bwData.wins || 0).toLocaleString());
    setVal('pill-finals', (bwData.final_kills || 0).toLocaleString());
    setVal('pill-fkdr', bwData.fkdr || "0.00");
    setVal('pill-tokens', typeof formatNumberCompact === 'function' ? formatNumberCompact(bwData.coins || 0) : (bwData.coins || 0));

    let unlockedCount = 0;
    
    let spentTarts = 0;
    let spentCakes = 0;
    let spentSalsa = 0;
    let spentNoodles = 0;
    let spentNachos = 0;

    let mainUnlocked = 0;
    let branchUnlocked = 0;

    menuConfig.data.forEach(item => {
      if (!item || !item.apiKey) return;
      if (item.apiKey === "glass") return;

      if (item.apiKey === "feastfoods_cauldron") {
        item.rawLore = item.baseLore
          .replace("{SOUL_SALSA}", userSalsa.toLocaleString())
          .replace("{NIGHTMARE_NOODLES}", userNoodles.toLocaleString())
          .replace("{TICKET_TARTS}", userTarts.toLocaleString())
          .replace("{SNORING_NACHOS}", userNachos.toLocaleString())
          .replace("{DREAMCAKES}", userCakes.toLocaleString());
        item.isLocked = false;
        return;
      }

      const key = item.apiKey;
      const keyLower = key.toLowerCase();

      const isUnlocked = Boolean(
        boonMap[key] || 
        boonMap[keyLower] ||
        boonMap[key.replace('_boon', '')] ||
        dreamfeastMap[key] || 
        dreamfeastMap[keyLower] || 
        dreamfeastMap[`${key}_boon`] ||
        togglesMap[key] ||
        togglesMap[keyLower]
      );

      const titleBase = item.baseTitle || item.rawName;

      if (isUnlocked) {
        unlockedCount++;
        
        if (item.costVal !== undefined) {
          mainUnlocked++;
          spentTarts += item.costVal;
        } else {
          branchUnlocked++;
        }

        if (item.rawCost) {
            const plain = item.rawCost.replace(/&./g, '');
            const cMatch = plain.match(/([0-9,]+)\s*Dreamcakes/i);
            if (cMatch) spentCakes += parseInt(cMatch[1].replace(/,/g, ''));
            const sMatch = plain.match(/([0-9,]+)\s*Jars/i);
            if (sMatch) spentSalsa += parseInt(sMatch[1].replace(/,/g, ''));
            const nMatch = plain.match(/([0-9,]+)\s*Bowls/i);
            if (nMatch) spentNoodles += parseInt(nMatch[1].replace(/,/g, ''));
            const naMatch = plain.match(/([0-9,]+)\s*Snoring/i);
            if (naMatch) spentNachos += parseInt(naMatch[1].replace(/,/g, ''));
        }
        
        item.id = item.originalId || item.id;
        item.isLocked = false;
        item.rawName = `&a${titleBase}`;
        item.rawLore = (item.baseLore || '') + `\n\n&aUNLOCKED`;
      } else {
        if (!item.originalId) item.originalId = item.id;
        item.id = "coal_block";
        item.isLocked = true;
        item.rawName = `&c${titleBase}`;
        item.rawLore = (item.baseLore || '') + `\n\n&7Cost:\n${item.rawCost || ''}\n\n&cLocked!\n&eClick to show unlock path`;
      }
    });

    const sideTitle = document.getElementById('side-panel-title');
    if (sideTitle) sideTitle.textContent = "Dreamfeast Progress";

    const totalTicketsSpent = (spentTarts * 750) + ((spentCakes + spentSalsa + spentNoodles + spentNachos) * 500);

    setVal('bw-val-1', `${unlockedCount} / 51`);
    setVal('bw-val-2', `${spentTarts.toLocaleString()} / 1,051 Tarts`);
    setVal('bw-val-3', `${spentCakes.toLocaleString()} / 885 Dreamcakes`);
    setVal('bw-val-4', `${spentSalsa.toLocaleString()} / 750 Salsa`);
    setVal('bw-val-5', `${spentNoodles.toLocaleString()} / 545 Noodles`);
    setVal('bw-val-6', `${spentNachos.toLocaleString()} / 755 Nachos`);
    setVal('bw-val-6b', `${totalTicketsSpent.toLocaleString()} / 2.2M Tickets`);
    setVal('bw-val-7', `${mainUnlocked} / 21`);
    setVal('bw-val-8', `${branchUnlocked} / 39`);

    document.getElementById('lbl-2').textContent = "Spent";

    setVal('stash-tickets', `${userTickets.toLocaleString()}`);
    setVal('stash-tarts', `${userTarts.toLocaleString()}`);
    setVal('stash-cakes', `${userCakes.toLocaleString()}`);
    setVal('stash-salsa', `${userSalsa.toLocaleString()}`);
    setVal('stash-noodles', `${userNoodles.toLocaleString()}`);
    setVal('stash-nachos', `${userNachos.toLocaleString()}`);

    const defaultCard = document.getElementById('default-info-card');
    const summaryPanel = document.getElementById('player-summary-panel');
    if (defaultCard) defaultCard.style.display = 'none';
    if (summaryPanel) summaryPanel.style.display = 'flex';

    if (statusEl) {
      statusEl.textContent = `Showing Dreamfeast unlocks for ${data.username}`;
      statusEl.insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(data.fetchedAt));
      statusEl.className = "status-green";
    }
    renderGrid();

  } catch (e) {
    console.error("Fetch error:", e);
    if (statusEl) {
      statusEl.textContent = e.message || "Failed to fetch player data.";
      statusEl.className = "status-red";
    }
  } finally {
    if (typeof window.hideLoader === 'function') {
      window.hideLoader();
    }
  }
}

let bedwarsTour = null;
if (typeof LitTour !== 'undefined') {
  bedwarsTour = new LitTour('bedwars', [
    {
      target: '#player-input',
      title: 'Search Player',
      desc: 'Enter any username or UUID to inspect live tree unlocks, Tickets spent, and stats.',
      position: 'bottom'
    },
    {
      target: '#stats-side-panel',
      title: 'Tree & Player Stats',
      desc: "Displays total Dreamfeast tree costs by default, and switches to live Bed Wars summary stats when loaded.",
      position: 'top'
    },
    {
      target: '.slot[data-index="14"]',
      fallbackTarget: '.slot[data-index="41"]',
      title: 'Click to Pathfind',
      desc: 'Click an item to calculate its shortest continuous unlock path and required tickets!',
      position: 'top',
      interactive: true,
      pad: 4,
      onShow: () => closePathPanel()
    }
  ]);
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('display-title').innerText = menuConfig.title;
  resetToDefault();

  document.getElementById('path-settings-btn').addEventListener('click', (e) => {
      const menu = document.getElementById('path-settings-menu');
      menu.style.display = menu.style.display === 'none' ? 'flex' : 'none';
      e.stopPropagation();
  });

  document.addEventListener('click', (e) => {
      const menu = document.getElementById('path-settings-menu');
      if(menu && e.target.id !== 'path-settings-btn' && !menu.contains(e.target)) {
          menu.style.display = 'none';
      }
  });

  document.getElementById('toggle-multiselect').addEventListener('change', (e) => {
      isMultiSelect = e.target.checked;
      if(!isMultiSelect && selectedNodes.size > 1) {
          const first = Array.from(selectedNodes)[0];
          selectedNodes.clear();
          if(first !== undefined) selectedNodes.add(first);
          updateSelectedVisuals();
          if (selectedNodes.size > 0) calculateCombinedPaths();
      }
  });

  document.getElementById('toggle-raw-mats').addEventListener('change', (e) => {
      showRawMats = e.target.checked;
      if(selectedNodes.size > 0) calculateCombinedPaths();
  });

  document.getElementById('search-btn').addEventListener('click', () => {
    fetchPlayerUnlocks(document.getElementById('player-input').value.trim());
  });

  document.getElementById('reset-btn').addEventListener('click', () => {
    document.getElementById('player-input').value = '';
    resetToDefault();
  });

  document.getElementById('player-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      fetchPlayerUnlocks(document.getElementById('player-input').value.trim());
    }
  });

  document.getElementById('menu-grid').addEventListener('click', (e) => {
    const slotEl = e.target.closest('.slot');
    if (!slotEl) return;
    const index = parseInt(slotEl.getAttribute('data-index'), 10);
    if (!isNaN(index)) {
      if (bedwarsTour && bedwarsTour.active) {
        bedwarsTour.skip();
      }
      handleSlotClick(index);
    }
  });

  // Deep-link: /bedwars?player=NAME loads that player straight away
  const urlPlayer = (new URLSearchParams(window.location.search).get('player') || '').trim();
  if (urlPlayer) {
    document.getElementById('player-input').value = urlPlayer;
    fetchPlayerUnlocks(urlPlayer);
  }

  setTimeout(() => {
    if (bedwarsTour && !urlPlayer) bedwarsTour.start(false);
  }, 600);
});

document.addEventListener('tt-format', (e) => {
  const it = e.detail.item;
  
  let formattedName = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(it.rawName || '&f' + it.id) : (it.rawName || '&f' + it.id);
  let h = `<span class="tt-name" style="text-shadow: 2px 2px 2px rgba(0,0,0,0.6);">${formattedName}</span>`;
  
  if (it.rawLore) {
    const lines = it.rawLore.split('\n');
    for (const l of lines) {
      let formattedLine = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(l) : l;
      h += `<span class="tt-line" style="text-shadow: 2px 2px 2px rgba(0,0,0,0.6); min-height: 16px;">${formattedLine}</span>`;
    }
  }
  e.detail.html = h;
});
