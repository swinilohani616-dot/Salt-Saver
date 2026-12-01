/**
 * How search results are laid out: each branded medicine beside the Jan Aushadhi generics it was
 * matched with, and the results with prices first.
 *
 * Pairing comes from the server's own match of every generic with every brand of the same
 * formulation (same salt, strength, form, route and release type): a generic is paired with a brand
 * when it is a verified match, or one that needs a pharmacist's check; never when they differ. A
 * generic matched with no brand gets a row of its own, and so does a brand with no generic.
 *
 * Price order uses whether the server fetched each price (comparison.js hasFetchedPrice), not just
 * whether a price field is there. Among pairs with the same prices, a verified match comes before one
 * needing a pharmacist's check, and both before a medicine on its own. Sorting is stable, so the
 * server's order is kept otherwise.
 */
import { hasFetchedPrice } from './comparison.js';

const MATCH_ORDER = ['verified_match', 'needs_review', 'insufficient_data'];

/** 0 when every medicine has a fetched price, 1 when some do, 2 when none does. */
function priceRank(products) {
  const priced = products.filter(hasFetchedPrice).length;
  return priced === products.length ? 0 : priced > 0 ? 1 : 2;
}

/** @param {(item) => number[]} rank compared key by key */
const stableSort = (items, rank) => items
  .map((item, i) => ({ item, i, r: [rank(item)].flat() }))
  .sort((a, b) => a.r.reduce((d, v, k) => d || v - b.r[k], 0) || a.i - b.i)
  .map((x) => x.item);

/** How sure the pairing is: 0 verified, 1 needs a check, 2 not enough data, 3 a medicine on its own. */
const matchRank = (row) => (row.brand && row.generics.length ? MATCH_ORDER.indexOf(row.generics[0].matches[row.brand.id].status) : MATCH_ORDER.length);

const rowProducts = (row) => [row.brand, ...row.generics.map((g) => g.product)].filter(Boolean);

/**
 * The rows of one formulation.
 * @param {{key:string, brands:object[], generics:Array<{product:object, matches:Record<string, {status:string}>}>}} group
 * @returns {Array<{key:string, brand:object|null, generics:Array<{product:object, matches:object}>}>}
 *          generics: the search group's generic entries, best match first, then those with a price
 */
export function pairRows(group) {
  const rows = group.brands.map((brand) => {
    const generics = group.generics
      .filter((g) => MATCH_ORDER.includes(g.matches?.[brand.id]?.status))
      .map((g, i) => ({ g, i, m: MATCH_ORDER.indexOf(g.matches[brand.id].status), p: hasFetchedPrice(g.product) ? 0 : 1 }))
      .sort((a, b) => a.m - b.m || a.p - b.p || a.i - b.i)
      .map((x) => x.g);
    return { key: `${group.key}|${brand.id}`, brand, generics };
  });
  const paired = new Set(rows.flatMap((r) => r.generics.map((g) => g.product.id)));
  for (const g of group.generics) {
    if (!paired.has(g.product.id)) rows.push({ key: `${group.key}|-|${g.product.id}`, brand: null, generics: [g] });
  }
  return stableSort(rows, (row) => [priceRank(rowProducts(row)), matchRank(row)]);
}

/** Formulations whose best row has every price come first, then those with some prices, then none. */
export const sortGroupsByPrice = (groups) => stableSort(groups, (group) => Math.min(...pairRows(group).map((row) => priceRank(rowProducts(row))), 2));

/** Medicines with a fetched price first. */
export const sortByPrice = (products) => stableSort(products, (p) => (hasFetchedPrice(p) ? 0 : 1));
