/**
 * Everything the meal sheet, the Plan rows and the deal cards need to know about a meal, worked out from
 * its recipe: the ingredient rows scaled to the portions, what each costs once a Orchard product is
 * matched, what the whole meal costs and saves, the diet tags and allergens, and a short method.
 *
 * Pure functions (no DOM, no network, no storage), so the phone and the Node test script share them.
 */
import { catalogueItem, matchCatalogue, recipeIngredients, mealKey } from './engine.js';
import { parseIngredientLine } from './ingredient-parser.js';
import { analyseIngredients, conflictsFor, dietTags } from './allergens.js';
import { packQuantity, dealsByCatalogue } from './ideas.js';
import { lineCosts, packSavings } from './loyal.js';
import { RECIPES } from './recipe-book.js';

// --- Where a meal's ingredients came from ----------------------------------------------------------------------------
const SITE_NAMES = { 'kitchen-shelf.example': 'Kitchen Shelf' };
export const siteName = (site) => SITE_NAMES[String(site || '').replace(/^www\./, '')] || String(site || '').replace(/^www\./, '') || 'the web';

/**
 * @param {{kind: 'book'|'yours', recipe: object}|null} hit   from findRecipe()
 * @returns {{kind: 'book'|'web'|'pasted'|'claude'|'ideas', recipe: object}|null}
 */
export function recipeSource(hit) {
  if (!hit) return null;
  if (hit.kind === 'book') return { kind: 'book', recipe: hit.recipe };
  const s = hit.recipe.source;
  return { kind: ['web', 'pasted', 'claude', 'ideas'].includes(s) ? s : 'claude', recipe: hit.recipe };
}

/** The words that say where it came from. `verified` = a real recipe page we can link to. */
export function sourceLabel(src) {
  switch (src?.kind) {
    case 'web': return { label: siteName(src.recipe.site), short: siteName(src.recipe.site), note: 'Ingredients from the recipe page', url: src.recipe.url || null, verified: true };
    case 'book': return { label: 'Quick Shop recipe book', short: 'Recipe book', note: 'Typical ingredients, not from a recipe page', url: null, verified: false };
    case 'pasted': return { label: 'Your ingredients', short: 'Your ingredients', note: 'The list you pasted', url: null, verified: false };
    case 'ideas': return { label: 'Suggested by Quick Shop', short: 'Suggested', note: 'A suggestion, not from a recipe page', url: null, verified: false };
    case 'claude': return { label: 'Estimated ingredients', short: 'Estimated ingredients', note: 'Worked out, not read from a recipe page', url: null, verified: false };
    default: return { label: 'No recipe yet', short: 'No recipe yet', note: '', url: null, verified: false };
  }
}

// --- Amounts, in words -------------------------------------------------------------------------------------------------
const trim = (n) => String(Math.round(n * 100) / 100);
function frac(n) {
  if (n >= 10) return String(Math.round(n));
  const whole = Math.floor(n + 1e-9);
  const f = n - whole;
  const q = Math.round(f * 4) / 4;
  const bit = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' }[q];
  if (q === 1) return String(whole + 1);
  if (bit === undefined) return trim(n);
  return `${whole || ''}${bit}` || '0';
}
const PACK_UNITS = new Set(['tin', 'jar', 'pack', 'bag', 'bottle', 'pot', 'tub', 'carton', 'sachet', 'tube', 'punnet', 'box']);

/** 187.5 g → "190 g"; 1250 g → "1.25 kg"; 6 tsp → "2 tbsp"; 2.5 clove → "2½ cloves"; count → "2". */
export function formatAmount(amount, unit) {
  const n = Number(amount);
  if (!(n > 0)) return '';
  if (unit === 'g' || unit === 'ml') {
    if (n >= 1000) return `${trim(n / 1000)} ${unit === 'g' ? 'kg' : 'litres'}`;
    return `${n < 20 ? Math.round(n) : Math.round(n / 5) * 5} ${unit}`;
  }
  if (unit === 'tsp') return n >= 3 ? `${frac(n / 3)} tbsp` : `${frac(n)} tsp`;
  if (unit === 'clove') return `${frac(n)} ${n > 1.01 ? 'cloves' : 'clove'}`;
  if (PACK_UNITS.has(unit)) return `${frac(n)} ${unit}${n > 1.01 ? 's' : ''}`;
  return frac(n); // a count: "2" (the name says what)
}

// --- Ingredient rows ---------------------------------------------------------------------------------------------------------
/**
 * The ingredient rows for a recipe at some number of portions.
 * @returns {Array<{key, name, amount, unit, text, raw, searchTerm, category, catalogueId, pantry}>}
 */
export function mealRows(src, portions) {
  const p = Math.max(1, Number(portions) || 1);
  const rows = [];
  const push = (r) => rows.push({ key: `r${rows.length}`, pantry: false, unquantified: false, raw: null, catalogueId: null, ...r, text: r.pantry || r.unquantified ? '' : formatAmount(r.amount, r.unit) });

  if (!src) return rows;
  const { kind, recipe } = src;
  if (kind === 'book') {
    for (const ing of recipeIngredients(recipe)) {
      if (ing.id) {
        const item = catalogueItem(ing.id);
        push({ name: item.name, amount: ing.amount * p, unit: item.unit, searchTerm: item.term, category: item.cat, catalogueId: ing.id });
      } else push({ name: ing.name, amount: 1, unit: 'count', searchTerm: '', category: 'other', pantry: true }); // oil, salt, pepper
    }
    return rows;
  }
  if ((kind === 'web' || kind === 'pasted') && recipe.lines?.length) {
    const factor = p / Math.max(1, Number(recipe.servings) || 4);
    for (const line of recipe.lines) {
      const parsed = parseIngredientLine(line);
      if (!parsed) continue;
      const id = parsed.pantry ? null : matchCatalogue(parsed.name)?.id ?? null;
      // "basmati rice, to serve": the recipe gives no amount, so we don't make one up (the parser's 1 is only a placeholder)
      const unquantified = !/[\d½¼¾⅓⅔⅛⅜⅝⅞]|\b(a|an|one|two|three|four|five|six|seven|eight|nine|ten|half|quarter|couple|few|dozen|small|medium|large|big|generous|heaped|bunch|handful|pinch|splash|knob|sprig|slice|rasher)\b/i.test(line);
      push({
        unquantified, name: parsed.name, amount: parsed.amount * (unquantified ? 1 : factor), unit: parsed.unit, raw: String(line).trim(),
        searchTerm: id ? catalogueItem(id).term : parsed.name.toLowerCase(), category: parsed.category || 'other', catalogueId: id, pantry: Boolean(parsed.pantry),
      });
    }
    return rows;
  }
  // Claude's estimates (per portion) and anything else that came as a list of ingredients
  for (const ing of recipe.ingredients || []) {
    const id = ing.id || matchCatalogue(ing.name)?.id || null;
    push({ name: ing.name, amount: Number(ing.amount) * p, unit: ing.unit || 'count', searchTerm: ing.searchTerm || (id ? catalogueItem(id).term : String(ing.name).toLowerCase()), category: ing.category || 'other', catalogueId: id, pantry: Boolean(ing.pantry) });
  }
  return rows;
}

/** A recipe the server read (a search result or a pasted link), shaped like one of "your recipes" so the same code can scale it. Not saved. */
export function webRecipeFromResult(r, name) {
  return {
    key: mealKey(name), name, source: 'web', site: r.site, url: r.url, title: r.title, image: r.image || null, minutes: r.minutes ?? null,
    prepMinutes: r.prepMinutes ?? null, cookMinutes: r.cookMinutes ?? null, servings: r.servings || 4, assumedServings: !r.servings,
    steps: r.steps || [], lines: r.ingredients || [], ingredients: [], diets: r.diets || [], description: r.description || null,
    yieldText: r.yieldText || null, provider: r.provider || null, via: r.via || null, checkedAt: r.checkedAt || null,
  };
}

/** A Fresh Picks suggestion (a real recipe page), or an older recipe-book / Claude idea, as a recipe source. */
export function ideaSource(idea) {
  if (!idea) return null;
  if (idea.source === 'web' && idea.recipe) return { kind: 'web', recipe: webRecipeFromResult(idea.recipe, idea.name) }; // a Deals suggestion: a real recipe page
  if (idea.source === 'book') {
    const book = RECIPES.find((r) => r.name === idea.name);
    return book ? { kind: 'book', recipe: book } : { kind: 'book', recipe: { name: idea.name, ing: idea.lines || [] } };
  }
  return { kind: 'ideas', recipe: { name: idea.name, ingredients: idea.ingredients || [], servings: 1 } };
}

/** "chicken breasts" → "chicken breast" (only the last word, and only for ordinary plurals). */
export function singularName(name) {
  return String(name).replace(/\b([a-zé]{3,})$/i, (w) => {
    const l = w.toLowerCase();
    if (/(ss|us|is|ous)$/.test(l) || ['hummus', 'couscous', 'molasses', 'asparagus', 'swiss', 'watercress', 'cress'].includes(l)) return w;
    if (l.endsWith('ies')) return `${w.slice(0, -3)}y`;
    if (/(oes)$/.test(l)) return w.slice(0, -2);
    if (/(ches|shes|xes)$/.test(l)) return w.slice(0, -2);
    if (l.endsWith('s')) return w.slice(0, -1);
    return w;
  });
}

/** "2 tbsp tomato purée", "1 chicken breast" (a single one is not plural), or just the name for a cupboard staple. */
export const rowLine = (row) => {
  if (row.pantry) return row.name;
  const one = row.unit === 'count' && row.amount > 0 && row.amount <= 1.01;
  return `${row.text} ${one ? singularName(row.name) : row.name}`.trim();
};

// --- Costs ------------------------------------------------------------------------------------------------------------------------
const baseOf = (unit) => (unit === 'g' || unit === 'ml' ? unit : unit === 'clove' ? 'clove' : unit === 'tsp' ? 'tsp' : PACK_UNITS.has(unit) ? 'pack' : 'count');

/**
 * What one row costs given the product matched to it.
 * @param row    from mealRows()
 * @param price  from priceFromProduct() (needs .amount), or null
 * @returns {null|{packs, share, cost, regularCost, saving, loyalSaving, otherSaving, basis}}
 *   share   how much of a pack the meal uses (0.5 = half a pack)
 *   saving  cost without Orchard Card minus cost with it, for the share used
 *   loyalSaving / otherSaving   what you save on the WHOLE packs you'd buy (the number to lead with)
 *   basis   how the share was worked out, so the sheet can be honest about it
 */
export function rowCost(row, price) {
  if (!row || row.pantry || !price || !Number.isFinite(price.amount)) return null;
  const base = baseOf(row.unit);
  const item = row.catalogueId ? catalogueItem(row.catalogueId) : null;
  let share = null;
  let basis = null;
  if (base === 'pack') { share = row.amount; basis = 'whole packs'; }
  else if (base === 'g' || base === 'ml') {
    const q = packQuantity(price.packSize, base);
    if (q) { share = row.amount / q; basis = 'share of the pack'; }
  } else if (base === 'count') {
    const q = packQuantity(price.packSize, 'count');
    if (q) { share = row.amount / q; basis = 'share of the pack'; }
    else if (item?.each) {
      const g = packQuantity(price.packSize, 'g');
      if (g) { share = (row.amount * item.each) / g; basis = 'share of the pack'; }
    }
  } else if (base === 'tsp') { share = 0.08; basis = 'a pinch of a jar (assumed)'; }
  else if (base === 'clove') { share = row.amount / 10; basis = 'about a tenth of a bulb per clove (assumed)'; }
  if (share == null) { share = 1; basis = 'one whole pack (size not known)'; }
  const packs = Math.max(1, Math.ceil(share - 1e-6));
  const mb = price.multibuy;
  const unitWith = mb && packs >= mb.qty && mb.loyal ? mb.total / mb.qty : Number.isFinite(price.loyalPrice) && price.loyalPrice < price.amount ? price.loyalPrice : price.amount;
  const unitRegular = mb && packs >= mb.qty && !mb.loyal ? mb.total / mb.qty : price.amount;
  const cost = Math.min(unitWith, unitRegular) * share;
  const regularCost = unitRegular * share;
  const pence = (n) => Math.round(n * 100) / 100;
  const costs = lineCosts({ price, packs });
  const per = packSavings(price);
  return {
    packs, share: Math.round(share * 1000) / 1000, cost: pence(cost), regularCost: pence(regularCost), saving: pence(Math.max(0, regularCost - cost)),
    loyalSaving: pence(Math.max(per.loyal * packs, costs.hasLoyal && mb?.loyal ? costs.saving : 0)), otherSaving: pence(per.other * packs), basis,
  };
}

/**
 * The whole meal: what it costs for the part of each pack it uses, per portion, and what you save.
 * @param rows    from mealRows()
 * @param prices  { [row.key]: price }  (rows with no price are counted as unpriced)
 */
export function estimateMeal(rows, prices, portions) {
  const p = Math.max(1, Number(portions) || 1);
  let total = 0; let regularTotal = 0; let loyalSaving = 0; let otherSaving = 0; let priced = 0; let unpriced = 0; let assumed = 0;
  const lines = [];
  for (const row of rows) {
    if (row.pantry) continue;
    const c = rowCost(row, prices[row.key]);
    if (!c) { unpriced++; continue; }
    priced++;
    if (/assumed|not known/.test(c.basis)) assumed++;
    total += c.cost; regularTotal += c.regularCost; loyalSaving += c.loyalSaving; otherSaving += c.otherSaving;
    lines.push({ key: row.key, ...c });
  }
  const pence = (n) => Math.round(n * 100) / 100;
  return {
    total: pence(total), perPortion: pence(total / p), regularTotal: pence(regularTotal), saving: pence(regularTotal - total),
    loyalSaving: pence(loyalSaving), otherSaving: pence(otherSaving), priced, unpriced, assumed, lines,
  };
}

/** "Save £3.20 with Orchard Card this week" / "Save £1.00 this week": the line a deal suggestion leads with (null when there's nothing to claim). */
export function savingHeadline({ loyalSaving = 0, otherSaving = 0 } = {}, money = (n) => `£${n.toFixed(2)}`) {
  if (loyalSaving >= 0.05 && otherSaving >= 0.05) return `Save ${money(loyalSaving + otherSaving)} this week, ${money(loyalSaving)} of it with Orchard Card`;
  if (loyalSaving >= 0.05) return `Save ${money(loyalSaving)} with Orchard Card this week`;
  if (otherSaving >= 0.05) return `Save ${money(otherSaving)} this week`;
  return null;
}

// --- Deals a meal uses -----------------------------------------------------------------------------------------------------------
const wordSet = (s) => new Set(String(s || '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2).map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)));

/**
 * Which of this week's deals the rows use. A deal matches a row by the recipe-book item (chicken thighs → "Chicken thigh
 * fillets") or, failing that, when every word of the deal's search term is in the ingredient's name.
 * @returns {Array<{row, deal}>}  at most one deal per row, the biggest saving
 */
export function dealsForRows(rows, deals) {
  const byCat = dealsByCatalogue(deals);
  const out = [];
  for (const row of rows) {
    if (row.pantry) continue;
    let deal = row.catalogueId ? byCat.get(row.catalogueId) : null;
    if (!deal) {
      const rw = wordSet(`${row.name} ${row.searchTerm}`);
      deal = (deals || []).filter((d) => d?.term && [...wordSet(d.term)].every((w) => rw.has(w))).sort((a, b) => (b.saving ?? 0) - (a.saving ?? 0))[0] || null;
    }
    if (deal) out.push({ row, deal });
  }
  return out;
}

// --- Diet and allergens ---------------------------------------------------------------------------------------------------------
/**
 * @param rows    from mealRows()
 * @param prices  optional { [row.key]: price } so product allergen data (when a response has some) is used
 */
export function analyseMeal(rows, prices = {}) {
  return analyseIngredients(rows.map((r) => ({ name: r.name, id: r.catalogueId || undefined, productAllergens: prices[r.key]?.allergens || null })));
}

/** For a Plan row or a card: the tags and the warnings, from the recipe alone (no prices needed). */
export function mealFacts(src, prefs, portions = 2) {
  const rows = mealRows(src, portions);
  const analysis = analyseMeal(rows);
  const { conflicts, unsure } = conflictsFor(analysis, prefs);
  return { analysis, tags: dietTags(analysis), conflicts, unsure, rows };
}

// --- Method -----------------------------------------------------------------------------------------------------------------------------
/** The first few steps, each cut to a sentence or so, plus how many there are in all. */
export function methodSummary(steps, { max = 3, chars = 150 } = {}) {
  const list = (steps || []).map((s) => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const cut = (s) => {
    if (s.length <= chars) return s;
    const sentence = s.match(new RegExp(`^(.{40,${chars}}?[.!?])(\\s|$)`));
    return sentence ? sentence[1] : `${s.slice(0, chars).replace(/\s+\S*$/, '')}…`;
  };
  return { steps: list.slice(0, max).map(cut), total: list.length };
}
