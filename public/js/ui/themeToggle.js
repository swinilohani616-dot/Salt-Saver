/**
 * The sun/moon button (#opening-theme): switches the whole site between its light and dark
 * look, on every page, without a reload. js/boot/openingBoot.js has already set the first look before
 * the first paint (stored choice, else the device setting); this adds the button and follows the
 * device while the visitor has not chosen.
 *
 * Everything themed reads <html data-opening="light|dark">: the CSS variables in
 * css/background.css, landing.css and styles.css, the molecule background, and the 3D capsule.
 */
import { OPENING_KEY, pickOpeningTheme } from '../core/openingTheme.js';

export function mountThemeToggle() {
  const root = document.documentElement;
  const button = document.getElementById('opening-theme');
  const device = matchMedia('(prefers-color-scheme: dark)');
  let chosen = null; // this visit's choice, kept even when storage is blocked
  const stored = () => {
    try {
      return localStorage.getItem(OPENING_KEY);
    } catch {
      return null;
    }
  };
  const show = (theme) => {
    root.dataset.opening = theme;
    if (!button) return;
    const label = `Switch to ${theme === 'light' ? 'dark' : 'light'} theme`;
    button.setAttribute('aria-label', label);
    button.title = label;
  };
  show(pickOpeningTheme(stored(), device.matches));
  button?.addEventListener('click', () => {
    chosen = root.dataset.opening === 'light' ? 'dark' : 'light';
    try {
      localStorage.setItem(OPENING_KEY, chosen);
    } catch {
      // Storage blocked: the choice lasts for this visit.
    }
    show(chosen);
  });
  device.addEventListener?.('change', () => {
    if (!chosen) show(pickOpeningTheme(stored(), device.matches));
  });
}
