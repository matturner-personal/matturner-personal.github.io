/**
 * Fresh Picks: pick 3 great recipes from the local pool, instantly (pure: no network, no storage).
 *
 *   recipeId / dishKey / dedupePool  one recipe = one id (its address, tidied); one dish = one entry, even when two sites
 *                                    (or two addresses) have it: the better-rated, more complete version is kept
 *   seasonality(recipe, month)       which of its fresh produce is in season in the UK this month → "In season", Seasonal chip
 *   enrich(recipe, prefs)            the facts ranking needs (protein, cuisine, time, family fit, diet, source), computed once
 *   scoreRecipe(e, ctx)              a score with its breakdown ("why am I seeing this?")
 *   pickSet(pool, ctx)               3 recipes: one deal-led, one seasonal, one crowd-pleaser; no protein twice, at most 2
 *                                    from one site; never a recipe from the set on screen or the one before; widens when
 *                                    filters and rejections leave too few (and says so)
 *   rejectionEntry / isRejected      "Not now" snoozes a recipe for a while (no effect on similar ones); "Don't suggest
 *                                    again" is for good, with an optional light, fading down-weight on very similar ones
 *
 * Member-price deals (Orchard Card, Corner Points…) are a boost, never a requirement, unless the Deals chip is on.
 */
import { SEASONAL_UK, ALIASES, ALWAYS_AVAILABLE } from './seasonal-uk.js';
import { dealsUsedBy, savingOf, proteinOf, kidFriendly } from './deal-meals.js';
import { mealFacts, webRecipeFromResult } from './meal-model.js';

const DAY = 86_400_000;
export const SNOOZE_DAYS = 14; // "Not now" (Settings can change it; 0 = this session only)
export const HIDE_DAYS = 90; // how long an older thumbs-down hid a recipe (kept for ones saved before)
export const ukMonth = (now = Date.now()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', month: 'numeric' }).format(new Date(now)));

// --- Identity --------------------------------------------------------------------------------------------------------
/** A recipe's stable id: its address without "www.", query, fragment or trailing slash (so the same page is one recipe). */
export function recipeId(r) {
  const raw = String(r?.url || r?.key || '').trim();
  try {
    const u = new URL(raw);
    return `${u.hostname.replace(/^www\./, '').toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch { return raw.toLowerCase() || `title:${dishKey(r?.title)}`; }
}
const FILLER = new Set(['recipe', 'recipes', 'easy', 'simple', 'best', 'ultimate', 'quick', 'classic', 'perfect', 'homemade', 'home', 'made', 'healthy',
  'speedy', 'budget', 'family', 'super', 'the', 'a', 'an', 'my', 'our', 'and', 'with', 'in', 'of', 'on', 'for', 'style', 'proper', 'really', 'very', 'favourite', 'tasty']);
const sing = (w) => (w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && /(oes|ches|shes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const titleWords = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)/g, ' ').replace(/&/g, ' and ')
  .split(/[^a-z0-9]+/).filter(Boolean).map(sing).filter((w) => !FILLER.has(w));
/** The dish, whatever the site calls it: "Easy Chicken Fajitas" = "Chicken fajitas recipe" = "chicken fajita". */
export const dishKey = (title) => [...new Set(titleWords(title))].sort().join(' ');
/** How alike two titles are (0–1), for "very similar" recipes. */
export function titleSimilarity(a, b) {
  const x = new Set(titleWords(a)); const y = new Set(titleWords(b));
  if (!x.size || !y.size) return 0;
  let n = 0; for (const w of x) if (y.has(w)) n++;
  return n / (x.size + y.size - n);
}
export const siteOf = (r) => {
  if (r?.source) return String(r.source);
  try { return new URL(r.url).hostname.replace(/^www\./, ''); } catch { return r?.site || 'unknown'; }
};
const completeness = (r) => (r.rating?.value ? r.rating.value * Math.min(1, Math.log10((r.rating.count || 0) + 1) / 2) : 0) * 2
  + Math.min(12, (r.ingredients || []).length) / 6 + (r.image ? 0.5 : 0) + (r.minutes ? 0.3 : 0) + (r.servings ? 0.2 : 0);
const dedupeMemo = new WeakMap();
/**
 * One entry per recipe id and per dish. Keeps the better-rated, more complete version and remembers where else it was
 * found (`alsoAt`). Memoised per pool array.
 * @returns {object[]}
 */
export function dedupePool(pool = []) {
  if (dedupeMemo.has(pool)) return dedupeMemo.get(pool);
  const list = pool.filter((r) => r?.title && (r.ingredients || []).length);
  // Group by id OR dish (a small union-find), then keep the best of each group.
  const parent = list.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const firstBy = new Map();
  list.forEach((r, i) => {
    for (const k of [`id:${recipeId(r)}`, dishKey(r.title) && `dish:${dishKey(r.title)}`].filter(Boolean)) {
      if (firstBy.has(k)) parent[find(i)] = find(firstBy.get(k)); else firstBy.set(k, i);
    }
  });
  const groups = new Map();
  list.forEach((r, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); });
  const out = [];
  for (const members of groups.values()) {
    const keep = members.reduce((best, r) => (completeness(r) > completeness(best) ? r : best));
    const others = [...new Set(members.filter((r) => r !== keep).flatMap((r) => [siteOf(r), ...(r.alsoAt || [])]).concat(keep.alsoAt || []))].filter((x) => x !== siteOf(keep));
    out.push(others.length ? { ...keep, alsoAt: others } : keep);
  }
  dedupeMemo.set(pool, out);
  return out;
}

// --- Seasonality -----------------------------------------------------------------------------------------------------
const ALWAYS = new Set(ALWAYS_AVAILABLE);
const NAMES = [...new Set([...Object.values(SEASONAL_UK).flat(), ...Object.keys(ALIASES), ...ALWAYS_AVAILABLE])].sort((a, b) => b.length - a.length);
const PATTERNS = NAMES.map((n) => [n, new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/s$/, '')}s?\\b`, 'i')]);
// Not fresh produce, or a different thing that shares a word: "tinned tomatoes", "apple cider vinegar", "black pepper", "fennel seeds"…
const PROCESSED = /\b(tins?|tinned|cans?|canned|frozen|dried|passata|pur[eé]e|paste|jar|jarred|sauce|juice|stock|powder|ketchup|chutney|pickled|sun-?dried|vinegar|cider|seeds?|salt|jam|crisps|flakes|cordial|extract)\b/i;
const NOT_PEPPERS = /\b(black|white|ground|cayenne|chilli|chili|jalape[nñ]o|peppercorns?)\s+pepper|\bpepper\s*corns?\b|\bsalt and pepper\b|\bseason(ed|ing)?\b.*\bpepper\b/i;

/** The fresh produce a line names, as the seasonal calendar spells it, or null. */
export function produceIn(line) {
  const s = String(line || '').toLowerCase();
  if (!s || PROCESSED.test(s)) return null;
  for (const [name, re] of PATTERNS) {
    if (!re.test(s)) continue;
    const canon = ALIASES[name] || name;
    if (canon === 'peppers' && NOT_PEPPERS.test(s)) return null;
    if (canon === 'chestnuts' && /chestnut mushroom/.test(s)) return 'mushrooms';
    return canon;
  }
  return null;
}

/**
 * @returns {{items: string[], inSeason: string[], fraction: number, seasonal: boolean, loose: boolean}}
 *   items: the produce that matters (not onions, garlic, lemons…); seasonal: most of it (≥ 60%) is in season now
 */
export function seasonality(recipe, month = ukMonth()) {
  const lines = recipe?.ingredients || recipe?.lines || [];
  const items = [...new Set(lines.map(produceIn).filter((p) => p && !ALWAYS.has(p)))];
  const now = new Set(SEASONAL_UK[month] || []);
  const inSeason = items.filter((p) => now.has(p));
  const fraction = items.length ? inSeason.length / items.length : 0;
  return { items, inSeason, fraction, seasonal: inSeason.length > 0 && fraction >= 0.6, loose: inSeason.length > 0 };
}

// --- Facts about a recipe (computed once per pool and diet) -------------------------------------------------------------
const CUISINES = [
  ['Indian', /\b(curry|tikka|masala|korma|dhal|dal|biryani|saag|bhaji|tandoori|balti|jalfrezi)\b/], ['Thai', /\b(thai|pad thai|satay|green curry|red curry)\b/],
  ['Chinese', /\b(stir[- ]?fry|chow mein|sweet and sour|kung pao|hoisin|char siu|fried rice)\b/], ['Japanese', /\b(teriyaki|katsu|miso|ramen|sushi|yakitori)\b/],
  ['Mexican', /\b(fajita|taco|burrito|enchilada|quesadilla|chilli con carne|chili|nachos)\b/], ['Italian', /\b(pasta|spaghetti|lasagne|risotto|bolognese|carbonara|pizza|gnocchi|penne|ragu|parmigiana|pesto)\b/],
  ['Middle Eastern', /\b(shakshuka|falafel|tagine|harissa|shawarma|kofta|hummus)\b/], ['Spanish', /\b(paella|chorizo|tapas|patatas)\b/],
  ['British', /\b(pie|roast|sausage|mash|toad in the hole|stew|casserole|fish and chips|crumble|hotpot|bangers)\b/],
];
const guessCuisine = (title, given) => given?.split(',')[0]?.trim() || CUISINES.find(([, re]) => re.test(String(title).toLowerCase()))?.[0] || 'Other';
const HOT = /scotch bonnet|habanero|vindaloo|phaal|extra hot|fiery/i;

const memo = new Map();
export const prefsSig = (p = {}) => JSON.stringify([[...(p.needs || [])].sort(), [...(p.avoid || [])].sort()]);
export function enrich(recipe, prefs = {}) {
  const k = `${recipe.url}|${recipe.title}|${recipe.source || ''}|${prefsSig(prefs)}`;
  if (memo.has(k)) return memo.get(k);
  const facts = mealFacts({ kind: 'web', recipe: webRecipeFromResult(recipe, recipe.title) }, prefs, 4);
  const e = {
    key: recipeId(recipe), dish: dishKey(recipe.title), r: recipe, title: recipe.title, site: siteOf(recipe),
    protein: proteinOf(recipe), cuisine: guessCuisine(recipe.title, recipe.cuisine),
    minutes: Number(recipe.minutes) || null, servings: Number(recipe.servings) || null,
    kid: kidFriendly(recipe), hot: HOT.test(`${recipe.title} ${(recipe.ingredients || []).join(' ')}`),
    rating: recipe.rating || null, tags: recipe.tags || [],
    diet: facts.tags, conflicts: facts.conflicts,
    // A diet the household needs that this recipe can't be confirmed to meet ("stock": chicken or vegetable?). Plenty of
    // other recipes do, so suggestions leave these out too, not just the clear clashes.
    unsure: facts.unsure || [],
  };
  if (memo.size > 5000) memo.clear();
  memo.set(k, e);
  return e;
}

// --- Rejections -----------------------------------------------------------------------------------------------------------
/**
 * A stored rejection in today's shape:
 *   { name, at, kind: 'snooze' | 'never', until, protein, cuisine, dish, site }
 * "Not now" = snooze until `until` (null: this session only, kept in memory); "Don't suggest again" = never.
 * Older thumbs-downs (a plain name, or { name, at, forever }) still read: they hid a recipe for 90 days, or for good.
 */
export function rejectionEntry(v, now = Date.now()) {
  if (typeof v === 'string') return { name: v, at: now, kind: 'snooze', until: now + HIDE_DAYS * DAY, protein: null, cuisine: null, dish: dishKey(v), site: null };
  const at = Number(v?.at) || now;
  const kind = v?.kind === 'never' || v?.forever ? 'never' : 'snooze';
  const until = kind === 'never' ? null : v?.kind ? (v.until == null ? null : Number(v.until)) : at + HIDE_DAYS * DAY;
  return { name: v?.name || '', at, kind, until, protein: v?.protein || null, cuisine: v?.cuisine || null, dish: v?.dish || dishKey(v?.name), site: v?.site || null };
}
/** Is it hidden right now? (a session-only snooze lives in `sessionSnoozed`, not in storage) */
export function isRejected(d, now = Date.now()) {
  if (!d) return false;
  if (d.kind === 'never') return true;
  return d.until != null && now < d.until;
}
export const isSnoozed = (d, now = Date.now()) => Boolean(d) && d.kind === 'snooze' && isRejected(d, now);
// (kept for older callers)
export const dislikeEntry = rejectionEntry;
export const isHidden = isRejected;

// --- Filters -----------------------------------------------------------------------------------------------------------------
export const CHIPS = ['deals', 'seasonal', 'quick', 'veggie', 'batch', 'kid'];
/** Chips that are never relaxed when widening: a veggie chip never shows meat, the Deals chip never shows a non-deal. */
export const HARD_CHIPS = ['veggie', 'deals'];
/** A deal that needs the store's loyalty card (Orchard Card, Corner Points…): a member price. */
export const isMemberDeal = (d) => Boolean(d?.member ?? d?.loyal ?? d?.promotion?.requiresLoyaltyCard);
/** Does a recipe pass a chip? `loose` = the widened version (still honest: never a veggie chip on a meat dish). */
export function passesChip(e, chip, s, loose = false) {
  const season = s?.season || s;
  if (chip === 'quick') return e.minutes != null && e.minutes <= (loose ? 45 : 30);
  if (chip === 'veggie') return e.diet.includes('vegetarian') || e.diet.includes('vegan');
  if (chip === 'batch') return e.servings != null && e.servings >= (loose ? 4 : 6);
  if (chip === 'kid') return loose ? !e.hot : e.kid;
  if (chip === 'seasonal') return loose ? season.loose : season.seasonal;
  if (chip === 'deals') return Boolean(s?.used?.some(({ deal }) => isMemberDeal(deal)));
  return true;
}

// --- Scoring -----------------------------------------------------------------------------------------------------------------
const W = { popularity: 2, seasonal: 1.2, deal: 1.5, time: 1, family: 0.8 };
const r2 = (n) => Math.round(n * 100) / 100;

/**
 * @param ctx { now, month, deals, rejected: {key: entry}, history: {key: lastShownMs}, recentProteins: string[], noBoosts, jitter(key) }
 * @returns {{ total: number, parts: object, season: object, used: object[], saving: number }}
 */
export function scoreRecipe(e, ctx) {
  const season = seasonality(e.r, ctx.month);
  const parts = {};
  // Popularity: the page's own rating (and how many people rated it), and whether it came from a "most popular" collection.
  const rv = e.rating?.value; const rc = e.rating?.count || 0;
  const pop = (rv ? Math.max(0, (rv - 3) / 2) * Math.min(1, Math.log10(rc + 1) / 2.5) : 0.25) + (e.tags.includes('popular') ? 0.3 : 0);
  parts.popularity = r2(W.popularity * pop);
  const boost = ctx.noBoosts ? 0 : 1;
  parts.seasonal = r2(boost * W.seasonal * (season.seasonal ? 1 : season.fraction * 0.5));
  const used = ctx.deals?.length ? dealsUsedBy(e.r, ctx.deals) : [];
  const { saving } = savingOf(used);
  parts.deal = r2(boost * W.deal * (used.length ? 0.3 + Math.min(saving, 4) / 4 : 0));
  const m = e.minutes;
  parts.time = r2((ctx.noBoosts ? 0.3 : 1) * W.time * (m == null ? 0.4 : m <= 30 ? 1 : m <= 40 ? 0.8 : m <= 60 ? 0.3 : -0.5));
  parts.family = r2(W.family * (e.kid ? 1 : e.hot ? -0.5 : 0.3));
  // Seen recently (any session): pushed down, fading over two weeks.
  const last = ctx.history?.[e.key] ?? ctx.history?.[e.r.url];
  const ageDays = last ? (ctx.now - last) / DAY : Infinity;
  parts.recency = r2(ageDays < 3 ? -1.5 : ageDays < 14 ? -0.7 : 0);
  // Variety across recent shuffles: the same protein again is a little less welcome.
  parts.variety = r2(-0.25 * (ctx.recentProteins || []).filter((p) => p === e.protein).length);
  // "Don't suggest again" lightly down-weights very similar recipes (a near-identical title, or the same protein and
  // cuisine), fading to nothing over 30 days. "Not now" never does.
  let echo = 0;
  if (ctx.similarEcho !== false) {
    for (const d of ctx.nevers || []) {
      const fade = Math.max(0, 1 - (ctx.now - d.at) / (30 * DAY));
      if (!fade) continue;
      const sim = d.name ? titleSimilarity(d.name, e.title) : 0;
      if (sim >= 0.5) echo += 0.6 * fade;
      else if (d.protein && d.protein === e.protein && d.cuisine && d.cuisine === e.cuisine) echo += 0.25 * fade;
    }
  }
  parts.similarRejected = r2(-Math.min(1, echo));
  parts.shuffle = r2(ctx.jitter ? ctx.jitter(e.key) : 0);
  const total = r2(Object.values(parts).reduce((a, b) => a + b, 0));
  return { total, parts, season, used, saving };
}

// --- Picking 3 ---------------------------------------------------------------------------------------------------------------
const NOTES = {
  1: "You've seen everything that fits this session: showing the ones from longest ago",
  2: 'Widened your options',
};
/**
 * @param pool  recipes (url, title, ingredients, minutes, servings, rating, tags, source…)
 * @param ctx   { now, month, deals, prefs, chips: string[], rejected: {key: entry}, sessionSnoozed: Set(key),
 *               history, sessionSeen: Map(key→ms), exclude: Iterable(key) (cards on screen + the set before),
 *               recentProteins, rng, similarEcho, scheme }
 * @returns {{ set, level, note, candidates, chips, needTopUp, short, counts }}
 *   level 0 = exactly as asked; 1 = recycling what you've seen this session (longest ago first); 2 = recycling snoozed
 *   ("Not now") recipes, longest ago first; 3 = soft filters loosened and boosts relaxed; 4 = soft chips set aside.
 *   Never relaxed: the household's diet, the Veggie chip, the Deals chip, "Don't suggest again", and `exclude`.
 */
export function pickSet(pool, ctx) {
  const now = ctx.now ?? Date.now();
  const c = { ...ctx, now, month: ctx.month ?? ukMonth(now) };
  const rng = ctx.rng || Math.random;
  const jit = new Map();
  c.jitter = (k) => { if (!jit.has(k)) jit.set(k, rng() * 0.4); return jit.get(k); };
  const prefs = ctx.prefs || {};
  const hideConflicts = prefs.hideConflicts !== false;
  const rejectedRaw = ctx.rejected || ctx.disliked || {};
  const rejected = {};
  for (const [k, v] of Object.entries(rejectedRaw)) rejected[k.includes('://') ? recipeId({ url: k }) : k] = rejectionEntry(v, now);
  c.nevers = Object.values(rejected).filter((d) => d.kind === 'never');
  const neverDish = new Set(c.nevers.map((d) => d.dish).filter(Boolean));
  const sessionSnoozed = new Set([...(ctx.sessionSnoozed || [])].map((k) => (String(k).includes('://') ? recipeId({ url: k }) : k)));
  const seen = new Map([...(ctx.sessionSeen || new Map())].map(([k, v]) => [String(k).includes('://') ? recipeId({ url: k }) : k, v]));
  const exclude = new Set([...(ctx.exclude || [])].map((k) => (String(k).includes('://') ? recipeId({ url: k }) : k)));

  const all = dedupePool(pool).map((r) => enrich(r, prefs));
  const counts = { pool: all.length };
  const suited = all.filter((e) => !(hideConflicts && (e.conflicts.length || e.unsure.length)));
  counts.suitsDiet = suited.length;
  const allowed = suited.filter((e) => !(rejected[e.key]?.kind === 'never') && !neverDish.has(e.dish) && !exclude.has(e.key));
  counts.notRejected = allowed.length;
  const snoozedNow = (e) => sessionSnoozed.has(e.key) || isSnoozed(rejected[e.key], now);
  counts.notSnoozed = allowed.filter((e) => !snoozedNow(e)).length;

  const chips = [...new Set(ctx.chips || [])].filter((ch) => CHIPS.includes(ch));
  const hard = chips.filter((ch) => HARD_CHIPS.includes(ch));
  const scoreCache = new Map();
  const scoreOf = (e, noBoosts) => { const k = `${e.key}|${noBoosts}`; if (!scoreCache.has(k)) scoreCache.set(k, scoreRecipe(e, { ...c, noBoosts })); return scoreCache.get(k); };
  // Tiers, best first: fresh → seen this session (longest ago first) → snoozed (longest ago first).
  const build = (level, softChips) => {
    const loose = level >= 3;
    const fresh = []; const recycled = []; const snoozed = [];
    for (const e of allowed) {
      const s = scoreOf(e, loose);
      if (!hard.every((ch) => passesChip(e, ch, s))) continue;
      if (!softChips.every((ch) => passesChip(e, ch, s, loose))) continue;
      const isSnoozed_ = snoozedNow(e);
      if (isSnoozed_) { if (level >= 2) snoozed.push({ e, s, recycled: 'snoozed' }); continue; }
      if (seen.has(e.key)) { if (level >= 1) recycled.push({ e, s, recycled: 'seen' }); continue; }
      fresh.push({ e, s });
    }
    fresh.sort((a, b) => b.s.total - a.s.total);
    recycled.sort((a, b) => seen.get(a.e.key) - seen.get(b.e.key) || b.s.total - a.s.total);
    const when = (x) => (sessionSnoozed.has(x.e.key) ? 0 : rejected[x.e.key]?.at || 0);
    snoozed.sort((a, b) => when(a) - when(b) || b.s.total - a.s.total);
    return [fresh, recycled, snoozed];
  };
  const size = (tiers) => tiers.reduce((n, t) => n + t.length, 0);
  let softChips = chips.filter((ch) => !hard.includes(ch));
  let level = 0; let tiers = build(0, softChips);
  for (const l of [1, 2, 3]) if (size(tiers) < 3) { level = l; tiers = build(l, softChips); }
  // Still too few: set the soft chips aside one at a time.
  for (const drop of ['batch', 'quick', 'kid', 'seasonal']) {
    if (size(tiers) >= 3 || !softChips.includes(drop)) continue;
    softChips = softChips.filter((x) => x !== drop);
    level = 4;
    tiers = build(4, softChips);
  }
  counts.afterChips = size(tiers);

  // One deal-led, one seasonal, one crowd-pleaser; no protein twice and at most 2 from one site when there's a choice.
  const set = [];
  const inSet = (x) => set.some((y) => y.e.key === x.e.key || (y.e.dish && y.e.dish === x.e.dish));
  const newProtein = (x) => !set.some((y) => y.e.protein === x.e.protein);
  const multiSite = new Set(tiers.flat().map((x) => x.e.site)).size > 1;
  const siteOk = (x) => !multiSite || set.filter((y) => y.e.site === x.e.site).length < 2;
  // The slots come from the fresh recipes only; recycled ones (seen, snoozed) come back strictly longest-ago first.
  const take = (pred, slot, list = tiers[0]) => {
    const pick = list.find((x) => !inSet(x) && pred(x) && newProtein(x) && siteOk(x));
    if (pick) set.push({ ...pick, slot });
  };
  if (level < 3 && (ctx.deals || []).length) take((x) => x.s.parts.deal > 0, 'deal');
  take((x) => x.s.season.seasonal, 'seasonal');
  take(() => true, 'crowd', [...tiers[0]].sort((a, b) => b.s.parts.popularity - a.s.parts.popularity));
  for (const strict of [2, 1, 0]) {
    for (const tier of tiers) {
      for (const x of tier) {
        if (set.length >= 3) break;
        if (inSet(x) || (strict >= 2 && !newProtein(x)) || (strict >= 1 && !siteOk(x))) continue;
        set.push({ ...x, slot: 'score' });
      }
    }
  }
  const short = set.length < 3;
  let note = NOTES[Math.min(level, 2)] || '';
  if (short && hard.includes('deals')) note = set.length ? `Only ${set.length} ${set.length === 1 ? 'recipe uses' : 'recipes use'} this week's ${ctx.scheme || 'member'} prices` : `No recipes use this week's ${ctx.scheme || 'member'} prices right now`;
  else if (short && !set.length) note = counts.suitsDiet ? "That's every recipe you haven't ruled out: restore some in Settings, or refresh for more" : 'No recipes suit your diet settings yet';
  else if (short) note = "That's every recipe that fits right now";
  return {
    set: set.slice(0, 3).map(({ e, s, slot, recycled }) => ({ key: e.key, recipe: e.r, e, slot, recycled: recycled || null, score: s.total, parts: s.parts, season: s.season, used: s.used, saving: s.saving })),
    level, note, candidates: size(tiers), chips: [...hard, ...softChips], needTopUp: level >= 2 || counts.notSnoozed < 30, short, counts,
  };
}

/** How many recipes each chip (and combination) leaves, for the wording and the tests. */
export function countMatching(pool, { prefs = {}, chips = [], rejected = {}, disliked, deals = [], now = Date.now(), month = ukMonth(now) } = {}) {
  const rej = Object.fromEntries(Object.entries(disliked || rejected).map(([k, v]) => [k.includes('://') ? recipeId({ url: k }) : k, rejectionEntry(v, now)]));
  return dedupePool(pool).map((r) => enrich(r, prefs)).filter((e) => !isRejected(rej[e.key], now) && !(prefs.hideConflicts !== false && (e.conflicts.length || e.unsure.length)))
    .filter((e) => { const s = { season: seasonality(e.r, month), used: chips.includes('deals') ? dealsUsedBy(e.r, deals) : [] }; return chips.every((ch) => passesChip(e, ch, s)); }).length;
}
