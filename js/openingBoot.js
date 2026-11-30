/*
 * Runs in <head> on every page, before the first paint, as a plain (non-module) script. It sets
 * the site's light/dark theme and the front page's scroll state on <html>, so a page never
 * flashes the wrong look:
 *   data-opening="light" | "dark" (the whole site), past-opening and --opening (0…1, how much
 *   of the front page's opening is still on screen).
 * The rules repeat pickOpeningTheme and openingFade in js/core/openingTheme.js; keep them in step.
 */
(function () {
  var root = document.documentElement;
  var queued = false;
  var stored = null;
  try {
    stored = localStorage.getItem('saltsaver.openingTheme');
  } catch (e) {
    stored = null; // storage blocked: follow the device
  }
  var prefersDark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.opening = stored === 'light' || stored === 'dark' ? stored : prefersDark ? 'dark' : 'light';

  // Kept up to date from here, not from landing.js, so the opening still fades into the dark
  // page if that module fails to load, and a restored scroll position is caught at once.
  function update() {
    queued = false;
    var h = window.innerHeight;
    var fade = h > 0 ? Math.min(1, Math.max(0, 1 - window.scrollY / (0.9 * h))) : 1;
    root.style.setProperty('--opening', String(Math.round(fade * 1000) / 1000));
    root.classList.toggle('past-opening', fade < 0.5);
  }
  function queue() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }
  update();
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
})();
