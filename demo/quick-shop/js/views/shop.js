/**
 * Shop: the in-store list, as an ordinary tab (same page structure, large title and tab bar as Plan, List, Stores and Settings).
 * A sticky bar under the title keeps the current section, items left and the running total in view.
 * "Focus" (off by default, toggled from the title bar) narrows the page to the current section; "Exit focus" brings everything back.
 * Tap to tick → the row animates to the bottom of its section (FLIP) and fades;
 * a finished section collapses and the next one scrolls into view.
 * Keeps the screen awake via the Wake Lock API where supported.
 */
import { readList, updateList, getActiveStore, bus } from '../lib/repo.js';
import { groupByRoute, totals, lineTotal } from '../lib/sort.js';
import { lineCosts, schemeOf } from '../lib/loyal.js';
import { storePillHtml } from '../lib/store-switch.js';
import { retailerOfStore } from '../lib/retailers.js';
import { money, qtyText, plural } from '../lib/format.js';
import { esc, haptic, reducedMotion, calmRedraw } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { toast } from '../lib/ui.js';
import { CATEGORY_IDS } from '../lib/categories.js';

/** At the till you scan the store's card (Orchard Card, Corner Points…), so the member price is the one to show (in the accent colour, labelled). */
function shopPrice(i) {
  const c = lineCosts(i);
  if (c?.hasLoyal) return `<span class="price-stack"><span class="price loyal">${money(c.loyal)}</span><span class="price-sub">${esc(schemeOf(i.price) || 'Member price')}</span></span>`;
  return lineTotal(i) ? money(lineTotal(i)) : '';
}

const rowHtml = (i) => `
  <div class="row shop-row has-lead ${i.ticked ? 'is-ticked' : ''}" role="checkbox" aria-checked="${Boolean(i.ticked)}" tabindex="0" data-id="${i.id}">
    <span class="check">${icon('check', 18)}</span>
    <span class="row-main">
      <span class="row-title">${esc(i.name)}</span>
      ${qtyText(i) || i.packs > 1 ? `<span class="row-sub">${esc(qtyText(i))}${i.packs > 1 ? ` · ${i.packs} packs` : ''}</span>` : ''}
    </span>
    <span class="row-end">${shopPrice(i)}</span>
  </div>`;

export async function render(main) {
  let list = await readList();
  let store = await getActiveStore();
  const collapsedManual = new Map(); // sectionId -> bool (user override)
  let focus = false; // the optional distraction-free view: off whenever you arrive

  // --- Wake lock ---------------------------------------------------------------
  let wakeLock = null;
  const lockScreen = async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch { /* denied or unsupported: fine */ }
  };
  const onVisibility = () => { if (document.visibilityState === 'visible') lockScreen(); };
  document.addEventListener('visibilitychange', onVisibility);
  lockScreen();

  function sectionHtml(s) {
    const complete = s.left === 0;
    const collapsed = collapsedManual.has(s.id) ? collapsedManual.get(s.id) : complete;
    return `<section class="group shop-section ${complete ? 'complete' : ''} ${collapsed ? 'collapsed' : ''}" data-section="${s.id}" aria-label="${esc(s.name)}">
      <h2 class="group-head">
        <button type="button" class="collapse-btn" aria-expanded="${!collapsed}" data-toggle="${s.id}">
          <span>${esc(s.name)} <span class="done-mark" aria-label="done">${icon('check', 14, 'inline-icon')}</span></span>
          <span class="count">${complete ? 'Done' : `${s.left} left`}</span>
        </button>
      </h2>
      <div class="section-body"><div class="card">${s.items.map(rowHtml).join('')}</div></div>
    </section>`;
  }

  function headerStats() {
    const t = totals(list.items);
    const sections = groupByRoute(list.items, store);
    const current = sections.find((s) => s.left > 0);
    const pct = t.count ? Math.round(((t.count - t.left) / t.count) * 100) : 0;
    return { t, current, pct };
  }

  let shopScheme = retailerOfStore(store).loyalty?.scheme || 'member prices';
  function updateHeader() {
    const { t, current, pct } = headerStats();
    main.querySelector('.now-name').textContent = current ? current.name : 'All done';
    for (const sec of main.querySelectorAll('.shop-section')) sec.classList.toggle('current', Boolean(current) && sec.dataset.section === current.id);
    main.querySelector('.stats strong').textContent = t.left ? `${plural(t.left, 'item')} left` : 'Finished';
    main.querySelector('.stats span').textContent = t.total ? (t.saving > 0.004 ? `${money(t.loyalTicked)} of ${money(t.loyalTotal)} with ${shopScheme}` : `${money(t.ticked)} of ${money(t.total)}`) : '';
    main.querySelector('.progress > span').style.width = `${pct}%`;
    main.querySelector('.progress').setAttribute('aria-valuenow', String(pct));
    main.querySelector('#shop-done').hidden = t.left > 0;
  }

  const navHtml = (st, actions = '') => `
      <header class="nav">
        <div><h1>Shop</h1>${storePillHtml(st)}</div>
        <div class="nav-actions">${actions}</div>
      </header>`;

  function setFocus(on) {
    focus = on;
    main.querySelector('#shop-page')?.classList.toggle('focus', on);
    main.querySelectorAll('[data-action="focus"]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
    window.scrollTo(0, 0);
    measureBar();
  }

  function measureBar() {
    const bar = main.querySelector('.shop-bar');
    if (bar) document.documentElement.style.setProperty('--shop-head-h', `${bar.offsetHeight}px`);
  }

  function draw() {
    if (!list || !list.items.length) {
      main.innerHTML = `${navHtml(store)}
        <div class="empty">${icon('cart', 40)}<p>Nothing to shop for yet.</p><a class="btn btn-secondary" href="#/plan">Plan meals</a></div>`;
      return;
    }
    const sections = groupByRoute(list.items, store);
    main.innerHTML = `
      <div id="shop-page" class="${focus ? 'focus' : ''}">
      ${navHtml(store, `<button type="button" class="text-btn strong" data-action="focus" aria-pressed="${focus}">Focus</button>`)}
      <div class="shop-bar">
        <div class="shop-head">
          <button type="button" class="btn btn-secondary btn-sm exit-focus" data-action="focus" aria-pressed="${focus}">${icon('left', 16)}Exit focus</button>
          <span class="now" aria-live="polite"><span class="now-label">Now</span><span class="now-name"></span></span>
          <span class="stats"><strong></strong><span></span></span>
        </div>
        <div class="progress" role="progressbar" aria-label="Shopping progress" aria-valuemin="0" aria-valuemax="100"><span></span></div>
      </div>
      <div id="sections">${sections.map(sectionHtml).join('')}</div>
      <div class="shop-done" id="shop-done" hidden>
        <div class="big-check">${icon('check', 36)}</div>
        <h2>All done</h2>
        <p>Everything's in the basket.</p>
        <a class="btn btn-secondary" href="#/list">Back to list</a>
      </div>
      </div>`;
    updateHeader();
    measureBar();
  }

  /** Re-render one section with a FLIP animation of its rows. */
  function redrawSection(sectionId, { changedId } = {}) {
    const secEl = main.querySelector(`[data-section="${sectionId}"]`);
    const s = groupByRoute(list.items, store).find((x) => x.id === sectionId);
    if (!secEl || !s) return;
    const card = secEl.querySelector('.card');
    const before = new Map([...card.children].map((r) => [r.dataset.id, r.getBoundingClientRect().top]));
    const focused = document.activeElement?.dataset?.id;

    const fresh = document.createElement('template');
    fresh.innerHTML = sectionHtml(s).trim();
    const newSec = fresh.content.firstElementChild;
    // Keep current collapse state; we decide collapsing separately.
    newSec.classList.toggle('collapsed', secEl.classList.contains('collapsed'));
    newSec.querySelector('.collapse-btn').setAttribute('aria-expanded', String(!secEl.classList.contains('collapsed')));
    secEl.replaceWith(newSec);

    const newCard = newSec.querySelector('.card');
    if (!reducedMotion()) {
      for (const r of newCard.children) {
        const prev = before.get(r.dataset.id);
        if (prev == null) continue;
        const dy = prev - r.getBoundingClientRect().top;
        if (dy) r.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      }
    }
    if (changedId) newCard.querySelector(`[data-id="${changedId}"]`)?.classList.add('just-ticked');
    if (focused) newCard.querySelector(`[data-id="${focused}"]`)?.focus({ preventScroll: true });
    return { section: s, el: newSec };
  }

  function setCollapsed(sectionId, collapsed) {
    const secEl = main.querySelector(`[data-section="${sectionId}"]`);
    if (!secEl) return;
    secEl.classList.toggle('collapsed', collapsed);
    secEl.querySelector('.collapse-btn').setAttribute('aria-expanded', String(!collapsed));
  }

  async function toggle(id, { fromUndo = false } = {}) {
    const before = list.items.find((i) => i.id === id);
    if (!before) return;
    if (!before.ticked) haptic(10); // straight away, before the save
    // Flip just this item in what's stored now, so a price that arrived a moment
    // ago (or an edit) isn't overwritten by the copy this screen has been holding.
    let ticked = null;
    const saved = await updateList((l) => {
      const it = l.items.find((i) => i.id === id);
      if (!it) return false;
      it.ticked = !it.ticked;
      it.tickedAt = it.ticked ? Date.now() : null;
      ticked = it.ticked;
    }, { silent: true });
    if (!saved || ticked === null) return;
    list = saved;
    const item = list.items.find((i) => i.id === id);

    const sectionId = CATEGORY_IDS.includes(item.category) ? item.category : 'other';
    const res = redrawSection(sectionId, { changedId: item.ticked ? id : null });
    updateHeader();
    if (!res) return;
    const { section } = res;

    if (item.ticked && section.left === 0) {
      // Section finished: collapse it and bring the next one into view.
      collapsedManual.delete(section.id);
      const calm = reducedMotion();
      setTimeout(() => {
        setCollapsed(section.id, true);
        // Wait for the collapse to finish so the layout is stable, then scroll
        // the next unfinished section to just under the sticky header.
        setTimeout(() => {
          const target = main.querySelector('.shop-section:not(.complete)') || main.querySelector('#shop-done');
          if (!target) return;
          const bar = main.querySelector('.shop-bar');
          const headH = bar ? bar.offsetHeight + (parseFloat(getComputedStyle(bar).top) || 0) : 0;
          const top = target.getBoundingClientRect().top + scrollY - headH - 8;
          scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
        }, calm ? 0 : 340);
      }, calm ? 0 : 450);
    } else if (!item.ticked) {
      collapsedManual.delete(section.id);
      setCollapsed(section.id, false);
    }

    if (item.ticked && !fromUndo) {
      toast(`Ticked ${item.name}`, { action: 'Undo', onAction: () => { if (item.ticked) toggle(id, { fromUndo: true }); } });
    }
  }

  function onClick(e) {
    if (e.target.closest('[data-action="focus"]')) { setFocus(!focus); return; }
    const t = e.target.closest('[data-toggle]');
    if (t) {
      const secEl = t.closest('.shop-section');
      const collapsed = !secEl.classList.contains('collapsed');
      collapsedManual.set(t.dataset.toggle, collapsed);
      setCollapsed(t.dataset.toggle, collapsed);
      return;
    }
    const row = e.target.closest('.shop-row');
    if (row) toggle(row.dataset.id);
  }
  function onKey(e) {
    const row = e.target.closest('.shop-row');
    if (row && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); toggle(row.dataset.id); }
  }
  // Prices may arrive while shopping. If only prices changed, update the numbers
  // in place: redrawing the screen under your finger would lose the tap.
  const shape = (l) => (l?.items || []).map((i) => [i.id, i.name, i.category, i.quantity, i.unit, i.packs, i.ticked ? 1 : 0].join('|')).join('~');
  const refresh = calmRedraw(main, () => { const y = scrollY; draw(); scrollTo(0, y); });
  const onChange = async (e) => {
    if (!['list', 'stores', 'all'].includes(e.detail)) return;
    const fresh = await readList();
    const freshStore = await getActiveStore();
    const same = fresh && shape(fresh) === shape(list) && JSON.stringify(freshStore.order) === JSON.stringify(store.order)
      && JSON.stringify(freshStore.hidden) === JSON.stringify(store.hidden);
    list = fresh;
    store = freshStore;
    if (!same) { refresh.request(); return; }
    for (const row of main.querySelectorAll('.shop-row')) {
      const it = list.items.find((i) => i.id === row.dataset.id);
      const cell = row.querySelector('.row-end');
      const html = it ? shopPrice(it) : '';
      if (cell && cell.innerHTML !== html) cell.innerHTML = html;
    }
    updateHeader();
  };

  main.addEventListener('click', onClick);
  main.addEventListener('keydown', onKey);
  bus.addEventListener('change', onChange);
  draw();

  return () => {
    refresh.dispose();
    main.removeEventListener('click', onClick);
    main.removeEventListener('keydown', onKey);
    bus.removeEventListener('change', onChange);
    document.removeEventListener('visibilitychange', onVisibility);
    wakeLock?.release().catch(() => {});
  };
}
