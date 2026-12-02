/**
 * Unified search: a brand name and a salt name lead to the same comparison groups, each with
 * its branded medicines and the generics that match them. Jan Aushadhi and NPPA rows are
 * synthetic test data.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPgliteDb } from '../../db/connection/pgliteDb.js';
import { migrate } from '../../db/migrate.js';
import { loadReferenceData } from '../../db/seed/reference.js';
import { seedLegacy } from '../../db/seed/seedLegacy.js';
import { stageImport, approveImport } from '../../db/import/pipeline.js';
import { pmbiAdapter } from '../../db/import/importers/pmbi.js';
import { brandAdapter } from '../../db/import/importers/brands.js';
import { brandPriceAdapter } from '../../db/import/importers/brandPrices.js';
import { ADAPTERS } from '../../db/import/importers/index.js';
import { createApp } from '../../server/app.js';
import { parseQuery } from '../../public/shared/pharma/query.js';

let db;
let base;
let server;
const get = async (path) => {
  const r = await fetch(`${base}${path}`);
  return { status: r.status, body: await r.json().catch(() => null) };
};
const search = async (q) => (await get(`/api/search?q=${encodeURIComponent(q)}`)).body;
const approve = async (adapter, text, fileName) =>
  approveImport(db, ADAPTERS, (await stageImport(db, adapter, { bytes: Buffer.from(text), fileName, effectiveFrom: '2026-11-24' })).diffId, { reviewedBy: 'Test' });

const group = (body, composition) => body.groups.find((g) => g.composition === composition);
const names = (list) => list.map((x) => (x.product ?? x).name);
const codes = (g) => g.generics.map((x) => x.product.jaDrugCode);

before(async () => {
  db = await createPgliteDb();
  await migrate(db);
  await loadReferenceData(db);
  await seedLegacy(db, { bytes: await readFile(new URL('../../db/seed/sample-data.json', import.meta.url)), fileName: 'db/seed/sample-data.json' });
  await approve(pmbiAdapter, [
    'Drug Code,Generic Name,Unit Size,MRP,Group Name',
    ...Array.from({ length: 24 }, (_, i) => `C${i},Paracetamol ${100 + i}mg and Tramadol 37.5mg Tablets,10's,13.62,Analgesic`),
    "T500,Paracetamol Tablets IP 500 mg,10's,6.56,Analgesic",
    "T5AA,Paracetamol IP 500 mg Tablets,10's,0,Analgesic",
    "T650,Paracetamol Tablets IP 650 mg,15's,15.47,Analgesic",
    'TSUS,Paracetamol Suspension IP 120 mg,60 ml,12.19,Analgesic',
    "LINC,Lincomycin 500mg Capsules,10's,43.13,Antibiotic",
    "MIR,Metformin Hydrochloride Tablets IP 500mg,10's,6.81,Antidiabetic",
    "MPR,Metformin Hydrochloride Prolonged release Tablets IP 500 mg,10's,10.79,Antidiabetic",
    "TEL,Telmisartan Tablets IP 40mg,10's,12.38,CVS",
    "TEL8,Telmisartan Tablets IP 80mg,10's,20.00,CVS",
    "TELH,Telmisartan 40mg and Hydrochlorothiazide 12.5mg Tablets IP,10's,17.53,CVS",
    "ASDR,Aspirin Gastro-resistant Tablets IP 75 mg,14's,4.00,CVS",
    "AMIS,Amlodipine + Enalapril Tablet (5/5 Mg),10's,15.00,CVS",
    // Rows as the real PMBI list writes them: combinations, a name that cannot be read in full,
    // spelling variants, a device, and names that only look like "crocine".
    "PDRO,Paracetamol Drops 100 mg per ml,15 ml,18.00,Analgesic",
    "PDRP,\"Paracetamol 125 mg, Phenylephrine 2.5 mg and Chlorpheniramine 1 mg Drops\",15 ml,20.00,Analgesic",
    "PACE,\"Aceclofenac 100Mg, Paracetamol 325Mg And Trypsin-Chymotrypsin 150000Au Tablets\",10's,25.00,Analgesic",
    "IBU4,Ibuprofen Tablets IP 400 mg,10's,9.08,Analgesic",
    "IBPA,Ibuprofen 400mg and Paracetamol 325mg Tablets IP,10's,8.25,Analgesic",
    "IBPS,Ibuprofen 100mg and Paracetamol/Acetaminophen 162.5mg Oral Suspension,60 ml,23.72,Analgesic",
    "NIMC,\"Nimesulid 100mg, Paracetamol 325mg and Chlorzoxazone 375mg Tablets\",10's,18.75,Analgesic",
    "CTZ5,Cetirizine Tablets IP 5mg,10's,3.00,Antiallergic",
    "CTZM,Cetrizine Hydrochloride Tablets IP 10mg,10's,4.00,Antiallergic",
    "CPP,\"Cetirizine Dihydrochloride 5mg, Phenylephrine Hydrochloride 10mg and Paracetamol 325mg Tablets\",10's,17.54,Antiallergic",
    "INSG,Insulin Glargine Injection IP 100 IU per ml,3 ml,200.00,Antidiabetic",
    "INSC,Insulin/Medicine Cooling Case,1 No,150.00,Surgical",
    "PENT,Pentazocine Injection IP 30 mg per ml,1 ml,10.00,Analgesic",
    "AMOR,Amorolfine Cream 0.25% w/w,10 g,90.00,Antifungal",
  ].join('\n'), 'ja.csv');
  await approve(brandPriceAdapter, [
    'Medicine Name,Formulation,Dosage forms,Status,Ceiling Price,M.R.P / Unit',
    'TELMA 40 MG TABLET 15,TELMISARTAN,TABLET,Scheduled,6.92,108.36/15 TABLET',
    'TELMA 40 MG TABLET 30,TELMISARTAN,TABLET,Scheduled,6.92,216.72/30 TABLET',
    'TELMA 80 MG TABLET 15,TELMISARTAN,TABLET,Scheduled,10.65,165.99/15 TABLET',
    'TELMA H 40/12.5 MG TABLET 15,TELMISARTAN + HYDROCHLOROTHIAZIDE,TABLET,Non-Scheduled,Not Applicable,356.72/15 TABLET',
    'CROCIN ADVANCE 500 MG TABLET 20,PARACETAMOL,TABLET; TABLET DT,Scheduled,0.93,19.31/20 TABLET',
    'ECOSPRIN 75 MG TABLET 14,ASPIRIN,CAPSULE; TABLET,Scheduled,0.36,5.00/14 TABLET',
    'GLYCOMET SR 500 MG TABLET SR 20,METFORMIN,TABLET; TABLET ER; TABLET SR,Scheduled,2.00,40.00/20 TABLET',
  ].join('\n'), 'brand-prices.csv');
  // The answer cache is off here: these tests import data part-way through and expect to see it at once.
  server = createApp({ db, logger: { error: () => {} }, rateLimitMax: 1000, answerTtlMs: 0 }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((r) => server.close(r));
  await db.close();
});

// ---------------------------------------------------------------- reading the query

test('query: names, strengths and form words are read separately', () => {
  assert.deepEqual(parseQuery('Crocin 500mg'), { text: 'crocin 500mg', words: ['crocin'], phrases: ['crocin'], strengths: [{ value: 500, unit: 'mg' }], forms: [], release: null });
  assert.deepEqual(parseQuery('paracetamol 650').strengths, [{ value: 650, unit: null }]);
  assert.deepEqual(parseQuery('Telmisartan 40 mg + Hydrochlorothiazide 12.5 mg').phrases, ['telmisartan', 'hydrochlorothiazide']);
  assert.deepEqual(parseQuery('paracetamol tablets').forms, ['tablet']);
  assert.deepEqual([parseQuery('Glycomet SR 500').words, parseQuery('Glycomet SR 500').release], [['glycomet'], 'sr']);
  assert.deepEqual(parseQuery('Vitamin D3').words, ['vitamin', 'd3'], 'a number inside a word is part of the name');
});

// ---------------------------------------------------------------- brand search

test('brand search returns the branded medicine and its generic options in one answer, without another request', async () => {
  const body = await search('Telma 40');
  const g = group(body, 'Telmisartan 40 mg');
  assert.ok(g, 'the active salt and strength are identified');
  assert.deepEqual([g.dosageForm, g.route, g.releaseType], ['tablet', 'oral', 'ir']);
  assert.deepEqual(names(g.brands), ['Telma 40 mg Tablet']);
  assert.deepEqual(codes(g), ['TEL']);
  const brand = g.brands[0];
  assert.equal(g.generics[0].matches[brand.id].status, 'verified_match');
  assert.equal(body.groups.length, 1, 'Telma 80 and Telma H are a different strength and a different combination');
});

test('"Crocin 500mg" finds Crocin and paracetamol 500 mg only, and nothing that merely contains "500mg"', async () => {
  const body = await search('Crocin 500mg');
  assert.deepEqual(body.groups.map((g) => g.composition), ['Paracetamol 500 mg']);
  assert.deepEqual(names(body.groups[0].brands).sort(), ['Crocin 500mg', 'Crocin Advance 500 mg Tablet']);
  assert.deepEqual(codes(body.groups[0]), ['T500', 'T5AA'], 'a generic with a price comes before one without');
  assert.ok(!JSON.stringify(body).includes('Lincomycin') && !JSON.stringify(body).includes('Calpol'));
});

test('brand search: only the brand that was searched is shown, not other brands of the same salt', async () => {
  const body = await search('crocin');
  assert.ok(body.groups.length >= 1);
  for (const g of body.groups) for (const b of g.brands) assert.match(b.name, /^Crocin/);
});

test('a brand with several strengths gets one group each, and never a generic of another strength', async () => {
  const body = await search('telma');
  assert.deepEqual(body.groups.map((g) => [g.composition, codes(g)]), [
    ['Telmisartan 40 mg', ['TEL']],
    ['Telmisartan 80 mg', ['TEL8']],
    ['Telmisartan 40 mg + Hydrochlorothiazide 12.5 mg', ['TELH']],
  ]);
});

// ---------------------------------------------------------------- salt search

test('salt search returns the same group, with the branded medicines and the generics', async () => {
  const { saltMatch: asSalt, ...bySalt } = group(await search('telmisartan'), 'Telmisartan 40 mg');
  const { saltMatch: asBrand, ...byBrand } = group(await search('telma'), 'Telmisartan 40 mg');
  assert.deepEqual(bySalt, byBrand, 'a brand name and a salt name lead to the same comparison');
  assert.deepEqual([asSalt, asBrand], ['only', null], 'which only says how it answers each search');
});

test('salt search: brands are not crowded out by generics or combinations', async () => {
  const body = await search('paracetamol');
  const g500 = group(body, 'Paracetamol 500 mg');
  assert.deepEqual(names(g500.brands).sort(), ['Calpol 500mg', 'Crocin 500mg', 'Crocin Advance 500 mg Tablet']);
  assert.deepEqual(codes(g500), ['T500', 'T5AA']);
  assert.deepEqual(names(group(body, 'Paracetamol 650 mg').brands), ['Dolo 650']);
  const order = body.groups.map((g) => g.salts.length);
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'single-salt groups before combinations');
});

test('salt search with a strength keeps only that strength, brands included', async () => {
  const body = await search('paracetamol 650');
  assert.deepEqual(body.groups.map((g) => g.composition), ['Paracetamol 650 mg']);
  assert.deepEqual(names(body.groups[0].brands), ['Dolo 650']);
  assert.deepEqual((await search('acetaminophen 650 mg')).groups.map((g) => g.composition), ['Paracetamol 650 mg'], 'an alias works the same way');
});

test('a medicine whose strength or form is not listed is shown, but never in a comparison group', async () => {
  const body = await search('paracetamol');
  assert.ok(body.other.some((p) => p.jaDrugCode === 'PDRO'), '"Paracetamol Drops" does not say eye, ear or oral');
  assert.ok(!body.groups.some((g) => codes(g).includes('PDRO')));
});

test('a medicine whose salts could not be read is never offered as the salt in its name, only counted', async () => {
  const body = await search('amlodipine');
  assert.ok(!everyProduct(body).some((p) => p.jaDrugCode === 'AMIS'), '"(5/5 Mg)" does not say which strength is which salt');
  assert.equal(body.unconfirmed, 1);
});

// ---------------------------------------------------------------- what may be compared

test('release types are never mixed: an SR brand is not matched with a plain or prolonged release tablet', async () => {
  const body = await search('glycomet sr');
  const g = body.groups[0];
  assert.deepEqual([g.releaseType, names(g.brands), codes(g)], ['sr', ['Glycomet SR 500 mg Tablet'], []]);
  assert.ok(body.notEquivalent >= 1, 'says that other products with the same salt are not shown');
});

test('a brand whose release type is not recorded: every release type is offered for checking, none is a verified match', async () => {
  const body = await search('glycomet 500');
  const metformin = body.groups.filter((g) => g.composition === 'Metformin 500 mg');
  const brand = metformin.flatMap((g) => g.brands).find((b) => b.name === 'Glycomet 500');
  assert.equal(brand.releaseType, null);
  const offered = metformin.flatMap((g) => g.generics);
  assert.deepEqual(offered.map((x) => x.product.jaDrugCode).sort(), ['MIR', 'MPR']);
  for (const x of offered) {
    assert.equal(x.matches[brand.id].status, 'needs_review');
    assert.deepEqual(x.matches[brand.id].reasons.map((r) => r.code), ['release_unknown']);
  }
});

test('aspirin listed as "tablet" is not taken to be plain: it is usually enteric coated', async () => {
  const body = await search('ecosprin');
  const brand = body.groups.flatMap((g) => g.brands).find((b) => b.price);
  assert.equal(brand.releaseType, null);
  for (const g of body.groups) for (const x of g.generics) assert.notEqual(x.matches[brand.id]?.status, 'verified_match');
});

test('a brand of unknown release type is never filed under a release type', async () => {
  const body = await search('ecosprin 75');
  const g = body.groups.find((x) => x.brands.some((b) => b.price));
  assert.equal(g.releaseType, null, 'the only generic is enteric coated; whether the brand is, is for the strip to say');
  assert.deepEqual(codes(g), ['ASDR'], 'the generic is still offered for checking');
  assert.equal(g.generics[0].product.releaseType, 'dr', 'and states its own release type');
  const bySalt = (await search('aspirin 75')).groups;
  assert.deepEqual(bySalt.map((x) => [x.releaseType, codes(x), names(x.brands)]), [[null, ['ASDR'], ['Ecosprin 75 mg Tablet']]], 'the same from a salt search, with nothing listed twice');
});

test('liquids without a strength per ml are never a verified match', async () => {
  const body = await search('paracetamol suspension');
  for (const g of body.groups) for (const x of g.generics) for (const m of Object.values(x.matches)) assert.notEqual(m.status, 'verified_match');
});

// ---------------------------------------------------------------- prices and provenance

test('verified brand prices come from NPPA, with pack, source and date; packs of one medicine share a card', async () => {
  const { brands: [telma] } = group(await search('telma 40'), 'Telmisartan 40 mg');
  assert.deepEqual(
    [telma.price.amount, telma.price.packCount, telma.price.packUnit, telma.price.sourceId, telma.price.effectiveFrom, telma.price.includesGst],
    [108.36, 15, 'tablet', 'nppa_brand_mrp', '2026-11-24', true],
  );
  assert.equal(telma.price.unitPrice, 7.224);
  assert.deepEqual(telma.otherPacks, [{ label: '30 tablets', amount: 216.72, unitPrice: 7.224 }]);
  assert.equal(telma.priceStatus, 'verified');
});

test('a demo brand has no price: the illustrative value is never served, and the record says it is demo data', async () => {
  const demo = group(await search('crocin 500mg'), 'Paracetamol 500 mg').brands.find((b) => b.name === 'Crocin 500mg');
  assert.equal(demo.price, null);
  assert.equal(demo.priceStatus, 'none');
  assert.equal(demo.sourceId, 'legacy_json');
  assert.equal(demo.manufacturer, null, '"Sample Pharma" is a placeholder, not a manufacturer');
});

test('an official listing replaces the demo record of the same brand, strength and form', async () => {
  const g = group(await search('telma 40'), 'Telmisartan 40 mg');
  assert.ok(!names(g.brands).includes('Telma 40'));
});

test('a brand checked from its pack can carry its printed MRP', async () => {
  await approve(brandAdapter, [
    'Brand name,Manufacturer,Composition,Dosage form,Release type,Pack size,MRP,Checked by,Notes',
    'Dolo 650,Micro Labs,Paracetamol 650 mg,Tablet,IR,Strip of 15 tablets,33.00,Test reviewer,',
  ].join('\n'), 'brands.csv');
  const { brands: [dolo] } = group(await search('dolo'), 'Paracetamol 650 mg');
  assert.deepEqual([dolo.sourceId, dolo.price.amount, dolo.price.packCount, dolo.price.sourceId, dolo.priceStatus], ['brand_review', 33, 15, 'brand_review', 'verified']);
});

// ---------------------------------------------------------------- composition accuracy

/** Every product in an answer, from groups and from "other". */
const everyProduct = (body) => [...body.groups.flatMap((g) => [...g.brands, ...g.generics.map((x) => x.product)]), ...body.other];
const saltsOf = (p) => p.salts.map((s) => s.name);

test('salt search: only medicines whose listed composition contains the salt, never a name that merely mentions it', async () => {
  const body = await search('Paracetamol');
  const products = everyProduct(body);
  assert.ok(products.length > 0);
  for (const p of products) assert.ok(saltsOf(p).includes('Paracetamol'), `${p.name} lists ${saltsOf(p).join(' + ') || 'no salts'}`);
  assert.ok(!products.some((p) => p.jaDrugCode === 'PACE'), 'its composition could not be read, so it is not shown as a paracetamol medicine');
  assert.equal(body.unconfirmed, 1, 'but the answer says one more listed product mentions it');
});

test('a combination is never classed as the salt alone', async () => {
  const body = await search('paracetamol');
  for (const g of body.groups) assert.equal(g.saltMatch, g.salts.length === 1 ? 'only' : 'combination', g.composition);
  const other = Object.fromEntries(body.other.map((p) => [p.jaDrugCode, p.saltMatch]));
  assert.equal(other.PDRO, 'only', 'paracetamol drops are paracetamol alone');
  assert.equal(other.PDRP, 'combination', 'drops with phenylephrine and chlorpheniramine are a combination');
  const both = await search('paracetamol + ibuprofen');
  assert.deepEqual(both.groups.map((g) => [g.composition, g.saltMatch]).find(([c]) => c === 'Ibuprofen 400 mg + Paracetamol 325 mg'), ['Ibuprofen 400 mg + Paracetamol 325 mg', 'only'],
    'a combination searched by both of its salts is exactly what was asked for');
});

test('a brand searched by name is shown as it is, never folded away as a combination', async () => {
  for (const q of ['Crocin', 'Dolo 650', 'combiflam']) {
    const body = await search(q);
    assert.ok(body.groups.length > 0, q);
    for (const g of body.groups) assert.equal(g.saltMatch, null, `${q}: ${g.composition}`);
  }
  const ibuprofen = await search('Ibuprofen');
  assert.equal(group(ibuprofen, 'Ibuprofen 400 mg').saltMatch, 'only');
  assert.equal(group(ibuprofen, 'Ibuprofen 400 mg + Paracetamol 325 mg').saltMatch, 'combination', 'Combiflam contains ibuprofen, with paracetamol added');
});

test('upper case, lower case, extra spaces and a partial name give the same answer', async () => {
  const strip = ({ query, ...rest }) => rest;
  const expected = strip(await search('Paracetamol'));
  for (const q of ['paracetamol', 'PARACETAMOL', '  paracetamol   ', 'parace']) assert.deepEqual(strip(await search(q)), expected, q);
});

test('spelling variants on official labels count as the same salt', async () => {
  const cetirizine = await search('Cetirizine');
  assert.ok(codes(group(cetirizine, 'Cetirizine 10 mg')).includes('CTZM'), '"Cetrizine Hydrochloride Tablets" is cetirizine');
  assert.deepEqual(names(group(cetirizine, 'Cetirizine 10 mg').brands), ['Okacet 10']);
  const typed = await search('cetrizine');
  assert.equal(typed.matchedBy, 'name', 'a spelling used on labels is a name, not a guess');
  assert.deepEqual(typed.groups.map((g) => g.key), cetirizine.groups.map((g) => g.key));
  const products = everyProduct(await search('paracetamol'));
  assert.deepEqual(saltsOf(products.find((p) => p.jaDrugCode === 'IBPS')), ['Ibuprofen', 'Paracetamol'], '"Paracetamol/Acetaminophen" is one salt with two names');
  assert.deepEqual(saltsOf(products.find((p) => p.jaDrugCode === 'NIMC')), ['Nimesulide', 'Paracetamol', 'Chlorzoxazone']);
});

test('a device is never listed as a medicine of the salt in its name', async () => {
  const body = await search('insulin');
  assert.ok(everyProduct(body).some((p) => p.jaDrugCode === 'INSG'));
  assert.ok(!everyProduct(body).some((p) => p.jaDrugCode === 'INSC'), 'an insulin cooling case contains no insulin');
  const { body: { suggestions } } = await get('/api/suggest?q=insulin');
  assert.ok(!suggestions.some((s) => s.type === 'ingredient' && /cooling/i.test(s.label)), 'nor is it suggested as an ingredient');
  const byName = await search('Insulin/Medicine Cooling Case');
  assert.deepEqual(byName.other.map((p) => p.jaDrugCode), ['INSC'], 'the device is still found by its own name');
});

test('a misspelling is read as the closest real name, and nothing that only looks similar is added', async () => {
  const exact = await search('paracetamol');
  for (const q of ['paracitamol', 'parasetamol']) {
    const body = await search(q);
    assert.deepEqual([body.matchedBy, body.correctedTo], ['similar', 'paracetamol'], q);
    assert.deepEqual(body.groups.map((g) => g.key), exact.groups.map((g) => g.key), q);
  }
  const crocine = await search('crocine');
  assert.equal(crocine.correctedTo, 'crocin');
  assert.ok(crocine.groups.length > 0);
  for (const p of everyProduct(crocine)) assert.deepEqual(saltsOf(p), ['Paracetamol'], `${p.name} is not Crocin`);
  for (const q of ['xyzrandom123', 'zzzzqq']) {
    const none = await search(q);
    assert.deepEqual([none.groups, none.other, none.matchedBy, none.unconfirmed], [[], [], null, 0], q);
  }
});

test('no medicine appears twice in one answer', async () => {
  for (const q of ['Paracetamol', 'Crocin', 'Dolo 650', 'Ibuprofen', 'Cetirizine', 'crocine']) {
    const ids = everyProduct(await search(q)).map((p) => p.id);
    assert.deepEqual(ids, [...new Set(ids)], q);
  }
});

// ---------------------------------------------------------------- misspellings, and the cost of a search

test('a close misspelling is answered, and marked as similar rather than exact', async () => {
  const body = await search('paracetmol');
  assert.equal(body.matchedBy, 'similar');
  assert.ok(body.groups.some((g) => g.composition.startsWith('Paracetamol')));
  assert.equal((await search('paracetamol')).matchedBy, 'name');
  assert.deepEqual((await search('zzzzqq')).groups, []);
});

test('a search makes a single trip to the database', async () => {
  const sql = [];
  const counted = { ...db, query: (text, params) => { sql.push(text); return db.query(text, params); } };
  const app = createApp({ db: counted, logger: { error: () => {} }, rateLimitMax: 1000, answerTtlMs: 0 }).listen(0);
  await new Promise((r) => app.once('listening', r));
  const url = `http://127.0.0.1:${app.address().port}`;
  try {
    await fetch(`${url}/api/status`); // the source status is cached, so it does not count below
    for (const q of ['telma', 'paracetamol']) {
      sql.length = 0;
      const body = await (await fetch(`${url}/api/search?q=${q}`)).json();
      assert.ok(body.groups.some((g) => g.generics.some((x) => x.product.price)), 'generics and prices are included');
      assert.equal(sql.length, 1, q);
    }
    sql.length = 0;
    await (await fetch(`${url}/api/search?q=paracetmol`)).json();
    assert.equal(sql.length, 2, 'a misspelling costs one more trip: the closest name is looked up, then searched');
  } finally {
    await new Promise((r) => app.close(r));
  }
});

test('a repeated search or suggestion is answered from memory, the same as the first time', async () => {
  const sql = [];
  const counted = { ...db, query: (text, params) => { sql.push(text); return db.query(text, params); } };
  const app = createApp({ db: counted, logger: { error: () => {} }, rateLimitMax: 1000 }).listen(0);
  await new Promise((r) => app.once('listening', r));
  const url = `http://127.0.0.1:${app.address().port}`;
  const ask = async (path) => { const res = await fetch(`${url}${path}`); return { body: await res.json(), cache: res.headers.get('cache-control') }; };
  try {
    await ask('/api/status');
    sql.length = 0;
    const first = await ask('/api/search?q=telma');
    assert.equal(sql.length, 1, 'the first search goes to the database');
    const again = await ask('/api/search?q=telma');
    assert.equal(sql.length, 1, 'the same search again does not');
    assert.deepEqual(again.body, first.body);
    assert.equal(first.cache, 'private, max-age=60', 'browsers may reuse it for a minute');
    await ask('/api/search?q=Telma');
    assert.equal(sql.length, 2, 'another spelling of the query is looked up on its own');
    sql.length = 0;
    await ask('/api/suggest?q=telm');
    await ask('/api/suggest?q=telm');
    assert.equal(sql.length, 1, 'suggestions are remembered too');
    const bad = await fetch(`${url}/api/search?q=x`);
    assert.equal(bad.status, 400);
    assert.equal(bad.headers.get('cache-control'), 'no-store', 'errors are never cached');
  } finally {
    await new Promise((r) => app.close(r));
  }
});
