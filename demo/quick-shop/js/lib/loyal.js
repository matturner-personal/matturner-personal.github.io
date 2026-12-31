/**
 * Prices as the app keeps them, and what a loyalty card changes (Orchard Card at Orchard, Corner Points at Corner & Co: the
 * "member price").
 *
 * A price on a list item or an ingredient row looks like:
 *   { amount,            what one pack costs without the store's card (the price everyone pays today)
 *     loyalPrice?,      what one pack costs with the store's card, when that is lower (the field kept its first name:
 *                        it's the member price whatever the scheme; `memberPrice` is the same number)
 *     scheme?,           'Orchard Card' | 'Corner Points'
 *     retailer?,         the store it came from ('orchard', 'corner'…)
 *     wasPrice?,         the old price, struck through, for an ordinary price cut (not Orchard Card)
 *     multibuy?,         { qty, total, loyal } for "3 for £10 (with Orchard Card)"
 *     promoText?, promoEnds?, productName, packSize, unitPriceText, link?, checkedAt?, suspect?, allergens? }
 *
 * When a response doesn't
 * give a "was" price, no saving is claimed.
 *
 * Pure functions: used by the list, the shop, the meal sheet, the deal cards and the Node test script.
 */
import { keyOf } from './format.js';
import { RETAILER_BY_ID } from './retailers.js';

const STORE_SOURCES = new Set(Object.keys(RETAILER_BY_ID));
/** The loyalty scheme a price or deal belongs to: its own, else Orchard Card for older (Orchard) data. */
export const schemeOf = (p) => p?.scheme || ((p?.retailer && p.retailer !== 'orchard') ? null : 'Orchard Card');
/** Is this price from a store (not your own)? */
export const isStorePrice = (p) => STORE_SOURCES.has(p?.source) || Boolean(p?.retailer && p?.source !== 'manual' && p?.source !== 'pricebook');

/** Rough sanity check: does the product name share a word with the search term? */
export function looksLikeMatch(term, productName) {
  const words = keyOf(term).split(' ').filter((w) => w.length > 2);
  const name = keyOf(productName);
  return !words.length || words.some((w) => name.includes(w.replace(/s$/, '')));
}

const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);

/** A product (from /api/price or a deal) → the price kept on an item or a row. */
export function priceFromProduct(p, term = '') {
  const shelf = num(p.price);
  const deal = num(p.dealPrice);
  const was = num(p.regularPrice);
  const mb = p.multibuy && p.multibuy.qty >= 2 && !p.multibuy.free && num(p.multibuy.total) != null
    ? { qty: Number(p.multibuy.qty), total: num(p.multibuy.total), loyal: Boolean(p.multibuy.member ?? p.member ?? p.loyal) } : null;
  const member = Boolean(p.member ?? p.loyal);
  const retailer = p.retailer || 'orchard';
  const out = {
    amount: shelf,
    source: retailer,
    retailer,
    scheme: p.scheme || (retailer === 'orchard' ? 'Orchard Card' : RETAILER_BY_ID[retailer]?.loyalty?.scheme || null),
    productId: p.id,
    productName: p.name,
    unitPriceText: p.unitPriceText,
    packSize: p.packSize,
    suspect: !looksLikeMatch(term || p.term || '', p.name),
  };
  if (p.link) out.link = p.link; // { kind: 'product'|'search'|'none', url, verified } — see product-link.js
  if (p.checkedAt) out.checkedAt = p.checkedAt;
  if (p.allergens && (p.allergens.contains?.length || p.allergens.may?.length)) out.allergens = p.allergens;
  if (p.promoText) out.promoText = p.promoText;
  if (p.promoEnds) out.promoEnds = p.promoEnds;
  if (mb) {
    out.multibuy = mb;
    if (was != null && was > shelf) out.wasPrice = was;
  } else if (deal != null) {
    if (member) {
      // The regular price is the "was" price if we were given one, otherwise the shelf price.
      out.amount = was != null && was > deal ? was : Math.max(shelf ?? deal, deal);
      out.loyalPrice = deal; // even when the response gave no "was" price, so there's no saving to claim, but it IS a member price
      out.memberPrice = deal;
    } else {
      out.amount = deal; // an ordinary price cut: everyone pays it
      if (was != null && was > deal) out.wasPrice = was;
    }
  }
  return out;
}

/** Is there a Orchard Card price on this (whether or not we know what it saves)? */
export const isLoyalPriced = (price) => Boolean(price) && (Number.isFinite(price.loyalPrice) || Boolean(price.multibuy?.loyal));

/**
 * What an item costs, as regular price, with Orchard Card, and the saving. Whole packs; multi-buys count only
 * when you have enough packs. `null` when there's no price yet.
 */
export function lineCosts(item) {
  const p = item?.price;
  if (!Number.isFinite(p?.amount)) return null;
  const packs = Math.max(1, Number(item.packs) || 1);
  const mb = p.multibuy;
  const withMulti = (unit) => (mb ? Math.floor(packs / mb.qty) * mb.total + (packs % mb.qty) * unit : packs * unit);
  const pence = (n) => Math.round(n * 100) / 100;
  const regular = pence(mb && !mb.loyal ? withMulti(p.amount) : packs * p.amount);
  let loyal = regular;
  if (mb && mb.loyal) loyal = pence(withMulti(p.amount));
  else if (Number.isFinite(p.loyalPrice) && p.loyalPrice < p.amount) loyal = pence(packs * p.loyalPrice);
  loyal = Math.min(loyal, regular);
  const saving = pence(regular - loyal);
  return { regular, loyal, saving, hasLoyal: saving > 0.004, packs };
}

/** Per-pack saving wording basis for one price: { loyal: n, other: n } on a single pack. */
export function packSavings(price) {
  if (!price || !Number.isFinite(price.amount)) return { loyal: 0, other: 0 };
  const loyal = Number.isFinite(price.loyalPrice) && price.loyalPrice < price.amount ? price.amount - price.loyalPrice : 0;
  const other = Number.isFinite(price.wasPrice) && price.wasPrice > price.amount ? price.wasPrice - price.amount : 0;
  return { loyal: Math.round(loyal * 100) / 100, other: Math.round(other * 100) / 100 };
}

/** Totals for a list: regular, with Orchard Card, what you save, and how fresh the prices are. */
export function priceTotals(items) {
  let regular = 0; let loyal = 0; let loyalItems = 0; let priced = 0;
  let oldest = null;
  for (const i of items) {
    const c = lineCosts(i);
    if (!c) continue;
    priced++;
    regular += c.regular;
    loyal += c.loyal;
    if (c.hasLoyal) loyalItems++;
    const at = STORE_SOURCES.has(i.price?.source) && i.price.checkedAt ? Date.parse(i.price.checkedAt) : NaN;
    if (Number.isFinite(at) && (oldest == null || at < oldest)) oldest = at;
  }
  const saving = Math.round((regular - loyal) * 100) / 100;
  return { regular, loyal, saving, loyalItems, priced, checkedAt: oldest == null ? null : new Date(oldest).toISOString() };
}

const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/London' });
const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' });
const SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' });

/** "today 14:32", "yesterday 09:10", "12 Nov": when prices were checked, in UK time. */
export function checkedLabel(iso, now = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const day = DAY.format(t);
  if (day === DAY.format(now)) return `today ${TIME.format(t)}`;
  if (day === DAY.format(now - 86_400_000)) return `yesterday ${TIME.format(t)}`;
  return SHORT.format(t);
}
