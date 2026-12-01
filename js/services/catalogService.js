/**
 * Search (with comparisons), autocomplete and product look-ups through the API.
 * Only the newest search is kept: an older request still in flight is cancelled.
 *
 * Answers are remembered for a minute in this tab, so typing back to an earlier query, a "Try"
 * chip or the same suggestion again shows at once without asking the server. A minute matches
 * the server's own answer cache (server/app.js), so nothing shown is older than that.
 */
import { apiGet } from './api.js';

const REMEMBER_MS = 60_000;
const REMEMBER_MAX = 40;

function memory() {
  const entries = new Map();
  return {
    get(key) {
      const hit = entries.get(key);
      if (!hit) return undefined;
      if (Date.now() - hit.at > REMEMBER_MS) {
        entries.delete(key);
        return undefined;
      }
      return hit.value;
    },
    set(key, value) {
      entries.delete(key);
      entries.set(key, { value, at: Date.now() });
      if (entries.size > REMEMBER_MAX) entries.delete(entries.keys().next().value);
    },
  };
}
const searches = memory();
const suggestions = memory();
// The server trims a query, joins its spaces and keeps its case (server/app.js readQuery): the same key here.
const keyOf = (query) => String(query).trim().replace(/\s+/g, ' ');

let searchController = null;
let suggestController = null;

/** True when this query was answered within the last minute, so it can be shown without waiting. */
export const isRemembered = (query) => searches.get(keyOf(query)) !== undefined;

export async function searchCatalog(query) {
  searchController?.abort();
  const key = keyOf(query);
  const remembered = searches.get(key);
  if (remembered) return remembered;
  searchController = new AbortController();
  const body = await apiGet('search', { q: query }, { signal: searchController.signal });
  searches.set(key, body);
  return body;
}

export async function suggestNames(query) {
  suggestController?.abort();
  const key = keyOf(query);
  const remembered = suggestions.get(key);
  if (remembered) return remembered;
  suggestController = new AbortController();
  const body = await apiGet('suggest', { q: query }, { signal: suggestController.signal });
  const list = body.suggestions ?? [];
  suggestions.set(key, list);
  return list;
}

/** Current details (and Jan Aushadhi MRP) for up to 50 products. */
export async function getProducts(ids) {
  if (!ids.length) return [];
  const body = await apiGet('products', { ids: ids.slice(0, 50).join(',') });
  return body.products ?? [];
}

export const isAbort = (error) => error?.name === 'AbortError';
