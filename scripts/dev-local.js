/**
 * Runs SaltSaver with a local PGlite database in .pglite/ instead of Supabase:
 * `npm run dev:local`. Applies migrations and imports the legacy dataset first.
 */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createPgliteDb } from '../db/connection/pgliteDb.js';
import { migrate } from '../db/migrate.js';
import { seedLegacy } from '../db/seed/seedLegacy.js';
import { loadReferenceData } from '../db/seed/reference.js';
import { createApp } from '../server/app.js';
import { listen, listenFailure } from '../server/listen.js';
import { printSeedResult } from './seedReport.js';

const SEED = 'db/seed/sample-data.json';
const port = Number(process.env.PORT) || 3000;

// The port is claimed before the database folder is opened: a second copy started by mistake stops
// here, instead of writing to the folder that the copy already running is using.
const server = http.createServer();
try {
  await listen(server, port);
} catch (error) {
  console.error(listenFailure(error, port));
  process.exit(1);
}

const db = await createPgliteDb(process.env.PGLITE_DIR || './.pglite');

const applied = await migrate(db);
if (applied.length) console.log(`Applied migrations: ${applied.join(', ')}`);
await loadReferenceData(db);
const { mtime } = await stat(SEED);
printSeedResult(await seedLegacy(db, { bytes: await readFile(SEED), fileName: SEED, downloadedAt: mtime }));

server.on('request', createApp({ db, serveStatic: true }));
console.log(`SaltSaver (local database) running at http://localhost:${port}`);
