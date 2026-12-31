/**
 * Compare: this week's list priced at each of your stores, side by side. Estimates, and honest about it:
 *   - totals at the regular price and with each store's card (Orchard Card, Corner Points…), and items not found
 *   - how many items matched confidently, and which matches are loose (flagged, with Fix)
 *   - the cheapest store is only highlighted when it found at least 80% of the list; a store that looks cheaper
 *     because it found less says so instead
 * Each store's colour marks its row. Prices come from demo-shop.js and your own price book
 * for that store; nothing here changes your list. Route: #/compare
 */
import { readList, listStores, getActiveStore, getPrice, setPrice, bus } from '../lib/repo.js';
import { retailerOf, retailerOfStore, RETAILERS } from '../lib/retailers.js';
import { searchProducts } from '../lib/pricing.js';
import { priceFromProduct, lineCosts } from '../lib/loyal.js';
import { bestMatch, matchQuality } from '../lib/match.js';
import { storePillHtml, storeColor } from '../lib/store-switch.js';
import { productLinkHtml } from '../lib/view-bits.js';
import { linkFor } from '../lib/product-link.js';
import { money, plural } from '../lib/format.js';
import { esc } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { sheet, toast } from '../lib/ui.js';

export const COVERAGE_MIN = 0.8;
const memo = new Map(); // `${retailer}|${term}` → results (this session)

/** One store's prices for the list: per item the best match (or your price-book price), and the totals. */
export function summarise(retailerId, items, found) {
  let regular = 0; let member = 0; let confident = 0; let loose = 0; const missing = []; const rows = [];
  for (const item of items) {
    const f = found.get(item.id);
    if (!f || f.state === 'pending') { rows.push({ item, state: 'pending' }); continue; }
    if (!f.price) { missing.push(item.name); rows.push({ item, state: 'missing', error: f.error }); continue; }
    const c = lineCosts({ price: f.price, packs: item.packs || 1 });
    regular += c.regular; member += c.loyal;
    if (f.level === 'confident' || f.level === 'book') confident++; else loose++;
    rows.push({ item, state: 'ok', price: f.price, level: f.level, c });
  }
  const done = rows.filter((r) => r.state !== 'pending').length;
  const pence = (n) => Math.round(n * 100) / 100;
  return { retailer: retailerId, regular: pence(regular), member: pence(member), confident, loose, missing, rows, done, total: items.length, coverage: items.length ? (confident + loose) / items.length : 0 };
}

/** Which store to highlight as cheapest: lowest member total among those that found ≥ 80% of the list. */
export function cheapestOf(summaries) {
  const done = summaries.filter((s) => s.done === s.total && s.total && retailerOf(s.retailer).prices !== false);
  const ok = done.filter((s) => s.coverage >= COVERAGE_MIN);
  const best = ok.sort((a, b) => a.member - b.member)[0] || null;
  const lowCover = done.filter((s) => s.coverage < COVERAGE_MIN && s.confident + s.loose > 0 && (!best || s.member < best.member));
  return { best: best?.retailer || null, warnings: lowCover.map((s) => s.retailer) };
}

export async function render(main) {
  let alive = true;
  const open = new Set();
  const extra = new Set(); // other supermarkets added just for this comparison
  const state = new Map(); // retailer → Map(itemId → { state, price, level, results, error })

  async function retailersToCompare() {
    const mine = [...new Set((await listStores()).map((s) => retailerOfStore(s).id))];
    return [...mine, ...[...extra].filter((r) => !mine.includes(r))];
  }

  async function priceAt(retailerId, items) {
    const r = retailerOf(retailerId);
    if (!state.has(retailerId)) state.set(retailerId, new Map());
    const m = state.get(retailerId);
    if (r.prices === false) return;
    let failures = 0;
    for (const item of items) {
      if (!alive) return;
      if (m.get(item.id)?.state === 'done') continue;
      const term = item.searchTerm || item.name;
      const book = await getPrice(term, retailerId);
      if (book) { m.set(item.id, { state: 'done', level: 'book', price: { amount: book.price, source: 'pricebook', retailer: retailerId, productName: book.productName || item.name, ...(book.link ? { link: book.link } : {}) } }); paint(); continue; }
      if (failures >= 3) { m.set(item.id, { state: 'done', price: null, error: 'lookups stopped (store not answering)' }); continue; }
      const key = `${retailerId}|${term}`;
      try {
        let res = memo.get(key);
        if (!res) { res = await searchProducts(term, 5, retailerId); if (res.ok) memo.set(key, res); }
        if (!res.ok) { failures++; m.set(item.id, { state: 'done', price: null, error: res.error }); paint(); continue; }
        const best = bestMatch(term, res.results, retailerId);
        if (!best || best.q.level === 'none') m.set(item.id, { state: 'done', price: null, results: res.results, error: 'no matching product' });
        else m.set(item.id, { state: 'done', level: best.q.level, results: res.results, price: { ...priceFromProduct({ ...best.p, checkedAt: res.checkedAt }, term), suspect: best.q.level !== 'confident' } });
      } catch (e) { failures++; m.set(item.id, { state: 'done', price: null, error: e.message }); }
      paint();
    }
  }

  let list = null; let active = null;
  async function start() {
    [list, active] = await Promise.all([readList(), getActiveStore()]);
    paint();
    if (!list?.items?.length) return;
    const ids = await retailersToCompare();
    await Promise.all(ids.map((id) => priceAt(id, list.items)));
    paint();
  }

  function storeCard(s, cheapest) {
    const r = retailerOf(s.retailer);
    const scheme = r.loyalty?.scheme;
    const isOpen = open.has(r.id);
    if (r.prices === false) {
      return `<div class="card compare-card" data-retailer="${r.id}"><div class="row has-lead"><span class="store-dot" style="background:${storeColor(r.id)}"></span>
        <span class="row-main"><span class="row-title">${esc(r.name)}<span class="store-badge">${r.status === 'unsupported' ? 'Not supported' : 'Limited data'}</span></span><span class="row-sub">${esc(r.why || "Prices can't be looked up online")}</span></span></div></div>`;
    }
    const pending = s.done < s.total;
    const pct = Math.round(s.coverage * 100);
    const best = cheapest.best === r.id;
    const warn = cheapest.warnings.includes(r.id);
    const showMember = scheme && s.member < s.regular - 0.004;
    return `<div class="card compare-card${best ? ' is-cheapest' : ''}" data-retailer="${r.id}">
      <button type="button" class="row row-btn has-lead" data-toggle="${r.id}" aria-expanded="${isOpen}">
        <span class="store-dot" style="background:${storeColor(r.id)}" aria-hidden="true"></span>
        <span class="row-main"><span class="row-title">${esc(r.name)}${r.status === 'beta' ? '<span class="store-badge">Beta</span>' : r.status === 'limited' ? '<span class="store-badge">Limited</span>' : ''}${best ? '<span class="store-badge cheapest">Cheapest</span>' : ''}</span>
          <span class="row-sub">${pending ? `Pricing… ${s.done} of ${s.total}` : `${s.confident + s.loose} of ${plural(s.total, 'item')} found (${pct}%) · ${s.confident} confident${s.loose ? `, ${s.loose} loose` : ''}${s.missing.length ? ` · ${s.missing.length} not found` : ''}`}</span>
          ${warn && !pending ? `<span class="row-sub warn-text">${icon('warning', 13)} Looks cheaper, but only ${pct}% of the list was found: not a fair comparison</span>` : ''}</span>
        <span class="row-end compare-total"><span class="price${showMember ? ' loyal' : ''}">${money(showMember ? s.member : s.regular)}</span>${showMember ? `<span class="price-sub">${esc(scheme)} · ${money(s.regular)} regular</span>` : '<span class="price-sub">regular</span>'}</span>
      </button>
      ${isOpen ? s.rows.map((row) => compareRow(r, row)).join('') : ''}
    </div>`;
  }

  function compareRow(r, row) {
    const name = esc(row.item.name);
    if (row.state === 'pending') return `<div class="row compare-row"><span class="row-main"><span class="row-title">${name}</span><span class="row-sub">Looking…</span></span><span class="sk price-pending"></span></div>`;
    if (row.state === 'missing') {
      const l = linkFor({ productName: row.item.searchTerm || row.item.name, retailer: r.id });
      return `<div class="row compare-row"><span class="row-main"><span class="row-title">${name}</span><span class="row-sub">Not found${row.error && row.error !== 'no matching product' ? ` (${esc(row.error)})` : ''}${l ? ` · <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">Search on ${esc(r.name)}</a>` : ''}</span></span>
        <button type="button" class="text-btn" data-fix="${r.id}|${esc(row.item.id)}">Fix</button></div>`;
    }
    const p = row.price;
    const flag = row.level === 'loose' ? '<span class="tag warn">Loose match</span>' : row.level === 'book' ? '<span class="tag">Your price</span>' : '';
    const memberNote = row.c.hasLoyal ? `<span class="price-sub">${esc(p.scheme || 'Member')} · ${money(row.c.regular)} regular</span>` : '';
    return `<div class="row compare-row"><span class="row-main"><span class="row-title">${name} ${flag}</span><span class="row-sub">${esc(p.productName || '')}${row.c.packs > 1 ? ` · ×${row.c.packs}` : ''}</span></span>
      <span class="row-end"><span class="price-stack"><span class="price${row.c.hasLoyal ? ' loyal' : ''}">${money(row.c.loyal)}</span>${memberNote}</span>${productLinkHtml(p)}
      ${row.level !== 'book' ? `<button type="button" class="text-btn" data-fix="${r.id}|${esc(row.item.id)}">${row.level === 'loose' ? 'Fix' : 'Change'}</button>` : ''}</span></div>`;
  }

  let painting = false;
  function paint() {
    if (!alive || painting) return;
    painting = true;
    requestAnimationFrame(async () => {
      painting = false;
      if (!alive) return;
      const head = `<div class="backbar"><a class="text-btn back-link" href="#/list">${icon('left', 22)}List</a></div>
        <header class="nav nav-sub"><div><h1>Compare</h1>${storePillHtml(active)}</div></header>`;
      if (!list?.items?.length) { main.innerHTML = `${head}<div class="empty">${icon('list', 40)}<p>No list to compare yet. Plan a few meals to build one.</p><a class="btn btn-secondary" href="#/plan">Plan meals</a></div>`; return; }
      const ids = await retailersToCompare();
      const sums = ids.map((id) => summarise(id, list.items, state.get(id) || new Map()));
      const cheapest = cheapestOf(sums);
      const others = RETAILERS.filter((r) => !ids.includes(r.id) && r.prices !== false);
      const y = main.scrollTop;
      main.innerHTML = `${head}
        <p class="group-foot compare-intro">Estimates: this week's list (${plural(list.items.length, 'item')}) priced at each of your stores. Products are matched by name, so check loose matches. A store is only called cheapest when it found at least ${Math.round(COVERAGE_MIN * 100)}% of the list.</p>
        <section class="group compare-list">${sums.map((s) => storeCard(s, cheapest)).join('')}</section>
        ${others.length ? `<section class="group"><h2 class="group-head"><span>Compare with another supermarket</span></h2><div class="chips">${others.map((r) => `<button type="button" class="chip" data-extra="${r.id}"><span class="store-dot" style="background:${storeColor(r.id)}"></span>${esc(r.name)}</button>`).join('')}</div></section>` : ''}`;
      main.scrollTop = y;
    });
  }

  async function fix(retailerId, itemId) {
    const item = list.items.find((i) => i.id === itemId);
    const f = state.get(retailerId)?.get(itemId) || {};
    const r = retailerOf(retailerId);
    const term = item.searchTerm || item.name;
    const results = f.results || (await searchProducts(term, 5, retailerId).catch(() => ({ results: [] }))).results || [];
    const body = document.createElement('div');
    body.innerHTML = `<p class="sheet-text">Which ${esc(r.name)} product is “${esc(item.name)}”? Your choice is remembered for ${esc(r.name)}.</p>
      <div class="card">${results.length ? results.map((p, i) => { const q = matchQuality(term, p.name, retailerId); return `<button type="button" class="row row-btn" data-pick="${i}"><span class="row-main"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${money(p.price)}${p.memberPrice ? ` · ${esc(p.scheme)} ${money(p.memberPrice)}` : ''}${q.level !== 'confident' ? ` · ${q.level === 'loose' ? 'loose match' : 'different product?'}` : ''}</span></span></button>`; }).join('') : `<div class="row"><span class="row-main"><span class="row-sub">No products found at ${esc(r.name)} for “${esc(term)}”.</span></span></div>`}</div>`;
    const s = sheet({ title: `Fix: ${item.name}`, body });
    body.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-pick]');
      if (!b) return;
      const p = results[Number(b.dataset.pick)];
      const price = { ...priceFromProduct(p, term), suspect: false };
      await setPrice(term, price.amount, p.name, { retailer: retailerId, productId: p.id, link: p.link });
      state.get(retailerId).set(itemId, { state: 'done', level: 'book', price: { ...price, source: 'pricebook' }, results });
      s.close(); toast(`${item.name} at ${r.name}: ${p.name}`); paint();
    });
  }

  async function onClick(e) {
    const t = e.target.closest('[data-toggle]');
    if (t) { const id = t.dataset.toggle; if (open.has(id)) open.delete(id); else open.add(id); paint(); return; }
    const x = e.target.closest('[data-extra]');
    if (x) { extra.add(x.dataset.extra); paint(); await priceAt(x.dataset.extra, list.items); paint(); return; }
    const f = e.target.closest('[data-fix]');
    if (f) { const [rid, iid] = f.dataset.fix.split('|'); fix(rid, iid); }
  }
  const onBus = (e) => { if (['list', 'stores', 'settings', 'all'].includes(e.detail)) { readList().then((l) => { list = l; getActiveStore().then((a) => { active = a; paint(); }); }); } };
  main.addEventListener('click', onClick);
  bus.addEventListener('change', onBus);
  await start();
  return () => { alive = false; main.removeEventListener('click', onClick); bus.removeEventListener('change', onBus); };
}
