/**
 * The search, basket and home pages must work when jsDelivr is slow or blocked (some Indian ISPs have
 * blocked it before): they used to crash on load without Bootstrap's script. Bootstrap and its icons are
 * served by SaltSaver itself, as exact copies of the published releases. Only the landing page still
 * loads Three.js and GSAP from the CDN, and it works without them (<html class="no3d">).
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createApp } from '../../server/app.js';

const PAGES = ['search.html', 'cart.html', 'home.html'];
const VENDOR = '/assets/vendor';
/** The Subresource Integrity hashes published for these releases (the pages carried them on the CDN links). */
const RELEASES = {
  [`${VENDOR}/bootstrap/bootstrap.min.css`]: 'sha384-QWTKZyjpPEjISv5WaRU9OFeRpok6YctnYmDr5pNlyT2bRjXh0JMhjY6hW+ALEwIH',
  [`${VENDOR}/bootstrap/bootstrap.bundle.min.js`]: 'sha384-YvpcrYf0tY3lHB60NNkmXc5s9fDVZLESaAA55NDzOxhy9GkcIdslK1eN7N6jIeHz',
  [`${VENDOR}/bootstrap-icons/bootstrap-icons.min.css`]: 'sha384-XGjxtQfXaH2tnPFa9x+ruJTuLE3Aa6LhHSWRr1XeTyhezb4abCG4ccI5AkVDxqC+',
};

let server;
let base;
before(async () => {
  // Static files need no database.
  server = createApp({ db: { query: async () => [] }, serveStatic: true, logger: { error: () => {} } }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => server.close(r)));

const read = (page) => readFile(new URL(`../../public/${page}`, import.meta.url), 'utf8');

test('the search, basket and home pages load nothing from jsDelivr, and their security policy no longer allows it', async () => {
  for (const page of PAGES) assert.doesNotMatch(await read(page), /cdn\.jsdelivr\.net/, page);
});

test('the security policy of those pages allows fonts from SaltSaver itself (the icon font)', async () => {
  for (const page of PAGES) {
    const policy = (await read(page)).match(/Content-Security-Policy"\s+content="([^"]+)"/)?.[1] ?? '';
    assert.match(policy, /font-src 'self'/, page);
  }
});

test('every file those pages link to is served by SaltSaver', async () => {
  for (const page of PAGES) {
    const html = await read(page);
    for (const [, ref] of html.matchAll(/(?:src|href)="([^"#?]+)[^"]*"/g)) {
      if (/^(https?:|mailto:)/.test(ref) || ref.endsWith('.html')) continue;
      assert.equal((await fetch(`${base}/${ref}`)).status, 200, `${page} links to ${ref}`);
    }
  }
});

test('the copies are exactly the published Bootstrap 5.3.3 and Bootstrap Icons 1.11.3 files', async () => {
  for (const [path, published] of Object.entries(RELEASES)) {
    const response = await fetch(`${base}${path}`);
    assert.equal(response.status, 200, path);
    const digest = `sha384-${createHash('sha384').update(Buffer.from(await response.arrayBuffer())).digest('base64')}`;
    assert.equal(digest, published, path);
  }
});

test('the icon font files named in the icons stylesheet are served', async () => {
  const css = await (await fetch(`${base}${VENDOR}/bootstrap-icons/bootstrap-icons.min.css`)).text();
  const fonts = [...css.matchAll(/url\("?(?:\.\/)?([^")?]+)/g)].map((m) => m[1]);
  assert.ok(fonts.length > 0, 'the stylesheet names its fonts');
  for (const font of fonts) assert.equal((await fetch(`${base}${VENDOR}/bootstrap-icons/${font}`)).status, 200, font);
});
