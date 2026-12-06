/* angel.js: page script for skywars.html (moved out of the HTML so browsers can cache it). Loaded at the same spot, so it runs exactly as before. */
let isMultiSelect = false;
let selectedNodes = new Set();
let currentPathNodes = new Set();
const NUM_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

const menuConfig = {
  "title": "Angel's Descent",
  "cols": 9,
  "rows": 18,
  "data": [
    null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "gold_nugget", "apiKey": "avarice", "opalCost": 5, "maxTier": 5, "isCosmetic": false, "cost": "1 Opal &8(per tier)", "baseTitle": "Avarice", "rawName": "&aAvarice V", "baseLore": "&8Permanent Upgrade\n\n&6+25% &7SkyWars Coins.", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    { "id": "magma_cream", "apiKey": "tenacity", "opalCost": 1, "isCosmetic": false, "cost": "1 Opal", "baseTitle": "Tenacity", "rawName": "&aTenacity", "baseLore": "&8New Perk\n\n&7Heal &c1❤︎ &7after each kill.", "enchanted": false },
    { "id": "cocoa_beans", "apiKey": "grand_slam", "opalCost": 3, "maxTier": 3, "isCosmetic": false, "cost": "1 Opal &8(per tier)", "baseTitle": "Grand Slam", "rawName": "&aGrand Slam III", "baseLore": "&8Permanent Upgrade\n\n&7Earn &b+6 Souls &7from wins.", "enchanted": false },
    { "id": "golden_helmet", "apiKey": "projectiletrail_kings", "opalCost": 1, "isCosmetic": true, "cost": "1 Opal", "baseTitle": "King's Projectile Trail", "rawName": "&aKing's Projectile Trail", "baseLore": "&8New Cosmetic\n\n&7Show off like a true king with this\n&7amazing Projectile Trail.", "enchanted": false },
    { "id": "prismarine_crystals", "apiKey": "shard_seeker", "opalCost": 5, "maxTier": 5, "isCosmetic": false, "cost": "1 Opal &8(per tier)", "baseTitle": "Soul Seeker", "rawName": "&aSoul Seeker V", "baseLore": "&8Permanent Upgrade\n\n&7Earn &b+10% Souls &7at the end of the\n&7game.", "enchanted": false },
    { "id": "writable_book", "apiKey": "emblem_sigma_icon", "opalCost": 2, "isCosmetic": true, "cost": "2 Opals", "baseTitle": "Sigma Emblem", "rawName": "&aSigma Emblem", "baseLore": "&8New Cosmetic\n\n&7Show off your Angel's Descent\n&progress with this cool looking,\n&7Greek inspired emblem.\n\n&7[1Σ] &b[MVP&c+&b] Username", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null, null,
    { "id": "iron_pickaxe", "apiKey": "meticulous_miner", "opalCost": 5, "maxTier": 5, "isCosmetic": false, "cost": "1 Opal &8(per tier)", "baseTitle": "Meticulous Miner", "rawName": "&aMeticulous Miner V", "baseLore": "&8Perk Upgrade\n\n&eUpgrades Mining Expertise\n&7Grants an additional &a+10% &7chance to\n&7get double drops from ores.", "enchanted": false },
    null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null,
    { "id": "custom_opal", "texture": "img/skywars/opal.png", "rawName": "&9Opals", "baseLore": "&8Prestigious Currency\n\n&7Rewards on the &bAngel's Descent\n&7require &9Opals &7to purchase.\n\n&9Opals &7can be made at the &dFallen\n&dForge &7by using large amounts of\n&bSouls&7.\n\n&7Your Opals: &9{OPALS}\n&eCraft &9Opals &eat the &dFallen Forge&e!", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    { "id": "golden_sword", "apiKey": "killmessages_flex", "opalCost": 4, "isCosmetic": true, "cost": "4 Opals", "baseTitle": "Flex Kill Messages", "rawName": "&aFlex Kill Messages", "baseLore": "&8New Cosmetic\n\n&7Flex your might with these\n&7braggadocious kill messages!", "enchanted": false },
    { "id": "custom_offering", "apiKey": "angels_offering", "opalCost": 5, "texture": "img/skywars/wither_skeleton_skull.png", "isCosmetic": false, "cost": "5 Opals", "baseTitle": "Angel's Offering", "rawName": "&aAngel's Offering", "baseLore": "&8Permanent Upgrade\n\n&5+1% Corruption Chance.", "enchanted": false },
    { "id": "gold_ingot", "apiKey": "midas_gift", "opalCost": 4, "maxTier": 4, "isCosmetic": false, "cost": "1 Opal &8(per tier)", "baseTitle": "Midas' Gift", "rawName": "&aMidas' Gift IV", "baseLore": "&8Permanent Upgrade\n\n&6&lLUCKY KILLS&r &7give &6+80 Coins &7and &b+1\n&bSoul&7.", "enchanted": false },
    { "id": "compass", "apiKey": "hide_and_seek", "opalCost": 2, "isCosmetic": false, "cost": "2 Opals", "baseTitle": "Hide and Seek", "rawName": "&aHide and Seek", "baseLore": "&8New Perk\n\n&7Earn a Tracking Compass &a30s &7before\n&7chests refill.", "enchanted": false },
    { "id": "custom_vaporized", "apiKey": "killeffect_vaporized", "opalCost": 3, "texture": "img/skywars/white_stained_glass.png", "isCosmetic": true, "cost": "3 Opals", "baseTitle": "Vaporized Kill Effect", "rawName": "&aVaporized Kill Effect", "baseLore": "&8New Cosmetic\n\n&7When killing a player they will\n&7vaporize leaving behind a cloud that\n&7is the same color as your prestige.", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null,
    { "id": "redstone", "apiKey": "first_blood", "opalCost": 1, "isCosmetic": false, "cost": "1 Opal", "baseTitle": "First Blood", "rawName": "&aFirst Blood", "baseLore": "&8Permanent Upgrade\n\n&7Getting the first kill in a game gives\n&62x Coins&7.", "enchanted": false },
    null, null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null,
    { "id": "custom_fortune_teller", "apiKey": "fortune_teller", "opalCost": 2, "texture": "img/skywars/enchantment_table.png", "isCosmetic": false, "cost": "2 Opals", "baseTitle": "Fortune Teller", "rawName": "&aFortune Teller", "baseLore": "&8New Perk\n\n&7Level 2 enchants are guaranteed to\n&7include &dSharpness I &7or &dProtection I\n&7for Swords and Armor respectively.", "enchanted": false },
    null,
    { "id": "purple_dye", "apiKey": "killeffect_purple_tornado", "opalCost": 8, "isCosmetic": true, "cost": "8 Opals", "baseTitle": "Purple Tornado Kill Effect", "rawName": "&aPurple Tornado Kill Effect", "baseLore": "&8New Cosmetic\n\n&7A Purple Tornado will appear when\n&7you kill a player.", "enchanted": false },
    { "id": "ender_eye", "apiKey": "cloak_falling_angel", "opalCost": 7, "isCosmetic": true, "cost": "7 Opals", "baseTitle": "Falling Angel Cloak", "rawName": "&aFalling Angel Cloak", "baseLore": "&8New Lobby Cosmetic\n\n&7Showcase your Level and Prestige\n&7with this awesome Cloak, available in\n&7all lobbies.", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    { "id": "custom_piston_cage", "apiKey": "cage_piston", "opalCost": 1, "texture": "img/skywars/piston.png", "isCosmetic": true, "cost": "1 Opal", "baseTitle": "Piston Cage", "rawName": "&aPiston Cage", "baseLore": "&8New Cosmetic", "enchanted": false },
    { "id": "flint_and_steel", "apiKey": "fireproof", "opalCost": 15, "maxTier": 5, "isCosmetic": false, "cost": "3 Opals &8(per tier)", "baseTitle": "Steel Quiver", "rawName": "&aSteel Quiver V", "baseLore": "&8Perk Upgrade\n\n&eUpgrades Blazing Arrows\n&7Arrows you shoot have an additional\n&a10% &7chance to light on fire.", "enchanted": false },
    null, null,
    { "id": "custom_super_sheep", "apiKey": "victorydance_super_sheep", "opalCost": 6, "texture": "img/skywars/pink_wool.png", "isCosmetic": true, "cost": "6 Opals", "baseTitle": "Super Sheep Victory Dance", "rawName": "&aSuper Sheep Victory Dance", "baseLore": "&8New Cosmetic\n\n&7A &dSuper Sheep &7will spawn and carry\n&7you across the map when you win a\n&7game.", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null,
    { "id": "spider_eye", "apiKey": "corrupted_coinage", "opalCost": 6, "maxTier": 2, "isCosmetic": false, "cost": "3 Opals &8(per tier)", "baseTitle": "Corrupted Coinage", "rawName": "&aCorrupted Coinage II", "baseLore": "&8Permanent Upgrade\n\n&5Corrupted Games &7give &63x Coins&7.", "enchanted": false },
    { "id": "book", "apiKey": "librarian", "opalCost": 10, "isCosmetic": false, "cost": "10 Opals", "baseTitle": "Librarian", "rawName": "&aLibrarian", "baseLore": "&8New Perk\n\n&7Earn a &dSharpness I&7, &dProtection I&7, or\n&dPower I &7book every &a3 &7kills.", "enchanted": false },
    { "id": "golden_apple", "apiKey": "luckier_charm", "opalCost": 6, "maxTier": 3, "isCosmetic": false, "cost": "2 Opals &8(per tier)", "baseTitle": "Luckier Charm", "rawName": "&aLuckier Charm III", "baseLore": "&8Perk Upgrade\n\n&eUpgrades Lucky Charm\n&7Kills have an additional &a3% &7chance to\n&7earn you a &6Golden Apple&7.", "enchanted": false },
    { "id": "custom_apothecary", "apiKey": "apothecary", "opalCost": 4, "texture": "img/skywars/brewing_stand.png", "isCosmetic": false, "cost": "4 Opals", "baseTitle": "Apothecary", "rawName": "&aApothecary", "baseLore": "&8New Perk\n\n&7Positive potion effects have a &a30%\n&7longer duration.", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null, null, null,
    { "id": "ender_pearl", "apiKey": "sorcerers_spell", "opalCost": 20, "maxTier": 5, "isCosmetic": false, "cost": "4 Opals &8(per tier)", "baseTitle": "Sorcerer's Spell", "rawName": "&aSorcerer's Spell V", "baseLore": "&8Perk Upgrade\n\n&eUpgrades Black Magic\n&7Void kills have an additional &a5%\n&7chance to earn you an &3Ender Pearl&7.", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null,
    { "id": "yellow_wool", "texture": "img/skywars/yellow_wool.png", "apiKey": "killmessages_rainbow", "opalCost": 9, "isCosmetic": true, "cost": "9 Opals", "baseTitle": "Rainbow Kill Messages", "rawName": "&aRainbow Kill Messages", "baseLore": "&8New Cosmetic\n\n&cD&6O&eU&aB&bL&dE &cR&6A&eI&aN&bB&dO&5W &7ALL THE WAY!", "enchanted": false },
    { "id": "pink_dye", "apiKey": "smarty_pants", "opalCost": 2, "isCosmetic": false, "cost": "2 Opals", "baseTitle": "Big Brain", "rawName": "&aBig Brain", "baseLore": "&8Perk Upgrade\n\n&eUpgrades Knowledge\n&7Kills grant an additional &a+2 &7EXP\n&7Levels.", "enchanted": false },
    { "id": "custom_ender_end_game", "apiKey": "ender_end_game", "opalCost": 5, "texture": "img/skywars/ender_chest.png", "isCosmetic": false, "cost": "5 Opals", "baseTitle": "Ender End Game", "rawName": "&aEnder End Game", "baseLore": "&8New Perk\n\n&7Refilled chests are &a10% &7more likely\n&7to contain an &3Ender Pearl&7.", "enchanted": false },
    { "id": "nether_star", "apiKey": "fruit_finder", "opalCost": 10, "isCosmetic": false, "cost": "10 Opals", "baseTitle": "Fruit Finder", "rawName": "&aFruit Finder", "baseLore": "&8New Perk\n\n&7The first mid chest you open is\n&7guaranteed to have a &6Golden Apple&7.", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "diamond", "apiKey": "diamond_in_the_rough", "opalCost": 10, "maxTier": 5, "isCosmetic": false, "cost": "2 Opals &8(per tier)", "baseTitle": "Diamond In The Rough", "rawName": "&aDiamond In The Rough V", "baseLore": "&8New Perk\n\n&7Grants a &a25% &7chance to earn a\n&bDiamond &7on kill.", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null,
    { "id": "terracotta", "texture": "img/skywars/terracotta.png", "apiKey": "cage_balancing_act", "opalCost": 10, "isCosmetic": true, "cost": "10 Opals", "baseTitle": "Balancing Act Cage", "rawName": "&aBalancing Act Cage", "baseLore": "&8New Cosmetic\n\n&7Dominate the skies with a powerful\n&7tower of colourful blocks!", "enchanted": false },
    { "id": "sugar", "apiKey": "telekinesis", "opalCost": 5, "isCosmetic": false, "cost": "5 Opals", "baseTitle": "Adrenaline", "rawName": "&aAdrenaline", "baseLore": "&8Perk Upgrade\n\n&eUpgrades Speed Boost\n&7Gain &a7s &7of &9Speed I &7at the start of\n&7the game.", "enchanted": false },
    { "id": "custom_distillery_discount", "apiKey": "distillery_discount", "opalCost": 9, "texture": "img/skywars/water_bottle.png", "maxTier": 3, "isCosmetic": false, "cost": "3 Opals &8(per tier)", "baseTitle": "Distillery Discount", "rawName": "&aDistillery Discount III", "baseLore": "&8Permanent Upgrade\n\n&7Potions in the &cAngel's Brewery &7cost\n&6-5% Coins&7.", "enchanted": false },
    { "id": "packed_ice", "texture": "img/skywars/packed_ice.png", "apiKey": "chilled_quiver", "opalCost": 10, "maxTier": 5, "isCosmetic": false, "cost": "2 Opals &8(per tier)", "baseTitle": "Chilled Quiver", "rawName": "&aChilled Quiver V", "baseLore": "&8Perk Upgrade\n\n&eUpgrades Frost\n&7Bow crits have an additional &a+10%\n&7chance to inflict &9Slowness I &7for &a3s&7.", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "golden_pickaxe", "apiKey": "archeologist_kit_opal", "opalCost": 13, "isCosmetic": false, "cost": "13 Opals", "baseTitle": "Archeologist Kit", "rawName": "&aArcheologist Kit", "baseLore": "&8New Kit\n\n&7Pay homage to 11 years of SkyWars\n&7by rocking this awesome kit!", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    { "id": "feather", "apiKey": "demigod_scheme", "opalCost": 20, "isCosmetic": true, "cost": "20 Opals", "baseTitle": "Demigod Prestige Scheme", "rawName": "&aDemigod Prestige Scheme", "baseLore": "&8New Cosmetic\n\n&7Fallen from grace.\n\n&8{&e1&75&8✯} &b[MVP&c+&b] Username", "enchanted": false },
    null,
    { "id": "custom_opalsmith", "apiKey": "opalsmith", "opalCost": 7, "texture": "img/skywars/diamond_block.png", "isCosmetic": false, "cost": "7 Opals", "baseTitle": "Opalsmith", "rawName": "&aOpalsmith", "baseLore": "&8Permanent Upgrade\n\n&9Opals &7only cost &b1,250 Souls &7to forge.", "enchanted": false },
    null,
    { "id": "bedrock", "texture": "img/skywars/bedrock.png", "apiKey": "balloon_dual_dragon", "opalCost": 12, "isCosmetic": true, "cost": "12 Opals", "baseTitle": "Dual Dragon Balloon", "rawName": "&aDual Dragon Balloon", "baseLore": "&8New Cosmetic\n\n&7Double the dragon, double the flex!", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    { "id": "ender_eye", "apiKey": "cloak_angels_prestige", "opalCost": 18, "isCosmetic": true, "cost": "18 Opals", "baseTitle": "Angel's Prestige Cloak", "rawName": "&aAngel's Prestige Cloak", "baseLore": "&8New Lobby Cosmetic\n\n&7Show off how many max &dKit Prestiges\n&7you have with this tubular Cloak,\n&7available in all lobbies.", "enchanted": false },
    null,
    { "id": "wooden_sword", "apiKey": "double_edged_sword", "opalCost": 9, "isCosmetic": false, "cost": "9 Opals", "baseTitle": "Double-Edged Sword", "rawName": "&aDouble-Edged Sword", "baseLore": "&8New Perk\n\n&7Your first &a3 &7Sword kills put a\n&dSharpness &7level on your Sword but\n&7inflict &c-2 Max ❤︎&7.", "enchanted": false },
    { "id": "emerald", "apiKey": "quest_masters_friend", "opalCost": 12, "maxTier": 4, "isCosmetic": false, "cost": "3 Opals", "baseTitle": "Quest Master's Best Friend", "rawName": "&aQuest Master's Best Friend IV", "baseLore": "&8Permanent Upgrade\n\n&7Quests reward &6+40% Coins&7.", "enchanted": false },
    { "id": "end_stone", "apiKey": "dragons_pledge", "opalCost": 10, "isCosmetic": false, "cost": "10 Opals", "baseTitle": "Dragon's Pledge", "rawName": "&aDragon's Pledge", "baseLore": "&8New Perk\n\n&7An &3Ender Pearl &7replaces the loot in\n&7one of your island chests. You start\n&7with only &c7 Max ❤︎&7.", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    { "id": "hopper", "texture": "img/skywars/hopper.png", "apiKey": "victorydance_double_dragons_descent", "opalCost": 16, "isCosmetic": true, "cost": "16 Opals", "baseTitle": "Double Dragon's Descent Victory Dance", "rawName": "&aDouble Dragon's Descent Victory Dance", "baseLore": "&8New Cosmetic\n\n&7Call upon not one, not three, not\n&7four, but TWO dragons to descend\n&7through the map.", "enchanted": false },
    null,
    { "id": "experience_bottle", "apiKey": "kill_xp_boost", "opalCost": 10, "isCosmetic": false, "cost": "10 Opals", "baseTitle": "Kill XP Boost", "rawName": "&aKill XP Boost", "baseLore": "&8Permanent Upgrade\n\n&7Kills and Assists each give an\n&7additional &b+1 XP&7.", "enchanted": false },
    null,
    { "id": "bedrock", "texture": "img/skywars/bedrock.png", "apiKey": "deathcry_eponymous_dragon", "opalCost": 12, "isCosmetic": true, "cost": "12 Opals", "baseTitle": "Eponymous Dragon Death Cry", "rawName": "&aEponymous Dragon Death Cry", "baseLore": "&8New Cosmetic\n\n&7It's in the name!", "enchanted": false },
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    { "id": "dead_bush", "apiKey": "emblem_delta_icon", "opalCost": 14, "isCosmetic": true, "cost": "14 Opals", "baseTitle": "Delta Emblem", "rawName": "&aDelta Emblem", "baseLore": "&8New Cosmetic\n\n&7Go against the flow with this dead\n&7bush-inspired emblem.\n\n&7[1δ] &b[MVP&c+&b] Username", "enchanted": false },
    { "id": "arrow", "apiKey": "projectiletrail_descent_dragon", "opalCost": 12, "isCosmetic": true, "cost": "12 Opals", "baseTitle": "Descent Dragon Projectile Trail", "rawName": "&aDescent Dragon Projectile Trail", "baseLore": "&8New Cosmetic\n\n&7Prestige-ified version of the &6Double\n&6Dragon Projectile Trail&7.", "enchanted": false },
    { "id": "diamond_block", "texture": "img/skywars/diamond_block.png", "apiKey": "perk_slot", "opalCost": 20, "isCosmetic": false, "cost": "20 Opals", "baseTitle": "7th Perk Slot", "rawName": "&a7th Perk Slot", "baseLore": "&8Permanent Upgrade\n\n&7Unlocks a final &a7th Perk Slot &7in\n&7Normal and Mega SkyWars.", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false },
    null, null,
    { "id": "diamond_hoe", "apiKey": "fallen_angel_kit", "opalCost": 25, "isCosmetic": false, "cost": "25 Opals", "baseTitle": "Fallen Angel Kit", "rawName": "&aFallen Angel Kit", "baseLore": "&8New Kit\n\n&7Commemorate your fall from grace\n&7with this totally tubular kit!", "enchanted": false },
    null, null,
    { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false }
  ]
};

const defaultItemsBackup = JSON.parse(JSON.stringify(menuConfig.data));
let isLivePlayerLoaded = false;

// getPlusColourHex comes from global.js (theme-aware Minecraft colours, readable on every theme)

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
        // Do not wipe modifier states when color changes to allow persistent styling
      } 
      else if (code === 'l') { state.bold = true; } 
      else if (code === 'm') { state.strikethrough = true; }
      else if (code === 'n') { state.underline = true; }
      else if (code === 'o') { state.italic = true; }
      else if (code === 'r') { 
        state.color = '#AAAAAA'; 
        state.bold = state.italic = state.underline = state.strikethrough = false;
      }
      html += `<span style="${buildStyleString(state)}">${textContent}</span>`;
    } else {
      html += `<span style="${buildStyleString(state)}">${part}</span>`;
    }
  }
  return html;
}




function formatPlaytime(seconds) {
  if (!seconds || seconds <= 0) return '0m';
  const m = Math.floor(seconds / 60);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mins = m % 60;
  let str = '';
  if (d > 0) str += `${d}d `;
  if (h > 0) str += `${h}h `;
  str += `${mins}m`;
  return str;
}

function renderGrid() {
  const grid = document.getElementById('menu-grid');
  grid.style.setProperty('--cols', menuConfig.cols);
  grid.style.setProperty('--rows', menuConfig.rows);
  
  let html = '';
  const totalSlots = menuConfig.cols * menuConfig.rows;
  
  for (let i = 0; i < totalSlots; i++) {
    const item = menuConfig.data[i];
    if (!item) {
      html += `<div class="slot" data-index="${i}"></div>`;
    } else {
      let texture = item.texture;
      if (item.isLocked && item.isCosmetic) {
        texture = "img/skywars/coal_block.png";
      } else if (!item.isLocked && item.texture) {
        texture = item.texture;
      } else {
        texture = MCEngine.getApiFallback(item);
      }
      
      const slotHtml = MCEngine.makeSlotHtml(item, texture);
      html += slotHtml.replace('<div class="slot', `<div class="slot" data-index="${i}"`);
    }
  }
  grid.innerHTML = html;
  updateSelectedVisuals();
}

function updateSelectedVisuals() {
  document.querySelectorAll('.slot').forEach(el => {
    const idx = parseInt(el.getAttribute('data-index'));
    el.classList.remove('target-node', 'path-node');
    if (selectedNodes.has(idx)) {
        el.classList.add('target-node');
    } else if (currentPathNodes.has(idx)) {
        el.classList.add('path-node');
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
  return MCEngine.getApiFallback(defaultItem);
}

function handleSlotClick(index) {
  const targetItem = menuConfig.data[index];
  if (!targetItem || !targetItem.apiKey) return;

  if (isLivePlayerLoaded && !targetItem.isLocked) {
    renderUnlockedPanel(index, targetItem);
    return;
  }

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

function renderUnlockedPanel(index, item) {
  const panel = document.getElementById('path-side-panel');
  const targetNameEl = document.getElementById('path-target-name');
  const stepsContainer = document.getElementById('path-steps-container');
  const totalCostEl = document.getElementById('path-total-cost');

  const textureUrl = getBaseItemTextureUrl(index, item);

  targetNameEl.innerHTML = `
    <div class="path-header-badge">
      <img src="${textureUrl}" alt="" onerror="this.src='img/diamond.png'">
      <div style="overflow:hidden;">
        <div class="path-header-title">${item.baseTitle || 'Unlocked Item'}</div>
        <div style="font-size:11px; color:var(--text-2);">${item.isCosmetic ? 'Cosmetic' : 'Perk / Upgrade'}</div>
      </div>
    </div>
  `;

  stepsContainer.innerHTML = `
    <div class="path-unlocked-tag">✓ Already Unlocked</div>
    <div style="font-size:12px; color:var(--text-2); padding: 6px 2px; text-align:center;">
      This upgrade is already active on this profile.
    </div>
  `;

  totalCostEl.textContent = '0 Opals';
  panel.style.display = 'flex';
}

function calculateCombinedPaths() {
  const cols = menuConfig.cols;
  let allRemaining = new Set();
  let anyLocked = false;
  let globalDepths = {};

  let startNodes = [];
  if (isLivePlayerLoaded) {
    menuConfig.data.forEach((item, idx) => {
      if (item && item.apiKey && !item.isLocked) {
        startNodes.push(idx);
      }
    });
  }
  if (startNodes.length === 0) {
    startNodes = [4]; // Index 4 is Avarice (Root) in Angel's Descent
  }

  // 1. Calculate global topological depth from the true root node (4)
  let q = [{ current: 4, depth: 0 }];
  let visitedBFS = new Set([4]);
  globalDepths[4] = 0;

  while (q.length > 0) {
      const { current, depth } = q.shift();
      const r = Math.floor(current / cols);
      const c = current % cols;
      const neighbours = [ { r: r - 1, c: c }, { r: r + 1, c: c }, { r: r, c: c - 1 }, { r: r, c: c + 1 } ];

      for (const nb of neighbours) {
          if (nb.r >= 0 && nb.r < menuConfig.rows && nb.c >= 0 && nb.c < cols) {
              const nextIdx = nb.r * cols + nb.c;
              const nextItem = menuConfig.data[nextIdx];
              // Use angel.html's specific block-out logic (black_stained_glass_pane)
              if (nextItem && nextItem.apiKey && nextItem.id !== "black_stained_glass_pane" && !visitedBFS.has(nextIdx)) {
                  visitedBFS.add(nextIdx);
                  globalDepths[nextIdx] = depth + 1;
                  q.push({ current: nextIdx, depth: depth + 1 });
              }
          }
      }
  }

  // 2. Map shortest paths for all selected nodes
  selectedNodes.forEach(targetIndex => {
      let pQueue = startNodes.map(node => ({
        current: node,
        path: (isLivePlayerLoaded && !menuConfig.data[node].isLocked) ? [] : [node]
      }));
      let pVisited = new Set(startNodes);
      let shortestPath = null;

      while (pQueue.length > 0) {
          const { current, path } = pQueue.shift();
          if (current === targetIndex) {
              shortestPath = path;
              break;
          }
          const r = Math.floor(current / cols);
          const c = current % cols;
          const neighbours = [ { r: r - 1, c: c }, { r: r + 1, c: c }, { r: r, c: c - 1 }, { r: r, c: c + 1 } ];

          for (const nb of neighbours) {
              if (nb.r >= 0 && nb.r < menuConfig.rows && nb.c >= 0 && nb.c < cols) {
                  const nextIdx = nb.r * cols + nb.c;
                  const nextItem = menuConfig.data[nextIdx];
                  if (nextItem && nextItem.apiKey && nextItem.id !== "black_stained_glass_pane" && !pVisited.has(nextIdx)) {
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
          // Enforce path breakdown in default max-tree state even if "isLocked" is visually false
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

  if (!anyLocked && isLivePlayerLoaded) {
      currentPathNodes.clear();
      const idx = Array.from(selectedNodes)[0];
      renderUnlockedPanel(idx, menuConfig.data[idx]);
  } else {
      // Sort remaining required nodes by their global depth to ensure strict top-down topological order
      let sortedRemaining = Array.from(allRemaining).sort((a,b) => globalDepths[a] - globalDepths[b]);
      currentPathNodes = new Set(sortedRemaining);
      updateSelectedVisuals();
      renderPathPanel(sortedRemaining);
  }
}

function renderPathPanel(pathIndices) {
  const panel = document.getElementById('path-side-panel');
  const targetNameEl = document.getElementById('path-target-name');
  const stepsContainer = document.getElementById('path-steps-container');
  const totalCostEl = document.getElementById('path-total-cost');

  let titleStr = "Selected Upgrade";
  let imgStr = "img/diamond.png";
  if(selectedNodes.size === 1) {
      const idx = Array.from(selectedNodes)[0];
      const item = menuConfig.data[idx];
      titleStr = item.baseTitle || 'Selected Upgrade';
      imgStr = getBaseItemTextureUrl(idx, item);
  } else {
      titleStr = `${selectedNodes.size} Items Selected`;
  }

  targetNameEl.innerHTML = `
    <div class="path-header-badge">
      <img src="${imgStr}" alt="" onerror="this.src='img/diamond.png'">
      <div style="overflow:hidden;">
        <div class="path-header-title">${titleStr}</div>
        <div style="font-size:11px; color:var(--text-2);">${pathIndices.length} step${pathIndices.length === 1 ? '' : 's'} away</div>
      </div>
    </div>
  `;

  let totalOpals = 0;
  let stepsHtml = '';

  pathIndices.forEach((idx, stepNum) => {
    const it = menuConfig.data[idx];
    const cost = it.maxTier ? Math.floor(it.opalCost / it.maxTier) : (it.opalCost || 1);
    totalOpals += cost;
    const stepTexture = getBaseItemTextureUrl(idx, it);

    stepsHtml += `
      <div class="path-step-item">
        <div class="path-step-left">
          <img class="path-step-img" src="${stepTexture}" alt="" onerror="this.src='img/diamond.png'">
          <span class="path-step-name">${stepNum + 1}. ${it.baseTitle}${it.maxTier ? ' I' : ''}</span>
        </div>
        <span class="path-step-cost">${cost} Opal${cost > 1 ? 's' : ''}</span>
      </div>
    `;
  });

  stepsContainer.innerHTML = stepsHtml;
  totalCostEl.textContent = `${totalOpals} Opal${totalOpals > 1 ? 's' : ''}`;
  panel.style.display = 'flex';
}

function resetToDefault() {
  isLivePlayerLoaded = false;
  closePathPanel();
  menuConfig.data = JSON.parse(JSON.stringify(defaultItemsBackup));
  menuConfig.data.forEach(item => {
    if (item) {
      item.isLocked = false;
      if (item.baseLore) {
        if (item.rawName.includes("Opals")) {
          item.rawLore = item.baseLore.replace("{OPALS}", "∞");
        } else {
          const costText = item.cost ? `\n\n&7Cost: &9${item.cost}` : '';
          item.rawLore = item.baseLore + costText + "\n&aPurchased!";
        }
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

  setLbl('lbl-1', 'Total Opal Cost');
  setLbl('lbl-2', 'Items');
  setLbl('lbl-3', 'Upgrades');
  setLbl('lbl-4', 'Perks');
  setLbl('lbl-5', 'Cosmetics');
  setLbl('lbl-6', 'Highest Corruption');

  document.getElementById('row-7').style.display = 'none';
  document.getElementById('row-8').style.display = 'none';

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setVal('sw-wins', '293');
  setVal('sw-kills', '31');
  setVal('sw-kdr', '10');
  setVal('sw-wlr', '9');
  setVal('sw-heads', '12');
  setVal('sw-tokens', '14%');

  const statusEl = document.getElementById('search-status');
  if (statusEl) {
    statusEl.textContent = "Previewing all max unlocked items";
    statusEl.className = "status-gray";
  }

  renderGrid();
}

async function fetchPlayerUnlocks(searchTerm) {
  if (!searchTerm) return;
  closePathPanel();
  const statusEl = document.getElementById('search-status');
  if (statusEl) {
    statusEl.textContent = "Loading live stats from API...";
    statusEl.className = "status-gray";
  }

  if (typeof window.showLoader === 'function') {
    window.showLoader("Loading Angel's Descent...");
  }

  try {
    const data = await LitAPI.player(searchTerm);   // one request; friendly errors (not found, Hypixel down, rate limit)

    isLivePlayerLoaded = true;
    history.replaceState(null, '', '?player=' + encodeURIComponent(data.username)); // keeps the URL shareable

    const swPackages = (data.angelsDescent?.packages || []).map(p => p.toLowerCase());
    const swStats = data.angelsDescent?.stats || {};
    const userOpals = data.angelsDescent?.opals !== undefined ? data.angelsDescent.opals : 0;
    const userCoins = data.angelsDescent?.coins || 0;
    const userSouls = data.angelsDescent?.souls || 0;
    const userLevelFormatted = data.angelsDescent?.levelFormatted || '';
    const userCorruption = data.angelsDescent?.corruptionChance || 0;

    const avatarImg = document.getElementById('player-avatar-img');
    if (avatarImg) {
      avatarImg.src = `https://visage.surgeplay.com/bust/${data.uuid}`;
      avatarImg.onerror = function() {
        this.src = `https://vzge.me/bust/${data.uuid}.png`;
      };
    }

    const rankHtml = formatRankHtml(data.rank, data.rankPlusColor, data.monthlyRankColor);
    const lvlBadge = document.getElementById('player-level-badge');
    if (lvlBadge) lvlBadge.innerHTML = parseMinecraftColors(userLevelFormatted);
    const rankEl = document.getElementById('player-rank-html');
    if (rankEl) rankEl.innerHTML = rankHtml;
    const uText = document.getElementById('player-username-text');
    if (uText) {
      uText.textContent = data.username;
      uText.style.color = getRankBaseColourHex(data.rank, data.monthlyRankColor);
      uText.dataset.cos = data.uuid || '';   // supporter look (lit-cosmetics.js)

      // Remove existing guild tags and insert the new one if available
      uText.parentNode.querySelectorAll('.guild-tag').forEach(e => e.remove());
      if (data.guildTag && typeof guildTagHTML === 'function') {
        uText.insertAdjacentHTML('afterend', guildTagHTML(data.guildTag, data.guildColor));
      }
    }

    const sideTitle = document.getElementById('side-panel-title');
    if (sideTitle) sideTitle.textContent = "SkyWars Summary";

    const setLbl = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setLbl('lbl-1', 'Wins');
    setLbl('lbl-2', 'Kills');
    setLbl('lbl-3', 'KDR');
    setLbl('lbl-4', 'WLR');
    setLbl('lbl-5', 'Heads');
    setLbl('lbl-6', 'Tokens');
    setLbl('lbl-7', 'Potions Brewed');
    setLbl('lbl-8', 'Playtime');

    document.getElementById('row-7').style.display = 'flex';
    document.getElementById('row-8').style.display = 'flex';

    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setVal('sw-wins', (data.angelsDescent?.wins || 0).toLocaleString());
    setVal('sw-kills', (data.angelsDescent?.kills || 0).toLocaleString());
    setVal('sw-kdr', data.angelsDescent?.kdr || "0.00");
    setVal('sw-wlr', data.angelsDescent?.wlr || "0.00");
    setVal('sw-heads', (data.angelsDescent?.heads || 0).toLocaleString());
    setVal('sw-tokens', (data.angelsDescent?.tokens || 0).toLocaleString());
    setVal('sw-potions', (data.angelsDescent?.potionsBrewed || 0).toLocaleString());
    setVal('sw-playtime', formatPlaytime(data.angelsDescent?.timePlayed || 0));

    let totalOpalsSpent = 0;

    menuConfig.data.forEach(item => {
      if (!item) return;

      if (item.id === "custom_opal" && item.baseLore) {
        item.rawLore = item.baseLore.replace("{OPALS}", userOpals.toLocaleString());
        item.isLocked = false;
        return;
      }

      if (!item.apiKey) return;

      let currentTier = 0;
      let isFullyMaxed = false;
      const key = item.apiKey.toLowerCase();

      if (item.maxTier) {
        const rawVal = swStats[key] ?? swStats[`solo_${key}`] ?? swStats[`angels_descent_${key}`];
        if (typeof rawVal === 'number' && rawVal > 0) {
          currentTier = rawVal;
        } else {
          for (let t = item.maxTier; t >= 1; t--) {
            if (swPackages.includes(`${key}_${t}`) || swPackages.includes(`angels_descent_${key}_${t}`)) {
              currentTier = t;
              break;
            }
          }
        }
        isFullyMaxed = currentTier >= item.maxTier;
      } else {
        const rawVal = swStats[key] ?? swStats[`angels_descent_${key}`];
        const isStatUnlocked = (typeof rawVal === 'number' && rawVal > 0) || rawVal === true;
        const isPackageUnlocked = swPackages.includes(`angels_descent_${key}`) || swPackages.includes(key);

        if (isStatUnlocked || isPackageUnlocked) {
          currentTier = 1;
          isFullyMaxed = true;
        }
      }

      if (isFullyMaxed && item.opalCost) {
        totalOpalsSpent += item.opalCost;
      } else if (currentTier > 0 && item.maxTier && item.opalCost) {
        totalOpalsSpent += Math.floor((item.opalCost / item.maxTier) * currentTier);
      }

      const titleBase = item.baseTitle || item.rawName.replace(/&[0-9a-f]/gi, '').replace(/§[0-9a-f]/gi, '');

      if (isFullyMaxed) {
        item.id = item.originalId || item.id;
        item.isLocked = false;
        item.rawName = `&a${titleBase}${item.maxTier ? ' ' + NUM_ROMAN[item.maxTier - 1] : ''}`;
        item.rawLore = item.baseLore + "\n\n&aPurchased!";
      } else if (currentTier > 0) {
        item.id = item.originalId || item.id;
        item.isLocked = false;
        item.rawName = `&a${titleBase} ${NUM_ROMAN[currentTier - 1]}`;
        item.rawLore = item.baseLore + `\n\n&7Cost: &9${item.cost}\n&eCurrent Tier: ${currentTier}/${item.maxTier}`;
      } else {
        if (!item.originalId) item.originalId = item.id;
        item.id = item.isCosmetic ? "coal_block" : "coal";
        item.isLocked = true;
        item.rawName = `&c${titleBase}${item.maxTier ? ' ' + NUM_ROMAN[item.maxTier - 1] : ''}`;
        item.rawLore = item.baseLore + `\n\n&7Cost: &9${item.cost}\n&cLocked!\n&eClick to show unlock path`;
      }
    });

    const pillOpals = document.getElementById('pill-opals');
    if (pillOpals) {
      pillOpals.innerHTML = `<span style="color:var(--stat-blue)">${userOpals.toLocaleString()}</span> <span style="color:var(--text-3, var(--text-2))">(${totalOpalsSpent.toLocaleString()} Spent)</span>`;
    }
    setVal('pill-coins', userCoins.toLocaleString());
    setVal('pill-souls', userSouls.toLocaleString());
    setVal('pill-corruption', `${userCorruption}%`);
    
    const defaultCard = document.getElementById('default-info-card');
    const summaryPanel = document.getElementById('player-summary-panel');
    if (defaultCard) defaultCard.style.display = 'none';
    if (summaryPanel) summaryPanel.style.display = 'flex';

    if (statusEl) {
      statusEl.textContent = `Showing Angel's Descent unlocks for ${data.username}`;
      statusEl.insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(data.fetchedAt));
      statusEl.className = "status-green";
    }
    renderGrid();

  } catch (e) {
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

let angelTour = null;
if (typeof LitTour !== 'undefined') {
  angelTour = new LitTour('angel', [
    {
      target: '#player-input',
      title: 'Search Player',
      desc: 'Enter any username or UUID to inspect live tree unlocks, Opals spent, and stats.',
      position: 'bottom'
    },
    {
      target: '#stats-side-panel',
      title: 'Tree & Player Stats',
      desc: "Displays total Angel's Descent tree costs by default, and switches to live SkyWars summary stats when loaded.",
      position: 'top'
    },
    {
      target: '.slot[data-index="11"]',
      title: 'Click to Pathfind',
      desc: 'Click Tenacity to calculate its shortest unlock path!',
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

  document.getElementById('search-btn').addEventListener('click', () => {
    const val = document.getElementById('player-input').value.trim();
    fetchPlayerUnlocks(val);
  });

  document.getElementById('reset-btn').addEventListener('click', () => {
    document.getElementById('player-input').value = '';
    resetToDefault();
  });

  document.getElementById('player-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const val = document.getElementById('player-input').value.trim();
      fetchPlayerUnlocks(val);
    }
  });

  document.getElementById('menu-grid').addEventListener('click', (e) => {
    const slotEl = e.target.closest('.slot');
    if (!slotEl) return;
    const index = parseInt(slotEl.getAttribute('data-index'), 10);
    if (!isNaN(index)) {
      if (angelTour && angelTour.active) {
        angelTour.skip();
      }
      handleSlotClick(index);
    }
  });

  // Deep-link: /skywars?player=NAME loads that player straight away
  const urlPlayer = (new URLSearchParams(window.location.search).get('player') || '').trim();
  if (urlPlayer) {
    document.getElementById('player-input').value = urlPlayer;
    fetchPlayerUnlocks(urlPlayer);
  }

  setTimeout(() => {
    if (angelTour && !urlPlayer) angelTour.start(false);   // don't show the tour over a loaded player
  }, 600);
});

document.addEventListener('tt-format', (e) => {
  const it = e.detail.item;
  let h = `<span class="tt-name" style="text-shadow: 2px 2px 2px rgba(0,0,0,0.6);">${parseMinecraftColors(it.rawName || '&f' + it.id)}</span>`;
  
  if (it.rawLore) {
    const lines = it.rawLore.split('\n');
    for (const l of lines) {
      h += `<span class="tt-line" style="text-shadow: 2px 2px 2px rgba(0,0,0,0.6); min-height: 16px;">${parseMinecraftColors(l)}</span>`;
    }
  }
  e.detail.html = h;
});
