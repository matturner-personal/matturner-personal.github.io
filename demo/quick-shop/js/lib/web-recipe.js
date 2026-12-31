/**
 * Recipes from the web (a link) or pasted ingredient lists, turned into
 * "your recipes" without any AI: the server reads the page's recipe data,
 * the ingredient parser reads each line, and the result is saved per portion
 * so the shopping engine can scale and merge it like a recipe-book meal.
 */
import { api } from './api.js';
import { saveUserRecipe, listUserRecipes } from './repo.js';
import { mealKey } from './engine.js';
import { ingredientsPerPortion } from './ingredient-parser.js';

/** Ask the server to read a recipe page. Throws with a friendly message. */
export async function readRecipeLink(url) {
  let res;
  try {
    res = await api(`/api/recipe?url=${encodeURIComponent(url)}`);
  } catch {
    throw new Error(navigator.onLine ? "Couldn't reach the Quick Shop server" : "You're offline");
  }
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(data.error || "Couldn't read that page");
  return data; // { title, servings, yieldText, ingredients[], url, site }
}

/**
 * Save lines as one of "your recipes".
 * @returns {{ingredients: number, skipped: number}}
 */
export async function saveRecipeFromLines({ name, lines, servings, source, url, site, ...extra }) {
  const { ingredients, skipped } = ingredientsPerPortion(lines, servings);
  if (!ingredients.length) throw new Error("Couldn't read any ingredients from that");
  await saveUserRecipe({ key: mealKey(name), name, ingredients, source, url, site, servings: servings || 4, lines, ...extra });
  return { ingredients: ingredients.length, skipped };
}

/** What we keep about a recipe page besides its ingredients: the picture, the time, the method, and what the page says about diets. */
const pageDetails = (r) => ({
  title: r.title, image: r.image || null, minutes: r.minutes ?? null, prepMinutes: r.prepMinutes ?? null, cookMinutes: r.cookMinutes ?? null,
  steps: (r.steps || []).slice(0, 12).map((t) => String(t).slice(0, 300)), description: r.description || null, diets: r.diets || [], cuisine: r.cuisine || null,
  yieldText: r.yieldText || null, provider: r.provider || null, via: r.via || null, checkedAt: r.checkedAt || new Date().toISOString(),
});
/** The other recipes found for the same meal, small enough to keep: "Not this one" picks from these. */
const choiceSummary = (r) => ({ url: r.url, title: r.title, image: r.image || null, minutes: r.minutes ?? null, servings: r.servings ?? null, site: r.site, provider: r.provider || null });

/** Keep a recipe the server read (a search result or a pasted link) as the recipe for this meal. */
export async function saveReadRecipe(meal, r, { choices = [] } = {}) {
  const res = await saveRecipeFromLines({
    name: meal.name, lines: r.ingredients, servings: r.servings || 4, source: 'web', url: r.url, site: r.site,
    ...pageDetails(r), assumedServings: !r.servings, choices: choices.map(choiceSummary).slice(0, 8),
  });
  return { ...res, recipe: r };
}

async function getJson(path) {
  let res;
  try { res = await api(path); } catch { throw new Error(navigator.onLine ? "Couldn't reach the Quick Shop server" : "You're offline"); }
  return res.json().catch(() => ({}));
}

/** The best recipes for a meal name (Kitchen Shelf first): up to 5, best first. Throws with a friendly message. */
export async function findCandidates(name, { limit = 5 } = {}) {
  const data = await getJson(`/api/recipe/search?q=${encodeURIComponent(name)}&limit=${limit}`);
  if (!data.ok) throw new Error(data.error || "Couldn't find a recipe online");
  return data.results || [];
}

/**
 * Look a meal up on recipe websites (server-side, no AI) and keep the best match as one of "your recipes",
 * along with the others as choices. `pick` = a recipe URL from the choices to use instead of the best.
 * @returns {Promise<object>} the recipe that was kept
 */
export async function lookupMealOnline(meal, { pick = null, skip = 0 } = {}) {
  const results = await findCandidates(meal.name);
  const chosen = (pick && results.find((r) => r.url === pick)) || results[skip] || results[0];
  if (!chosen) throw new Error("Couldn't find a recipe online");
  await saveReadRecipe(meal, chosen, { choices: results });
  return chosen;
}

/** Use a recipe from one page (a pasted link, or one of the choices): read by the server, kept for this meal. */
export async function useRecipeLink(meal, url, { choices } = {}) {
  const r = await readRecipeLink(url);
  const keep = choices ?? (await listUserRecipes()).find((x) => x.key === mealKey(meal.name))?.choices ?? [];
  await saveReadRecipe(meal, { ...r, provider: 'link' }, { choices: keep });
  return r;
}
