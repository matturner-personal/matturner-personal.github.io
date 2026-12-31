/**
 * Fresh Picks on the phone: suggestions as cards, "Not now" / "Don't suggest again", the filter chips, and adding to the
 * plan. The suggestions come from the local recipe pool (lib/pool.js), ranked by lib/pool-rank.js: no network on the tap.
 */
import { getIdeaPrefs, saveIdeaPrefs, updatePlan, getSettings } from './repo.js';
import { mealKey } from './engine.js';
import { uid } from './format.js';
import { saveReadRecipe } from './web-recipe.js';
import { rejectionEntry, isRejected, recipeId, dishKey, SNOOZE_DAYS } from './pool-rank.js';

const DAY = 86_400_000;
/** A pick from pool-rank.js as a card. */
export function ideaFromPick(p) {
  const r = p.recipe;
  const used = (p.used || []).map(({ deal, line }) => ({ ...deal, line }));
  return {
    id: `web:${r.url}`, key: p.key || recipeId(r), name: r.title, source: 'web', url: r.url, site: r.site, sourceName: r.source || null, alsoAt: r.alsoAt || [], image: r.image,
    minutes: r.minutes, servings: r.servings, rating: r.rating || null, protein: p.e?.protein, cuisine: p.e?.cuisine,
    dealsUsed: used, saving: p.saving || 0, member: used.some((d) => d.member ?? d.loyal), loyal: used.some((d) => d.member ?? d.loyal), inSeason: p.season?.seasonal ? p.season.inSeason : [],
    slot: p.slot, recycled: p.recycled || null, score: p.score, parts: p.parts, recipe: r, dish: p.e?.dish || dishKey(r.title),
  };
}

// --- Not now / Don't suggest again ---------------------------------------------------------------------------------
/** How long "Not now" lasts, from Settings (days; 0 = this session only). */
export async function snoozeDays() {
  const v = (await getSettings()).snoozeDays;
  return Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : SNOOZE_DAYS;
}
const entryFor = (idea, kind, now, until) => ({ name: idea.name, at: now, kind, until, protein: idea.protein || null, cuisine: idea.cuisine || null, dish: idea.dish || dishKey(idea.name), site: idea.sourceName || idea.site || null });

/**
 * "Not now": hidden for a while (Settings → Fresh Picks; default 2 weeks), with no effect on similar recipes.
 * Returns { until } (null = this session only: the caller keeps it in memory).
 */
export async function snoozeIdea(idea, { now = Date.now(), days = null } = {}) {
  const d = days ?? (await snoozeDays());
  if (!d) return { until: null, sessionOnly: true };
  const prefs = await getIdeaPrefs();
  const until = now + d * DAY;
  prefs.disliked[idea.key] = entryFor(idea, 'snooze', now, until);
  await saveIdeaPrefs(prefs);
  return { until, sessionOnly: false };
}
/** "Don't suggest again": for good (very similar recipes are only lightly down-weighted for a while, if switched on). */
export async function neverIdea(idea, { now = Date.now() } = {}) {
  const prefs = await getIdeaPrefs();
  prefs.disliked[idea.key] = entryFor(idea, 'never', now, null);
  await saveIdeaPrefs(prefs);
}
/** Undo / Restore: suggest it again. */
export async function restoreIdea(key) {
  const prefs = await getIdeaPrefs();
  delete prefs.disliked[key];
  await saveIdeaPrefs(prefs);
}
/** Turn a snooze into "never" (Settings). */
export async function makeNever(key) {
  const prefs = await getIdeaPrefs();
  if (prefs.disliked[key]) prefs.disliked[key] = { ...rejectionEntry(prefs.disliked[key]), kind: 'never', until: null };
  await saveIdeaPrefs(prefs);
}
/** Reset one list ('snooze' | 'never') or both. */
export async function resetRejections(kind = null) {
  const prefs = await getIdeaPrefs();
  for (const [k, v] of Object.entries(prefs.disliked || {})) if (!kind || rejectionEntry(v).kind === kind) delete prefs.disliked[k];
  await saveIdeaPrefs(prefs);
}
/** Everything rejected, in today's shape, newest first; snoozes that have run out are left off. */
export async function listRejections(now = Date.now()) {
  const prefs = await getIdeaPrefs();
  const all = Object.entries(prefs.disliked || {}).map(([key, v]) => ({ key, ...rejectionEntry(v, now) })).filter((d) => isRejected(d, now)).sort((a, b) => b.at - a.at);
  return { snoozed: all.filter((d) => d.kind === 'snooze'), never: all.filter((d) => d.kind === 'never') };
}
// (older names, still used by a few callers and tests)
export const dislikeIdea = (idea, { forever = false } = {}) => (forever ? neverIdea(idea) : snoozeIdea(idea));
export const undislikeIdea = restoreIdea;
export const setForever = (key) => makeNever(key);
export const resetDislikes = () => resetRejections();
export async function listDislikes(now = Date.now()) {
  const { snoozed, never } = await listRejections(now);
  return [...snoozed, ...never].sort((a, b) => b.at - a.at).map((d) => ({ ...d, forever: d.kind === 'never' }));
}
export async function saveChips(chips) {
  const prefs = await getIdeaPrefs();
  prefs.chips = chips;
  await saveIdeaPrefs(prefs);
}

// --- Into the plan -------------------------------------------------------------------------------------------------------
/**
 * Add a suggestion to this week's plan. Its recipe page is kept as one of "your recipes" (its own ingredient list,
 * servings and method), so the shopping list uses exactly that recipe. Returns false if it's already in the plan.
 * `recipe` = a different page chosen in the detail sheet ("Not this one"), with its `choices`.
 */
export async function addIdeaToPlan(idea, portions, { recipe = null, choices = [] } = {}) {
  const r = recipe || idea.recipe;
  if (r?.ingredients?.length) await saveReadRecipe({ name: idea.name }, r, { choices });
  let added = true;
  const meal = { id: uid(), name: idea.name, portions: Math.max(1, Math.min(50, Math.round(portions) || 2)) };
  await updatePlan((p) => {
    if (p.meals.some((m) => mealKey(m.name) && mealKey(m.name) === mealKey(idea.name))) { added = false; return false; }
    p.meals.push(meal);
  });
  return added ? meal : false;
}
