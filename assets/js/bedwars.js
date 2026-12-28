/* bedwars.js: the Bed Wars page: tabs, player loading, and the Dreamfeast tree. The trades table, Slumber Hotel and Stats
   tabs are in bedwars-panels.js. Everything comes from the one /api/player answer. */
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
    { "id": "beef", "texture": "img/bedwars/beef.png", "apiKey": "npcskin_cow_pyramid", "rawCost": "&d5 Dreamcakes", "baseTitle": "Cow Pyramid Shopkeeper Skin", "rawName": "&aCow Pyramid Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7Has gone unexplained by physicists\n&7and mathematicians alike for years.", "enchanted": false },
    { "id": "egg", "texture": "img/bedwars/egg.png", "apiKey": "victorydance_chicken_apocalypse", "rawCost": "&d10 Dreamcakes", "baseTitle": "Chicken Apocalypse Victory Dance", "rawName": "&aChicken Apocalypse Victory Dance", "baseLore": "&8New Cosmetic\n\n&7Tons of chickens, lots of eggs, it's\n&7the end of the world unless you like\n&7chicken.\n&8(Originally from Tournament Hall)", "enchanted": false },
    { "id": "egg", "texture": "img/bedwars/egg.png", "apiKey": "npcskin_cluck_stack", "rawCost": "&d20 Dreamcakes", "baseTitle": "Cluck Stack Shopkeeper Skin", "rawName": "&aCluck Stack Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7An entirely explainable phenomenon\n&7by our current understanding of\n&7science.\n&8(Originally from Tournament Hall)", "stack": 5, "enchanted": false },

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
    { "id": "prismarine_shard", "texture": "img/bedwars/prismarine_shard.png", "apiKey": "star_four_pointed", "preview": "star:✦", "rawCost": "&a15 Snoring Nachos\n&d15 Dreamcakes", "baseTitle": "Four-Pointed Prestige Star", "rawName": "&aFour-Pointed Prestige Star", "baseLore": "&8New Cosmetic\n\n&7Customize the star icon in your\n&7prestige.\n\n{PREVIEW}", "enchanted": false },
    { "id": "hopper", "texture": "img/bedwars/hopper.png", "apiKey": "star_hollow", "preview": "star:✰", "rawCost": "&a20 Snoring Nachos\n&d20 Dreamcakes", "baseTitle": "Hollow Prestige Star", "rawName": "&aHollow Prestige Star", "baseLore": "&8New Cosmetic\n\n&7Customize the star icon in your\n&7prestige.\n\n{PREVIEW}", "enchanted": false },
    { "id": "oak_boat", "texture": "img/bedwars/oak_boat.png", "apiKey": "star_nautical", "preview": "star:✯", "rawCost": "&a30 Snoring Nachos\n&d30 Dreamcakes", "baseTitle": "Nautical Prestige Star", "rawName": "&aNautical Prestige Star", "baseLore": "&8New Cosmetic\n\n&7Customize the star icon in your\n&7prestige.\n\n{PREVIEW}", "enchanted": false },

    glass, glass,
    { "id": "barrier", "texture": "img/bedwars/barrier.png", "apiKey": "npcskin_the_everyman", "rawCost": "&a35 Snoring Nachos\n&c35 Jars of Soul Salsa", "baseTitle": "The Everyman Shopkeeper Skin", "rawName": "&aThe Everyman Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7To be everyone is to lack identity.", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/charged_creeper.png", "apiKey": "npcskin_invisible", "rawCost": "&a25 Snoring Nachos\n&c25 Jars of Soul Salsa", "baseTitle": "Invisible Shopkeeper Skin", "rawName": "&aInvisible Shopkeeper Skin", "baseLore": "&8Shopkeeper Cosmetic", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/upside_down.png", "apiKey": "npcskin_you_upside_down", "rawCost": "&a20 Snoring Nachos\n&c20 Jars of Soul Salsa", "baseTitle": "You! Upside-Down Shopkeeper Skin", "rawName": "&aYou! Upside-Down Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7Despite inversion, it's still You!", "enchanted": false },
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
    { "id": "spruce_fence", "texture": "img/bedwars/spruce_fence.png", "apiKey": "prestige_bracket_parenthesis", "preview": "bracket:()", "rawCost": "&c35 Jars of Soul Salsa\n&d35 Dreamcakes", "baseTitle": "Parenthesis Prestige Bracket", "rawName": "&aParenthesis Prestige Bracket", "baseLore": "&8New Cosmetic\n\n&7Customize the brackets in your\n&7prestige.\n\n{PREVIEW}", "enchanted": false },
    { "id": "oak_fence", "texture": "img/bedwars/oak_fence.png", "apiKey": "prestige_bracket_curly_brace", "preview": "bracket:{}", "rawCost": "&c40 Jars of Soul Salsa\n&d40 Dreamcakes", "baseTitle": "Curly Brace Prestige Bracket", "rawName": "&aCurly Brace Prestige Bracket", "baseLore": "&8New Cosmetic\n\n&7Customize the brackets in your\n&7prestige.\n\n{PREVIEW}", "enchanted": false },
    { "id": "birch_fence", "texture": "img/bedwars/birch_fence.png", "apiKey": "prestige_bracket_angled", "preview": "bracket:<>", "rawCost": "&c50 Jars of Soul Salsa\n&d50 Dreamcakes", "baseTitle": "Angled Prestige Bracket", "rawName": "&aAngled Prestige Bracket", "baseLore": "&8New Cosmetic\n\n&7Customize the brackets in your\n&7prestige.\n\n{PREVIEW}", "enchanted": false },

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
    { "id": "ladder", "apiKey": "toggle_bold_numbers", "preview": "bold", "rawCost": "&d50 Dreamcakes", "baseTitle": "Toggle &lBOLD&r Numbers", "rawName": "&aToggle &lBOLD&r&a Numbers", "baseLore": "&8Prestige Formatting\n\n&7Toggle whether you want the\n&7numbers in your Prestige bolded or\n&7not!\n\n{PREVIEW}", "enchanted": false },
    { "id": "rail", "texture": "img/bedwars/rail.png", "apiKey": "toggle_underlined_prestige", "preview": "underline", "rawCost": "&d55 Dreamcakes", "baseTitle": "Toggle &nUnderlined&r Prestiges", "rawName": "&aToggle &nUnderlined&r&a Prestiges", "baseLore": "&8Prestige Formatting\n\n&7Toggle whether you want your\n&7Prestige underlined or not!\n\n{PREVIEW}", "enchanted": false },
    { "id": "powered_rail", "texture": "img/bedwars/powered_rail.png", "apiKey": "toggle_strikethrough_brackets", "preview": "strike", "rawCost": "&d65 Dreamcakes", "baseTitle": "Toggle &mStrikethrough&r Brackets", "rawName": "&aToggle &mStrikethrough&r&a Brackets", "baseLore": "&8Prestige Formatting\n\n&7Toggle whether you want the\n&7brackets in your Prestige\n&7struckthrough or not!\n\n{PREVIEW}", "enchanted": false },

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
    { "id": "player_head", "texture": "img/bedwars/baker.png", "apiKey": "npcskin_aiden_allpillow", "rawCost": "&a65 Snoring Nachos\n&d65 Dreamcakes", "baseTitle": "Aiden Allpillow Shopkeeper Skin", "rawName": "&aAiden Allpillow Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7Anyone who enters Lucid's chamber\n&7is at risk of falling asleep. Aiden\n&7doesn't want to take any chances\n&7falling over.", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/wizard.png", "apiKey": "npcskin_hotel_owner", "rawCost": "&a75 Snoring Nachos\n&d75 Dreamcakes", "baseTitle": "Hotel Owner Shopkeeper Skin", "rawName": "&aHotel Owner Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7He built up the Slumber Hotel to what\n&7it is today along with Lucid.", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/galaxy.png", "apiKey": "npcskin_visions_of_lucid", "rawCost": "&a90 Snoring Nachos\n&d90 Dreamcakes", "baseTitle": "Visions of Lucid Shopkeeper Skin", "rawName": "&aVisions of Lucid Shopkeeper Skin", "baseLore": "&8New Cosmetic\n\n&7The one who originally dreamt up Bed\n&7Wars. At risk of destroying his own\n&7creation, he put himself in an eternal\n&7slumber.", "enchanted": false },

    glass, glass,
    { "id": "feather", "texture": "img/bedwars/feather.png", "apiKey": "prestige_ascension_cloak", "rawCost": "&a100 Snoring Nachos\n&6100 Bowls of Nightmare Noodles\n&d100 Dreamcakes\n&c100 Jars of Soul Salsa", "baseTitle": "Prestige Ascension Cloak", "rawName": "&aPrestige Ascension Cloak", "baseLore": "&8New Lobby Cosmetic\n\n&7Show off your current Bed Wars\n&7Level with this Cloak, available in all\n&7lobbies.", "enchanted": false },
    { "id": "arrow", "texture": "img/bedwars/arrow.png", "apiKey": "projectiletrail_prestigious", "rawCost": "&a85 Snoring Nachos\n&685 Bowls of Nightmare Noodles\n&d85 Dreamcakes\n&c85 Jars of Soul Salsa", "baseTitle": "Prestigious Projectile Trail", "rawName": "&aPrestigious Projectile Trail", "baseLore": "&8New Cosmetic\n\n&7The particle trail matches the color\n&7of your current Prestige!", "enchanted": false },
    { "id": "player_head", "texture": "img/bedwars/tophat.png", "apiKey": "islandtopper_prestigious", "rawCost": "&a75 Snoring Nachos\n&675 Bowls of Nightmare Noodles\n&d75 Dreamcakes\n&c75 Jars of Soul Salsa", "baseTitle": "Prestigious Island Topper", "rawName": "&aPrestigious Island Topper", "baseLore": "&8New Cosmetic\n\n&7The Island Topper matches the color\n&7of your current Prestige!", "enchanted": false },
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

const $id = (id) => document.getElementById(id);
const fmtN = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
const escB = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};

/* ---------------- feastfoods ----------------
   One of each food costs tickets plus these ingredients (amounts per food). Item names, icons and trade rates are in
   MATERIALS; "per" = how many of that item the Dreamfeast swaps for 50 tickets. */
const TRADE_TICKETS = 50;
const MATERIALS = {
  iron_essence: { name: 'Iron Essence', icon: 'iron_ingot', color: '#ffffff', per: 4000 },
  gold_essence: { name: 'Gold Essence', icon: 'gold_ingot', color: '#ffaa00', per: 400 },
  diamond_essence: { name: 'Diamond Essence', icon: 'diamond', color: '#55ffff', per: 150 },
  emerald_essence: { name: 'Emerald Essence', icon: 'emerald', color: '#55ff55', per: 35 },
  shop_spice: { name: 'Shop Spice', icon: 'redstone', color: '#ff5555', per: 550 },
  bed_sheets: { name: 'Bed Sheet', icon: 'paper', color: '#ffffff', per: 20 },
  potion_bottle: { name: 'Potion Bottle', icon: 'glass_bottle', color: '#aaaaaa', per: 5 },
  void_husk: { name: 'Void Husk', icon: 'coal_block', color: '#c04bc0', per: 30 },
  forge_coal: { name: 'Forge Coal', icon: 'coal', color: '#ffaa00', per: 15 },
  player_soul: { name: 'Player Soul', icon: 'skeleton_skull', color: '#ff5555', per: 40 },
  nether_star: { name: 'Nether Star', icon: 'nether_star', color: '#7d7dff', per: 5 },
  ender_dust: { name: 'Ender Dust', icon: 'gunpowder', color: '#00aaaa', per: 100 },
};
const FOODS = {
  tarts: { name: 'Ticket Tart', plural: 'Ticket Tarts', item: 'ticket_tart', color: '--stat-yellow', tickets: 750, needs: {}, match: /([\d,]+)\s*Ticket\s*Tarts?/i },
  cakes: { name: 'Dreamcake', plural: 'Dreamcakes', item: 'dreamcake', color: '--stat-pink', tickets: 500, needs: { shop_spice: 550, iron_essence: 4000, forge_coal: 15 }, match: /([\d,]+)\s*Dreamcakes?/i },
  salsa: { name: 'Soul Salsa', plural: 'Soul Salsa', item: 'soul_salsa', color: '--stat-red', tickets: 500, needs: { player_soul: 40, ender_dust: 100, potion_bottle: 5 }, match: /([\d,]+)\s*Jars?\s*of\s*Soul/i },
  noodles: { name: 'Nightmare Noodles', plural: 'Nightmare Noodles', item: 'nightmare_noodles', color: '--stat-gold', tickets: 500, needs: { void_husk: 30, gold_essence: 400, bed_sheets: 20 }, match: /([\d,]+)\s*Bowls?\s*of\s*Nightmare/i },
  nachos: { name: 'Snoring Nachos', plural: 'Snoring Nachos', item: 'snoring_nachos', color: '--stat-green', tickets: 500, needs: { emerald_essence: 35, diamond_essence: 150, nether_star: 5 }, match: /([\d,]+)\s*Snoring/i },
};
const FOOD_KEYS = Object.keys(FOODS);
const LOCAL_ICONS = { coal_block: 'img/mm/coal_block.png', skeleton_skull: 'img/blitz/items/skeleton_skull.png', gold_ingot: 'img/gold_ingot.png', diamond: 'img/diamond.png' };
const itemIcon = (id) => LOCAL_ICONS[id] || MCEngine.getApiFallback({ id });
const materialIcon = (m) => itemIcon(MATERIALS[m].icon);

/* ---------------- the tree ---------------- */
const ROOT = 5, COLS = menuConfig.cols;
const TREE = [];                                   // indexes of the real unlocks (no glass, no cauldron)
menuConfig.data.forEach((it, i) => {
  if (!it || it.apiKey === 'glass') return;
  it.icon = it.id;
  if (it.apiKey === 'feastfoods_cauldron') return;
  const plain = (it.rawCost || '').replace(/&./g, '');
  it.cost = {};
  FOOD_KEYS.forEach((f) => { const m = plain.match(FOODS[f].match); if (m) it.cost[f] = Number(m[1].replace(/,/g, '')); });
  it.main = it.costVal !== undefined;
  it.plainTitle = it.baseTitle.replace(/&./g, '');
  TREE.push(i);
});
const IN_TREE = new Set(TREE);
const PARENT = { [ROOT]: null }, DEPTH = { [ROOT]: 0 };        // shortest way to every item from the pumpkin pie
for (let q = [ROOT], n = 0; n < q.length; n++) {
  const i = q[n], c = i % COLS;
  [i - COLS, i + COLS, c > 0 ? i - 1 : -1, c < COLS - 1 ? i + 1 : -1].forEach((j) => { if (IN_TREE.has(j) && !(j in PARENT)) { PARENT[j] = i; DEPTH[j] = DEPTH[i] + 1; q.push(j); } });
}
const addCost = (sum, cost) => { FOOD_KEYS.forEach((f) => { if (cost[f]) sum[f] = (sum[f] || 0) + cost[f]; }); return sum; };
const costOf = (idxs) => idxs.reduce((s, i) => addCost(s, menuConfig.data[i].cost), {});
const ticketsFor = (cost) => FOOD_KEYS.reduce((s, f) => s + (cost[f] || 0) * FOODS[f].tickets, 0);
const TOTAL_COST = costOf(TREE), TOTAL_MAIN = TREE.filter((i) => menuConfig.data[i].main).length;

/* Names an unlock may have in the API. The first one is what Hypixel sends; the others are the page's older guesses,
   kept only for the four skins nobody we could check owns yet. */
const OLD_KEYS = { npcskin_the_everyman: ['shopkeeper_the_everyman'], npcskin_aiden_allpillow: ['shopkeeper_aiden_allpillow'], npcskin_hotel_owner: ['shopkeeper_hotel_owner'], npcskin_visions_of_lucid: ['shopkeeper_visions_of_lucid'] };

const BW = { data: null, items: {}, tickets: 0, owned: new Set(), level: null };   // the loaded player (null = preview)
const view = { multi: false, raw: false, coal: false, ...store.get('litstats_bw_view', {}) };
let selected = new Set(), route = [];

/** Unlocked = the API says so. A switch that is turned off still counts when its own unlock key is there. */
function isOwned(it, bw) {
  const boon = bw.boon || {}, feast = bw.dreamfeast || {}, toggles = bw.toggles || {};
  return [it.apiKey, ...(OLD_KEYS[it.apiKey] || [])].some((k) => feast[k] || toggles[k] || boon[k] || (it.isBoon && boon[k.replace('_boon', '')]));
}
const isNext = (i) => Boolean(BW.data) && !BW.owned.has(i) && (PARENT[i] === null || BW.owned.has(PARENT[i]));
/** What is missing to unlock one item right now: the food they own is used first, the rest is cooked from their tickets
 *  and items (all foods share one wallet). An empty list means they can afford it. */
function missingFor(i) {
  const need = { tickets: 0 };
  Object.entries(menuConfig.data[i].cost).forEach(([f, n]) => {
    const cook = Math.max(0, n - (BW.items[FOODS[f].item] || 0)); if (!cook) return;
    need.tickets += cook * FOODS[f].tickets;
    Object.entries(FOODS[f].needs).forEach(([m, k]) => { need[m] = (need[m] || 0) + cook * k; });
  });
  return Object.entries(need).map(([k, n]) => [k === 'tickets' ? 'Tickets' : MATERIALS[k].name, n - ((k === 'tickets' ? BW.tickets : BW.items[k]) || 0)]).filter(([, n]) => n > 0);
}
/** What is still missing on the way to an item, nearest first. Without a player that is the whole way. */
function routeTo(i) {
  const way = [];
  for (let n = i; n !== null && n !== undefined; n = PARENT[n]) if (!BW.owned.has(n)) way.unshift(n);
  return way;
}

/* ---------------- Minecraft text ---------------- */
function starsToIcons(text) {
  let t = escB(text);
  for (const [symbol, file] of Object.entries(starMap)) {
    if (t.includes(symbol)) t = t.replaceAll(symbol, `<span class="custom-star" style="-webkit-mask-image:url('img/bedwars/stars/${file}.png');mask-image:url('img/bedwars/stars/${file}.png')"></span>`);
  }
  return t;
}
const MC_COLORS = { 0: '#000000', 1: '#0000AA', 2: '#00AA00', 3: '#00AAAA', 4: '#AA0000', 5: '#AA00AA', 6: '#FFAA00', 7: '#AAAAAA', 8: '#555555', 9: '#5555FF', a: '#55FF55', b: '#55FFFF', c: '#FF5555', d: '#FF55FF', e: '#FFFF55', f: '#FFFFFF' };
/** & or § codes to HTML. A colour ends bold / underline / strikethrough, as in the game. */
function parseMinecraftColors(text) {
  if (!text || text.trim() === '') return '&nbsp;';
  let color = '#AAAAAA', on = {}, html = '';
  for (const part of text.split(/(?=[&§][0-9a-fl-or])/i)) {
    let body = part;
    if (/^[&§][0-9a-fl-or]/i.test(part)) {
      const code = part[1].toLowerCase(); body = part.slice(2);
      if (MC_COLORS[code]) { color = MC_COLORS[code]; on = {}; } else if (code === 'r') { color = '#AAAAAA'; on = {}; } else on[code] = true;
    }
    if (!body) continue;
    const deco = [on.n && 'underline', on.m && 'line-through'].filter(Boolean).join(' ');
    html += `<span${on.l ? ' class="mc-b"' : ''} style="color:${color}${on.o ? ';font-style:italic' : ''}${deco ? `;text-decoration:${deco};text-decoration-skip-ink:none` : ''}">${starsToIcons(body)}</span>`;
  }
  return html;
}

/* ---------------- level previews ----------------
   The star, bracket and formatting unlocks show the searched player's own level before and after. */
const RAINBOW_LEVEL = '&c[&61&e2&a3&b4&d✪&5]';
function levelCells(text) {
  const cells = []; let c = '7', f = {};
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    if (/[&§]/.test(s[i]) && /[0-9a-fl-or]/i.test(s[i + 1] || '')) {
      const k = s[++i].toLowerCase();
      if (MC_COLORS[k]) { c = k; f = {}; } else if (k === 'r') { c = '7'; f = {}; } else f = { ...f, [k]: true };
    } else cells.push({ ch: s[i], c, f });
  }
  return cells;
}
const cellsToText = (cells) => cells.map((x) => `&${x.c}${Object.keys(x.f).map((k) => '&' + k).join('')}${x.ch}`).join('') + '&r';
function levelPreview(kind) {
  const [what, arg] = kind.split(':');
  const now = levelCells(BW.level || RAINBOW_LEVEL), last = now.length - 1;
  const isEdge = (i) => i === 0 || i === last, isStar = (x, i) => !isEdge(i) && !/\d/.test(x.ch);
  const strip = (k, x) => { const f = { ...x.f }; delete f[k]; return { ...x, f }; }, put = (k, x) => ({ ...x, f: { ...x.f, [k]: true } });
  let before = now, after;
  if (what === 'star') after = now.map((x, i) => (isStar(x, i) ? { ...x, ch: arg } : x));
  else if (what === 'bracket') after = now.map((x, i) => (i === 0 ? { ...x, ch: arg[0] } : i === last ? { ...x, ch: arg[1] } : x));
  else {
    const k = { bold: 'l', underline: 'n', strike: 'm' }[what];
    before = now.map((x) => strip(k, x));
    after = before.map((x, i) => (what === 'underline' || (what === 'strike') === isEdge(i) ? put(k, x) : x));
  }
  return `&7Preview: ${cellsToText(before)} &7→ ${cellsToText(after)}`;
}

/* ---------------- drawing the tree ---------------- */
function loreFor(it, i) {
  if (it.apiKey === 'feastfoods_cauldron') {
    const n = (k) => fmtN(BW.items[k]);
    return it.baseLore.replace('{SOUL_SALSA}', n('soul_salsa')).replace('{NIGHTMARE_NOODLES}', n('nightmare_noodles')).replace('{TICKET_TARTS}', n('ticket_tart')).replace('{SNORING_NACHOS}', n('snoring_nachos')).replace('{DREAMCAKES}', n('dreamcake')).replace('\n\n&eClick to teleport!', '');
  }
  const lore = (it.baseLore || '').replace('{PREVIEW}', () => levelPreview(it.preview));
  const cost = `\n\n&7Cost:\n${it.rawCost}`;
  if (!BW.data) return `${lore}${cost}\n\n&eClick to see the way there`;
  if (BW.owned.has(i)) return `${lore}\n\n&aUNLOCKED`;
  return `${lore}${cost}\n\n${!isNext(i) ? '&cLocked!' : missingFor(i).length ? `&cNot enough yet. Missing:\n${missingFor(i).map(([n, k]) => `&7${fmtN(k)} ${n}`).join('\n')}` : '&eEnough to unlock it now'}\n&eClick to see the way there`;
}
function textureOf(it) { return it.texture || itemIcon(it.icon); }
/** An item picture outside the tree. Some come from the item service instead of this site, like the slots do. */
const noFile = window.BW_NO_FILE = new Set();                 // pictures this site does not have: asked for once, not again on every click
const itemImg = (it) => { const own = textureOf(it), other = MCEngine.getApiFallback({ id: it.icon }); return noFile.has(own) ? `<img src="${escB(other)}" alt="">` : `<img src="${escB(own)}" alt="" onerror="this.onerror=null;BW_NO_FILE.add('${escB(own)}');this.src='${escB(other)}'">`; };

/* Only slots that changed are drawn again: a click lights up the way to an item and leaves every picture where it is. */
let drawn = [];
function renderGrid() {
  const grid = $id('menu-grid'), goals = new Set(goalList());
  grid.style.setProperty('--cols', COLS);
  grid.style.setProperty('--rows', menuConfig.rows);
  const html = Array.from({ length: COLS * menuConfig.rows }, (_, i) => {
    const it = menuConfig.data[i], at = `data-index="${i}"`;
    if (!it || it.apiKey === 'glass') return `<div class="slot bw-void" ${at}></div>`;
    const inTree = IN_TREE.has(i), own = !inTree || !BW.data || BW.owned.has(i), next = isNext(i), hide = view.coal && !own;
    const cls = [!inTree && 'bw-pot', BW.data && inTree && (own ? 'bw-own' : next ? (missingFor(i).length ? 'bw-next bw-short' : 'bw-next') : 'bw-lock'), hide && 'bw-coal', goals.has(it.apiKey) && !BW.owned.has(i) && 'bw-goal'].filter(Boolean).join(' ');
    const slot = { id: hide ? 'coal_block' : it.icon, stack: hide ? undefined : it.stack, rawName: `&${own ? 'a' : 'c'}${it.baseTitle || 'Feastfoods'}`, rawLore: loreFor(it, i) };
    return MCEngine.makeSlotHtml(slot, hide ? 'img/mm/coal_block.png' : textureOf(it), null, { cls, attrs: `${at}${inTree ? ` tabindex="0" role="button" aria-label="${escB(it.plainTitle)}"` : ''}` });
  });
  if (grid.children.length !== html.length) grid.innerHTML = html.join('');
  else html.forEach((h, i) => { if (h !== drawn[i]) grid.children[i].outerHTML = h; });
  drawn = html;
  [...grid.children].forEach((el, i) => { el.classList.toggle('target-node', selected.has(i)); el.classList.toggle('path-node', !selected.has(i) && route.includes(i)); });
}

/* ---------------- progress and kitchen (left) ---------------- */
const pct = (a, b) => (b ? Math.min(100, (a / b) * 100) : 0);
const bar = (a, b, color) => `<span class="bw-bar" aria-hidden="true"><i style="width:${pct(a, b).toFixed(1)}%${color ? `;background:var(${color})` : ''}"></i></span>`;

function renderProgress() {
  const own = TREE.filter((i) => BW.owned.has(i)), main = own.filter((i) => menuConfig.data[i].main).length;
  const spent = costOf(own), total = ticketsFor(TOTAL_COST), used = ticketsFor(spent), live = Boolean(BW.data);
  $id('stats-side-panel').innerHTML = live ? `
    <h2 class="bw-h">Progress</h2>
    <p class="bw-big"><b>${own.length}</b> of ${TREE.length} unlocks</p>
    ${bar(own.length, TREE.length)}
    <div class="bw-line"><span>Main path</span><b>${main} / ${TOTAL_MAIN}</b></div>
    <div class="bw-line"><span>Branches</span><b>${own.length - main} / ${TREE.length - TOTAL_MAIN}</b></div>
    <h3 class="bw-sub">Feastfoods spent</h3>
    ${FOOD_KEYS.map((f) => `<div class="bw-food"><span>${FOODS[f].plural}</span><b>${fmtN(spent[f])}<small> / ${fmtN(TOTAL_COST[f])}</small></b>${bar(spent[f] || 0, TOTAL_COST[f], FOODS[f].color)}</div>`).join('')}
    <div class="bw-line bw-line-top"><span>Tickets left to finish</span><b>${total === used ? 'Done' : fmtN(total - used)}</b></div>`
    : `
    <h2 class="bw-h">The whole tree</h2>
    <p class="bw-big"><b>${TREE.length}</b> unlocks</p>
    <div class="bw-line"><span>Main path</span><b>${TOTAL_MAIN}</b></div>
    <div class="bw-line"><span>Branches</span><b>${TREE.length - TOTAL_MAIN}</b></div>
    <h3 class="bw-sub">What it all costs</h3>
    ${FOOD_KEYS.map((f) => `<div class="bw-line"><span>${FOODS[f].plural}</span><b>${fmtN(TOTAL_COST[f])}</b></div>`).join('')}
    <div class="bw-line bw-line-top"><span>Tickets to cook it all</span><b>${fmtN(total)}</b></div>`;
}

/** How many of one food the player could cook right now, if they cooked nothing else. */
const canCook = (f) => Math.max(0, Math.min(Math.floor(BW.tickets / FOODS[f].tickets), ...Object.entries(FOODS[f].needs).map(([m, n]) => Math.floor((BW.items[m] || 0) / n))));

function renderKitchen() {
  const live = Boolean(BW.data);
  $id('bw-kitchen').innerHTML = `
    <h2 class="bw-h">Kitchen</h2>
    ${live ? `<div class="bw-line"><span>Tickets in wallet</span><b>${fmtN(BW.tickets)}</b></div>` : '<p class="bw-note">What one of each food takes.</p>'}
    ${FOOD_KEYS.map((f) => {
      const F = FOODS[f];
      return `<div class="bw-recipe"><div class="bw-recipe-top"><span style="color:var(${F.color})">${F.name}</span>${live ? `<b>${fmtN(BW.items[F.item])}<small> owned</small></b>` : ''}</div>
        <ul>${[[`Tickets`, F.tickets, BW.tickets], ...Object.entries(F.needs).map(([m, n]) => [MATERIALS[m].name, n, BW.items[m] || 0])].map(([name, n, have]) => `<li${live && have < n ? ' class="short"' : ''}><b>${fmtN(n)}</b> ${name}</li>`).join('')}</ul>
        ${live ? `<p class="bw-cook">${canCook(f) ? `Enough to cook <b>${fmtN(canCook(f))}</b>` : 'Not enough to cook one yet'}</p>` : ''}</div>`;
    }).join('')}`;
}

/* ---------------- route and pinned goals (right) ---------------- */
function costLines(cost) {
  const rows = [];
  if (view.raw) {
    const t = ticketsFor(cost), mats = {};
    if (t) rows.push(['Tickets', t, BW.tickets, '--stat-aqua']);
    FOOD_KEYS.forEach((f) => Object.entries(FOODS[f].needs).forEach(([m, n]) => { if (cost[f]) mats[m] = (mats[m] || 0) + n * cost[f]; }));
    Object.keys(MATERIALS).forEach((m) => { if (mats[m]) rows.push([MATERIALS[m].name, mats[m], BW.items[m] || 0]); });
  } else FOOD_KEYS.forEach((f) => { if (cost[f]) rows.push([FOODS[f].plural, cost[f], BW.items[FOODS[f].item] || 0, FOODS[f].color]); });
  return rows.map(([name, need, have, color]) => `<div class="bw-line"><span${color ? ` style="color:var(${color})"` : ''}>${name}</span><b>${BW.data ? `<small class="${have >= need ? 'ok' : ''}">${fmtN(Math.min(have, need))} / </small>` : ''}${fmtN(need)}</b></div>`).join('');
}

function renderRoute() {
  const box = $id('path-side-panel');
  if (!selected.size) {
    const next = TREE.filter(isNext).sort((a, b) => ticketsFor(menuConfig.data[a].cost) - ticketsFor(menuConfig.data[b].cost)).slice(0, 4);
    box.innerHTML = `<h2 class="bw-h">Route</h2>${BW.data && !next.length ? '<p class="bw-note">Everything is unlocked. Nothing left to plan.</p>'
      : `<p class="bw-note">Click an item in the tree to see every step to it and what it costs.</p>${next.length ? `<h3 class="bw-sub">Cheapest next unlocks</h3><div class="bw-steps">${next.map((i) => stepHTML(i)).join('')}</div>` : ''}`}`;
    return;
  }
  const picks = [...selected], one = picks.length === 1 ? menuConfig.data[picks[0]] : null, cost = costOf(route);
  const pinned = goalList(), allPinned = picks.every((i) => pinned.includes(menuConfig.data[i].apiKey));
  box.innerHTML = `
    <div class="bw-h-row"><h2 class="bw-h">Route</h2><button type="button" class="bw-x" data-act="close" aria-label="Close route">✕</button></div>
    <div class="bw-target">${one ? `${itemImg(one)}` : ''}<div><b>${one ? escB(one.plainTitle) : `${picks.length} items picked`}</b>
      <span>${route.length ? `${route.length} step${route.length === 1 ? '' : 's'} to go` : 'Already unlocked'}</span></div></div>
    ${route.length ? `<div class="bw-steps">${route.map((i, n) => stepHTML(i, n + 1)).join('')}</div>
    <h3 class="bw-sub">Total${BW.data ? ' (have / need)' : ''}</h3>${costLines(cost)}
    <button type="button" class="bw-pin" data-act="pin" aria-pressed="${allPinned}">${allPinned ? 'Unpin goal' : `Pin as goal`}</button>` : ''}`;
}
function stepHTML(i, n) {
  const it = menuConfig.data[i];
  return `<button type="button" class="bw-step" data-go="${i}">${itemImg(it)}<span><b>${n ? n + '. ' : ''}${escB(it.plainTitle)}</b><small>${FOOD_KEYS.filter((f) => it.cost[f]).map((f) => `<i style="color:var(${FOODS[f].color})">${fmtN(it.cost[f])} ${it.cost[f] === 1 ? FOODS[f].name : FOODS[f].plural}</i>`).join('')}</small></span></button>`;
}

/* Pinned goals live in this browser (and follow a Discord sign-in, lit-sync.js), one list per player (and one for the preview, which the first player without their own list takes over). */
const GOALS = 'litstats_bw_goals';
const goalOwner = () => (BW.data ? LitAPI.clean(BW.data.uuid) : 'preview');
function goalList() { const all = store.get(GOALS, {}); return Array.isArray(all[goalOwner()]) ? all[goalOwner()] : []; }
function saveGoals(list) { const all = store.get(GOALS, {}); all[goalOwner()] = list; store.set(GOALS, all); }
function adoptPreviewGoals() { const all = store.get(GOALS, {}), me = goalOwner(); if (me !== 'preview' && !all[me] && all.preview?.length) { all[me] = all.preview; delete all.preview; store.set(GOALS, all); } }

function renderGoals() {
  const list = goalList().map((k) => TREE.find((i) => menuConfig.data[i].apiKey === k)).filter((i) => i !== undefined);
  const open = [...new Set(list.flatMap(routeTo))];
  const html = `<h2 class="bw-h">Pinned goals</h2>${list.length ? `
    <ul class="bw-goal-list">${list.map((i) => { const it = menuConfig.data[i], way = routeTo(i), done = BW.data && !way.length;
      return `<li class="${done ? 'done' : ''}"><button type="button" data-go="${i}">${itemImg(it)}<span><b>${escB(it.plainTitle)}</b><small>${done ? 'Unlocked' : `${way.length} step${way.length === 1 ? '' : 's'}, ${fmtN(ticketsFor(costOf(way)))} tickets`}</small></span></button><button type="button" class="bw-x" data-unpin="${escB(it.apiKey)}" aria-label="Unpin ${escB(it.plainTitle)}">✕</button></li>`; }).join('')}</ul>
    ${open.length ? `<h3 class="bw-sub">For all of them${BW.data ? ' (have / need)' : ''}</h3>${costLines(costOf(open))}` : ''}`
    : '<p class="bw-note">Pick an item, then press "Pin as goal". It stays here next time you visit.</p>'}`;
  if (html !== goalsDrawn) $id('bw-goals').innerHTML = goalsDrawn = html;
}

let goalsDrawn = '';
function redraw() { renderGrid(); renderRoute(); renderGoals(); }
function setSelection(list) {
  selected = new Set(list);
  route = [...new Set([...selected].flatMap(routeTo))].sort((a, b) => DEPTH[a] - DEPTH[b]);
  redraw();
}
function closePathPanel() { setSelection([]); }
function handleSlotClick(i) {
  if (!IN_TREE.has(i)) return;
  if (view.multi) setSelection(selected.has(i) ? [...selected].filter((x) => x !== i) : [...selected, i]);
  else setSelection(selected.has(i) ? [] : [i]);
}

/* ---------------- loading a player ---------------- */
function renderAll() {
  renderProgress(); renderKitchen(); setSelection([...selected]);
  window.BedwarsPanels?.render(BW);
}
function clearPlayer() { BW.data = null; BW.items = {}; BW.tickets = 0; BW.owned = new Set(); BW.level = null; }

function setStatus(text, cls, fresh) {
  const el = $id('search-status'); el.textContent = text; el.className = cls;
  if (fresh) el.insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(fresh));
}
function resetToDefault() {
  clearPlayer(); selected.clear();
  $id('player-summary-panel').style.display = 'none';
  setStatus('Search a player to see their Bed Wars', 'status-gray');
  bwTabs.loaded();
  renderAll();
}

let loadId = 0;
async function fetchPlayerUnlocks(searchTerm) {
  if (!searchTerm) return;
  const mine = ++loadId;
  setStatus('Loading player stats...', 'status-gray');
  window.showLoader?.('Loading Bed Wars...');
  try {
    const data = await LitAPI.player(searchTerm);   // one request; friendly errors (not found, Hypixel down, rate limit)
    if (mine !== loadId) return;                    // a newer search has started
    const bw = data.bedwars || {}, hotel = bw.slumber || data.rawStats?.Bedwars?.slumber || {};
    BW.data = data; BW.level = bw.levelFormatted && !bw.levelFormatted.includes('<') ? bw.levelFormatted : null;
    BW.items = {};
    Object.entries(hotel.quest?.item || hotel.item || {}).forEach(([k, v]) => { if (typeof v === 'number') BW.items[k.replace('slumber_item_', '')] = v; });
    BW.tickets = hotel.tickets ?? hotel.slumber_ticket ?? 0;
    BW.owned = new Set(TREE.filter((i) => isOwned(menuConfig.data[i], bw)));
    selected.clear(); adoptPreviewGoals();
    bwTabs.loaded(data.username);   // keeps the URL shareable
    window.syncNavigationLinks?.(data.username);

    const av = $id('player-avatar-img');
    av.onerror = () => { av.onerror = null; av.src = `https://vzge.me/bust/${data.uuid}.png`; };
    av.src = `https://visage.surgeplay.com/bust/${data.uuid}`;
    $id('player-level-badge').innerHTML = parseMinecraftColors(bw.levelFormatted || `&7[${bw.level || 1}✫]`);
    $id('player-rank-html').innerHTML = formatRankHtml(data.rank, data.rankPlusColor, data.monthlyRankColor);
    const name = $id('player-username-text');
    name.textContent = data.username;
    name.style.color = getRankBaseColourHex(data.rank, data.monthlyRankColor);
    name.dataset.cos = data.uuid || '';   // supporter look (lit-cosmetics.js)
    name.parentNode.querySelectorAll('.guild-tag').forEach((e) => e.remove());
    if (data.guildTag) name.insertAdjacentHTML('afterend', guildTagHTML(data.guildTag, data.guildColor));
    $id('pill-wins').textContent = fmtN(bw.wins);
    $id('pill-finals').textContent = fmtN(bw.final_kills);
    const raw = data.rawStats?.Bedwars || {}, per = (id, kind, x, y) => { const v = (raw[x] || 0) / (raw[y] || 1), el = $id(id); el.textContent = v.toFixed(2); el.className = StatKit.good(kind, v); };
    per('pill-fkdr', 'fkdr', 'final_kills_bedwars', 'final_deaths_bedwars'); per('pill-wlr', 'wlr', 'wins_bedwars', 'losses_bedwars'); per('pill-bblr', 'bblr', 'beds_broken_bedwars', 'beds_lost_bedwars');
    $id('pill-beds').textContent = fmtN(raw.beds_broken_bedwars);
    const streak = typeof raw.winstreak === 'number'; $id('pill-streak').textContent = streak ? fmtN(raw.winstreak) : 'Hidden'; $id('pill-streak').parentNode.title = streak ? '' : 'Turned off in their API settings';
    $id('pill-tokens').textContent = fmtN(bw.coins);
    $id('player-summary-panel').style.display = 'flex';

    renderAll();
    setStatus(`Showing Bed Wars for ${data.username}`, 'status-green', data.fetchedAt);
  } catch (e) {
    if (mine !== loadId) return;
    console.error('Fetch error:', e);
    setStatus(e.message || 'Failed to fetch player data.', 'status-red');
  } finally {
    if (mine === loadId) window.hideLoader?.();
  }
}

/* ---------------- tabs ---------------- */
const bwTabs = StatKit.tabs(['stats', 'dreamfeast', 'slumber'], 'stats');

const bedwarsTour = typeof LitTour === 'undefined' ? null : new LitTour('bedwars', () => ({
  stats: [
    { target: '#player-input', title: 'Search a player', desc: 'Any username or UUID. Their level, ratios and every mode show up here.' },
    { target: '.bw-door-feast', title: 'The Dreamfeast', desc: 'All 60 unlocks, what they cost and the way to each one.' },
    { target: '.bw-door-hotel', title: 'Slumber Hotel', desc: 'Every room, guest and quest. A lit window is an open room.' },
    { target: '#every-mode', title: 'Every mode', desc: 'Ratios are coloured by how good they are: yellow, light red, then dark red for the very best. Solo needs a little less, teams of 3 and 4 a little more and 4v4 a lot more.' },
  ],
  dreamfeast: [
    { target: '#menu-grid', title: 'Plan a route', desc: 'Click any item to see each step to it and the total cost. Click it again to let go.', onShow: () => closePathPanel() },
    { target: '#path-side-panel', title: 'The way there', desc: 'The steps and what they cost show up here, with a button to pin the item as a goal.' },
    { target: '.bw-tools', title: 'Reading the tree', desc: 'What the slot colours mean, and three switches: pick several items, show ingredients, hide locked items.' },
    { target: '#bw-trades', title: 'Trades', desc: 'What spare items are worth in tickets. With a player loaded it adds up everything they own.' },
  ],
  slumber: [
    { target: '.ho-top', title: 'The hotel', desc: 'One window for every room. With a player loaded, the lit ones are open and the next guest is named.' },
    { target: '.ho-rooms', title: 'Rooms', desc: 'Click a door to jump to the guest who lives there.' },
    { target: '.ho-phases', title: 'Quests', desc: 'Four phases, in order. Open one to see what each guest wants and where to find them.' },
  ],
})[bwTabs.active]);

document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(location.search), urlPlayer = (params.get('player') || '').trim(), input = $id('player-input');
  bwTabs.open(params.get('tab') || 'stats');
  renderAll();

  // goals pinned on another device arrived (lit-sync.js)
  document.addEventListener('lit:synced', (e) => { if (e.detail.keys.includes('litstats_bw_goals')) redraw(); });

  [['toggle-multiselect', 'multi'], ['toggle-raw-mats', 'raw'], ['toggle-coal', 'coal']].forEach(([id, key]) => {
    const box = $id(id); box.checked = Boolean(view[key]);
    box.addEventListener('change', () => { view[key] = box.checked; store.set('litstats_bw_view', view); setSelection(key === 'multi' && !box.checked ? [...selected].slice(0, 1) : [...selected]); });
  });
  $id('how-btn').addEventListener('click', () => bedwarsTour?.start(true));
  $id('search-btn').addEventListener('click', () => fetchPlayerUnlocks(input.value.trim()));
  $id('reset-btn').addEventListener('click', () => { loadId++; window.hideLoader?.(); input.value = ''; resetToDefault(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') fetchPlayerUnlocks(input.value.trim()); });

  const grid = $id('menu-grid');
  const pick = (e) => { const slot = e.target.closest('.slot'); if (!slot) return; if (bedwarsTour?.active) bedwarsTour.skip(); handleSlotClick(Number(slot.dataset.index)); };
  grid.addEventListener('click', pick);
  grid.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); const i = e.target.closest('.slot')?.dataset.index; pick(e); grid.querySelector(`[data-index="${i}"]`)?.focus();
  });
  document.querySelector('.bw-right').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.go) setSelection([Number(t.dataset.go)]);
    else if (t.dataset.act === 'close') closePathPanel();
    else if (t.dataset.unpin) { saveGoals(goalList().filter((k) => k !== t.dataset.unpin)); redraw(); }
    else if (t.dataset.act === 'pin') {
      const keys = [...selected].map((i) => menuConfig.data[i].apiKey), list = goalList(), all = keys.every((k) => list.includes(k));
      saveGoals(all ? list.filter((k) => !keys.includes(k)) : [...new Set([...list, ...keys])]); redraw();
    }
  });

  if (urlPlayer) { input.value = urlPlayer; fetchPlayerUnlocks(urlPlayer); }   // /bedwars?player=NAME
  else setTimeout(() => bedwarsTour?.start(false), 1500);
});

document.addEventListener('tt-format', (e) => {
  const it = e.detail.item;
  e.detail.html = `<span class="tt-name">${parseMinecraftColors(it.rawName)}</span>`
    + (it.rawLore ? it.rawLore.split('\n').map((l) => `<span class="tt-line">${parseMinecraftColors(l)}</span>`).join('') : '');
});
