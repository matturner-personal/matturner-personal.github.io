/**
 * Allergens and dietary tags, worked out from a meal's ingredients.
 *
 * The UK's 14 major allergens: celery, cereals containing gluten, crustaceans, eggs, fish, lupin, milk,
 * molluscs, mustard, tree nuts, peanuts, sesame, soya and sulphites.
 *
 * Where an ingredient came from the recipe book we know exactly what it is (a profile per catalogue item).
 * For ingredients read from a web recipe or suggested by Claude we only have a name, so words in the name
 * decide ("cheddar" → milk). Where the Orchard product data lists allergens, that is used instead for
 * that ingredient. Either way this is INDICATIVE: products differ, so every place that shows it says
 * "Based on ingredients — check packaging".
 *
 * Being honest about what we couldn't tell:
 *  - "contains" is something the ingredient is or always has in it (cheese → milk)
 *  - "may" is something processed versions often have (stock cubes → celery, wheat)
 *  - an ingredient we don't recognise is listed as "couldn't check", and while there is one, no
 *    free-from claim ("Dairy-free") is made, because absence of a keyword proves nothing.
 *
 * Pure functions, no DOM, no network: used by the phone, the server and the tests.
 */

export const ALLERGENS = [
  { id: 'celery', label: 'Celery', hint: 'including celeriac and celery salt' },
  { id: 'gluten', label: 'Cereals containing gluten', short: 'Gluten', hint: 'wheat, rye, barley and oats' },
  { id: 'crustaceans', label: 'Crustaceans', hint: 'prawns, crab, lobster' },
  { id: 'eggs', label: 'Eggs', hint: '' },
  { id: 'fish', label: 'Fish', hint: '' },
  { id: 'lupin', label: 'Lupin', hint: 'seeds and flour' },
  { id: 'milk', label: 'Milk', hint: 'including lactose, cheese, butter' },
  { id: 'molluscs', label: 'Molluscs', hint: 'mussels, oysters, squid' },
  { id: 'mustard', label: 'Mustard', hint: '' },
  { id: 'nuts', label: 'Tree nuts', hint: 'almonds, hazelnuts, walnuts, cashews, pecans, pistachios' },
  { id: 'peanuts', label: 'Peanuts', hint: '' },
  { id: 'sesame', label: 'Sesame', hint: 'including tahini and houmous' },
  { id: 'soya', label: 'Soya', hint: 'including tofu and soy sauce' },
  { id: 'sulphites', label: 'Sulphites', hint: 'in wine, dried fruit, some vinegars' },
];
export const ALLERGEN_BY_ID = Object.fromEntries(ALLERGENS.map((a) => [a.id, a]));
export const allergenLabel = (id, short = false) => (short ? ALLERGEN_BY_ID[id]?.short : null) || ALLERGEN_BY_ID[id]?.label || id;

/** What a household can ask for (Settings) and what a meal can be tagged with. */
export const DIETS = [
  { id: 'vegan', label: 'Vegan' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'pescatarian', label: 'Pescatarian' },
  { id: 'glutenFree', label: 'Gluten-free' },
  { id: 'dairyFree', label: 'Dairy-free' },
  { id: 'nutFree', label: 'Nut-free' },
  { id: 'eggFree', label: 'Egg-free' },
];
export const DIET_NEEDS = DIETS.filter((d) => d.id !== 'eggFree'); // eggs are covered by "allergens to avoid"
export const dietLabel = (id) => DIETS.find((d) => d.id === id)?.label || id;

export const DISCLAIMER = 'Allergen and diet information is indicative. Recipes and products vary, so always check the product label.';
export const BASIS_INGREDIENTS = 'Based on ingredients — check packaging';

// --- Profiles: "milk gluten ~nuts @meat" ----------------------------------------------------------------------
//   word        contains this allergen          ~word   may contain it
//   @meat @fish @shellfish @honey @alcohol @rennet      (what a vegetarian or vegan would care about)
//   ?meat       might be made with an animal ingredient (a gravy, a shrimp paste)      =  plainly nothing
function parseTokens(str) {
  const t = { contains: new Set(), may: new Set(), flags: new Set() };
  for (const tok of String(str).split(/\s+/).filter(Boolean)) {
    if (tok === '=') continue;
    if (tok.startsWith('~')) t.may.add(tok.slice(1));
    else if (tok.startsWith('@')) t.flags.add(tok.slice(1));
    else if (tok.startsWith('?')) t.flags.add(`maybe-${tok.slice(1)}`);
    else t.contains.add(tok);
  }
  return t;
}

/** Every item in the recipe book's catalogue (public/js/lib/recipe-book.js). A test keeps this in step. */
const CATALOGUE_PROFILES = {
  chicken_breast: '@meat', chicken_thigh: '@meat', chicken_whole: '@meat', beef_mince: '@meat', lamb_mince: '@meat', diced_beef: '@meat', steak: '@meat',
  sausages: '@meat gluten ~sulphites', bacon: '@meat', chorizo: '@meat', ham: '@meat',
  salmon: 'fish @fish', cod: 'fish @fish', fish_pie_mix: 'fish ~crustaceans @fish', prawns: 'crustaceans @shellfish', tuna: 'fish @fish',
  fish_fingers: 'fish gluten @fish', fish_sauce: 'fish @fish', worcestershire: 'fish gluten @fish',
  milk: 'milk', butter: 'milk', cheddar: 'milk', mozzarella: 'milk', parmesan: 'milk @rennet', feta: 'milk', halloumi: 'milk', yoghurt: 'milk',
  soured_cream: 'milk', double_cream: 'milk', creme_fraiche: 'milk', houmous: 'sesame', eggs: 'eggs',
  puff_pastry: 'gluten ~milk', shortcrust: 'gluten ~milk', orange_juice: '=',
  onion: '=', red_onion: '=', garlic: '=', ginger: '=', peppers: '=', carrot: '=', celery: 'celery', potatoes: '=', baby_potatoes: '=', baking_potatoes: '=', sweet_potato: '=',
  broccoli: '=', courgette: '=', mushrooms: '=', spinach: '=', lettuce: '=', salad_leaves: '=', tomatoes: '=', cherry_tomatoes: '=', cucumber: '=', spring_onions: '=',
  avocado: '=', lime: '=', lemon: '=', coriander: '=', basil: '=', parsley: '=', chilli: '=', banana: '=', apples: '=', blueberries: '=', strawberries: '=', leek: '=',
  squash: '=', green_beans: '=', beansprouts: '=', pak_choi: '=', aubergine: '=', stir_fry_veg: '=', peas: '=', frozen_berries: '=', sweetcorn: '=',
  wraps: 'gluten', bread: 'gluten ~soya', burger_buns: 'gluten ~sesame ~milk', naan: 'gluten ~milk', pitta: 'gluten', baguette: 'gluten', pizza_bases: 'gluten',
  flour: 'gluten', honey: '@honey', sugar: '=', oat_drink: 'gluten', oats: 'gluten', granola: 'gluten ~nuts',
  spaghetti: 'gluten', penne: 'gluten', macaroni: 'gluten', lasagne_sheets: 'gluten ~eggs', egg_noodles: 'gluten eggs', rice_noodles: '=', rice: '=', risotto_rice: '=',
  couscous: 'gluten', lentils: '=',
  stock_chicken: '@meat ~celery ~gluten', stock_beef: '@meat ~celery ~gluten', stock_veg: '~celery ~gluten', gravy: 'gluten ?meat',
  fajita_mix: '~gluten', taco_mix: '~gluten', taco_shells: '=', tikka_sauce: 'milk ~nuts', curry_paste: '~crustaceans ~fish ?meat', coconut_milk: '~sulphites',
  soy_sauce: 'soya gluten', teriyaki: 'soya gluten', pesto: 'milk ~nuts @rennet', salsa: '=',
  oregano: '=', mixed_herbs: '=', paprika: '=', cumin: '=', chilli_powder: '=', curry_powder: '~celery ~mustard', garam_masala: '=', turmeric: '=', cinnamon: '=', chilli_flakes: '=',
  chopped_tomatoes: '=', passata: '=', tomato_puree: '=', kidney_beans: '=', black_beans: '=', chickpeas: '=', baked_beans: '=',
  mayo: 'eggs ~mustard', ketchup: '~celery', mustard: 'mustard ~sulphites', caesar_dressing: 'eggs fish milk ~mustard @fish',
  chia: '=', peanuts: 'peanuts', tortilla_chips: '=', oven_chips: '=',
};
const PROFILES = Object.fromEntries(Object.entries(CATALOGUE_PROFILES).map(([id, s]) => [id, parseTokens(s)]));
export const profiledIds = () => Object.keys(CATALOGUE_PROFILES);

// --- Rules for free-text ingredient names ---------------------------------------------------------------------
// [pattern, profile, unless]. Every rule that matches adds its tokens. `unless` cancels that one rule.
const NOT_MEAT = /\b(veg(gie|etarian|etable|an)?|plant|quorn|meat-?free|bean|soya|tofu|mushroom|lentil|chickpea|nut)\b/;
const NOT_DAIRY = /\b(coconut|almond|oat|soy|soya|rice|nut|plant|hazelnut|cashew|vegan|dairy-?free|peanut|cocoa|shea|tartar)\b|butter ?beans?|butternut/;
const RULES = [
  // Meat (not vegetarian)
  [/\b(chicken|turkey|duck|goose|beef|veal|pork|lamb|mutton|venison|rabbit|gammon|ham|bacon|pancetta|prosciutto|salami|chorizo|pepperoni|sausages?|mince|steaks?|ribs?|brisket|oxtail|liver|black pudding|lard|suet|dripping|meatballs?|burgers?|hot ?dogs?|kebabs?|gelatine?|nuggets?)\b/, '@meat', NOT_MEAT],
  [/\bkidneys?\b/, '@meat', /beans?/],
  [/\bsausages?\b/, 'gluten', /gluten-?free/],
  [/\bjelly\b/, '?meat', /bean|jelly ?tots|vegan|vegetarian/],
  // Fish and shellfish
  [/\b(fish|salmon|cod|haddock|tuna|mackerel|sardines?|anchov(y|ies)|trout|sea ?bass|bream|plaice|pollock|pollack|halibut|hake|monkfish|kippers?|herring|swordfish|whitebait|coley|basa|worcestershire|fish sauce)\b/, 'fish @fish', /\b(vegan|vegetarian|veggie|plant)\b/],
  [/\b(prawns?|shrimps?|crab(meat)?|lobster|langoustines?|crayfish|scampi|krill)\b/, 'crustaceans @shellfish'],
  [/\b(mussels?|oysters?|scallops?|clams?|cockles?|squid|calamari|octopus|whelks?|winkles?)\b/, 'molluscs @shellfish'],
  [/\boyster sauce\b/, 'soya gluten'],
  // Milk and eggs
  [/\b(milk|butter|cheese|cheddar|mozzarella|parmesan|parmigiano|grana padano|pecorino|feta|halloumi|ricotta|mascarpone|brie|camembert|stilton|gorgonzola|gouda|emmental|gruy[eè]re|edam|paneer|cream|cr[eè]me fra[iî]che|yogh?urt|kefir|custard|ghee|buttermilk|whey|casein|lactose|labneh|skyr|quark|fromage frais|ice cream)\b/, 'milk', NOT_DAIRY],
  [/\b(parmesan|parmigiano|grana padano|pecorino)\b/, '@rennet'],
  [/\b(eggs?|egg yolks?|egg whites?|meringue|aioli|hollandaise|brioche)\b/, 'eggs', /eggplant|egg-?free|\bvegan\b/],
  [/\bcustard\b/, '~eggs', NOT_DAIRY],
  [/\b(mayonnaise|mayo)\b/, 'eggs ~mustard', /vegan/],
  [/\b(coconut (milk|cream)|cream of coconut)\b/, '~sulphites'],
  [/\b(rice (milk|drink|vinegar|paper|flour)|butter ?beans?|rice (noodles?|pasta|cakes?|crackers?)|butternut|cream of tartar|kidney beans?|chestnut mushrooms?|gram flour|chickpea flour|polenta|cornmeal|tapioca|baking (powder|soda)|cannellini|haricot|borlotti|gluten-?free (flour|pasta|bread|oats?))\b/, '='],
  [/\bhoney\b/, '@honey'],
  // Cereals containing gluten
  [/\b(wheat|flour|bread|breadcrumbs?|panko|pasta|spaghetti|penne|fusilli|tagliatelle|linguine|macaroni|lasagn?e|cannelloni|ravioli|tortellini|noodles?|couscous|bulgur|bulghur|freekeh|semolina|spelt|rye|barley|oats?|porridge|muesli|granola|cereal|biscuits?|crackers?|croutons?|pastry|filo|puff pastry|shortcrust|pizza bases?|dough|batter|tortillas?|wraps?|pitta|pita|naan|chapatti|roti|ciabatta|baguette|buns?|bagels?|crumpets?|muffins?|scones?|cakes?|pancakes?|seitan|dumplings?|gnocchi|yorkshire puddings?|malt|beer|ale|lager|stout|teriyaki|hoisin|soy sauce|soya sauce)\b/, 'gluten',
    /gluten-?free|\b(rice|corn|gram|chickpea|coconut|almond|potato|tapioca|buckwheat|lettuce|rice paper|glass|cellophane|konjac|shirataki|mung)\b.*\b(flour|noodles?|pasta|wraps?|tortillas?)\b|\bcorn ?(tortillas?|wraps?|flour)\b|\bcornflour\b|\brice (noodles?|flour|paper|pasta)\b|\bpeanut\b|\bsweet potato\b|\brice cakes?\b/],
  [/\b(stock cubes?|stock pots?|bouillon|gravy)\b/, '~gluten ~celery'],
  [/\b(chicken|beef|lamb|pork|ham) (stock|bouillon|broth)\b/, '@meat ~celery'],
  [/\b(veg(etable|gie)?) (stock|bouillon|broth)\b/, '~celery ~gluten'],
  [/\bgravy\b/, '?meat'],
  [/\bstock cubes?\b|\bstock pots?\b/, '?meat', /veg(etable|gie)/],
  // Soya
  [/\b(soy|soya|soybeans?|edamame|tofu|tempeh|miso|tamari|natto|teriyaki|hoisin|soy sauce|soya sauce)\b/, 'soya', /\b(coconut|oat|almond) milk\b/],
  [/\b(soy sauce|soya sauce|tamari)\b/, 'gluten'],
  [/\bsatay\b/, 'peanuts soya ~gluten'],
  // Nuts, peanuts, sesame, mustard, celery, lupin, sulphites
  [/\b(peanuts?|groundnuts?|monkey nuts?)\b/, 'peanuts', /peanut-?free/],
  [/\b(almonds?|hazelnuts?|walnuts?|cashews?|pecans?|pistachios?|brazil nuts?|macadamias?|marzipan|nutella|praline|frangipane|amaretti|amaretto|mixed nuts|chopped nuts|nut butter)\b/, 'nuts', /nut-?free/],
  [/\bnuts?\b/, 'nuts', /nut-?free|coconut|nutmeg|peanut|chestnut|\b(pine|brazil|mixed|chopped)\b/],
  [/\bpine ?nuts?\b/, '~nuts'],
  [/\b(sesame|tahini|tahina|houmous|hummus|halva|halvah)\b/, 'sesame'],
  [/\b(mustard|mayonnaise|mayo)\b/, 'mustard', /\bvegan\b/],
  [/\bdijon\b/, '~sulphites'],
  [/\b(celery|celeriac|celery salt|celery seeds?)\b/, 'celery'],
  [/\b(ketchup|curry powder|tomato soup|vegetable soup)\b/, '~celery'],
  [/\bcurry powder\b/, '~mustard'],
  [/\blupin(e)?\b/, 'lupin'],
  [/\b(wine|prosecco|champagne|cider|balsamic|sherry vinegar|wine vinegar|dried apricots?|apricots dried)\b/, 'sulphites', /\b(alcohol-?free|non-?alcoholic)\b/],
  [/\b(beer|ale|lager|stout|raisins?|sultanas?|dried (fruit|figs?|mango|cranberr(y|ies))|pickles?|pickled|gherkins?|capers?|sausages?|jam|marmalade)\b/, '~sulphites'],
  [/\bmalt vinegar\b/, 'gluten'],
  // Alcohol
  [/\b(wine|beer|ale|lager|stout|cider|rum|brandy|whisky|whiskey|vodka|gin|sherry|port|marsala|madeira|prosecco|champagne|liqueur|amaretto|kirsch|cointreau|mirin|sake)\b/, '@alcohol', /\b(alcohol-?free|non-?alcoholic|vinegar|portobello|portion)\b/],
  // Pastes, sauces and mixes that are usually more than they seem
  [/\b(thai )?(green|red|yellow|massaman) curry paste\b|\bcurry paste\b/, '~crustaceans ~fish ?meat'],
  [/\b(tikka|korma|masala|butter chicken|madras|jalfrezi|bhuna) (sauce|paste)\b/, '~milk ~nuts ~mustard'],
  [/\bpesto\b/, 'milk ~nuts @rennet'],
  [/\b(fajita|taco|chilli|burrito|cajun|jerk) (seasoning|mix|spice mix|kit)\b/, '~gluten'],
  [/\bcaesar dressing\b/, 'eggs fish milk ~mustard @fish'],
  [/\b(chocolate|cocoa|nutella)\b/, '~milk ~soya ~nuts', /dark|cocoa powder|cacao/],
  [/\bmilk chocolate\b/, 'milk'],
];

/** Words (singular) that are plainly not an allergen or an animal product: fresh produce, herbs, spices, oils, staples. */
const PLAIN_WORDS = new Set(`onion shallot garlic ginger pepper chilli chili tomato potato carrot broccoli cauliflower spinach kale cabbage leek courgette zucchini aubergine eggplant mushroom cucumber lettuce rocket salad avocado lime lemon orange apple pear banana berry strawberry blueberry raspberry grape mango pineapple peach plum cherry melon coriander cilantro parsley basil mint thyme rosemary sage oregano dill chive bay tarragon leaf leave paprika cumin turmeric cinnamon nutmeg clove cardamom cayenne saffron fennel caraway salt sugar syrup oil olive rapeseed sunflower rice basmati jasmine lentil chickpea bean pea sweetcorn corn tin tinned canned can passata puree purée paste water ice vinegar squash pumpkin beetroot radish swede turnip parsnip asparagus mangetout sugar snap pak choi beansprout sprout spring scallion coconut ground whole dried flake powder seed juice zest peel stalk stem bulb head bunch sprig pinch handful caster granulated brown icing muscovado golden maple cornflour cornstarch yeast baking soda bicarbonate pickling cress watercress sorrel chard lemongrass galangal curry leaf sumac harissa za'atar oatmeal rocket tomato cherry plum baby new red green yellow white black fresh frozen chopped sliced diced grated crushed minced thin thick small medium large big little thumb sized piece pieces knob handful good quality extra virgin light dark sweet cooking vegetable veg smoked ripe salsa natural`.split(/\s+/));
const SKIP_WORDS = new Set(['of', 'a', 'an', 'the', 'and', 'or', 'with', 'for', 'to', 'in', 'on', 'x', 'about', 'approx', 'optional', 'plus', 'extra', 'more', 'serve', 'serving']);

const singular = (w) => (w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('es') && /(ch|sh|x|o)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** True when every meaningful word in the name is a plain one ("red onion", "chopped tomatoes", "fresh coriander"). */
function isPlainName(name) {
  const words = String(name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z' ]+/g, ' ').split(/\s+/).filter(Boolean)
    .filter((w) => !SKIP_WORDS.has(w));
  return words.length > 0 && words.every((w) => PLAIN_WORDS.has(w) || PLAIN_WORDS.has(singular(w)));
}

const merge = (into, t) => { for (const k of ['contains', 'may', 'flags']) for (const v of t[k]) into[k].add(v); };

/** What we can say about one ingredient name. */
export function classifyName(name) {
  const n = String(name || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
  const out = { contains: new Set(), may: new Set(), flags: new Set() };
  let matched = false;
  for (const [re, profile, unless] of RULES) {
    if (!re.test(n) || (unless && unless.test(n))) continue;
    matched = true;
    merge(out, parseTokens(profile));
  }
  // "may" never repeats something it definitely contains
  for (const a of out.contains) out.may.delete(a);
  return { ...out, known: matched || isPlainName(n) };
}

/** Allergens named in Orchard product data ("Contains: Milk, Wheat (Gluten). May contain: Nuts") → ids. */
const PRODUCT_WORDS = [
  ['celery', /\bcelery\b/], ['gluten', /\b(gluten|wheat|rye|barley|oats?|spelt|kamut|cereals?)\b/], ['crustaceans', /\b(crustaceans?|prawns?|shrimps?|crab|lobster)\b/],
  ['eggs', /\beggs?\b/], ['fish', /\bfish\b/], ['lupin', /\blupin/], ['milk', /\b(milk|dairy|lactose|cream|butter|cheese|whey)\b/],
  ['molluscs', /\b(molluscs?|mussels?|oysters?|squid)\b/], ['mustard', /\bmustard\b/], ['peanuts', /\b(peanuts?|groundnuts?)\b/],
  ['nuts', /\b(tree nuts?|nuts|almonds?|hazelnuts?|walnuts?|cashews?|pecans?|pistachios?|brazil|macadamia)\b/], ['sesame', /\bsesame\b/],
  ['soya', /\b(soya?|soy)\b/], ['sulphites', /\b(sulphites?|sulfites?|sulphur dioxide|sulfur dioxide)\b/],
];
export function parseProductAllergens(input) {
  const texts = [];
  const walk = (v, depth = 0) => {
    if (v == null || depth > 4) return;
    if (typeof v === 'string') texts.push(v);
    else if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
    else if (typeof v === 'object') Object.values(v).forEach((x) => walk(x, depth + 1));
  };
  walk(input);
  const contains = new Set();
  const may = new Set();
  for (const text of texts) {
    const [sure, ...rest] = text.split(/may contain|traces? of|made in a factory|produced in a factory/i);
    const find = (s, set) => { for (const [id, re] of PRODUCT_WORDS) if (re.test(s.toLowerCase())) set.add(id); };
    find(sure, contains);
    find(rest.join(' '), may);
  }
  for (const a of contains) may.delete(a);
  const inOrder = (set) => ALLERGENS.map((a) => a.id).filter((id) => set.has(id)); // the UK list's order
  return contains.size || may.size ? { contains: inOrder(contains), may: inOrder(may) } : null;
}

// --- Analysing a meal -----------------------------------------------------------------------------------------------
const shortName = (name) => String(name || '').toLowerCase().replace(/\s+/g, ' ').replace(/^(some|a little|a few)\s+/, '').trim().slice(0, 42);

/**
 * @param {Array<{name: string, id?: string, productAllergens?: {contains: string[], may?: string[]}|null}>} ingredients
 *   id = catalogue id when the ingredient is a recipe-book item; productAllergens = from Orchard data.
 */
export function analyseIngredients(ingredients = []) {
  const rows = [];
  const allergens = {}; // id → { contains: [names], may: [names] }
  const flagged = { meat: [], fish: [], shellfish: [], honey: [], rennet: [], maybeMeat: [], alcohol: [] };
  const unknown = [];
  let fromProduct = 0;
  const add = (id, kind, name) => {
    allergens[id] ??= { contains: [], may: [] };
    if (!allergens[id][kind].includes(name)) allergens[id][kind].push(name);
  };

  for (const ing of ingredients) {
    const name = shortName(ing.name);
    if (!name) continue;
    let t;
    let known = true;
    let source = 'rule';
    if (ing.id && PROFILES[ing.id]) { t = PROFILES[ing.id]; source = 'catalogue'; }
    else { const c = classifyName(ing.name); t = c; known = c.known; if (!c.known) source = 'unknown'; }
    let contains = [...t.contains];
    let may = [...t.may];
    if (ing.productAllergens && (ing.productAllergens.contains?.length || ing.productAllergens.may?.length)) {
      contains = [...ing.productAllergens.contains];
      may = [...(ing.productAllergens.may || [])].filter((a) => !contains.includes(a));
      known = true; source = 'product'; fromProduct++;
    }
    if (!known) unknown.push(name);
    for (const a of contains) add(a, 'contains', name);
    for (const a of may) add(a, 'may', name);
    const f = t.flags;
    if (f.has('meat')) flagged.meat.push(name);
    if (f.has('fish')) flagged.fish.push(name);
    if (f.has('shellfish')) flagged.shellfish.push(name);
    if (f.has('honey')) flagged.honey.push(name);
    if (f.has('rennet')) flagged.rennet.push(name);
    if (f.has('maybe-meat')) flagged.maybeMeat.push(name);
    if (f.has('alcohol')) flagged.alcohol.push(name);
    rows.push({ name, source, known, contains, may });
  }

  const has = (id, kind = 'contains') => (allergens[id]?.[kind].length || 0) > 0;
  const names = (ids, kind = 'contains') => [...new Set(ids.flatMap((id) => allergens[id]?.[kind] || []))];
  const anyUnknown = unknown.length > 0;
  /** true = confident yes, false = no, null = can't tell */
  const free = (ids) => (ids.some((i) => has(i)) ? false : ids.some((i) => has(i, 'may')) || anyUnknown ? null : true);

  const animal = [...flagged.meat, ...flagged.fish, ...flagged.shellfish];
  const vegetarian = animal.length ? false : (flagged.rennet.length || flagged.maybeMeat.length || anyUnknown) ? null : true;
  const pescatarian = flagged.meat.length ? false : (flagged.maybeMeat.length && !flagged.fish.length && !flagged.shellfish.length) || anyUnknown ? null : true;
  const dairy = free(['milk']);
  const egg = free(['eggs']);
  const vegan = vegetarian === false ? false
    : has('milk') || has('eggs') || flagged.honey.length ? false
      : vegetarian === null || dairy === null || egg === null ? null : true;

  const diets = { vegan, vegetarian, pescatarian, glutenFree: free(['gluten']), dairyFree: dairy, nutFree: free(['nuts', 'peanuts']), eggFree: egg };
  // The ingredients that make each one "no" (shown as the reason)
  const reasons = {
    vegan: [...new Set([...animal, ...names(['milk', 'eggs']), ...flagged.honey])], vegetarian: [...new Set(animal)], pescatarian: [...new Set(flagged.meat)],
    glutenFree: names(['gluten']), dairyFree: names(['milk']), nutFree: names(['nuts', 'peanuts']), eggFree: names(['eggs']),
  };
  // What stops us saying yes
  const maybes = {
    vegan: [...new Set([...flagged.rennet, ...flagged.maybeMeat, ...names(['milk', 'eggs'], 'may')])], vegetarian: [...new Set([...flagged.rennet, ...flagged.maybeMeat])],
    pescatarian: [...new Set(flagged.maybeMeat)], glutenFree: names(['gluten'], 'may'), dairyFree: names(['milk'], 'may'), nutFree: names(['nuts', 'peanuts'], 'may'), eggFree: names(['eggs'], 'may'),
  };

  return {
    rows, allergens, diets, reasons, maybes, unknown, hasAlcohol: flagged.alcohol.length > 0, alcohol: flagged.alcohol,
    checked: rows.length - unknown.length, total: rows.length, fromProduct, basis: fromProduct ? 'mixed' : 'ingredients',
  };
}

/** The tags to show on a card: the most specific diet first, nothing implied twice, only what we're confident about. */
export function dietTags(analysis) {
  if (!analysis || !analysis.total) return [];
  const d = analysis.diets;
  const out = [];
  if (d.vegan === true) out.push('vegan');
  else if (d.vegetarian === true) out.push('vegetarian');
  else if (d.pescatarian === true) out.push('pescatarian');
  if (d.glutenFree === true) out.push('glutenFree');
  if (d.vegan !== true && d.dairyFree === true) out.push('dairyFree'); // vegan already says it
  if (d.nutFree === true) out.push('nutFree');
  return out; // (egg-free is worked out too, and used for warnings, but isn't one of the headline tags)
}

/** The allergens present, in the UK list's order: [{ id, label, contains: [...], may: [...] }]. */
export function allergenList(analysis) {
  return ALLERGENS.filter((a) => analysis?.allergens?.[a.id]).map((a) => ({ id: a.id, label: a.label, ...analysis.allergens[a.id] }));
}

/**
 * Household preferences: { needs: ['vegetarian', 'glutenFree'], avoid: ['peanuts', 'milk'] }.
 * @returns {{conflicts: object[], unsure: object[]}}
 *   conflicts: [{ type: 'allergen'|'diet', id, label, via: [ingredient names], may }]   unsure: diets we couldn't confirm
 */
export function conflictsFor(analysis, prefs = {}) {
  const conflicts = [];
  const unsure = [];
  if (!analysis) return { conflicts, unsure };
  for (const id of prefs.avoid || []) {
    const a = analysis.allergens?.[id];
    if (a?.contains.length) conflicts.push({ type: 'allergen', id, label: allergenLabel(id), via: a.contains, may: false });
    else if (a?.may.length) conflicts.push({ type: 'allergen', id, label: allergenLabel(id), via: a.may, may: true });
  }
  for (const id of prefs.needs || []) {
    const state = analysis.diets?.[id];
    if (state === false) conflicts.push({ type: 'diet', id, label: dietLabel(id), via: analysis.reasons?.[id] || [], may: false });
    else if (state === null && analysis.total) unsure.push({ type: 'diet', id, label: dietLabel(id), via: [...(analysis.maybes?.[id] || []), ...analysis.unknown] });
  }
  return { conflicts, unsure };
}

/** "Contains milk" / "Not vegan" / "May contain gluten": the words on a warning tag. */
export function conflictText(c) {
  if (c.type === 'allergen') return `${c.may ? 'May contain' : 'Contains'} ${c.label.toLowerCase()}`;
  return `Not ${c.label.toLowerCase()}`;
}
