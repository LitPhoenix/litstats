Recorded API responses for one real player, used by `scripts/smoke.mjs` so the browser check never calls Hypixel.

- `player.json.gz`: `/api/player?name=<name>`
- `rank.json.gz`: `/api/rank?name=<name>`
- `quest.json.gz`, `quest-history.json.gz`: `/api/quest?name=<name>` (without and with `&history=1`)

To refresh them, run `vercel dev` (or the API locally) and save those responses gzipped here. The smoke test serves
them for that player's name or uuid and answers "player not found" for anyone else.
