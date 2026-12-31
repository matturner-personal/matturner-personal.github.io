/** List: route-ordered, priced list with edit mode, item editor, sharing. */
import { getCurrentList, readList, updateList, getActiveStore, getSettings, setPrice, setOverride, bus } from '../lib/repo.js';
import { buildState, priceList } from '../lib/build.js';
import { groupByRoute, totals, lineTotal } from '../lib/sort.js';
import { searchProducts, priceFromProduct } from '../lib/pricing.js';
import { listToText, shareLink } from '../lib/share.js';
import { CATEGORIES, CATEGORY_BY_ID } from '../lib/categories.js';
import { money, qtyText, uid, plural } from '../lib/format.js';
import { esc, el, calmRedraw } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { sheet, actionSheet, stepperHtml, stepperClick, toast, skeletonRows, autosizeMoney } from '../lib/ui.js';
import { priceBlock, productLinkHtml, checkedNote } from '../lib/view-bits.js';
import { isLoyalPriced } from '../lib/loyal.js';
import { storePillHtml } from '../lib/store-switch.js';
import { retailerOf, retailerOfStore } from '../lib/retailers.js';

let editing = false;
let loyalOnly = false; // the member-price chip (Orchard Card, Corner Points…): show only items with a member price

function priceCell(item) {
  const p = item.price;
  if (p?.status === 'pending') return '<span class="sk price-pending" aria-label="Looking up price"></span>';
  if (Number.isFinite(p?.amount)) {
    return `${priceBlock(item)}${p.suspect ? '<span class="tag warn">Check</span>' : ''}${productLinkHtml(p)}`;
  }
  return `${item.packs > 1 ? `<span class="packs-badge">×${item.packs}</span>` : ''}<span class="price-add">Add price</span>`;
}

export function itemRowHtml(item) {
  const sub = [qtyText(item), item.meals?.length ? item.meals.join(', ') : ''].filter(Boolean).join(' · ');
  return `<div class="row item-row" data-id="${item.id}">
    <button type="button" class="icon-btn lead-del del-btn" data-del="${item.id}" aria-label="Delete ${esc(item.name)}">${icon('trash', 20)}</button>
    <button type="button" class="row-main row-main-btn" data-edit="${item.id}" aria-label="${esc(item.name)}${sub ? `, ${esc(sub)}` : ''}. Edit">
      <span class="row-title">${esc(item.name)}</span>
      ${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}
    </button>
    <span class="row-end">${priceCell(item)}</span>
  </div>`;
}

export async function render(main) {
  async function draw() {
    const [list, store] = await Promise.all([readList(), getActiveStore()]);
    if (calm.hold()) return; // a finger went down while this was reading: paint after it lifts, not under it
    const head = (actions = '') => `
      <header class="nav">
        <div><h1>List</h1>${storePillHtml(store)}</div>
        <div class="nav-actions">${actions}</div>
      </header>`;

    if (buildState.running) {
      main.innerHTML = `${head()}
        <p class="note" role="status" style="padding:0 4px">Working out your list…</p>
        <section class="group"><h2 class="group-head"><span class="sk" style="width:80px;height:11px"></span></h2><div class="card">${skeletonRows(5)}</div></section>
        <section class="group"><h2 class="group-head"><span class="sk" style="width:64px;height:11px"></span></h2><div class="card">${skeletonRows(4)}</div></section>`;
      return;
    }

    const errorBanner = buildState.error ? `
      <div class="card" role="alert" style="margin-top:8px">
        <div class="banner">${icon('x', 20)}<div><strong style="color:var(--text)">Couldn't build the list.</strong><br>${esc(buildState.error)}</div></div>
      </div>` : '';

    if (!list || !list.items.length && !list.pantry?.length) {
      main.innerHTML = `${head()}${errorBanner}
        <div class="empty">${icon('list', 40)}<p>No list yet. Plan a few meals to build one.</p>
          <a class="btn btn-secondary" href="#/plan">Plan meals</a>
          ${list ? '' : '<br><button type="button" class="text-btn" data-action="blank">Or start a list by hand</button>'}
        </div>`;
      return;
    }

    const t = totals(list.items);
    const storeR = retailerOfStore(store);
    const scheme = storeR.loyalty?.scheme || 'member prices';
    // The store the prices are from: what the list says, else what most of its prices say (older lists).
    const counts = {}; for (const i of list.items) if (i.price?.retailer && Number.isFinite(i.price.amount)) counts[i.price.retailer] = (counts[i.price.retailer] || 0) + 1;
    const pricedAt = retailerOf(list.retailer || Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || storeR.id);
    const visible = loyalOnly ? list.items.filter((i) => isLoyalPriced(i.price)) : list.items;
    const sections = groupByRoute(visible, store);
    const pending = list.items.some((i) => i.price?.status === 'pending');
    const withLoyal = t.saving > 0.004;
    const checked = checkedNote(t.checkedAt);
    const status = storeR.prices === false && !t.priced ? `${storeR.name} has no prices online · tap an item to add your own` : pending ? `Pricing at ${pricedAt.name}…` : t.priced ? `Priced at ${pricedAt.name} · estimated · ${t.priced} of ${plural(t.count, 'item')}${checked ? ` · ${checked.replace('Prices checked', 'checked')}` : ''}` : 'No prices yet · tap an item to add one';

    main.innerHTML = `
      ${head(`
        <button type="button" class="icon-btn" data-action="share" aria-label="Share or export">${icon('share')}</button>
        <button type="button" class="text-btn strong" data-action="edit" aria-pressed="${editing}">${editing ? 'Done' : 'Edit'}</button>`)}
      ${errorBanner}
      <div class="card summary" style="margin-top:8px">
        <div>
          ${withLoyal ? `<div class="label">Total with ${esc(scheme)}</div>` : ''}
          <div class="big${withLoyal ? ' loyal' : ''}" aria-live="polite">${money(withLoyal ? t.loyalTotal : t.total)}</div>
          ${withLoyal ? `<div class="label save-line">You save ${money(t.saving)}</div><div class="label regular">Regular ${money(t.total)}</div>` : ''}
          <div class="label">${esc(status)}</div>
        </div>
        <a class="btn btn-primary btn-sm" href="#/shop">${icon('cart', 18)}Shop</a>
      </div>
      <div class="hstack list-compare"><a class="btn btn-secondary btn-sm" href="#/compare">${icon('sliders', 16)}Compare stores</a></div>
      ${t.loyalItems || loyalOnly ? `<div class="list-filters"><button type="button" class="chip filter-chip" data-action="loyal-filter" aria-pressed="${loyalOnly}">${esc(scheme)}${t.loyalItems ? ` · ${t.loyalItems}` : ''}</button></div>` : ''}

      <div class="${editing ? 'editing' : ''}">
      ${sections.map((s) => `
        <section class="group" aria-label="${esc(s.name)}">
          <h2 class="group-head"><span>${esc(s.name)}</span><span class="count">${s.items.length}</span></h2>
          <div class="card">${s.items.map(itemRowHtml).join('')}</div>
        </section>`).join('')}
      </div>

      <section class="group">
        <div class="card">
          <button type="button" class="row row-btn accent" data-action="add">${icon('plus', 22)}<span>Add item</span></button>
          ${!pending && list.items.some((i) => i.price?.status === 'failed') ? `<button type="button" class="row row-btn accent" data-action="reprice">${icon('refresh', 20)}<span>Retry price lookups</span></button>` : ''}
        </div>
      </section>

      ${list.pantry?.length ? `
      <section class="group">
        <details class="card pantry">
          <summary class="row"><span class="row-main"><span class="row-title">Check you have</span><span class="row-sub">${esc(list.pantry.map((p) => p.name).join(', '))}</span></span>${icon('right', 18)}</summary>
          ${list.pantry.map((p) => `<div class="row"><span class="row-main"><span class="row-title">${esc(p.name)}</span>${p.meals?.length ? `<span class="row-sub">${esc(p.meals.join(', '))}</span>` : ''}</span></div>`).join('')}
        </details>
      </section>` : ''}`;
  }

  async function onClick(e) {
    const list = await getCurrentList();
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'blank') {
      const { createListForPlan, getCurrentPlan } = await import('../lib/repo.js');
      await createListForPlan(await getCurrentPlan(), [], []);
      return openItem(null);
    }
    if (!list) return;
    if (action === 'edit') { editing = !editing; draw(); }
    if (action === 'loyal-filter') { loyalOnly = !loyalOnly; draw(); }
    if (action === 'add') openItem(null);
    if (action === 'share') shareMenu(list);
    if (action === 'reprice') {
      const updated = await updateList((l) => { l.items.forEach((i) => { if (i.price?.status === 'failed') i.price = null; }); });
      if (updated) priceList(updated);
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      let idx = -1;
      let removed = null;
      await updateList((l) => {
        idx = l.items.findIndex((i) => i.id === del.dataset.del);
        if (idx < 0) return false;
        [removed] = l.items.splice(idx, 1);
      });
      if (removed) toast(`Deleted ${removed.name}`, { action: 'Undo', onAction: () => restore(removed, idx) });
    }
    const edit = e.target.closest('[data-edit]');
    if (edit) openItem(edit.dataset.edit);
  }

  // Prices arrive one at a time after a build. Refreshing the screen each time
  // must never land under your finger, so refreshes wait for a quiet moment.
  const calm = calmRedraw(main, draw);
  const onChange = (e) => { if (['list', 'build', 'stores', 'settings', 'all'].includes(e.detail)) calm.request(); };
  main.addEventListener('click', onClick);
  bus.addEventListener('change', onChange);
  await draw();
  return () => { calm.dispose(); main.removeEventListener('click', onClick); bus.removeEventListener('change', onChange); };
}

/** Put a deleted item back (the "Undo" button), unless it's already there. */
const restore = (item, idx) => updateList((l) => {
  if (l.items.some((i) => i.id === item.id)) return false;
  l.items.splice(Math.min(idx, l.items.length), 0, item);
});

/** What the Quantity box means: a positive number (at most 9999); anything else (empty, 0, -4, "lots") is 1. */
export const sensibleQuantity = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.min(9999, Math.round(n * 1000) / 1000) : 1; };

// --- Item editor -------------------------------------------------------------
export async function openItem(id) {
  const list = await readList();
  if (!list) return;
  const existing = list.items.find((i) => i.id === id);
  const item = existing ? structuredClone(existing) : { id: uid(), name: '', quantity: 1, unit: '', category: 'other', searchTerm: '', meals: [], packs: 1, price: null, ticked: false };
  const startCategory = item.category;
  const startAmount = item.price?.amount;
  const { priceLookup } = await getSettings();
  const storeRetailer = retailerOfStore(await getActiveStore()).id;

  const body = el(`<form autocomplete="off" novalidate>
    <div class="card">
      <div class="row input-row"><label for="i-name">Item</label><input class="field" id="i-name" maxlength="120" value="${esc(item.name)}" placeholder="e.g. Red onions" enterkeyhint="done" autocapitalize="sentences"></div>
      <div class="row input-row"><label for="i-qty">Quantity</label><input class="field" id="i-qty" type="number" inputmode="decimal" min="0" step="any" value="${esc(item.quantity)}"></div>
      <div class="row input-row"><label for="i-unit">Unit</label><input class="field" id="i-unit" value="${esc(item.unit === 'x' ? '' : item.unit)}" placeholder="e.g. pack (500g)"></div>
      <div class="row input-row"><label for="i-cat">Section</label>
        <select class="field" id="i-cat">${CATEGORIES.map((c) => `<option value="${c.id}" ${c.id === item.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      </div>
    </div>
    <p class="note" id="i-cat-note" hidden>We'll put this item in this section from now on.</p>

    <section class="group">
      <h3 class="group-head"><span>Price</span></h3>
      <div class="card">
        <div class="row input-row"><span style="flex:1">Packs</span>${stepperHtml({ value: item.packs || 1, label: 'Packs', name: 'packs', max: 20 })}</div>
        <div class="row input-row"><label for="i-price">Per pack</label>
          <span class="money-input" style="margin-left:auto">£<input class="field" id="i-price" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" value="${Number.isFinite(item.price?.amount) ? item.price.amount.toFixed(2) : ''}"></span>
        </div>
        <div class="row" id="i-product" ${item.price?.productName ? '' : 'hidden'}>
          <span class="row-main"><span class="row-sub" style="margin:0">${esc(item.price?.productName || '')}${item.price?.unitPriceText ? ` · ${esc(item.price.unitPriceText)}` : ''}${item.price?.source === 'pricebook' ? ' · from your price book' : ''}</span></span>
          <span class="row-end" id="i-product-link">${item.price ? productLinkHtml(item.price, { full: true }) : ''}</span>
        </div>
        <div class="row input-row"><label for="i-term">Search</label><input class="field" id="i-term" value="${esc(item.searchTerm)}" placeholder="What to search for at the store"></div>
        ${priceLookup ? `<button type="button" class="row row-btn accent" data-swap>${icon('refresh', 20)}<span>Find or swap product</span></button>` : ''}
      </div>
      <p class="note">Prices you enter are saved to your price book and reused next time.</p>
      <div id="i-results"></div>
    </section>

    ${existing ? `<div class="card" style="margin-top:24px"><button type="button" class="row row-btn destructive" data-delete>${icon('trash', 20)}<span>Delete item</span></button></div>` : ''}
  </form>`);

  const s = sheet({
    title: existing ? 'Edit item' : 'Add item',
    body,
    actions: `<button type="button" class="btn btn-primary btn-block" data-save>${existing ? 'Done' : 'Add'}</button>`,
  });
  const $b = (sel) => body.querySelector(sel);
  autosizeMoney($b('#i-price'));
  $b('#i-cat').addEventListener('change', () => { $b('#i-cat-note').hidden = $b('#i-cat').value === startCategory; });

  let chosen = null; // product picked from search results
  let chosenPrice = null; // and the price kept for it (regular, Orchard Card, link, when it was checked)
  body.addEventListener('click', async (e) => {
    stepperClick(e);
    if (e.target.closest('[data-swap]')) {
      const term = $b('#i-term').value.trim() || $b('#i-name').value.trim();
      const box = $b('#i-results');
      box.innerHTML = `<div class="card results" style="margin-top:16px">${skeletonRows(3)}</div>`;
      try {
        const { ok, results, error, checkedAt } = await searchProducts(term, 8);
        if (!ok || !results.length) throw new Error(error || 'No results');
        box.innerHTML = `<div class="card results" style="margin-top:16px" role="list">${results.map((p, i) => `
          <button type="button" class="row row-btn" role="listitem" data-pick="${i}">
            ${p.image ? `<img class="thumb" src="${esc(p.image)}" alt="" loading="lazy">` : ''}
            <span class="row-main"><span class="row-title" style="font-size:15px">${esc(p.name)}</span><span class="row-sub">${esc(p.unitPriceText || p.packSize || '')}</span></span>
            <span class="row-end">${priceBlock({ price: priceFromProduct(p, term), packs: 1 })}</span>
          </button>`).join('')}</div>`;
        box.onclick = (ev) => {
          const pick = ev.target.closest('[data-pick]');
          if (!pick) return;
          chosen = { ...results[Number(pick.dataset.pick)], checkedAt };
          chosenPrice = priceFromProduct(chosen, term);
          $b('#i-price').value = chosenPrice.amount.toFixed(2);
          $b('#i-price').dispatchEvent(new Event('input'));
          const prod = $b('#i-product');
          prod.hidden = false;
          prod.querySelector('.row-sub').textContent = `${chosen.name}${chosen.unitPriceText ? ` · ${chosen.unitPriceText}` : ''}`;
          $b('#i-product-link').innerHTML = productLinkHtml(chosenPrice, { full: true }); // the name shown and the page it opens are the same product
          box.innerHTML = '';
        };
      } catch (err) {
        box.innerHTML = `<p class="note">Couldn't reach ${esc(retailerOf(storeRetailer).name)} (${esc(err.message)}). Enter the price by hand.</p>`;
      }
    }
    if (e.target.closest('[data-delete]')) {
      let idx = -1;
      let removed = null;
      await updateList((l) => {
        idx = l.items.findIndex((i) => i.id === item.id);
        if (idx < 0) return false;
        [removed] = l.items.splice(idx, 1);
      });
      s.close();
      if (removed) toast(`Deleted ${removed.name}`, { action: 'Undo', onAction: () => restore(removed, idx) });
    }
  });

  let saving = false;
  const save = async () => {
    if (saving) return; // a double tap, or Enter and the button together, must not add it twice
    const name = $b('#i-name').value.trim();
    if (!name) { $b('#i-name').focus(); return; }
    saving = true;
    // Only what was typed here. Everything else about the item (a price that
    // arrived while the sheet was open, a tick) is left as it is stored now.
    const edits = {
      name,
      quantity: sensibleQuantity($b('#i-qty').value),
      unit: $b('#i-unit').value.trim(),
      category: $b('#i-cat').value,
      searchTerm: $b('#i-term').value.trim() || name.toLowerCase(),
      packs: Number(body.querySelector('[data-stepper="packs"] output').textContent) || 1,
    };

    const priceStr = $b('#i-price').value.trim();
    const amount = priceStr === '' ? null : Math.max(0, Math.round(Number(priceStr) * 100) / 100);
    let newPrice; // stays undefined when the price wasn't touched
    if (chosen && amount === chosenPrice.amount) {
      newPrice = { ...priceFromProduct(chosen, edits.searchTerm) };
      newPrice.suspect = false;
      await setPrice(edits.searchTerm, amount, chosen.name, { retailer: chosenPrice.retailer || storeRetailer, productId: chosen.id, link: chosen.link });
    } else if (amount != null && (amount !== startAmount || !item.price || item.price.suspect)) {
      newPrice = { ...(item.price?.productName ? { productName: item.price.productName } : {}), amount, source: 'manual' };
      await setPrice(edits.searchTerm, amount, item.price?.productName || name, { retailer: storeRetailer });
    } else if (amount == null && priceStr === '' && Number.isFinite(startAmount)) {
      newPrice = { status: 'failed' };
    }

    if (edits.category !== startCategory) await setOverride(name, edits.category);

    const saved = await updateList((l) => {
      const current = l.items.find((i) => i.id === item.id);
      if (current) {
        Object.assign(current, edits);
        if (newPrice !== undefined) current.price = newPrice;
      } else if (!existing) {
        l.items.push({ ...item, ...edits, price: newPrice ?? item.price ?? null });
      } else {
        return false; // deleted while the sheet was open: don't bring it back
      }
    });
    s.close();
    if (!existing && !newPrice && saved && navigator.onLine) priceList(saved);
  };
  s.dialog.querySelector('[data-save]').addEventListener('click', save);
  body.addEventListener('submit', (e) => { e.preventDefault(); save(); });
  if (!existing) $b('#i-name').focus();
}

// --- Share / export ------------------------------------------------------------
async function shareMenu(list) {
  const store = await getActiveStore();
  const canShare = typeof navigator.share === 'function';
  const choice = await actionSheet({
    title: 'Share list',
    options: [
      ...(canShare ? [{ label: 'Share…', icon: 'share', value: 'share' }] : []),
      { label: 'Copy as text', icon: 'copy', value: 'copy' },
      { label: 'Copy read-only link', icon: 'link', value: 'link' },
    ],
  });
  try {
    if (choice === 'share') {
      await navigator.share({ title: 'Shopping list', text: listToText(list, store) });
    } else if (choice === 'copy') {
      await navigator.clipboard.writeText(listToText(list, store));
      toast('List copied');
    } else if (choice === 'link') {
      const url = await shareLink(list, store);
      if (canShare) await navigator.share({ title: 'Shopping list', url });
      else { await navigator.clipboard.writeText(url); toast('Link copied'); }
    }
  } catch (e) {
    if (e.name !== 'AbortError') toast("Couldn't share. Try copying instead.");
  }
}

export { CATEGORY_BY_ID };
