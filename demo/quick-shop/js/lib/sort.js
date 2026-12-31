/** Route ordering: turn a flat item list into store sections in walking order. */
import { CATEGORY_BY_ID, CATEGORY_IDS, PINNED_LAST } from './categories.js';
import { lineCosts, priceTotals } from './loyal.js';

/** Store order with unknown ids dropped, missing ids added, pinned sections last. */
export function routeOrder(store) {
  const order = (store?.order || CATEGORY_IDS).filter((id) => CATEGORY_IDS.includes(id) && !PINNED_LAST.includes(id));
  for (const id of CATEGORY_IDS) if (!order.includes(id) && !PINNED_LAST.includes(id)) order.push(id);
  return [...order, ...PINNED_LAST];
}

/**
 * @returns {{ id, name, items, left }[]} non-empty sections in route order.
 * Unticked items keep their original order; ticked ones sink to the bottom.
 */
export function groupByRoute(items, store) {
  const buckets = new Map(routeOrder(store).map((id) => [id, []]));
  for (const item of items) (buckets.get(item.category) || buckets.get('other')).push(item);
  const sections = [];
  for (const [id, list] of buckets) {
    if (!list.length) continue;
    const open = list.filter((i) => !i.ticked);
    const done = list.filter((i) => i.ticked).sort((a, b) => (a.tickedAt || 0) - (b.tickedAt || 0));
    sections.push({ id, name: CATEGORY_BY_ID[id]?.name || id, items: [...open, ...done], left: open.length });
  }
  return sections;
}

/** Cost of one line at the regular price (price per pack x packs; a multi-buy that isn't tied to Orchard Card counts). */
export const lineTotal = (item) => lineCosts(item)?.regular ?? 0;

/** What the line costs with a Orchard Card card (the same as lineTotal when there's no Orchard Card price). */
export const loyalLineTotal = (item) => lineCosts(item)?.loyal ?? 0;

export function totals(items) {
  let total = 0, ticked = 0, priced = 0, loyalTotal = 0, loyalTicked = 0;
  for (const i of items) {
    const c = lineCosts(i);
    if (!c) continue;
    total += c.regular;
    loyalTotal += c.loyal;
    if (i.ticked) { ticked += c.regular; loyalTicked += c.loyal; }
    priced++;
  }
  const t = priceTotals(items);
  return {
    total, ticked, priced, count: items.length, left: items.filter((i) => !i.ticked).length,
    loyalTotal, loyalTicked, saving: t.saving, loyalItems: t.loyalItems, checkedAt: t.checkedAt,
  };
}
