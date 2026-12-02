/**
 * The front page's opening screen has a light and a dark look. These rules decide which one
 * shows and how much of it remains as the visitor scrolls.
 *
 * js/boot/openingBoot.js repeats pickOpeningTheme and openingFade: it must run as a plain script in
 * <head>, before the first paint, and cannot import this module. Keep the two in step.
 */

export const OPENING_KEY = 'saltsaver.openingTheme';

/** A stored choice ('light' or 'dark') wins; anything else falls back to the device setting. */
export function pickOpeningTheme(stored, prefersDark) {
  if (stored === 'light' || stored === 'dark') return stored;
  return prefersDark ? 'dark' : 'light';
}

/** How much of the opening's background is left: 1 at the top, 0 after 90% of a screen. */
export function openingFade(scrollY, viewportH) {
  if (!(viewportH > 0)) return 1;
  return Math.min(1, Math.max(0, 1 - scrollY / (0.9 * viewportH)));
}
