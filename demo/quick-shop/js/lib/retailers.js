/**
 * The supermarkets in this demo. All three are made up, and so is every price: see demo-shop.js.
 * One record each, shared by the store picker, the links and the walking-order templates. Colours live in store-themes.js.
 *
 *   id, name, short     "orchard", "Orchard"
 *   loyalty             { scheme: 'Orchard Card', memberLabel } or null (no member prices)
 *   template            which default walking order a new branch starts with
 */
const none = { origin: '', hosts: [], search: null, productPaths: [], notProductPaths: [] };

export const RETAILERS = [
  { id: 'orchard', name: 'Orchard', short: 'Orchard', status: 'supported', template: 'large', loyalty: { scheme: 'Orchard Card', memberLabel: 'Orchard Card price' }, ownBrand: ['orchard'], ...none },
  { id: 'corner', name: 'Corner & Co', short: 'Corner & Co', status: 'supported', template: 'small', loyalty: { scheme: 'Corner Points', memberLabel: 'Corner Points price' }, ownBrand: ['corner & co'], ...none },
  { id: 'basket', name: 'Penny Basket', short: 'Penny Basket', status: 'supported', template: 'discount', loyalty: null, ownBrand: ['penny basket'], ...none },
];

export const RETAILER_BY_ID = Object.fromEntries(RETAILERS.map((r) => [r.id, r]));
/** The retailer for an id, falling back to Orchard for data saved before stores had a retailer. */
export const retailerOf = (id) => RETAILER_BY_ID[id] || RETAILER_BY_ID.orchard;
/** A store record's retailer (older records have none: they were all Orchard). */
export const retailerOfStore = (store) => retailerOf(store?.retailer || 'orchard');
/** "Orchard Card", "Corner Points"… or null. */
export const schemeOf = (id) => retailerOf(id).loyalty?.scheme || null;

const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
const pathOf = (u) => { try { return new URL(u).pathname.replace(/\/+$/, '') || '/'; } catch { return null; } };

/** On this retailer's own site? (localhost: the stand-in shops the tests run; a real server never links to one.) */
export function onRetailer(url, retailer, base = null) {
  const h = hostOf(url);
  if (!h) return false;
  if (retailer.hosts.includes(h)) return true;
  if (base && h === hostOf(base)) return true;
  return h === 'localhost' || h === '127.0.0.1';
}
/** The home page, a department, offers…: never a product link. */
export function isHomeOrCategoryFor(url, retailer) {
  const p = pathOf(url);
  return p == null || p === '/' || retailer.notProductPaths.some((re) => re.test(p));
}
/** One product's page on this retailer's site. */
export function isProductUrlFor(url, retailer, base = null) {
  if (!/^https?:\/\//i.test(String(url || '')) || !onRetailer(url, retailer, base)) return false;
  const p = pathOf(url);
  // A stand-in serves each store under /store/<id>: compare the path below that.
  const local = p?.replace(/^\/store\/[a-z]+/, '') || p;
  return Boolean(p) && !isHomeOrCategoryFor(url, retailer) && retailer.productPaths.some((re) => re.test(local));
}
/** The retailer's own search page for an exact product name, or ''. */
export function searchUrlFor(retailer, name, base = null) {
  if (!retailer.search || !String(name || '').trim()) return '';
  return `${(base || retailer.origin).replace(/\/$/, '')}${retailer.search(name)}`;
}
