/** Read-only shared list: #/view/<encoded list>. Nothing is saved. */
import { decodeShare } from '../lib/share.js';
import { groupByRoute, totals, lineTotal } from '../lib/sort.js';
import { money, qtyText } from '../lib/format.js';
import { esc } from '../lib/dom.js';
import { icon } from '../lib/icons.js';

export async function render(main, params) {
  let data;
  try {
    data = await decodeShare(params.join('/'));
  } catch {
    main.innerHTML = `<div class="empty">${icon('link', 40)}<p>This link doesn't contain a readable list.</p><a class="btn btn-secondary" href="#/plan">Open Quick Shop</a></div>`;
    return;
  }
  const { list, store } = data;
  const t = totals(list.items);
  main.innerHTML = `
    <header class="nav"><div><h1>Shopping list</h1><p class="subtitle">${esc(store.name)} · read-only</p></div></header>
    ${t.total ? `<div class="card summary" style="margin-top:8px"><div><div class="big">${money(t.total)}</div><div class="label">Estimated total</div></div></div>` : ''}
    ${groupByRoute(list.items, store).map((s) => `
      <section class="group" aria-label="${esc(s.name)}">
        <h2 class="group-head"><span>${esc(s.name)}</span><span class="count">${s.items.length}</span></h2>
        <ul class="card" style="list-style:none;margin:0;padding:0">${s.items.map((i) => `
          <li class="row"><span class="row-main"><span class="row-title">${esc(i.name)}</span>${qtyText(i) ? `<span class="row-sub">${esc(qtyText(i))}${i.packs > 1 ? ` · ${i.packs} packs` : ''}</span>` : ''}</span>
          <span class="row-end">${lineTotal(i) ? money(lineTotal(i)) : ''}</span></li>`).join('')}
        </ul>
      </section>`).join('')}
    ${list.pantry?.length ? `<p class="note" style="margin-top:16px">Check you have: ${esc(list.pantry.map((p) => p.name).join(', '))}</p>` : ''}
    <div class="hstack" style="justify-content:center;margin-top:32px"><a class="btn btn-secondary" href="#/plan">Open Quick Shop</a></div>`;
}
