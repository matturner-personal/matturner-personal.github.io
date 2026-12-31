/**
 * Extra facts about the recipe-book meals, for "Fresh Picks" ideas:
 * how long they take, the cuisine, what kind of meal, and a few tags. Plus
 * rough UK prices so a card can say "≈ £1.85 a portion".
 *
 * Everything is metric / UK: grams, millilitres, minutes, pounds.
 */

/**
 * name → [minutes, cuisine, kind, ...tags]
 *   kind: 'dinner' | 'lunch' | 'breakfast' (breakfasts aren't suggested by Shuffle)
 *   tags: 'kid' (toddler-friendly: mild, soft, easy to cut up) and 'batch' (good to cook once and eat twice).
 *   'quick' (30 minutes or less) and 'veggie' are worked out, not listed.
 */
export const RECIPE_META = {
  'Chicken fajitas': [30, 'Mexican', 'dinner', 'kid'],
  'Spaghetti bolognese': [45, 'Italian', 'dinner', 'kid', 'batch'],
  'Salmon with rice and broccoli': [25, 'Everyday', 'dinner', 'kid'],
  'Overnight oats': [5, 'Breakfast', 'breakfast', 'kid'],
  'Chilli con carne': [45, 'Mexican', 'dinner', 'batch'],
  'Veggie chilli': [40, 'Mexican', 'dinner', 'batch', 'kid'],
  'Chicken curry': [40, 'Indian', 'dinner', 'batch', 'kid'],
  'Thai green curry': [30, 'Thai', 'dinner'],
  'Lentil dahl': [35, 'Indian', 'dinner', 'batch', 'kid'],
  "Shepherd's pie": [60, 'British', 'dinner', 'batch', 'kid'],
  'Cottage pie': [60, 'British', 'dinner', 'batch', 'kid'],
  'Lasagne': [75, 'Italian', 'dinner', 'batch', 'kid'],
  'Spaghetti carbonara': [25, 'Italian', 'dinner', 'kid'],
  'Pesto pasta': [15, 'Italian', 'dinner', 'kid'],
  'Tuna pasta bake': [35, 'Italian', 'dinner', 'batch', 'kid'],
  'Macaroni cheese': [30, 'British', 'dinner', 'batch', 'kid'],
  'Chicken and chorizo pasta': [30, 'Spanish', 'dinner'],
  'Chicken stir fry': [20, 'Chinese', 'dinner', 'kid'],
  'Prawn stir fry': [20, 'Chinese', 'dinner'],
  'Teriyaki salmon': [25, 'Japanese', 'dinner', 'kid'],
  'Pad thai': [25, 'Thai', 'dinner'],
  'Sausage and mash': [35, 'British', 'dinner', 'kid'],
  'Toad in the hole': [50, 'British', 'dinner', 'kid'],
  'Roast chicken dinner': [90, 'British', 'dinner', 'kid'],
  'Fish and chips': [30, 'British', 'dinner', 'kid'],
  'Fish fingers and chips': [25, 'British', 'dinner', 'kid'],
  'Fish pie': [60, 'British', 'dinner', 'batch', 'kid'],
  'Jacket potato with beans and cheese': [45, 'British', 'lunch', 'kid'],
  'Tuna jacket potato': [45, 'British', 'lunch', 'kid'],
  'Beans on toast': [10, 'British', 'lunch', 'kid'],
  'Scrambled eggs on toast': [10, 'British', 'breakfast', 'kid'],
  'Full English breakfast': [30, 'British', 'breakfast'],
  'Porridge': [10, 'Breakfast', 'breakfast', 'kid'],
  'Pancakes': [25, 'Breakfast', 'breakfast', 'kid'],
  'Yoghurt and granola': [5, 'Breakfast', 'breakfast', 'kid'],
  'Smoothie': [5, 'Breakfast', 'breakfast', 'kid'],
  'Avocado toast': [10, 'Breakfast', 'breakfast'],
  'Chicken Caesar salad': [20, 'Salad', 'lunch'],
  'Greek salad': [10, 'Greek', 'lunch'],
  'Burgers': [30, 'American', 'dinner', 'kid'],
  'Homemade pizza': [30, 'Italian', 'dinner', 'kid'],
  'Mushroom risotto': [40, 'Italian', 'dinner'],
  'Chicken tacos': [25, 'Mexican', 'dinner', 'kid'],
  'Beef tacos': [25, 'Mexican', 'dinner', 'kid'],
  'Chicken burritos': [30, 'Mexican', 'dinner'],
  'Halloumi wraps': [20, 'Mediterranean', 'lunch'],
  'Chicken wraps': [15, 'Everyday', 'lunch', 'kid'],
  'Vegetable soup': [40, 'British', 'lunch', 'batch', 'kid'],
  'Tomato soup': [30, 'British', 'lunch', 'batch', 'kid'],
  'Chicken noodle soup': [30, 'Everyday', 'lunch', 'kid'],
  'Omelette': [10, 'French', 'lunch', 'kid'],
  'Stuffed peppers': [50, 'Mediterranean', 'dinner'],
  'Beef stew': [120, 'British', 'dinner', 'batch', 'kid'],
  'Chicken pie': [60, 'British', 'dinner', 'kid'],
  'Quiche Lorraine': [60, 'French', 'lunch'],
  'Steak and chips': [30, 'British', 'dinner'],
  'Ham and cheese sandwiches': [5, 'British', 'lunch', 'kid'],
};

/** Not vegetarian: meat, fish, and the stocks and sauces made from them. */
export const MEAT_IDS = new Set([
  'chicken_breast', 'chicken_thigh', 'chicken_whole', 'beef_mince', 'lamb_mince', 'diced_beef', 'steak', 'sausages', 'bacon', 'chorizo', 'ham',
  'salmon', 'cod', 'fish_pie_mix', 'prawns', 'tuna', 'fish_fingers', 'stock_chicken', 'stock_beef', 'fish_sauce', 'worcestershire', 'gravy',
]);

/** What the main ingredient is, by priority. */
export const PROTEIN_OF = [
  ['chicken', ['chicken_breast', 'chicken_thigh', 'chicken_whole']],
  ['beef', ['beef_mince', 'diced_beef', 'steak']],
  ['pork', ['sausages', 'bacon', 'ham', 'chorizo']],
  ['lamb', ['lamb_mince']],
  ['fish', ['salmon', 'cod', 'fish_pie_mix', 'tuna', 'fish_fingers']],
  ['seafood', ['prawns']],
  ['egg', ['eggs']],
  ['cheese', ['halloumi', 'feta', 'mozzarella']],
];

/**
 * Indicative UK supermarket prices: id → [quantity, price in £]. "500 g costs £3.60".
 * Rounded, typical own-brand prices. NOT taken from Orchard, and they drift: they are
 * only used for the rough "≈ £x a portion" on a card. A live deal price replaces them for
 * the item that's on offer.
 */
export const PRICES = {
  chicken_breast: [650, 5.0], chicken_thigh: [500, 3.75], chicken_whole: [1500, 5.5], beef_mince: [500, 3.6], lamb_mince: [500, 5.0],
  diced_beef: [400, 4.5], steak: [2, 7.0], sausages: [6, 2.2], bacon: [8, 2.6], chorizo: [225, 2.8], ham: [125, 1.5],
  salmon: [240, 4.2], cod: [260, 4.0], fish_pie_mix: [320, 4.0], prawns: [150, 3.0],
  milk: [1136, 1.65], butter: [250, 2.2], cheddar: [400, 3.5], mozzarella: [125, 0.85], parmesan: [100, 2.5], feta: [200, 2.0], halloumi: [225, 2.3],
  yoghurt: [500, 1.3], soured_cream: [300, 1.2], double_cream: [300, 1.6], creme_fraiche: [300, 1.5], houmous: [200, 1.3],
  puff_pastry: [1, 1.4], shortcrust: [1, 1.4], orange_juice: [1000, 1.6],
  onion: [1, 0.2], red_onion: [1, 0.25], garlic: [10, 0.6], ginger: [60, 0.6], peppers: [3, 2.0], carrot: [1, 0.12], celery: [8, 0.9],
  potatoes: [2000, 1.9], baby_potatoes: [750, 1.5], baking_potatoes: [4, 1.8], sweet_potato: [1, 0.8], broccoli: [350, 0.85], courgette: [1, 0.55],
  mushrooms: [300, 1.2], spinach: [100, 1.0], lettuce: [2, 1.3], salad_leaves: [120, 1.2], tomatoes: [1, 0.3], cherry_tomatoes: [250, 1.4],
  cucumber: [1, 0.8], spring_onions: [8, 0.8], avocado: [1, 0.9], lime: [1, 0.3], lemon: [1, 0.35], coriander: [30, 0.9], basil: [30, 1.0],
  parsley: [30, 0.9], chilli: [1, 0.2], banana: [1, 0.15], apples: [1, 0.3], blueberries: [150, 2.0], strawberries: [400, 2.5], leek: [1, 0.7],
  squash: [1, 1.5], green_beans: [200, 1.4], beansprouts: [300, 0.9], pak_choi: [2, 1.2], aubergine: [1, 0.9], stir_fry_veg: [320, 1.6],
  wraps: [8, 1.3], bread: [20, 1.4], burger_buns: [4, 1.0], naan: [2, 1.1], pitta: [6, 0.9], baguette: [1, 1.0], pizza_bases: [2, 1.5],
  eggs: [6, 2.0], flour: [1500, 1.2], honey: [340, 2.8], sugar: [1000, 1.4], oat_drink: [1000, 1.5],
  spaghetti: [500, 1.1], penne: [500, 1.1], macaroni: [500, 1.1], lasagne_sheets: [250, 1.3], egg_noodles: [250, 1.2], rice_noodles: [250, 1.3],
  rice: [1000, 2.0], risotto_rice: [500, 2.2], couscous: [500, 1.5], lentils: [500, 1.8],
  stock_chicken: [8, 1.0], stock_beef: [8, 1.0], stock_veg: [8, 1.0], gravy: [200, 1.8], fajita_mix: [1, 1.0], taco_mix: [1, 1.0], taco_shells: [12, 1.8],
  tikka_sauce: [450, 2.2], curry_paste: [190, 1.9], coconut_milk: [400, 1.2], soy_sauce: [150, 1.3], teriyaki: [250, 1.6], fish_sauce: [150, 1.6],
  pesto: [190, 1.8], salsa: [300, 1.5],
  oregano: [25, 1.3], mixed_herbs: [25, 1.3], paprika: [25, 1.3], cumin: [25, 1.3], chilli_powder: [25, 1.3], curry_powder: [25, 1.3],
  garam_masala: [25, 1.3], turmeric: [25, 1.3], cinnamon: [25, 1.3], chilli_flakes: [25, 1.3],
  chopped_tomatoes: [400, 0.75], passata: [500, 1.0], tomato_puree: [200, 0.95], kidney_beans: [400, 0.85], black_beans: [400, 1.0],
  chickpeas: [400, 0.85], baked_beans: [415, 0.65], tuna: [145, 1.6], sweetcorn: [198, 0.7], mayo: [400, 1.6], ketchup: [460, 1.5],
  mustard: [30, 1.2], worcestershire: [150, 1.4], caesar_dressing: [250, 1.7],
  oats: [1000, 1.6], granola: [500, 2.5], chia: [150, 2.2], peanuts: [200, 1.4], tortilla_chips: [200, 1.3],
  peas: [900, 1.6], frozen_berries: [500, 2.8], oven_chips: [1000, 1.8], fish_fingers: [10, 2.4],
};

/** Price of ONE unit (1 g, 1 ml, 1 item, 1 clove, 1 tsp) of a catalogue item, or null if unknown. */
export function unitCost(id) {
  const p = PRICES[id];
  return p ? p[1] / p[0] : null;
}
