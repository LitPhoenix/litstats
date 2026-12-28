/* tours.js: the "How does this page work?" walks for the pages without one of their own. Loaded only when somebody asks
   (Settings menu, or the AP tracker's view menu), so it costs nothing otherwise. Steps that are not on screen are
   skipped by tour.js, so one list can cover a page's tabs and its empty state. */
window.LitPageTour = (() => {
  'use strict';
  const S = (target, title, desc, more) => ({ target, title, desc, ...more });
  const T = {
    index: [
      S('.search-wrap', 'Search a player', 'Type a username and press Search. The little menu on the left picks where it opens: AP, Bed Wars, quests and more.'),
      S('#miniLb', 'Top players', 'The best players right now. The arrows switch between boards.'),
      S('#trailer', 'The trailer', 'A quick look at everything here.'),
    ],
    ap: [
      S('#top-search-input', 'Search a player', 'Any username or UUID. The pin next to it opens that player by itself next time.'),
      S('.profile-card', 'Their account', 'Achievement points, rank and how much of the game is done.'),
      S('#gameFilterContainer', 'Pick games', 'Click a game to see only its achievements. Click it again to go back.'),
      S('#achSearch', 'Find one', 'Search by name or by what it asks for.'),
      S('#col-tiered .ach-card', 'Tiered achievements', 'The bar shows how far they are. Click a notch on it to see what that tier asks and gives.', { fallbackTarget: '#col-tiered-section' }),
      S('#col-challenge .ach-card', 'Challenges', 'One-time achievements that are still open.', { fallbackTarget: '#col-challenge-section' }),
      S('.ach-card .ach-action-btn', 'Save for later', 'The star keeps an achievement in the bookmarks. The other button hides ones that will never happen.'),
      S('#bookmarkToggleBtn', 'Bookmarks', 'Shows only the ones with a star.'),
      S('#view-switch', 'Two layouts', 'Cards or a compact list.', { fallbackTarget: '.view-switch' }),
    ],
    quest: [
      S('#top-search-input', 'Search a player', 'Any username or UUID, to see what is left to do today and this week.'),
      S('#qt-rail', 'Pick games', 'Choose the games you play and hide the rest.'),
      S('#qt-board', 'Quests to do', 'What is still open. They reset at midnight in New York.'),
      S('#qt-calendar-card', 'Calendar', 'How many quests were done on each day. Click a day for details.'),
      S('#qt-games', 'All games', 'Quest totals for every game.'),
    ],
    megawalls: [
      S('#mw-user', 'Search a player', 'Any username. The pin keeps them for next time.'),
      S('#mw-tabs', 'Four views', 'Classes, overview, skins and the prestige planner.'),
      S('#mw-port-grid', 'Every class', 'The shield is the prestige, the bar is how many skins they own. Click a class to open it.'),
      S('#ov-table', 'All the numbers', 'Click a column to sort, or a class to open it.'),
      S('#cl-rail', 'Pick a class', 'Its kit, upgrades and stats show up on the right.'),
      S('#mw-stage', 'Skin viewer', 'Drag to turn the skin around.'),
      S('#pl-root', 'Planner', 'What the next prestiges cost and how long they take.'),
    ],
    ranking: [
      S('.rk-tabs', 'Three views', 'The board, one player up close, or two players against each other.'),
      S('#bd-add', 'Filter the board', 'Keep only the players who match, for example more than 1,000 wins in a game.'),
      S('#bd-scoring-btn', 'Your own scoring', 'Change how much each game counts and the board sorts itself again.'),
      S('#bd-table', 'The board', 'Click a player to see where their score comes from.'),
      S('#pl-card', 'The player', 'Position, score and their best games.'),
      S('#pl-net', 'Where the score comes from', 'The stats that add the most points.'),
      S('#pl-table', 'Every stat', 'What they have, what the best have, and the points it gives.'),
      S('.rk-cmp-inputs', 'Compare', 'Two names, or teams of two.'),
    ],
    blitz: [
      S('.bz-tabs', 'Three views', 'Kits, the protection leaderboard and Blitz stars.'),
      S('#blitz-player-search', 'Search a player', 'Their kit levels, coins and stats.'),
      S('#chest-grid', 'Pick a kit', 'Click a kit to see its items at every level.'),
      S('#level-buttons', 'Kit level', 'See the kit at any level, up to prestige.'),
      S('#kit-protection-panel', 'Protection', 'How much damage the kit armor stops, with the best chest loot too.'),
      S('#matrix-rows', 'Protection leaderboard', 'Every kit, sorted by how long it survives.'),
      S('#star-grid', 'Blitz stars', 'Which stars are unlocked and what the rest cost.'),
    ],
    aplb: [
      S('.tabs', 'Boards', 'Players, countries and most maxed games.'),
      S('#ap-search', 'Find someone', 'Type a name to jump to their place.'),
      S('#players-table', 'The board', 'Click a player to open their tracker.'),
      S('#mg-picker', 'Pick a game', 'Who has maxed it, and who is closest.'),
    ],
    questlb: [
      S('.tabs', 'Boards', 'Players or countries.'),
      S('#searchInput', 'Find someone', 'Type a name to jump to their place.'),
      S('#players-table', 'The board', 'Click a player to open their quests.'),
    ],
    armor: [
      S('.ar-vers', 'Two versions', '1.8 for Hypixel, with kits and classes. 26.1 for today\'s Minecraft.'),
      S('.ar-quick', 'A whole set at once', 'Material and Protection for every piece. "Kit" goes back to what the kit came with.', { fallbackTarget: '.ar-set-bar' }),
      S('.ar-gear', 'One piece at a time', 'Click a piece or the weapon to change it.'),
      S('.ar-read', 'How long it lasts', 'Damage stopped, hits to kill, and the hearts one hit takes.'),
      S('#ar-foes', 'Common weapons', 'The same set against what people usually hold. Click a row to use that weapon.'),
      S('#ar-compare', 'Compare', 'Adds a second set, so the two can hit each other.'),
    ],
  };
  const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  let tour = null;
  return { start(force = true) { if (!T[page] || typeof LitTour === 'undefined') return; (tour = tour || new LitTour(page === 'ap' ? 'cabinet' : page, T[page])).start(force); } };
})();
