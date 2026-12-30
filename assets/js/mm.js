/* mm.js: page script for mm.html (moved out of the HTML so browsers can cache it). Loaded at the same spot, so it runs exactly as before. */
let currentMode = 'classic';
let isMultiSelect = false;
let isLivePlayerLoaded = false;
let selectedNodes = new Set();
let currentPathNodes = new Set();

const glass = { "id": "black_stained_glass_pane", "rawName": " ", "rawLore": "", "enchanted": false, "apiKey": "glass" };

function buildModeArray(items) {
  const arr = new Array(81).fill(null);
  for (let r = 0; r < 9; r++) {
    arr[r * 9 + 1] = glass;
    arr[r * 9 + 7] = glass;
  }
  for (const [idx, item] of Object.entries(items)) {
    arr[idx] = item;
  }
  return arr;
}


const modesData = {
  "classic": buildModeArray({
    4: { "id": "bow", "apiKey": "Firststeps", "costVal": 1, "reqLore": "Collect 10 Gold", "rewardTokens": 1000, "baseTitle": "First Steps", "rawName": "&aFirst Steps", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Collect 10 Gold and earn a Bow.\n\n&7Progress: {VAL}/1\n\n&7&oGold spawns on the ground during\n&7&othe game. Having 10 Gold in your\n&7&oinventory earns you a Bow and\n&7&oArrow, which gives you one chance\n&7&oto stop the Murderer.\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    12: { "id": "diamond_sword", "apiKey": "Sneaky", "costVal": 3, "reqLore": "Kill 3 players as Murderer", "rewardTokens": 1000, "baseTitle": "Sneaky", "rawName": "&aSneaky", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Kill players as the Murderer.\n\n&7Progress: {VAL}/3\n\n&7&oThe Murderer's goal is to kill\n&7&oeveryone without anyone figuring\n&7&oout who they are. It's best to kill\n&7&opeople when no one else is looking!\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    13: { "id": "gold_ingot", "apiKey": "Highroller", "costVal": 20, "reqLore": "Spend 20 Gold", "rewardTokens": 0, "baseTitle": "High Roller", "rawName": "&aHigh Roller", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Spend Gold.\n\n&7Progress: {VAL}/20\n\n&7&oBesides Bow and Arrows, Gold can\n&7&oalso be spent on maps for other\n&7&oitems and perks, such as\n&7&oConsumables or Traps.\n\n&7Reward\n&8+&bCoffin Close Death Cry", "enchanted": false },
    14: { "id": "apple", "apiKey": "Localspecialty", "costVal": 5, "reqLore": "Use 5 Consumables", "rewardTokens": 1000, "baseTitle": "Local Specialty", "rawName": "&aLocal Specialty", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Use Consumables.\n\n&7Progress: {VAL}/5\n\n&7&oOn some maps you are able to\n&7&opurchase Consumables for low\n&7&oamounts of Gold. They have a variety\n&7&oof effects that can get you out of a\n&7&opinch.\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    15: { "id": "potion", "texture": "img/mm/water_bottle.png", "apiKey": "Cornucopia", "costVal": 5, "reqLore": "Use Consumables on 5 maps", "rewardTokens": 1000, "baseTitle": "Cornucopia", "rawName": "&aCornucopia", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Use Consumables on different maps.\n\n&7Progress: {VAL}/5\n\n&7&oOn Darkfall and Library you can find\n&7&oMystery Potions. When consumed,\n&7&oMystery Potions can either provide\n&7&oyou with a helpful or harmful effect.\n&7&oWatch out!\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    21: { "id": "bow", "apiKey": "Legacy", "costVal": 1, "reqLore": "Shoot Murderer with Det Bow", "rewardTokens": 2000, "baseTitle": "Legacy", "rawName": "&aLegacy", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Pick up a Detective Bow and shoot\n&7the Murderer.\n\n&7Progress: {VAL}/1\n\n&7&oThe Detective drops their Bow on\n&7&odeath. Any Innocent player can then\n&7&opick it up, at which point their job\n&7&obecomes to shoot the Murderer.\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    23: { "id": "clock", "apiKey": "Survival", "costVal": 1, "reqLore": "Win by timeout as Innocent", "rewardTokens": 0, "baseTitle": "Survival", "rawName": "&aSurvival", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Win games due to the timer running\n&7out as Innocent.\n\n&7Progress: {VAL}/1\n\n&7&oOnce 2 non-Murderers remain, all\n&7&oplayers will be shown on the map.\n&7&oOnce 1 player is remaining, the\n&7&oMurderer gets Speed I.\n\n&7Reward\n&8+&bCampfire Leftovers Knife Skin", "enchanted": false },
    29: { "id": "tripwire_hook", "texture": "img/mm/tripwire_hook.png", "apiKey": "Serialtrapper", "costVal": 3, "reqLore": "Trap 3 Murderers", "rewardTokens": 2000, "baseTitle": "Serial Trapper", "rawName": "&aSerial Trapper", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Kill Murderers with Traps on\n&7different maps.\n\n&7Progress: {VAL}/3\n\n&7&oTraps give you a chance to kill the\n&7&oMurderer without a Bow, but you\n&7&ohave to lure them into one first!\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    30: { "id": "string", "apiKey": "Trapping101", "costVal": 5, "reqLore": "Activate 5 Traps", "rewardTokens": 2000, "baseTitle": "Trapping 101", "rawName": "&aTrapping 101", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Activate Traps.\n\n&7Progress: {VAL}/5\n\n&7&oCertain maps have deadly Traps that\n&7&ocan be activated with Gold. If you\n&7&oknow who the Murderer is, try and\n&7&olure them into a Trap to kill them!\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    31: { "id": "arrow", "apiKey": "Quickdraw", "costVal": 3, "reqLore": "Kill 3 Murderers with Bow", "rewardTokens": 2000, "baseTitle": "Quickdraw", "rawName": "&aQuickdraw", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Kill Murderers with a Bow.\n\n&7Progress: {VAL}/3\n\n&7&oClassic mode has one Murderer, while\n&7&oDouble Up! has two. Killing all\n&7&oMurderers wins the game for\n&7&osurviving Innocents and Detectives.\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    39: { "id": "iron_sword", "apiKey": "Deadlyprecision", "costVal": 10, "reqLore": "Get 10 Knife Throw Kills", "rewardTokens": 0, "baseTitle": "Deadly Precision", "rawName": "&aDeadly Precision", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Kill players with Knife Throws as the\n&7Murderer.\n\n&7Progress: {VAL}/10\n\n&7&oRight click with a Knife to throw it.\n&7&oKnives have a cooldown of 10\n&7&oseconds between throws.\n\n&7Reward\n&8+&bUnsubtle Gravestone", "enchanted": false },
    47: { "id": "filled_map", "apiKey": "Jobsearch", "costVal": 15, "reqLore": "Pick up 15 Det Bows", "rewardTokens": 0, "baseTitle": "Job Search", "rawName": "&aJob Search", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Pick up dropped Detective Bows.\n\n&7Progress: {VAL}/15\n\n&7&oThis map can be an invaluable tool\n&7&ofor finding dropped Detective Bows,\n&7&obut it can also help Murderers find\n&7&oInnocents in the last 30 seconds of\n&7&oa game!\n\n&7Reward\n&8+&6Shred Knife Skin", "enchanted": false },
    48: { "id": "emerald", "apiKey": "Hero", "costVal": 4, "reqLore": "Kill 4 Murderers as Innocent", "rewardTokens": 2000, "baseTitle": "Hero of the Day", "rawName": "&aHero of the Day", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Kill Murderers as an Innocent.\n\n&7Progress: {VAL}/4\n\n&7&oKilling the Murderer as an Innocent\n&7&omakes you the \"Hero\". This can\n&7&oeither be done with a Bow or Trap kill.\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    49: { "id": "leather", "apiKey": "Makeshiftshield", "costVal": 5, "reqLore": "Block 5 Knives with Arrows", "rewardTokens": 0, "baseTitle": "Makeshift Shield", "rawName": "&aMakeshift Shield", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Block a Murderer's Knife Throw with\n&7an Arrow.\n\n&7Progress: {VAL}/5\n\n&7&oArrows and Thrown Knives will collide\n&7&oif they hit one another, stopping both.\n\n&7Reward\n&8+&6Wither Skull Projectile Trail", "enchanted": false },
    50: { "id": "blaze_rod", "apiKey": "Pythagoreandisposal", "costVal": 3, "reqLore": "Get 3 Knife double kills", "rewardTokens": 3000, "baseTitle": "Pythagorean Disposal", "rawName": "&aPythagorean Disposal", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Get double kills with Knife Throws.\n\n&7Progress: {VAL}/3\n\n&7&oThrown Knives will pierce through\n&76otargets, meaning you can kill multiple\n&7&oplayers with just one throw if lined\n&7&oup properly.\n\n&7Reward\n&8+&23,000 &7Murder Mystery Tokens", "enchanted": false },
    56: { "id": "bone_meal", "apiKey": "Panekiller", "costVal": 4, "reqLore": "Kill 4 players through glass", "rewardTokens": 3000, "baseTitle": "Pane-Killer", "rawName": "&aPane-Killer", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Kill players with knives thrown\n&7through glass panes.\n\n&7Progress: {VAL}/4\n\n&7&oKnives will crack and pass through\n&7&oGlass Panes when thrown. Knives can\n&7&oalso pass through Barrier blocks.\n\n&7Reward\n&8+&23,000 &7Murder Mystery Tokens", "enchanted": false },
    58: { "id": "feather", "apiKey": "Lawmaker", "costVal": 15, "reqLore": "Kill 15 Murderers as Det", "rewardTokens": 3000, "baseTitle": "Lawmaker", "rawName": "&aLawmaker", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Kill Murderers as the Detective.\n\n&7Progress: {VAL}/15\n\n&7&oThe Detective does not earn\n&7&oanything upon collecting 10 or more\n&7&oGold as they already have a Bow and\n&7&oinfinite Arrows. Use this Gold\n&7&oelsewhere, like on Traps or\n&7&oConsumables.\n\n&7Reward\n&8+&23,000 &7Murder Mystery Tokens", "enchanted": false },
    67: { "id": "golden_sword", "apiKey": "Bloodlust", "costVal": 100, "reqLore": "Kill 100 players as Murderer", "rewardTokens": 0, "baseTitle": "Bloodlust", "rawName": "&aBloodlust", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Kill players as the Murderer.\n\n&7Progress: {VAL}/100\n\n&7&oFind a strategy that suits you. Some\n&7&oare aggressive Murderers who kill\n&7&oeveryone they see. Others are more\n&76omethodical and wait for the right\n&7&oopportunities so they are not found.\n\n&7Reward:\n&8+&5Puddle Death Cry", "enchanted": false },
    76: { "id": "diamond", "apiKey": "Trulymad", "costVal": 100, "reqLore": "Win 100 games", "rewardTokens": 0, "baseTitle": "Truly Mad", "rawName": "&aTruly Mad", "baseLore": "&8Classic / Double Up! Challenge\n\n&7Win games.\n\n&7Progress: {VAL}/100\n\n&7&oPut all of your acquired knowledge\n&7&oto the test for one final challenge.\n\n&7Reward\n&8+&5Creeper Gravestone", "enchanted": false }
  }),

  "infection": buildModeArray({
    4: { "id": "gold_ingot", "apiKey": "Reloaded", "costVal": 1, "reqLore": "Collect 6 Gold as Survivor", "rewardTokens": 0, "baseTitle": "Reloaded", "rawName": "&aReloaded", "baseLore": "&8Infection Challenge\n\n&7Collect 6 Gold as a Survivor and\n&7earn extra Arrows.\n\n&7Progress: {VAL}/1\n\n&7&oCollecting 6 Gold as a Survivor will\n&7&oearn you 24 extra Arrows. As the\n&7&ogame progresses, you will likely run\n&7&oout of Arrows, so it's important to\n&7&oget more!\n\n&7Reward\n&8+&bUnadorned Gravestone", "enchanted": false },
    13: { "id": "rotten_flesh", "apiKey": "Firstofmany", "costVal": 1, "reqLore": "Kill an Infected", "rewardTokens": 1000, "baseTitle": "First of Many", "rawName": "&aFirst of Many", "baseLore": "&8Infection Challenge\n\n&7Kill an Infected.\n\n&7Progress: {VAL}/1\n\n&7&oYou can easily distinguish Infected\n&7&oby their skin, lack of an Iron\n&7&oChestplate, and both Speed and Jump\n&7&oBoost effects.\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    14: { "id": "bone", "apiKey": "Oneofus", "costVal": 2, "reqLore": "Infect 2 Survivors", "rewardTokens": 1000, "baseTitle": "One of Us", "rawName": "&aOne of Us", "baseLore": "&8Infection Challenge\n\n&7Infect Survivors.\n\n&7Progress: {VAL}/2\n\n&7&oTry to sneak up on and pick off lone\n&7&oSurvivors. Once there are no\n&7&oSurvivors left, the Infected win!\n&7&oRemember, you will resp*awn as long\n&7&oas the Alpha is alive.\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    15: { "id": "gunpowder", "apiKey": "Mowingdown", "costVal": 4, "reqLore": "Kill 4 Infected", "rewardTokens": 0, "baseTitle": "Mowing Down", "rawName": "&aMowing Down", "baseLore": "&8Infection Challenge\n\n&7Kill Infected.\n\n&7Progress: {VAL}/4\n\n&7&oInfected have the advantage in a\n&7&oclose-quarters battle. Use your\n&7&oBow's range to your advantage!\n\n&7Reward\n&8+&bStatic Death Cry", "enchanted": false },
    21: { "id": "spider_eye", "apiKey": "Distanttransmission", "costVal": 1, "reqLore": "Infect via Knife Throw", "rewardTokens": 0, "baseTitle": "Distant Transmission", "rawName": "&aDistant Transmission", "baseLore": "&8Infection Challenge\n\n&7Infect a player with a Knife Throw.\n\n&7Progress: {VAL}/1\n\n&7&oIt can be quite difficult to infect\n&7&oSurvivors as their Bows out-range\n&7&oyou. Use your limited Knife Throws\n&7&owisely to help secure kills you\n&7&ootherwise couldn't have gotten.\n\n&7Reward\n&8+&510,000 Spoons Knife Skin", "enchanted": false },
    22: { "id": "iron_sword", "apiKey": "Viralknife", "costVal": 1, "reqLore": "Collect 5 Gold as Infected", "rewardTokens": 1000, "baseTitle": "Viral Knife", "rawName": "&aViral Knife", "baseLore": "&8Infection Challenge\n\n&7Collect 5 Gold as an Infected and\n&7earn a Knife Throw.\n\n&7Progress: {VAL}/1\n\n&7&oCollecting 5 Gold as an Infected will\n&7&oearn you a single Knife Throw. Right\n&7&oclick with the Knife in your hand to\n&7&othrow it.\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    23: { "id": "iron_chestplate", "apiKey": "Postpandemic", "costVal": 1, "reqLore": "Win as Survivor", "rewardTokens": 2000, "baseTitle": "Post Pandemic", "rawName": "&aPost Pandemic", "baseLore": "&8Infection Challenge\n\n&7Win a game as a Survivor.\n\n&7Progress: {VAL}/1\n\n&7&oSurvivors win by lasting until the\n&7&ogame timer runs out or when all\n&7&oInfected are dead.\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    32: { "id": "wheat_seeds", "apiKey": "Cuttingtheroots", "costVal": 2, "reqLore": "Kill/reveal Alpha 2 times", "rewardTokens": 2000, "baseTitle": "Cutting the Roots", "rawName": "&aCutting the Roots", "baseLore": "&8Infection Challenge\n\n&7Kill or reveal the Alpha.\n\n&7Progress: {VAL}/2\n\n&7&oRevealing and killing the Alpha stops\n&7&oInfected from respawning. Once the\n&7&oAlpha and all Infected are dead, the\n&7&oremaining Survivors win.\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    40: { "id": "poisonous_potato", "apiKey": "Exponentiation", "costVal": 25, "reqLore": "Infect 25 Survivors", "rewardTokens": 3000, "baseTitle": "Exponentiation", "rawName": "&aExponentiation", "baseLore": "&8Infection Challenge\n\n&7Infect Survivors.\n\n&7Progress: {VAL}/25\n\n&7&oSince Infected respawn indefinitely\n&7&ountil the Alpha dies, they are able to\n&7&omake far more risky plays.\n\n&7Reward\n&8+&23,000 &7Murder Mystery Tokens", "enchanted": false },
    41: { "id": "glowstone_dust", "apiKey": "Holdground", "costVal": 2, "reqLore": "Kill 5 Infected in 1 game", "rewardTokens": 0, "baseTitle": "Hold Your Ground", "rawName": "&aHold Your Ground", "baseLore": "&8Infection Challenge\n\n&7Kill 5 Infected in a single game.\n\n&7Progress: {VAL}/2\n\n&7&oYou can shoot thrown Knives out of\n&7&othe air with Arrows, but it's also\n&7&opossible to dodge them. It's not easy\n&7&ofor Infected to earn Knife Throws!\n\n&7Reward\n&8+&5Floral Gravestone", "enchanted": false },
    42: { "id": "wooden_sword", "apiKey": "Patientzero", "costVal": 1, "reqLore": "Win as the Alpha", "rewardTokens": 2000, "baseTitle": "Patient Zero", "rawName": "&aPatient Zero", "baseLore": "&8Infection Challenge\n\n&7Win a game as the Alpha.\n\n&7Progress: {VAL}/1\n\n&7&oIf you are unrevealed as the Alpha, \n&7&oit's best to stay away from Infected\n&7&oand to act as much like a Survivor\n&7&oas possible.\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    47: { "id": "fermented_spider_eye", "apiKey": "Silverbullet", "costVal": 15, "reqLore": "Kill/reveal Alpha 15 times", "rewardTokens": 0, "baseTitle": "Silver Bullet", "rawName": "&aSilver Bullet", "baseLore": "&8Infection Challenge\n\n&7Kill or reveal the Alpha.\n\n&7Progress: {VAL}/15\n\n&7&oRevealing and killing the Alpha stops\n&7&oInfected players from respawning.\n&7&oOnce the Alpha and all Infected are\n&7&odead, Survivors win.\n\n&7Reward\n&8+&6Glitch Projectile Trail", "enchanted": false },
    48: { "id": "diamond_sword", "apiKey": "Lurkingcontagion", "costVal": 30, "reqLore": "Infect 30 Survivors as Alpha", "rewardTokens": 3000, "baseTitle": "Lurking Contagion", "rawName": "&aLurking Contagion", "baseLore": "&8Infection Challenge\n\n&7Infect Survivors as Alpha while not\n&7yet revealed.\n\n&7Progress: {VAL}/30\n\n&7&oThe Alpha can throw their Knife an\n&7&oinfinite number of times, but it has a\n&7&o15-second cooldown.\n\n&7Reward\n&8+&23,000 &7Murder Mystery Tokens", "enchanted": false },
    49: { "id": "diamond_helmet", "apiKey": "Crowdcontrol", "costVal": 33, "reqLore": "Kill 33 Infected", "rewardTokens": 0, "baseTitle": "Crowd Control", "rawName": "&aCrowd Control", "baseLore": "&8Infection Challenge\n\n&7Kill Infected.\n\n&7Progress: {VAL}/33\n\n&7&oAreas of the map that only need to\n&7&obe defended from a single direction\n&7&oare great for surviving long term.\n\n&7Reward\n&8+&5Up in Flames Death Cry", "enchanted": false },
    58: { "id": "diamond_shovel", "apiKey": "Contagioncontained", "costVal": 25, "reqLore": "Win 25 games as Survivor", "rewardTokens": 3000, "baseTitle": "Contagion Contained", "rawName": "&aContagion Contained", "baseLore": "&8Infection Challenge\n\n&7Win games as a Survivor.\n\n&7Progress: {VAL}/25\n\n&7&oIf the Alpha hasn't infected any\n&7&oSurvivors in 30 seconds, their\n&7&olocation will be shown on the map.\n\n&7Reward\n&8+&23,000 &7Murder Mystery Tokens", "enchanted": false },
    67: { "id": "potion", "texture": "img/mm/water_bottle.png", "apiKey": "Doubledosage", "costVal": 2, "reqLore": "Reveal AND kill Alpha twice", "rewardTokens": 0, "baseTitle": "Double Dosage", "rawName": "&aDouble Dosage", "baseLore": "&8Infection Challenge\n\n&7Reveal AND kill the Alpha in a single\n&7game.\n\n&7Progress: {VAL}/2\n\n&7&oAs a Survivor, if the Alpha hasn't\n&7&obeen revealed, shoot other\n&7&oSurvivors who you suspet are\n&7&oactually the Alpha.\n\n&7Reward\n&8+&6Gold Spray Painted Shovel Knife Skin", "enchanted": false },
    76: { "id": "diamond", "apiKey": "Totaloutbreak", "costVal": 1, "reqLore": "Infect 8 Survivors as Alpha", "rewardTokens": 0, "baseTitle": "Total Outbreak", "rawName": "&aTotal Outbreak", "baseLore": "&8Infection Challenge\n\n&7Infect 8 Survivors in a single game\n&7as the Alpha.\n\n&7Progress: {VAL}/1\n\n&7&oPut all of your acquired knowledge\n&7&oto the test for one final challenge.\n\n&7Reward\n&8+&6Botanic Gravestone", "enchanted": false }
  }),

  "assassins": buildModeArray({
    4: { "id": "map", "apiKey": "Firstjob", "costVal": 1, "reqLore": "Kill your Target", "rewardTokens": 0, "baseTitle": "First Job", "rawName": "&aFirst Job", "baseLore": "&8Assassins Challenge\n\n&7Kill your Target.\n\n&7Progress: {VAL}/1\n\n&7&oAt the start of the match you will\n&7&oreceive a Kill Contract. Once you kill\n&7&oyour Target, you will get a new one.\n&7&oWatch out, as your Target can also\n&7&okill you!\n\n&7Reward\n&8+&bHumble Gravestone", "enchanted": false },
    13: { "id": "bow", "apiKey": "Armed", "costVal": 1, "reqLore": "Collect 5 Gold and earn a Bow", "rewardTokens": 1000, "baseTitle": "Armed", "rawName": "&aArmed", "baseLore": "&8Assassins Challenge\n\n&7Collect 5 Gold and earn a Bow.\n\n&7Progress: {VAL}/1\n\n&7&oYou only need to collect 5 Gold to\n&7&oearn a Bow and Arrow. Use it as\n&7&oanother ranged option to kill your\n&7&oTarget or Assassin.\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    20: { "id": "iron_shovel", "apiKey": "Slaughterhouse", "costVal": 1, "reqLore": "Kill 3 players in 1 game", "rewardTokens": 2000, "baseTitle": "Slaughterhouse", "rawName": "&aSlaughterhouse", "baseLore": "&8Assassins Challenge\n\n&7Kill 3 players in a single game.\n\n&7Progress: {VAL}/1\n\n&7&oKilling a player rewards you with 1\n&7&oGold. You can either save up for a\n&7&oBow or spend it on maps with\n&7&opurchasable items.\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    21: { "id": "gold_ingot", "apiKey": "Cleanjob", "costVal": 1, "reqLore": "Win a game", "rewardTokens": 0, "baseTitle": "Clean Job", "rawName": "&aClean Job", "baseLore": "&8Assassins Challenge\n\n&7Win a game.\n\n&7Progress: {VAL}/1\n\n&7&oThe game ends once 2 players\n&7&oremain. Only the players with at least\n&7&o1 kill get a win.\n\n&7Reward\n&8+&aFragile Plant Knife Skin", "enchanted": false },
    22: { "id": "iron_sword", "apiKey": "Selfdefense", "costVal": 1, "reqLore": "Kill your Assassin", "rewardTokens": 1000, "baseTitle": "Self-Defense", "rawName": "&aSelf-Defense", "baseLore": "&8Assassins Challenge\n\n&7Kill your Assassin.\n\n&7Progress: {VAL}/1\n\n&7&oOne other player in the match will\n&7&ohave you as their Target. When they\n&7&oget close to you, the edges of your\n&7&oscreen will turn red. Try to kill them\n&7&obefore they kill you!\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    23: { "id": "feather", "apiKey": "Eyeonprey", "costVal": 2, "reqLore": "Kill 2 players with a Bow", "rewardTokens": 0, "baseTitle": "Eye on Prey", "rawName": "&aEye on Prey", "baseLore": "&8Assassins Challenge\n\n&7Kill players with a Bow.\n\n&7Progress: {VAL}/2\n\n&7&oSimilar to Knives, Bows can only be\n&7&oused to kill your Target or Assassin.\n&7&oHitting anyone else will stun you for\n&7&o5 seconds.\n\n&7Reward\n&8+&bSigh Death Cry", "enchanted": false },
    24: { "id": "string", "apiKey": "Collateral", "costVal": 2, "reqLore": "Kill 2 neutral players with Traps", "rewardTokens": 1000, "baseTitle": "Collateral Damage", "rawName": "&aCollateral Damage", "baseLore": "&8Assassins Challenge\n\n&7Kill neutral players with Traps.\n\n&7Progress: {VAL}/2\n\n&7&oTraps are the only way to kill\n&7&oplayers who are neither your\n&7&oTarget nor Assassin.\n\n&7Reward\n&8+&21,000 &7Murder Mystery Tokens", "enchanted": false },
    30: { "id": "redstone", "apiKey": "Bountyhunter", "costVal": 15, "reqLore": "Kill your Target 15 times", "rewardTokens": 2000, "baseTitle": "Bounty Hunter", "rawName": "&aBounty Hunter", "baseLore": "&8Assassins Challenge\n\n&7Kill your Target.\n\n&7Progress: {VAL}/15\n\n&7&oWhen you kill your Target, you\n&7&oreceive whoever their Target was as\n&7&oyour new Target.\n\n&7Reward\n&8+&22,000 &7Murder Mystery Tokens", "enchanted": false },
    33: { "id": "wooden_axe", "apiKey": "Dualproficiency", "costVal": 3, "reqLore": "Melee & Knife kill 3 times", "rewardTokens": 0, "baseTitle": "Dual Proficiency", "rawName": "&aDual Proficiency", "baseLore": "&8Assassins Challenge\n\n&7Kill a player with melee and a Knife\n&7Throw in a single game.\n\n&7Progress: {VAL}/3\n\n&7&oRight click with a Knife to throw it.\n&7&oKnives have a cooldown of 5\n&7&oseconds between throws.\n\n&7Reward\n&8+&6Derailed Projectile Trail", "enchanted": false },
    39: { "id": "stick", "apiKey": "Huntsman", "costVal": 6, "reqLore": "Kill 6 players with a Bow", "rewardTokens": 0, "baseTitle": "Huntsman", "rawName": "&aHuntsman", "baseLore": "&8Assassins Challenge\n\n&7Kill players with a Bow.\n\n&7Progress: {VAL}/6\n\n&7&oArrows and thrown Knives will knock\n&7&oeach other out of the air.\n\n&7Reward\n&8+&5Warrior Gravestone", "enchanted": false },
    40: { "id": "diamond_sword", "apiKey": "Deadoralive", "costVal": 15, "reqLore": "Kill your Assassin 15 times", "rewardTokens": 3000, "baseTitle": "Dead or Alive", "rawName": "&aDead or Alive", "baseLore": "&8Assassins Challenge\n\n&7Kill your Assassin.\n\n&7Progress: {VAL}/15\n\n&7&oWhen you are nearing your Assassin,\n&7&oa heartbeat sound will begin to play.\n&7&oThe closer you get, the faster it\n&7&obecomes. It also shows above your\n&7&ohotbar.\n\n&7Reward\n&8+&23,000 &7Murder Mystery Tokens", "enchanted": false },
    49: { "id": "firework_star", "apiKey": "Grandslam", "costVal": 1, "reqLore": "Get all 4 kill types in 1 game", "rewardTokens": 3000, "baseTitle": "Grand Slam", "rawName": "&aGrand Slam", "baseLore": "&8Assassins Challenge\n\n&7Kill a player with melee, a Knife\n&7Throw, a Bow, and a Trap in a single\n&7game.\n\n&7Progress: {VAL}/1\n\n&7&oThrown Knives can pierce through\n&7&oplayers and glass panes.\n\n&7Reward\n&8+&23,000 &7Murder Mystery Tokens", "enchanted": false },
    50: { "id": "ender_pearl", "apiKey": "Deathdefy", "costVal": 1, "reqLore": "Kill Assassin while stunned", "rewardTokens": 0, "baseTitle": "Death Defy", "rawName": "&aDeath Defy", "baseLore": "&8Assassins Challenge\n\n&7Kill your Assassin while stunned.\n\n&7Progress: {VAL}/1\n\n&7&oWhile stunned, your movement is much\n&7&oslower and you are unable to use\n&7&oyour Knife. However, there are\n&7&oother ways to kill players while in\n&7&othis state.\n\n&7Reward\n&8+&6Double Death Scythe Knife Skin", "enchanted": false },
    58: { "id": "golden_hoe", "apiKey": "Seasonedhitman", "costVal": 100, "reqLore": "Kill 100 players", "rewardTokens": 0, "baseTitle": "Seasoned Hitman", "rawName": "&aSeasoned Hitman", "baseLore": "&8Assassins Challenge\n\n&7Kill players.\n\n&7Progress: {VAL}/100\n\n&7&oOnce 5 players remain, all players\n&7&oare shown on the map.\n\n&7Reward\n&8+&5Greed Death Cry", "enchanted": false },
    67: { "id": "diamond", "apiKey": "Crimsonjoy", "costVal": 1, "reqLore": "Kill 7 players in 1 game", "rewardTokens": 0, "baseTitle": "Crimson Joy", "rawName": "&aCrimson Joy", "baseLore": "&8Assassins Challenge\n\n&7Kill 7 players in a single game.\n\n&7Progress: {VAL}/1\n\n&7&oPut all of your acquired knowledge\n&7&oto the test for one final challenge!\n\n&7Reward\n&8+&6Niche Gravestone", "enchanted": false }
  })
};

const layoutConfig = { "cols": 9, "rows": 9 };
/* the three trees side by side as the picture on the Descent button (mm-panels.js) */
const descentArt = (done) => Object.values(modesData).map((list) => StatKit.treeArt(list.map((x, i) => (x && x.apiKey && x.apiKey !== 'glass' ? i : -1)).filter((i) => i >= 0), layoutConfig.cols, (i) => (done(list[i]) ? 'own' : 'lock'))).join('');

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

function parseMinecraftColors(text) {
  if (!text || text.trim() === '') return '&nbsp;';
  
  const theme = document.documentElement.getAttribute('data-theme') || 'dark';
  const isLight = ['light', 'cherry', 'ember', 'day'].includes(theme.toLowerCase());
  
  const colorMap = isLight ? { 
    '0': '#000000', '1': '#0000AA', '2': '#008800', '3': '#008888', 
    '4': '#AA0000', '5': '#AA00AA', '6': '#DD8800', '7': '#555555', 
    '8': '#333333', '9': '#3333DD', 'a': '#22AA22', 'b': '#009999', 
    'c': '#DD3333', 'd': '#CC00CC', 'e': '#DDAA00', 'f': '#111111' 
  } : { 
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

function formatNumberCompact(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return num.toLocaleString();
}

function renderGrid(mode) {
  const grid = document.getElementById('menu-grid');
  grid.style.setProperty('--cols', layoutConfig.cols);
  grid.style.setProperty('--rows', layoutConfig.rows);
  
  let html = '';
  const totalSlots = layoutConfig.cols * layoutConfig.rows;
  const data = modesData[mode] || [];
  const defaultFallbackImg = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'diamond'}) : '';
  
  for (let i = 0; i < totalSlots; i++) {
    const item = data[i];
    if (!item) {
      html += `<div class="slot" data-index="${i}"></div>`;
    } else {
      let texture = item.texture;
      
      if (item.isLocked && item.apiKey && item.apiKey !== "glass") {
        texture = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'coal'}) : 'img/mm/coal_block.png';
      } else if (!item.isLocked && item.texture) {
        texture = item.texture;
      } else {
        texture = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: item.originalId || item.id}) : defaultFallbackImg;
      }
      
      const itemToRender = { ...item };
      if (item.isLocked && item.apiKey && item.apiKey !== "glass") {
        itemToRender.id = "coal_block"; 
        itemToRender.rawName = `&c${item.baseTitle}`;
        itemToRender.rawLore = item.baseLore.replace("{VAL}", `&c${item.currentProgress || 0}`) + `\n\n&cLocked!\n&eClick to show unlock path`;
      } else if (item.apiKey && item.apiKey !== "glass") {
        itemToRender.rawName = `&a${item.baseTitle}`;
        itemToRender.rawLore = item.baseLore.replace("{VAL}", `&a${item.costVal}`) + `\n\n&aCompleted!`;
      }

      let slotHtml = typeof MCEngine !== 'undefined' 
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
  if (item.texture) return item.texture;
  if (typeof MCEngine !== 'undefined' && typeof MCEngine.getApiFallback === 'function') {
    return MCEngine.getApiFallback({id: item.originalId || item.id});
  }
  return typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'diamond'}) : '';
}

function handleSlotClick(index) {
  const currentArray = modesData[currentMode] || [];
  const targetItem = currentArray[index];
  
  if (!targetItem || !targetItem.apiKey || targetItem.apiKey === "glass") return;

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

  let titleStr = "Selected Challenge";
  let imgStr = defaultFallbackImg;
  let headerFallback = defaultFallbackImg;

  if(selectedNodes.size === 1) {
      const idx = Array.from(selectedNodes)[0];
      const item = modesData[currentMode][idx];
      titleStr = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(item.baseTitle || item.rawName.replace(/&[0-9a-f]/gi, '')) : (item.baseTitle || item.rawName.replace(/&[0-9a-f]/gi, ''));
      imgStr = getBaseItemTextureUrl(idx, item);
      headerFallback = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: item.originalId || item.id}) : defaultFallbackImg;
  } else {
      titleStr = `${selectedNodes.size} Challenges Selected`;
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
    <div class="path-unlocked-tag">✓ Already Completed</div>
    <div style="font-size:12px; color:var(--text-2); padding: 6px 2px; text-align:center;">
      The selected challenge(s) are already active.
    </div>
  `;

  totalCostEl.innerHTML = '<div style="color:var(--stat-green);">Completed</div>';
  panel.style.display = 'flex';
}

function calculateCombinedPaths() {
  const currentArray = modesData[currentMode];
  let allRemaining = new Set();
  let anyLocked = false;
  let globalDepths = {};
  
  let queue = [{ current: 4, depth: 0 }];
  let visitedBFS = new Set([4]);
  globalDepths[4] = 0;

  while(queue.length > 0) {
      const { current, depth } = queue.shift();
      const r = Math.floor(current / layoutConfig.cols);
      const c = current % layoutConfig.cols;
      const neighbours = [ { r: r - 1, c: c }, { r: r + 1, c: c }, { r: r, c: c - 1 }, { r: r, c: c + 1 } ];

      for (const nb of neighbours) {
          if (nb.r >= 0 && nb.r < layoutConfig.rows && nb.c >= 0 && nb.c < layoutConfig.cols) {
              const nextIdx = nb.r * layoutConfig.cols + nb.c;
              const nextItem = currentArray[nextIdx];
              if (nextItem && nextItem.apiKey && nextItem.id !== "black_stained_glass_pane" && !visitedBFS.has(nextIdx)) {
                  visitedBFS.add(nextIdx);
                  globalDepths[nextIdx] = depth + 1;
                  queue.push({ current: nextIdx, depth: depth + 1 });
              }
          }
      }
  }

  selectedNodes.forEach(targetIndex => {
      let pQueue = [{ current: 4, path: [4] }];
      let pVisited = new Set([4]);
      let shortestPath = null;

      while (pQueue.length > 0) {
          const { current, path } = pQueue.shift();
          if (current === targetIndex) {
              shortestPath = path;
              break;
          }
          const r = Math.floor(current / layoutConfig.cols);
          const c = current % layoutConfig.cols;
          const neighbours = [ { r: r - 1, c: c }, { r: r + 1, c: c }, { r: r, c: c - 1 }, { r: r, c: c + 1 } ];

          for (const nb of neighbours) {
              if (nb.r >= 0 && nb.r < layoutConfig.rows && nb.c >= 0 && nb.c < layoutConfig.cols) {
                  const nextIdx = nb.r * layoutConfig.cols + nb.c;
                  const nextItem = currentArray[nextIdx];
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
          const item = currentArray[shortestPath[i]];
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
      renderUnlockedPanel();
  } else {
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
  const currentArray = modesData[currentMode];
  const defaultFallbackImg = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: 'diamond'}) : '';

  let titleStr = "Selected Challenge";
  let imgStr = defaultFallbackImg;
  let headerFallback = defaultFallbackImg;

  if(selectedNodes.size === 1) {
      const idx = Array.from(selectedNodes)[0];
      const item = currentArray[idx];
      titleStr = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(item.baseTitle || item.rawName.replace(/&[0-9a-f]/gi, '')) : (item.baseTitle || item.rawName.replace(/&[0-9a-f]/gi, ''));
      imgStr = getBaseItemTextureUrl(idx, item);
      headerFallback = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: item.originalId || item.id}) : defaultFallbackImg;
  } else {
      titleStr = `${selectedNodes.size} Challenges Selected`;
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

  let stepsHtml = '';

  pathIndices.forEach((idx, stepNum) => {
    const it = currentArray[idx];
    const stepTexture = getBaseItemTextureUrl(idx, it); 
    const trueId = it.originalId || it.id;
    const itemFallback = typeof MCEngine !== 'undefined' ? MCEngine.getApiFallback({id: trueId}) : defaultFallbackImg;

    let formattedCost = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(`&e${it.reqLore}`) : it.reqLore;
    let formattedTitle = typeof parseMinecraftColors === 'function' ? parseMinecraftColors(it.baseTitle || it.rawName.replace(/&[0-9a-f]/gi, '')) : (it.baseTitle || it.rawName.replace(/&[0-9a-f]/gi, ''));

    formattedCost = formattedCost.replace(/color:\s*#FFFF55/gi, 'color: var(--stat-gold)');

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
  totalCostEl.innerHTML = `<div style="color:var(--stat-gold);">${pathIndices.length} Challenge${pathIndices.length !== 1 ? 's' : ''}</div>`;
  panel.style.display = 'flex';
}

function resetToDefault() {
  isLivePlayerLoaded = false;
  closePathPanel();
  
  for (const mode in modesData) {
    modesData[mode].forEach(item => {
      if (item && item.apiKey && item.apiKey !== "glass") {
        item.isLocked = false;
        item.currentProgress = item.costVal;
        if(item.baseLore) {
            item.rawLore = item.baseLore.replace("{VAL}", `&a${item.costVal}`) + "\n\n&aCompleted!";
        }
      }
    });
  }

  const summaryPanel = document.getElementById('player-summary-panel');
  if (summaryPanel) summaryPanel.style.display = 'none';

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setVal('mm-val-1', '51 / 51');
  setVal('mm-val-2', '49,000');
  setVal('mm-classic', '19 / 19');
  setVal('mm-infection', '17 / 17');
  setVal('mm-assassins', '15 / 15');

  const statusEl = document.getElementById('search-status');
  if (statusEl) {
    statusEl.textContent = "Search a player to see their Murder Mystery";
    statusEl.className = "status-gray";
  }

  renderGrid(currentMode);
  MMPanels.render(null, null, descentArt(() => true));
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
    window.showLoader("Loading Murder Mystery...");
  }

  try {
    const data = await LitAPI.player(searchTerm);   // one request; friendly errors (not found, Hypixel down, rate limit)

    isLivePlayerLoaded = true;
    mmTabs.loaded(data.username); // keeps the URL shareable
    playerRawStats = data;

    const mmStats = data.murderMystery || {};

    const avatarImg = document.getElementById('player-avatar-img');
    if (avatarImg) {
      avatarImg.src = `https://visage.surgeplay.com/bust/${data.uuid}`;
      avatarImg.onerror = function() {
        this.src = `https://vzge.me/bust/${data.uuid}.png`;
      };
    }

    const rankHtml = typeof formatRankHtml === 'function' ? formatRankHtml(data.rank, data.rankPlusColor, data.monthlyRankColor) : '';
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

    const wins = mmStats.wins || 0;
    const kills = mmStats.kills || 0;
    const deaths = mmStats.deaths || 0;
    const fkdr = deaths > 0 ? (kills / deaths).toFixed(2) : kills.toFixed(2);
    
    setVal('pill-wins', wins.toLocaleString());
    setVal('pill-kills', kills.toLocaleString());
    const games = data.rawStats?.MurderMystery?.games || 0;
    setVal('pill-games', games.toLocaleString()); setVal('pill-rate', games ? StatKit.share(wins, games) : '0%');
    setVal('pill-fkdr', fkdr);
    [['pill-fkdr', 'mm-kdr', kills / (deaths || 1)], ['pill-rate', 'mm-rate', wins / (games || 1)]].forEach(([id, kind, v]) => { const el = document.getElementById(id); if (el) el.className = StatKit.good(kind, v); });
    setVal('pill-coins', typeof formatNumberCompact === 'function' ? formatNumberCompact(mmStats.coins || 0) : (mmStats.coins || 0));

    const doneItems = new Set();
    let totalUnlocked = 0;
    let tokensEarned = 0;
    let modeCounts = { classic: 0, infection: 0, assassins: 0 };

    for (const mode in modesData) {
      modesData[mode].forEach(item => {
        if (item && item.apiKey && item.apiKey !== "glass") {
          const valObj = mmStats.descent?.[item.apiKey] 
                      || mmStats.challenges?.[item.apiKey] 
                      || {};
          
          const progressVal = valObj.progress || 0;
          const isCompleted = valObj.claimed === true || progressVal >= item.costVal;
          
          item.isLocked = !isCompleted;
          item.currentProgress = typeof progressVal === 'number' ? Math.min(progressVal, item.costVal) : (isCompleted ? item.costVal : 0);
          
          if (item.baseLore) {
             item.rawLore = item.baseLore.replace("{VAL}", isCompleted ? `&a${item.costVal}` : `&c${item.currentProgress}`);
             if (isCompleted) item.rawLore += `\n\n&aCompleted!`;
          }

          if (isCompleted) {
            doneItems.add(item);
            totalUnlocked++;
            modeCounts[mode]++;
            if (item.rewardTokens) tokensEarned += item.rewardTokens;
          }
        }
      });
    }

    setVal('mm-val-1', `${totalUnlocked} / 51`);
    MMPanels.render(data, { owned: totalUnlocked, total: 51, art: descentArt((x) => doneItems.has(x)) });
    setVal('mm-val-2', tokensEarned.toLocaleString());
    setVal('mm-classic', `${modeCounts.classic} / 19`);
    setVal('mm-infection', `${modeCounts.infection} / 17`);
    setVal('mm-assassins', `${modeCounts.assassins} / 15`);

    const summaryPanel = document.getElementById('player-summary-panel');
    if (summaryPanel) summaryPanel.style.display = 'flex';

    if (statusEl) {
      statusEl.textContent = `Showing ${data.username}`;
      statusEl.insertAdjacentHTML('beforeend', ' ' + LitAPI.fresh(data.fetchedAt));
      statusEl.className = "status-green";
    }
    renderGrid(currentMode);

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

const mmTabs = StatKit.tabs(['stats', 'knives', 'descent'], 'stats', () => { if (typeof MCEngine !== 'undefined') MCEngine.hideTooltip(); window.dispatchEvent(new Event('resize')); });
const mmTour = typeof LitTour === 'undefined' ? null : new LitTour('mm', () => ({
  stats: [
    { target: '#player-input', title: 'Search a player', desc: 'Any username or UUID. Their wins, kills and every mode show up here.' },
    { target: '.st-door.blood', title: 'Knife skins', desc: 'Which knives they own and how close each one is to prestige.' },
    { target: '.st-door.dark', title: 'Descent Into Madness', desc: 'All 51 challenges, and the way to each one.' },
  ],
  knives: [
    { target: '.mm-chips', title: 'Pick what to see', desc: 'Knives in progress come first, the closest to prestige on top.' },
    { target: '.mm-knives', title: 'Every knife', desc: 'The bar is its XP. A purple frame means it is prestiged.', pad: 4 },
    { target: '.mm-kn aside', title: 'Earning XP', desc: 'What each kill and win is worth. Only the knife you hold gets it.' },
  ],
  descent: [
    { target: '.gui-icon-tabs', title: 'Three trees', desc: 'Classic and Double Up!, Infection and Assassins each have their own.' },
    { target: '#menu-grid', title: 'Plan a route', desc: 'Click a challenge to see everything you need to do before it. Click it again to let go.', onShow: () => closePathPanel() },
    { target: '#stats-side-panel', title: 'Progress', desc: 'Challenges done and tokens earned, per mode.' },
  ],
})[mmTabs.active]);

function switchMode(mode) {
  if (!modesData[mode]) return;
  currentMode = mode;
  document.querySelectorAll('.gui-icon-tab').forEach(tab => { tab.classList.remove('active'); tab.removeAttribute('aria-current'); });
  const activeTab = document.getElementById(`tab-${mode}`);
  if (activeTab) { activeTab.classList.add('active'); activeTab.setAttribute('aria-current', 'true'); }
  
  selectedNodes.clear();
  currentPathNodes.clear();
  closePathPanel();
  
  if (isLivePlayerLoaded && playerRawStats && playerRawStats.uuid) {
      renderGrid(currentMode);
  } else {
      resetToDefault();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  let initialMode = window.location.hash.replace('#', '').toLowerCase();
  if (!modesData[initialMode]) initialMode = 'classic';
  switchMode(initialMode);
  mmTabs.open(new URLSearchParams(location.search).get('tab') || (modesData[location.hash.slice(1).toLowerCase()] ? 'descent' : 'stats'));   // old links like /mm#infection still open the tree
  document.getElementById('how-btn').addEventListener('click', () => mmTour?.start(true));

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
    resetToDefault(); mmTabs.loaded();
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
      if (mmTour && mmTour.active) {
        mmTour.skip();
      }
      handleSlotClick(index);
    }
  });

    // Deep-link: /mm?player=NAME loads that player straight away
  const urlPlayer = (new URLSearchParams(window.location.search).get('player') || '').trim();
  if (urlPlayer) {
    document.getElementById('player-input').value = urlPlayer;
    fetchPlayerUnlocks(urlPlayer);
  }

  setTimeout(() => {
    if (mmTour && !urlPlayer) mmTour.start(false);
  }, 1500);
});

window.addEventListener('hashchange', () => {
  let m = window.location.hash.replace('#', '').toLowerCase();
  if (modesData[m]) switchMode(m);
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
