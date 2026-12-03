# Function notes 5: the landing page

[public/js/pages/landing.js](../../../public/js/pages/landing.js) and [public/js/pages/landingPills.js](../../../public/js/pages/landingPills.js) with [public/css/landing.css](../../../public/css/landing.css) and [index.html](../../../public/index.html)

**File history**
| Step | Change | Why |
|---|---|---|
| [11](../04-MY-STEPS.md#step-11) | Made from your capsule design | You pasted it |
| 11 | Suggestions come from the real database | The design had 12 fixed items |
| 11 | Became the front page | You asked |
| 11 | Smaller capsule, bigger text | You asked |
| 11 | Capsule stays on the opposite side of the text | You asked: it was "on the text" |
| [13](../04-MY-STEPS.md#step-13) | New font and closing line | You asked |
| [16](../04-MY-STEPS.md#step-16) | Centred, then undone | You asked for both |
| [23](../04-MY-STEPS.md#step-23) | Opening scene of floating pills; a search box under the headline | You asked for a premium opening where the capsule guides people to search |
| [24](../04-MY-STEPS.md#step-24) | Light and dark looks for the opening, with a sun/moon button | You wanted the black opening background replaced, in both a light and a dark version |
| [25](../04-MY-STEPS.md#step-25) | The teal background and molecule drawing stay on every page, and move | You wanted the molecular background "from hero to footer" on the whole site |
| [26](../04-MY-STEPS.md#step-26) | Light theme for the whole site, with its own molecule colours | Light mode used to stop after the opening |

## Part 1: search

### `searchUrl(text)`
- **What:** makes `search.html?q=...`.
- **Why:** this page only hands the search over. Results are on `search.html`.

### `mountSearch(box, { onFocus })`
- **What:** connects one search box: the input, the form, the chips and the keyboard. It runs twice: for the box under the headline and for the box at the end.
- **Why:** one function, so both boxes behave the same. It works even if 3D fails.
- **`onFocus`:** the headline box finishes the opening at once; the end box jumps to the end of the page if it is still invisible.

Inside it:

| Function | What | Why |
|---|---|---|
| `close()` | Hide the list | Click outside or Escape |
| `show(...items)` | Show the list | |
| `info(text)` | A line of text in the list | "No suggestions…" |
| `allResults(q)` | The "See all results" link | |
| `suggestFor(raw)` | Ask the server for names. Ignores late answers (`seq`) | An old answer must not replace a newer one |

Near the bottom of the screen (the headline box), the list opens **upwards** (class `up`), so it stays in view.

**Found while building (Step 11):** a keyboard user could reach the box while it was invisible. The `focusin` listener jumps to the end.

### Every refresh starts with the opening
- **What:** the page tells the browser not to put it back where the visitor left it (`history.scrollRestoration = 'manual'`, also through GSAP's `ScrollTrigger.clearScrollMemory('manual')`), and the top-bar links (`#find`, `#top`) jump without writing the `#` part into the address.
- **Why:** the opening skips itself when the page starts part-way down. A refresh after scrolling, or an address ending in `#find`, landed at the closing search with no opening.
- **Careful part:** setting `history.scrollRestoration` alone does not last: ScrollTrigger records the setting it found when it loaded and puts it back after every refresh (on load and on resize). Its own `clearScrollMemory('manual')` changes the value it puts back.
- **Also:** the setting only applies from the next refresh, so a tab opened before it (or one the browser restores) was still put back down the page once. On load the page therefore also moves itself to the top (`scrollTo(0, 0)`) before the opening decides whether to play.

### `hurryIntro()`
- **What:** plays the rest of the opening five times faster. If the visitor is already past the hero (a link to `#find`), it skips to the end.
- **Why:** a visitor who scrolls, taps, presses a key or clicks into the search box wants to act now, not watch.

## Part 2: the 3D capsule

### `mountCapsule(renderer)`
- **What:** builds the scene, the light, the capsule, the particles and the scroll story.
- **Why:** runs only if Three.js, GSAP and WebGL work. Otherwise `<html class="no3d">` shows the text without the capsule.

| Inside | What | Why |
|---|---|---|
| `softbox(...)` | A bright panel that is only reflected | Makes the capsule glossy without an image file |
| `halfGeo(r, len)` | The shape of half a capsule | Two halves, so it can open |
| `tex(stops)` | A soft round picture drawn by code | For the shadow and the particles |
| `S` (state object) | Position, turn, openness, burst, `home`, `crowd` | The scroll changes `S`, and the drawing reads `S`. `home` = 1 keeps the capsule beside the headline search box; `crowd` fades the pale pills as the hero leaves |
| `placeHome()` | Works out that resting spot from where the search box really is | Beside the box if there is room on its right; otherwise above the headline (phones), smaller if the space is short |
| `I` (opening state) | `appear`, `disperse`, `sel`, `zoom`, `spin`, `land`, each 0 → 1 | A time-based GSAP timeline (not the scroll) changes `I` once, on load |
| `intro` (timeline) | The opening: pills appear, the capsule takes focus, the view moves in, one turn, it settles, the text rises | One orchestrated moment, about 4.5 seconds |
| `travel(t0, dur, x, ...)` | Move to the other side while flipping | Turn and move use one speed, so it reads as one motion |
| `tl` (timeline) | The whole story, tied to the scroll | The capsule changes side at 190 and 330, when no text is on screen |
| `resize()` | Fit the window | |
| `easeOut(t)` | Fast, then slow | Particles |
| `frame()` | Draws one picture, about 60 times a second | |

If the visitor prefers reduced motion, flips are small, nothing floats, and there is no opening: the page starts at its end state.

## Part 3: the floating pills ([landingPills.js](../../../public/js/pages/landingPills.js))

### `createPillField(THREE, { keepClear })`
- **What:** makes up to 16 pills: two-tone gel capsules, film-coated caplets and matte round tablets in pearl, bone, mint, powder blue and pale teal.
- **Why:** the opening needs a calm crowd for the coral capsule to step out of. Pale colours keep coral the only strong colour.

| Inside | What | Why |
|---|---|---|
| `capsuleHalf(...)` | Half a capsule (also used by the coral capsule) | One shape, shared |
| `tabletGeometry(...)` | A round tablet: two shallow domes and a rounded edge | Real tablets are not flat discs |
| `seeded(seed)` | Repeatable random numbers | The same arrangement on every visit |
| `setActive(n)` | Show fewer pills on small screens | 16 wide, 12 tablet, 9 phone |
| `update(dt, {...})` | Moves each pill: slow drift, gentle bob, slow turn. `disperse` slows them and sends them just past the edges | Places are in screen terms, so one arrangement fits every screen |

**Found while building:** a half-faded two-tone capsule showed its inner tube through the cap. The cap is now drawn first, so the inside fails the depth test. Each pill is drawn as one group, back to front.

## Part 4: the light and dark opening

Two looks: **Clinical light** (porcelain white, soft mint and blue light) and **Molecule lab** (deep teal, fine grain). Since [Step 26](../04-MY-STEPS.md#step-26) they are themes for the **whole site**: the sun/moon button is on all three pages ([themeToggle.js](../../../public/js/ui/themeToggle.js)), the choice carries between pages, and the page keeps its look all the way down. Where text sits straight on the background it turns dark in the light theme; cards and the navbar keep their colours.

| Where | What | Why |
|---|---|---|
| [openingBoot.js](../../../public/js/boot/openingBoot.js) | A plain script in `<head>`. Sets `data-opening` (stored choice, else the device setting), `--opening` (how much of the opening's background is left) and the class `past-opening` | It runs before the first paint, so the page never flashes the wrong look. It also keeps the scroll state, so the fade works even if `landing.js` fails |
| [core/openingTheme.js](../../../public/js/core/openingTheme.js) `pickOpeningTheme`, `openingFade` | The same two rules, as tested functions | `openingBoot.js` cannot import a module, so it repeats them. Keep the two in step |
| `mountOpeningTheme()` in landing.js | The sun/moon button: switches, saves, updates its label. Follows the device while the visitor has not chosen | Works without 3D |
| `.opening-bg` in landing.css | The background layer, under the 3D canvas. Fades out over 90% of the first screen | Only the opening changes |
| `applyLook()` in landing.js | Fog colour and reflections follow the theme | Pills on a light ground need light reflections |

**Found while building:** the page's own `body` background covered the old `.glow` layer, so that glow never showed. The page colour moved to `<html>`, `body` is transparent, and `.glow` was removed (keeping it would have changed the rest of the page).

## Part 5: the molecule background on every page ([moleculeBackground.js](../../../public/js/ui/moleculeBackground.js))

One fixed layer behind all three pages: the teal gradient ([public/css/background.css](../../../public/css/background.css), `.site-bg`) and a canvas on which skeletal formulas of real medicines are drawn: paracetamol, aspirin, metformin and ibuprofen ([public/js/core/molecules.js](../../../public/js/core/molecules.js)). Each page loads it with [public/js/boot/background.js](../../../public/js/boot/background.js), a separate module, so a problem in the background can never stop search or the basket.

| Inside | What | Why |
|---|---|---|
| `MOLECULES` | Atoms and bonds in bond lengths, 120° angles | Tests check every bond is one bond long and the atom counts match the real formulas (C8H9NO2 and so on) |
| `layout()` | Places the front page's first molecule exactly where the still drawing (`public/assets/images/molecule.svg`) is | The still drawing stays for visitors without JavaScript; the canvas takes over in the same spot |
| `place()` | Where each molecule is this frame: it moves at 12–26% of the scroll (parallax), and `wrapOffset` brings it back in below the screen | The drawing never runs out, however long the page |
| `points()` | Each atom floats a little | So the bonds between them shift gently |
| `spawnPulse()`, `drawPulse()` | A soft glow walks 3–5 bonds | "Glowing pulses along bonds" |
| `startMorph()` | Every 16 s one molecule rearranges into another: each new atom starts at the nearest old atom (`morphSources`) | "Transitions between structures", front page only |

- **Front page:** at first only the opening's paracetamol shows; the others fade in once you scroll, and the opening's molecule steps back to 60%.
- **Search and basket pages** (`<html data-molecules="quiet">`): three smaller, dimmer, slower molecules, no morphing.
- **Colours** come from CSS variables in [background.css](../../../public/css/background.css): pale teal in the dark theme; muted teal, soft blue-green and subtle cyan (one per molecule, in turn) in the light theme. `readTheme()` reads them; when the theme changes, `blendTheme()` blends the drawing to the new colours over 0.6 s.
- **Reduced motion:** drawn once, still, with no parallax; redrawn only on resize, theme or scroll.
- **Cost:** about 30 frames a second, paused with the tab; nothing is drawn in print.

**Found while building:** the search and basket pages painted their background on `<body>`, which covers any layer behind the page (the same reason the old glow never showed on the front page). The colour moved to `<html>`, and `body` is transparent.
