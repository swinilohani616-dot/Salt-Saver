/**
 * Current official prices for the lines of a basket: the Jan Aushadhi MRP of each generic, and the
 * verified MRP of each brand a line is compared with (never a price you typed). The basket page and
 * the front page's basket both use it, so they always show the same totals.
 */
import { getProducts } from './catalogService.js';
import { hasReference } from '../../shared/core/validate.js';
import { isUserPrice } from '../core/basketMath.js';
import { brandReference } from '../core/comparison.js';
import { strengthText } from '../core/labels.js';

/**
 * @param {Array<object>} basket basket lines
 * @returns {Promise<{livePrices: Map<string, object|null>, liveReferences: Map<string, object>}>}
 *          livePrices: by generic id, null when it is no longer listed; liveReferences: by brand id
 */
export async function fetchLivePrices(basket) {
  const ids = [...new Set(basket.map((i) => i.alternativeId))];
  const brandIds = [...new Set(basket.filter((i) => i.productId && hasReference(i) && !isUserPrice(i)).map((i) => i.productId))];
  const livePrices = new Map(ids.map((id) => [id, null]));
  const liveReferences = new Map();
  if (!ids.length) return { livePrices, liveReferences };
  const products = await getProducts([...ids, ...brandIds]);
  for (const p of products) {
    if (brandIds.includes(p.id)) {
      const reference = brandReference(p);
      if (reference) liveReferences.set(p.id, reference);
    }
    if (ids.includes(p.id) && p.price?.amount > 0) livePrices.set(p.id, { mrp: p.price.amount, count: p.price.packCount ?? null, unit: p.price.packUnit ?? null, updatedAt: p.price.updatedAt, strength: strengthText(p) ?? '' });
  }
  return { livePrices, liveReferences };
}
