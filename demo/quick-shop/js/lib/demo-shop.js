/**
 * Everything the real app asks its server for, answered with made-up shops, prices and offers.
 * Prices are worked out from the product's name, so the same thing always costs the same.
 */
import { CATALOGUE } from './recipe-book.js';
import { RETAILERS, retailerOf } from './retailers.js';
import { KITCHEN, asResult, creditOf, imageOf, pageOf } from './kitchen.js';

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };
const words = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2).map((w) => w.replace(/(es|s)$/, ''));
const penny = (n) => Math.max(0.35, Math.round(n * 20) / 20);

// what a middling pack costs, in pounds; anything else gets a price from its aisle
const COST = {
  chicken_breast: 4.6, chicken_thigh: 3.4, chicken_whole: 5.5, beef_mince: 3.6, lamb_mince: 5.2, diced_beef: 4.8, steak: 8.5, sausages: 2.75, bacon: 2.6, salmon: 5.25, cod: 4.75, fish_pie_mix: 4.5, prawns: 3.4,
  milk: 1.45, butter: 2.2, cheddar: 3.1, mozzarella: 0.95, parmesan: 2.7, feta: 1.9, halloumi: 2.6, yoghurt: 1.35, soured_cream: 1.1, double_cream: 1.25, eggs: 2.3, onion: 0.2, red_onion: 0.25, garlic: 0.35, carrot: 0.12,
  peppers: 1.6, broccoli: 0.85, lemon: 0.35, lime: 0.3, avocado: 0.9, spinach: 1.25, potatoes: 1.6, mushrooms: 1.2, bananas: 0.18, banana: 0.18, blueberries: 1.9, spaghetti: 0.85, penne: 0.85, rice: 1.9, chopped_tomatoes: 0.55, chickpeas: 0.6, oats: 1.3,
};
const AISLE = { chilled: 2.6, produce: 1.1, bakery: 1.4, 'baking-eggs': 1.7, 'world-foods': 1.5, tins: 0.85, cereal: 2.1, frozen: 2.2, drinks: 1.8, cleaning: 2.4 };
const LEVEL = { orchard: 1, corner: 1.14, basket: 0.87 };

/** The catalogue line that fits a search term best. */
function find(term) {
  const q = words(term); let best = null, top = 0;
  for (const c of CATALOGUE) for (const n of [c.term, c.name, ...(c.aliases || [])]) {
    const w = words(n), hit = q.filter((x) => w.includes(x)).length, s = hit / Math.max(q.length, w.length);
    if (hit && s > top) { top = s; best = c; }
  }
  return top >= 0.34 ? best : null;
}

function product(term, store) {
  const r = retailerOf(store), c = find(term), key = c?.id || term, h = hash(`${key}|${store}`), pack = c?.packs ? c.packs[Math.min(1, c.packs.length - 1)] : null;
  if (store === 'basket' && hash(key) % 13 === 4) return null; // the cheap shop never has everything
  const plain = term.charAt(0).toUpperCase() + term.slice(1), covers = c && words(term).every((w) => words(c.name).includes(w)), name = !c || (!covers && store !== 'basket') ? plain : c.name, size = pack ? pack[1].replace(/^\D*?\(?~?(\d.*?)\)?$/, '$1').replace(/^(\d+)$/, 'pack of $1') : 'each';
  const shelf = penny((COST[key] ?? (AISLE[c?.cat] ?? 1.8) * (0.7 + (hash(key) % 70) / 100)) * LEVEL[r.id] * (0.97 + (h % 7) / 100)), kind = r.loyalty && h % 5 < 2 ? 'member' : h % 11 === 3 ? 'cut' : h % 17 === 6 && shelf < 3 ? 'multi' : null;
  const until = new Date(Date.now() + (3 + (h % 9)) * 864e5).toISOString().slice(0, 10), now = penny(shelf * (0.68 + (h % 14) / 100));
  const p = {
    id: `${r.id}-${key}`, name: `${r.name} ${name}${pack && size !== 'each' ? `, ${size}` : ''}`, brand: r.name, packSize: size, regularPrice: shelf, unitPrice: null, unitPriceText: '', promotion: null, image: '', allergens: null, url: null, link: null,
    retrievedAt: new Date().toISOString(), retailer: r.id, available: true, price: shelf, dealPrice: null, member: false, memberPrice: null, scheme: r.loyalty?.scheme || null, promoText: null, promoEnds: null, multibuy: null, isDeal: Boolean(kind),
  };
  if (kind === 'member') Object.assign(p, { member: true, loyal: true, memberPrice: now, loyalPrice: now, dealPrice: now, promoText: `${p.scheme} price`, promoEnds: until, promotion: { type: 'member_price', requiresLoyaltyCard: true, offerPrice: now } });
  if (kind === 'cut') Object.assign(p, { price: now, dealPrice: now, promoText: 'Price cut', promoEnds: until, promotion: { type: 'price_cut', offerPrice: now, wasPrice: shelf } });
  if (kind === 'multi') Object.assign(p, { multibuy: { qty: 2, total: penny(shelf * 1.6), member: false }, promoText: '2 for less', promoEnds: until, promotion: { type: 'multibuy' } });
  return p;
}

const deal = (term, p) => ({ ...p, term, kind: p.promotion?.type, saving: p.dealPrice != null ? Math.round((p.regularPrice - p.dealPrice) * 100) / 100 : null });

/** The recipe that shares the most words with a meal's name. */
function similar(name, min = 0.5) {
  const q = words(name);
  return KITCHEN.map((r) => ({ r, s: q.length ? q.filter((w) => words(r.title).includes(w)).length / q.length : 0 })).filter((x) => x.s >= min).sort((a, b) => b.s - a.s).map((x) => x.r);
}
// the recipe book's own meals that look like a Kitchen Shelf dish; the rest show their first letter
const LOOKS = {
  'chicken-fajitas': ['chicken fajitas'], 'veggie-chilli': ['veggie chilli', 'chilli con carne'], 'spaghetti-bolognese': ['spaghetti bolognese'], 'salmon-green-rice': ['salmon with rice and broccoli', 'teriyaki salmon'],
  'overnight-oats': ['overnight oats', 'porridge', 'yoghurt and granola'], 'chickpea-coconut-curry': ['chicken curry', 'lentil dahl'], 'tomato-lentil-soup': ['tomato soup'], 'fish-pie': ['fish pie'], 'homemade-pizza': ['homemade pizza'],
  'stir-fry-noodles': ['prawn stir fry', 'pad thai'], 'roast-chicken': ['roast chicken dinner'], 'mushroom-risotto': ['mushroom risotto'], pancakes: ['pancakes'],
};
const picture = (name) => Object.keys(LOOKS).find((slug) => LOOKS[slug].includes(String(name).toLowerCase())) || null;

export async function answer(url, opts) {
  const q = url.searchParams, store = retailerOf(q.get('store')).id, at = new Date().toISOString(), sent = typeof opts.body === 'string' ? JSON.parse(opts.body) : {};
  switch (url.pathname) {
    case '/api/price': {
      const p = product(q.get('q') || '', store);
      return { body: { ok: Boolean(p), results: p ? [p] : [], checkedAt: at, store, scheme: retailerOf(store).loyalty?.scheme || null } };
    }
    case '/api/deals': {
      const terms = (q.get('terms') || '').split(',').filter(Boolean), deals = terms.map((t) => [t, product(t, store)]).filter(([, p]) => p?.isDeal).map(([t, p]) => deal(t, p));
      return { wait: 200, body: { ok: true, deals, terms: terms.map((term) => ({ term, ok: true })), complete: true, refreshing: false, checkedAt: at, store, storeName: retailerOf(store).name, scheme: retailerOf(store).loyalty?.scheme || null } };
    }
    case '/api/pool': return { body: { version: 'demo-1', updatedAt: at, size: KITCHEN.length, recipes: KITCHEN.map(asResult), refreshing: false, sources: [{ id: 'kitchen', name: 'Kitchen Shelf', count: KITCHEN.length, ok: true }] } };
    case '/api/recipe/search': { const hits = similar(q.get('q')); return hits.length ? { wait: 500, body: { ok: true, results: hits.map(asResult) } } : { wait: 300, body: { ok: false, error: 'Not on Kitchen Shelf' } }; }
    case '/api/recipe': { const r = KITCHEN.find((x) => pageOf(x.slug) === q.get('url')); return { wait: 400, body: r ? { ok: true, ...asResult(r) } : { ok: false, error: 'This demo can only read recipes from Kitchen Shelf.' } }; }
    case '/api/recipe-images': return { body: { results: (sent.items || []).map(({ name }) => { const slug = picture(name); return { name, image: slug ? imageOf(slug) : null, source: slug ? creditOf(slug).source : null, page: slug ? creditOf(slug).page : null, kind: slug ? 'lookup' : 'none', at }; }) } };
    case '/api/stores': return { body: { manual: false, stores: RETAILERS.map((r) => ({ id: r.id, name: r.name, status: 'supported', capabilities: { hasPrices: true, hasPromotions: true, hasLoyaltyPrices: Boolean(r.loyalty) } })) } };
    default: return { body: { ok: true } };
  }
}
