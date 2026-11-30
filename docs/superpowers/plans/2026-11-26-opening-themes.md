# Opening themes (light and dark) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the front page's opening screen two looks, "Clinical light" and "Molecule lab" (dark), chosen from the device setting and switchable with a sun/moon button, while the rest of the site stays as it is.

**Architecture:** A tiny classic script in `<head>` sets `html[data-opening]` before first paint. A fixed background layer (`.opening-bg`) under the 3D canvas carries each theme's gradients, molecule drawing and grain, and fades out over the first screen of scrolling via a CSS variable that a scroll listener sets. `landing.js` wires the button and swaps the 3D scene's fog and reflections per theme.

**Tech Stack:** HTML, CSS, vanilla ES modules, Three.js 0.158 and GSAP 3.12.5 (already loaded from jsDelivr). No new libraries.

**Spec:** `docs/superpowers/specs/2026-11-26-opening-themes-design.md`

## Global Constraints

- Only the opening (hero) changes; explainers, finale, `search.html` and `cart.html` look exactly as before.
- Content-Security-Policy stays as is: scripts only from `'self'` and `https://cdn.jsdelivr.net`, no inline scripts; images `'self'` and `data:`.
- Light theme colours: page `#e9eef2`, ink `#0f1c26`, lede `#3f4d5a`, muted `#5d6b78`, lines `#d3dbe3`, glows mint `rgba(166,227,204,.45)` and blue `rgba(170,198,236,.45)`, molecule `rgba(30,80,95,.10)`.
- Dark theme colours: gradient `#0a1c21 → #061215 → #040c0e`, glow `#15434a` behind the capsule, mint glow `rgba(127,216,181,.12)`, molecule `rgba(160,225,212,.10)`, grain at opacity `.10`.
- 3D per theme: dark fog `0x08191d`, environment box `0x10141a`; light fog `0xedf1f4`, environment box `0x6f7c88`. Fog range stays `12, 26`.
- Storage key `saltsaver.openingTheme`, values `'light'` or `'dark'`. Anything else is ignored.
- No commits unless the owner asks.

## Review Focus

- localStorage blocked or holding junk: the device setting decides, the button still switches for the visit, and nothing throws.
- Reloading while scrolled down in the light theme: the page is already in its dark state on first paint, with no light top bar over the dark page.
- Pressing the button while scrolled past the opening: the choice is saved, and nothing visible flips to dark-on-dark or light-on-light.
- The no-3D fallback in the light theme: background, readable dark text, a working button and working search.
- The device switching light/dark while the page is open, with no stored choice: the opening follows it.

---

### Task 1: Theme choice and scroll fade (logic)

**Files:**
- Create: `js/core/openingTheme.js`
- Create: `js/openingBoot.js` (classic script, not a module)
- Test: `tests/core.test.js`

**Interfaces:**
- Produces: `OPENING_KEY = 'saltsaver.openingTheme'`; `pickOpeningTheme(stored: unknown, prefersDark: boolean) -> 'light'|'dark'`; `openingFade(scrollY: number, viewportH: number) -> number` (1 at the top, falls linearly to 0 at `0.9 * viewportH`, clamped to [0, 1]; `viewportH <= 0` returns 1).
- `openingBoot.js` sets `document.documentElement.dataset.opening` with the same rule as `pickOpeningTheme`, reading `localStorage[OPENING_KEY]` inside try/catch. It also adds the class `past-opening` when `openingFade(scrollY, innerHeight) < 0.5`, and sets `--opening` to that fade. It is a classic script, so it repeats the 5-line rule; a comment points to `js/core/openingTheme.js`.

- [ ] **Step 1: Write the failing tests** in `registerTests` of `tests/core.test.js`:

```js
test('opening theme: a stored choice wins, otherwise the device setting', (a) => {
  a.equal(pickOpeningTheme('light', true), 'light');
  a.equal(pickOpeningTheme('dark', false), 'dark');
  a.equal(pickOpeningTheme(null, true), 'dark');
  a.equal(pickOpeningTheme('purple', false), 'light', 'junk is ignored');
  a.equal(pickOpeningTheme(undefined, false), 'light');
});
test('opening fade: 1 at the top, 0 after 90% of a screen', (a) => {
  a.equal(openingFade(0, 1000), 1);
  a.equal(openingFade(450, 1000), 0.5);
  a.equal(openingFade(900, 1000), 0);
  a.equal(openingFade(5000, 1000), 0);
  a.equal(openingFade(-50, 1000), 1, 'overscroll at the top');
  a.equal(openingFade(100, 0), 1);
});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL, the import of `../js/core/openingTheme.js` is not found.
- [ ] **Step 3: Implement** `js/core/openingTheme.js` (the three exports above) and `js/openingBoot.js`.
- [ ] **Step 4: Run `npm test`.** Expected: all pass, including the 2 new tests.

### Task 2: The two looks (markup and styles)

**Files:**
- Create: `css/molecule.svg`: the paracetamol skeletal formula (benzene ring with three inner double bonds, OH at the top, NH–C(=O)–CH3 below, stroke only, black), used as a CSS mask so each theme tints it.
- Modify: `index.html`: `<script src="js/openingBoot.js"></script>` in `<head>` after the stylesheet. Replace `<div class="glow">` with `<div class="opening-bg" aria-hidden="true"><i class="molecule"></i></div>`. In `.navlinks`, before the search link, add `<button type="button" class="navbtn theme-btn" id="opening-theme" aria-label="Switch the opening to light" title="…">` with a sun and a moon SVG, one shown per theme.
- Modify: `css/landing.css`
- Modify: `tests/server/database.test.js`: add `/js/openingBoot.js`, `/js/core/openingTheme.js` and `/css/molecule.svg` to the served-files list.

**Interfaces:**
- Consumes: `html[data-opening="light"|"dark"]`, `html.past-opening` and `--opening` from Task 1.
- Produces: `#opening-theme` (button), and CSS that reacts only to those three hooks.

- [ ] **Step 1:** Add the three paths to the served-files test, then run `npm test`. Expected: FAIL on `/css/molecule.svg`.
- [ ] **Step 2: Styles.**
  - Move the page colour to `html`. Make `body` transparent, so the fixed layer (z-index −1) shows. Delete `.glow`: it never showed, and keeping it would change the main page.
  - `.opening-bg`: `opacity: var(--opening, 1)`, dark look by default and the light look under `[data-opening=light]`, with the colours from Global Constraints. `.molecule` is positioned like the mockup: about `right: 4vw; top: 8vh; width: min(46vw, 620px)`, with `aspect-ratio` from the SVG. On phones it is smaller and sits behind the capsule's resting spot.
  - Light styles for the top bar, logo mark (a 1px `#c9d2da` inset outline on its bone half), nav buttons, hero headline, lede, search form (white, with shadow `0 10px 30px rgba(20,40,60,.08)`), "Try" buttons and cue. They apply only under `html[data-opening=light]:not(.past-opening)`, with no text halo. Transition colours and backgrounds over .3s, except under `prefers-reduced-motion`.
  - `.theme-btn`: the same size as the other nav buttons, icon only. Show the moon in light and the sun in dark.
- [ ] **Step 3: Check it in the browser.** Render both themes at 1280×800 and 390×844 (set `localStorage['saltsaver.openingTheme']` before load). They should match the approved mockups in `.superpowers/brainstorm/…/content/bg-clinic-*` and `bg-lab-*`. Also check `/search.html` and `/cart.html` against the screenshots from before the change: they should be identical.
- [ ] **Step 4: Review Focus checks.**
  - Reload at `scrollY = 3 * innerHeight` with the light theme stored: on first paint the top bar is dark and `.opening-bg` opacity is 0.
  - Block the CDN (no-3D) with the light theme: dark text on the light background, and search reaches `search.html?q=…`.
- [ ] **Step 5: Run `npm test`.** Expected: all pass.

### Task 3: Wiring (button, scroll, 3D)

**Files:**
- Modify: `js/landing.js`

**Interfaces:**
- Consumes: `OPENING_KEY`, `pickOpeningTheme`, `openingFade` (Task 1); `#opening-theme` and the CSS hooks (Task 2).
- Produces: `mountOpeningTheme(onChange: (theme) => void) -> { theme(): 'light'|'dark' }`. It runs before 3D, so it also works without 3D.

- [ ] **Step 1: Implement `mountOpeningTheme`.**
  - **Button:** flips `data-opening`, saves it with try/catch, and updates `aria-label` ("Switch the opening to dark" or "…to light").
  - **Scroll:** a passive scroll and resize listener, batched with rAF, keeps `--opening` and `past-opening` in step with `openingFade`.
  - **Device change:** a `matchMedia('(prefers-color-scheme: dark)')` change listener applies only when nothing is stored.
- [ ] **Step 2: 3D.**
  - Build two PMREM environments from the existing softbox scene, one per environment-box colour (`0x10141a`, `0x6f7c88`).
  - Each frame, choose the light environment and light fog only when the theme is light and the page is not `past-opening`; otherwise use the dark ones. Assign `scene.environment` and `scene.fog.color` only when that choice changes.
- [ ] **Step 3: Check it in the browser.**
  - Pressing the button at the top swaps background, text and fog without a reload, and the choice survives a reload.
  - In the light theme, scrolling from 0 to 1.2 screens fades the background into graphite, the top bar turns dark, and no text is ever dark-on-dark (screenshots at 0, 0.4, 0.6 and 1.2 screens).
  - Pressing the button at 2 screens down changes nothing visible, but it is saved.
  - With localStorage throwing (override `Storage.prototype.getItem` and `setItem` to throw before load), the page uses the device setting and the button still switches.
  - Emulating `colorScheme: 'light'`, then `'dark'`, with nothing stored makes the opening follow.
  - Under reduced motion, both themes show the end state at once.
- [ ] **Step 4: Run `npm test`, then update the learning notes.** Update [learn/functions/05-landing-page.md](../../../learn/functions/05-landing-page.md), [learn/08-PAGES-HTML-CSS.md](../../../learn/08-PAGES-HTML-CSS.md) (IDs: `opening-theme`) and [learn/04-MY-STEPS.md](../../../learn/04-MY-STEPS.md) (Step 24).
