# SaltSaver: developer guide

How to set up, run, test and publish SaltSaver. For what the app does and who it is for, see the [README](../README.md).

**Stack:** HTML5, CSS3, vanilla JavaScript (ES modules) and Bootstrap 5 on the front end; Node.js and an Express API; Postgres (Supabase free tier). There is no build step, and only free tools are used.

## Run locally

Node 20.12 or newer. Run `npm install` once.

**Without Supabase (quickest):** this uses a local database in `.pglite/` and loads the demo brands.

```bash
npm run dev:local            # http://localhost:3000
```

**With Supabase (free tier):**

1. Create a project at supabase.com (choose the Mumbai region), click **Connect**, and copy the **Session pooler** connection string.
2. Run `cp .env.example .env` and paste the string as `DATABASE_URL`. If your password contains `#`, `@`, `/` or `?`, URL-encode it (for example, `#` becomes `%23`).
3. Run:

```bash
npm run db:setup             # tables, ingredient aliases, demo brands
npm start                    # http://localhost:3000
npm run dev                  # the same, restarting when server code changes
npm run data:status          # what data is loaded and how fresh it is
```

Until you import the official lists, the app shows no alternatives or savings, and says why. To load real data, follow **[DATA_PIPELINE.md](DATA_PIPELINE.md)**: get the Jan Aushadhi, brand price and NPPA files, then stage, review and approve them.

## Commands

| Command | What it does |
|---|---|
| `npm start` / `npm run dev` / `npm run dev:local` | Run the site and API (Supabase / Supabase with restart on changes / local database). Only one can use a port: a second one stops and says so |
| `npm run db:setup` | Migrations, ingredient aliases, demo seed (`db:migrate`, `db:reference`, `db:seed`) |
| `npm run import:ja -- --file <csv/pdf> [--as-of YYYY-MM-DD]` | Stage a Jan Aushadhi list for review |
| `npm run import:brand-prices -- --file <csv> [--as-of YYYY-MM-DD]` | Stage branded medicine MRPs from NPPA's Pharma Sahi Daam for review |
| `npm run import:nppa -- --file <csv/pdf> [--as-of YYYY-MM-DD]` | Stage an NPPA ceiling price list for review |
| `npm run brands:template` / `npm run import:brands -- --file <csv>` | Check brand details (and the printed MRP) from the pack |
| `npm run import:list` · `import:show -- <id>` · `import:approve -- <id> --by "Name"` · `import:reject -- <id>` | Review imports. Nothing changes until approved |
| `npm run match:refresh` | Recompute stored match results after an import |
| `npm run check:sources` | Freshness check (also runs on a schedule in GitHub Actions) |
| `npm run data:status` | Show sources, import dates and counts |
| `npm test` | All tests |

## Features in detail

| | |
|---|---|
| Search | By brand, Jan Aushadhi name or ingredient, with autocomplete. A brand and its salt lead to the same comparison: one section per formulation, with the branded medicines and the generics that match them, in one answer. Indian names first; US and INN names also work (acetaminophen finds paracetamol). |
| Matching | Each candidate is a **verified match**, **needs review** (e.g. a different salt form or an unstated release type), **not equivalent**, or **not enough data**. SR, ER, XR, MR and CR never match each other or plain tablets. Names alone never produce a match. |
| Results | One card for every medicine, branded or generic: salt composition, strength, pack size, manufacturer (when listed), price, potential saving, source and date. Each price is tagged **Verified price**, **Entered by you** or **No verified price**; demo records are tagged **Demo data**. When a salt is searched, combinations are folded below it. |
| Savings | Shown at once when both prices are verified: the reference price (the brand's verified MRP, or the MRP you enter) minus the Jan Aushadhi price, in ₹ and %, after converting both to the same quantity. Only for the same salts, strengths, dosage form, route and release type, with no conflicting salt form. No figure is shown when a price, pack size or any of these is unknown. Always labelled an estimate. |
| NPPA ceiling | Shown when the formulation is scheduled, with a warning when your MRP is above it (allowing for GST). |
| Honest data | Each price shows its source and import date. A banner warns when official data is missing or stale. Missing values are shown as missing. A reminder to consult a doctor or pharmacist is shown above the results, in the basket and on every printed sheet. Where the salt is the same it also carries the PRD disclaimer (BR-02): "Generics contain identical WHO-approved active chemical salts." |
| Comparison basket | Add a medicine once from any result; kept after a refresh, on your device only. Shows the total reference price, total alternative price and total potential savings; medicines without a reference price are listed but left out of the totals. It does not order or switch medicines. Print or save as PDF. |
| Accessibility | 18px base text, A− / A / A+ sizing, light and dark themes, 44px tap targets, screen-reader announcements, mobile-first layout. |
| Roles | Patient / Senior, Caregiver, Pharmacy Buyer (compare only, no basket). |

## Tests

```bash
npm test     # front-end suite, then the server suite (in-memory Postgres, no setup needed)
```

They cover:
- **Normalisation:** strength parsing, aliases and salt forms, suffixes, dosage and release forms, pack-size unit conversion.
- **Matching:** every release-type pairing, strengths, forms and missing data.
- **Search:** that a brand and its salt give the same comparison, and that nothing unequal is compared.
- **Savings maths and the NPPA ceiling check.**
- **The import pipeline:** CSV and PDF parsing (including a layout copied from a real NPPA list), real brand price listings, diffs, approval, history, guards and download retries.
- **The API:** search, alternatives, validation and rate limiting, and that demo prices never reach users.
- **Scheduled checks and stale detection.**
- **The card, basket, roles, validation and accessibility logic.**

The front-end suite also runs in a browser at `http://localhost:3000/tests/client/`. CI runs everything on every push (`.github/workflows/test.yml`).

## Project structure

```
public/                FRONTEND: the website, and the only folder served to browsers
  index.html           front page: 3D capsule landing; its search hands off to search.html?q=…
  home.html            home page
  search.html, cart.html  search and basket pages
  assets/images/       images used by the pages
  css/                 theme, page styles, print layout
  js/                  browser-only code: pages/ (one entry per page), boot/ (every page), core/ (pure logic),
                       services/ (API, basket, storage), state/, ui/ (views)
  shared/              code the server uses too: config.js, core/ (normalise, validate, savings),
                       pharma/ (query reading, matching engine, result grouping)
api/index.js           Vercel serverless entry
server/                BACKEND: Express API (app.js), middleware/ (rate limit), queries/ (catalogue reads)
db/                    DATABASE
  connection/          Supabase / Postgres and local PGlite access
  migrations/          the schema
  seed/                demo dataset (brand names and compositions only; its prices are never shown),
                       curated ingredient names and aliases
  import/              import pipeline, importers (PMBI, NPPA, brand prices, brand review), checks,
                       files/ (CSV, PDF table, column mapping and download helpers)
  matching.js          matching against the catalogue (API and imports)
scripts/               command-line tools (see Commands)
tests/                 client/ (front-end suite and its harness), server/ (node:test), helpers/
docs/                  guides, data design, diagrams, test log, screenshots, learn/ (study guide), design/
```

Design documents:
- [DATA_ARCHITECTURE.md](DATA_ARCHITECTURE.md): the current data, search, matching and API design.
- [DATA_PIPELINE.md](DATA_PIPELINE.md): how to import and verify official data.
- [ARCHITECTURE.md](ARCHITECTURE.md), [USER_WORKFLOW.md](USER_WORKFLOW.md), [DIAGRAMS.md](DIAGRAMS.md): the original static version.

## Deploy (free)

**Vercel Hobby.** Hobby is for personal, non-commercial use.
1. Import the repository with framework preset **Other** and no build command. `vercel.json` sets the output directory to `public`, so Vercel serves only the website folder, and runs `api/index.js` for `/api/*`.
2. In **Settings → Environment Variables**, add `DATABASE_URL` with Supabase's **Transaction pooler** string (port 6543).
3. `vercel.json` runs the API in Tokyo (`"regions": ["hnd1"]`), next to the Supabase database (ap-northeast-1). If your database is elsewhere, pick the Vercel region closest to it: every search makes a trip to the database.

**GitHub Actions** (scheduled data check):
1. Add the repository secret `DATABASE_URL` (Session pooler).
2. Optionally, add the variables `PMBI_LIST_URL` and `NPPA_LIST_URL`.

See [DATA_PIPELINE.md](DATA_PIPELINE.md#7-scheduled-check).

GitHub Pages alone does not work, because the site needs its API.

## Before publishing

- **PMBI permission.** PMBI allows its material to be reproduced "after taking proper permission by sending a mail to us", with the source acknowledged. Email them before going public.
- **NPPA reuse terms.** NPPA's copyright policy (read 24 Nov 2026) allows free reproduction if it is accurate and the source is prominently acknowledged. See [DATA_PIPELINE.md](DATA_PIPELINE.md#before-you-start).
- **Load real data.** Import the official lists and check `npm run data:status`.
- **Check brands.** A brand without an official price, or whose release type is unknown, shows no saving until the user checks their strip. You can settle it for everyone from the pack (`brands:template`).
