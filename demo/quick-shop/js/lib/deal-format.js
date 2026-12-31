/** How a deal reads on a card: "Chicken thighs — Orchard Card £3.25, was £4.50". Pure, UK wording. */

export const pounds = (n) => `£${Number(n).toFixed(2)}`;
/** "£5" for whole pounds ("3 for £5"), "£3.25" otherwise. */
export const poundsShort = (n) => (Number.isInteger(Number(n)) ? `£${Number(n)}` : pounds(n));

const capitalise = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);

const member = (d) => Boolean(d.member ?? d.loyal);
const scheme = (d) => d.scheme || 'Orchard Card';
/** "Orchard Card £3.25, was £4.50" · "Corner Points £2.50, was £3.20" · "3 for £5 with Orchard Card" · "Buy one get one free" */
export function dealPhrase(d) {
  if (d.multibuy && !d.multibuy.free && d.multibuy.total != null) return `${d.multibuy.qty} for ${poundsShort(d.multibuy.total)}${member(d) ? ` with ${scheme(d)}` : ''}`;
  if (d.multibuy?.free) return d.promoText || 'Buy one get one free';
  if (d.dealPrice != null) return `${member(d) ? `${scheme(d)} ` : ''}${pounds(d.dealPrice)}${d.regularPrice != null ? `, was ${pounds(d.regularPrice)}` : ''}`;
  return d.promoText || 'On offer';
}

/** The staple it was found under, in plain words ("Chicken thighs"). */
export const dealLabel = (d) => capitalise(d.term || d.name);

/** "Chicken thighs — Orchard Card £3.25, was £4.50" */
export const dealTag = (d) => `${dealLabel(d)} — ${dealPhrase(d)}`;

const dayNumber = (iso) => Math.floor(Date.parse(`${iso}T12:00:00Z`) / 86_400_000);
export const ukToday = (now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(now);

/** "ends today" / "ends Sat" when it's about to finish; null otherwise (a far-off date is just noise). */
export function endsPhrase(d, today = ukToday()) {
  if (!d.promoEnds) return null;
  const days = dayNumber(d.promoEnds) - dayNumber(today);
  if (days < 0) return null;
  if (days === 0) return 'ends today';
  if (days > 6) return null;
  return `ends ${new Date(`${d.promoEnds}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}`;
}

/** Has this deal finished? */
export const hasEnded = (d, today = ukToday()) => Boolean(d.promoEnds) && d.promoEnds < today;

/** A one-line summary for the card's subtitle: the two best deals. */
export function dealsSummary(deals, shown = 2) {
  if (!deals.length) return '';
  const top = deals.slice(0, shown).map((d) => `${dealLabel(d)} ${d.multibuy && !d.multibuy.free && d.multibuy.total != null ? `${d.multibuy.qty} for ${poundsShort(d.multibuy.total)}` : d.dealPrice != null ? pounds(d.dealPrice) : 'on offer'}`);
  const more = deals.length - shown;
  return `${top.join(' · ')}${more > 0 ? ` · +${more} more` : ''}`;
}
