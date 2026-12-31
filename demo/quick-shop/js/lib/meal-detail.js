/**
 * Loading what the meal sheet needs from the network and the phone: the recipe, a Orchard product for each
 * ingredient, and a real recipe page for a deal suggestion. The sums are in meal-model.js.
 */
import { listUserRecipes, getPrice, getSettings, getActiveRetailer } from './repo.js';
import { findRecipe, mealKey } from './engine.js';
import { findCandidates } from './web-recipe.js';
import { searchProducts } from './pricing.js';
import { priceFromProduct } from './loyal.js';
import { dealsForRows, recipeSource, webRecipeFromResult } from './meal-model.js';

/** The recipe a plan meal uses right now (yours, or the book's), as { src, mine }. */
export async function recipeForMeal(meal) {
  const mine = await listUserRecipes();
  return { src: recipeSource(findRecipe(meal, mine)), mine };
}

export { webRecipeFromResult };

/** For a deal suggestion: the best Kitchen Shelf match (if it's a good one), and the others as choices. Never throws. */
export async function findBbcForIdea(name, { minScore = 0.7 } = {}) {
  try {
    const results = await findCandidates(name, { limit: 5 });
    const best = results[0];
    return { best: best && (best.score ?? 1) >= minScore ? best : null, results };
  } catch (e) {
    return { best: null, results: [], error: e.message };
  }
}

const MEMO_MS = 10 * 60 * 1000;
const memo = new Map(); // search term → { at, price }: opening the same sheet twice doesn't ask twice (the server caches for a day as well)

/**
 * Match each ingredient to a product at the active store and its price. Rows that use one of this week's deals take the deal's
 * product (no look-up); your own price book comes next; the rest are looked up one at a time through the server.
 * onPrice(row, price|null, state) is called as each is settled; state = 'deal' | 'book' | 'orchard' | 'none'.
 * @returns {Promise<{error?: string, stopped?: boolean}>} error = why look-ups failed (blocked, offline, switched off)
 */
export async function priceRows(rows, { deals = [], dealsCheckedAt = null, isStale = () => false, onPrice }) {
  const settings = await getSettings();
  const store = (await getActiveRetailer()).id;
  const dealFor = new Map(dealsForRows(rows, deals).map(({ row, deal }) => [row.key, deal]));
  const todo = [];
  for (const row of rows) {
    if (row.pantry || !row.searchTerm) continue;
    const deal = dealFor.get(row.key);
    if (deal) { onPrice(row, priceFromProduct({ ...deal, checkedAt: deal.checkedAt || dealsCheckedAt }, row.searchTerm), 'deal'); continue; }
    const saved = await getPrice(row.searchTerm, store);
    if (saved) { onPrice(row, { amount: saved.price, source: 'pricebook', retailer: store, productName: saved.productName || row.name }, 'book'); continue; }
    todo.push(row);
  }
  if (!todo.length) return {};
  if (!settings.priceLookup || !navigator.onLine) {
    for (const row of todo) onPrice(row, null, 'none');
    return { error: settings.priceLookup ? "You're offline" : 'Price look-ups are switched off in Settings' };
  }
  let firstError = null;
  let failures = 0;
  for (const row of todo) {
    if (isStale()) return { stopped: true };
    if (failures >= 2) { onPrice(row, null, 'none'); continue; } // being blocked: don't keep asking
    const hit = memo.get(`${store}|${row.searchTerm}`);
    if (hit && Date.now() - hit.at < MEMO_MS) { onPrice(row, hit.price, hit.price ? 'orchard' : 'none'); continue; }
    try {
      const data = await searchProducts(row.searchTerm, 1, store);
      if (isStale()) return { stopped: true };
      const p = data.ok && data.results?.[0] ? priceFromProduct({ ...data.results[0], checkedAt: data.checkedAt }, row.searchTerm) : null;
      if (!data.ok) { failures++; firstError ??= data.error || 'Price look-up failed'; } else memo.set(`${store}|${row.searchTerm}`, { at: Date.now(), price: p });
      onPrice(row, p, p ? 'orchard' : 'none');
    } catch (e) {
      failures++;
      firstError ??= e.message;
      onPrice(row, null, 'none');
    }
  }
  return { error: firstError };
}
