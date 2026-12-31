/**
 * The staples checked for deals by default. Shared by the server (which looks
 * them up) and Settings (where the list can be edited). Short, plain search
 * words, the way you'd type them into Orchard search.
 */
export const DEFAULT_STAPLES = [
  // meat and fish
  'chicken breast', 'chicken thighs', 'whole chicken', 'beef mince', 'diced beef', 'steak', 'pork', 'sausages', 'bacon', 'lamb',
  'salmon', 'cod', 'prawns',
  // dairy and eggs
  'eggs', 'milk', 'butter', 'cheddar', 'yoghurt',
  // veg and fruit
  'onions', 'peppers', 'broccoli', 'tomatoes', 'mushrooms', 'carrots', 'potatoes', 'spinach', 'avocados', 'courgettes',
  // cupboard
  'pasta', 'rice', 'chopped tomatoes', 'chickpeas', 'tortilla wraps',
];
export const MAX_STAPLES = 60;

// Products that match a staple's words without being the staple: milk chocolate, ready-meal sauces, cereal bars…
const NOT_THE_STAPLE = /chocolate|biscuit|ice cream|flavour|shake|crisps|sweets|cake|dessert|pudding|ready meal|sandwich|pizza|soup|sauce|dressing|stock|snack|cracker|krispie|cereal|flapjack|\bbar\b/i;

/** False for "Milk Chocolate Buttons" found while looking for "milk". */
export const isStapleDeal = (deal) => !NOT_THE_STAPLE.test(deal?.name || '') || NOT_THE_STAPLE.test(deal?.term || '');
