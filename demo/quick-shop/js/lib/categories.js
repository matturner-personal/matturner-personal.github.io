/**
 * The fixed category list. This is the single source of truth, shared by the
 * list builder and the screens (sorting, editors).
 *
 * `id` is stable and stored in data; `name` is what the user sees;
 * `hint` says what belongs in the section.
 */
export const CATEGORIES = [
  { id: 'chilled', name: 'Chilled', hint: 'meat, poultry, fish, bacon, sausages, yoghurts, juices, milk, cheese, ham, cooked meats, deli, dips, chilled pizza, ready meals, butter, cream, fresh pasta' },
  { id: 'produce', name: 'Produce', hint: 'fruit, veg, fresh herbs, salad, garlic, ginger, chillies' },
  { id: 'bakery', name: 'Bakery', hint: 'bread, wraps, tortillas, rolls, bagels, pitta' },
  { id: 'baking-eggs', name: 'Baking & Eggs', hint: 'baking goods, flour, sugar, eggs, jams, honey, long-life milk, plant milk, oats for baking' },
  { id: 'drinks', name: 'Drinks & Alcohol', hint: 'soft drinks, water, squash, wine, beer, spirits' },
  { id: 'world-foods', name: 'Rice, Pasta & World Foods', hint: 'rice, pasta, noodles, seasonings, spices, spice mixes, oils, vinegar, stock, pasta sauces, pesto, soy sauce, salsa, fajita kits' },
  { id: 'tins', name: 'Tins & Condiments', hint: 'tinned tomatoes, tuna, beans, pulses, tomato puree, mayo, ketchup, mustard, gluten-free' },
  { id: 'cereal', name: 'Cereal & Hot Drinks', hint: 'cereal, porridge oats, granola, biscuits, tea, coffee, hot chocolate, nuts, seeds, dried fruit' },
  { id: 'home', name: 'Home', hint: 'homeware, kitchenware, candles (rarely needed)' },
  { id: 'crisps', name: 'Crisps & Chocolate', hint: 'crisps, chocolate, sweets, snacks' },
  { id: 'cleaning', name: 'Cleaning & Paper', hint: 'cleaning products, dishwasher tablets, toilet roll, kitchen roll, foil, cling film, baking paper, bin bags' },
  { id: 'baby', name: 'Baby', hint: 'nappies, wipes, baby food' },
  { id: 'health', name: 'Health & Beauty', hint: 'shower gel, shampoo, medicines, toothpaste, deodorant' },
  { id: 'other', name: 'Other', hint: 'anything that does not fit elsewhere' },
  { id: 'frozen', name: 'Frozen', hint: 'frozen veg, frozen fruit, ice cream, frozen meals, ice' },
];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

/** Sections pinned to the end of every route. */
export const PINNED_LAST = ['frozen'];

/** Sections hidden by default in a new store's route. */
export const HIDDEN_BY_DEFAULT = ['home'];

/** The default store, a made-up branch with a hand-set walking order. */
export const DEFAULT_STORE = {
  id: 'orchard-harbour-street',
  name: "Orchard Harbour Street",
  retailer: 'orchard',
  branch: 'Harbour Street',
  primary: true,
  template: 'calibrated', // walked and set up by hand: not a default
  order: [...CATEGORY_IDS], // already in walking order
  hidden: [...HIDDEN_BY_DEFAULT],
};

/**
 * Starting walking orders for a new branch, by kind of store (retailers.js says which a retailer uses). They're
 * sensible defaults, not any real branch: a new store is labelled "default — calibrate to your branch" until you
 * reorder it or use Calibrate in store. Frozen is always last.
 */
export const ROUTE_TEMPLATES = {
  // big supermarket: produce at the door, bakery, chilled round the back, aisles, frozen last
  large: ['produce', 'bakery', 'chilled', 'baking-eggs', 'world-foods', 'tins', 'cereal', 'drinks', 'crisps', 'cleaning', 'baby', 'health', 'home', 'other', 'frozen'],
  // smaller supermarket
  medium: ['produce', 'chilled', 'bakery', 'world-foods', 'tins', 'baking-eggs', 'cereal', 'crisps', 'drinks', 'cleaning', 'health', 'baby', 'home', 'other', 'frozen'],
  // convenience store: chilled and bakery near the door, a few aisles
  small: ['bakery', 'chilled', 'produce', 'drinks', 'crisps', 'tins', 'world-foods', 'cereal', 'baking-eggs', 'cleaning', 'health', 'baby', 'home', 'other', 'frozen'],
  // discounters: produce first, then a fixed layout of long aisles
  discount: ['produce', 'bakery', 'chilled', 'tins', 'world-foods', 'baking-eggs', 'cereal', 'crisps', 'drinks', 'cleaning', 'health', 'baby', 'home', 'other', 'frozen'],
  // frozen specialist: frozen is most of it, but still last on the list so it stays cold
  frozen: ['chilled', 'produce', 'bakery', 'tins', 'world-foods', 'baking-eggs', 'cereal', 'crisps', 'drinks', 'cleaning', 'health', 'baby', 'home', 'other', 'frozen'],
  // online only (delivery): the order doesn't matter in a shop, so the same as a big supermarket
  online: ['produce', 'bakery', 'chilled', 'baking-eggs', 'world-foods', 'tins', 'cereal', 'drinks', 'crisps', 'cleaning', 'baby', 'health', 'home', 'other', 'frozen'],
};
/** A full, valid order from a template (any category the template misses goes before Frozen). */
export function templateOrder(kind = 'large') {
  const t = (ROUTE_TEMPLATES[kind] || ROUTE_TEMPLATES.large).filter((id) => CATEGORY_IDS.includes(id));
  const missing = CATEGORY_IDS.filter((id) => !t.includes(id) && !PINNED_LAST.includes(id));
  return [...t.filter((id) => !PINNED_LAST.includes(id)), ...missing, ...PINNED_LAST];
}

/** Basics we assume are already in the cupboard. */
export const PANTRY_STAPLES = ['salt', 'pepper', 'black pepper', 'water', 'cooking oil', 'olive oil', 'vegetable oil', 'sunflower oil'];
