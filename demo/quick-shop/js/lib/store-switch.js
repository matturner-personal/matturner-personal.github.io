/**
 * Which store am I using? The pill on every main screen (Plan, List, Shop, Stores, Compare), the switcher it opens,
 * and what switching does: the accent changes to that store's colour, the list follows that branch's walking order,
 * and the current list is priced again at that store, with a plain confirmation of what changed
 * ("Repriced at Corner & Co — 3 items not found").
 */
import { listStores, getActiveStore, getSettings, saveSettings, getCurrentList } from './repo.js';
import { retailerOfStore, retailerOf } from './retailers.js';
import { STORE_THEMES } from './store-themes.js';
import { esc, haptic } from './dom.js';
import { icon } from './icons.js';
import { sheet, toast } from './ui.js';
import { repriceList } from './build.js';

const colorOf = (retailerId) => (STORE_THEMES[retailerId] || STORE_THEMES.orchard).accent;

/** The pill: "● Orchard · Harbour Street ⌄", in the store's colour. Tapping it opens the switcher. */
export function storePillHtml(store) {
  if (!store) return '';
  const r = retailerOfStore(store);
  const branch = store.branch && store.branch !== store.name ? store.branch : String(store.name).replace(r.name, '').trim();
  return `<button type="button" class="store-pill" data-store-pill aria-haspopup="dialog" aria-label="Store: ${esc(r.name)}${branch ? `, ${esc(branch)}` : ''}. Switch store">
    <span class="dot" style="background:${colorOf(r.id)}" aria-hidden="true"></span>
    <span class="pill-text">${esc(r.name)}${branch ? ` <span class="pill-branch">· ${esc(branch)}</span>` : ''}</span>${icon('down', 14)}</button>`;
}

/** Switch to a store: theme, route, and the current list repriced there. Resolves with what changed (or null). */
export async function switchStore(id, { quiet = false } = {}) {
  const before = await getActiveStore();
  if (before?.id === id) return null;
  await saveSettings({ activeStoreId: id });
  haptic(10);
  const after = await getActiveStore();
  const from = retailerOfStore(before); const to = retailerOfStore(after);
  const list = await getCurrentList();
  if (!list?.items?.length) { if (!quiet) toast(`Now using ${after.name}`); return { store: after.id }; }
  if (from.id === to.id && (list.retailer || 'orchard') === to.id) {
    if (!quiet) toast(`Now using ${after.name}: list in its walking order`);
    return { store: after.id, repriced: false };
  }
  if (!quiet) toast(`Repricing at ${to.name}…`, { duration: 60_000 });
  const r = await repriceList(to.id);
  const note = !r ? `Now using ${after.name}` : r.notFound.length
    ? `Repriced at ${to.name} — ${r.notFound.length} ${r.notFound.length === 1 ? 'item' : 'items'} not found`
    : `Repriced at ${to.name} — all ${r.total} items found`;
  if (!quiet) toast(note, { duration: 5000, ...(r?.notFound?.length ? { action: 'Compare', onAction: () => { location.hash = '#/compare'; } } : {}) });
  return { store: after.id, repriced: true, ...r, note };
}

/** The switcher: your stores (primary first), each in its colour; manage stores from here too. */
export async function openStoreSwitcher() {
  const [stores, { activeStoreId }] = await Promise.all([listStores(), getSettings()]);
  const body = document.createElement('div');
  body.innerHTML = `<div class="card store-switch" role="radiogroup" aria-label="Store">
      ${stores.map((s) => {
        const r = retailerOfStore(s);
        const on = s.id === activeStoreId;
        return `<button type="button" class="row row-btn has-lead" role="radio" aria-checked="${on}" data-switch="${esc(s.id)}">
          <span class="store-dot" style="background:${colorOf(r.id)}" aria-hidden="true"></span>
          <span class="row-main"><span class="row-title">${esc(r.name)}${s.primary ? '<span class="store-badge">Primary</span>' : ''}${r.status === 'beta' ? '<span class="store-badge beta">Beta</span>' : r.status === 'limited' ? '<span class="store-badge">Limited</span>' : ''}</span>
            <span class="row-sub">${esc(s.branch || s.name)}${s.template === 'default' ? ' · default route' : ''}</span></span>
          ${on ? `<span class="row-end radio-mark">${icon('check', 20)}</span>` : ''}
        </button>`;
      }).join('')}
      <a class="row row-btn accent" href="#/stores" data-manage>${icon('sliders', 20)}<span>Manage stores</span></a>
    </div>
    <p class="group-foot">Switching re-prices this week's list at that store and puts it in that branch's walking order.</p>`;
  const s = sheet({ title: 'Which store?', body });
  body.addEventListener('click', async (e) => {
    if (e.target.closest('[data-manage]')) { s.close(); return; }
    const b = e.target.closest('[data-switch]');
    if (!b) return;
    s.close();
    await switchStore(b.dataset.switch);
  });
}

/** The colour dot for a retailer (Compare rows, store lists). */
export const storeColor = colorOf;
export { retailerOf };
