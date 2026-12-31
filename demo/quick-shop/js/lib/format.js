/** Formatting helpers. */
const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });

export const money = (n) => (Number.isFinite(n) ? gbp.format(n) : '');

/** "3", "1 pack (~500g)", "2 tin (400g)" -> human readable quantity text. */
export function qtyText(item) {
  if (item.qtyLabel != null) return item.qtyLabel; // pre-formatted (shared lists)
  const q = Number(item.quantity);
  const qty = Number.isFinite(q) ? (Number.isInteger(q) ? String(q) : String(Math.round(q * 100) / 100)) : '';
  const unit = (item.unit || '').trim();
  if (!unit || unit === 'x') return qty ? `${qty}` : '';
  return `${qty} ${pluralUnit(unit, q)}`.trim();
}

/** "pack (500g)" x2 -> "packs (500g)"; leaves measures (g, kg, ml…) alone. */
export function pluralUnit(unit, q) {
  if (!(q > 1)) return unit;
  const m = unit.match(/^([A-Za-z]+)(.*)$/s);
  if (!m) return unit;
  let [, word, rest] = m;
  if (/^(x|g|kg|ml|l|cl|oz|lb|ltr)$/i.test(word) || /s$/i.test(word)) return unit;
  if (/^loaf$/i.test(word)) word = `${word.slice(0, -1)}ves`;
  else if (/(ch|sh|x)$/i.test(word)) word += 'es';
  else if (/[^aeiou]y$/i.test(word)) word = `${word.slice(0, -1)}ies`;
  else word += 's';
  return word + rest;
}

/** Normalise a name for override / price book keys. */
export const keyOf = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`);

export function weekLabel(ts) {
  const d = new Date(ts);
  return `Week of ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
