# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Hypixel players looking up their own stats, progress and goals, and comparing themselves with others: Blitz Survival Games and Mega Walls grinders most of all, plus SkyWars, Bed Wars, Murder Mystery, quests and achievement-point hunters. Mostly on desktop, often with Minecraft open on the same machine (confirmed 2026-11-20). Pages must still work on phones.

## Product Purpose
LitStats (litstats.com) is a free set of Hypixel stat trackers, leaderboards and calculators. Success: a player types their name and immediately sees an accurate, game-faithful answer (what they own, what is next, what it costs, how they rank) without leaving to a wiki.

## Positioning
Inferred from the site, not stated by the owner: the calculators model the game itself (1.8 combat maths, real kit and class data, the in-game inventory look) rather than just listing API numbers.

## Operating Context
- Data comes live from the Hypixel API through `/api/player`, cached by the CDN; nothing is stored about visitors beyond a remembered name index.
- Visitors arrive by name lookup, a pinned player, or links between game pages (Blitz kits, Blitz Stars, kit leaderboards, Mega Walls).

## Capabilities and Constraints
- Static multi-page vanilla JS site with no build step, Vercel Hobby functions and Upstash Redis on free tiers. Keep every change cheap in bandwidth and function count.
- Assets are cache-busted with `node scripts/stamp.js`.
- Game data lives in plain JS files (`assets/js/kits.js` Blitz kits per level, `assets/js/mw-classes.js` Mega Walls classes).
- Minecraft combat is version 1.8 (Hypixel). Calculators use the 1.8 formulas.
- Not affiliated with Hypixel or Mojang.

## Brand Commitments
- Name LitStats, made by litphoenix; orange accent and flame logo.
- Minecraft-native visuals where the game has a look of its own: inventory GUI, item art, tooltips, chat colours.
- The Minecraft pixel font is never bold (no faux bold).
- Themes: dark, light, cherry, amethyst, midnight, minecraft, plus colour-blind assists; every page works in all of them.

## Evidence on Hand
Real player data via the API; kit and class databases in `assets/js/`; item and skin art in `img/`. No testimonials, user counts or endorsements exist; do not invent them.

## Product Principles
- Be faithful to the game: real formulas, real data, the game's own visual vocabulary.
- Answer at a glance, explain on demand.
- Free and fast: no heavy effects that make pages lag.
