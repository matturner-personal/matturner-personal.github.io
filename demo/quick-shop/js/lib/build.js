/**
 * "Build list": work the plan out on the phone, turn it into list items,
 * apply remembered category overrides, save, then price in the background.
 */
import { getOverrides, createListForPlan, updateList, updatePlan, listUserRecipes, getCurrentList, bus } from './repo.js';
import { findRecipe, recipeIngredients, buildShoppingList } from './engine.js';
import { priceItems } from './pricing.js';
import { keyOf, uid } from './format.js';
import { recordLocal } from './diag.js';

export const buildState = { running: false, error: null, demo: false };
const notify = () => bus.dispatchEvent(new CustomEvent('change', { detail: 'build' }));

export function toListItem(raw, overrides = {}) {
  const ov = overrides[keyOf(raw.name)];
  return {
    id: uid(),
    name: raw.name,
    quantity: raw.quantity,
    unit: raw.unit || '',
    category: ov?.category || raw.category || 'other',
    searchTerm: raw.searchTerm || raw.name.toLowerCase(),
    meals: raw.meals || [],
    packs: 1,
    price: null,
    ticked: false,
  };
}

/**
 * Rebuilding the list (say, after adding a forgotten meal) keeps what you did to the old one:
 *   - items you added by hand (no meal of their own) come across as they are, ticked or not
 *   - a ticked item stays ticked if the new list needs the same thing and no more of it; if a meal now needs more
 *     (2 packs of mince instead of 1) it comes back unticked, so you don't miss the extra
 *   - the price it had (including one you typed) is kept for the same item, so nothing has to be looked up again
 * Edits to built items (a rename, a different quantity) are replaced by the new build.
 * @returns {object[]} the new items
 */
export function carryOver(oldItems = [], newItems = []) {
  const byName = new Map(oldItems.filter((i) => i.meals?.length).map((i) => [keyOf(i.name), i]));
  const out = newItems.map((n) => {
    const o = byName.get(keyOf(n.name));
    if (!o) return n;
    const same = String(o.unit || '') === String(n.unit || '') && Number(n.quantity) <= Number(o.quantity);
    return { ...n, ticked: Boolean(o.ticked) && same, tickedAt: o.ticked && same ? o.tickedAt || null : null, price: same && Number.isFinite(o.price?.amount) ? o.price : n.price, packs: same ? o.packs || 1 : n.packs };
  });
  const names = new Set(out.map((i) => keyOf(i.name)));
  for (const o of oldItems) if (!o.meals?.length && !names.has(keyOf(o.name))) out.push(o); // added by hand
  return out;
}

/** Which meals the free builder can do on the phone, and which it can't. */
export async function analysePlan(plan) {
  const mine = await listUserRecipes();
  const known = [];
  const unknown = [];
  for (const meal of plan.meals) {
    const hit = findRecipe(meal, mine);
    if (hit) known.push({ meal, ...hit }); else unknown.push(meal);
  }
  return { known, unknown };
}

/** Free: recipe book + your saved recipes, worked out on the phone. */
async function buildFree(plan) {
  const mine = await listUserRecipes();
  const entries = [];
  const skipped = [];
  for (const meal of plan.meals) {
    const hit = findRecipe(meal, mine);
    if (hit) entries.push({ meal: meal.name, portions: meal.portions, ingredients: recipeIngredients(hit.recipe) });
    else skipped.push(meal.name);
  }
  const { items, pantry } = buildShoppingList(entries);
  // Meals nobody worked out still get a line, so they aren't forgotten.
  for (const name of skipped) {
    items.push({ name: `Ingredients for ${name}`, quantity: 1, unit: 'x', category: 'other', searchTerm: name.toLowerCase(), meals: [name] });
  }
  recordLocal('builder', { ok: true, mode: 'free', items: items.length, meals: plan.meals.length, skipped });
  return { items, pantry };
}

export async function buildList(plan) {
  if (buildState.running) return;
  Object.assign(buildState, { running: true, error: null, demo: false });
  notify();
  try {
    const data = await buildFree(plan);
    const overrides = await getOverrides();
    const previous = await getCurrentList();
    const fresh = data.items.map((r) => toListItem(r, overrides));
    const items = previous && previous.planId === plan.id ? carryOver(previous.items, fresh) : fresh;
    const list = await createListForPlan(plan, items, data.pantry || []);
    buildState.running = false;
    notify();
    // Prices fill in progressively.
    await priceList(list);
  } catch (e) {
    buildState.error = navigator.onLine && !/offline|Failed to fetch/i.test(e.message) ? e.message : "You're offline. Connect to build a new list.";
    buildState.running = false;
    notify();
  }
}

/**
 * Copy freshly looked-up prices onto the *current* stored list. This goes
 * through the same one-at-a-time queue as every other change, so an item you
 * add, edit or tick while prices are still arriving is never overwritten.
 */
function mergePrices(src) {
  return updateList((cur) => {
    if (cur.id !== src.id) return false; // the list was rebuilt meanwhile
    const byId = new Map(src.items.map((i) => [i.id, i]));
    let dirty = false;
    for (const it of cur.items) {
      const s = byId.get(it.id);
      // fill in a missing price, or replace one from another store when the list is being repriced for this one
      const otherStore = it.price && s?.price?.retailer && (it.price.retailer || 'orchard') !== s.price.retailer && s.price.status !== 'pending';
      if (s?.price && (!it.price || it.price.status === 'pending' || otherStore) && it.price !== s.price) {
        it.price = { ...s.price };
        dirty = true;
      }
    }
    if (!dirty) return false;
  }).catch((e) => console.warn('price merge failed', e));
}

let pricing = false;
/**
 * Price the current list at another store (after switching): every item is looked up there (its price book first),
 * and the list remembers which store it's priced at. Resolves with what changed:
 *   { store, priced, notFound: [names], total }
 */
export async function repriceList(retailer) {
  const list = await updateList((l) => { if (l.retailer === retailer && l.items.every((i) => !i.price || (i.price.retailer || 'orchard') === retailer)) return false; l.retailer = retailer; });
  if (!list) return null;
  const work = structuredClone(list);
  await priceItems(work.items, () => {}, { retailer });
  await mergePrices(work);
  const notFound = work.items.filter((i) => !Number.isFinite(i.price?.amount)).map((i) => i.name);
  return { store: retailer, priced: work.items.length - notFound.length, notFound, total: work.items.length };
}

export async function priceList(list) {
  if (pricing) return;
  pricing = true;
  try {
    let t = 0;
    await priceItems(list.items, () => {
      const now = Date.now();
      if (now - t > 150) { t = now; mergePrices(list); }
    });
    await mergePrices(list);
  } finally {
    pricing = false;
  }
}
