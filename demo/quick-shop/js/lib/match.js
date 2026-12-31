/**
 * How well a store's product matches a shopping-list item: shared by every store, tuned per store (its own-brand
 * words are ignored: "Corner & Co Chicken Breast Fillets 650g" is a chicken breast, not a Corner & Co).
 *
 *   matchQuality('chicken breast', 'Corner & Co Chicken Breast Fillets 650g', 'corner') → { score: 1, level: 'confident' }
 *   level: 'confident' (every word of the item, nothing that makes it a different product)
 *        | 'loose'     (most of it: worth a check; flagged in Compare)
 *        | 'none'      (not the same thing)
 */
import { retailerOf } from './retailers.js';

const sing = (w) => (w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && /(oes|ches|shes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const STOP = new Set(['and', 'with', 'the', 'fresh', 'british', 'large', 'small', 'medium', 'pack', 'of', 'in', 'a', 'x', 'free', 'range', 'organic', 'whole', 'loose', 'each', 'approx', 'class', 'ripe', 'ready', 'to', 'eat', 'value', 'essential', 'basics']);
const words = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\d+(\.\d+)?\s?(kg|g|ml|cl|l|ltr|litre|pk|pack|x)\b/g, ' ')
  .split(/[^a-z]+/).filter((w) => w.length > 1).map(sing).filter((w) => !STOP.has(w));
// Words that make it a different product from a plain ingredient (unless the item says so too).
const DIFFERENT = ['flavour', 'flavoured', 'crisp', 'sauce', 'soup', 'ready', 'meal', 'kit', 'sandwich', 'pizza', 'pie', 'cake', 'drink', 'juice', 'snack', 'bar', 'pot', 'noodle', 'stock', 'gravy', 'seasoning', 'paste', 'powder', 'dried', 'frozen', 'tinned', 'canned', 'smoothie', 'yoghurt', 'cat', 'dog', 'baby'];

export function matchQuality(term, productName, retailerId = 'orchard') {
  const own = new Set((retailerOf(retailerId).ownBrand || []).flatMap(words));
  const want = [...new Set(words(term))];
  const have = new Set(words(productName).filter((w) => !own.has(w) || want.includes(w)));
  if (!want.length || !have.size) return { score: 0, level: 'none', missing: want };
  const missing = want.filter((w) => !have.has(w) && ![...have].some((h) => h.startsWith(w) || w.startsWith(h)));
  const score = (want.length - missing.length) / want.length;
  const odd = DIFFERENT.filter((d) => have.has(d) && !want.includes(d));
  const level = odd.length ? 'none' : score >= 0.999 ? 'confident' : score >= 0.5 ? 'loose' : 'none';
  return { score: Math.round(score * 100) / 100, level, missing, odd };
}

/** The best of a store's results for an item: the most confident match, then the cheapest. */
export function bestMatch(term, results = [], retailerId = 'orchard') {
  const rank = { confident: 2, loose: 1, none: 0 };
  return results.map((p) => ({ p, q: matchQuality(term, p.name, retailerId) }))
    .sort((a, b) => rank[b.q.level] - rank[a.q.level] || b.q.score - a.q.score || (a.p.price ?? 99) - (b.p.price ?? 99))[0] || null;
}
