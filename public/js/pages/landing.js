/**
 * Front page (index.html): an opening scene of floating pills, then a scroll-driven 3D capsule
 * that opens to reveal the closing search box.
 *
 * On load, pale capsules and tablets drift across the hero. The coral capsule is one of them;
 * it takes focus, the others make way, the view moves in on it, it turns, and it settles beside
 * the search box under the headline as the headline and search rise into place. Any input
 * (scroll, tap, key, focusing the search box) hurries the opening to its end.
 *
 * Both search boxes ask SaltSaver's own API for suggestions and hand the chosen text to the
 * search page (search.html?q=…), where matches and savings are shown. Without JavaScript the
 * forms still submit there.
 *
 * Three.js and GSAP load from jsDelivr. If they or WebGL are missing, the page still works:
 * <html class="no3d"> shows the copy and search boxes without the capsule.
 */
import { suggestNames, isAbort } from '../services/catalogService.js';
import { normalizeText } from '../../shared/core/normalize.js';
import { el, renderInto, $ } from '../ui/dom.js';
import { SEARCH, SUGGEST, MESSAGES, EXAMPLE_QUERIES } from '../../shared/config.js';
import { capsuleHalf, createPillField } from './landingPills.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- every visit and every refresh starts with the opening ---------- */

// The opening skips itself when the page starts part-way down (see "no opening, just the end state"
// below). Browsers put a refreshed page back where the visitor left it, and an address ending in
// #find (from the "Search medicines" button) jumps to the closing search: either way a refresh landed
// past the opening. So this page is never scrolled back on a refresh, and its in-page links jump
// without writing #find or #top into the address.
// GSAP's ScrollTrigger puts back the setting it found when it loaded after each of its refreshes, so it
// is told through its own call; the plain setting covers the page without the 3D libraries.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.ScrollTrigger?.clearScrollMemory('manual');
if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
// The setting above only applies from the next refresh: a tab opened before it (or restored by the
// browser) is still put back down the page once. So the page also starts at the top itself.
if (scrollY) scrollTo(0, 0);
document.querySelectorAll('nav a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    const target = document.getElementById(link.getAttribute('href').slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView();
  });
});

/* ---------- search ---------- */

const SEARCH_PAGE = 'search.html';
const TYPE_LABEL = Object.freeze({ brand: 'Branded', generic: 'Jan Aushadhi generic', ingredient: 'Active salt' });
const searchUrl = (text) => `${SEARCH_PAGE}?q=${encodeURIComponent(text.trim())}`;

/** Wires one search box (form, suggestion list, live status, "Try" row) inside `box`. */
function mountSearch(box, { onFocus } = {}) {
  const form = $('form', box);
  const input = $('input', box);
  const list = $('.results', box);
  const status = $('[aria-live]', box);
  let timer;
  let seq = 0;

  const close = () => {
    list.hidden = true;
  };
  const show = (...items) => {
    renderInto(list, items);
    // Near the bottom of the screen (the hero box), the list opens upwards so it stays in view.
    const below = innerHeight - form.getBoundingClientRect().bottom;
    box.classList.toggle('up', below < 280 && form.getBoundingClientRect().top > below);
    list.hidden = false;
  };
  const info = (text) => el('li', {}, el('span', { class: 'info' }, text));
  const allResults = (q) => el('li', {}, el('a', { href: searchUrl(q), class: 'all' }, `See all results for “${q}”`));

  async function suggestFor(raw) {
    const q = raw.trim();
    const mine = ++seq;
    if (normalizeText(q).length < SEARCH.minChars) {
      close();
      status.textContent = '';
      return;
    }
    try {
      const suggestions = await suggestNames(q);
      if (mine !== seq) return;
      if (suggestions.length === 0) {
        show(info(`No suggestions for “${q}”. Press Search to look it up anyway.`));
        status.textContent = 'No suggestions.';
        return;
      }
      show(
        suggestions.map((s) => {
          const value = s.value ?? s.label;
          return el('li', {}, el('a', { href: searchUrl(value) }, el('b', {}, s.label), el('em', {}, TYPE_LABEL[s.type] ?? '')));
        }),
        allResults(q),
      );
      status.textContent = `${suggestions.length} ${suggestions.length === 1 ? 'suggestion' : 'suggestions'}.`;
    } catch (error) {
      if (isAbort(error) || mine !== seq) return;
      show(info(error.message));
      status.textContent = error.message;
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => suggestFor(input.value), SUGGEST.debounceMs);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(timer);
    const q = input.value.trim();
    if (normalizeText(q).length < SEARCH.minChars) {
      show(info(MESSAGES.TOO_SHORT));
      status.textContent = MESSAGES.TOO_SHORT;
      input.focus();
      return;
    }
    window.location.assign(searchUrl(q));
  });

  renderInto(
    $('.try', box),
    'Try',
    EXAMPLE_QUERIES.slice(0, 3).map((q) =>
      el('button', {
        type: 'button',
        onClick: () => {
          input.value = q;
          input.focus();
          suggestFor(q);
        },
      }, q),
    ),
  );

  document.addEventListener('click', (event) => {
    if (!box.contains(event.target)) close();
  });
  if (onFocus) box.addEventListener('focusin', () => onFocus(box));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !list.hidden) {
      close();
      input.focus();
    }
  });
}

// Set by the 3D scene once it runs: finishes the opening quickly.
let hurryIntro = () => {};

mountSearch($('.hero .search'), { onFocus: () => hurryIntro() });
// The closing box fades in at the end of the scroll. Tabbing into it early jumps there, so
// keyboard users never type into a box they cannot see. The jump waits a frame: the browser's
// own scroll-to-focused-element runs after focusin.
mountSearch($('.finale .search'), {
  onFocus: (box) => {
    if (Number(getComputedStyle(box).opacity) < 0.5) requestAnimationFrame(() => scrollTo(0, document.documentElement.scrollHeight));
  },
});

/* ---------- 3D capsule ---------- */

const { THREE, gsap, ScrollTrigger } = window;
let renderer = null;
try {
  if (!THREE || !gsap || !ScrollTrigger) throw new Error('3D libraries not loaded');
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch {
  document.documentElement.classList.add('no3d');
}

if (renderer) mountCapsule(renderer);

function mountCapsule(renderer) {
  gsap.registerPlugin(ScrollTrigger);
  const host = document.getElementById('stage');
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const CAM_Z = 9;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, CAM_Z);
  // Distant pills sink into the background (fog takes the opening's colour); the hero capsule
  // (about 9 away) stays clear.
  scene.fog = new THREE.Fog(0x08191d, 12, 26);

  // Studio environment for glossy reflections (no external HDR): softboxes in a room whose
  // walls are dark for the dark look and grey for the light one, so pills on a light ground
  // pick up light reflections.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = (walls) => {
    const envS = new THREE.Scene();
    envS.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: walls, side: THREE.BackSide })));
    const softbox = (w, h, x, y, z, i, col = 0xffffff) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      envS.add(m);
    };
    softbox(10, 3, 0, 8, 4, 5);
    softbox(3, 8, -9, 1, 3, 2.5);
    softbox(2, 8, 9, 0, -3, 2.2, 0xffd2c8);
    softbox(8, 2, 0, -7, 5, 0.5);
    return pmrem.fromScene(envS, 0.04).texture;
  };
  const LOOK = {
    dark: { env: studio(0x10141a), fog: new THREE.Color(0x08191d) },
    light: { env: studio(0x6f7c88), fog: new THREE.Color(0xedf1f4) },
  };
  const root = document.documentElement;
  let look = '';
  // Follows the site's light/dark theme (the sun/moon button, js/ui/themeToggle.js).
  const applyLook = () => {
    const want = root.dataset.opening === 'light' ? 'light' : 'dark';
    if (want === look) return;
    look = want;
    scene.environment = LOOK[want].env;
    scene.fog.color.copy(LOOK[want].fog);
  };
  applyLook();

  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc6bc, 1.5);
  rim.position.set(-4, -1, -3);
  scene.add(rim);

  // The hero capsule: two halves, so it can open at the end of the scroll. Transparent only so
  // it can fade in with the opening; at full opacity it draws as before.
  const capMat = new THREE.MeshPhysicalMaterial({ color: 0xff4b3a, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide, transparent: true });
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xf2ede4, roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.18, side: THREE.DoubleSide, transparent: true });
  const capG = capsuleHalf(THREE, 0.52, 1.0);
  capG.translate(0, -0.2, 0);
  const bodyG = capsuleHalf(THREE, 0.5, 1.05);
  bodyG.rotateX(Math.PI);
  bodyG.translate(0, 0.2, 0);
  const cap = new THREE.Mesh(capG, capMat);
  const body = new THREE.Mesh(bodyG, bodyMat);
  const capsule = new THREE.Group();
  capsule.add(cap, body);
  scene.add(capsule);
  const core = new THREE.PointLight(0xffd8c4, 0, 6, 1.6);
  capsule.add(core);

  // The pale pills of the opening scene. The hero capsule starts at CROWD_SPOT among them.
  const CROWD_SPOT = { u: 0.5, v: 0.36, z: -2.2 };
  const field = createPillField(THREE, { keepClear: CROWD_SPOT });
  scene.add(field.group);

  // Soft contact shadow.
  const tex = (stops) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    stops.forEach((s) => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  };
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: tex([[0, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }),
  );
  scene.add(shadow);

  // Particle burst from inside the capsule.
  const N = 220;
  const pPos = new Float32Array(N * 3);
  const dirs = [];
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    dirs.push([s * Math.cos(a) * (0.6 + Math.random()), u * (0.35 + Math.random() * 0.5), s * Math.sin(a) * (0.6 + Math.random())]);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.085,
    map: tex([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,220,205,.55)'], [1, 'rgba(255,200,180,0)']]),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
  const sparks = new THREE.Points(pGeo, pMat);
  scene.add(sparks);

  // ---------- the single scroll-driven state ----------
  const F = reduce ? 0.2 : Math.PI; // one flip
  const rx0 = 0.35;
  const X0 = 0.12;
  // At the top of the page the capsule rests beside the hero search box (home = 1); scrolling
  // hands it to the story below. `crowd` fades the pale pills out as the hero leaves.
  const S = { x: X0, y: 0, my: 0, rx: rx0, ry: -0.45, rz: -0.75, scale: 1, open: 0, burst: 0, float: 1, fin: 0, home: 1, crowd: 1 };
  let halfW = 4;
  let halfH = 2.4;
  let narrow = false;

  const tl = gsap.timeline({
    defaults: { ease: 'sine.inOut' },
    scrollTrigger: { trigger: document.documentElement, start: 0, end: () => ScrollTrigger.maxScroll(window), scrub: reduce ? true : 0.8, invalidateOnRefresh: true },
  });
  // Positions are in vh of scroll: hero 0–100, scenes 140vh each, finale 300vh → 720 total.
  // Each scene's copy is centred on screen at scroll 120 / 260 / 400. The capsule waits on the
  // side opposite the copy and changes sides at 190 and 330: the moment one panel has left
  // and the next has not arrived, so it never passes over the words.
  // Position and flip share one ease, so the turn and the travel read as one motion.
  const travel = (t0, dur, x, yArc, rxTo, ry, rz) => {
    tl.to(S, { x, rx: rxTo, ry, rz, duration: dur, ease: 'power2.inOut' }, t0)
      .to(S, { y: yArc, duration: dur / 2, ease: 'sine.out' }, t0)
      .to(S, { y: 0, duration: dur / 2, ease: 'sine.in' }, t0 + dur / 2);
  };
  // autoAlpha: once faded, the hero search box is hidden from clicks and Tab as well.
  tl.to('.hero-copy', { autoAlpha: 0, y: -30, duration: 60, ease: 'none' }, 0)
    .to(S, { my: 1, duration: 100 }, 0)
    .to(S, { home: 0, duration: 100, ease: 'power2.inOut' }, 0)
    .to(S, { crowd: 0, duration: 80, ease: 'none' }, 0);
  travel(0, 110, 0.55, 0.2, rx0 + F, 0.3, -0.35); // centre → right (copy on the left), flip
  tl.to(S, { ry: 0.45, rz: -0.25, duration: 30 }, 110); // gentle drift while the copy is read
  travel(140, 100, -0.55, -0.15, rx0 + 2 * F, -0.35, 0.5); // right → left (copy on the right), flip
  tl.to(S, { ry: -0.5, rz: 0.6, duration: 40 }, 240);
  travel(280, 100, 0.55, 0.15, rx0 + 3 * F, 0.35, -0.45); // left → right (copy on the left), flip
  tl.to(S, { ry: 0.5, rz: -0.35, duration: 50 }, 380);
  // Settle into the finale: center, horizontal, slower float.
  tl.to(S, { x: 0, duration: 110, ease: 'power3.inOut' }, 430)
    .to(S, { y: 0, my: 0, scale: 1.12, float: 0.2, fin: 1, duration: 110, ease: 'power2.inOut' }, 430)
    .to(S, { rx: reduce ? 0.15 : 4 * Math.PI + 0.15, ry: -0.2, rz: Math.PI / 2, duration: 110, ease: 'power3.out' }, 430)
    // The pop.
    .to(S, { open: 1, duration: 80, ease: 'power3.inOut' }, 560)
    .to(S, { burst: 1, duration: 130, ease: 'power2.out' }, 572)
    .fromTo('.msg', { opacity: 0, scale: 0.45, filter: 'blur(10px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 70, ease: 'power3.out' }, 596)
    .fromTo('.finale .search', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 50, ease: 'power2.out' }, 640)
    .fromTo('.disc', { opacity: 0 }, { opacity: 1, duration: 40 }, 660)
    .to({}, { duration: 1 }, 719);

  // ---------- where the capsule rests at the top of the page ----------
  const heroForm = $('.hero .search form');
  const heroTitle = $('.hero h1');
  const heroLede = $('.hero .lede');
  const home = { x: 0, y: 0, scale: 1 };
  const NAV_H = 80;
  // Layout position, ignoring the transforms the opening and the scroll apply.
  const pageBox = (node) => {
    let x = 0;
    let y = 0;
    for (let n = node; n; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    return { x, y, w: node.offsetWidth, h: node.offsetHeight };
  };
  const baseScale = () => (narrow ? Math.min(0.5, halfW / 2.2) : Math.min(0.82, halfW / 4.4));

  // Beside the search box when there is room on its right (it points down at it); otherwise
  // in the open space above the headline, shrunk if that space is short.
  function placeHome() {
    const unit = innerHeight / (2 * halfH); // screen px per world unit at the capsule's depth
    const reach = 1.05 * baseScale() * unit; // about half the tilted capsule's size on screen
    const f = pageBox(heroForm);
    const lede = pageBox(heroLede);
    // Clear of the search box and of the paragraph above it (its lines can run wider).
    const left = Math.max(f.x + f.w, lede.x + Math.min(lede.w, heroLede.scrollWidth)) + 40;
    let px;
    let py;
    home.scale = 1;
    if (innerWidth - left > 2 * reach + 24) {
      px = Math.min(left + reach, innerWidth - reach - 24);
      py = f.y + f.h / 2 - reach * 0.45;
    } else {
      const room = pageBox(heroTitle).y - NAV_H - 12;
      home.scale = Math.max(0.45, Math.min(1, room / (2 * reach)));
      px = innerWidth * 0.68;
      py = NAV_H + room / 2;
    }
    const xAmp = narrow ? 0.2 : 0.8;
    home.x = (px / innerWidth * 2 - 1) * halfW - X0 * halfW * xAmp;
    home.y = -(py / innerHeight * 2 - 1) * halfH;
  }

  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * CAM_Z;
    halfW = halfH * camera.aspect;
    narrow = w < 760;
    field.setActive(w >= 1100 ? 16 : w >= 760 ? 12 : 9);
    placeHome();
  }
  addEventListener('resize', resize);
  resize();
  document.fonts?.ready.then(resize);

  // ---------- the opening ----------
  // sel: the hero capsule leaves the crowd for the centre. zoom: the view moves in on it.
  // spin: one full turn. land: it settles into its resting pose beside the search box.
  const I = { appear: 0, disperse: 0, sel: 0, zoom: 0, spin: 0, land: 0 };
  const FOCUS = { x: 0, y: 0.15 };
  const ZOOM_IN = 3; // world units the camera moves forward
  const intro = gsap.timeline({ paused: true });
  const finishNow = () => {
    Object.assign(I, { appear: 1, disperse: 1, sel: 1, zoom: 0, spin: 1, land: 1 });
    field.pills.forEach((p) => {
      p.appear = 1;
    });
  };
  document.documentElement.classList.add('intro-run');

  if (reduce || scrollY > 40) {
    // Reduced motion, or the visitor came back part-way down: no opening, just the end state.
    finishNow();
    gsap.set('.intro-in', { opacity: 1 });
  } else {
    intro
      .to(field.pills, { appear: 1, duration: 1.3, ease: 'power2.out', stagger: { each: 0.05, from: 'random' } }, 0)
      .to(I, { appear: 1, duration: 1.1, ease: 'power3.out' }, 0.3)
      .to(I, { disperse: 1, duration: 2, ease: 'power2.inOut' }, 1.2)
      .to(I, { sel: 1, duration: 1.5, ease: 'power3.inOut' }, 1.25)
      .to(I, { zoom: 1, duration: 1.5, ease: 'power2.inOut' }, 1.25)
      .to(I, { spin: 1, duration: 1.3, ease: 'power2.inOut' }, 2.3)
      .to(I, { land: 1, duration: 1.3, ease: 'power3.inOut' }, 3.25)
      .to(I, { zoom: 0, duration: 1.3, ease: 'power3.inOut' }, 3.25)
      // The headline and search rise into place, as if the page had scrolled to them.
      .fromTo(
        '.intro-in',
        { opacity: 0, y: 70, filter: 'blur(8px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.1, ease: 'power3.out', stagger: 0.09, clearProps: 'filter,transform' },
        3.45,
      );
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll'];
    const stopListening = () => events.forEach((e) => removeEventListener(e, hurryIntro));
    hurryIntro = () => {
      // Already past the hero (a link to #find, a restored scroll): skip straight to the end.
      if (scrollY > innerHeight / 2) intro.progress(1);
      else if (intro.progress() < 1) intro.timeScale(5);
      stopListening();
    };
    events.forEach((e) => addEventListener(e, hurryIntro, { passive: true }));
    intro.eventCallback('onComplete', stopListening);
    requestAnimationFrame(() => intro.play());
  }

  const lerp = (a, b, k) => a + (b - a) * k;
  const clock = new THREE.Clock();
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  function frame() {
    applyLook();
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const fl = reduce ? 0 : S.float;
    // Smaller than the type, and far enough to the side opposite the copy that they never meet.
    const sc = baseScale() * S.scale * lerp(1, home.scale, S.home);
    const xAmp = narrow ? 0.2 : 0.8;

    // Where the scroll story puts the capsule (beside the hero search box at the top).
    const sx = S.x * halfW * xAmp + home.x * S.home;
    const sy = S.y + Math.sin(t * 1.1) * 0.07 * fl + (narrow ? S.my * halfH * 0.3 : 0) + home.y * S.home;
    // On phones the capsule ends vertical so the halves split up/down.
    const srx = S.rx + Math.sin(t * 0.7) * 0.05 * fl;
    const sry = S.ry + Math.sin(t * 0.5) * 0.06 * fl;
    const srz = S.rz - (narrow ? S.fin * Math.PI / 2 : 0);

    // The opening blends from the crowd, to the centre, to that pose. When it is over
    // (sel = land = 1, zoom = 0, spin = 1: a whole turn) only the scroll pose remains.
    const reachAt = (CAM_Z - CROWD_SPOT.z) * Math.tan(THREE.MathUtils.degToRad(15));
    const cu = narrow ? 0.3 : CROWD_SPOT.u;
    const cv = narrow ? 0.5 : CROWD_SPOT.v;
    const cx = cu * reachAt * camera.aspect + Math.sin(t * 0.6) * 0.15;
    const cy = cv * reachAt + Math.sin(t * 0.9) * 0.1;
    const fx = lerp(cx, FOCUS.x, I.sel);
    const fy = lerp(cy, FOCUS.y, I.sel);
    const fz = lerp(CROWD_SPOT.z, 0, I.sel);
    capsule.position.set(lerp(fx, sx, I.land), lerp(fy, sy, I.land), lerp(fz, 0, I.land));
    const frx = lerp(0.9 + Math.sin(t * 0.5) * 0.25, 0.3, I.sel);
    const fry = lerp(-1 + t * 0.35, -0.4, I.sel);
    const frz = lerp(0.5, -0.55, I.sel);
    capsule.rotation.set(
      lerp(frx, srx, I.land) + Math.sin(I.spin * Math.PI) * 0.45,
      lerp(fry, sry, I.land) + I.spin * Math.PI * 2,
      lerp(frz, srz, I.land),
    );
    capsule.scale.setScalar(sc * lerp(lerp(0.55, 0.92, I.sel), 1, I.land) * (0.6 + 0.4 * I.appear));
    capMat.opacity = bodyMat.opacity = Math.min(1, I.appear * 3);
    camera.position.set(FOCUS.x * I.zoom, FOCUS.y * I.zoom, CAM_Z - ZOOM_IN * I.zoom);
    rim.intensity = 1.5 + Math.sin(I.sel * Math.PI) * 1.2; // a brief glint as it takes focus

    // On phones the copy spans the screen, so the other pills leave entirely.
    field.update(dt, { disperse: I.disperse, crowd: S.crowd, motion: !reduce, aspect: camera.aspect, rest: narrow ? 0 : 0.3 });

    // Open: halves slide a short way apart, staying behind the closing line and search box.
    const sep = S.open * (narrow ? 1.15 : 0.95);
    cap.position.y = sep;
    body.position.y = -sep;
    cap.rotation.x = S.open * 0.18;
    body.rotation.x = -S.open * 0.18;
    core.intensity = Math.sin(Math.min(S.open, 1) * Math.PI) * 14 + S.open * 3;

    // Particles.
    const k = easeOut(S.burst);
    const spread = (narrow ? 1.3 : 2.4) * sc;
    for (let i = 0; i < N; i++) {
      const d = dirs[i];
      pPos[i * 3] = d[0] * k * spread;
      pPos[i * 3 + 1] = d[1] * k * spread + Math.sin(t + i) * 0.03 * k;
      pPos[i * 3 + 2] = d[2] * k * spread * 0.6;
    }
    pGeo.attributes.position.needsUpdate = true;
    sparks.position.copy(capsule.position);
    pMat.opacity = S.burst < 0.35 ? S.burst / 0.35 : Math.max(0.22, 1 - (S.burst - 0.35) * 1.2);

    // Shadow follows the capsule, appears as it lands, fades when it lifts or opens.
    const widthNow = (1.1 + Math.abs(Math.sin(capsule.rotation.z)) * 1.7) * sc;
    shadow.position.set(capsule.position.x, capsule.position.y - 1.45 * sc - 0.15, -0.6);
    shadow.scale.set(widthNow * 1.2, 0.32 * sc, 1);
    shadow.material.opacity = (1 - S.open * 0.8) * (0.85 - Math.sin(t * 1.1) * 0.1 * fl) * I.land;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();
}
