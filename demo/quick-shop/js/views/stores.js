/**
 * Stores: picker, route editor (drag + up/down), and calibrate mode.
 * Routes: #/stores, #/stores/:id, #/stores/:id/calibrate
 */
import { listStores, getStore, saveStore, createStore, deleteStore, getSettings, saveSettings, setPrimaryStore, bus } from '../lib/repo.js';
import { RETAILERS, retailerOfStore } from '../lib/retailers.js';
import { storePillHtml, switchStore, storeColor } from '../lib/store-switch.js';
import { CATEGORY_BY_ID, PINNED_LAST } from '../lib/categories.js';
import { routeOrder } from '../lib/sort.js';
import { esc, el, haptic, reducedMotion } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { sheet, confirmSheet, toast, actionSheet } from '../lib/ui.js';

export async function render(main, params) {
  const [id, mode] = params;
  if (id && mode === 'calibrate') return calibrate(main, decodeURIComponent(id));
  if (id) return editor(main, decodeURIComponent(id));
  return picker(main);
}

function askName(title, value = '') {
  return new Promise((resolve) => {
    const body = el(`<form autocomplete="off"><div class="card"><div class="row"><label class="visually-hidden" for="s-name">Store name</label><input class="field left" id="s-name" value="${esc(value)}" placeholder="e.g. Orchard Local" required></div></div></form>`);
    const s = sheet({ title, body, actions: '<button type="button" class="btn btn-primary btn-block" data-ok>Save</button>', onClose: resolve });
    const ok = () => { const v = body.querySelector('input').value.trim(); if (v) s.close(v); };
    s.dialog.querySelector('[data-ok]').addEventListener('click', ok);
    body.addEventListener('submit', (e) => { e.preventDefault(); ok(); });
    body.querySelector('input').focus();
  });
}

const STATUS_LABEL = { supported: '', beta: 'Beta', limited: 'Limited data', unsupported: 'Not supported' };
const STATUS_SUB = {
  supported: 'Prices, offers and member prices',
  beta: 'Prices and offers from its public pages: new and unverified',
  limited: 'Little or no online pricing',
  unsupported: "Route only: prices can't be looked up",
};

/** Add a store: choose the supermarket, then name the branch. */
export function askNewStore({ title = 'Add a store', intro = '', okLabel = 'Add store' } = {}) {
  return new Promise((resolve) => {
    let retailer = null;
    const body = el(`<form autocomplete="off">
      ${intro ? `<p class="sheet-text">${esc(intro)}</p>` : ''}
      <div class="card" role="radiogroup" aria-label="Supermarket" id="ns-list">
        ${RETAILERS.map((r) => `<button type="button" class="row row-btn has-lead" role="radio" aria-checked="false" data-retailer="${r.id}">
          <span class="store-dot" style="background:${storeColor(r.id)}" aria-hidden="true"></span>
          <span class="row-main"><span class="row-title">${esc(r.name)}${STATUS_LABEL[r.status] ? `<span class="store-badge">${STATUS_LABEL[r.status]}</span>` : ''}</span>
            <span class="row-sub">${esc(r.why || STATUS_SUB[r.status])}${r.loyalty ? ` · ${esc(r.loyalty.scheme)}` : ''}</span></span>
        </button>`).join('')}
      </div>
      <div class="card" style="margin-top:16px"><div class="row input-row"><label for="ns-branch">Branch</label><input class="field" id="ns-branch" placeholder="e.g. Mill Lane"></div></div>
      <p class="group-foot">A new store starts with a default walking order for that kind of shop. Calibrate it in the shop to match your branch.</p>
    </form>`);
    const s = sheet({ title, body, actions: `<button type="button" class="btn btn-primary btn-block" data-ok disabled>${esc(okLabel)}</button>`, onClose: resolve });
    const okBtn = s.dialog.querySelector('[data-ok]');
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-retailer]');
      if (!b) return;
      retailer = b.dataset.retailer;
      for (const x of body.querySelectorAll('[data-retailer]')) x.setAttribute('aria-checked', String(x === b));
      okBtn.disabled = false;
      body.querySelector('#ns-branch').focus();
    });
    const ok = () => { if (retailer) s.close({ retailer, branch: body.querySelector('#ns-branch').value.trim() }); };
    okBtn.addEventListener('click', ok);
    body.addEventListener('submit', (e) => { e.preventDefault(); ok(); });
  });
}

// --- Picker -------------------------------------------------------------------
async function picker(main) {
  async function draw() {
    const [stores, { activeStoreId }] = await Promise.all([listStores(), getSettings()]);
    main.innerHTML = `
      <header class="nav"><div><h1>Stores</h1>${storePillHtml(stores.find((s) => s.id === activeStoreId))}</div></header>
      <section class="group" aria-labelledby="st-h">
        <h2 class="group-head" id="st-h"><span>Your stores</span></h2>
        <div class="card" role="radiogroup" aria-label="Active store">
          ${stores.map((s) => { const r = retailerOfStore(s); return `
            <div class="row has-lead">
              <button type="button" class="icon-btn" role="radio" aria-checked="${s.id === activeStoreId}" data-use="${esc(s.id)}" aria-label="Use ${esc(s.name)}" style="margin:-8px -6px -8px -10px">
                ${s.id === activeStoreId ? `<span class="radio-mark">${icon('check', 22)}</span>` : `<span class="store-dot" style="background:${storeColor(r.id)}"></span>`}
              </button>
              <a class="row-main row-main-btn" href="#/stores/${encodeURIComponent(s.id)}" style="color:inherit;text-decoration:none">
                <span class="row-title">${esc(s.name)}${s.primary ? '<span class="store-badge">Primary</span>' : ''}${STATUS_LABEL[r.status] ? `<span class="store-badge">${STATUS_LABEL[r.status]}</span>` : ''}</span>
                <span class="row-sub">${s.id === activeStoreId ? 'Active · ' : ''}${routeOrder(s).filter((c) => !s.hidden?.includes(c)).length} sections${s.template === 'default' ? ' · <span class="template-note">default — calibrate to your branch</span>' : ''}</span>
              </a>
              <span class="row-end chev">${icon('right', 18)}</span>
            </div>`; }).join('')}
          <button type="button" class="row row-btn accent" data-action="add">${icon('plus', 22)}<span>Add store</span></button>
        </div>
        <p class="group-foot">Tap the tick column to switch stores: the list is re-priced there and follows its route. Open a store to edit or calibrate its route, or make it your primary.</p>
      </section>`;
  }
  async function onClick(e) {
    const use = e.target.closest('[data-use]');
    if (use) { await switchStore(use.dataset.use); return; }
    if (e.target.closest('[data-action="add"]')) {
      const pick = await askNewStore();
      if (pick) { const s = await createStore(pick); location.hash = `#/stores/${encodeURIComponent(s.id)}`; }
    }
  }
  const onChange = () => draw();
  main.addEventListener('click', onClick);
  bus.addEventListener('change', onChange);
  await draw();
  return () => { main.removeEventListener('click', onClick); bus.removeEventListener('change', onChange); };
}

// --- Route editor ---------------------------------------------------------------
async function editor(main, id) {
  let store = await getStore(id);
  if (!store) { location.hash = '#/stores'; return; }
  let dragging = false;

  const movable = () => routeOrder(store).filter((c) => !PINNED_LAST.includes(c));

  async function persist(order) {
    store = { ...store, order: [...order, ...PINNED_LAST], template: store.template === 'calibrated' ? 'calibrated' : 'custom' };
    await saveStore(store);
  }

  async function draw() {
    store = await getStore(id);
    if (!store) return;
    const { activeStoreId } = await getSettings();
    const order = movable();
    main.innerHTML = `
      <div class="backbar">
        <a class="text-btn back-link" href="#/stores">${icon('left', 22)}Stores</a>
      </div>
      <header class="nav nav-sub"><div><h1 class="${store.name.length > 18 ? 'long' : ''}">${esc(store.name)}</h1><p class="subtitle">${esc(retailerOfStore(store).name)} · ${store.id === activeStoreId ? 'Active store' : 'Not active'}${store.primary ? ' · Primary' : ''}</p></div></header>
      ${store.template === 'default' ? `<div class="card" style="margin-top:12px"><div class="banner">${icon('target', 20)}<div><strong>Default route — calibrate to your branch.</strong> This is a starting order for a typical ${esc(retailerOfStore(store).name)}, not your branch. Walk the shop with Calibrate, or reorder below.</div></div></div>` : ''}

      <div class="hstack" style="margin-top:16px">
        ${store.id === activeStoreId ? '' : '<button type="button" class="btn btn-primary btn-sm" data-action="use">Use this store</button>'}
        ${store.primary ? '' : '<button type="button" class="btn btn-secondary btn-sm" data-action="primary">Make primary</button>'}
        <a class="btn btn-secondary btn-sm" href="#/stores/${encodeURIComponent(store.id)}/calibrate">${icon('target', 18)}Calibrate in store</a>
      </div>

      <section class="group" aria-labelledby="ro-h">
        <h2 class="group-head" id="ro-h"><span>Walking order</span></h2>
        <ol class="card" id="route" style="list-style:none;margin:0;padding:0">
          ${order.map((c, i) => {
            const hidden = store.hidden?.includes(c);
            const name = esc(CATEGORY_BY_ID[c].name);
            return `<li class="row route-row ${hidden ? 'is-hidden' : ''}" data-cat="${c}">
              <span class="num" aria-hidden="true">${i + 1}</span>
              <button type="button" class="row-main row-main-btn" data-opts="${c}" aria-label="${name}, stop ${i + 1}${hidden ? ', hidden' : ''}. More options">
                <span class="row-title">${name}</span>${hidden ? '<span class="row-sub">Hidden unless it has items</span>' : ''}
              </button>
              <span class="updown">
                <button type="button" class="icon-btn" data-move="-1" aria-label="Move ${name} up" ${i === 0 ? 'disabled' : ''}>${icon('up', 20)}</button>
                <button type="button" class="icon-btn" data-move="1" aria-label="Move ${name} down" ${i === order.length - 1 ? 'disabled' : ''}>${icon('down', 20)}</button>
              </span>
              <span class="drag-handle" aria-hidden="true">${icon('grip', 20)}</span>
            </li>`;
          }).join('')}
          ${PINNED_LAST.map((c, i) => `<li class="row route-row pinned">
              <span class="num" aria-hidden="true">${order.length + i + 1}</span>
              <span class="row-main"><span class="row-title">${esc(CATEGORY_BY_ID[c].name)}</span><span class="row-sub">Always last</span></span>
              <span class="row-end" style="color:var(--text-3);padding-right:8px">${icon('lock', 18)}</span>
            </li>`).join('')}
        </ol>
        <p class="group-foot">Drag the handle or use the arrows. Tap a section to hide it or move it to the top. Empty sections never show on your list.</p>
      </section>

      <section class="group">
        <div class="card">
          <button type="button" class="row row-btn accent" data-action="rename">${icon('pencil', 20)}<span>Rename store</span></button>
          <button type="button" class="row row-btn destructive" data-action="delete">${icon('trash', 20)}<span>Delete store</span></button>
        </div>
      </section>`;
    attachDrag(main.querySelector('#route'));
  }

  /** Pointer-based drag on the grip handle. Swaps with neighbours as you pass their midpoint. */
  function attachDrag(listEl) {
    listEl.addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('.drag-handle');
      if (!handle) return;
      e.preventDefault();
      const row = handle.closest('.route-row');
      let startY = e.clientY;
      dragging = true;
      row.classList.add('dragging');
      handle.setPointerCapture(e.pointerId);
      haptic(5);

      const move = (ev) => {
        let dy = ev.clientY - startY;
        const next = row.nextElementSibling;
        const prev = row.previousElementSibling;
        if (dy > 0 && next && !next.classList.contains('pinned') && dy > next.offsetHeight / 2) {
          const h = next.offsetHeight;
          row.before(next);
          slide(next, h);
          startY += h;
          dy -= h;
          haptic(3);
        } else if (dy < 0 && prev && dy < -prev.offsetHeight / 2) {
          const h = prev.offsetHeight;
          row.after(prev);
          slide(prev, -h);
          startY -= h;
          dy += h;
          haptic(3);
        }
        row.style.transform = `translateY(${dy}px) scale(1.02)`;
      };
      const up = async () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
        row.style.transform = '';
        row.classList.remove('dragging');
        dragging = false;
        await persist([...listEl.querySelectorAll('.route-row:not(.pinned)')].map((r) => r.dataset.cat));
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
  }
  const slide = (elm, from) => {
    if (!reducedMotion()) elm.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  };

  async function onClick(e) {
    const mv = e.target.closest('[data-move]');
    if (mv) {
      const cat = mv.closest('[data-cat]').dataset.cat;
      const order = movable();
      const i = order.indexOf(cat);
      const j = i + Number(mv.dataset.move);
      if (j < 0 || j >= order.length) return;
      [order[i], order[j]] = [order[j], order[i]];
      await persist(order);
      // Keep keyboard focus on the moved item's same button.
      main.querySelector(`[data-cat="${cat}"] [data-move="${mv.dataset.move}"]`)?.focus()
        || main.querySelector(`[data-cat="${cat}"] [data-move]:not([disabled])`)?.focus();
      return;
    }
    const opts = e.target.closest('[data-opts]');
    if (opts) {
      const c = opts.dataset.opts;
      const hidden = new Set(store.hidden || []);
      const choice = await actionSheet({
        title: CATEGORY_BY_ID[c].name,
        options: [
          { label: 'Move to top', icon: 'up', value: 'top' },
          { label: 'Move to bottom', icon: 'down', value: 'bottom' },
          { label: hidden.has(c) ? 'Show in route' : 'Hide from route', icon: hidden.has(c) ? 'eye' : 'eyeOff', value: 'hide' },
        ],
      });
      if (choice === 'hide') {
        if (hidden.has(c)) hidden.delete(c); else hidden.add(c);
        await saveStore({ ...store, hidden: [...hidden] });
      } else if (choice === 'top' || choice === 'bottom') {
        const order = movable().filter((x) => x !== c);
        await persist(choice === 'top' ? [c, ...order] : [...order, c]);
      }
      main.querySelector(`[data-opts="${c}"]`)?.focus();
      return;
    }
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'use') { await switchStore(store.id); }
    if (action === 'primary') { await setPrimaryStore(store.id); toast(`${store.name} is your primary store`); }
    if (action === 'rename') { const n = await askName('Rename store', store.name); if (n) await saveStore({ ...store, name: n }); }
    if (action === 'delete') {
      if ((await listStores()).length <= 1) return toast('Keep at least one store');
      if (await confirmSheet({ title: 'Delete store?', message: `“${store.name}” and its route will be removed.`, confirmLabel: 'Delete', destructive: true })) {
        await deleteStore(store.id);
        location.hash = '#/stores';
      }
    }
  }

  const onChange = (e) => { if (!dragging && ['stores', 'settings', 'all'].includes(e.detail)) draw(); };
  main.addEventListener('click', onClick);
  bus.addEventListener('change', onChange);
  await draw();
  return () => { main.removeEventListener('click', onClick); bus.removeEventListener('change', onChange); };
}

// --- Calibrate ------------------------------------------------------------------
async function calibrate(main, id) {
  const store = await getStore(id);
  if (!store) { location.hash = '#/stores'; return; }
  const candidates = routeOrder(store).filter((c) => !PINNED_LAST.includes(c));
  const picked = [];

  function draw() {
    main.innerHTML = `
      <div class="backbar">
        <a class="text-btn back-link" href="#/stores/${encodeURIComponent(id)}">${icon('left', 22)}Route</a>
      </div>
      <header class="nav nav-sub"><div><h1>Calibrate</h1><p class="subtitle">Walk the shop and tap each section as you reach it.</p></div></header>
      <div class="calib-grid" style="margin-top:16px" role="group" aria-label="Sections">
        ${candidates.map((c) => {
          const n = picked.indexOf(c);
          return `<button type="button" class="calib-btn ${n >= 0 ? 'picked' : ''}" data-cat="${c}" aria-pressed="${n >= 0}">
            <span class="n">${n >= 0 ? `#${n + 1}` : '—'}</span><span>${esc(CATEGORY_BY_ID[c].name)}</span>
          </button>`;
        }).join('')}
      </div>
      <p class="note">Tap again to undo a section. Anything you skip keeps its current relative place after the ones you tapped. Frozen stays last.</p>
      <div class="hstack" style="margin-top:16px;justify-content:center">
        <button type="button" class="text-btn" data-action="reset" ${picked.length ? '' : 'disabled'}>Start over</button>
      </div>
      <div class="fab-wrap">
        <button type="button" class="btn btn-primary" data-action="save" ${picked.length ? '' : 'disabled'}>Save order (${picked.length} of ${candidates.length})</button>
      </div>`;
  }

  async function onClick(e) {
    const b = e.target.closest('[data-cat]');
    if (b) {
      const c = b.dataset.cat;
      const i = picked.indexOf(c);
      if (i >= 0) picked.splice(i, 1); else { picked.push(c); haptic(10); }
      draw();
      main.querySelector(`[data-cat="${c}"]`)?.focus();
      return;
    }
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'reset') { picked.length = 0; draw(); }
    if (action === 'save') {
      const rest = candidates.filter((c) => !picked.includes(c));
      await saveStore({ ...store, order: [...picked, ...rest, ...PINNED_LAST], template: 'calibrated' });
      toast('Route saved');
      location.hash = `#/stores/${encodeURIComponent(id)}`;
    }
  }
  main.addEventListener('click', onClick);
  draw();
  return () => main.removeEventListener('click', onClick);
}
