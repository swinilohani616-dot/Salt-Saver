/**
 * Starting the server on a port that is already taken (an earlier `npm start` or `npm run dev:local`
 * still running in another terminal) must fail loudly. Express 5's app.listen() hands that error to its
 * callback, so the server used to print "running at http://localhost:3000" while the old one went on
 * answering the browser.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { listen } from '../../server/listen.js';

const ROOT = new URL('../../', import.meta.url);

/** Holds a port, as an earlier server would. */
async function occupyPort() {
  const blocker = http.createServer((req, res) => res.end('the earlier server'));
  await new Promise((resolve) => blocker.listen(0, resolve));
  return { port: blocker.address().port, close: () => new Promise((resolve) => blocker.close(resolve)) };
}

/** Runs a script with extra environment variables; resolves with its exit code and output. */
function run(script, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], { cwd: ROOT, env: { ...process.env, ...env } });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`${script} was still running after 20 s. Output:\n${out}`));
    }, 20_000);
    child.on('exit', (code) => {
      clearTimeout(timer);
      resolve({ code, out });
    });
  });
}

test('listen resolves once the port is really in use by this server', async () => {
  const server = await listen(http.createServer((req, res) => res.end('ok')), 0);
  const { port } = server.address();
  assert.equal(await fetch(`http://127.0.0.1:${port}/`).then((r) => r.text()), 'ok');
  await new Promise((resolve) => server.close(resolve));
});

test('listen rejects when the port is already taken, instead of reporting success', async () => {
  const taken = await occupyPort();
  try {
    await assert.rejects(listen(http.createServer(), taken.port), { code: 'EADDRINUSE' });
  } finally {
    await taken.close();
  }
});

test('npm start on a taken port stops with a clear message and never claims to be running', async () => {
  const taken = await occupyPort();
  try {
    // A database that is never reached: the server must stop before it matters.
    const { code, out } = await run('server/start.js', { PORT: String(taken.port), DATABASE_URL: 'postgres://user:pw@127.0.0.1:9/none', DATABASE_SSL: 'disable' });
    assert.equal(code, 1, out);
    assert.match(out, /already in use/);
    assert.doesNotMatch(out, /running at/);
  } finally {
    await taken.close();
  }
});

test('npm run dev:local on a taken port stops before it opens the local database', async () => {
  const taken = await occupyPort();
  const dir = await mkdtemp(path.join(tmpdir(), 'saltsaver-listen-'));
  const dataDir = path.join(dir, 'pglite');
  try {
    const { code, out } = await run('scripts/dev-local.js', { PORT: String(taken.port), PGLITE_DIR: dataDir });
    assert.equal(code, 1, out);
    assert.match(out, /already in use/);
    assert.doesNotMatch(out, /running at/);
    assert.deepEqual(await readdir(dir), [], 'the database folder of the copy already running must not be touched');
  } finally {
    await taken.close();
    await rm(dir, { recursive: true, force: true });
  }
});
