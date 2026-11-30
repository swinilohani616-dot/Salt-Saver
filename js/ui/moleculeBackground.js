/**
 * The site-wide molecule background: skeletal formulas of common medicines, drawn on one fixed
 * canvas behind every page (js/background.js mounts it). Atoms float a little, so bonds shift;
 * soft glows travel along bonds; now and then a molecule rearranges into another; and the
 * drawing moves slower than the page as you scroll (parallax).
 *
 * Decorative only: aria-hidden, never takes clicks, about 30 frames a second, paused with the
 * tab, nothing drawn in high contrast or print. With reduced motion it is drawn still, without
 * parallax, and redrawn only when the page changes size, theme or scroll position.
 *
 * On the front page the first molecule is the opening's paracetamol, in the same place as the
 * still drawing (css/molecule.svg) it takes over from; the others fade in once you scroll.
 * quiet: true (search and basket pages): fewer, smaller, dimmer and slower, with no morphing.
 *
 * Colours come from CSS variables (css/background.css: --mol-ink-1…3, --mol-alpha, --mol-glow,
 * --mol-glow-alpha), so the light and dark themes are set in one place. When the theme changes
 * (the sun/moon button), the drawing blends to the new colours over 0.6 s, without a reload.
 */
import { MOLECULES, morphSources, wrapOffset, moleculeExtent } from '../core/molecules.js';

// The dark theme's values, used if the CSS variables cannot be read.
const DARK = { inks: [[160, 225, 212], [160, 225, 212], [160, 225, 212]], alpha: 0.1, glow: [178, 244, 228], glowAlpha: 0.42 };
const THEME_BLEND_MS = 600;
const FRAME_MS = 33;
const MORPH_EVERY = 16; // seconds between rearrangements
const MORPH_TIME = 3.5;
const HOP_TIME = 0.9; // a glow's time along one bond
const SVG_UNITS = 260 / 70; // css/molecule.svg: viewBox width in bond lengths

// Where molecules sit. y: screens from the top of the page, before parallax; ry: screen height
// fraction when motion is reduced (no parallax); depth: share of the scroll they follow.
const FULL = {
  tile: 1.71,
  slots: [
    { mol: 0, hero: true, size: 1, depth: 0.12, alpha: 1 },
    { mol: 1, x: 0.15, y: 1.15, ry: 0.74, size: 0.55, depth: 0.26, alpha: 0.55 },
    { mol: 3, x: 0.8, y: 1.72, ry: 0.3, size: 0.5, depth: 0.26, alpha: 0.5 },
    { mol: 2, x: 0.42, y: 2.29, ry: 0.86, size: 0.5, depth: 0.26, alpha: 0.48 },
  ],
};
const QUIET = {
  tile: 1.74,
  slots: [
    { mol: 0, x: 0.86, y: 0.32, ry: 0.32, size: 0.45, depth: 0.15, alpha: 0.65 },
    { mol: 2, x: 0.1, y: 0.9, ry: 0.78, size: 0.4, depth: 0.15, alpha: 0.55 },
    { mol: 3, x: 0.8, y: 1.48, ry: 0.9, size: 0.42, depth: 0.15, alpha: 0.55 },
  ],
};

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, a).toFixed(3)})`;

/** Bond lookups that do not change: neighbours, and the ring (if any) each bond belongs to. */
function prepare(m) {
  const near = m.atoms.map(() => []);
  for (const [i, j] of m.bonds) {
    near[i].push(j);
    near[j].push(i);
  }
  const ringOf = new Map();
  m.rings.forEach((ring, r) => ring.forEach((i, k) => {
    const j = ring[(k + 1) % ring.length];
    ringOf.set(`${i}-${j}`, r);
    ringOf.set(`${j}-${i}`, r);
  }));
  return { near, ringOf };
}
const PREP = new Map(MOLECULES.map((m) => [m, prepare(m)]));

/** The molecule colours the page's CSS asks for now. */
function readTheme(root) {
  const style = getComputedStyle(root);
  const rgb = (name, fallback) => {
    const v = style.getPropertyValue(name).trim().split(/\s+/).map(Number);
    return v.length === 3 && v.every(Number.isFinite) ? v : fallback;
  };
  const num = (name, fallback) => {
    const v = parseFloat(style.getPropertyValue(name));
    return Number.isFinite(v) ? v : fallback;
  };
  return {
    inks: [1, 2, 3].map((k) => rgb(`--mol-ink-${k}`, DARK.inks[k - 1])),
    alpha: num('--mol-alpha', DARK.alpha),
    glow: rgb('--mol-glow', DARK.glow),
    glowAlpha: num('--mol-glow-alpha', DARK.glowAlpha),
  };
}

/** Part way from one theme's colours to another's (k = 0…1). */
function blendTheme(a, b, k) {
  if (k >= 1) return b;
  return {
    inks: a.inks.map((c, i) => mix(c, b.inks[i], k)),
    alpha: a.alpha + (b.alpha - a.alpha) * k,
    glow: mix(a.glow, b.glow, k),
    glowAlpha: a.glowAlpha + (b.glowAlpha - a.glowAlpha) * k,
  };
}

export function mountMoleculeBackground({ quiet = false } = {}) {
  const root = document.documentElement;
  const reduceQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'mol-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  document.body.prepend(canvas);

  const plan = quiet ? QUIET : FULL;
  const speed = quiet ? 0.6 : 1;
  // Each molecule takes one of the theme's three stroke tints, in turn.
  const instances = plan.slots.map((slot, i) => ({ slot, mol: MOLECULES[slot.mol], morph: null, phase: 0.7 + i * 2.1, turn: (i % 2 ? 1 : -1) * 0.05, ink: i % 3 }));
  const settled = readTheme(root);
  let theme = { from: settled, to: settled, t0: 0 };
  const themeAt = (now) => blendTheme(theme.from, theme.to, ease(clamp01((now - theme.t0) / THEME_BLEND_MS)));
  let W = 0;
  let H = 0;
  let narrow = false;
  let baseUnit = 1;
  let hero = { x: 0, y: 0 };
  let reduce = reduceQuery.matches;
  let pulses = [];
  let nextPulse = 2;
  let nextMorph = 10;
  let morphTurn = 0;
  let started = false;

  function layout() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth;
    H = innerHeight;
    narrow = W < 760;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Matches .molecule in css/landing.css, so the animated drawing takes over in place.
    const boxW = narrow ? 0.46 * W : Math.min(0.4 * W, 560);
    const boxH = (boxW * 400) / 260;
    const left = W - (narrow ? 0.06 : 0.07) * W - boxW;
    const top = (narrow ? 0.18 : 0.02) * H;
    baseUnit = boxW / SVG_UNITS;
    // Paracetamol's centre sits at (0.578, 0.506) of the still drawing's box.
    hero = { x: left + 0.578 * boxW, y: top + 0.506 * boxH };
  }

  /** Screen position, size, turn and strength of one molecule this frame, or null if off screen. */
  function place(inst, t, scroll) {
    const { slot } = inst;
    const u = baseUnit * slot.size * (quiet && narrow ? 1.3 : 1);
    const e = moleculeExtent(inst.morph ? inst.morph.to : inst.mol);
    const half = ((e.maxY - e.minY) / 2 + 0.6) * u;
    let cy;
    if (slot.hero) cy = reduce ? hero.y : wrapOffset(hero.y - scroll * slot.depth, half, H + 2 * half + H);
    else cy = reduce ? slot.ry * H : wrapOffset(slot.y * H - scroll * slot.depth, half, plan.tile * H);
    if (cy < -half || cy > H + half) return null;
    // On the front page only the opening's molecule shows at first; the rest fade in on scroll,
    // and the opening's own molecule steps back to 60% once the opening has gone.
    const past = clamp01(scroll / H);
    const reveal = quiet ? 1 : slot.hero ? 1 - 0.4 * past : clamp01((scroll / H - 0.25) / 0.5);
    if (reveal <= 0) return null;
    const drift = reduce ? 0 : 1;
    return {
      x: (slot.hero ? hero.x : slot.x * W) + Math.sin(t * 0.07 + inst.phase) * 0.1 * u * drift,
      y: cy + Math.cos(t * 0.06 + inst.phase) * 0.08 * u * drift,
      u,
      rot: inst.turn + Math.sin(t * 0.05 + inst.phase) * 0.06 * drift,
      alpha: slot.alpha * reveal * (quiet ? 0.7 : 1),
    };
  }

  /** Screen points of a molecule's atoms, with each atom floating a little. */
  function points(m, p, t) {
    const cos = Math.cos(p.rot);
    const sin = Math.sin(p.rot);
    const amp = reduce ? 0 : quiet ? 0.025 : 0.035;
    return m.atoms.map((a, i) => {
      const x = a.x + Math.sin(t * 0.6 + i * 1.7) * amp;
      const y = a.y + Math.cos(t * 0.5 + i * 2.3) * amp;
      return [p.x + (x * cos - y * sin) * p.u, p.y + (x * sin + y * cos) * p.u];
    });
  }

  function drawMolecule(m, pts, u, colour, strength, alpha, labelAlpha = alpha) {
    if (alpha <= 0.001) return;
    const { ringOf } = PREP.get(m);
    const gap = 0.3 * u;
    ctx.lineWidth = Math.max(1, 0.031 * u);
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(colour, strength * alpha);
    ctx.beginPath();
    for (const [i, j, order] of m.bonds) {
      let [x1, y1] = pts[i];
      let [x2, y2] = pts[j];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      if (m.atoms[i].label) [x1, y1] = [x1 + ux * gap, y1 + uy * gap];
      if (m.atoms[j].label) [x2, y2] = [x2 - ux * gap, y2 - uy * gap];
      const ring = ringOf.get(`${i}-${j}`);
      if (order === 2 && ring === undefined) {
        // C=O, C=N: two lines either side of the bond.
        const ox = -uy * 0.06 * u;
        const oy = ux * 0.06 * u;
        ctx.moveTo(x1 + ox, y1 + oy);
        ctx.lineTo(x2 + ox, y2 + oy);
        ctx.moveTo(x1 - ox, y1 - oy);
        ctx.lineTo(x2 - ox, y2 - oy);
      } else {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        if (order === 2) {
          // Ring double bond: a shorter line inside the ring, as in css/molecule.svg.
          const ringPts = m.rings[ring].map((k) => pts[k]);
          const cx = ringPts.reduce((s, q) => s + q[0], 0) / ringPts.length;
          const cy = ringPts.reduce((s, q) => s + q[1], 0) / ringPts.length;
          ctx.moveTo(cx + (pts[i][0] - cx) * 0.78, cy + (pts[i][1] - cy) * 0.78);
          ctx.lineTo(cx + (pts[j][0] - cx) * 0.78, cy + (pts[j][1] - cy) * 0.78);
        }
      }
    }
    ctx.stroke();
    if (labelAlpha <= 0.001) return;
    ctx.fillStyle = rgba(colour, strength * labelAlpha);
    ctx.font = `500 ${Math.max(9, 0.314 * u).toFixed(1)}px "IBM Plex Sans", Helvetica, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    m.atoms.forEach((a, i) => {
      if (a.label) ctx.fillText(a.label, pts[i][0], pts[i][1]);
    });
  }

  /** A glow that walks 3–5 bonds of one molecule. */
  function spawnPulse(t, visible) {
    const choices = visible.filter(({ inst }) => !inst.morph && !pulses.some((p) => p.inst === inst));
    if (!choices.length) return;
    const { inst } = choices[Math.floor(Math.random() * choices.length)];
    const { near } = PREP.get(inst.mol);
    let at = Math.floor(Math.random() * inst.mol.atoms.length);
    const path = [at];
    const hops = 3 + Math.floor(Math.random() * 3);
    for (let k = 0; k < hops; k++) {
      const back = path[path.length - 2];
      const options = near[at].filter((n) => n !== back);
      const pool = options.length ? options : near[at];
      if (!pool.length) break;
      at = pool[Math.floor(Math.random() * pool.length)];
      path.push(at);
    }
    if (path.length > 1) pulses.push({ inst, mol: inst.mol, path, t0: t });
  }

  function drawPulse(pulse, pts, u, colour, strength, alpha, t) {
    const e = (t - pulse.t0) / (HOP_TIME / speed);
    const last = pulse.path.length - 1;
    if (e >= last) return false;
    const hop = Math.floor(e);
    const f = ease(e - hop);
    const [ax, ay] = pts[pulse.path[hop]];
    const [bx, by] = pts[pulse.path[hop + 1]];
    const env = Math.min(1, e / 0.4, (last - e) / 0.4);
    const x = ax + (bx - ax) * f;
    const y = ay + (by - ay) * f;
    ctx.strokeStyle = rgba(colour, ((0.16 * strength) / DARK.glowAlpha) * env * alpha);
    ctx.lineWidth = Math.max(1, 0.04 * u);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(x, y);
    ctx.stroke();
    const r = 0.32 * u;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(colour, strength * env * alpha));
    g.addColorStop(1, rgba(colour, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }

  function startMorph(t, visible) {
    const choices = visible.filter(({ inst }) => !inst.morph);
    if (!choices.length) return;
    const { inst } = choices[morphTurn++ % choices.length];
    const shown = new Set(visible.map(({ inst: v }) => v.mol));
    const others = MOLECULES.filter((m) => m !== inst.mol);
    const fresh = others.filter((m) => !shown.has(m));
    const pool = fresh.length ? fresh : others;
    const to = pool[Math.floor(Math.random() * pool.length)];
    inst.morph = { to, sources: morphSources(inst.mol, to), t0: t };
    pulses = pulses.filter((p) => p.inst !== inst);
  }

  function draw(now) {
    const t = (now / 1000) * speed;
    ctx.clearRect(0, 0, W, H);
    if (root.dataset.contrast === 'high') return;
    const scroll = Math.max(0, scrollY);
    const look = themeAt(now);
    const visible = [];
    for (const inst of instances) {
      const p = place(inst, t, scroll);
      if (p) visible.push({ inst, p });
    }
    if (!reduce) {
      if (t > nextPulse) {
        if (pulses.length < (quiet ? 1 : 2)) spawnPulse(t, visible);
        nextPulse = t + (quiet ? 6 + Math.random() * 3 : 2.8 + Math.random() * 1.7);
      }
      if (!quiet && t > nextMorph) {
        startMorph(t, visible);
        nextMorph = t + MORPH_EVERY;
      }
    }
    for (const { inst, p } of visible) {
      const from = points(inst.mol, p, t);
      if (inst.morph) {
        const k = ease(clamp01((t - inst.morph.t0) / MORPH_TIME));
        const target = points(inst.morph.to, p, t);
        const moving = target.map((q, i) => {
          const s = from[inst.morph.sources[i]];
          return [s[0] + (q[0] - s[0]) * k, s[1] + (q[1] - s[1]) * k];
        });
        drawMolecule(inst.mol, from, p.u, look.inks[inst.ink], look.alpha, p.alpha * (1 - k));
        drawMolecule(inst.morph.to, moving, p.u, look.inks[inst.ink], look.alpha, p.alpha * k, p.alpha * k * k);
        if (k >= 1) {
          inst.mol = inst.morph.to;
          inst.morph = null;
        }
      } else {
        drawMolecule(inst.mol, from, p.u, look.inks[inst.ink], look.alpha, p.alpha);
      }
    }
    pulses = pulses.filter((pulse) => {
      const seen = visible.find((v) => v.inst === pulse.inst);
      if (!seen || pulse.inst.mol !== pulse.mol || pulse.inst.morph) return false;
      return drawPulse(pulse, points(pulse.mol, seen.p, t), seen.p.u, look.glow, look.glowAlpha, seen.p.alpha, t);
    });
    if (!started) {
      started = true;
      canvas.classList.add('ready');
      root.classList.add('mol-live');
    }
  }

  // Motion: about 30 frames a second (the browser pauses it with the tab). Reduced motion:
  // one still frame, redrawn only when something it depends on changes.
  let raf = 0;
  let last = 0;
  let queued = false;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    if (now - last < FRAME_MS) return;
    last = now;
    draw(now);
  };
  const redraw = () => {
    if (!reduce || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      draw(0);
    });
  };
  const run = () => {
    cancelAnimationFrame(raf);
    pulses = [];
    instances.forEach((inst) => {
      inst.morph = null;
    });
    if (reduce) redraw();
    else raf = requestAnimationFrame(tick);
  };

  layout();
  addEventListener('resize', () => {
    layout();
    if (reduce) redraw();
  });
  addEventListener('scroll', redraw, { passive: true });
  // Theme switched: blend from the colours on screen now to the new ones (at once with reduced motion).
  new MutationObserver(() => {
    const now = performance.now();
    const target = readTheme(root);
    theme = { from: reduce ? target : themeAt(now), to: target, t0: now };
    redraw();
  }).observe(root, { attributes: true, attributeFilter: ['data-opening', 'data-contrast'] });
  reduceQuery.addEventListener?.('change', () => {
    reduce = reduceQuery.matches;
    run();
  });
  run();
}
