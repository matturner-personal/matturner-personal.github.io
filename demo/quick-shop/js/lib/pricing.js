/**
 * Client side of pricing: price book first, then the server's price module.
 * The server rate-limits and caches; here we just go one item at a time.
 */
import { getPrice, getSettings, getActiveRetailer } from './repo.js';
import { api } from './api.js';
import { recordLocal } from './diag.js';
import { priceFromProduct, looksLikeMatch } from './loyal.js';
import { retailerOf } from './retailers.js';

/** A store's products for a search term (the active store unless one is given). */
export async function searchProducts(term, limit = 8, retailer = null) {
  const store = retailer || (await getActiveRetailer()).id;
  const res = await api(`/api/price?q=${encodeURIComponent(term)}&limit=${limit}&store=${encodeURIComponent(store)}`);
  if (!res.ok) throw new Error(`Price lookup failed (${res.status})`);
  const data = await res.json();
  // Remember the last real request to the store (not cache hits) for Diagnostics.
  if (data.diag && !data.diag.cached && data.diag.kind !== 'paused' && data.diag.kind !== 'manual') recordLocal('price', data.diag);
  return data;
}

export { looksLikeMatch, priceFromProduct };

/**
 * Fill in prices for items that don't have one yet.
 * @param {object[]} items  mutated in place
 * @param {() => void} onUpdate called after each item changes
 */
export async function priceItems(items, onUpdate, { retailer = null } = {}) {
  const { priceLookup } = await getSettings();
  const store = retailer || (await getActiveRetailer()).id;
  // Anything priced at another store is priced again here (each store has its own prices and price book).
  const todo = items.filter((i) => !i.price || i.price.status === 'pending' || (i.price.retailer || 'orchard') !== store);
  // Price book hits are instant; do them first so the total fills in quickly.
  for (const item of todo) {
    const saved = await getPrice(item.searchTerm || item.name, store);
    if (saved) item.price = { amount: saved.price, source: 'pricebook', retailer: store, productName: saved.productName, ...(saved.link ? { link: saved.link } : {}) };
    else item.price = { status: 'pending', retailer: store };
  }
  onUpdate();
  for (const item of todo) {
    if (item.price.status !== 'pending') continue;
    if (!priceLookup || !navigator.onLine || retailerOf(store).prices === false) { item.price = { status: 'failed', retailer: store }; continue; }
    try {
      const { ok, results, checkedAt } = await searchProducts(item.searchTerm || item.name, 1, store);
      item.price = ok && results[0] ? priceFromProduct({ ...results[0], checkedAt }, item.searchTerm || item.name) : { status: 'failed', retailer: store };
    } catch {
      item.price = { status: 'failed', retailer: store };
    }
    onUpdate();
  }
  onUpdate();
}
