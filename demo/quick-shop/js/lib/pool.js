/**
 * The Fresh Picks recipe pool on the phone: kept in IndexedDB, so shuffling reads only local data.
 *
 *   loadPool()               what's saved (instant; memoised)
 *   refreshPool({ force })   asks the server for a newer pool (in the background; never on the shuffle tap)
 *   prefetchImages(recipes)  warm the photo cache for the next cards
 *
 * If the server can't be reached the saved pool keeps working, and the answer says so.
 *
 * The phone keeps what it has: a new answer from the server is merged into the saved pool, not swapped in. (The server's
 * pool restarts from nothing when a free host wakes it up with a wiped disk; taking that half-built pool as-is is how a
 * phone used to end up with 10–30 recipes for six hours, which ran out after a few shuffles.)
 */
import { api } from './api.js';
import { getRecipePool, saveRecipePool, bus } from './repo.js';
import { imageSrc } from './recipe-photos.js';
import { recipeId } from './pool-rank.js';

let memo = null;
let inflight = null;
const HOUR = 3_600_000;

export async function loadPool() {
  memo ??= (await getRecipePool()) || { version: 0, updatedAt: null, recipes: [], fetchedAt: 0 };
  return memo;
}

export const POOL_TARGET = 300;
const KEEP_MAX = 600;
/** Is it time to ask the server for a newer pool? Every 6 hours; every 15 minutes while it's small; straight away when there's none. */
export const poolIsStale = (p, now = Date.now()) => !p?.recipes?.length || now - (p.fetchedAt || 0) > (p.recipes.length < POOL_TARGET / 2 ? HOUR / 4 : 6 * HOUR);

/**
 * The server's recipes, plus the ones the phone already had that the server no longer sends (kept, oldest dropped
 * first beyond 600). The server's copy of a recipe wins (it's newer).
 */
export function mergePools(have = [], incoming = [], now = Date.now()) {
  const byId = new Map();
  for (const r of incoming) byId.set(recipeId(r), { ...r, keptAt: undefined });
  const kept = [];
  for (const r of have) if (!byId.has(recipeId(r))) kept.push({ ...r, keptAt: r.keptAt || now });
  kept.sort((a, b) => b.keptAt - a.keptAt);
  const room = Math.max(0, KEEP_MAX - byId.size);
  return [...byId.values(), ...kept.slice(0, room)].map(({ keptAt, ...r }) => (keptAt ? { ...r, keptAt } : r));
}

/**
 * @returns {Promise<{ok: boolean, changed: boolean, pool: object, refreshing?: boolean, error?: string}>}
 */
export function refreshPool({ force = false } = {}) {
  if (inflight) return inflight;
  inflight = (async () => {
    const have = await loadPool();
    try {
      if (force) await api('/api/pool/refresh', { method: 'POST' }, false).catch(() => {});
      const res = await api(`/api/pool?have=${encodeURIComponent(have.version || '')}`, {}, false);
      if (!res.ok) throw new Error(`server ${res.status}`);
      const data = await res.json();
      if (data.unchanged || !Array.isArray(data.recipes)) {
        memo = { ...have, fetchedAt: Date.now(), serverRefreshing: Boolean(data.refreshing) };
        await saveRecipePool(memo);
        return { ok: true, changed: false, pool: memo, refreshing: Boolean(data.refreshing) };
      }
      const recipes = mergePools(have.recipes || [], data.recipes);
      const changed = data.version !== have.version || recipes.length !== have.recipes.length;
      memo = { version: data.version, updatedAt: data.updatedAt, recipes, serverSize: data.recipes.length, sources: data.sources || null, fetchedAt: Date.now(), serverRefreshing: Boolean(data.refreshing) };
      await saveRecipePool(memo);
      if (changed) bus.dispatchEvent(new CustomEvent('change', { detail: 'pool' }));
      return { ok: true, changed, pool: memo, refreshing: Boolean(data.refreshing) };
    } catch (e) {
      return { ok: false, changed: false, pool: have, error: typeof navigator !== 'undefined' && navigator.onLine === false ? "You're offline" : `Couldn't reach the Quick Shop server (${e.message})` };
    } finally { inflight = null; }
  })();
  return inflight;
}

/** Photos for the cards most likely to come next, so they appear instantly. */
export function prefetchImages(recipes = [], width = 640) {
  if (typeof Image === 'undefined') return;
  for (const r of recipes) { const src = imageSrc(r?.image, width); if (src) { const i = new Image(); i.decoding = 'async'; i.src = src; } }
}
