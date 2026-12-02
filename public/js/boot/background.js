/**
 * Entry for what every page shares: the light/dark button and the molecule background. Loaded
 * by every page as its own module, so a problem here can never stop search, the basket or the
 * 3D capsule. <html data-molecules="quiet"> (search and basket pages) asks for the calmer version.
 */
import { mountThemeToggle } from '../ui/themeToggle.js';
import { mountMoleculeBackground } from '../ui/moleculeBackground.js';

try {
  mountThemeToggle();
} catch (error) {
  console.warn('[theme] light/dark button unavailable:', error.message);
}
try {
  mountMoleculeBackground({ quiet: document.documentElement.dataset.molecules === 'quiet' });
} catch (error) {
  console.warn('[background] molecule background unavailable:', error.message);
}
