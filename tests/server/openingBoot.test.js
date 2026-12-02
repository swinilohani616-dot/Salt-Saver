/**
 * public/js/boot/openingBoot.js runs as a plain script in <head>, so it cannot import public/js/core/openingTheme.js
 * and repeats its rules. This runs the real boot script in a sandbox and checks it against the
 * tested rules, so the two copies cannot drift apart. (Node only: it reads the file from disk.)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { OPENING_KEY, pickOpeningTheme, openingFade } from '../../public/js/core/openingTheme.js';

const SOURCE = readFileSync(new URL('../../public/js/boot/openingBoot.js', import.meta.url), 'utf8');
const BLOCKED = Symbol('storage blocked');

/** Runs the boot script once; returns what it set on <html> and its scroll listener. */
function boot({ stored, prefersDark, scrollY, innerHeight }) {
  const classes = new Set();
  const props = {};
  const listeners = {};
  const root = {
    dataset: {},
    style: { setProperty: (k, v) => { props[k] = v; } },
    classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
  };
  const sandbox = {
    document: { documentElement: root },
    localStorage: {
      getItem: (k) => {
        if (stored === BLOCKED) throw new Error('blocked');
        return k === OPENING_KEY ? stored : null;
      },
    },
    matchMedia: (q) => ({ matches: q === '(prefers-color-scheme: dark)' && prefersDark }),
    innerHeight,
    scrollY,
    requestAnimationFrame: (fn) => fn(),
    addEventListener: (type, fn) => { listeners[type] = fn; },
  };
  sandbox.window = sandbox;
  vm.runInNewContext(SOURCE, sandbox);
  const read = () => ({ theme: root.dataset.opening, fade: props['--opening'], past: classes.has('past-opening') });
  return { ...read(), scrollTo(y) { sandbox.scrollY = y; listeners.scroll(); return read(); } };
}

const expected = (stored, prefersDark, scrollY, innerHeight) => {
  const fade = openingFade(scrollY, innerHeight);
  return { theme: pickOpeningTheme(stored === BLOCKED ? null : stored, prefersDark), fade: String(Math.round(fade * 1000) / 1000), past: fade < 0.5 };
};

test('the boot script uses the same storage key as the module', () => {
  assert.ok(SOURCE.includes(`'${OPENING_KEY}'`), `openingBoot.js should read '${OPENING_KEY}'`);
});

test('the boot script picks the same theme and fade as the tested rules', () => {
  const views = [[0, 800], [360, 800], [361, 800], [720, 800], [5000, 800], [-50, 800], [100, 0]];
  for (const stored of ['light', 'dark', 'purple', null, BLOCKED]) {
    for (const prefersDark of [true, false]) {
      for (const [scrollY, innerHeight] of views) {
        const got = boot({ stored, prefersDark, scrollY, innerHeight });
        const want = expected(stored, prefersDark, scrollY, innerHeight);
        const label = `stored=${String(stored === BLOCKED ? 'blocked' : stored)} dark=${prefersDark} y=${scrollY} h=${innerHeight}`;
        assert.deepEqual({ theme: got.theme, fade: got.fade, past: got.past }, want, label);
      }
    }
  }
});

test('the boot script keeps the fade and past-opening up to date on scroll', () => {
  const page = boot({ stored: 'light', prefersDark: false, scrollY: 0, innerHeight: 800 });
  assert.deepEqual(page.scrollTo(400), expected('light', false, 400, 800));
  assert.deepEqual(page.scrollTo(2400), expected('light', false, 2400, 800));
  assert.deepEqual(page.scrollTo(0), expected('light', false, 0, 800));
});
