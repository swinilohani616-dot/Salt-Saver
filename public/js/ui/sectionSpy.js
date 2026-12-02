/**
 * Home page top bar (home.html): the underline follows the part of the page being read.
 * "How It Works" while #how crosses the reading line, "Compare Prices" while #compare does, and "Home"
 * anywhere else, so exactly one link is marked at any time.
 *
 * The reading line is a thin band a third of the way down the window. An IntersectionObserver reports
 * when a section enters or leaves it, so a short section and a tall one are both picked up exactly while
 * they cross it, with no work on every scroll. Where two sections meet inside the band, the later one is
 * marked, so the underline changes once per boundary and never flickers.
 *
 * A click on one of these links (top bar or footer) marks its link at once, and holds it there until
 * the jump has settled, so the underline never passes through the sections in between. On this page,
 * Home goes back to the top instead of loading the page again.
 *
 * The marked link carries aria-current: "page" for Home, "location" for a section of it.
 */
const BAND = '-33% 0px -66% 0px'; // the reading line: 33% to 34% of the window height
const SETTLE_MS = 120; // no scrolling for this long: the jump has finished
const NO_SCROLL_MS = 600; // a click that needed no scrolling at all

/**
 * @param {HTMLElement} nav the top bar's list of links; the one marked aria-current="page" is Home
 * @returns {() => void} stops watching and removes every listener
 */
export function mountSectionSpy(nav) {
  const links = [...nav.querySelectorAll('a[href]')];
  const home = links.find((a) => a.getAttribute('aria-current') === 'page');
  const tracked = links.map((link) => ({ link, section: sectionOf(link) })).filter((t) => t.section);
  if (!home || !tracked.length || typeof IntersectionObserver !== 'function') return () => {};

  const inBand = new Set();
  let held = null; // a clicked link, kept marked until its jump has settled
  let timer = 0;

  const mark = (active) => {
    for (const link of [home, ...tracked.map((t) => t.link)]) {
      if (link === active) link.setAttribute('aria-current', link === home ? 'page' : 'location');
      else link.removeAttribute('aria-current');
    }
  };
  const update = () => {
    if (held) return;
    const reading = tracked.filter((t) => inBand.has(t.section)).at(-1); // in page order: the later one
    mark(reading ? reading.link : home);
  };
  const letGo = () => {
    held = null;
    update();
  };
  const hold = (link, ms) => {
    held = link;
    mark(link);
    clearTimeout(timer);
    timer = setTimeout(letGo, ms);
  };

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) inBand.add(entry.target);
      else inBand.delete(entry.target);
    }
    update();
  }, { rootMargin: BAND });
  tracked.forEach((t) => observer.observe(t.section));

  const onScroll = () => {
    if (held) hold(held, SETTLE_MS);
  };
  const onClick = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const a = event.target.closest?.('a[href]');
    if (!a || a.target) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    if (!url.hash) {
      // Home, while already on it: back to the top, without loading the page again.
      event.preventDefault();
      if (url.href !== location.href) history.pushState(null, '', url.href);
      hold(home, NO_SCROLL_MS);
      scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const t = tracked.find((x) => `#${x.section.id}` === url.hash);
    if (t) hold(t.link, NO_SCROLL_MS); // the browser then jumps to the section itself
  };
  document.addEventListener('click', onClick);
  addEventListener('scroll', onScroll, { passive: true });

  return () => {
    observer.disconnect();
    document.removeEventListener('click', onClick);
    removeEventListener('scroll', onScroll);
    clearTimeout(timer);
  };
}

/** The section of this page a link points to ("#how" → <section id="how">), or null. */
function sectionOf(link) {
  const hash = link.getAttribute('href');
  if (!hash?.startsWith('#') || hash.length < 2) return null;
  return document.getElementById(hash.slice(1));
}
