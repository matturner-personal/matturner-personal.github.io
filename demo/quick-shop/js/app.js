/**
 * App shell: boot, hash router, tab bar, service worker registration.
 * Each view module exports `render(main, params)` and may return a cleanup fn.
 */
import { init, getSettings, getActiveRetailer, bus } from './lib/repo.js';
import { applyAccent } from './lib/theme.js';
import { storeTheme } from './lib/store-themes.js';
import { openStoreSwitcher } from './lib/store-switch.js';
import { icon } from './lib/icons.js';
import { seedDemo } from './lib/demo-seed.js';
import { $$ } from './lib/dom.js';
import { clearActionToasts, toast } from './lib/ui.js';
import * as plan from './views/plan.js';
import * as list from './views/list.js';
import * as shop from './views/shop.js';
import * as stores from './views/stores.js';
import * as settings from './views/settings.js';
import * as view from './views/view.js';
import * as compare from './views/compare.js';

const routes = { plan, list, shop, stores, settings, view, compare };
const main = document.getElementById('main');
let cleanup = null;
let currentRoute = null;

function parseHash() {
  const [, name = 'plan', ...rest] = (location.hash || '#/plan').split('/');
  return { name: routes[name] ? name : 'plan', params: rest };
}

let visit = 0; // which navigation is the latest

async function route() {
  const { name, params } = parseHash();
  const mine = ++visit;
  const sameView = name === currentRoute;
  try { cleanup?.(); } catch (e) { console.error(e); }
  cleanup = null;
  if (!sameView) clearActionToasts();
  currentRoute = name;

  document.body.dataset.route = name;
  for (const a of $$('.tabbar a')) {
    const on = a.dataset.tab === name;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (!sameView) window.scrollTo(0, 0);
  // Every visit draws into its own container. A screen that is still loading when you tap another tab
  // can then only ever write into its own, by now detached, container: it can never paint over the
  // screen you moved to (Settings used to do that when its server check finished late).
  const view = document.createElement('div');
  view.className = 'view';
  main.replaceChildren(view);
  const done = (await routes[name].render(view, params)) || null;
  if (mine !== visit) { // you moved on while it was loading: let it tidy up, show nothing
    try { done?.(); } catch (e) { console.error(e); }
    return;
  }
  cleanup = done;
  if (!sameView) main.focus({ preventScroll: true });
}

async function boot() {
  for (const span of $$('[data-icon]')) span.innerHTML = icon(span.dataset.icon, 24);
  await init();
  await seedDemo().catch((e) => console.warn('Demo data', e));
  // The accent follows the store you're using (Settings can pick a fixed colour instead).
  const applyTheme = async () => {
    const s = await getSettings();
    if (s.accentMode === 'custom') return applyAccent(s.accent);
    return applyAccent(storeTheme((await getActiveRetailer()).id));
  };
  await applyTheme();
  bus.addEventListener('change', (e) => { if (['settings', 'all', 'stores'].includes(e.detail)) applyTheme(); });
  // The active-store pill, wherever a screen shows it, opens the store switcher.
  document.addEventListener('click', (e) => { if (e.target.closest('[data-store-pill]')) { e.preventDefault(); openStoreSwitcher(); } });
  window.addEventListener('hashchange', route);
  await route();
  onboarding().catch(() => {});

  if ('serviceWorker' in navigator) {
    // A new deploy installs a new worker, which takes over straight away.
    // Offer a reload (never forced: you might be mid-shop).
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) toast('Quick Shop has been updated', { action: 'Reload', onAction: () => location.reload(), duration: 12000 });
    });
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW registration failed', e));
  }
  // The one-off photo backfill for the recipe book: quietly, once the app is idle (the server keeps the answers too).
  setTimeout(() => { import('./lib/photos.js').then((m) => m.backfillBook()).catch(() => {}); }, 4000);
  // Ask the browser to keep our data (lists, price book) rather than evicting it.
  navigator.storage?.persist?.().catch(() => {});
}

/**
 * First run: which supermarket and branch? (Anyone who used Quick Shop before keeps their Orchard Harbour Street store
 * and isn't asked.) Choosing Orchard with no branch keeps the built-in Harbour Street store.
 */
async function onboarding() {
  const s = await getSettings();
  if (s.onboarded !== false) return;
  const { askNewStore } = await import('./views/stores.js');
  const { createStore, saveSettings, setPrimaryStore, listStores } = await import('./lib/repo.js');
  const pick = await askNewStore({ title: 'Which supermarket?', intro: 'Quick Shop prices your list there, shows its offers and puts the list in its walking order. You can add more stores later.', okLabel: 'Start' });
  if (pick && !(pick.retailer === 'orchard' && !pick.branch)) {
    const st = await createStore(pick);
    await setPrimaryStore(st.id);
    await saveSettings({ activeStoreId: st.id, onboarded: true });
    // the built-in Orchard store stays on the list (not primary) in case it's useful; nothing else changes
    void listStores;
  } else await saveSettings({ onboarded: true });
}

/** Let views re-render the current route (e.g. after data changes). */
export const rerender = () => route();

boot();
