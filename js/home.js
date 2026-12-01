/**
 * Home page (home.html): the hero, comparisons, savings, basket and feature sections, and the footer.
 * The capsule intro is a separate page (index.html, js/landing.js); this file does not import it.
 *
 * Everything shown comes from SaltSaver's own API and the basket saved on this device, worked out
 * with the same code as the search and basket pages:
 *   hero search    → services/catalogService.js suggestNames(), then search.html?q=… (as the intro's search boxes)
 *   Compare Prices → the medicines in the basket, each against its brand: core/comparison.js basketLineComparison()
 *                    on their current official records (catalogService.js getProducts())
 *   examples       → FEATURED brands, searched live and compared with compareResults(): the hero figure, the
 *                    savings bars and the feature previews (only verified matches get a saving)
 *   totals         → services/basketService.js calculateTotalSavings() (core/basketMath.js)
 *   prices         → services/livePrices.js, refreshed from the official lists like the basket page
 *   data sources   → services/dataService.js + ui/dataBanner.js (the footer line)
 *   top bar        → ui/sectionSpy.js underlines the section being read
 *   role           → ui/roleSelector.js, the same pop-up as the search and basket pages: the first thing
 *                    here when a visit starts on this page
 * Nothing is made up: a comparison that cannot be loaded, or has no verified saving, is not shown.
 * Whatever is shown about the basket is worked out again from the basket each time it changes (here, in
 * another tab, or by Reset demo), so nothing from an earlier basket can stay on the page.
 */
import { apiGet } from './services/api.js';
import { suggestNames, getProducts, isAbort } from './services/catalogService.js';
import { loadDataStatus, getDataStatus } from './services/dataService.js';
import { renderDataBanner } from './ui/dataBanner.js';
import * as storage from './services/storage.js';
import { initBasket, updateQuantity, removeFromBasket, restoreItem, calculateTotalSavings, basketKey } from './services/basketService.js';
import { fetchLivePrices } from './services/livePrices.js';
import { compareResults, comparesWithBrandMrp, basketLineComparison, isBrandLine } from './core/comparison.js';
import { mountSectionSpy } from './ui/sectionSpy.js';
import { mountRoleSelector, openRoleSelector, needsRoleChoice } from './ui/roleSelector.js';
import { initStore, getState, setState, subscribe } from './state/store.js';
import { packText } from './core/cardModel.js';
import { isValidRole, can, DEFAULT_ROLE } from './core/roles.js';
import { formatINR } from './core/sanitize.js';
import { toPaise } from './core/savings.js';
import { normalizeText } from './core/normalize.js';
import { saltNames, strengthText, unitText, perUnitText, formatDate, sourceLabel, formLine, releaseName } from './core/labels.js';
import { STORAGE_KEYS, MESSAGES, SEARCH, SUGGEST, EXAMPLE_QUERIES } from './config.js';
import { el, icon, renderInto, $ } from './ui/dom.js';
import { stepper } from './ui/stepper.js';

/** Brands shown as worked examples: each is searched live, and shown only with a verified saving. */
const FEATURED = Object.freeze(['Telma 40', 'Atorva 20']);

const noLivePrices = () => ({ livePrices: new Map(), liveReferences: new Map() });

const state = {
  featured: null, // null while loading, [] when none could be shown
  basket: [],
  live: noLivePrices(),
  refresh: 'idle', // idle | loading | done | failed
  compare: 'idle', // idle | loading | done | failed: the official records for Compare Prices
  removed: null, // the last removed line, for Undo
};

const readRole = () => {
  const role = storage.getJSON(STORAGE_KEYS.role);
  return isValidRole(role) ? role : null;
};
// No role chosen yet: the basket service's own default (patient), as on the search page before the role pop-up.
const currentRole = () => readRole() ?? DEFAULT_ROLE;
const perUnit = (price) => (price?.packCount > 0 ? Math.round(toPaise(price.amount) / price.packCount) : null);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const say = (text) => {
  const live = $('#h-basket-status');
  if (live) live.textContent = text;
};

/* ---------- hero search: suggestions from /api/suggest, results on the search page ---------- */

const TYPE_LABEL = Object.freeze({ brand: 'Branded', generic: 'Jan Aushadhi generic', ingredient: 'Active salt' });
const searchUrl = (text) => `search.html?q=${encodeURIComponent(text.trim())}`;

function mountHeroSearch() {
  const box = $('.h-search');
  if (!box) return;
  const form = $('form', box);
  const input = $('input', box);
  const list = $('#h-suggest');
  const status = $('#h-suggest-status');
  let timer;
  let seq = 0;
  const close = () => {
    list.hidden = true;
  };
  const show = (...items) => {
    renderInto(list, items);
    list.hidden = false;
  };
  const info = (text) => el('li', {}, el('span', { class: 'info' }, text));

  async function suggestFor(raw) {
    const q = raw.trim();
    const mine = ++seq;
    if (normalizeText(q).length < SEARCH.minChars) {
      close();
      status.textContent = '';
      return;
    }
    try {
      const suggestions = await suggestNames(q);
      if (mine !== seq) return;
      if (!suggestions.length) {
        show(info(`No suggestions for “${q}”. Press Search to look it up anyway.`));
        status.textContent = 'No suggestions.';
        return;
      }
      show(
        suggestions.map((s) => {
          const value = s.value ?? s.label;
          return el('li', {}, el('a', { href: searchUrl(value) }, el('span', {}, s.label), el('em', {}, TYPE_LABEL[s.type] ?? '')));
        }),
        el('li', {}, el('a', { href: searchUrl(q), class: 'all' }, `See all results for “${q}”`)),
      );
      status.textContent = `${suggestions.length} ${suggestions.length === 1 ? 'suggestion' : 'suggestions'}.`;
    } catch (error) {
      if (isAbort(error) || mine !== seq) return;
      show(info(error.message));
      status.textContent = error.message;
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => suggestFor(input.value), SUGGEST.debounceMs);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearTimeout(timer);
    const q = input.value.trim();
    if (normalizeText(q).length < SEARCH.minChars) {
      show(info(MESSAGES.TOO_SHORT));
      status.textContent = MESSAGES.TOO_SHORT;
      input.focus();
      return;
    }
    window.location.assign(searchUrl(q));
  });
  $('#h-frequent').append(...EXAMPLE_QUERIES.map((q) => el('button', { type: 'button', onClick: () => {
    input.value = q;
    input.focus();
    suggestFor(q);
  } }, q)));
  document.addEventListener('click', (event) => {
    if (!box.contains(event.target)) close();
  });
  box.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !list.hidden) {
      close();
      input.focus();
    }
  });
  // Arrow keys move between the input and the suggestions; Tab moves on as usual.
  const links = () => (list.hidden ? [] : [...list.querySelectorAll('a')]);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' && links().length) {
      event.preventDefault();
      links()[0].focus();
    }
  });
  list.addEventListener('keydown', (event) => {
    const all = links();
    const at = all.indexOf(document.activeElement);
    if (at < 0 || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowDown') all[Math.min(at + 1, all.length - 1)].focus();
    else (at === 0 ? input : all[at - 1]).focus();
  });
  // Tabbing out of the search box closes the list. Only when focus lands on another element:
  // Safari does not focus a clicked link, and outside clicks are handled above.
  box.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !box.contains(event.relatedTarget)) close();
  });
}

/* ---------- comparisons ---------- */

async function loadFeatured() {
  const answers = await Promise.allSettled(FEATURED.map((q) => apiGet('search', { q })));
  const picks = [];
  answers.forEach((answer, i) => {
    if (answer.status !== 'fulfilled' || !Array.isArray(answer.value?.groups)) return;
    const body = answer.value;
    const { brands } = compareResults(body);
    const wanted = normalizeText(FEATURED[i]);
    const options = [];
    for (const group of body.groups) {
      for (const brand of group.brands) {
        const view = brands.get(brand.id);
        if (view?.saving.ok && view.saving.cheaper && view.generic) options.push({ query: FEATURED[i], group, brand, view });
      }
    }
    const pick = options.find((o) => normalizeText(o.brand.name).startsWith(wanted)) ?? options[0];
    if (pick) picks.push(pick);
  });
  return picks;
}

/** "Cardiovascular System (CVS)" → "Cardiovascular"; otherwise the dosage form. */
function categoryOf(c) {
  const group = c.view.generic.therapeuticGroup?.replace(/\s*\(.*\)\s*$/, '').replace(/\s+system$/i, '').trim();
  return group || formLine(c.brand) || 'Medicine';
}

const packLine = (price) => {
  const unit = perUnit(price);
  return `${packText(price) ?? 'Per pack'}${unit ? `, ${formatINR(unit)} ${perUnitText(price.packUnit)}` : ''}`;
};

/** One medicine of the basket: its brand against its Jan Aushadhi generic. */
function compareCard(c) {
  const { brand, view } = c;
  const generic = view.generic;
  const s = view.saving;
  return el('article', { class: 'h-card h-cmp', aria: { label: `${brand.name} compared with ${generic.name}` } },
    el('header', { class: 'h-cmp-head' },
      el('h3', { class: 'h-cmp-title' },
        el('span', { class: 'h-cmp-tag' }, categoryOf(c)),
        el('span', { class: 'h-cmp-salt' }, saltNames(brand) ?? brand.name),
        el('span', { class: 'h-cmp-strength' }, `Strength: ${[strengthText(brand), formLine(brand)].filter(Boolean).join(' ')}`)),
      el('span', { class: 'h-match' }, icon('check-circle'), 'Same Active Salt')),
    el('div', { class: 'h-cmp-body' },
      el('div', { class: 'h-panel brand' },
        el('div', {}, el('span', { class: 'h-caps' }, 'Branded medicine'), el('h4', {}, brand.name), el('p', { class: 'meta' }, `${sourceLabel(brand.sourceId)} · ${packText(brand.price) ?? 'Pack not listed'}`)),
        el('div', { class: 'h-panel-foot' },
          el('span', { class: 'k' }, brand.price.includesGst ? 'Brand MRP, incl. taxes' : 'Brand MRP'),
          el('span', { class: 'h-price struck' }, formatINR(toPaise(brand.price.amount))))),
      el('div', { class: 'h-panel gen' },
        el('span', { class: 'h-save-badge' }, `Save ${s.percent}%`),
        el('div', {},
          el('span', { class: 'h-caps' }, 'Verified Jan Aushadhi generic'),
          el('h4', {}, generic.name),
          el('p', { class: 'meta' }, `${generic.jaDrugCode ? `Drug code ${generic.jaDrugCode} · ` : ''}${packText(generic.price) ?? 'Pack not listed'}`)),
        el('div', { class: 'h-panel-foot' },
          el('div', {}, el('span', { class: 'k' }, 'Jan Aushadhi MRP'), el('span', { class: 'h-price' }, formatINR(toPaise(generic.price.amount)))),
          el('span', { class: 'h-saving' }, `−${formatINR(s.saving)} on ${unitText(s.unit, s.count)}`))),
      el('div', { class: 'h-cmp-side' },
        el('dl', { class: 'h-facts' },
          el('div', {}, el('dt', {}, 'Active salt:'), el('dd', {}, saltNames(generic) ?? '—')),
          el('div', {}, el('dt', {}, 'Release:'), el('dd', {}, generic.releaseType ? capital(releaseName(generic.releaseType)) : '—')),
          el('div', {}, el('dt', {}, 'Per tablet:'), el('dd', { class: 'mint' }, `${formatINR(perUnit(brand.price))} → ${formatINR(perUnit(generic.price))}`)),
          el('div', {}, el('dt', {}, 'Prices updated:'), el('dd', {}, formatDate(generic.price.updatedAt) || '—'))),
        el('div', { class: 'h-cmp-actions' },
          el('a', { class: 'h-btn h-btn-added', href: '#basket' }, icon('check2'), 'In your basket'),
          el('a', { class: 'h-cmp-more', href: searchUrl(c.query) }, 'See all results')))));
}

/* ---------- Compare Prices: the medicines in the basket ---------- */

/**
 * The official records behind Compare Prices, by basket line: a comparison, or null when the line cannot
 * be compared there. Only lines still in the basket are kept (loadComparisons drops the rest first), and
 * the cards are picked from the basket on every render, so a medicine that leaves the basket, or a basket
 * cleared by Reset demo, disappears from Compare Prices at once.
 */
const comparisons = new Map();
const lineKey = (line) => `${line.productId}|${line.alternativeId}`;
let compareSeq = 0;

/** Fetches the records of basket lines not compared yet, and forgets lines no longer in the basket. */
async function loadComparisons() {
  const seq = ++compareSeq;
  const lines = state.basket.filter(comparesWithBrandMrp);
  const wanted = new Set(lines.map(lineKey));
  for (const key of [...comparisons.keys()]) if (!wanted.has(key)) comparisons.delete(key);
  const missing = lines.filter((line) => !comparisons.has(lineKey(line)));
  state.compare = missing.length ? 'loading' : 'done';
  renderCompare();
  if (!missing.length) return;
  try {
    const found = await getProducts([...new Set(missing.flatMap((line) => [line.productId, line.alternativeId]))]);
    if (seq !== compareSeq) return; // the basket changed meanwhile; the newer load fills it in
    const products = new Map(found.map((p) => [p.id, p]));
    for (const line of missing) {
      const c = basketLineComparison(line, products);
      comparisons.set(lineKey(line), c && { ...c, query: c.brand.name });
    }
    state.compare = 'done';
  } catch {
    if (seq !== compareSeq) return;
    state.compare = 'failed';
  }
  renderCompare();
}

function renderCompare() {
  const host = $('#h-compare');
  if (!host) return;
  host.setAttribute('aria-busy', String(state.compare === 'loading'));
  const notice = (text, link) => el('div', { class: 'h-card h-cmp-empty' }, el('p', { class: 'h-muted' }, text), link);
  const toSearch = el('a', { class: 'h-btn h-btn-coral', href: 'search.html' }, 'Search Medicines', icon('arrow-right'));
  if (!can(currentRole(), 'addToBasket')) {
    renderInto(host, notice(`${MESSAGES.FORBIDDEN} Change your role on the search page to compare the medicines you take.`, toSearch));
    return;
  }
  if (!state.basket.length) {
    renderInto(host, notice('Your basket is empty, so there is nothing to compare yet. Search for the medicine you take and add it to your basket: its brand and its Jan Aushadhi generic are compared here.', toSearch));
    return;
  }
  const lines = state.basket.filter(comparesWithBrandMrp);
  const shown = lines.map((line) => comparisons.get(lineKey(line))).filter(Boolean);
  const waiting = lines.filter((line) => !comparisons.has(lineKey(line))).length;
  const others = state.basket.length - shown.length - waiting; // in the basket, but not compared with a brand MRP
  if (!shown.length && waiting && state.compare !== 'failed') {
    renderInto(host, Array.from({ length: Math.min(waiting, 2) }, () => el('div', { class: 'h-skel', aria: { hidden: 'true' } })));
    return;
  }
  if (!shown.length) {
    renderInto(host, state.compare === 'failed'
      ? notice('Live prices could not be loaded just now. Your basket below still shows the prices saved with it.', toSearch)
      : notice('None of the medicines in your basket is a generic compared with an official brand MRP yet. Add the price on your pack on the basket page to see your saving.',
        el('a', { class: 'h-btn h-btn-coral', href: 'cart.html' }, 'Open Your Basket', icon('arrow-right'))));
    return;
  }
  renderInto(host, shown.map(compareCard),
    others > 0 && el('p', { class: 'h-muted' }, `${others} more ${others === 1 ? 'medicine' : 'medicines'} in your basket ${others === 1 ? 'is' : 'are'} not compared here (a branded medicine you chose, or a price you typed); see your basket below.`));
}

/* ---------- hero card, savings and statistics ---------- */

function renderNumbers() {
  const best = state.featured?.length ? state.featured.reduce((a, c) => (c.view.saving.percent > a.view.saving.percent ? c : a)) : null;
  if (best) {
    $('#h-hero-stat').textContent = `Up to ${best.view.saving.percent}% less`;
    $('#h-hero-note').textContent = `${best.brand.name} vs its Jan Aushadhi generic`;
    $('#h-stat-best').textContent = `Up to ${best.view.saving.percent}%`;
  }
  const rows = $('#h-spend');
  if (rows && state.featured !== null) {
    if (!state.featured.length) renderInto(rows, el('p', { class: 'h-muted' }, 'Prices could not be loaded just now.'));
    else {
      renderInto(rows, state.featured.map((c) => {
        const b = perUnit(c.brand.price);
        const g = perUnit(c.view.generic.price);
        const unit = perUnitText(c.brand.price.packUnit);
        const share = Math.max(8, Math.round((g / b) * 100));
        return el('div', {},
          el('div', { class: 'h-spend-label' }, el('span', {}, `${c.brand.name} (${formatINR(b)} ${unit})`), el('b', {}, `You save: ${c.view.saving.percent}%`)),
          el('div', { class: 'h-bar', role: 'img', aria: { label: `${c.view.generic.name} costs ${formatINR(g)} ${unit}; you save ${formatINR(b - g)} ${unit}` } },
            el('span', { class: 'generic', style: `width:${share}%` }, `Jan Aushadhi ${formatINR(g)}`),
            el('span', { class: 'saving' }, `Saving ${formatINR(b - g)}`)));
      }));
    }
  }
  const counts = getDataStatus()?.counts;
  if (counts?.janAushadhiProducts > 0) $('#h-stat-ja').textContent = counts.janAushadhiProducts.toLocaleString('en-IN');
  if (counts?.brandPrices > 0) $('#h-stat-brands').textContent = counts.brandPrices.toLocaleString('en-IN');
}

/* ---------- the prescription basket ---------- */

let priceSeq = 0;

/** Current official prices for the basket. An answer for a basket that has changed since is dropped. */
async function refreshPrices() {
  const seq = ++priceSeq;
  if (!state.basket.length) {
    state.live = noLivePrices();
    state.refresh = 'idle';
    return;
  }
  state.refresh = 'loading';
  try {
    const live = await fetchLivePrices(state.basket);
    if (seq !== priceSeq) return;
    state.live = live;
    state.refresh = 'done';
  } catch {
    if (seq !== priceSeq) return;
    state.refresh = 'failed';
  }
  renderBasket();
  renderPreviews();
}

function setQuantity(key, value) {
  const result = updateQuantity(key, value);
  if (!result.ok) {
    say(result.error.message);
    renderBasket();
    return;
  }
  state.basket = result.data;
  renderAll();
}

function removeLine(item) {
  const result = removeFromBasket(basketKey(item));
  if (!result.ok) return;
  state.basket = result.data.basket;
  state.removed = result.data.removed;
  say(MESSAGES.removed(item.productName || item.alternativeName));
  renderAll();
  loadComparisons();
}

function undoRemove() {
  if (!state.removed) return;
  state.basket = restoreItem(state.removed).data;
  state.removed = null;
  renderAll();
  loadComparisons();
}

function basketRow(line, index) {
  const { item } = line;
  const key = basketKey(item);
  const name = item.productName || item.alternativeName;
  const packs = `${item.packsPerMonth} ${item.packsPerMonth === 1 ? 'pack' : 'packs'} a month`;
  const brand = isBrandLine(item); // the branded medicine itself was chosen
  let amount;
  if (brand) amount = el('span', { class: 'h-bk-none' }, `${formatINR(line.original ?? 0)} a month. No saving: the branded medicine was chosen.`);
  else if (line.comparable) amount = el('span', { class: 'h-bk-amt' }, `−${formatINR(line.saving)}`);
  else if (!line.reference) amount = el('span', { class: 'h-bk-none' }, `${formatINR(line.alternative)} a month. Add your price on the basket page to see the saving.`);
  else amount = el('span', { class: 'h-bk-none' }, 'Your pack and the generic use different units.');
  return el('li', { class: 'h-bk-row' },
    el('div', { class: 'h-bk-left' },
      el('span', { class: 'h-bk-icon', aria: { hidden: 'true' } }, icon('capsule')),
      el('div', {},
        el('h4', { class: 'h-bk-name' }, name, ' ', el('span', {}, `(${packs})`)),
        el('p', { class: 'h-bk-switch' }, icon(brand ? 'capsule' : 'arrow-left-right'), brand ? 'Branded medicine you chose' : `Switch to ${item.alternativeName}${item.jaDrugCode ? ` (drug code ${item.jaDrugCode})` : ''}`),
        el('div', { class: 'h-bk-qty' },
          stepper({
            id: `h-qty-${index}`,
            value: item.packsPerMonth,
            label: `Packs of ${name} per month`,
            focusKey: `h-${key}`,
            onStep: (delta) => setQuantity(key, item.packsPerMonth + delta),
            onCommit: (input) => setQuantity(key, input.value),
          }),
          el('span', {}, line.reference ? `packs of ${unitText(line.reference.unit, line.reference.count)}` : 'Jan Aushadhi packs')))),
    el('div', { class: 'h-bk-right' }, amount, el('button', { type: 'button', class: 'h-bk-remove', onClick: () => removeLine(item) }, 'Remove')));
}

function summaryPanel(t) {
  const money = (paise) => (t ? formatINR(paise) : '—');
  const prices = state.refresh === 'done' ? 'Official prices checked just now.' : state.refresh === 'failed' ? 'Could not reach the server: showing the prices saved with your basket.' : t ? 'Checking official prices…' : 'Your basket stays on this device.';
  return el('aside', { class: 'h-bk-sum', aria: { label: 'Monthly cost summary' } },
    el('div', {},
      el('span', { class: 'h-caps' }, 'Monthly cost summary'),
      el('dl', { class: 'h-bk-rows' },
        el('div', { class: 'was' }, el('dt', {}, 'Branded medicines:'), el('dd', {}, t ? `${money(t.totalOriginal)}/mo` : '—')),
        el('div', { class: 'now' }, el('dt', {}, 'Jan Aushadhi basket:'), el('dd', {}, t ? `${money(t.totalAlternative)}/mo` : '—')),
        el('div', { class: 'pct' }, el('dt', {}, 'Net saving:'), el('dd', {}, el('span', {}, t ? `${t.overallPercent}% saved` : '—')))),
      el('div', { class: 'h-bk-year' },
        el('span', { class: 'h-caps' }, 'Projected yearly saving'),
        el('b', {}, t ? money(t.yearlySaving) : '₹0.00'),
        el('small', {}, 'An estimate. Confirm the price at your Jan Aushadhi Kendra.')),
      t?.uncompared.count ? el('p', { class: 'h-bk-note' }, `${t.uncompared.count} ${t.uncompared.count === 1 ? 'medicine has' : 'medicines have'} no price to compare yet; add yours on the basket page.`) : null),
    el('div', {},
      el('div', { class: 'h-bk-actions' },
        el('a', { class: 'h-btn h-btn-dark', href: 'cart.html' }, icon('printer'), 'Print or Save Your Basket'),
        el('a', { class: 'h-btn h-btn-outline', href: 'cart.html' }, 'Open the Full Basket Page')),
      el('p', { class: 'h-bk-note' }, prices)));
}

function renderBasket() {
  const host = $('#h-basket');
  if (!host) return;
  if (!can(currentRole(), 'addToBasket')) {
    renderInto(host, el('div', { class: 'h-bk-grid' },
      el('div', { class: 'h-bk-main' },
        el('div', { class: 'h-bk-head h-caps' }, el('span', {}, 'Your medicines'), el('span', {}, 'Monthly saving')),
        el('p', { class: 'h-bk-empty' }, `${MESSAGES.FORBIDDEN} Change your role on the search page to save medicines and see your monthly savings.`),
        el('a', { class: 'h-bk-add', href: 'search.html' }, icon('search'), 'Go to search')),
      summaryPanel(null)));
    return;
  }
  const undo = state.removed
    ? el('p', { class: 'h-bk-undo' }, `Removed ${state.removed.item.productName || state.removed.item.alternativeName}.`, el('button', { type: 'button', onClick: undoRemove }, 'Undo'))
    : null;
  const summary = calculateTotalSavings(state.live.livePrices, state.live.liveReferences);
  const t = summary.ok ? summary.data : null;
  renderInto(host, el('div', { class: 'h-bk-grid' },
    el('div', { class: 'h-bk-main' },
      el('div', { class: 'h-bk-head h-caps' }, el('span', {}, t ? `Your medicines (${t.lines.length})` : 'Your medicines'), el('span', {}, 'Monthly saving')),
      t
        ? el('ul', { class: 'h-bk-list' }, t.lines.map(basketRow))
        : el('p', { class: 'h-bk-empty' }, 'Your basket is empty. Search for the medicine you take and add it from the results.'),
      undo,
      el('a', { class: 'h-bk-add', href: 'search.html' }, icon('plus-lg'), t ? 'Add Another Medicine' : 'Search Medicines')),
    summaryPanel(t)));
}

/* ---------- feature previews: small live records, in place of pictures ---------- */

const prevRow = (label, value, cls) => el('div', {}, el('dt', {}, label), el('dd', cls ? { class: cls } : {}, value));
const prevSheet = (...children) => el('div', { class: 'h-prev-sheet' }, ...children);
const prevEmpty = (name) => el('span', { class: 'h-tile bone h-prev-icon' }, icon(name));

/** Price slip: the brand and its generic per tablet, from the first verified comparison. */
function pricePreview(c) {
  const unit = perUnitText(c.brand.price.packUnit);
  const date = formatDate(c.view.generic.price.updatedAt);
  return prevSheet(
    el('div', { class: 'h-prev-head' }, el('b', {}, c.brand.name), el('span', { class: 'h-prev-badge' }, `Save ${c.view.saving.percent}%`)),
    el('dl', { class: 'h-prev-rows' },
      prevRow('Brand MRP', `${formatINR(perUnit(c.brand.price))} ${unit}`, 'struck'),
      prevRow('Jan Aushadhi MRP', `${formatINR(perUnit(c.view.generic.price))} ${unit}`, 'good')),
    el('p', { class: 'h-prev-foot' }, date ? `Official lists, updated ${date}` : 'Official lists'));
}

/** Salt match: the four things SaltSaver checks before it calls a generic a match. */
function saltPreview(c) {
  const g = c.view.generic;
  const checks = [
    ['Salt', saltNames(g) ?? saltNames(c.brand)],
    ['Strength', strengthText(c.brand)],
    ['Form', formLine(c.brand)],
    ['Release', g.releaseType ? capital(releaseName(g.releaseType)) : null],
  ].filter(([, value]) => value);
  return prevSheet(
    el('div', { class: 'h-prev-head' }, el('b', {}, c.brand.name), el('span', { class: 'h-prev-pair' }, icon('arrow-left-right'), 'Jan Aushadhi')),
    el('ul', { class: 'h-prev-checks' }, checks.map(([label, value]) => el('li', {}, icon('check-lg'), el('span', {}, label), el('b', {}, value)))));
}

/** A month: the basket on this device when it has prices to compare, otherwise one pack of each brand above, clearly labelled. */
function monthPreview() {
  const summary = can(currentRole(), 'addToBasket') ? calculateTotalSavings(state.live.livePrices, state.live.liveReferences) : null;
  const t = summary?.ok && summary.data.totalOriginal > 0 ? summary.data : null;
  let title;
  let was;
  let now;
  if (t) {
    title = `Your basket, ${t.lines.length} ${t.lines.length === 1 ? 'medicine' : 'medicines'}`;
    was = t.totalOriginal;
    now = t.totalAlternative;
  } else {
    if (!state.featured?.length) return null;
    title = `Example: one pack each of ${state.featured.map((c) => c.brand.name.replace(/\s+tablet$/i, '')).join(' and ')}`;
    was = state.featured.reduce((sum, c) => sum + toPaise(c.brand.price.amount), 0);
    now = was - state.featured.reduce((sum, c) => sum + c.view.saving.saving, 0);
  }
  const share = was > 0 ? Math.max(6, Math.round((now / was) * 100)) : 100;
  return prevSheet(
    el('div', { class: 'h-prev-head' }, el('b', { class: 'h-prev-title' }, title)),
    el('dl', { class: 'h-prev-rows' },
      prevRow('Branded, a month', formatINR(was), 'struck'),
      prevRow('Jan Aushadhi, a month', formatINR(now), 'good')),
    el('div', { class: 'h-prev-bar' }, el('span', { style: `width:${share}%` })),
    el('p', { class: 'h-prev-foot' }, `${formatINR((was - now) * 12)} saved in a year`));
}

function renderPreviews() {
  const slots = { price: $('#h-prev-price'), salt: $('#h-prev-salt'), month: $('#h-prev-month') };
  if (!slots.price) return;
  if (state.featured === null) {
    Object.values(slots).forEach((slot) => renderInto(slot, el('div', { class: 'h-skel h-prev-skel' })));
    return;
  }
  const [first, second] = state.featured;
  renderInto(slots.price, first ? pricePreview(first) : prevEmpty('receipt'));
  renderInto(slots.salt, second ?? first ? saltPreview(second ?? first) : prevEmpty('capsule'));
  renderInto(slots.month, monthPreview() ?? prevEmpty('calendar-check'));
}

/* ---------- top bar (home.html #h-topbar, css/site.css): the basket count; the theme button is js/ui/themeToggle.js ---------- */

function renderTopbarCount() {
  const count = can(currentRole(), 'addToBasket') ? state.basket.length : 0;
  const badge = $('#h-topbar-count');
  if (badge) badge.textContent = count > 0 ? String(count) : '';
  $('#h-topbar-basket')?.setAttribute('aria-label', count > 0 ? `Open your basket, ${count} ${count === 1 ? 'medicine' : 'medicines'}` : 'Open your basket, empty');
}

function renderAll() {
  renderCompare();
  renderNumbers();
  renderBasket();
  renderPreviews();
  renderTopbarCount();
}

/* ---------- start ---------- */

/**
 * The basket was changed elsewhere (another tab, or Reset demo before Back). Everything worked out from
 * the old basket goes with it: its prices, the Undo of a line removed from it, and its comparisons.
 */
function resync() {
  if (getState().role !== readRole()) setState({ role: readRole() });
  state.basket = initBasket(currentRole);
  state.removed = null;
  state.live = noLivePrices();
  state.refresh = 'idle';
  renderAll();
  refreshPrices();
  loadComparisons();
}

async function start() {
  mountHeroSearch();
  storage.initStorage();
  state.basket = initBasket(currentRole);
  renderAll();
  // Who is using SaltSaver: asked first when a visit starts here, as on the search and basket pages.
  initStore({ role: readRole() });
  mountRoleSelector();
  subscribe((now, before) => {
    if (now.role !== before.role) renderAll();
  });
  if (needsRoleChoice()) openRoleSelector();
  refreshPrices();
  loadComparisons();
  const nav = $('#h-topbar .ss-links');
  if (nav) {
    const stopSpy = mountSectionSpy(nav);
    addEventListener('pagehide', (event) => {
      if (!event.persisted) stopSpy();
    });
  }
  // Another tab (or the search page in this tab, after Back) may have changed the basket or the role.
  addEventListener('storage', (event) => {
    if ([STORAGE_KEYS.basket, STORAGE_KEYS.role].includes(event.key)) resync();
  });
  addEventListener('pageshow', (event) => {
    if (event.persisted) resync();
  });
  const [, picks] = await Promise.all([
    loadDataStatus().then(() => renderDataBanner()),
    loadFeatured().catch(() => []),
  ]);
  state.featured = picks;
  renderAll();
}

start();
