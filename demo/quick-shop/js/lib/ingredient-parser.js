/**
 * Turns recipe ingredient lines into amounts the shopping engine understands.
 * Rule-based: no AI, works offline.
 *
 *   parseIngredientLine('2 x 400g tins chopped tomatoes')
 *     → { name: 'chopped tomatoes', amount: 800, unit: 'g', category: 'tins', raw }
 *   parseIngredientLine('Salt and freshly ground black pepper')
 *     → { name: 'Salt and pepper', amount: 1, unit: 'count', pantry: true, raw }
 *
 * Handles fractions (½, 1 1/2), ranges (1-2 → 2), multipliers (2 x 400g),
 * imperial (oz, lb, pints), alternative measures ("100g/4oz"), "juice of 1
 * lemon", size words, prep notes after commas, and section headers.
 */

const FRACTIONS = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅕': 0.2, '⅖': 0.4, '⅗': 0.6, '⅘': 0.8, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
const WORD_NUMBERS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, half: 0.5, quarter: 0.25, couple: 2, few: 3 };

// unit word → [engine unit, factor]
const UNITS = new Map(Object.entries({
  g: ['g', 1], gr: ['g', 1], gm: ['g', 1], gram: ['g', 1], grams: ['g', 1],
  kg: ['g', 1000], kgs: ['g', 1000], kilo: ['g', 1000], kilos: ['g', 1000], kilogram: ['g', 1000], kilograms: ['g', 1000],
  ml: ['ml', 1], mls: ['ml', 1], millilitre: ['ml', 1], millilitres: ['ml', 1], milliliter: ['ml', 1], milliliters: ['ml', 1],
  l: ['ml', 1000], litre: ['ml', 1000], litres: ['ml', 1000], liter: ['ml', 1000], liters: ['ml', 1000], ltr: ['ml', 1000],
  cl: ['ml', 10],
  tsp: ['tsp', 1], tsps: ['tsp', 1], teaspoon: ['tsp', 1], teaspoons: ['tsp', 1],
  tbsp: ['tsp', 3], tbsps: ['tsp', 3], tbs: ['tsp', 3], tbsp_: ['tsp', 3], tablespoon: ['tsp', 3], tablespoons: ['tsp', 3],
  dsp: ['tsp', 2], dessertspoon: ['tsp', 2], dessertspoons: ['tsp', 2],
  oz: ['g', 28.35], ounce: ['g', 28.35], ounces: ['g', 28.35],
  lb: ['g', 453.6], lbs: ['g', 453.6], pound: ['g', 453.6], pounds: ['g', 453.6],
  pint: ['ml', 568], pints: ['ml', 568], cup: ['ml', 240], cups: ['ml', 240],
  clove: ['clove', 1], cloves: ['clove', 1],
  // shop units: the engine buys that many tins/jars/…
  tin: ['tin', 1], tins: ['tin', 1], can: ['tin', 1], cans: ['tin', 1], jar: ['jar', 1], jars: ['jar', 1],
  pack: ['pack', 1], packs: ['pack', 1], packet: ['pack', 1], packets: ['pack', 1], bag: ['bag', 1], bags: ['bag', 1],
  bottle: ['bottle', 1], bottles: ['bottle', 1], pot: ['pot', 1], pots: ['pot', 1], tub: ['tub', 1], tubs: ['tub', 1],
  carton: ['carton', 1], cartons: ['carton', 1], sachet: ['sachet', 1], sachets: ['sachet', 1], tube: ['tube', 1], tubes: ['tube', 1],
  punnet: ['punnet', 1], punnets: ['punnet', 1], box: ['box', 1],
  // vague counts
  bunch: ['count', 1], bunches: ['count', 1], handful: ['count', 1], handfuls: ['count', 1], pinch: ['count', 1], pinches: ['count', 1],
  sprig: ['count', 1], sprigs: ['count', 1], slice: ['count', 1], slices: ['count', 1], rasher: ['count', 1], rashers: ['count', 1],
  stick: ['count', 1], sticks: ['count', 1], fillet: ['count', 1], fillets: ['count', 1], sheet: ['count', 1], sheets: ['count', 1],
  knob: ['count', 1], piece: ['count', 1], pieces: ['count', 1], head: ['count', 1], heads: ['count', 1], stalk: ['count', 1], stalks: ['count', 1],
  splash: ['count', 1], drizzle: ['count', 1], dash: ['count', 1], thumb: ['count', 1], ball: ['count', 1], balls: ['count', 1],
}));
const SIZES = new Set(['small', 'medium', 'large', 'big', 'generous', 'heaped', 'level', 'rounded', 'good', 'thumb-sized', 'thick', 'thin']);

// Basics assumed to be in the cupboard (the engine lists these under "Check you have").
const PANTRY = [
  [/^(salt and|salt &)( freshly)?( ground)?( black)? pepper\b|^salt and pepper\b|^seasoning$/, 'Salt and pepper'],
  [/^(sea |fine |flaky |table |kosher )?salt\b/, 'Salt'],
  [/^(freshly )?(ground |cracked |crushed )*(black |white )?pepper$|^black pepper\b|^(freshly )?(ground )?black pepper/, 'Pepper'],
  [/^(extra virgin |light |mild )?(olive|vegetable|sunflower|rapeseed|groundnut|cooking|canola|corn) oil\b|^oil\b|^(a little |some )?oil( for|$)/, 'Cooking oil'],
  [/^(cold |hot |warm |boiling |tap )?water\b/, 'Water'],
  [/^(oil|cooking) spray|^fry light|^spray oil/, 'Cooking oil'],
];

// Rough aisle for things the recipe book's catalogue doesn't know. Order matters:
// specific phrases (chopped tomatoes, fish sauce, egg noodles) before single words.
const CATEGORY_RULES = [
  ['frozen', /\bfrozen\b|\bice cream\b/],
  ['bakery', /\b(bread|wraps?|tortillas?|pittas?|pitas?|naans?|buns?|rolls?|baguettes?|brioche|bagels?|crumpets?|muffins?|ciabatta|focaccia|sourdough)\b/],
  ['tins', /\b(tinned|canned|chopped tomatoes|plum tomatoes|passata|tomato pur[eé]e|tomato paste|baked beans|kidney beans|black beans|butter beans|cannellini|borlotti|chickpeas|lentils tinned|tuna|sardines|anchovies|sweetcorn|mayo(nnaise)?|ketchup|mustard|brown sauce|worcestershire|pickles?|gherkins|capers|olives|vinegar|peanut butter)\b/],
  ['world-foods', /\b(rice|pasta|spaghetti|penne|fusilli|linguine|tagliatelle|lasagne|macaroni|noodles?|couscous|bulgur|quinoa|lentils|stock|bouillon|gravy|soy sauce|fish sauce|oyster sauce|hoisin|sriracha|teriyaki|curry paste|miso|tahini|coconut milk|coconut cream|cumin|paprika|turmeric|garam masala|curry powder|chilli powder|chilli flakes|cinnamon|nutmeg|cardamom|coriander seeds|ground coriander|fennel seeds|mustard seeds|oregano|dried thyme|dried basil|mixed herbs|bay leaves|cloves|allspice|five spice|cajun|fajita|taco|salsa|pesto|sesame oil|mirin|sake|harissa|tamarind|jerk|caraway|star anise|saffron|smoked paprika)\b/],
  ['baking-eggs', /\b(eggs?|flour|sugar|baking powder|bicarbonate|bicarb|yeast|cocoa|vanilla|honey|maple syrup|golden syrup|treacle|icing|cornflour|caster|chocolate chips|almond milk|oat milk|oat drink|soya milk|jam|marmalade|desiccated coconut|ground almonds|dark chocolate|milk chocolate)\b/],
  ['chilled', /\b(cheese|cheddar|mozzarella|parmesan|feta|halloumi|ricotta|mascarpone|paneer|brie|goats? cheese|cream|creme fraiche|crème fraîche|yogh?urt|milk|butter|chicken|beef|pork|lamb|turkey|duck|bacon|pancetta|ham|prosciutto|salami|chorizo|sausages?|mince|steaks?|salmon|cod|haddock|tuna steak|prawns?|fish|mackerel|trout|sea bass|tofu|houmous|hummus|pastry|pesto fresh|fresh pasta|gnocchi|orange juice|apple juice)\b/],
  ['produce', /\b(onions?|shallots?|garlic|ginger|chill(i|ies|y)|peppers?|tomato(es)?|potato(es)?|carrots?|celery|leeks?|courgettes?|aubergines?|squash|pumpkin|spinach|kale|cabbage|lettuce|rocket|watercress|broccoli|cauliflower|peas in pod|beans? sprouts?|beansprouts|mushrooms?|avocados?|cucumbers?|radish(es)?|beetroot|parsnips?|swede|turnips?|sweetcorn cobs?|corn on the cob|asparagus|fennel|pak choi|bok choy|lemons?|limes?|oranges?|apples?|pears?|bananas?|berries|strawberr(y|ies)|raspberr(y|ies)|blueberr(y|ies)|grapes?|mango(es)?|pineapple|melon|kiwi|pomegranate|herbs?|parsley|coriander leaves|fresh coriander|basil|mint|thyme|rosemary|dill|chives|sage|tarragon|bay leaves fresh|spring onions?|lemongrass|salad|coriander|green beans|runner beans|broad beans|sugar snap)\b/],
  ['cereal', /\b(oats|porridge|granola|muesli|cereal|almonds|walnuts|cashews|peanuts|pecans|hazelnuts|pistachios|pine nuts|nuts|seeds|chia|flaxseed|linseed|raisins|sultanas|dried fruit|dates|apricots dried|tea|coffee|hot chocolate|biscuits)\b/],
  ['drinks', /\b(wine|beer|cider|lager|sherry|port|brandy|rum|vodka|gin|whisky|lemonade|cola|tonic)\b/],
  ['crisps', /\b(crisps|tortilla chips|nachos|popcorn|chocolate bar)\b/],
];

export function guessCategory(name) {
  const n = String(name).toLowerCase();
  for (const [cat, re] of CATEGORY_RULES) if (re.test(n)) return cat;
  return 'other';
}

/** Leading number: "1", "1.5", "1,5", "1 1/2", "1½", "½", "1/2", "1-2", "1 to 2", "two". Returns [value, rest]. */
function readNumber(s) {
  let m = s.match(/^(\d+)\s*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/); // 1½
  if (m) return [Number(m[1]) + FRACTIONS[m[2]], s.slice(m[0].length)];
  m = s.match(/^([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])/);
  if (m) return [FRACTIONS[m[1]], s.slice(m[0].length)];
  m = s.match(/^(\d+)\s+(\d+)\/(\d+)/); // 1 1/2
  if (m) return [Number(m[1]) + Number(m[2]) / Number(m[3]), s.slice(m[0].length)];
  m = s.match(/^(\d+)\/(\d+)/); // 1/2
  if (m) return [Number(m[1]) / Number(m[2]), s.slice(m[0].length)];
  m = s.match(/^(\d+(?:[.,]\d+)?)/);
  if (m) return [Number(m[1].replace(',', '.')), s.slice(m[0].length)];
  m = s.match(/^(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|quarter|couple|few)\b(\s+of\b)?/);
  if (m) return [WORD_NUMBERS[m[1]], s.slice(m[0].length)];
  return [null, s];
}

/** Number, optionally a range ("1-2", "1 to 2" → the larger: better to have enough). */
function readQuantity(s) {
  const [a, rest] = readNumber(s);
  if (a == null) return [null, s];
  const range = rest.match(/^\s*(?:-|–|—|to|or)\s*/);
  if (range) {
    const [b, rest2] = readNumber(rest.slice(range[0].length));
    if (b != null && b >= a) return [b, rest2];
  }
  return [a, rest];
}

/** A unit word at the start of `s` (attached "400g" or spaced "400 g"). */
function readUnit(s) {
  let m = s.match(/^\s*([a-z]+)\.?(?=[\s,()/]|$)/);
  if (m && UNITS.has(m[1])) return [UNITS.get(m[1]), s.slice(m[0].length)];
  m = s.match(/^\s*(fl\.?\s?oz)\b/);
  if (m) return [['ml', 28.41], s.slice(m[0].length)];
  return [null, s];
}

/**
 * @param {string} line
 * @returns {{name, amount, unit, category, pantry?, raw}|null}  null for blank lines and section headers
 */
export function parseIngredientLine(line) {
  const raw = String(line || '').replace(/\s+/g, ' ').trim();
  if (!raw || !/[a-z]/i.test(raw)) return null;
  if (/:$/.test(raw) || /^(for the|to serve|for serving|you will need|ingredients)\b.*:?$/i.test(raw) && raw.length < 40 && !/\d/.test(raw)) return null;

  let s = raw.toLowerCase()
    .replace(/^[-•*·▪●–]\s*/, '')                               // bullets
    .replace(/(\d)\s*\/\s*\d+(\.\d+)?\s*(oz|fl\.?\s?oz|lb|lbs)\b/g, '$1') // "100g/4oz" → "100g"
    .replace(/\s*\/\s*\d+(\.\d+)?\s*(oz|fl\.?\s?oz|lb|lbs|cups?)\b/g, '')  // "/4oz" leftovers
    .replace(/(\d)([a-z])/g, '$1 $2')                          // "400g" → "400 g"
    .trim();

  // "juice of 1 lemon", "zest and juice of 2 limes", and the way BBC pages write it: "juice 1 lime", "zest ½ lemon"
  const juice = s.match(/^(?:the\s+)?(?:juice|zest|zest and juice|juice and zest|grated zest|finely grated zest)\s+(?:of\s+)?(?=[\d½¼¾⅓⅔]|a\b|an\b|one\b|half\b)(.*)$/);
  if (juice) s = juice[1];

  let amount = null;
  let unit = 'count';
  let factor = 1;

  // optional size word before the number or unit: "large handful", "small bunch"
  s = s.replace(/^(a\s+)?(small|medium|large|big|generous|good|heaped|level)\s+(?=[a-z])/, (m, a) => (a ? 'a ' : ''));

  const [q, afterQ] = readQuantity(s);
  if (q != null) { amount = q; s = afterQ.trim(); }
  // Some sites put the amount last: "fromage frais 200 g", "butter 50 g, softened". Move it to the front.
  if (q == null) {
    const tail = s.match(/^([a-z][^,(]*?)\s+(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(g|kg|ml|l|litres?|tsp|tbsp)\b\.?(.*)$/);
    if (tail) { const [qq] = readQuantity(`${tail[3]} ${tail[4]}`); if (qq != null) { amount = qq * (Number(tail[2]) || 1); s = `${tail[4]} ${tail[1]}${tail[5]}`.trim(); } }
  }

  // multiplier: "2 x 400 g tins …"
  const mult = s.match(/^(x|×)\s*/);
  if (mult && amount != null) {
    const [q2, afterQ2] = readQuantity(s.slice(mult[0].length).trim());
    if (q2 != null) { amount *= q2; s = afterQ2.trim(); }
  }

  s = s.replace(/^(small|medium|large|big|generous|heaped|level|rounded)\s+/, '');
  let [u, afterU] = readUnit(s);
  if (u) {
    [unit, factor] = u;
    s = afterU.trim();
    // "400 g tin chopped tomatoes": the weight wins; drop the container word.
    if (unit !== 'tin' && unit !== 'count') s = s.replace(/^(tins?|cans?|jars?|packs?|packets?|bags?|bottles?|pots?|tubs?|cartons?|pouch(es)?)\b\s*/, '');
    if (amount == null) amount = 1;
  }
  s = s.replace(/^of\s+/, '');
  if (amount == null) amount = 1;

  // name: drop notes in brackets and after the first comma/semicolon; tidy endings
  let name = s.replace(/\([^)]*\)/g, ' ').split(/[,;]| - | – /)[0]
    .replace(/\b(to serve|to garnish|for garnish|for frying|for greasing|for dusting|for the tin|for brushing|optional|plus extra|plus more|or to taste|to taste|if you like)\b.*$/, '')
    .replace(/\s+/g, ' ').trim()
    .replace(/^(of|a|an|some)\s+/, '')
    .replace(/[.]$/, '');
  if (!name) return null;

  for (const [re, canonical] of PANTRY) {
    if (re.test(name)) return { name: canonical, amount: 1, unit: 'count', pantry: true, raw };
  }
  // "3 garlic cloves" reads as a count of "garlic cloves": count them as cloves.
  if (unit === 'count' && /^(garlic )?cloves?( of)?( garlic)?$|^garlic cloves?$/.test(name)) { unit = 'clove'; name = 'garlic'; }

  const value = Math.round(amount * factor * 1000) / 1000;
  return { name, amount: value, unit, category: guessCategory(name), raw };
}

/**
 * Lines + how many the recipe serves → per-portion ingredients for the engine.
 * Lines we can't read are skipped (and counted).
 */
export function ingredientsPerPortion(lines, servings) {
  const per = Math.max(1, Number(servings) || 4);
  const out = [];
  let skipped = 0;
  for (const line of lines) {
    const p = parseIngredientLine(line);
    if (!p) { if (String(line || '').trim() && !/:$/.test(String(line).trim())) skipped++; continue; }
    out.push({ name: p.name, amount: p.amount / per, unit: p.unit, category: p.category, ...(p.pantry ? { pantry: true } : {}) });
  }
  return { ingredients: out, skipped };
}
