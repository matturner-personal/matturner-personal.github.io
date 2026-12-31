/**
 * "Fresh Picks" pipeline logic, pure (shared by the server, which runs the pipeline, and the tests):
 *
 *   rankDeals(deals)                    the best-value deal items first (biggest saving, Orchard Card first)
 *   searchTermsFor(deals, staples)      what to look up on Kitchen Shelf: one search per deal staple, best first
 *   dealsUsedBy(recipe, deals)          which deal items a real recipe uses (from its schema.org ingredient lines)
 *   savingOf(used)                      what those deal items save, one pack each
 *   freeRank(candidates, opts)          the free ranking (no Claude): value, under ~40 min, family-friendly, varied proteins
 *   kidFriendly(recipe)                 a rough "would a toddler eat this?" (not too hot, not too fancy)
 *   proteinOf(recipe, used)             chicken / beef / pork / lamb / fish / eggs / veg, for variety
 *
 * Measures stay metric; money is pounds.
 */
const singular = (w) => (w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && /(oes|ches|shes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export const words = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z]+/).filter((w) => w.length > 1).map(singular);
const STOP = new Set(['and', 'with', 'the', 'fresh', 'british', 'free', 'range', 'large', 'small', 'pack', 'taste', 'difference', 'organic']);
const keyWords = (s) => words(s).filter((w) => w.length > 2 && !STOP.has(w));

export const PROTEINS = [
  ['chicken', ['chicken']], ['beef', ['beef', 'steak', 'mince']], ['pork', ['pork', 'sausage', 'bacon', 'ham', 'chorizo', 'gammon']],
  ['lamb', ['lamb']], ['fish', ['salmon', 'cod', 'haddock', 'tuna', 'prawn', 'fish', 'mackerel', 'trout', 'seabass']], ['eggs', ['egg']],
  ['veg', ['chickpea', 'lentil', 'bean', 'tofu', 'halloumi', 'paneer', 'quorn']],
];
const proteinOfWords = (ws) => PROTEINS.find(([, keys]) => keys.some((k) => ws.includes(k)))?.[0] ?? null;

/** Is this staple a protein (worth building a meal around)? */
export const isProteinTerm = (term) => Boolean(proteinOfWords(words(term))) && !/stock|gravy|soup/.test(String(term));

/** What one deal saves on one pack, or null when the response didn't say. */
export function dealSaving(d) {
  if (Number.isFinite(d?.saving) && d.saving > 0) return d.saving;
  const was = Number(d?.regularPrice);
  const now = Number(d?.loyalPrice ?? d?.dealPrice);
  return Number.isFinite(was) && Number.isFinite(now) && was > now ? Math.round((was - now) * 100) / 100 : null;
}
const pct = (d) => { const s = dealSaving(d); const was = Number(d?.regularPrice); return s && was > 0 ? s / was : 0; };

/** Best value first: the biggest saving, then the biggest percentage, Orchard Card before other offers, proteins before sides. */
export function rankDeals(deals = []) {
  return [...deals].sort((a, b) => (dealSaving(b) ?? 0) - (dealSaving(a) ?? 0) || pct(b) - pct(a) || Number(Boolean(b.loyal)) - Number(Boolean(a.loyal))
    || Number(isProteinTerm(b.term)) - Number(isProteinTerm(a.term)));
}

/**
 * One recipe search per deal staple, best value first, proteins before the rest (a meal is built around a protein,
 * not around a cheap onion). With no deals, the protein staples from the user's list stand in, so there's still
 * something to suggest.
 * @returns {{term: string, deals: object[]}[]}
 */
export function searchTermsFor(deals = [], staples = [], { max = 8 } = {}) {
  const out = [];
  const seen = new Set();
  const ranked = rankDeals(deals);
  for (const pass of [true, false]) {
    for (const d of ranked) {
      const term = String(d.term || '').trim().toLowerCase();
      if (!term || seen.has(term) || isProteinTerm(term) !== pass) continue;
      seen.add(term);
      out.push({ term, deals: ranked.filter((x) => x.term === d.term) });
    }
  }
  if (!out.length) {
    for (const t of staples.filter(isProteinTerm)) if (!seen.has(t)) { seen.add(t); out.push({ term: t, deals: [] }); }
  }
  return out.slice(0, max);
}

/** Does this ingredient line use this deal staple? ("500g lean beef mince" uses "beef mince") */
export function lineUses(line, term) {
  const need = keyWords(term);
  if (!need.length) return false;
  const have = new Set(words(line));
  return need.every((w) => have.has(w));
}

/**
 * The deal items a recipe uses, one per staple (the best saving), from its own ingredient lines.
 * @returns {{deal: object, line: string}[]}
 */
export function dealsUsedBy(recipe, deals = []) {
  const lines = recipe?.ingredients || recipe?.lines || [];
  const byTerm = new Map();
  for (const d of rankDeals(deals)) {
    const term = d.term || d.name;
    if (byTerm.has(term)) continue;
    const line = lines.find((l) => lineUses(l, term));
    if (line) byTerm.set(term, { deal: d, line: String(line) });
  }
  return [...byTerm.values()];
}

/** What the deal items save, one pack each; whether any of it needs a Orchard Card card. */
export function savingOf(used = []) {
  let total = 0;
  let loyal = false;
  for (const { deal } of used) {
    const s = dealSaving(deal);
    if (s) { total += s; if (deal.loyal) loyal = true; }
  }
  return { saving: Math.round(total * 100) / 100, loyal };
}

const HOT = /scotch bonnet|habanero|vindaloo|phaal|naga|ghost pepper|extra hot|fiery|very spicy|\bhot chilli/i;
const FANCY = /oyster|anchov|caper|blue cheese|stilton|liver|kidney|black pudding|squid|octopus|venison|duck|rabbit|truffle/i;
/** Rough, and only used for ranking: not too hot, nothing most toddlers refuse. */
export function kidFriendly(recipe) {
  const text = `${recipe?.title || ''} ${(recipe?.ingredients || []).join(' ')}`;
  return !HOT.test(text) && !FANCY.test(text) && ((recipe?.ingredients || []).join(' ').match(/chilli/gi) || []).length <= 1;
}

/** The main protein, for variety: from the deal items it uses first, then the title and ingredients. */
export function proteinOf(recipe, used = []) {
  for (const { deal } of used) { const p = proteinOfWords(words(`${deal.term} ${deal.name}`)); if (p) return p; }
  return proteinOfWords(words(recipe?.title)) || proteinOfWords(words((recipe?.ingredients || []).slice(0, 6).join(' '))) || 'veg';
}

/**
 * The free ranking: value (the saving), quick (≤ 40 min), family-friendly, has a photo, then a greedy pass so the
 * proteins vary (no more than three of one kind in the top 12). Candidates that clash with the household's diet
 * have already been taken out.
 * @param {{recipe: object, used: object[], saving: number}[]} candidates
 * @returns the same objects, best first, each with `.score` and `.why`
 */
export function freeRank(candidates = [], { count = 12, maxMinutes = 40 } = {}) {
  const scored = candidates.map((c) => {
    const m = Number(c.recipe.minutes) || null;
    const quick = m != null && m <= maxMinutes;
    const kid = kidFriendly(c.recipe);
    const score = 2.5 * Math.min(c.saving || 0, 4) / 4 + (c.used.length ? 0.6 + 0.2 * Math.min(c.used.length - 1, 2) : 0)
      + (quick ? 1 : m == null ? 0 : m <= 60 ? 0.2 : -0.8) + (kid ? 0.5 : -0.3) + (c.recipe.image ? 0.2 : 0) + (c.recipe.servings >= 4 ? 0.1 : 0);
    const why = [c.saving ? `saves £${c.saving.toFixed(2)}` : c.used.length ? 'uses this week’s deals' : null, quick ? `${m} min` : null, kid ? 'family-friendly' : null].filter(Boolean).join(', ');
    return { ...c, protein: c.protein || proteinOf(c.recipe, c.used), score: Math.round(score * 1000) / 1000, why };
  }).sort((a, b) => b.score - a.score);
  const out = [];
  const perProtein = new Map();
  const rest = [...scored];
  while (out.length < count && rest.length) {
    let best = 0;
    let bestScore = -Infinity;
    rest.forEach((c, i) => { const n = perProtein.get(c.protein) || 0; const s = c.score - 1.2 * n - (n >= 3 ? 10 : 0); if (s > bestScore) { bestScore = s; best = i; } });
    const [c] = rest.splice(best, 1);
    perProtein.set(c.protein, (perProtein.get(c.protein) || 0) + 1);
    out.push(c);
  }
  return out;
}
