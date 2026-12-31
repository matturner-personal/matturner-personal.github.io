/**
 * Photos on the phone: the looked-up ones are kept on the device (name → { image, source, page, kind }), so the
 * recipe book, the Plan rows, the Deals cards and the detail sheet all show the same picture, offline too.
 *
 *   knownPhotos()             what's been looked up already (cached in memory)
 *   fillPhotos(recipes)       asks the server for the ones without a photo yet (in the background), then saves them
 *   backfillBook()            the same for every recipe-book meal: run once, quietly, after the app starts
 */
import { api } from './api.js';
import { getRecipePhotos, saveRecipePhotos } from './repo.js';
import { photoRequest, bookPhotoRequests, nameKey, photoFor } from './recipe-photos.js';

let memo = null;
let inflight = null;
const DAY = 86_400_000;

export async function knownPhotos() {
  memo ??= await getRecipePhotos();
  return memo;
}

/** Ask the server for photos of these recipes (those without one), and keep the answers. */
export async function fillPhotos(recipes) {
  const known = await knownPhotos();
  const ask = recipes.filter((r) => r && !photoFor(r, known)).map(photoRequest).filter(Boolean)
    // a recent "none" isn't asked again for a day
    .filter((q) => { const k = known[nameKey(q.name)]; return !k || (k.kind === 'none' && Date.now() - Date.parse(k.at || 0) > DAY); });
  if (!ask.length || (typeof navigator !== 'undefined' && navigator.onLine === false)) return known;
  inflight = (inflight || Promise.resolve()).then(async () => {
    for (let i = 0; i < ask.length; i += 20) {
      let data;
      try {
        const res = await api('/api/recipe-images', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: ask.slice(i, i + 20) }) }, false);
        if (!res.ok) return;
        data = await res.json();
      } catch { return; }
      const next = { ...(await knownPhotos()) };
      for (const r of data.results || []) if (!r.pending) next[nameKey(r.name)] = { image: r.image || null, source: r.source || null, page: r.page || null, kind: r.kind, at: r.at || new Date().toISOString() };
      memo = next;
      await saveRecipePhotos(next);
    }
  }).finally(() => { inflight = null; });
  await inflight;
  return memo;
}

/** The one-off backfill of the recipe book (the server keeps the answers too, so this is quick after the first time). */
export async function backfillBook() {
  const known = await knownPhotos();
  const todo = bookPhotoRequests().filter((q) => !known[nameKey(q.name)]?.image);
  if (todo.length) await fillPhotos(todo.map((q) => ({ name: q.name, ing: null, url: q.url, lines: q.main ? [q.main] : [] })));
}
