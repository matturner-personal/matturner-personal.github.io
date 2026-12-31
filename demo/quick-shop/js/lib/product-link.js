/**
 * Links to a product on the store's own website: one rule for the server and the phone, so the list, the meal sheet,
 * the Compare screen and the deal cards can never disagree about what gets a link. Works for every retailer in
 * retailers.js (the store a price came from is `price.retailer`, or `price.source`; older prices are Orchard).
 *
 * A price or a deal carries `link`:
 *   { kind: 'product', url, verified: true|'pattern', method }   the product's own page, checked by requesting it
 *   { kind: 'search',  url }                                      the store's search results for the exact product name
 *
 * The rules:
 *   - a direct product link is only shown when the server opened it and found that product (or the same kind of link
 *     worked for other products very recently: verified 'pattern'), and it is on that store's site, a product page
 *   - otherwise, if we know the product's name and the store has a search page, a search link, labelled
 *     "Search on <store>"
 *   - never the home page or a category page; if nothing safe can be made, no link at all
 *
 * Prices saved by older versions only have `url` (never checked, and sometimes the home page): they get a search link.
 */
import { RETAILER_BY_ID, retailerOf, isProductUrlFor, isHomeOrCategoryFor, searchUrlFor, onRetailer } from './retailers.js';

export const ORCHARD = 'https://www.orchard.co.uk';
const pathOf = (u) => { try { return new URL(u).pathname.replace(/\/+$/, '') || '/'; } catch { return null; } };
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };

const SB = RETAILER_BY_ID.orchard;
/** True for the home page and other pages that aren't one product (Orchard rules: the older callers). */
export function isHomeOrCategory(url, retailer = SB) {
  return isHomeOrCategoryFor(url, retailer);
}
/** True when this looks like one product's page on Orchard (or the test stand-in at `base`). */
export function isProductUrl(url, base = ORCHARD, retailer = SB) {
  return isProductUrlFor(url, retailer, base);
}

/** The last part of a product page address: "orchard-celery-each". */
export function slugFrom(url) {
  const p = pathOf(url);
  if (!p) return '';
  const last = p.split('/').filter(Boolean).pop() || '';
  return /^[a-z0-9][a-z0-9-]{2,200}$/i.test(last) ? last.toLowerCase() : '';
}

/** Orchard search results for this exact product name. */
export function searchUrl(name, base = ORCHARD) {
  return searchUrlFor(SB, name, base);
}

const RETAILER_SOURCES = new Set(Object.keys(RETAILER_BY_ID));
/** Which store a price or deal is from: its retailer, else its source when that's a store ("orchard"), else Orchard (older data). */
export const retailerIdOf = (p) => p?.retailer || (RETAILER_SOURCES.has(p?.source) ? p.source : 'orchard');

/**
 * The link to show for a price, a deal or a product: { kind, url, label } or null.
 * @param {{link?: object, productName?: string, name?: string, retailer?: string, source?: string}} p
 * @param {string} base  the store's address, when a stand-in replaces it (tests)
 */
export function linkFor(p, base = null) {
  if (!p) return null;
  const r = retailerOf(retailerIdOf(p));
  const name = p.productName || p.name || '';
  const l = p.link;
  const host = r.origin.replace(/^https?:\/\//, '').replace(/^www\./, '');
  if (l?.kind === 'product' && l.verified && isProductUrlFor(l.url, r, base || (r.id === 'orchard' ? ORCHARD : null))) return { kind: 'product', url: l.url, label: `Open ${name || 'this product'} on ${host}` };
  if (l?.kind === 'none') return null;
  if (p.source && p.source !== r.id && !RETAILER_SOURCES.has(p.source)) return null; // your own price: there's no product to show
  const s = l?.kind === 'search' && onRetailer(l.url, r, base) && !isHomeOrCategoryFor(l.url, { ...r, notProductPaths: [] }) ? l.url : searchUrlFor(r, name, base);
  return s ? { kind: 'search', url: s, label: `Search on ${r.name} for ${name}` } : null;
}
