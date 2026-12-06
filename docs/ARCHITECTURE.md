# LitStats architecture

Static multi-page site (vanilla JS, no build step) on Vercel, serverless functions in `api/`, Upstash Redis, Cloudflare in front of `litstats.com` and `api.litstats.com`.

## Every page loads, in this order
1. `assets/js/lit-boot.js` (in `<head>`, sync): applies the saved theme, colour assist, contrast, font and icon style before first paint.
2. `assets/css/global.css` (imports `themes.css`), then page CSS.
3. `assets/js/components.js`: header, footer, settings menu. The **only** owner of user settings (`window.LitSettings`). Every change fires one `lit:settings` event (`e.detail.key`, `e.detail.value`). It also loads `lit-search.js` when the page has an `<input data-player-search>`.
4. `assets/js/global.js`: `LitAPI` (the one API address + `LitAPI.player(nameOrUuid)`, see below), rank colours (theme-aware `--mc-*` tokens), `tabNum`, the `[data-ident]` identity painter, `LitIcons` (the one game-icon resolver), `LitSFX`, keyboard shortcuts.
5. The page script.

Page code lives in files, not inline: `assets/js/<page>.js` + `assets/css/<page>.css` (`home.*` for `index.html`).
The SkyWars, Bed Wars and Murder Mystery trackers (`angel`, `bedwars`, `mm`) also share `assets/css/statpage.css`.

## API (`api/`)
| Route | What |
|---|---|
| `/api/player?name=|uuid=` | full player stats (Hypixel), remembers the player in Redis |
| `/api/quest`, `/api/quest_top` | quest tracker, per-game quest board |
| `/api/rank` | global ranking |
| `/api/maxgames` | players found by live lookups |
| `/api/search?q=` | player-name suggestions (Redis name index) |
| `/api/card?player=` | 1200x630 PNG share card (`&html=1`: Open Graph page for link-preview bots) |

Pages never call playerdb/Mojang themselves: `LitAPI.player('name')` hits `/api/player?name=`, which resolves the name
server-side and is cached by the CDN. Errors carry `e.code` (`NOT_FOUND`, `RATE_LIMIT`, `BAD_NAME`, `HYPIXEL_DOWN`,
`LOOKUP_DOWN`, `API_ERROR`, `NETWORK`) and a message that can be shown as is. Error responses are never CDN-cached
(`guard` forces `no-store` on 5xx/429), and Hypixel calls give up after 8 s.
Player and quest responses carry `fetchedAt`; `LitAPI.fresh(ts)` renders the "Updated 4 min ago" label (it keeps itself current).
Inline page scripts use `LitAPI.base`/`LitAPI.url(path)` for everything else, so every request goes to
`api.litstats.com` (the Cloudflare host the origin lock expects) and to `localhost:3000` in dev.

Shared code lives in files/folders starting with `_` (not deployed as routes):
- `_lib/guard.js`: CORS (exact origins), Cloudflare origin lock, per-IP rate limit, Cache-Control. Every route starts with `guard(req, res, {...})`.
- `_lib/players.js`: `resolve`/`resolveUuid` (memory → Redis 7d → Mojang → playerdb), `rememberPlayer`, `searchNames`.
- `_kv.js`: the one Upstash REST client. `_quest_board.js`, `_maxgames_registry.js`, `_identity.js`, `_rank_*`.

Vercel Hobby allows 12 functions; files under `_` don't count (11 used).

### Share cards
Share links are `litstats.com/p/<name>` (or `/p/<name>/<page>`, e.g. `/p/litphoenix/megawalls`); the cabinet's Share
button copies one. `vercel.json` redirects people straight to the page (no function runs) and sends link-preview bots
(Discord, X, WhatsApp, Telegram, Slack...) to `/api/card?html=1`, a tiny Open Graph page whose image is
`api.litstats.com/api/card/<name>.png`. The `.png` path lets Cloudflare cache it; Vercel caches it 6 h. The image is drawn
with satori + resvg (WebAssembly) in the Minecraft font; supporters get their accent colour and tier chip on it.
Plain `/cabinet?player=` links still show the normal site preview: Vercel serves an existing page before any rewrite.

## Caching and the free tiers
Everything runs on free plans (Upstash 10 GB bandwidth / ~500K commands, Vercel Hobby, GitHub free, Cloudflare free),
so reads are cached as close to the visitor as possible:
- `assets/js` and `assets/css` are referenced with `?v=<content hash>` and cached for a year (`vercel.json`). Vercel runs
  `node scripts/stamp.js` on every deploy (`package.json` `vercel-build`), so a changed file always gets a new URL. Run it
  locally too; CI warns when stamps are stale. Fonts: 1 year. `img/`: 1 day (+7 days stale). Data JSONs: 10 minutes.
- Big Redis reads are memoised per server instance: the max-games list (~400 KB) for 15 min plus 30 min at the CDN,
  the ranking pool (~1 MB) for 3 h (`RANK_POOL_TTL_MIN`). Never put a big `HGETALL` behind a short cache.

### Redis keys (prefix `ls:` for new data)
| Key | Type | Written by |
|---|---|---|
| `ls:p:<uuid>` | hash: name, rank, AP, maxed, quests, guild, seen | `rememberPlayer` (at most every 6 h per player) |
| `ls:seen:<uuid>` | 6 h gate | `rememberPlayer` |
| `ls:names` | sorted set, `lname|Name|uuid|rank|plus|monthly` | `rememberPlayer`, `scripts/seed_names.js` |
| `ls:nameidx` | hash uuid → current `ls:names` member | same |
| `ls:uuid:<lname>` | `uuid|Name`, 7 days | `resolve` |
| `litstats:rank:*` | ranking pool | `/api/rank`, ranking scripts |
| `litstats:maxgames:players` | max-games list | `/api/player` |
| `qb:*` | quest board | `/api/quest` |

Free-tier budget: a player lookup costs 1 Redis command if that player was seen in the last 6 hours, otherwise ~5 in two requests. Search prefixes are cached by the CDN for an hour.

## Anti-scraping (Cloudflare + guard)
1. **Origin lock.** Cloudflare → Rules → Transform Rules → *Modify request header* on hostname `api.litstats.com`: set `X-Litstats-Auth` = the value of `CLOUDFLARE_AUTH_TOKEN`. When that's live, set `API_LOCK=strict` in Vercel. Requests that skip Cloudflare (e.g. the `*.vercel.app` URL) then get 403.
2. **Rate limiting rule** (Security → WAF → Rate limiting, free plan allows one): path starts with `/api/`, 60 requests per 10 seconds per IP → block for 1 minute.
3. **Bot Fight Mode** on. WAF custom rule: block `/api/*` when `http.user_agent eq ""`.
4. In-function limiter (`_lib/guard.js`) catches the rest without using Redis.
5. `?force=1` on `/api/rank` only works with the auth token or `X-Admin-Token`.

## Environment variables
`HYPIXEL_API_KEY`, `CLOUDFLARE_AUTH_TOKEN`, `UPSTASH_KV_REST_API_URL`, `UPSTASH_KV_REST_API_TOKEN`, optional `API_LOCK` (`soft`|`strict`), `ADMIN_TOKEN`, `EXTRA_ORIGINS` (comma list), `RANK_PREFIX`.

## Scripts (`scripts/`, run from the repo root)
- `node scripts/seed_names.js [--dry]`: fill the name-search index once.
- `node scripts/grant.js <name> [tier] [months] [--all-items] [--credit=500] [--np=np-inferno --fr=fr-crown --rx=rx-sakura --b=ic-crown,b-legend --ti=Phoenix --ac=#ff621a]`:
  give someone supporter time/items/credit and set their loadout straight in Redis (`--show` prints it, `--revoke` removes it).
  `--item=rx-x[,ic-y]` gives just those items (no membership); add `--bought` to list them in the shop's Recently strip
  as bought (logged in `ls:purchases` with `gift: 1`, which the public strip never shows).
- `node scripts/award.js <player> <badge>` / `--new <badge> "Name" "Kind" "why"` / `--list`: award badges (see Supporter system).
- `node scripts/art/build.js [--sheet out.png]`: regenerate the pixel art in `img/cosmetics/` from `scripts/art/sprites.js` and `scenes.js`.
- `node scripts/backfill-ranks.js`, `node scripts/refresh-ranks.js`: ranking maintenance.
- `node build-mw-manifest.js`: rebuild `assets/js/mw-skins.js` after adding Mega Walls skins (faces in `img/megawalls/<class>/`, textures in `img/megawalls/skins/`). Alex vs Steve arms are detected automatically in the browser.
- `node scripts/stamp.js [--check]`: refresh the `?v=` cache stamps (see Caching).
- GitHub Actions: `update_leaderboard.yml` (every 2 h), `seed_ranking.yml` (weekly), `checks.yml` (every push: stamps, tests, smoke).

## Tests
- `npm test`: unit tests in `tests/` (Node's built-in runner, no packages): name/uuid resolving, max-games registry,
  ranking maths, Ko-fi webhook, cosmetics ownership, the API guard, share cards and the browser `LitAPI` client. They use
  the in-memory database and a fake `fetch`, so they never touch Redis, Hypixel or the network.
- `npm run smoke` (`node scripts/smoke.mjs`): opens every public page in headless Chrome/Edge and fails on JS errors,
  missing scripts/styles, images left broken, browser calls to playerdb, crashing API routes, or a player that never
  loads. API calls are answered in-process from `tests/fixtures` with the in-memory database (no API key, no Redis).
  `--shots dir` saves dark + light screenshots; `--diff dirA dirB [out]` compares two folders pixel by pixel.

## Supporter system
Three ways to stand out, all purely cosmetic:
- **Memberships** (Ko-fi, monthly): Ember $3 / Arcane $6 / Phoenix $12. Wardrobe access: while active, a member can
  wear every shop item in their slots (Ember: badges; Arcane and Phoenix: badges and nameplates, `KEEP` and `included()`
  in `api/_lib/cosmetics.js`), plus the tier's own name styles, nameplates, frame and the Faithful font. Each calendar
  month they keep items forever (Ember and Arcane 1, Phoenix 2: `claimFree`, counted in the `ls:sup` field
  `free:<YYYY-MM>`). Phoenix also wears and buys new drops early. When it ends, borrowed items simply stop resolving
  (looks are resolved at read time); bought and kept items stay.
- **Shop** (one-off, kept forever): badges $3.99, nameplates $5.99, bundles $6.99 (Checkmate $9.99), "1 month of Ember" $3. Paid with **store credit**: every
  Ko-fi donation becomes credit (cents) on the account in its claim code, plus the Patron badge. Pressing Buy on
  `/supporter` either spends credit straight away, or makes a claim code tied to that item, so the donation buys it on
  arrival (extra stays as credit). Prices: `BADGE_PRICE` / `PLATE_PRICE` / `SET_PRICE` in `api/_lib/cosmetics.js`.
- **Awards** (free, never sold): contributor / translator / event badges in `img/badges/badges.json`, art next to it as
  `img/badges/<id>.png`. Given with `node scripts/award.js <player> <badge>`; live on the next deploy, no Redis.
- **Gift items** (`need: 'gift'`, e.g. the Prism name style): never sold or included in a membership; given by hand
  with `scripts/grant.js --item=<id>`. A one-off item for one player (a custom nameplate) is a gift item.
Bundles (`set-*`) are a badge and its matching nameplate for one price. Owning a piece means paying the difference
(bundle price minus the owned pieces, never more than the missing pieces alone). Buying or keeping an item puts it on
(`wearNow`): badges go first in the line-up of three, a nameplate replaces the current one.
An item with `from: 'YYYY-MM-DD'` is a new drop: listed as "Out <date>" until then, wearable and buyable early by
Phoenix. An item with `until: 'YYYY-MM-DD'` leaves the shop after that day (owners keep it); the page shows a countdown.
The page's live numbers (supporters, recently bought / earned, owners per item) come from `stats()`.
After a save, Wear or purchase the page calls `LitCosmetics.put(uuid, look)`, so that browser shows the new look on
every name at once instead of after the 5-minute CDN cache of `/api/cosmetics`.

Faithful site font: members can pick "Faithful Pixel (members)" in Settings > Font Style. `/api/auth?action=me` returns
`member: { tier, until }`; `lit-cosmetics.js` stores it as `litstats_member_until` (the header asks `me` on every page once signed in). The
choice is applied as `data-font="minecraft"` + `data-font-face="faithful"` (lit-boot.js / components.js), which swaps
`--font-mc` to Faithful for every Minecraft-font rule. Once the membership lapses it shows as Minecraft Pixel again.

Badges are 16x16 pixel art shown up to 3 beside the name, everywhere (rows, search, profile cards). The player picks
which and in what order; default: awards (in badges.json order), tier, patron, loyalty, gifter, then shop and gift
badges. Nameplates are pixel scenes behind the whole leaderboard row (one background on the row, never per cell) and
on profile cards, where lit-cosmetics.js adds a `.ls-card-plate` layer sized to the picture (512:224) so it always
fades out from its own left edge; the page's flag layer is hidden while a nameplate shows.
Art: `img/cosmetics/badges/*.png`, `img/cosmetics/plates/<id>.png` (rows) and `<id>-card.png` (profile card), generated
by `scripts/art/build.js`; the site fades them in with a CSS mask (`.ls-row::after` in cosmetics.css). To use hand-drawn art instead, overwrite the PNG (badges
16x16; plates keep the size) and don't re-run the generator for that file, or remove it from `sprites.js` / `scenes.js`.

Files: `api/_lib/cosmetics.js` (tiers, catalogue, shop, credit, grants, loadouts), `api/_lib/awards.js`, `api/_lib/session.js` (Discord sessions),
`api/cosmetics.js`, `api/auth.js`, `api/kofi.js`, `api/admin.js`, `assets/js/lit-cosmetics.js` (+ `LitAuth`),
`assets/css/cosmetics.css`, `supporter.html` + `assets/js/supporter.js` + `assets/css/supporter.css`.

How a name gets its look: any element with `data-cos="<uuid>"` (or `data-ident`) is decorated by `lit-cosmetics.js`
from one cached map (`GET /api/cosmetics` = `{ players, defs }`, CDN 5 min). `data-cos-profile` = profile-sized badges,
title, nameplate art and avatar frame. Rows get effects when the name is inside a `<tr>` or an element with `data-cos-row`.

Redis: `ls:sup:<uuid>` (incl. `credit` in cents), `ls:own:<uuid>`, `ls:purchases`, `ls:eq:<uuid>`, `ls:cosmap` (the public map), `ls:supporters`,
`ls:sess:<sid>`, `ls:user:<discordId>`, `ls:link:<uuid>`, `ls:claim:<code>`, `ls:kofi:tx:<id>`, `ls:unclaimed`, `ls:payments`.

### Setup
1. **Discord app** (discord.com/developers): OAuth2 redirect `https://api.litstats.com/api/auth?action=callback`
   (plus `http://localhost:3000/api/auth?action=callback` for dev). Env: `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`.
2. **Session secret**: `SESSION_SECRET` = any long random string. Nobody ever needs to see it; it only signs login cookies.
   Production sends Discord to `https://api.litstats.com/...` automatically; set `PUBLIC_API_URL` only to change that.
   Adding a variable from the terminal without it being echoed (trailing newlines are stripped by `api/_lib/guard.js`): `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))" | vercel env add SESSION_SECRET production --sensitive --yes`
3. **Ko-fi**: Settings > API > webhook URL `https://api.litstats.com/api/kofi`; copy the verification token into
   `KOFI_VERIFICATION_TOKEN`. Create membership tiers named exactly **Ember** ($3), **Arcane** ($6), **Phoenix** ($12), in USD. (Ids in code and Redis stay supporter / champion / legend.)
   Put your Ko-fi page URL in `KOFI_URL` at the top of `assets/js/supporter.js`.
   The shop needs nothing on Ko-fi: buyers donate with their claim code. (Optional: Ko-fi shop products also work, via
   `KOFI_SHOP` direct_link_codes or variations named exactly like an item.)
4. **Admin**: `ADMIN_TOKEN`. Examples:
   `curl -H "X-Admin-Token: $T" "https://api.litstats.com/api/admin?action=unclaimed"`
   `curl -X POST -H "X-Admin-Token: $T" -H "Content-Type: application/json" -d '{"action":"grant","player":"Name","tier":"supporter","months":1}' https://api.litstats.com/api/admin`
   `{"action":"assign","index":0,"player":"Name"}` applies an unclaimed Ko-fi payment.
   `{"action":"equip","player":"Name","loadout":{"np":"np-frost","ti":"Phoenix"}}` sets what they wear (owned items only).

Ko-fi payments are matched by: claim code in the message → Discord account connected on Ko-fi → `ign: Name` (or a
message that is only a username). Anything else waits in the unclaimed list.

### Local testing without the real database
`KV_MEMORY=1` makes `api/_kv.js` use an in-memory store (`api/_kv_memory.js`), so the whole flow (admin grant, Ko-fi
webhook, cosmetics on the leaderboards) can be tried locally without writing to Upstash.
