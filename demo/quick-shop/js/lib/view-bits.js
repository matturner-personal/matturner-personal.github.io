/**
 * Small pieces of HTML shared by the list, the meal sheet, the Plan rows and the deal cards, so a member
 * price, a product link or a diet tag looks the same everywhere. Strings in, strings out.
 */
import { esc } from './dom.js';
import { icon } from './icons.js';
import { money } from './format.js';
import { lineCosts, isLoyalPriced, checkedLabel, schemeOf } from './loyal.js';
import { dietLabel, conflictText } from './allergens.js';
import { linkFor, retailerIdOf } from './product-link.js';
import { retailerOf } from './retailers.js';
import { imageSrc } from './recipe-photos.js';

/** Only ever link to a web address. */
export const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');

/**
 * THE link to a matched product at its store, used by the list, the item editor, the meal sheet and the deal cards
 * (one component, so a Orchard Card price and a regular price can never be treated differently again).
 *   - the product's own page (checked by the server): a small "open" icon
 *   - otherwise a search for that exact product name, visibly labelled "Search" (spelled out in full where there's room)
 *   - nothing when there's no product, or no safe link
 * @param {object} p      a price (productName, link) or a deal/product (name, link)
 * @param {{full?: boolean}} opts  full = a text link ("Open on Corner & Co" / "Search on Corner & Co") instead of the icon
 */
export function productLinkHtml(p, { full = false } = {}) {
  const l = linkFor(p);
  if (!l) return '';
  const store = retailerOf(retailerIdOf(p));
  const host = store.origin.replace(/^https?:\/\/(www\.)?/, '');
  const attrs = `href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" data-link-kind="${l.kind}"`;
  if (full) {
    return l.kind === 'product'
      ? `<a class="product-link" ${attrs} aria-label="${esc(l.label)}">Open on ${esc(store.name)} ${icon('external', 14)}</a>`
      : `<a class="product-link is-search" ${attrs} aria-label="${esc(l.label)}">${icon('search', 14)} Search on ${esc(store.name)}</a>`;
  }
  return l.kind === 'product'
    ? `<a class="link-icon" ${attrs} aria-label="${esc(l.label)}" title="Open on ${esc(host)}">${icon('external', 16)}</a>`
    : `<a class="link-icon is-search" ${attrs} aria-label="${esc(l.label)}" title="Search on ${esc(store.name)} (not a direct product link)">${icon('search', 14)}<span class="link-cap">Search</span></a>`;
}

/**
 * The price on a row: the member price first (Orchard Card, Corner Points…), in the accent colour, with "was" struck through and the saving.
 * @param {{price: object, packs?: number}} item
 */
export function priceBlock(item) {
  const p = item?.price;
  if (!Number.isFinite(p?.amount)) return '';
  const c = lineCosts(item);
  const badge = c.packs > 1 ? `<span class="packs-badge">×${c.packs}</span>` : '';
  if (isLoyalPriced(p)) {
    const scheme = schemeOf(p) || 'Member';
    if (p.multibuy?.loyal && !(Number.isFinite(p.loyalPrice) && p.loyalPrice < p.amount)) {
      const lead = c.hasLoyal ? `${scheme} ${money(c.loyal)}` : `${p.multibuy.qty} for ${money(p.multibuy.total)} with ${scheme}`;
      const sub = c.hasLoyal ? `<s>was ${money(c.regular)}</s> · <span class="save">Save ${money(c.saving)}</span>` : `${money(p.amount)} each`;
      return `${badge}<span class="price-stack"><span class="price loyal">${lead}</span><span class="price-sub">${sub}</span></span>`;
    }
    const sub = c.hasLoyal ? `<s>was ${money(c.regular)}</s> · <span class="save">Save ${money(c.saving)}</span>` : '';
    return `${badge}<span class="price-stack"><span class="price loyal">${esc(scheme)} ${money(c.loyal)}</span>${sub ? `<span class="price-sub">${sub}</span>` : ''}</span>`;
  }
  if (Number.isFinite(p.wasPrice) && p.wasPrice > p.amount) {
    return `${badge}<span class="price-stack"><span class="price">${money(c.regular)}</span><span class="price-sub"><s>was ${money(p.wasPrice * c.packs)}</s> · <span class="save">Save ${money((p.wasPrice - p.amount) * c.packs)}</span></span></span>`;
  }
  return `${badge}<span class="price">${money(c.regular)}</span>`;
}

/** "Prices checked today 14:32" (nothing when we don't know). */
export function checkedNote(iso) {
  const l = checkedLabel(iso);
  return l ? `Prices checked ${l}` : '';
}

/** Small quiet tags: Vegetarian, Gluten-free… (ids from allergens.js). */
export function dietTagsHtml(tags, { max = 4 } = {}) {
  const list = tags || [];
  const shown = list.slice(0, max).map((t) => `<span class="diet-tag">${esc(dietLabel(t))}</span>`);
  if (list.length > max) shown.push(`<span class="diet-tag" title="${esc(list.slice(max).map(dietLabel).join(', '))}">+${list.length - max}</span>`);
  return shown.join('');
}

/** Warning tags for what doesn't suit the household: "Contains milk", "Not vegetarian". */
export function conflictTagsHtml(conflicts, { max = 3 } = {}) {
  const list = conflicts || [];
  const shown = list.slice(0, max).map((c) => `<span class="diet-tag warn">${icon('warning', 12)}${esc(conflictText(c))}</span>`);
  if (list.length > max) shown.push(`<span class="diet-tag warn">+${list.length - max}</span>`);
  return shown.join('');
}

/**
 * A meal with no ingredients yet can't be checked against the household's diet and allergens: say so, rather than
 * show nothing (which reads as "fine").
 */
export function notCheckedTagHtml(prefs) {
  return (prefs?.needs?.length || prefs?.avoid?.length) ? `<span class="diet-tag warn">${icon('warning', 12)}Not checked for your diet</span>` : '';
}

/** "30 min" / "1 hr 5 min". */
export function minutesText(m) {
  const n = Math.round(Number(m));
  if (!(n > 0)) return '';
  return n >= 60 ? `${Math.floor(n / 60)} hr${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`;
}

/**
 * THE photo for a recipe, everywhere (Plan rows, the recipe book, the Deals cards, the detail sheet): same corner
 * radius, fixed aspect ratio, loaded small through the server's photo cache. Behind it there is always the app's own
 * placeholder (the meal's initial on a soft tint), which is what shows if there's no photo or it fails to load.
 * @param {{src?: string, name?: string, ratio?: '1x1'|'16x9'|'4x3', width?: number, size?: number, cls?: string}} o
 */
export function photoHtml({ src = '', name = '', ratio = '1x1', width = 160, size = null, cls = '' } = {}) {
  const initial = (String(name).trim().match(/[a-z0-9]/i)?.[0] || '•').toUpperCase();
  let hue = 0;
  for (const c of String(name)) hue = (hue * 31 + c.charCodeAt(0)) % 360;
  const url = imageSrc(safeUrl(src), width);
  const style = `${size ? `--s:${size}px;` : ''}--ph:${hue}`;
  const img = url ? `<img src="${esc(url)}" alt="" draggable="false" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `<span class="photo r-${ratio}${url ? '' : ' is-empty'} ${cls}" style="${style}" data-initial="${esc(initial)}" aria-hidden="true">${img}</span>`;
}

/** The small square photo in a row. */
export const thumbHtml = (url, { size = 48, cls = '', name = '' } = {}) => photoHtml({ src: url, name, ratio: '1x1', width: size * 3, size, cls: `thumb ${cls}` });

/** "Picture: Max Griss on Unsplash" with a link to the page the photo belongs to. */
export function photoCredit(p) {
  if (!p?.source) return '';
  const href = safeUrl(p.page);
  const what = p.kind === 'product' ? `${p.source} (product photo)` : p.source;
  return href ? `<a class="photo-credit" href="${esc(href)}" target="_blank" rel="noopener noreferrer">Picture: ${esc(what)} ${icon('external', 12)}</a>` : `<span class="photo-credit">Picture: ${esc(what)}</span>`;
}
