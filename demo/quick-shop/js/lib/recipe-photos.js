/**
 * Photos for recipes: what to ask the server for, and where a recipe's photo lives. Pure (shared by the phone, the
 * server's one-off backfill and the tests).
 *
 *   photoRequest(recipe)        { name, url?, main? } — the server looks for: the recipe's own page, then the same dish
 *                               on Kitchen Shelf, then the main ingredient's photo on Orchard
 *   bookPhotoRequests()         every meal in the recipe book
 *   photoFor(recipe, known)     { src, source, page } for a recipe: its own photo, or a looked-up one, or null
 *                               (null → the app's placeholder)
 *   imageSrc(url, width)        the address to load it from: through the server, which shrinks and keeps it
 */
import { RECIPES } from './recipe-book.js';
import { PROTEIN_OF } from './recipe-meta.js';
import { catalogueItem } from './engine.js';

const PROTEIN_IDS = PROTEIN_OF.flatMap(([, ids]) => ids);

/** The ingredient a meal is built around (for the Orchard photo fallback): its protein, else its first ingredient. */
export function mainIngredient(recipe) {
  const ids = (recipe?.ing || []).map(([id]) => id);
  const id = ids.find((x) => PROTEIN_IDS.includes(x)) || ids[0];
  return id ? catalogueItem(id)?.term || null : null;
}

export const nameKey = (name) => String(name || '').trim().toLowerCase();

/** What to ask the server for, for any kind of recipe. */
export function photoRequest(recipe) {
  if (!recipe) return null;
  const name = recipe.name || recipe.title;
  if (!name) return null;
  const url = /^https?:\/\//.test(recipe.url || '') ? recipe.url : null;
  const main = recipe.ing ? mainIngredient(recipe) : (recipe.lines || recipe.ingredients || []).map((l) => (typeof l === 'string' ? l : l?.name)).find(Boolean) || null;
  return { name, url, main: main ? String(main).replace(/^[\d½¼¾.\s]+(g|kg|ml|l|tsp|tbsp)?\s+/i, '').slice(0, 60) : null };
}

export const bookPhotoRequests = () => RECIPES.map(photoRequest);

/**
 * The photo to show: the recipe's own (from its page), else one looked up for it (`known`: name → { image, source, page }).
 * @returns {{src: string, source: string|null, page: string|null, kind: string}|null}
 */
export function photoFor(recipe, known = {}) {
  if (!recipe) return null;
  if (recipe.image && /^https?:\/\//.test(recipe.image)) return { src: recipe.image, source: recipe.imageSource || siteOf(recipe.url) || null, page: recipe.imagePage || recipe.url || null, kind: 'page' };
  const k = known[nameKey(recipe.name || recipe.title)];
  if (k?.image) return { src: k.image, source: k.source || null, page: k.page || null, kind: k.kind || 'lookup' };
  return null;
}

const SITES = { 'kitchen-shelf.example': 'Kitchen Shelf' };
function siteOf(u) {
  try { const h = new URL(u).hostname.replace(/^www\./, ''); return SITES[h] || h; } catch { return null; }
}

/** Through the server's photo cache (smaller, and kept), for any web image. */
export function imageSrc(url) {
  if (!/^https?:\/\//.test(String(url || ''))) return '';
  return url;
}
