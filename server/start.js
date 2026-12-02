/**
 * Runs the site and the API locally against DATABASE_URL (Supabase): `npm start`.
 */
import http from 'node:http';
import { createApp } from './app.js';
import { createDbFromEnv, loadEnvFile, MissingDatabaseUrlError } from '../db/connection/db.js';
import { listen, listenFailure } from './listen.js';

loadEnvFile();

let db;
try {
  db = createDbFromEnv();
} catch (error) {
  console.error(error instanceof MissingDatabaseUrlError ? error.message : `Database settings are invalid: ${error.message}`);
  process.exit(1);
}

const port = Number(process.env.PORT) || 3000;
const app = createApp({ db, serveStatic: true });
let server;
try {
  server = await listen(http.createServer(app), port);
} catch (error) {
  console.error(listenFailure(error, port));
  await db.close().catch(() => {});
  process.exit(1);
}
console.log(`SaltSaver running at http://localhost:${port}`);
app.locals.warmUp(); // the first visitor does not wait for the source status

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => db.close().finally(() => process.exit(0))));
}
