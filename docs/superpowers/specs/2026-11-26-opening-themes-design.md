# Opening screen: a light and a dark theme

Date: 26 Nov 2026. Size: a small change.

## Intent

The black background of the front page's opening (the hero with the floating pills) should look professional and creative. The owner wants **both** a light and a dark version. Only the opening changes; the rest of the website stays as it is.

## Decided by the owner

- Two looks, chosen from rendered options:
  - **Light: "Clinical light".** Porcelain white with soft mint and powder-blue light and a faint line drawing of the paracetamol molecule. Dark headline, white search box.
  - **Dark: "Molecule lab".** Deep ink-teal with a soft glow behind the capsule, the same molecule drawing, and a fine film grain. White headline, as now.
- Only the opening changes. The explainers, the closing search, the search page and the basket stay graphite.

## Approaches considered

| Approach | Trade-off | Picked |
|---|---|---|
| Clinical light (A) | Most "healthcare brand"; the opening must fade into the dark page | Yes, as the light theme |
| Molecule lab (B) | Blends into the dark page; still a dark background | Yes, as the dark theme |
| Aurora (C) | Atmospheric, but generic and not about medicine | No |

## Builder's calls (proposed, can be corrected)

- **Which theme a visitor sees:** the device's own light/dark setting, with a sun/moon button in the top bar to switch. The choice is remembered on that device.
- **Scope of the button:** it changes the opening only, so it sits in the top bar but has no effect further down.
- **Handing over to the dark page:** the opening background is a fixed layer that fades out over the first screen of scrolling. In the light theme, the top bar and the hero text also move from light to dark styling as it fades, so nothing is ever dark-on-dark or light-on-light.
- **3D:** fog and reflections are tuned per theme (light fog and brighter reflections for light; teal fog for dark) and switch live when the button is pressed.
- **The molecule drawing** is one SVG file, tinted per theme, so it is drawn once and stays sharp at any size.
- **Bug fixed on the way:** the page's own body background covered the background glow layer, so the existing glow never showed. The body becomes transparent and the page colour moves to `<html>`.
- **Unchanged:** reduced motion (no opening, end state at once), the no-3D fallback (both backgrounds are plain CSS), both search boxes, the basket.

## Non-goals

- No theme for the rest of the site, the search page or the basket.
- No new libraries.
