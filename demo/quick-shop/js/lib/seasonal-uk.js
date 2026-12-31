/**
 * What's in season in the UK, month by month. EDIT ME: this is a plain data file, read by the Seasonal filter and the
 * "In season" tag on Fresh Picks, and by the server when it picks seasonal recipe collections.
 *
 * Source: compiled from the UK seasonal calendars that Kitchen Shelf (kitchen-shelf.example/seasonal-calendar) and
 * Eat the Seasons (eattheseasons.co.uk) publish, from general knowledge rather than a live copy (those sites can't be
 * reached from where this was built). It lists UK-grown produce at its natural best, including stored crops
 * (apples, potatoes) in their usual months; imported produce is left out. Edges between months are approximate.
 *
 * Names are what a recipe would say ("butternut squash", "purple sprouting broccoli"); ALIASES map other wordings.
 */
export const SEASONAL_UK = {
  1: ['apples', 'pears', 'beetroot', 'brussels sprouts', 'cabbage', 'red cabbage', 'savoy cabbage', 'cauliflower', 'celeriac', 'chicory', 'jerusalem artichokes', 'kale', 'leeks', 'parsnips', 'swede', 'turnips', 'forced rhubarb'],
  2: ['apples', 'pears', 'beetroot', 'brussels sprouts', 'cabbage', 'red cabbage', 'savoy cabbage', 'cauliflower', 'celeriac', 'chicory', 'jerusalem artichokes', 'kale', 'leeks', 'parsnips', 'swede', 'turnips', 'forced rhubarb', 'purple sprouting broccoli'],
  3: ['cauliflower', 'chicory', 'kale', 'leeks', 'purple sprouting broccoli', 'rhubarb', 'spring greens', 'spring onions', 'wild garlic', 'radishes', 'cabbage', 'parsnips'],
  4: ['asparagus', 'jersey royals', 'new potatoes', 'purple sprouting broccoli', 'radishes', 'rhubarb', 'rocket', 'spinach', 'spring greens', 'spring onions', 'watercress', 'wild garlic', 'cauliflower', 'lettuce'],
  5: ['asparagus', 'broad beans', 'jersey royals', 'new potatoes', 'lettuce', 'radishes', 'rhubarb', 'rocket', 'samphire', 'spinach', 'spring greens', 'spring onions', 'watercress', 'cucumber', 'peas', 'strawberries'],
  6: ['asparagus', 'broad beans', 'beetroot', 'broccoli', 'cauliflower', 'courgettes', 'cucumber', 'lettuce', 'new potatoes', 'peas', 'radishes', 'rocket', 'spinach', 'spring onions', 'strawberries', 'cherries', 'gooseberries', 'tomatoes', 'samphire', 'watercress'],
  7: ['aubergines', 'beetroot', 'blueberries', 'broad beans', 'broccoli', 'cauliflower', 'cherries', 'courgettes', 'cucumber', 'fennel', 'french beans', 'lettuce', 'new potatoes', 'peas', 'peppers', 'radishes', 'raspberries', 'runner beans', 'spinach', 'spring onions', 'strawberries', 'tomatoes', 'chard', 'samphire'],
  8: ['aubergines', 'beetroot', 'blackberries', 'blueberries', 'broccoli', 'cauliflower', 'courgettes', 'cucumber', 'fennel', 'french beans', 'leeks', 'lettuce', 'marrow', 'peas', 'peppers', 'plums', 'raspberries', 'runner beans', 'spinach', 'sweetcorn', 'tomatoes', 'chard', 'damsons'],
  9: ['apples', 'aubergines', 'beetroot', 'blackberries', 'broccoli', 'butternut squash', 'cabbage', 'cauliflower', 'celery', 'courgettes', 'cucumber', 'fennel', 'kale', 'leeks', 'lettuce', 'marrow', 'pears', 'peppers', 'plums', 'runner beans', 'spinach', 'sweetcorn', 'tomatoes', 'chard', 'wild mushrooms', 'pumpkin', 'squash'],
  10: ['apples', 'beetroot', 'broccoli', 'brussels sprouts', 'butternut squash', 'cabbage', 'red cabbage', 'cauliflower', 'celeriac', 'celery', 'chestnuts', 'kale', 'leeks', 'parsnips', 'pears', 'pumpkin', 'squash', 'swede', 'turnips', 'chard', 'wild mushrooms', 'quince'],
  11: ['apples', 'beetroot', 'brussels sprouts', 'butternut squash', 'cabbage', 'red cabbage', 'savoy cabbage', 'cauliflower', 'celeriac', 'celery', 'chestnuts', 'cranberries', 'jerusalem artichokes', 'kale', 'leeks', 'parsnips', 'pears', 'pumpkin', 'squash', 'swede', 'turnips', 'quince'],
  12: ['apples', 'beetroot', 'brussels sprouts', 'cabbage', 'red cabbage', 'savoy cabbage', 'cauliflower', 'celeriac', 'chestnuts', 'cranberries', 'jerusalem artichokes', 'kale', 'leeks', 'parsnips', 'pears', 'swede', 'turnips', 'forced rhubarb'],
};

/** Other ways recipes write the same produce → the name used above. */
export const ALIASES = {
  sprouts: 'brussels sprouts', 'brussel sprouts': 'brussels sprouts', 'cavolo nero': 'kale', 'tenderstem broccoli': 'broccoli', 'tenderstem': 'broccoli',
  courgette: 'courgettes', zucchini: 'courgettes', aubergine: 'aubergines', eggplant: 'aubergines', pepper: 'peppers', 'red pepper': 'peppers', 'yellow pepper': 'peppers', 'green pepper': 'peppers',
  'green beans': 'french beans', 'fine beans': 'french beans', 'cherry tomatoes': 'tomatoes', 'vine tomatoes': 'tomatoes', 'plum tomatoes': 'tomatoes', tomato: 'tomatoes',
  'swiss chard': 'chard', 'rainbow chard': 'chard', 'butternut': 'butternut squash', 'jersey royal potatoes': 'jersey royals', 'baby new potatoes': 'new potatoes',
  'savoy': 'savoy cabbage', 'spring cabbage': 'spring greens', 'swede/turnip': 'swede', 'mushrooms (wild)': 'wild mushrooms', 'girolles': 'wild mushrooms', 'ceps': 'wild mushrooms',
  'jerusalem artichoke': 'jerusalem artichokes', 'corn on the cob': 'sweetcorn', 'corn cobs': 'sweetcorn', 'radish': 'radishes', 'leek': 'leeks', 'parsnip': 'parsnips',
  'beet': 'beetroot', 'apple': 'apples', 'pear': 'pears', 'plum': 'plums', 'turnip': 'turnips', 'pumpkins': 'pumpkin',
};

/**
 * Produce that's in the shops all year (or always in the cupboard): never what makes a dish "seasonal", so it doesn't
 * count either way. Fresh produce only: tinned, frozen and dried forms are ignored anyway.
 */
export const ALWAYS_AVAILABLE = ['onions', 'onion', 'red onion', 'shallots', 'garlic', 'ginger', 'lemon', 'lemons', 'lime', 'limes', 'chilli', 'chillies', 'potatoes', 'potato',
  'carrots', 'carrot', 'mushrooms', 'mushroom', 'parsley', 'coriander', 'basil', 'mint', 'thyme', 'rosemary', 'sage', 'dill', 'chives', 'avocado', 'bananas', 'oranges'];
