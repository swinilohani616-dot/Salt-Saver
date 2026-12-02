/**
 * Express app: the JSON API, plus the static site when running locally.
 * On Vercel the static files are served by Vercel and only /api reaches this app.
 *
 * Every endpoint reads the local database only. Prices are labelled with their
 * source and date; nothing is presented as live.
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import { loadLegacyMedicines } from './queries/medicines.js';
import { rateLimit } from './middleware/rateLimit.js';
import { searchProducts, suggest, sourceStatus, dataCounts, ceilingsFor, ceilingsForGroups, compositionLabel } from './queries/catalog.js';
import { findAlternatives, loadProducts, CANDIDATE_SOURCE, BRAND_PRICE_SOURCE } from '../db/matching.js';
import { groupProducts } from '../public/shared/pharma/groups.js';
import { DISCLAIMER, RELEASE_CODES } from '../public/shared/pharma/match.js';
import { formulationKey } from '../public/shared/pharma/formulation.js';
import { formatStrength } from '../public/shared/pharma/strength.js';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const ROOT = path.join(REPO, 'public');

/** Only these parts of public/ are served as the website. */
const PUBLIC_FILES = ['index.html', 'home.html', 'search.html', 'cart.html', 'favicon.svg'];
const PUBLIC_DIRS = ['css', 'js', 'shared', 'assets'];
/** Also served locally for the in-browser test page (tests/client/index.html), which loads the site's code and the demo data by their place in the repository. */
const TEST_PAGE_DIRS = ['tests/client', 'public'];
const TEST_PAGE_FILES = ['db/seed/sample-data.json'];

const QUERY_RE = /^[\p{L}\p{N}\s+\-.,/%()'&]+$/u;
const ID_RE = /^\d{1,18}$/;
const STATUS_TTL_MS = 60_000;
// Requests a minute per IP to /search, /suggest and /products. The search page asks for suggestions and
// results at every typing pause, so one query typed at an ordinary speed costs about 20 requests: 60 a
// minute refused people after their third search. Many mobile users in India also share one IP through
// their carrier. 300 (5 a second) still stops a script hammering the database.
const RATE_LIMIT_PER_MINUTE = 300;
// Answers to /search and /suggest are kept for a minute (up to 500 of them), like the status: no answer is
// ever more than a minute old, whatever changed the data. Their key also includes when each source was
// last imported, so an approved import is seen as soon as the status has refreshed.
const ANSWER_TTL_MS = 60_000;
const ANSWER_CACHE_SIZE = 500;
// Browsers may reuse a search or suggestion answer for a minute (Back, a repeated query).
const BROWSER_ANSWER_CACHE = 'private, max-age=60';

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function apiError(res, status, code, message) {
  res.status(status).json({ error: { code, message } });
}

function readQuery(req) {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().replace(/\s+/g, ' ') : '';
  if (q.length < 2) throw new HttpError(400, 'QUERY_TOO_SHORT', 'Type at least 2 letters to search.');
  if (q.length > 60) throw new HttpError(400, 'QUERY_TOO_LONG', 'Search with at most 60 characters.');
  if (!QUERY_RE.test(q)) throw new HttpError(400, 'BAD_QUERY', 'Use letters, numbers, spaces and + only.');
  return q;
}

function readId(value) {
  if (typeof value !== 'string' || !ID_RE.test(value)) throw new HttpError(400, 'BAD_ID', 'That medicine id is not valid.');
  return value;
}

/** Optional ?release= code: the release type a user read from their own strip. */
function readRelease(value) {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !RELEASE_CODES.includes(value)) throw new HttpError(400, 'BAD_RELEASE', 'That release type is not valid.');
  return value;
}

/** Prices that someone other than the user vouches for: the two official lists, and packs checked by a person. */
const VERIFIED_PRICE_SOURCES = new Set([CANDIDATE_SOURCE, BRAND_PRICE_SOURCE, 'brand_review']);
/** The demo dataset fills unknown makers with this; it is not a manufacturer. */
const PLACEHOLDER_MANUFACTURERS = new Set(['sample pharma']);

const verifiedPrice = (price) => (price && price.type === 'mrp' && price.amount > 0 && VERIFIED_PRICE_SOURCES.has(price.sourceId) ? price : null);
const manufacturerOf = (p) => (p.manufacturer && !PLACEHOLDER_MANUFACTURERS.has(p.manufacturer.trim().toLowerCase()) ? p.manufacturer : null);

/** What a price comparison needs: each salt with its strength, the formulation key and the verified MRP. */
function comparisonFields(p) {
  const price = verifiedPrice(p.price);
  return {
    salts: (p.ingredients ?? []).map((i) => ({ name: i.name, strength: i.strength ? formatStrength(i.strength) : null, saltForm: i.saltForm ?? null })),
    formulationKey: formulationKey(p),
    price,
    priceStatus: price ? 'verified' : 'none',
    pack: p.pack ?? null, // known even when there is no price
    otherPacks: (p.otherPacks ?? []).map((x) => ({ label: x.packLabel, amount: x.amount, unitPrice: x.unitPrice })),
  };
}

/** Public shape of a product. Legacy demo prices are never included. */
export function productSummary(p) {
  return {
    id: String(p.id),
    name: p.name,
    productType: p.productType,
    isJanAushadhi: p.isJanAushadhi,
    jaDrugCode: p.jaDrugCode ?? null,
    manufacturer: manufacturerOf(p),
    sourceId: p.sourceId,
    verificationStatus: p.verificationStatus,
    composition: compositionLabel(
      (p.ingredients ?? []).map((i) => ({ name: i.name, value: i.strength?.value ?? null, unit: i.strength?.unit, perValue: i.strength?.perValue ?? null, perUnit: i.strength?.perUnit ?? null })),
    ) ?? p.compositionText ?? null,
    compositionText: p.compositionText ?? null,
    dosageForm: p.dosageForm ?? null,
    route: p.route ?? null,
    releaseType: p.releaseType ?? null,
    therapeuticGroup: p.therapeuticGroup ?? null,
    updatedAt: p.updatedAt ?? null,
    ...comparisonFields(p),
  };
}

/**
 * @param {{db:{query:Function}, serveStatic?:boolean, logger?:Pick<Console,'error'>, trustProxy?:boolean|number|string,
 *          rateLimitMax?:number, answerTtlMs?:number}} options  answerTtlMs: 0 turns the answer cache off
 */
export function createApp({ db, serveStatic = false, logger = console, trustProxy = false, rateLimitMax = RATE_LIMIT_PER_MINUTE, answerTtlMs = ANSWER_TTL_MS }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false); // ETags are set explicitly where they are useful
  app.set('trust proxy', trustProxy);

  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // The source status, cached. Once it is older than a minute the last value is still answered at once
  // while a fresh one loads in the background, so no visitor waits for the refresh.
  let statusCache = null;
  let statusLoading = null;
  const loadStatus = () => {
    statusLoading ??= Promise.all([sourceStatus(db), dataCounts(db)])
      .then(([sources, counts]) => {
        statusCache = { value: { sources, counts }, expires: Date.now() + STATUS_TTL_MS };
        return statusCache.value;
      })
      .finally(() => {
        statusLoading = null;
      });
    return statusLoading;
  };
  const cachedStatus = async () => {
    if (!statusCache) return loadStatus();
    if (statusCache.expires <= Date.now()) {
      loadStatus().catch((error) => logger.error('[api] status refresh failed:', error.message));
    }
    return statusCache.value;
  };
  // Loads the status ahead of the first visitor (server/start.js, api/index.js).
  app.locals.warmUp = () => cachedStatus().catch((error) => logger.error('[api] status warm-up failed:', error.message));

  // Answers to /search and /suggest, so a repeated query needs no database trip (see ANSWER_TTL_MS).
  const answers = new Map();
  const remembered = async (kind, q, compute) => {
    if (!(answerTtlMs > 0)) return compute();
    const { sources } = await cachedStatus();
    const key = [kind, q, ...sources.map((x) => `${x.id}@${x.lastSuccessAt}`)].join('\u0000');
    const hit = answers.get(key);
    if (hit && hit.expires > Date.now()) return hit.value;
    const value = await compute();
    answers.delete(key);
    answers.set(key, { value, expires: Date.now() + answerTtlMs });
    if (answers.size > ANSWER_CACHE_SIZE) answers.delete(answers.keys().next().value);
    return value;
  };
  const sourceBrief = (sources, id) => {
    const s = sources.find((x) => x.id === id);
    return s ? { id: s.id, name: s.name, lastSuccessAt: s.lastSuccessAt, asOf: s.asOf, stale: s.stale, imported: s.imported, homepageUrl: s.homepageUrl } : null;
  };

  const api = express.Router();
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  const limited = rateLimit({ max: rateLimitMax, message: 'Too many searches. Please wait a minute and try again.' });
  // /health and /medicines read the database on every call too. They have their own count, so an uptime
  // monitor never uses up a person's searches.
  const limitedOther = rateLimit({ max: rateLimitMax });

  // Wraps async handlers: HttpErrors become JSON errors; anything else is logged and becomes a 503.
  const handle = (fn) => async (req, res) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (error instanceof HttpError) {
        apiError(res, error.status, error.code, error.message);
        return;
      }
      logger.error(`[api] ${req.method} ${req.path} failed:`, error.message);
      apiError(res, 503, 'DB_UNAVAILABLE', 'Medicine data is temporarily unavailable. Please try again shortly.');
    }
  };

  api.get('/health', limitedOther, async (req, res) => {
    try {
      await db.query('select 1');
      res.json({ ok: true, database: 'up' });
    } catch (error) {
      logger.error('[api] health check failed:', error.message);
      apiError(res, 503, 'DB_UNAVAILABLE', 'The database is not reachable.');
    }
  });

  api.get('/status', handle(async (req, res) => {
    const { sources, counts } = await cachedStatus();
    res.json({
      sources,
      counts,
      officialDataImported: counts.janAushadhiProducts > 0,
      note: 'Data is imported from official files on a schedule; it is not live.',
    });
  }));

  // One answer for a brand name or a salt name: comparison groups, each with its brands and matching generics.
  api.get('/search', limited, handle(async (req, res) => {
    const q = readQuery(req);
    const body = await remembered('search', q, () => searchAnswer(q));
    res.set('Cache-Control', BROWSER_ANSWER_CACHE);
    res.json(body);
  }));

  async function searchAnswer(q) {
    const [found, { sources, counts }] = await Promise.all([searchProducts(db, q), cachedStatus()]);
    const { groups, other, notEquivalent } = groupProducts(found.products, { searchedKeys: found.matchedKeys });
    const ceilings = counts.ceilingPrices > 0 ? await ceilingsForGroups(db, groups) : new Map();
    return {
      query: q,
      matchedBy: found.matchedBy,
      correctedTo: found.correctedTo,
      // saltMatch, on each group and other product: 'only' (just the searched salts), 'combination' (other salts
      // added) or null (a name search). A combination is never presented as the salt alone.
      groups: groups.map(({ compositionKey, ...g }) => ({
        ...g,
        brands: g.brands.map(productSummary),
        generics: g.generics.map((x) => ({ product: productSummary(x.product), matches: x.matches })),
        ceilings: ceilings.get(g.key) ?? [],
      })),
      other: other.map((p) => ({ ...productSummary(p), saltMatch: p.saltMatch })),
      notEquivalent,
      unconfirmed: found.unconfirmed, // listed products that only mention the salt in their name; not shown
      truncated: found.truncated,
      disclaimer: DISCLAIMER,
      sources: { janAushadhi: sourceBrief(sources, CANDIDATE_SOURCE), brandPrices: sourceBrief(sources, BRAND_PRICE_SOURCE), nppa: sourceBrief(sources, 'nppa_ceiling_prices') },
    };
  }

  api.get('/suggest', limited, handle(async (req, res) => {
    const q = readQuery(req);
    const suggestions = await remembered('suggest', q, () => suggest(db, q));
    res.set('Cache-Control', BROWSER_ANSWER_CACHE);
    res.json({ suggestions });
  }));

  api.get('/products', limited, handle(async (req, res) => {
    const ids = String(req.query.ids ?? '').split(',').filter(Boolean);
    if (!ids.length || ids.length > 50) throw new HttpError(400, 'BAD_IDS', 'Give between 1 and 50 ids.');
    ids.forEach(readId);
    const products = await loadProducts(db, ids);
    res.json({ products: products.filter((p) => p.isActive).map(productSummary) });
  }));

  api.get('/products/:id/alternatives', limited, handle(async (req, res) => {
    const id = readId(req.params.id);
    const stripRelease = readRelease(req.query.release);
    const result = await findAlternatives(db, id, { stripRelease });
    if (!result.product || !result.product.isActive) throw new HttpError(404, 'NOT_FOUND', 'This medicine is not in the database.');
    const [ceilings, { sources }] = await Promise.all([ceilingsFor(db, result.product), cachedStatus()]);
    res.json({
      product: productSummary(result.product),
      alternatives: result.alternatives.map((a) => ({ product: productSummary(a.product), status: a.status, reasons: a.reasons })),
      notEquivalent: result.notEquivalent,
      confirmedRelease: result.confirmedRelease,
      ceilings,
      disclaimer: DISCLAIMER,
      sources: { janAushadhi: sourceBrief(sources, 'pmbi_product_list'), nppa: sourceBrief(sources, 'nppa_ceiling_prices') },
    });
  }));

  // Phase 2 compatibility: the demo dataset in its original JSON shape (illustrative prices, clearly labelled).
  api.get('/medicines', limitedOther, handle(async (req, res) => {
    const payload = await loadLegacyMedicines(db);
    const etag = `"${payload.dataVersion}"`;
    res.set({ 'Cache-Control': 'no-cache', ETag: etag });
    if (req.get('If-None-Match') === etag) {
      res.status(304).end();
      return;
    }
    res.json(payload);
  }));

  api.use((req, res) => apiError(res, 404, 'NOT_FOUND', 'Unknown API endpoint.'));
  app.use('/api', api);

  if (serveStatic) {
    for (const file of PUBLIC_FILES) {
      app.get(file === 'index.html' ? ['/', '/index.html'] : `/${file}`, (req, res) => res.sendFile(path.join(ROOT, file)));
    }
    for (const dir of PUBLIC_DIRS) {
      app.use(`/${dir}`, express.static(path.join(ROOT, dir), { dotfiles: 'ignore', fallthrough: true }));
    }
    for (const dir of TEST_PAGE_DIRS) {
      app.use(`/${dir}`, express.static(path.join(REPO, dir), { dotfiles: 'ignore', fallthrough: true }));
    }
    for (const file of TEST_PAGE_FILES) {
      app.get(`/${file}`, (req, res) => res.sendFile(path.join(REPO, file)));
    }
  }

  app.use((req, res) => res.status(404).type('text/plain').send('Not found'));

  // Errors thrown outside the handlers above (e.g. a malformed URL).
  app.use((error, req, res, next) => {
    logger.error('[app] unhandled error:', error.message);
    if (res.headersSent) return next(error);
    if (req.path.startsWith('/api')) apiError(res, 500, 'INTERNAL', 'Something went wrong.');
    else res.status(500).type('text/plain').send('Something went wrong.');
  });

  return app;
}
