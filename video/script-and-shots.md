# LitStats trailer: VO script and shot list (60 s, 1920×1080, 30 fps)

Story arc: **the claim ("I'm cracked") → the proof (rank, rival) → the grind (achievements, quests, kits, collection) → the payoff ("Type your name").** Every line is a short, punchy dare so it cuts well for TikTok/Shorts too.

## Voiceover script

Read it fast and confident, like a hype caster, not an ad. The times say where each line starts. The VO should land on the beat of the on-screen change, never before it.

| Time | Line                                                            | On screen                                                                 | Page                      |
| ---- | --------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------- |
| 0:00 | Everyone in the lobby thinks they're the best.                  | Kinetic text                                                              | none                      |
| 0:02 | **Prove it.**                                                   | Orange slam, then the name typed into search                              | home                      |
| 0:04 | Where do you *really* rank?                                     | Ranking LB, then a whip to Quest LB and AP LB, with your rank climbing    | /ranking, /questlb, /aplb |
| 0:10 | Then pick a rival.                                              | Battle: VS slam, tug-of-war stat bars, verdict                            | /ranking (Battle)         |
| 0:14 | Every achievement. Tracked. Every badge. Earned.                | /ap toggles flipping complete, then the badge wall shining                | /ap                       |
| 0:20 | Even the secret ones. Every quest. Ticked.                      | Secret achievement unlocks and its text decodes; quest tracker fills 6/6  | /ap, /quest               |
| 0:25 | Know your kit before the fight. Then settle it: who's stronger? | Blitz kit inventory levelling I→X, then armor compare                     | /blitz, /armor            |
| 0:31 | Flex everything you own.                                        | Mega Walls skin carousel, then the collection gold shine                  | /megawalls                |
| 0:36 | Watch the gap close.                                            | AP-over-time graph being dragged                                          | /ap                       |
| 0:40 | Take a break. Keep grinding.                                    | Idle mining (see the note on the hidden game below)                       | see note                  |
| 0:42 | Every tree. Every path.                                         | Dreamfeast, Angel's Descent and Descent Into Madness light up, then stack | /bedwars, /skywars, /mm   |
| 0:47 | Every detail. One click deep.                                   | /bedwars target clicked, breakdown scrolled                               | /bedwars                  |
| 0:52 | Your stats. Your rivals. Your grind.                            | Three-line slam                                                           | none                      |
| 0:55 | LitStats. Type your name.                                       | Logo, search bar, litstats.com                                            | home                      |

### Timing check
- Total runs 0:00 to 0:60. The last line starts at 0:55 and gets a full 5 s: 2 s for the line, 3 s hold on the logo and search bar so the URL can be read.
- The longest gap is 0:25 to 0:31 (6 s for 12 words). It is the one line that can feel rushed. If it does, cut it to "Know your kit. Then settle it." and give the armor compare the extra second.
- 0:40 to 0:42 is the shortest window (2 s for 5 words). Keep the idle-mining shot to three or four pickaxe hits.
- Aim for about 2.5 words a second. Anything above 3 reads as shouting on phone speakers.

### Copy rules
- No em dashes or en dashes in on-screen text or captions. Use a full stop or a comma.
- The pixel font is never bold, on screen or in captions. Use colour or size for emphasis. The bold in the VO column above is only a delivery cue for the voice actor.
- Do not show a real player's rank, name or head without their permission (see the notes below).

## Real footage to capture (optional upgrade)

The cut uses UI rebuilt from DESIGN.md because the sandbox can't reach litstats.com. To swap any scene for the real site, record these at 1920×1080 in the default dark theme, about 3 to 5 s each, with smooth mouse moves. Hide the cursor trail and any browser UI, and dismiss cookie or Discord prompts first.

1. **/ranking**: load the leaderboard, then go to **/questlb** and **/aplb** for the Quests and AP boards (they are separate pages, not tabs).
2. **Battle** (on /ranking): the compare animation between two well-known players.
3. **/ap**: toggle 4 to 6 achievements complete, hover the badges, reveal a secret achievement's description. Then **/quest** for the tracker ticks.
4. **/blitz**: step a kit's level I→X, then open **/armor** and compare two kits.
5. **/megawalls**: scroll the skin browser, then the collection shine. The old `/cabinet` page now redirects to `/ap`, so do not film it.
6. **AP over time graph** (on /ap): 3 players added, drag the scrubber left to right.
7. **Mining idle game**: 3 to 4 pickaxe hits (see the note below before filming it).
8. **/bedwars, /skywars, /mm**: each tree page for 2 s.
9. **/bedwars**: click a target and scroll its breakdown.

Send them over and I'll drop each one into its scene slot behind the same captions and transitions.

## Before it goes out
- **The idle game is a hidden easter egg** (found with the Konami code on /idle). The 0:40 line shows it. Decide on purpose whether the trailer should give it away. If not, swap the shot for a calm AP progress bar and keep the line.
- **Vertical cut.** For TikTok and Shorts, make a 1080×1920 version. Keep captions in the middle 80% of the frame, away from the platform buttons at the bottom and the right edge. The on-screen text above is short enough to stack on three lines.
- **Captions.** Burn in captions for every VO line. Most short-form video plays muted.
- **Loudness.** Mix the VO at about -16 LUFS, sound effects 6 to 10 dB under it, and music (when there is one) 12 dB under it.
- **End card.** Keep "litstats.com" on screen for at least 2 s with nothing else moving.

## Notes
- Player names (EmberRush, Vexorin and others) and all numbers are made up. Swap in real players only with their permission.
- The pixel font is Pixelify Sans (OFL) as a stand-in for the Minecraft font. Item and head art is drawn in code, not taken from game files.
- Sound effects are the Pixabay-licensed set bundled with HyperFrames. **There's no music bed yet.** Drop a track in `assets/music.mp3` and I'll mix it in under the effects. Use only music you have the rights to, or a track with a licence that allows monetised video.
- The project is in `hyperframes-project.tgz` next to this file.
