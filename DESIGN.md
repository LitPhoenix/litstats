---
name: LitStats
description: Hypixel stat trackers, leaderboards and calculators that model the game itself.
colors:
  ember-orange: "#ff621a"
  ember-amber: "#ff9d00"
  ember-orange-soft: "rgba(255, 98, 26, 0.15)"
  hearth-black: "#070403"
  charcoal-panel: "#1a1310"
  smoked-glass: "rgba(15, 11, 9, 0.85)"
  smoked-glass-deep: "rgba(14, 10, 8, 0.6)"
  ash-white: "#fdfaf8"
  warm-ash: "#c4b5ae"
  cinder-grey: "#8a786f"
  ember-border: "rgba(255, 98, 26, 0.25)"
  faint-line: "rgba(255, 255, 255, 0.08)"
  trophy-gold: "#f0b247"
  medal-gold: "#e9b44c"
  medal-silver: "#c9cfd8"
  medal-bronze: "#e0915a"
  win-green: "#3fb950"
  loss-red: "#f85149"
  rival-blue: "#5aa7ff"
  highlight-amber: "#ffb020"
  mc-slot-grey: "#c6c6c6"
typography:
  display:
    fontFamily: "DM Sans, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(26px, 3.4vw, 34px)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.04em"
  numeric:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.02em"
  minecraft:
    fontFamily: "Minecraft, Unifont, Courier New, monospace"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  card: "14px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  page-gutter: "16px"
components:
  button-primary:
    backgroundColor: "{colors.ember-orange}"
    textColor: "{colors.ash-white}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "42px"
  button-secondary:
    backgroundColor: "{colors.smoked-glass}"
    textColor: "{colors.warm-ash}"
    rounded: "{rounded.sm}"
    height: "34px"
  tab-active:
    backgroundColor: "{colors.ember-orange-soft}"
    textColor: "{colors.ash-white}"
    rounded: "{rounded.sm}"
    padding: "7px 20px"
  input-search:
    backgroundColor: "{colors.smoked-glass}"
    textColor: "{colors.ash-white}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
  card-panel:
    backgroundColor: "{colors.smoked-glass}"
    textColor: "{colors.ash-white}"
    rounded: "{rounded.md}"
    padding: "16px"
  profile-card:
    backgroundColor: "{colors.charcoal-panel}"
    textColor: "{colors.ash-white}"
    rounded: "{rounded.card}"
    padding: "18px 22px"
  mc-container:
    backgroundColor: "{colors.mc-slot-grey}"
    textColor: "{colors.hearth-black}"
    rounded: "0px"
    padding: "12px"
---

# Design System: LitStats

## Overview

**Creative North Star: "The Ember-Lit Inventory"**

LitStats is a warm, dark site that holds real Minecraft material. Site panels are calm, slightly translucent "smoked glass" with hairline edges, lit by one ember-orange accent. Inside them sits genuine game material: grey inventory slots, pixel-font numbers, item and kit art, and the game's own colour codes for ranks. The site frames the game quietly, and the game is the content. A player types their name and the answer appears in a form that looks like what they see in-game.

Density follows the task. Trackers and leaderboards are scannable tools: tight tables, tabular numbers, filters within reach. Calculators like the Armor Checker and Blitz kit viewer let the Minecraft GUI take the stage. Ornament is earned: medals for the top three, a gold frame for completed games, cosmetic nameplates behind supporters' names. Everything else stays quiet so the numbers read first.

There are several themes. The default dark Ember theme and the light theme, plus Midnight, Amethyst and Cherry, all share the polished, small-radius modern language. The Minecraft theme is the deliberate exception: chunky square controls, hard bevel shadows and pixel accents, like the game's own GUI.

**Key Characteristics:**
- One ember accent on warm near-black; gold is reserved for achievement.
- Two material worlds side by side: modern glass panels, and authentic Minecraft GUI inside them.
- Numbers in Geist Mono (tabular), in-game text in the Minecraft pixel font, everything else in DM Sans.
- Small radii (6-8px controls and panels, 14px hero cards), hairline borders, soft lift only on hover.
- Every colour is a theme token, so all six themes (and Colour Assist) restyle the whole site.

## Colors

A warm ember palette: near-black browns lit by one hot orange, with gold kept for trophies.

### Primary
- **Ember Orange** (#ff621a): the single action and identity colour. It marks the main button, the active tab, focus rings, the active nav underline, and progress fills. Use it sparingly.
- **Ember Amber** (#ff9d00): the warm partner in gradients, such as the button's top highlight and the score meter's end. It is never used alone as a second accent.

### Secondary
- **Trophy Gold** (#f0b247), **Medal Gold** (#e9b44c), **Medal Silver** (#c9cfd8), **Medal Bronze** (#e0915a): achievement only. Use them for ranks 1-3, maxed games, AP and gold-tier highlights.

### Tertiary
- **Rival Blue** (#5aa7ff): always "the other player" in comparisons and battles, opposite Highlight Amber (#ffb020) for player A.
- **Win Green** (#3fb950) and **Loss Red** (#f85149): state only (gains, completion, errors, red stat deltas).

### Neutral
- **Hearth Black** (#070403): page background under the ember backdrop image.
- **Charcoal Panel** (#1a1310): opaque card fill (profile cards, popovers).
- **Smoked Glass** (rgba 15/11/9 at 85%) and **Smoked Glass Deep** (rgba 14/10/8 at 60%): translucent panels, inputs and secondary surfaces.
- **Ash White** (#fdfaf8): primary text. **Warm Ash** (#c4b5ae): secondary text. **Cinder Grey** (#8a786f): labels, hints and captions.
- **Faint Line** (white at 8%): hairline borders. **Ember Border** (orange at 25%): stronger structure lines.
- **MC Slot Grey** (#c6c6c6): the Minecraft inventory container, used only inside game GUIs.

### Named Rules
**The One Ember Rule.** Ember Orange marks the one thing to press or the one thing that's active. If two orange elements compete on screen, one of them is wrong.

**The Gold Is Earned Rule.** Gold means achievement: top-3 ranks, maxed games, AP, the supporter Phoenix tier. Never use gold for decoration or general emphasis.

**The Token-Only Rule.** Every colour comes from a theme variable (`--accent`, `--surface`, `--text-2`, `--hair`...). A hard-coded colour breaks five of the six themes and Colour Assist.

## Typography

**Display / Body Font:** DM Sans (with system-ui, Segoe UI)
**Numeric Font:** Geist Mono (with ui-monospace, Menlo, Consolas)
**Game Font:** Minecraft (with Unifont, Courier New), switchable to Faithful for members

**Character:** a clean, friendly geometric sans for the site, a tabular mono so columns of stats line up and read as data, and the genuine pixel font wherever the game speaks: item names, slot counts, rank tags, Minecraft-GUI labels.

### Hierarchy
- **Display** (700, clamp(26px, 3.4vw, 34px), 1.1, -0.02em): page titles and the player's name on profile cards.
- **Headline** (700, 22px, 1.2): section titles such as "Games", "Kit Calculator", and compare card names.
- **Title** (600, 14px, 1.3): card and chart titles, table headers, buttons.
- **Body** (400, 14px, 1.5): descriptions and helper text, kept short.
- **Label** (600, 11px, 0.04em, uppercase): tile captions and small kicker labels ("RANKING", "HEAD TO HEAD").
- **Numeric** (Geist Mono 600, 13-46px): every stat, score, rank and price. Large scores go up to 38-46px.
- **Minecraft** (400 only, 11-52px): in-game text, slot counts, item tooltips, the Armor Checker score.

### Named Rules
**The Pixel Font Is Never Bold Rule.** The Minecraft and Faithful fonts always render at weight 400. Faux-bold smears pixel glyphs. This is enforced with `font-weight: normal !important` inside `.mc-container` and tooltips.

**The Numbers Are Mono Rule.** Any figure the player compares (stats, AP, points, ranks) uses Geist Mono with tabular figures, so columns align.

## Layout

Pages are a centred column (`main`, max-width 1100px by default; tools widen it, e.g. /ranking at 1320px) with 24px side padding, dropping to 16px on phones. The header is a sticky nav with dropdown groups (Trackers, Leaderboards) and single links. Tracker pages follow one pattern: a lookup bar at the top, a profile card, then controls and the content grid. On wide screens the AP tracker puts the game list in a sticky left rail (268px) beside the results.

Tabbed tools (/ranking, /aplb, /blitz) keep one header row: the title on the left, the search on the right, the tabs below. Switching tabs must never move the header. The page always reserves scrollbar space (`scrollbar-gutter: stable`).

Spacing runs on a 4px step: 4 / 8 / 12 / 16 / 24px. Controls are 34px tall (secondary) or 42px tall (primary search). Breakpoints in use: 640px (phone), 760px, 800px (tablet stacks), 900px and 1200px (rail appears).

Minecraft GUI blocks (`.mc-scale-engine`) scale up 1.25× on screens 768px and wider, so slots stay crisp at integer-friendly sizes.

## Elevation & Depth

Quiet glass with lift on interaction. Panels are translucent smoked glass over the ember backdrop, with a 1px top bevel highlight and a soft two-layer shadow. Depth increases only in response to state: hover lifts a card a little further, and popovers and dialogs sit highest. Large glows and heavy blur are avoided. They cost scroll performance on long tables and make text harder to read.

### Shadow Vocabulary
- **Edge highlight** (`inset 0 1px 0 color-mix(in srgb, #fff 6%, transparent)`): the crisp top bevel on panels and inputs.
- **Lift** (`0 1px 2px rgba(0,0,0,.28), 0 10px 28px -12px rgba(0,0,0,.55)`): resting cards and panels.
- **Lift hover** (`0 2px 4px rgba(0,0,0,.3), 0 18px 40px -14px rgba(0,0,0,.65)`): a hovered card.
- **Primary button glow** (`0 5px 14px -6px` accent at 40%): the only coloured shadow, kept soft.
- **Minecraft hard shadow** (`0 4px 0 #0f0d0c`): the Minecraft theme only, a solid offset like a game button.

### Named Rules
**The Quiet Glass Rule.** At rest, surfaces are calm: one bevel and one soft lift. Glow and extra lift appear only on hover, focus or "active", and an accent glow never exceeds 40% opacity.

## Shapes

Modern themes use small, consistent radii: 6px for controls and pills (`--r-sm`), 8px for panels and tables (`--r`), 12px for summary bands, and 14px for the hero profile card. Fully round shapes appear only for toggles, the ⓘ info button, avatars' status dots and progress meters.

Borders are hairlines (`--hair`, text colour at 11%). A stronger hairline (`--hair-strong`, 24%) marks structure such as dashed rails and dividers.

Minecraft material keeps its own geometry inside the frame: square slots, square containers, pixelated images (`image-rendering: pixelated`) and bevelled GUI edges. The Minecraft theme extends that to the whole site (`--radius: 0`).

## Components

### Buttons
Crisp and restrained in modern themes; chunky and bevelled in the Minecraft theme.
- **Shape:** gently rounded (6px).
- **Primary:** an Ember Orange fill with a slight amber top gradient, white label, a 1px inner top highlight and a soft accent shadow. Height 42px in lookups.
- **Hover / Focus:** brightness +6% (no jump); a 2px accent focus ring at 2px offset.
- **Secondary (`settings-btn`, `btn-toggle-view`):** smoked glass, Warm Ash text, hairline border, 34px tall. When active, the border turns accent and the background gets a 16% accent tint.

### Chips / Filter Pills
- **Style:** a game pill with an icon, the name and a stat. A left-to-right fill shows the completion %, with a vertical line at the fill edge.
- **State:** active = accent border. Maxed games get a gold frame, gold text and thin diagonal gold stripes.

### Cards / Containers
- **Corner Style:** 8px (panels and tables), 14px (profile and hero cards).
- **Background:** Smoked Glass, or Charcoal Panel for opaque cards.
- **Shadow Strategy:** Edge highlight + Lift (see Elevation).
- **Border:** a 1px hairline.
- **Internal Padding:** 12-16px for panels, 16-24px for hero cards; never 0. Content must not touch the card edge.

### Inputs / Fields
- **Style:** a smoked-glass fill, hairline border, 8px radius, 10px 14px padding, and an × clear button inside.
- **Focus:** the border turns Ember Orange, with a 3px accent ring at 18%. Nothing moves (no translate).
- **Player search:** suggestions drop down below the field (Pinned, Recent, leaderboard matches). ↑ ↓ move, Tab fills in the next name, Enter searches.

### Navigation
- **Style:** a sticky top bar with the logo, dropdown groups (Trackers, Leaderboards) and single links, plus Support, settings, sound and theme on the right.
- **States:** a muted label by default; text colour on hover; the active group gets an Ember Orange underline (inset 2px).
- **Mobile:** groups collapse into an accordion drawer. Links that need a player keep the current player in the URL.

### Minecraft Inventory (signature)
An authentic 1.8 GUI container: MC Slot Grey background, bevelled 36px slots (scaled 1.25× on desktop), pixel-font counts, enchantment glint on enchanted items, and a cursor-following tooltip in the game's own colour codes. It's used for the Blitz kits, the Armor Checker, Dreamfeast, Angel's Descent and Mega Walls. It always renders in the Minecraft font at weight 400.

### Profile Card (signature)
Bust avatar, name with rank prefix and colour, badges and flag, then stat tiles and the score. Supporter cosmetics decorate it: a name gradient, badges, an avatar frame, and the nameplate scene faded in on the right at about 65% opacity so the stats stay readable. On list-style layouts it flattens into a single row.

## Do's and Don'ts

### Do:
- **Do** take every colour from theme tokens (`--accent`, `--surface`, `--panel-glass`, `--hair`, `--text-2`...) so all six themes and Colour Assist keep working.
- **Do** set every stat, score and rank in Geist Mono with tabular figures.
- **Do** keep Minecraft material authentic: pixel font at weight 400, pixelated images, square slots, game colour codes.
- **Do** use one Ember Orange focal action per view, and gold only for achievement (top 3, maxed, AP, supporter gold).
- **Do** keep tab switches and focus states layout-stable: no moving headers and no translate-on-focus. Reserve scrollbar space.
- **Do** put explanations in an ⓘ hover/focus tooltip instead of expanding blocks in the page flow.

### Don't:
- **Don't** make the Minecraft or Faithful pixel fonts bold or faux-bold.
- **Don't** hard-code hex colours in components. They break the alternate themes.
- **Don't** stack glows: a coloured shadow above 40% opacity, gradient text on body copy, or more than one glowing element per view.
- **Don't** let content touch a card's edge. Panels always have inner padding.
- **Don't** use gold or medal colours for decoration or ordinary emphasis.
- **Don't** use round, pill-heavy controls in the Minecraft theme. It stays square and bevelled.
