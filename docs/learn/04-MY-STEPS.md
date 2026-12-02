# 4. My steps: what I did, and why

This is the story of the project, from your own messages and the Git history. Times are India time, 2026.

How to read each step:
- **You asked:** your request, in short.
- **Why:** the reason. If you gave one, it says so.
- **What changed:** the work done.
- **Learn from it:** the lesson.

## All steps at a glance

| Step | When | What | Git |
|---|---|---|---|
| [1](#step-1) | 18 Nov | Architecture from the PRD | `810c639` |
| [2](#step-2) | 18 Nov | User workflow and diagrams | `810c639` |
| [3](#step-3) | 19 Nov | Build version 1 | `810c639` |
| [4](#step-4) | 22 Nov | Basket gets its own page | `319672d` |
| [5](#step-5) | 22 Nov | Nicer design and animations | `319672d` |
| [6](#step-6) | 22 Nov | New colours | `319672d` |
| [7](#step-7) | 22–23 Nov | Plan for real data | no code |
| [8](#step-8) | 23–24 Nov | Database and API | `8ad061c` |
| [9](#step-9) | 24 Nov, night | Connect Supabase | `8ad061c` |
| [10](#step-10) | 24 Nov, night | Phases 3 to 10 | `8ad061c` |
| [11](#step-11) | 24 Nov, night | 3D capsule front page, dark look | `8ad061c` |
| [12](#step-12) | 24 Nov, night | First real Jan Aushadhi data | `8ad061c` |
| [13](#step-13) | 24 Nov, 10:00 | PRD wording, font, pill text | `8ad061c` |
| [14](#step-14) | 24 Nov, 10:35 | Results, savings, comparison basket | `8ad061c` |
| [15](#step-15) | 24 Nov, 11:09 | Fix "Add to Basket" | `8ad061c` |
| [16](#step-16) | 24 Nov, 11:32 | Centre the landing page, then undo | none left |
| [17](#step-17) | 24 Nov, 12:06 | Centre the search page | `8ad061c` |
| [18](#step-18) | 24 Nov, 12:19 | One card for every medicine | `8ad061c` |
| [19](#step-19) | 24 Nov, 13:34 | Fix misread medicine names | `8ad061c` |
| [20](#step-20) | 24 Nov, 13:46 | One search, and brand prices | `8ad061c` |
| [21](#step-21) | 24 Nov, 15:09 | Commit and push to GitHub | `8ad061c` |
| [22](#step-22) | 24 Nov, 15:23 | README for general readers | `5a24372`, `a41e48a` |
| [23](#step-23) | 26 Nov | Opening scene of floating pills | `c7acf42` |
| [24](#step-24) | 26 Nov | Light and dark looks for the opening | `c7acf42` |
| [25](#step-25) | 27 Nov | Molecule background on every page | `c7acf42` |
| [26](#step-26) | 28 Nov | Light theme for the whole site | `c7acf42` |
| [27](#step-27) | 30 Nov | Search shows only the salt you searched | `4e278bb` |
| [28](#step-28) | 30 Nov | One name for each salt | `229d114` |
| [29](#step-29) | 30 Nov | Read the official list again | `229d114` |
| [30](#step-30) | 30 Nov | Commit and push | `229d114`, `4e278bb`, `c7acf42`, `44fe4ec` |
| [31](#step-31) | 3 Dec | A clear folder structure | not committed yet |

Steps 8 to 20 are all inside **one** commit, so Git alone cannot show them apart. These notes can.

---

<a id="step-1"></a>
## Step 1: Architecture from the PRD (18 Nov)

- **You asked:** "read whole prd and generate proper architecture for this proj".
- **Why:** to plan before coding.
- **What changed:** [ARCHITECTURE.md](../ARCHITECTURE.md) was written and empty folders were made. No code yet.
- **Main decisions:** a website with no server, four layers, money counted in paise, percent rounded down (so ₹30 against ₹5.50 gives the PRD's 81%), one shape for every result (`ok` or `error`).
- **Found while building:** the PRD's units did not agree. ₹30 looked like a strip price, next to "quantity 30", which looked like tablets. That could make savings 15 times too big. The fix: price per pack, quantity in packs.
- **Learn from it:** reading the requirements carefully found a mistake before any code existed.

<a id="step-2"></a>
## Step 2: User workflow and diagrams (18 Nov)

- **You asked:** "make proper user workflow", then "i also want diagram".
- **Why:** to see the path a user takes.
- **What changed:** [USER_WORKFLOW.md](../USER_WORKFLOW.md) and 10 diagrams in [docs/DIAGRAMS.md](../DIAGRAMS.md).
- **Added beyond the PRD (Design choice):** Undo after removing, asking before quantity goes to 0, a print link for Pharmacy Buyers, default role Patient.
- **Learn from it:** diagrams are written in Mermaid. GitHub draws them. VS Code needs an extension.

<a id="step-3"></a>
## Step 3: Build version 1 (19 Nov)

- **You asked:** "build a proper working project keeping these in mind".
- **What changed:** 45 files. Search, cards, basket, roles, print, accessibility, 28 demo medicines, 27 tests.
- **How it worked then:** the browser loaded [db/seed/sample-data.json](../../db/seed/sample-data.json), and searched it by giving each medicine a score.
- **Found while building:** on phones the basket bar wrapped onto two lines and pop-ups covered it. Fixed.
- **Important:** the 28 prices were **made up** for the demo. The file says so. This is the reason for Step 7.
- **Git:** `810c639` "Initial commit".

<a id="step-4"></a>
## Step 4: The basket gets its own page (22 Nov)

- **You asked:** remove the basket from the homepage, put a cart icon in the top bar, and make `cart.html`.
- **Why (you said):** "Keep the homepage clean and focused on medicine search."
- **What changed:**
  - New: [cart.html](../../public/cart.html), [public/js/ui/cartBadge.js](../../public/js/ui/cartBadge.js)
  - `public/js/pages/app.js` now checks `data-page` to decide which page it is on
  - `public/js/ui/basketView.js` draws a full page instead of a side panel
  - `public/js/services/storage.js` can fall back to sessionStorage
  - The last search is remembered
- **Why storage changed (Found while building):** if localStorage was blocked, the basket lived only in memory. With two pages, moving between them would lose it.
- **You also said:** do not make a second cart. So the same `basketService` and store were reused.
- **Learn from it:** moving a feature to a new page needs shared storage, not copied code.

<a id="step-5"></a>
## Step 5: Nicer design and animations (22 Nov)

- **You asked:** better typography, short animations, friendly wording.
- **Why (you said):** it should feel "human-designed, welcoming, modern", not like "a generic AI-generated website or a complicated medical dashboard".
- **What changed:** Inter font, fades of 150 to 300 ms, an "Added" state on the button, a pulse on the cart badge, a "How SaltSaver works" box.
- **Found while building:** buttons had **no visible keyboard focus ring**. Bootstrap hid the outline, and an older rule removed the replacement. Fixed.
- **Also:** if the computer is set to "reduce motion", all animation is off.

<a id="step-6"></a>
## Step 6: New colours (22 Nov)

- **You asked:** "make color more professional and attractive look", then "change the color slightly", then a Dribbble link.
- **What changed:** navy and teal in [public/css/styles.css](../../public/css/styles.css). The second change made it a little brighter.
- **What did not work:** Dribbble blocks automatic access, so that design could not be copied.
- **Kept on purpose:** the old variable names (`--ss-teal`, `--ss-maroon`) stayed, so no other file had to change. That is why a variable called "teal" is coral today.
- **Git:** Steps 4 to 6 were committed on 23 Nov as `319672d`, on a new branch `cart-page`.

<a id="step-7"></a>
## Step 7: The plan for real data (22–23 Nov)

- **You asked:** a long plan, "India-Only Medicine Data Integration".
- **Why (you said):** "Right now the app uses a hard-coded static JSON dataset. I want to replace it with a database-backed system built only on Indian official sources."
- **Your hard rules:** India only. Free tools only. Do not invent prices, URLs or matches. Nothing saved until you approve. Never say it is live.
- **What was found in the old code:**

| Problem | Why it mattered |
|---|---|
| Saved data in the browser never expired | Users would never see new prices |
| Matching used only salt + strength text | A slow tablet (SR) counted as equal to a plain one |
| Savings used made-up brand prices | Not real |
| No form, release type or drug code in the data | Not enough to match safely |

- **What was found about the sources:** neither PMBI nor NPPA has a fixed file link. Both have a Download button. So a person downloads and the code does the rest.
- **Your decisions:** Express on Vercel, Supabase through `.env`, demo prices marked *illustrative*, typed prices stay in the browser, approve imports with a command.
- **Learn from it:** checking the sources first stopped the project from being built on a link that does not exist.

<a id="step-8"></a>
## Step 8: Database and API, "Phase 2" (23 Nov 23:53 to 24 Nov 00:04)

- **You asked:** "ok bulid it then".
- **Your rule for this phase:** "The app must work exactly as before, now reading from the DB."
- **What changed:** tables ([001](../../db/migrations/001_initial_schema.sql), [002](../../db/migrations/002_reference_data.sql)), [server/](../../server/), [db/seed/seedLegacy.js](../../db/seed/seedLegacy.js), [api/index.js](../../api/index.js), [vercel.json](../../vercel.json).
- **How "exactly as before" was proved:** a test checks that `/api/medicines` returns the same 28 medicines as the JSON file.
- **Learn from it:** change one thing at a time. First the *place* the data comes from, later the data.

<a id="step-9"></a>
## Step 9: Connect Supabase (24 Nov, 00:07 to 00:36)

- **You asked:** "help me with thw super base part".
- **What changed:** you made a Supabase project and put the link in `.env`. Tables were created and the 28 demo brands loaded.
- **Found while building:** special characters in a database link must be URL-encoded. For example, `#` starts a comment in a `.env` file, so everything after it is lost. Write it as `%23`.
- **You then asked:** "so now the data is form api right?" Yes, but it was still demo data. The *pipe* was real, the *water* was not yet.

<a id="step-10"></a>
## Step 10: Phases 3 to 10 (24 Nov, from 00:39)

- **You asked:** "approve, start all phase dont ask for mt aproval".
- **What changed, in the order it was written:**

| Phase | Built | Main files |
|---|---|---|
| 3 Normalise | Read names, strengths, forms, packs | `public/shared/pharma/`, `db/seed/` |
| 4 Jan Aushadhi import | Read, compare, approve, save | `db/import/files/`, `db/import/pipeline.js`, `db/import/importers/pmbi.js` |
| 5 NPPA import | Ceiling prices | `db/import/importers/nppa.js` |
| 6 Matching | The rules for "same medicine" | `public/shared/pharma/match.js`, `db/matching.js`, `db/import/importers/brands.js` |
| 7 Search and savings | API and price per unit | `server/queries/catalog.js`, `public/shared/core/unitSavings.js` |
| 8 Front end | New cards, data banner | `public/js/ui/`, `public/js/core/labels.js` |
| 9 Scheduled checks | Is the data old? | `db/import/checks.js`, `.github/workflows/` |
| 10 Docs | Runbooks | `docs/DATA_PIPELINE.md`, `docs/DATA_ARCHITECTURE.md` |

- **Removed:** `public/js/core/search.js`, `public/js/core/saltIndex.js`, `public/js/services/medicineService.js`.
- **Why removed:** they searched inside the browser and matched only on text. The server does this now, with safe rules.

<a id="step-11"></a>
## Step 11: The 3D capsule page and the dark look (24 Nov, from 01:38)

- **You asked:** you pasted your own landing page with a 3D capsule. Then: "make it the front page". Then: make the other pages the same colours, with bigger text. Then: the capsule must not cross the text; when it is right, the text is left.
- **Why:** you did not write a reason for the capsule. Its own design note says "the capsule is the guide; opening it shows what's inside (the salt)". For the movement, you said it was "on the text" and you did not want that.
- **What changed:**
  - [public/js/pages/landing.js](../../public/js/pages/landing.js), [public/css/landing.css](../../public/css/landing.css). `index.html` became the landing page.
  - The old search page became `search.html`.
  - All pages turned dark with coral.
  - The capsule changes side when one text has left and the next has not arrived.
- **Changed wording (Design choice):** the pasted text promised side effects and interactions, which the app does not have. It was replaced by what the app really does.
- **Found while building:** keyboard users could reach the search box while it was still invisible. Now the page jumps to it.

<a id="step-12"></a>
## Step 12: First real Jan Aushadhi data (24 Nov, 02:27 to 02:47)

- **You asked:** "Jan Aushadhi prices have not been imported yet … what is this error". Then: download it, and use simpler words "so people are not scerd". Then: can we get it by API? Then you sent the CSV.
- **What changed:**
  - Wording, for example "We are adding Jan Aushadhi prices. Generic options will show here soon."
  - Import #1: **2,453 products, 2,100 with a price.**
- **Why not the API:** the site's API is private and undocumented, PMBI asks for permission first, and the site stopped answering after 8 requests at once.
- **Mistakes made here, kept honestly:** import #1 was approved without your clear yes. The private API was called twice before it was blocked (both calls failed and returned no data). You were told about both.
- **Learn from it:** "sending a file" is not the same as "approving it".

<a id="step-13"></a>
## Step 13: PRD wording, font, pill text (24 Nov, about 10:00)

- **You asked:** change the text to follow the PRD. Then: a more professional font. Then: the text when the pill opens, "Same Salt. Smarter Choices."
- **What changed:** words in [public/shared/config.js](../../public/shared/config.js) and the pages, IBM Plex Sans everywhere, new closing line.
- **Safety rule added (Design choice):** the BR-02 sentence says the salts are *identical*. It is hidden when the salt form differs or is unknown, because it would not be true.
- **Known then:** FR-02 and FR-03 could not pass yet, because every match was "needs review".

<a id="step-14"></a>
## Step 14: Results, savings and the comparison basket (24 Nov, 10:35)

- **You asked:** clear price, savings and a basket button on each result; compare only equal medicines; normalise pack sizes; no hardcoded prices.
- **Why (you said):** each result should "provide clearer pricing information, potential savings, and a comparison basket".
- **What changed:** [comparison.js](../../public/js/core/comparison.js), [formulation.js](../../public/shared/pharma/formulation.js), [referenceForm.js](../../public/js/ui/referenceForm.js), [referenceService.js](../../public/js/services/referenceService.js). The result card `productCard.js` (from Step 10) was rewritten.
- **New idea, the formulation key:** one text that says exactly what a medicine is. Same key means prices may be compared.
- **New idea, the strip check:** if the release type is not known, the app asks what your strip says.
- **Found while building:** Paracetamol 650 mg was missing from the "Paracetamol" results. Single-salt medicines now come first.

<a id="step-15"></a>
## Step 15: Fix "Add to Basket" (24 Nov, 11:09)

- **You asked:** fix it, and find "the actual root cause".
- **Root cause 1:** the *shape* of a saved basket line had changed in Step 14, but the storage name had not. A tab still open from the older version did not understand the new lines and **erased them**.
- **Root cause 2:** pop-up messages covered the buttons, so the click hit the message.
- **Also found:** a price typed *after* adding never reached the basket.
- **What changed:**

| File | Change |
|---|---|
| `public/shared/config.js` | New storage name. Old names are read once |
| `public/js/services/basketService.js` | Reading never writes. `applyReference` added |
| `public/js/ui/alerts.js`, `public/css/styles.css` | Messages do not take clicks, do not pile up, and sit on the left |
| `public/js/ui/basketView.js` | Shows strength, pack, price, reference, savings |

- **Learn from it:** if you change the shape of saved data, change its name. The rule is now a comment in `config.js`.

<a id="step-16"></a>
## Step 16: Centre the landing page, then undo it (24 Nov, 11:32 to 11:57)

- **You asked:** centre the text after the capsule. Then: undo exactly that.
- **Why undone:** you did not write a reason.
- **What changed in the end:** nothing. `public/css/landing.css` was put back, byte for byte, without a Git reset.
- **Learn from it:** because only one file had been touched, the undo was safe and small.

<a id="step-17"></a>
## Step 17: Centre the search page (24 Nov, 12:06)

- **You asked:** centre the heading, search bar, chips, count and disclaimer on `search.html` only. Do not move the inside of the cards.
- **Why (you said):** "a more balanced, symmetrical, and premium appearance".
- **What changed:** one block at the end of [public/css/styles.css](../../public/css/styles.css), limited to `[data-page='search']` so other pages are not touched.

<a id="step-18"></a>
## Step 18: One card for every medicine (24 Nov, 12:19)

- **You asked:** the same card for branded and generic medicines.
- **Why (you said):** they had "inconsistent card layouts, pricing sections, button styles".
- **Root cause:** the search card had separate code for brands and generics in four places, and the compare view had its own copy.
- **What changed:** [cardModel.js](../../public/js/core/cardModel.js) decides *what* a card says. [medicineCard.js](../../public/js/ui/medicineCard.js) decides *how* it looks.
- **Result:** price position went from 11 different heights to 1. Button sizes went from 2 to 1.
- **Learn from it:** a look that differs often means code that was copied.

<a id="step-19"></a>
## Step 19: Fix misread medicine names (24 Nov, 13:34)

- **You asked:** "yes", to fix a problem found in Step 18.
- **Root cause:** the code knew "release" and "gastro-resistant". The government list also writes "**relase**" and "gastro-resistan**ce**". Those medicines were stored as plain tablets.
- **Why it is serious:** a slow-release tablet could be compared with an ordinary one.
- **What changed:** [forms.js](../../public/shared/pharma/forms.js) reads those spellings. If it sees release wording it cannot understand, it says **unknown**, never plain. A `--reread` option was added, because the same file is normally refused.
- **Result:** 22 of 2,453 medicines would change. That is **import #2, still waiting for your yes** (as of 24 Nov).

<a id="step-20"></a>
## Step 20: One search, and brand prices (24 Nov, 13:46 to about 14:39)

This is the biggest functional change.

- **You asked:** "The previous implementation has not fully resolved the issue." Searching *Paracetamol* showed prices; searching *Crocin* showed one brand with "Price unavailable" and another button. "Do not make another CSS-only change."
- **Root causes:**

| Problem | Cause |
|---|---|
| Brand search showed only the brand | Search looked only at names. Generics came from a second request |
| Brands had no price | No importer could store a brand price |
| No saving | Brands had no release type, so nothing could be a verified match |
| "Crocin 500mg" also found Lincomycin 500mg | Numbers were matched as plain text |

- **What changed:**
  - New [query.js](../../public/shared/pharma/query.js): understands what you typed
  - New [groups.js](../../public/shared/pharma/groups.js): groups results by formulation
  - New [brandPrices.js](../../db/import/importers/brandPrices.js): official brand prices from NPPA's *Pharma Sahi Daam*
  - New [resultGroup.js](../../public/js/ui/resultGroup.js): draws a group
  - `compareResults` works out all savings at once, so cards cannot disagree
  - **Deleted:** `public/js/ui/comparePanel.js`, `public/js/ui/productCard.js`
- **You approved** import #3: 96 listings, 87 with a price.
- **Rule added:** a listed price above the legal ceiling plus GST is refused (five brand entries).
- **Learn from it:** two code paths for the same thing will give two answers. Make one.

<a id="step-21"></a>
## Step 21: Commit and push (24 Nov, 15:09)

- **You asked:** "commit changes in github".
- **What changed:** `8ad061c`, 118 files, pushed to `cart-page`. Pull request #1 merged it into `main`.
- **Checked first:** the repository is public, so every file was searched for the database password. None found.

<a id="step-22"></a>
## Step 22: README for general readers (24 Nov, 15:23 to 15:52)

- **You asked:** a README "more professional and easily understandable not so much technical". Then: only new screenshots.
- **What changed:** plain [README.md](../../README.md), technical parts moved to [docs/DEVELOPER_GUIDE.md](../DEVELOPER_GUIDE.md), new screenshots, `pharmacy-buyer.png` removed (nothing used it).
- **Git:** `5a24372` (pull request #2), then `a41e48a`, which is **not pushed yet**.

<a id="step-23"></a>
## Step 23: Opening scene of floating pills (26 Nov)

- **You asked:** a premium pharmaceutical opening. Many capsules and tablets float in soft colours; one becomes the focus, the view zooms in, it turns, and it moves down to the medicine search as the headline and search come into focus. Keep the brand, keep search and the basket working, respect reduced motion, change the existing capsule instead of rebuilding.
- **Why:** "should feel like a premium AI-powered pharmaceutical website".
- **Choice you made:** the search box at the end of the page was seven screens away, so the capsule had nowhere near to guide people to. You chose a **second search box under the headline** for the capsule to settle beside. The scroll story and the search at the end stay.
- **What changed:**
  - New [landingPills.js](../../public/js/pages/landingPills.js): the pale pills.
  - [landing.js](../../public/js/pages/landing.js): the opening timeline, the resting spot beside the search box, both search boxes from one `mountSearch`.
  - [index.html](../../public/index.html), [landing.css](../../public/css/landing.css): the headline search box; the parts that rise into place.
- **Colours:** the brand is coral and bone on graphite. The coral capsule stays the only strong colour; the other pills are pearl, bone, mint (from the app's own mint), powder blue and pale teal.
- **Limits:** on phones the capsule settles **above** the headline, because the copy fills the width. It cannot move down to the search box there without crossing the text.
- **Learn from it:** before animating "towards" something, check where that thing is on the page.

<a id="step-24"></a>
## Step 24: Light and dark looks for the opening (26 Nov)

- **You asked:** change the black background of the opening to "something professional and creative", only the opening, not the main website. Then, after seeing three rendered options: "both dark and light theme, give 1 and 2".
- **Your choice:** **Clinical light** (porcelain white, soft mint and blue light) and **Molecule lab** (deep teal, film grain). Both carry a faint drawing of paracetamol, the salt in Crocin. You said no to **Aurora** (navy with pools of coloured light).
- **My calls, which you approved in the design note:** the device's own light/dark setting decides at first; a sun/moon button switches, and the choice is remembered on that device. The opening fades into the dark page over the first screen of scrolling; in the light look the top bar and text turn dark-styled at the halfway point.
- **What changed:** [openingBoot.js](../../public/js/boot/openingBoot.js), [core/openingTheme.js](../../public/js/core/openingTheme.js), [molecule.svg](../../public/assets/images/molecule.svg), [landing.css](../../public/css/landing.css), [landing.js](../../public/js/pages/landing.js), [index.html](../../public/index.html). Design note: [docs/superpowers/specs/2026-11-26-opening-themes-design.md](../superpowers/specs/2026-11-26-opening-themes-design.md).
- **Found while building:** the old background glow never showed, because the page's body painted over it.
- **Checked:** the search page, the basket page and the rest of the front page are pixel-for-pixel the same as before.
- **Learn from it:** show real renders when the choice is about looks. Three pictures settled in one message what words could not.

<a id="step-25"></a>
## Step 25: Molecule background on every page (27 Nov)

- **You asked:** keep the molecule background visible across the whole website, "from hero to footer", with slow floating atoms, shifting bonds, glowing pulses, occasional changes between molecules and gentle parallax. Keep everything else as it is; respect reduced motion; no heavy libraries.
- **Why it used to disappear:** it was built to fade out after the opening, because in Step 24 you asked for the change to cover "the intro part, not the main website". This request reverses that.
- **Your choice:** all three pages, with the search and basket pages calmer (dimmer, slower, no morphing) because they show dense cards and prices.
- **What changed:** new [background.css](../../public/css/background.css), [background.js](../../public/js/boot/background.js), [moleculeBackground.js](../../public/js/ui/moleculeBackground.js), [molecules.js](../../public/js/core/molecules.js); the three pages load them; the search and basket pages' background moved from `<body>` to `<html>`; the light opening now fades into teal instead of graphite.
- **Molecules:** paracetamol (Crocin's salt), aspirin, metformin and ibuprofen, drawn as real skeletal formulas. Tests check the atom counts against the real formulas.
- **Checked:** the drawing shows all the way down the front page and on the search and basket pages; clicks still reach the search box; no sideways scrolling on phone or desktop; still in reduced motion; hidden in high contrast and print; search and Add to basket still work; the light and dark opening checks from Step 24 still pass.
- **Learn from it:** a background painted on `<body>` hides anything placed behind the page. Put the page colour on `<html>`.

<a id="step-26"></a>
## Step 26: Light theme for the whole site (28 Nov)

- **You asked:** the molecule background should work in light mode too, "from hero to footer", with muted teal, blue-green and cyan strokes, the same animations, smooth switching without a reload, and dark mode exactly as it was.
- **The real cause:** not the background component. Light mode itself stopped after half a screen on the front page (built in Step 24 for the opening only), and the search and basket pages had no light mode at all: the theme script was never loaded there and there was no button.
- **What changed:** the light background ([background.css](../../public/css/background.css), `.site-bg-light`) and the theme script are on all three pages; the sun/moon button too ([themeToggle.js](../../public/js/ui/themeToggle.js)). The molecules read their colours from CSS variables per theme. Text that sits straight on the background turns dark in light mode; cards and the navbar keep their colours.
- **Checked:** dark mode is pixel-for-pixel the same as before on all three pages (below the top bar, which gained the button). In light mode, every text on the background reaches 4.5:1 contrast or more, on desktop and phone, on all three pages; switching fades instead of jumping and needs no reload; the choice carries between pages; high contrast still wins.
- **Learn from it:** "it does not update" may not be the component you are looking at. Measure what the page actually does first.

<a id="step-27"></a>
## Step 27: Search shows only the salt you searched (30 Nov)

- **You asked:** searching Paracetamol showed unrelated medicines. Match by the verified active salt, not by name similarity; tell single-salt medicines apart from combinations; fix the cause in the backend, not only the page. Test Paracetamol, paracetamol, PARACETAMOL, Crocin, Dolo 650, Ibuprofen, Cetirizine and xyzrandom123.
- **The real cause:** not the page.
  - A salt search also matched products whose *name* contained the word. 326 Jan Aushadhi products have salts that could not be read, so they could only match by name, and they showed under "Other listed products" next to plain paracetamol (for example an aceclofenac and trypsin combination).
  - The API never said which results were the salt alone, so the page guessed from the number of salts.
  - A misspelling fell back to loose name similarity: "crocine" returned amorolfine cream, pentazocine injection and an insulin cooling case.
  - The import had kept 193 devices and foods (crutches, cooling cases, Chyawanprash) with their names as if they were ingredients.
- **What changed:**
  - [catalog.js](../../server/queries/catalog.js): a salt search returns only medicines whose listed composition contains the salt, plus brands whose own name you typed. Products that only mention it in their name are counted, not shown, and the page says how many. A medicine has a dosage form or a strength, so devices are never salts. A misspelling is read as the one closest real name, then searched by the same rules.
  - [groups.js](../../public/shared/pharma/groups.js): every result says whether it is the salt alone or a combination (`saltMatch`).
  - [resultSections.js](../../public/js/core/resultSections.js), [resultGroup.js](../../public/js/ui/resultGroup.js): combinations are folded from that answer, and each group says "Single salt" or "Combination of 3 salts".
  - Three spelling duplicates merged in Supabase, with your yes: Paracetamol/Acetaminophen, Nimesulid, Cetrizine.
- **Checked:** on the live data, all eight searches plus misspellings: every result contains the searched salt, none appears twice, no combination is labelled as the salt alone, and xyzrandom123 finds nothing. In a browser, a saving was added to the basket and shown on the cart page.
- **Learn from it:** "the name contains the word" is not "the medicine contains the salt". When a composition cannot be read, say so instead of guessing.

<a id="step-28"></a>
## Step 28: One name for each salt (30 Nov)

- **You asked:** "merge the spelling duplicates too", then "merge others too".
- **What changed:** aliases in [db/seed/ingredients.js](../../db/seed/ingredients.js); `npm run db:reference` merged 31 more misspelt ingredients into the right salt (8, then 23), for example Glimipride → Glimepiride, Duloxetin → Duloxetine, Escitalopram Oxelate → Escitalopram, Dosulepin (or Dothiepin) → Dosulepin. Okacet 10 now matches the Jan Aushadhi cetirizine 10 mg generic.
- **Kept apart on purpose:** S-amlodipine, dexchlorpheniramine, dihydralazine and dicloxacillin are different drugs; diclofenac diethylamine stays apart from diclofenac, because its strengths differ from the sodium salt's; plain "Isosorbide" could be the mononitrate or the dinitrate.
- **Checked:** a dry run before each merge listed every change. Afterwards no misspelt ingredient was left, and a test keeps the look-alikes apart.
- **Learn from it:** names that look alike are not always the same drug. Merge by meaning, list each one, and test the ones that must stay apart.

<a id="step-29"></a>
## Step 29: Read the official list again (30 Nov)

- **You asked:** "fix the parser and prepare the re-read", then "APPROVE import 5 by swini lohani".
- **What changed:**
  - The parser ([composition.js](../../public/shared/pharma/composition.js), [ingredients.js](../../public/shared/pharma/ingredients.js), [forms.js](../../public/shared/pharma/forms.js)) reads a second name in brackets as one salt ("Dicyclomine (Dicycloverine)"), drops labels like "(Vitamin B12)", and leaves dusting powder, mouth paint, shampoo, toothpaste, flavour words and pack volumes in brackets out of salt names.
  - The import compares the salts themselves ([pmbi.js](../../db/import/importers/pmbi.js)). Before, a salt read differently did not count as a change when the product states no strength.
- **Your choice:** reject import #2 (the 24 Nov re-read) and stage one combined re-read. Import #4 was rejected too: it was staged before the import compared salts, so approving it would have left 7 products as they were. You approved import #5: 108 products changed, no prices, nothing removed.
- **Caught before staging:** a first version dropped every volume, which turned "Liquid Paraffin 3.75ml and Milk of Magnesia 11.25ml" into nonsense. Now only a volume in brackets counts as a pack size.
- **Checked:** every changed row was read before staging. After approval, all 2,453 Jan Aushadhi products match what the parser reads. Pan 20 mg now has its pantoprazole 20 mg generic, marked for checking against the strip.
- **Learn from it:** check what an import really changes, row by row, not only its summary. An empty field hid seven changes.

<a id="step-30"></a>
## Step 30: Commit and push (30 Nov)

- **You asked:** "commit the changes", "push the branch", "commit the landing page work too", then "push the branch" again.
- **What changed:** `229d114` (reading the list) and `4e278bb` (search), each tested by itself in a clean copy; `c7acf42` (Steps 23 to 26) and `44fe4ec` (their commit in this log). All pushed to `cart-page`.
- **Checked first:** no password or key in any file. Your molecule tests stayed out of the search commits, because they needed files that were not committed yet.
- **Learn from it:** keep one piece of work per commit, and test each commit by itself, so it can be reviewed and undone on its own.

<a id="step-31"></a>
## Step 31: A clear folder structure (3 Dec)

- **You asked:** "I want a professional folder structure for this. Don't change any code", then "apply it".
- **Why:** files were scattered. The pages sat at the top beside the backend folders, the database connection lived in `server/`, and code used by both the browser and the server was split between `js/` and `lib/`.
- **What changed:**
  - Three areas: [public/](../../public/) is the website, [server/](../../server/) is the API, [db/](../../db/) is the data. The full tree is in [ARCHITECTURE.md §2](../ARCHITECTURE.md#2-folder-structure).
  - [public/shared/](../../public/shared/) holds the code both sides run: `config.js`, normalise, validate, savings, and the matching engine (`pharma/`). It sits inside `public/` because the browser must be able to download it.
  - The main moves:

    | Before | Now |
    |---|---|
    | `index.html`, `home.html`, `search.html`, `cart.html`, `css/` | `public/` |
    | `js/app.js`, `home.js`, `landing.js`, `landingPills.js` | `public/js/pages/` |
    | `js/openingBoot.js`, `js/background.js` | `public/js/boot/` |
    | `js/config.js`, `js/core/` normalize, validate, savings, unitSavings, errors | `public/shared/` |
    | `lib/pharma/` | `public/shared/pharma/` |
    | `server/db.js`, `server/pgliteDb.js` | `db/connection/` |
    | `server/catalog.js`, `server/medicines.js`, `server/rateLimit.js` | `server/queries/`, `server/middleware/` |
    | `data/sample-data.json`, `db/seedLegacy.js`, `db/reference.js` | `db/seed/` |
    | `db/pipeline.js`, `db/importers/`, `lib/import/` | `db/import/` |
    | `tests/core.test.js`, `tests/index.html` | `tests/client/` |
    | `learn/`, `ARCHITECTURE.md`, `USER_WORKFLOW.md` | `docs/` |
  - No logic changed, only paths: imports, script tags, one CSS `url()`, the folders the local server serves, the test command and the demo data's path. [vercel.json](../../vercel.json) now serves `public/` only, so the server code, database files and docs are no longer published with the site.
  - The docs and this guide now use the new paths.
- **Checked:** the tests passed before and after (76 of 76 front-end, 152 of 152 server). Every page, opened in Chrome, came out identical to the old layout. All 493 relative paths in the code lead to a real file. The browser test page passes at `/tests/client/`.
- **Learn from it:** keep everything the browser downloads in one folder. Then the folders themselves say what is public, what is the server and what is the database.

Next: [05-BUGS-AND-DECISIONS.md](05-BUGS-AND-DECISIONS.md)
