/**
 * Fresh Picks, on the phone.
 *
 * The server looks each staple up at most every 12 hours (server/pricing/deals.js).
 * This keeps the answer on the device for a day too, so opening the app doesn't
 * even ask. A failed attempt is remembered for an hour so a blocked site isn't
 * retried every time you open Plan.
 *
 *   loadDeals({ waitMs, interactive })  → { status, deals, checkedAt, … }  (cached, or fetched, never throws)
 *   status: 'ok' | 'empty' (looked, nothing on offer) | 'unavailable' | 'off' (switched off in Settings)
 */
import { api } from './api.js';
import { getSettings, getDealsCache, saveDealsCache, getActiveRetailer, bus } from './repo.js';
import { DEFAULT_STAPLES, MAX_STAPLES } from './staples.js';
import { hasEnded } from './deal-format.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const normaliseStaples = (list) => [...new Set((list || []).map((t) => String(t).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40)).filter((t) => t.length >= 2))].slice(0, MAX_STAPLES);

/** The staples to check: yours from Settings, or the defaults. */
export async function getStaples() {
  const mine = normaliseStaples((await getSettings()).staples);
  return mine.length ? mine : DEFAULT_STAPLES;
}

// The cache belongs to one store: switching store means that store's deals (asked for again).
const signature = (terms, store = 'orchard') => `${store}::${[...terms].sort().join('|')}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Turn a stored answer into what the screens use, dropping deals that have since ended. */
function present(cache, extra = {}) {
  const deals = (cache.deals || []).filter((d) => !hasEnded(d));
  const status = cache.unsupported ? 'unsupported' : cache.ok ? (deals.length ? 'ok' : 'empty') : 'unavailable';
  return { status, deals, store: cache.store || 'orchard', storeName: cache.storeName || null, scheme: cache.scheme ?? null, checkedAt: cache.checkedAt || null, error: cache.ok ? null : cache.error || null, blocked: Boolean(cache.blocked), termsOk: cache.termsOk, termsTotal: cache.termsTotal, ...extra };
}

/** Is what we hold good enough to use without asking again? */
function usable(cache, terms, now, store) {
  if (!cache || cache.sig !== signature(terms, store)) return false;
  if (cache.unsupported) return now - cache.at < 12 * HOUR;
  if (cache.ok) return now - cache.at < (cache.complete === false ? 5 * MINUTE : 12 * HOUR);
  return now - cache.at < HOUR; // a recent failure: leave it alone for an hour
}

let inflight = null;

/** Ask the server (waiting for it to finish the day's lookups if it's still busy), and keep the answer. */
async function refresh(terms, { interactive, force = false, store = 'orchard' }) {
  let query = `/api/deals?store=${encodeURIComponent(store)}&terms=${encodeURIComponent(terms.join(','))}${force ? '&force=1' : ''}`;
  let data = null;
  for (let i = 0; i < 6; i++) {
    const res = await api(query, { cache: 'no-store' }, interactive);
    data = await res.json().catch(() => null);
    if (res.status === 401) return { ok: false, error: 'This server needs its access code', blocked: false, access: true };
    if (!res.ok || !data) return { ok: false, error: `The server answered ${res.status}` };
    if (data.unsupported || data.complete || !data.refreshing) break;
    query = query.replace('&force=1', ''); // only the first request forces a fresh look
    await sleep(6000); // the server is still working through the staples: ask again
  }
  const okCount = (data.terms || []).filter((t) => t.ok === true).length;
  return {
    ok: Boolean(data.ok), deals: data.deals || [], checkedAt: data.checkedAt || null, complete: data.complete !== false,
    store: data.store || store, storeName: data.storeName || null, scheme: data.scheme ?? null, unsupported: Boolean(data.unsupported),
    error: data.error || (data.unsupported ? 'No offer data for this store' : null), blocked: Boolean(data.blocked),
    termsOk: okCount, termsTotal: (data.terms || []).length, status: data.errorStatus ?? null, snippet: data.errorSnippet ?? null,
  };
}

/**
 * @param {{waitMs?: number, interactive?: boolean, now?: number}} opts
 *   waitMs       how long to wait for a fresh answer before settling for what we have (default 6s)
 *   interactive  true when you asked for it (may ask for the access code); false for the quiet prefetch
 */
export async function loadDeals({ waitMs = 6000, interactive = false, now = Date.now(), force = false } = {}) {
  const settings = await getSettings();
  if (settings.dealsEnabled === false) return { status: 'off', deals: [] };
  const terms = await getStaples();
  const store = (await getActiveRetailer()).id;
  const cache = await getDealsCache();
  if (!force && usable(cache, terms, now, store)) return present(cache);
  const mine = cache && cache.sig === signature(terms, store) ? cache : null; // another store's deals are never shown
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return mine?.ok ? present(mine, { stale: true }) : { status: 'unavailable', deals: [], error: "You're offline" };
  }

  inflight ??= (async () => {
    try {
      const result = await refresh(terms, { interactive, force, store });
      if (result.access) return;
      await saveDealsCache({ ...result, sig: signature(terms, store), at: Date.now() });
    } catch (e) {
      await saveDealsCache({ ok: false, error: `Couldn't reach the server (${e.message})`, store, sig: signature(terms, store), at: Date.now() });
    } finally {
      inflight = null;
      bus.dispatchEvent(new CustomEvent('change', { detail: 'deals' }));
    }
  })();

  await Promise.race([inflight, sleep(waitMs)]);
  const fresh = await getDealsCache();
  if (fresh && fresh.sig === signature(terms, store)) return present(fresh, { refreshing: Boolean(inflight) });
  return mine?.ok ? present(mine, { stale: true, refreshing: Boolean(inflight) }) : { status: 'unavailable', deals: [], refreshing: Boolean(inflight), error: 'Checking…' };
}

/** When the next daily lookup can happen, for Diagnostics. */
export async function dealsCacheInfo() {
  const cache = await getDealsCache();
  if (!cache) return null;
  return { ...present(cache), at: cache.at, nextAt: cache.at + (cache.ok ? 12 * HOUR : HOUR), sig: cache.sig, status_code: cache.status ?? null, snippet: cache.snippet ?? null };
}
