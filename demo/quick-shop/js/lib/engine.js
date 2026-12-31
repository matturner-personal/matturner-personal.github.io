/**
 * The free shopping engine: meals → one merged, route-ready shopping list,
 * worked out on the phone. No AI, no network.
 *
 *   findRecipe(meal, userRecipes)       recipe for a meal name, or null
 *   recipeIngredients(recipe)           per-portion ingredients, normalised
 *   buildShoppingList(entries)          [{meal, portions, ingredients}] → {items, pantry}
 *
 * Ingredients from the recipe book use catalogue ids. Ingredients from the
 * free Claude app (saved as "your recipes") use names, which are matched to
 * the catalogue where possible so they merge with everything else.
 */
import { CATALOGUE, RECIPES } from './recipe-book.js';
import { PANTRY_STAPLES, CATEGORY_IDS } from './categories.js';

// --- Text helpers ---------------------------------------------------------------
const deaccent = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
export const normText = (s) => deaccent(String(s || '').toLowerCase())
  .replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const singular = (w) => (w.length <= 3 ? w
  : w.endsWith('ies') ? `${w.slice(0, -3)}y`
    : w.endsWith('oes') ? w.slice(0, -2)
      : w.endsWith('ches') || w.endsWith('shes') ? w.slice(0, -2)
        : w.endsWith('ss') ? w
          : w.endsWith('s') ? w.slice(0, -1) : w);

/** Ingredient/phrase key: normalised, each word singular ("red onions" → "red onion"). */
export const phraseKey = (s) => normText(s).split(' ').filter(Boolean).map(singular).join(' ');

// Words that don't change what the meal is.
const MEAL_STOPWORDS = new Set(['a', 'an', 'the', 'and', 'with', 'homemade', 'home', 'made', 'easy', 'quick', 'simple', 'classic',
  'my', 'our', 'mum', 'mums', 'nan', 'nans', 'healthy', 'tasty', 'best', 'ultimate', 'perfect', 'proper', 'traditional', 'of',
  'in', 'on', 'for', 'style', 'recipe', 'meal', 'dinner', 'tonight', 'weeknight', 'lunch', 'breakfast', 'some']);
const MEAL_SYNONYMS = { spag: 'spaghetti', bol: 'bolognese', bolognaise: 'bolognese', chili: 'chilli', veg: 'vegetable', veggie: 'vegetable',
  vegetarian: 'vegetable', yogurt: 'yoghurt', lasagna: 'lasagne', omelet: 'omelette', mac: 'macaroni', n: 'and', bbq: 'barbecue' };

/** Order-free key for a meal name: "Salmon with rice & broccoli" → "broccoli rice salmon". */
export function mealKey(name) {
  const words = normText(name).split(' ')
    .filter((w) => w && !/^\d+$/.test(w) && !/^x\d+$/.test(w))
    .map((w) => MEAL_SYNONYMS[w] || w)
    .filter((w) => !MEAL_STOPWORDS.has(w))
    .map(singular);
  return [...new Set(words)].sort().join(' ');
}

// --- Recipe lookup -----------------------------------------------------------------
const BOOK_INDEX = new Map();
for (const r of RECIPES) {
  for (const n of [r.name, ...(r.aliases || [])]) {
    const k = mealKey(n);
    if (k && !BOOK_INDEX.has(k)) BOOK_INDEX.set(k, r);
  }
}

/** The names of every built-in meal, for suggestions and the Settings list. */
export const BOOK_MEALS = RECIPES.map((r) => r.name).sort((a, b) => a.localeCompare(b));

/**
 * @param {{name: string, source?: object}} meal
 * @param {Array<{key: string}>} userRecipes  saved answers from the Claude app
 * @returns {{kind: 'yours'|'book', recipe: object}|null}
 */
export function findRecipe(meal, userRecipes = []) {
  const key = mealKey(meal.name);
  if (!key) return null;
  const mine = userRecipes.find((r) => r.key === key);
  if (mine) return { kind: 'yours', recipe: mine };
  // A pasted recipe or link is someone's specific recipe: don't swap in the book's.
  if (meal.source?.value) return null;
  const book = BOOK_INDEX.get(key);
  return book ? { kind: 'book', recipe: book } : null;
}

// --- Catalogue ----------------------------------------------------------------------
const CAT_BY_ID = Object.fromEntries(CATALOGUE.map((c) => [c.id, c]));
const CAT_INDEX = new Map();
for (const c of CATALOGUE) {
  for (const n of [c.name, ...(c.aliases || [])]) {
    const k = phraseKey(n);
    if (k && !CAT_INDEX.has(k)) CAT_INDEX.set(k, c);
  }
}
export const catalogueItem = (id) => CAT_BY_ID[id];

// Words that describe an ingredient without changing what you buy.
const DESCRIPTORS = new Set(['thumb', 'sized', 'piece', 'pieces', 'knob', 'chunk', 'fresh', 'freshly', 'large', 'small', 'medium', 'big', 'chopped', 'sliced', 'diced', 'finely', 'roughly', 'thinly',
  'ripe', 'organic', 'lean', 'boneless', 'skinless', 'raw', 'whole', 'british', 'free', 'range', 'peeled', 'deseeded', 'crushed',
  'grated', 'shredded', 'halved', 'quartered', 'trimmed', 'washed', 'baby', 'extra', 'good', 'quality', 'handful', 'of', 'some']);

/**
 * Catalogue entry for a free-text ingredient name, or null. Exact name/alias
 * first, then with descriptive words removed ("large free range eggs" → eggs).
 * Never guesses from a single word inside a longer name, so "peanut butter"
 * doesn't become peanuts.
 */
export function matchCatalogue(name) {
  const k = phraseKey(String(name).split(/[,(]/)[0]);
  if (CAT_INDEX.has(k)) return CAT_INDEX.get(k);
  const core = k.split(' ').filter((w) => !DESCRIPTORS.has(w)).join(' ');
  return (core && CAT_INDEX.get(core)) || null;
}

// Pantry staples, compared on the exact wording (NOT singularised): "pepper"
// is black pepper, while "peppers" or "red pepper" are things to buy.
const PANTRY = new Set([...PANTRY_STAPLES, 'ground black pepper', 'freshly ground black pepper', 'salt and pepper', 'sea salt',
  'oil', 'rapeseed oil', 'extra virgin olive oil', 'olive oil spray', 'cold water', 'boiling water', 'hot water',
  'salt to taste', 'pepper to taste', 'seasoning'].map(normText));
const isPantry = (name) => PANTRY.has(normText(String(name).split(/[,(]/)[0]));

// --- Units --------------------------------------------------------------------------
const UNIT_ALIASES = {
  g: 'g', gram: 'g', grams: 'g', gr: 'g', kg: 'kg', kilo: 'kg', kilogram: 'kg', kilograms: 'kg',
  ml: 'ml', millilitre: 'ml', milliliter: 'ml', millilitres: 'ml', l: 'l', litre: 'l', liter: 'l', litres: 'l',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', tbsp: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  clove: 'clove', cloves: 'clove',
};
const COUNT_WORDS = /^(count|x|whole|piece|pieces|pcs|pc|each|item|items|slice|slices|rasher|rashers|stick|sticks|fillet|fillets|sheet|sheets|unit|units|head|heads|bunch|egg|eggs)$/;
// Whole shop units: "1 tin" of chopped tomatoes means one tin, whatever it weighs.
const PACK_WORDS = /^(tin|tins|can|cans|jar|jars|pack|packs|packet|packets|bag|bags|bottle|bottles|pot|pots|tub|tubs|carton|cartons|sachet|sachets|box|boxes|tube|tubes|punnet|punnets)$/;

/** Unit → one of g, ml, tsp, clove, count (with the factor to get there). */
function baseUnit(raw) {
  const u = String(raw || 'count').toLowerCase().trim().replace(/\.$/, '');
  const a = UNIT_ALIASES[u];
  if (a === 'kg') return ['g', 1000];
  if (a === 'l') return ['ml', 1000];
  if (a === 'tbsp') return ['tsp', 3];
  if (a) return [a, 1];
  if (PACK_WORDS.test(u)) return ['pack', 1];
  return ['count', 1]; // count words, and anything vague ("pinch", "handful")
}

/** Convert an amount between base units for an item; null when it can't. */
function convert(amount, from, to, item) {
  if (from === to) return amount;
  const each = item?.each;
  const table = {
    'tsp>g': 5, 'tsp>ml': 5, 'g>tsp': 1 / 5, 'ml>tsp': 1 / 5, 'g>ml': 1, 'ml>g': 1,
    'clove>g': 5, 'g>clove': 1 / 5, 'clove>count': 1, 'count>clove': 1,
  };
  if (table[`${from}>${to}`]) return amount * table[`${from}>${to}`];
  if (from === 'count' && to === 'g' && each) return amount * each;
  if (from === 'g' && to === 'count' && each) return amount / each;
  return null;
}

// --- Packs ---------------------------------------------------------------------------
const fmtSize = (size, unit) => {
  if (unit === 'g') return size >= 1000 && size % 100 === 0 ? `${size / 1000}kg` : `${size}g`;
  if (unit === 'ml') return size >= 1000 && size % 100 === 0 ? `${size / 1000}L` : `${size}ml`;
  return String(size);
};

/** A pack as described by Claude ({size, unit, label}) → [size in `unit`, label text]. */
function claudePack(pack, unit) {
  const size = Number(pack?.size);
  if (!(size > 0)) return null;
  const label = String(pack.label || 'pack').toLowerCase().replace(/[^a-z ]/g, '').trim() || 'pack';
  const [pu, factor] = baseUnit(pack.unit || unit);
  const text = pu === 'count' ? `${label} of ${size}` : `${label} (${fmtSize(size * factor, pu)})`;
  const inUnit = convert(size * factor, pu, unit, null);
  // If the pack is in different units from the recipe (e.g. a jar of spice in g, used by the tsp),
  // assume one pack covers it.
  return [inUnit ?? Number.MAX_SAFE_INTEGER, text];
}

const nice = (n) => (n <= 100 ? Math.max(10, Math.round(n / 10) * 10) : n <= 1000 ? Math.round(n / 50) * 50 : Math.round(n / 100) * 100);

/** Total needed → { quantity, unit } in whole packs (or loose items). */
function toBuy(total, item) {
  const packs = item.packs;
  if (!packs?.length) {
    if (item.unit === 'count' || item.unit === 'clove') return { quantity: Math.max(1, Math.ceil(total - 0.05)), unit: 'x' };
    if (item.unit === 'tsp') return { quantity: 1, unit: 'jar' }; // spoonfuls of something: one jar/bottle
    return { quantity: 1, unit: `pack (~${fmtSize(nice(total), item.unit)})` };
  }
  const sorted = [...packs].sort((a, b) => a[0] - b[0]);
  const fit = sorted.find(([size]) => size >= total - 1e-6);
  if (fit) return { quantity: 1, unit: fit[1] };
  // More than the biggest pack: the pack size that buys the least in total (1kg of mince is 2 × 500g, not 2 × 750g),
  // then the fewest packs.
  let best = null;
  for (const [size, text] of sorted) {
    const n = Math.ceil(total / size - 1e-6);
    if (!best || n * size < best.n * best.size - 1e-6 || (Math.abs(n * size - best.n * best.size) < 1e-6 && n < best.n)) best = { n, size, text };
  }
  return { quantity: best.n, unit: best.text };
}

// --- Recipes → ingredients ----------------------------------------------------------------
/**
 * Per-portion ingredients for a recipe, as
 * { id?, name, amount, unit, category?, searchTerm?, pack? }.
 */
// Book meals that don't need the cupboard basics.
const NO_COOK = new Set(['Overnight oats', 'Yoghurt and granola', 'Smoothie', 'Ham and cheese sandwiches', 'Porridge', 'Beans on toast']);
const BASICS = ['Cooking oil', 'Salt', 'Pepper'].map((name) => ({ name, amount: 1, unit: 'count' }));

export function recipeIngredients(recipe) {
  if (recipe.ing) {
    const lines = recipe.ing.map(([id, amount]) => ({ id, name: CAT_BY_ID[id].name, amount, unit: CAT_BY_ID[id].unit }));
    return NO_COOK.has(recipe.name) ? lines : [...lines, ...BASICS]; // basics go to "Check you have"
  }
  return recipe.ingredients || [];
}

/** Resolve one ingredient line to { key, item, amount } or { pantry: name }. */
function resolve(ing) {
  if (!ing.id && (ing.pantry || isPantry(ing.name))) return { pantry: ing.name };
  const cat = ing.id ? CAT_BY_ID[ing.id] : matchCatalogue(ing.name);
  const [unit, factor] = ing.id ? [ing.unit, 1] : baseUnit(ing.unit);
  const amount = Number(ing.amount) * factor;
  if (cat && unit === 'pack' && cat.packs?.length) {
    const smallest = Math.min(...cat.packs.map(([size]) => size));
    return { key: cat.id, item: cat, amount: amount * Math.min(smallest, 1e9) };
  }
  if (cat) {
    const inCat = convert(amount, unit, cat.unit, cat);
    if (inCat != null) return { key: cat.id, item: cat, amount: inCat };
    // Different kind of measure (e.g. "1 jar"): one of the smallest pack covers it.
    if (cat.packs?.length) return { key: cat.id, item: cat, amount: 1e-6 };
  }
  const name = String(ing.name).trim();
  const item = {
    id: `x:${phraseKey(name)}:${unit}`,
    name: name.charAt(0).toUpperCase() + name.slice(1),
    cat: CATEGORY_IDS.includes(ing.category) ? ing.category : 'other',
    term: (ing.searchTerm || name).toLowerCase(),
    unit: unit === 'pack' ? 'count' : unit,
    packs: ing.pack ? [claudePack(ing.pack, unit === 'pack' ? 'count' : unit)].filter(Boolean)
      : unit === 'pack' ? [[1, String(ing.unit).toLowerCase().replace(/s$/, '')]] : null,
  };
  // "2 tins" with no pack info: buy that many of them.
  if (unit === 'pack' && !ing.pack) return { key: item.id, item, amount };
  return { key: item.id, item, amount };
}

/**
 * @param {Array<{meal: string, portions: number, ingredients: object[]}>} entries
 * @returns {{items: object[], pantry: {name: string, meals: string[]}[]}}
 *   items match the Claude API shape: { name, quantity, unit, category, searchTerm, meals }
 */
export function buildShoppingList(entries) {
  const groups = new Map(); // key → { item, total, meals:Set }
  const pantry = new Map();
  for (const { meal, portions, ingredients } of entries) {
    const p = Math.max(1, Number(portions) || 1);
    for (const ing of ingredients) {
      if (!ing?.name || !(Number(ing.amount) > 0)) continue;
      const r = resolve(ing);
      if (r.pantry) {
        const k = phraseKey(r.pantry);
        const entry = pantry.get(k) || { name: r.pantry.charAt(0).toUpperCase() + r.pantry.slice(1), meals: new Set() };
        entry.meals.add(meal);
        pantry.set(k, entry);
        continue;
      }
      const g = groups.get(r.key) || { item: r.item, total: 0, meals: new Set() };
      g.total += r.amount * p;
      g.meals.add(meal);
      groups.set(r.key, g);
    }
  }
  const items = [...groups.values()].map(({ item, total, meals }) => ({
    name: item.name,
    ...toBuy(total, item),
    category: item.cat,
    searchTerm: item.term,
    meals: [...meals],
  }));
  return { items, pantry: [...pantry.values()].map((p) => ({ name: p.name, meals: [...p.meals] })) };
}
