/**
 * Read-only catalogue queries for the API: search, autocomplete, source status
 * and NPPA ceiling look-up. Everything reads the local database; no request ever
 * reaches a government website.
 */
import { normalizeText } from '../../public/shared/core/normalize.js';
import { nameKey } from '../../public/shared/pharma/text.js';
import { formatStrength } from '../../public/shared/pharma/strength.js';
import { parseQuery, strengthValues } from '../../public/shared/pharma/query.js';
import { PRODUCT_SELECT, toMatchProduct, CANDIDATE_SOURCE, BRAND_PRICE_SOURCE } from '../../db/matching.js';

const DAY_MS = 86_400_000;

/**
 * Freshness of each data source. A source is stale when its last successful
 * import is older than its stale_after_days (PMBI 60, NPPA 400), or it has
 * never been imported.
 */
export async function sourceStatus(db, now = new Date()) {
  const rows = await db.query(
    `select s.id, s.name, s.kind, s.homepage_url as "homepageUrl", s.stale_after_days as "staleAfterDays",
            to_char(s.last_success_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "lastSuccessAt",
            to_char(s.last_checked_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "lastCheckedAt",
            (select max(effective_from)::text from import_diffs d where d.source_id = s.id and d.status = 'committed') as "asOf",
            (select count(*) from import_diffs d where d.source_id = s.id and d.status = 'committed')::int as imports
       from data_sources s order by s.id`,
  );
  return rows.map((s) => {
    const last = s.lastSuccessAt ? new Date(s.lastSuccessAt) : null;
    const imported = s.kind !== 'official' ? true : s.imports > 0;
    const ageDays = last ? Math.floor((now - last) / DAY_MS) : null;
    const stale = s.kind === 'official' && (!imported || (s.staleAfterDays && ageDays > s.staleAfterDays));
    return { ...s, imported, ageDays, stale };
  });
}

/** Counts that show whether real official data (not only the demo seed) is in use. */
export async function dataCounts(db) {
  const [c] = await db.query(
    `select (select count(*) from products where source_id = 'pmbi_product_list' and is_active)::int as "janAushadhiProducts",
            (select count(*) from prices where source_id = 'pmbi_product_list' and is_current)::int as "janAushadhiPrices",
            (select count(*) from nppa_ceiling_prices where is_current)::int as "ceilingPrices",
            (select count(*) from products where source_id = 'brand_review' and is_active)::int as "reviewedBrands",
            (select count(*) from prices where source_id in ('brand_review', '${BRAND_PRICE_SOURCE}') and is_current and price_type = 'mrp')::int as "brandPrices",
            (select count(*) from products where source_id = 'legacy_json' and product_type = 'brand' and is_active)::int as "legacyBrands"`,
  );
  return c;
}

/** Brand name without its strength and form: "telma h 40 12.5mg tablet" -> "telma h". */
const baseName = (column) => `btrim(regexp_replace(${column}, '\\s[0-9].*$', ''))`;

/**
 * Names a person may type: brands, Jan Aushadhi products, ingredients and their aliases.
 * Legacy demo generics are excluded. A legacy demo brand is hidden once the same medicine has been
 * checked from its pack, or the official price list has the same brand, strength and dosage form.
 */
const SEARCHABLE = `
  p.is_active
  and not (p.source_id = 'legacy_json' and p.product_type = 'generic')
  and not (p.source_id = 'legacy_json' and exists (
        select 1 from products r where r.source_id = 'brand_review' and r.is_active and r.normalized_name = p.normalized_name))
  and not (p.source_id = 'legacy_json' and exists (
        select 1 from products r where r.source_id = '${BRAND_PRICE_SOURCE}' and r.is_active and r.composition_key = p.composition_key
           and r.dosage_form_id = p.dosage_form_id and ${baseName('r.normalized_name')} = ${baseName('p.normalized_name')}))`;

const likeWord = (w) => `% ${w}%`; // matched against ' ' || normalized_name, so it starts a word
const numberPattern = (n) => `(^| )${String(n).replace('.', '\\.')}([a-z ]|$)`;

/**
 * A medicine, not a device or a food: it has a dosage form, or a strength for one of its salts.
 * (public/js/core/labels.js saltNames draws the same line.) The PMBI list also sells crutches, cooling
 * cases and Chyawanprash; the importer keeps their names as if they were ingredients.
 */
const IS_MEDICINE = (p) => `(${p}.dosage_form_id is not null
  or exists (select 1 from product_ingredients sm where sm.product_id = ${p}.id and sm.strength_value is not null))`;
/** An ingredient that a listed medicine contains, so never the name of a device. */
const REAL_INGREDIENT = (id) => `exists (select 1 from product_ingredients ri join products rp on rp.id = ri.product_id
  where ri.ingredient_id = ${id} and rp.is_active and ${IS_MEDICINE('rp')})`;

/** A misspelling is read as the closest real name only when it is at least this close (trigram similarity). */
const CORRECTION_MIN = 0.45;

/**
 * Everything the search page needs, in one statement:
 *   ing          the ingredients each typed salt names (its start, or an alias), devices left out
 *   hits         when the words name a salt: the medicines whose listed composition contains every typed salt,
 *                plus brands whose own name was typed. Otherwise: the medicines whose name starts the typed words.
 *                Always in the typed strength, form and release type.
 *   unconfirmed  after a salt search, listed products that only mention it in their name: their salts could not be
 *                read, so they are counted but never shown as that salt
 *   corrections  only when nothing at all was found: for each typed salt or name, the closest real ingredient,
 *                alias or brand name. The caller then searches for that, by the same rules.
 *   candidates   for each brand found, the official generics with exactly the same salts
 * Grouping and matching happen afterwards, in public/shared/pharma/groups.js.
 */
async function runSearch(db, q, { limit, correct }) {
  const rows = await db.query(
    `with ing as (
       select ph.n, i.id from unnest($2::text[]) with ordinality as ph(k, n) join ingredients i on i.normalized_name like ph.k || '%'
        where ${REAL_INGREDIENT('i.id')}
       union
       select ph.n, a.ingredient_id from unnest($2::text[]) with ordinality as ph(k, n) join ingredient_aliases a on a.normalized_alias like ph.k || '%'
        where ${REAL_INGREDIENT('a.ingredient_id')}
     ),
     salt_search as (
       select cardinality($2::text[]) > 0 and not exists (
                select 1 from generate_series(1, cardinality($2::text[])) as ph(n) where not exists (select 1 from ing where ing.n = ph.n)) as yes
     ),
     found as (
       select p.id, p.product_type, p.normalized_name,
              (' ' || p.normalized_name) like all ($1::text[]) as by_name,
              cardinality($2::text[]) > 0 and not exists (
                select 1 from generate_series(1, cardinality($2::text[])) as ph(n)
                 where not exists (select 1 from product_ingredients pi join ing on ing.id = pi.ingredient_id and ing.n = ph.n where pi.product_id = p.id)) as by_salt,
              ${IS_MEDICINE('p')} as is_medicine
         from products p
         left join dosage_forms df on df.id = p.dosage_form_id
         left join release_types rt on rt.id = p.release_type_id
        where ${SEARCHABLE}
          and ((' ' || p.normalized_name) like all ($1::text[])
               or exists (select 1 from product_ingredients pi join ing on ing.id = pi.ingredient_id where pi.product_id = p.id))
          and not exists (
                select 1 from jsonb_to_recordset($3::jsonb) as st(vals jsonb, re text)
                 where not (p.normalized_name ~ st.re
                            or exists (select 1 from product_ingredients pi where pi.product_id = p.id and st.vals @> to_jsonb(pi.strength_value::float8))))
          and (cardinality($4::text[]) = 0 or df.code is null or df.code = any($4))
          and ($5::text is null or rt.code is null or rt.code = $5)
     ),
     hits as (
       select f.id, f.product_type, f.by_name
         from found f, salt_search s
        where (f.by_salt and f.is_medicine)
           or (f.by_name and (not s.yes or (f.product_type = 'brand' and f.is_medicine
                                            and exists (select 1 from product_ingredients pi where pi.product_id = f.id))))
     ),
     unconfirmed as (select id from found where by_name and id not in (select id from hits)),
     terms as (
       select i.normalized_name as term from ingredients i where ${REAL_INGREDIENT('i.id')}
       union
       select a.normalized_alias from ingredient_aliases a where ${REAL_INGREDIENT('a.ingredient_id')}
       union
       select ${baseName('p.normalized_name')} from products p where p.product_type = 'brand' and ${SEARCHABLE}
     ),
     corrections as (
       select distinct on (ph.n) ph.n, t.term
         from unnest($2::text[]) with ordinality as ph(k, n) cross join terms t
        where $7::boolean and not exists (select 1 from hits) and not exists (select 1 from unconfirmed)
          and similarity(t.term, ph.k) >= ${CORRECTION_MIN}
        order by ph.n, similarity(t.term, ph.k) desc, t.term
     ),
     chosen as (
       select h.*, (select count(*) from product_ingredients pi where pi.product_id = h.id) as salts, p.name,
              exists (select 1 from prices pr where pr.product_id = h.id and pr.is_current and pr.price_type = 'mrp') as priced
         from hits h join products p on p.id = h.id
        order by (h.by_name and h.product_type = 'brand') desc, nullif((select count(*) from product_ingredients pi where pi.product_id = h.id), 0) asc nulls last,
                 h.product_type = 'brand' desc, priced desc, p.name
        limit $6
     ),
     brand_salts as (
       select distinct array_agg(pi.ingredient_id order by pi.ingredient_id) as ids
         from product_ingredients pi where pi.product_id in (select id from chosen where product_type = 'brand') group by pi.product_id
     ),
     candidates as (
       select c.id
         from products c
        where c.is_active and c.is_jan_aushadhi and c.source_id = '${CANDIDATE_SOURCE}'
          and c.id in (select pi.product_id from product_ingredients pi where pi.ingredient_id in (select unnest(ids) from brand_salts))
          and (select array_agg(pi.ingredient_id order by pi.ingredient_id) from product_ingredients pi where pi.product_id = c.id) in (select ids from brand_salts)
        limit 200
     ),
     wanted as (
       select id, true as hit, by_name from chosen
       union all
       select id, false, false from candidates where id not in (select id from chosen)
     ),
     -- One row even when nothing was found, so these answers always arrive.
     meta as (
       select (select yes from salt_search) as "saltSearch",
              (select count(*)::int from unconfirmed) as "unconfirmed",
              (select coalesce(jsonb_agg(distinct i.normalized_name), '[]'::jsonb) from ing join ingredients i on i.id = ing.id) as "matchedKeys",
              (select case when count(*) = cardinality($2::text[]) then jsonb_agg(term order by n) end from corrections) as "corrections"
     )
     select details.*, w.hit, w.by_name as "byName", meta.*
       from meta
       left join wanted w on true
       left join lateral (${PRODUCT_SELECT} where p.id = w.id) details on true`,
    [
      q.words.map(likeWord),
      q.phrases.map(nameKey).filter(Boolean),
      JSON.stringify(q.strengths.map((s) => ({ vals: strengthValues(s), re: numberPattern(s.value) }))),
      q.forms,
      q.release,
      limit,
      correct,
    ],
  );
  const [{ saltSearch, unconfirmed, matchedKeys, corrections }] = rows;
  const found = rows.filter((r) => r.id !== null);
  const products = found.map(({ saltSearch: _s, unconfirmed: _u, matchedKeys: _m, corrections: _c, ...row }) => toMatchProduct(row));
  return { hits: found.filter((r) => r.hit).length, products, saltSearch, unconfirmed, matchedKeys, corrections };
}

/**
 * @returns {Promise<{matchedBy:'name'|'similar'|null, correctedTo:string|null, truncated:boolean, unconfirmed:number,
 *   matchedKeys:Set<string>|null, products:Array<object>}>} products as loaded by db/matching.js, with hit and byName;
 *   matchedKeys: the ingredients a salt search named (null after a name search); unconfirmed: products that only
 *   mention the salt in their name; correctedTo: the name searched instead of a misspelling
 */
export async function searchProducts(db, query, { limit = 80 } = {}) {
  const none = { matchedBy: null, correctedTo: null, truncated: false, unconfirmed: 0, matchedKeys: null, products: [] };
  const q = parseQuery(query);
  if (!q.words.length) return none;
  const answer = (r, how, parsed, correctedTo = null) => ({
    matchedBy: r.hits ? how : null,
    correctedTo,
    truncated: r.hits >= limit,
    unconfirmed: r.unconfirmed,
    matchedKeys: r.saltSearch ? new Set(r.matchedKeys) : null,
    products: narrow(r.products, parsed),
  });
  const first = await runSearch(db, q, { limit, correct: true });
  if (first.hits || !first.corrections) return answer(first, 'name', q);
  // Nothing was found: search once more for the closest real names, by exactly the same rules.
  const fixed = { ...q, phrases: first.corrections, words: first.corrections.flatMap((t) => t.split(' ')) };
  const second = await runSearch(db, fixed, { limit, correct: false });
  return second.hits ? answer(second, 'similar', fixed, first.corrections.join(' + ')) : none;
}

/**
 * Drops hits that only half fit, when others fit completely: "Telma 40" is not Telma H 40/12.5,
 * "metformin SR" is not a metformin whose release type is unknown. With nothing better, they stay.
 */
function narrow(products, q) {
  let dropped = new Set();
  const prefer = (fits) => {
    const hits = products.filter((p) => p.hit && !dropped.has(p.id));
    if (hits.some(fits)) dropped = new Set([...dropped, ...hits.filter((p) => !fits(p)).map((p) => p.id)]);
  };
  if (q.release) prefer((p) => p.releaseType === q.release);
  if (q.forms.length) prefer((p) => q.forms.includes(p.dosageForm));
  if (q.strengths.length) prefer((p) => p.ingredients.length === q.strengths.length && q.strengths.every((s) => p.ingredients.some((i) => strengthValues(s).includes(i.strength?.value))));
  // A dropped hit may still be a generic to compare with a brand that stays.
  return products.filter((p) => !(dropped.has(p.id) && p.productType === 'brand')).map((p) => (dropped.has(p.id) ? { ...p, hit: false, byName: false } : p));
}

/** [{name, value, unit, perValue, perUnit}] -> "Amoxycillin 500 mg + Clavulanic Acid 125 mg" */
export function compositionLabel(ingredients) {
  if (!ingredients?.length) return null;
  return ingredients
    .map((i) => (i.value === null || i.value === undefined ? i.name : `${i.name} ${formatStrength({ value: Number(i.value), unit: i.unit, perValue: i.perValue === null ? null : Number(i.perValue), perUnit: i.perUnit })}`))
    .join(' + ');
}

/** Autocomplete: up to `limit` names starting with (or close to) what was typed. */
export async function suggest(db, query, { limit = 8 } = {}) {
  const q = normalizeText(query);
  const k = nameKey(query);
  const rows = await db.query(
    `(select p.name as label, p.name as value, case when p.is_jan_aushadhi then 'generic' else 'brand' end as type,
             case when p.normalized_name like $1 || '%' then 2 else 1 end as rank
        from products p
       where ${SEARCHABLE} and (p.normalized_name like $1 || '%' or p.normalized_name like '% ' || $1 || '%')
       order by rank desc, length(p.name) limit $3)
     union all
     (select i.name, i.name, 'ingredient', 3 from ingredients i
       where i.normalized_name like $2 || '%'
         and exists (select 1 from product_ingredients pi join products p on p.id = pi.product_id
                      where pi.ingredient_id = i.id and ${SEARCHABLE} and ${IS_MEDICINE('p')})
       limit $3)
     union all
     (select a.alias || ' = ' || i.name, i.name, 'ingredient', 2 from ingredient_aliases a join ingredients i on i.id = a.ingredient_id
       where a.normalized_alias like $2 || '%' and a.normalized_alias <> i.normalized_name
       limit 3)`,
    [q, k, limit],
  );
  const seen = new Set();
  return rows
    .sort((a, b) => b.rank - a.rank || a.label.length - b.label.length)
    .filter((r) => !seen.has(r.label.toLowerCase()) && seen.add(r.label.toLowerCase()))
    .slice(0, limit)
    .map(({ label, value, type }) => ({ label, value, type }));
}

/** Ceiling form codes that cover a product's dosage form. */
const CEILING_FORMS = {
  syrup: ['syrup', 'oral_liquid'], suspension: ['suspension', 'oral_liquid'], oral_solution: ['oral_solution', 'oral_liquid'],
  injection_vial: ['injection_vial', 'injection'], injection_ampoule: ['injection_ampoule', 'injection'],
};

const CEILING_COLUMNS = `c.id::text, c.formulation_text as "formulation", c.strength_text as "strength", c.price_unit as "unitText",
            c.unit_code as "unitCode", c.ceiling_price_inr::float8 as "ceilingPerUnit", c.excludes_gst as "excludesGst",
            c.notification_ref as "notification", c.notification_date::text as "notificationDate",
            c.effective_from::text as "effectiveFrom", rt.code as "releaseType", c.verification_status as "verificationStatus",
            to_char(c.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "updatedAt",
            c.composition_key as "compositionKey", df.code as "dosageForm"`;

/**
 * NPPA ceiling prices for several formulations at once: same ingredients and strengths,
 * a dosage form the ceiling covers, and the same release type.
 * @param {Array<{key:string, compositionKey:string|null, dosageForm:string|null, releaseType:string|null}>} groups
 * @returns {Promise<Map<string, object[]>>} group key -> ceilings
 */
export async function ceilingsForGroups(db, groups) {
  const wanted = groups.filter((g) => g.compositionKey && g.dosageForm);
  if (!wanted.length) return new Map();
  const rows = await db.query(
    `select ${CEILING_COLUMNS}
       from nppa_ceiling_prices c
       join dosage_forms df on df.id = c.dosage_form_id
       left join release_types rt on rt.id = c.release_type_id
      where c.is_current and c.composition_key = any($1)`,
    [[...new Set(wanted.map((g) => g.compositionKey))]],
  );
  return new Map(wanted.map((g) => [g.key, rows
    .filter((r) => r.compositionKey === g.compositionKey && (CEILING_FORMS[g.dosageForm] ?? [g.dosageForm]).includes(r.dosageForm))
    .filter((r) => !g.releaseType || !r.releaseType || r.releaseType === g.releaseType)
    .map(({ compositionKey, dosageForm, ...r }) => ({ ...r, releaseConfirmed: !!(g.releaseType && r.releaseType) }))]));
}

/** NPPA ceiling prices for exactly this product's formulation. */
export async function ceilingsFor(db, product) {
  if (!product) return [];
  return (await ceilingsForGroups(db, [{ ...product, key: 'product' }])).get('product') ?? [];
}
