/**
 * Vercel serverless entry. vercel.json rewrites /api/* here; Vercel serves the
 * static pages itself. DATABASE_URL is set in the Vercel project settings.
 */
import { createApp } from '../server/app.js';
import { createDbFromEnv } from '../db/connection/db.js';

// One small pool per function instance; use Supabase's transaction pooler URL.
const db = createDbFromEnv(process.env, { max: 1 });

// Vercel sits in front of the function, so the client IP comes from X-Forwarded-For.
const app = createApp({ db, trustProxy: 1 });
app.locals.warmUp(); // load the source status as the instance starts, ahead of its first request
export default app;
