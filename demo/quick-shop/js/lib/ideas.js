/**
 * Fresh Picks, card logic (pure: no network, no storage). The suggestions themselves are real recipe pages
 * found by the server's live pipeline (server/deal-meals.js); there is no preset list.
 *
 *   dealsByCatalogue(deals)          the best deal for each catalogue item (used to price ingredient rows)
 *   packQuantity(packSize, unit)     "650g" in grams, "x6" as a count…
 *
 * All measures are metric.
 */
import { matchCatalogue } from './engine.js';
import { hasEnded } from './deal-format.js';
import { isStapleDeal } from './staples.js';

export const FILTERS = [
  { id: 'deals', label: 'Deals' }, // labelled with the store's scheme on screen (Orchard Card, Corner Points…)
  { id: 'seasonal', label: 'Seasonal' },
  { id: 'quick', label: 'Quick' },
  { id: 'veggie', label: 'Veggie' },
  { id: 'batch', label: 'Batch cook' },
  { id: 'kid', label: 'Kid-friendly' },
];
export const QUICK_MINUTES = 30;

/** Quantity in a pack ("650g", "1kg", "x6") expressed in the catalogue's unit, or null if they don't compare. */
export function packQuantity(packSize, unit) {
  const s = String(packSize || '').toLowerCase().replace(/\s+/g, '');
  let m = s.match(/^(\d+(?:\.\d+)?)(kg|g)$/);
  if (m) return unit === 'g' ? Number(m[1]) * (m[2] === 'kg' ? 1000 : 1) : null;
  m = s.match(/^(\d+(?:\.\d+)?)(ml|cl|l|ltr|litre|litres)$/);
  if (m) return unit === 'ml' ? Number(m[1]) * ({ ml: 1, cl: 10 }[m[2]] ?? 1000) : null;
  m = s.match(/^x(\d+)$|^(\d+)(?:pack|pk|x)$/);
  if (m) return unit === 'count' ? Number(m[1] ?? m[2]) : null;
  return null;
}

/** The best deal for each catalogue item (largest saving), found from the staple each deal was searched under. */
export function dealsByCatalogue(deals) {
  const byCat = new Map();
  for (const d of deals || []) {
    if (!d || hasEnded(d) || !isStapleDeal(d)) continue;
    const id = matchCatalogue(d.term || '')?.id;
    if (!id) continue;
    const have = byCat.get(id);
    if (!have || (d.saving ?? 0) > (have.saving ?? 0)) byCat.set(id, d);
  }
  return byCat;
}
