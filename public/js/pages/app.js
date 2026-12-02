/**
 * App start-up (ARCHITECTURE.md §6.1), shared by both pages:
 *   search.html (data-page="search") → search + comparison cards (index.html is the landing page, js/pages/landing.js)
 *   cart.html   (data-page="cart")   → Prescription Basket page
 * storage check → load data status → restore basket/role/prefs → init store → mount views.
 * Searches (with their comparisons) and prices are loaded from the API as needed.
 */
import { STORAGE_KEYS, DEFAULT_PREFS, FONT_SCALES, MESSAGES } from '../../shared/config.js';
import { isValidRole } from '../core/roles.js';
import * as storage from '../services/storage.js';
import { loadDataStatus, resetApp } from '../services/dataService.js';
import { initBasket, resetBasketMemory } from '../services/basketService.js';
import { clearReferences } from '../services/referenceService.js';
import { initStore, getState, setState } from '../state/store.js';
import { $ } from '../ui/dom.js';
import { toast, clearToasts, showStorageBanner, confirmDialog } from '../ui/alerts.js';
import { mountSearchView, restoreLastSearch, resetSearch } from '../ui/searchView.js';
import { mountBasketView } from '../ui/basketView.js';
import { mountCartBadge } from '../ui/cartBadge.js';
import { mountRoleSelector, openRoleSelector, needsRoleChoice } from '../ui/roleSelector.js';
import { mountA11yControls } from '../ui/a11yControls.js';
import { printBasket } from '../ui/printView.js';
import { renderDataBanner } from '../ui/dataBanner.js';

const PAGE = document.body.dataset.page === 'cart' ? 'cart' : 'search';
const IDLE_SEARCH = Object.freeze({ query: '', status: 'idle', body: null });

function readPrefs() {
  const saved = storage.getJSON(STORAGE_KEYS.prefs, {}) || {};
  return {
    fontScale: FONT_SCALES.includes(saved.fontScale) ? saved.fontScale : DEFAULT_PREFS.fontScale,
  };
}

function readRole() {
  const role = storage.getJSON(STORAGE_KEYS.role);
  return isValidRole(role) ? role : null;
}

/** Re-reads basket, role and prefs from storage (another tab changed them, or Back restored a cached page). */
function resyncFromStorage() {
  if (getState().status !== 'ready') return;
  setState({ role: readRole() ?? getState().role, prefs: readPrefs(), basket: initBasket() });
}

async function boot() {
  storage.onFallback(() => {
    showStorageBanner();
    setState({ storageFallback: true });
  });
  storage.initStorage();

  initStore({
    status: 'loading',
    role: readRole(),
    prefs: readPrefs(),
    search: IDLE_SEARCH,
    basket: [],
    storageFallback: storage.isMemoryMode(),
  });
  if (storage.isMemoryMode()) showStorageBanner();

  mountA11yControls();
  mountRoleSelector();
  mountCartBadge();
  if (PAGE === 'search') mountSearchView();
  else mountBasketView();
  bindGlobalButtons();

  // The data status says which official lists are imported and whether they are stale. It only
  // fills the banner, the footer's data line and the print sheet's list date, so the page does not
  // wait for it: searching and the basket work at once, and the banner appears when it arrives.
  // If the server cannot be reached the banner explains, and searches show a friendly error.
  loadDataStatus().then(() => renderDataBanner());
  $('#loading-state').hidden = true;

  setState({ status: 'ready', basket: initBasket(() => getState().role) });
  if (PAGE === 'search') restoreLastSearch();
  if (needsRoleChoice()) openRoleSelector(); // first thing at the start of every visit

  // Keep every open page in sync: other tabs (storage event) and Back/Forward cache (pageshow).
  window.addEventListener('storage', (event) => {
    if ([STORAGE_KEYS.basket, STORAGE_KEYS.role, STORAGE_KEYS.prefs].includes(event.key)) resyncFromStorage();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) resyncFromStorage();
  });
}

function bindGlobalButtons() {
  $('#reset-button').addEventListener('click', async () => {
    const yes = await confirmDialog({
      title: 'Reset SaltSaver demo?',
      body: 'This clears your prescription basket, the prices you entered, your role and your display settings on this device.',
      confirmLabel: 'Reset',
      danger: true,
    });
    if (!yes) return;

    // Everything is cleared and the page redrawn at once: nothing here waits for the server, so no card,
    // badge or total can go on showing the old basket. The basket is then read back from the emptied
    // storage, the one place every card, badge and total takes it from.
    const statusReloaded = resetApp(); // clears every SaltSaver key on this device now
    resetBasketMemory();
    clearReferences();
    try {
      sessionStorage.clear();
    } catch {
      /* blocked */
    }
    if (PAGE === 'search') resetSearch();
    clearToasts();
    setState({ role: null, prefs: { ...DEFAULT_PREFS }, search: IDLE_SEARCH, references: {}, entered: {}, basket: initBasket() });
    toast(MESSAGES.RESET_DONE, { variant: 'info' });
    openRoleSelector();
    statusReloaded.then(() => renderDataBanner());
  });

  $('#banner-print').addEventListener('click', printBasket);
}

boot();
