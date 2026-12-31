/**
 * Data access layer. Views talk to this, never to IndexedDB directly, so a
 * sync backend could be slotted in underneath later.
 */
import { db, STORES } from './db.js';
import { DEFAULT_STORE, CATEGORY_IDS, templateOrder, HIDDEN_BY_DEFAULT } from './categories.js';
import { RETAILERS, retailerOf, retailerOfStore } from './retailers.js';
import { keyOf, uid } from './format.js';

/** App-wide change notifications: bus.addEventListener('change', ...) */
export const bus = new EventTarget();
// Other tabs or windows of the app (a second Safari tab, the home-screen app and Safari at once) hear about every
// change too, so their screens repaint instead of showing, and later saving over, an old copy.
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('quick-shop-changes') : null;
channel?.unref?.(); // (Node, in the tests: an open channel would keep the process alive)
channel?.addEventListener('message', (e) => { if (typeof e.data === 'string') bus.dispatchEvent(new CustomEvent('change', { detail: e.data })); });
const changed = (what) => { bus.dispatchEvent(new CustomEvent('change', { detail: what })); try { channel?.postMessage(what); } catch { /* closed */ } };

const DEFAULT_SETTINGS = { key: 'settings', accent: '#F06C00', accentMode: 'store', activeStoreId: DEFAULT_STORE.id, priceLookup: true, dealsEnabled: true, staples: null,
  recipeLookup: true, // look meals up on Kitchen Shelf as they're added
  diet: { needs: [], avoid: [], hideConflicts: true }, // household: diets needed, allergens to avoid, and whether Shuffle hides meals that don't suit
};

// --- Boot -------------------------------------------------------------------
/** The shape of the data: 3 = stores have a retailer, branch and primary; prices and the price book say which store. */
export const SCHEMA_VERSION = 3;

export async function init() {
  const fresh = !(await db.getAll(STORES.stores)).length && !(await db.get(STORES.meta, 'settings'));
  if (!(await db.get(STORES.stores, DEFAULT_STORE.id)) && !(await db.getAll(STORES.stores)).length) {
    await db.put(STORES.stores, DEFAULT_STORE);
  }
  if (!(await db.get(STORES.meta, 'settings'))) await db.put(STORES.meta, { ...DEFAULT_SETTINGS, onboarded: !fresh ? true : false });
  if (fresh) await db.put(STORES.meta, { key: 'schema', version: SCHEMA_VERSION, at: Date.now() });
  else await migrate();
  const current = await db.get(STORES.meta, 'current');
  if (!current?.planId || !(await db.get(STORES.plans, current.planId))) {
    const plan = blankPlan();
    await db.put(STORES.plans, plan);
    await db.put(STORES.meta, { key: 'current', planId: plan.id, listId: current?.listId ?? null });
  }
}

// --- Migration --------------------------------------------------------------
/** Which retailer an older store was, from its name (they were all Orchard before stores had a retailer). */
export function guessRetailer(name = '') {
  const n = String(name).toLowerCase();
  const hit = RETAILERS.find((r) => n.includes(r.id) || n.includes(r.name.toLowerCase().replace(/'/g, '')) || n.includes(r.name.toLowerCase()));
  return hit?.id || 'orchard';
}
/**
 * Bring older data up to SCHEMA_VERSION without losing anything. A full copy of everything is saved first (Settings →
 * Backup can restore it), then: stores get a retailer, branch and primary; price-book entries and prices on lists say
 * which store they're from (all Orchard until now). Safe to run twice.
 */
export async function migrate() {
  const schema = (await db.get(STORES.meta, 'schema'))?.version || 2;
  if (schema >= SCHEMA_VERSION) return null;
  // 1. Back up first.
  const backup = { app: 'quick-shop', version: 1, exportedAt: new Date().toISOString(), reason: `before migrating data v${schema} → v${SCHEMA_VERSION}` };
  for (const st of Object.values(STORES)) backup[st] = (await db.getAll(st)).filter((x) => !(st === 'meta' && String(x.key).startsWith('backup')));
  await db.put(STORES.meta, { key: `backup-v${schema}`, at: Date.now(), data: backup });
  const counts = { stores: 0, prices: 0, lists: 0 };
  // 2. Stores.
  const stores = await db.getAll(STORES.stores);
  const settings = { ...DEFAULT_SETTINGS, ...(await db.get(STORES.meta, 'settings')) };
  const hasPrimary = stores.some((x) => x.primary);
  for (const st of stores) {
    if (st.retailer) continue;
    const retailer = st.id === DEFAULT_STORE.id ? 'orchard' : guessRetailer(st.name);
    const r = retailerOf(retailer);
    const branch = st.id === DEFAULT_STORE.id ? DEFAULT_STORE.branch : String(st.name).replace(new RegExp(`^${r.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`, 'i'), '').trim() || st.name;
    await db.put(STORES.stores, { ...st, retailer, branch, primary: hasPrimary ? Boolean(st.primary) : st.id === settings.activeStoreId, template: 'calibrated' });
    counts.stores++;
  }
  // 3. The price book: one per store now (your old prices were for Orchard).
  for (const e of await db.getAll(STORES.priceBook)) {
    if (String(e.term).includes('|')) continue;
    await db.put(STORES.priceBook, { ...e, term: `orchard|${e.term}`, item: e.term, retailer: 'orchard' });
    await db.delete(STORES.priceBook, e.term);
    counts.prices++;
  }
  // 4. Prices on lists: which store they came from.
  for (const l of await db.getAll(STORES.lists)) {
    let changed = false;
    for (const i of l.items || []) {
      if (i.price && !i.price.retailer && (i.price.source === 'orchard' || i.price.source === 'pricebook' || i.price.source === 'manual')) { i.price = { ...i.price, retailer: 'orchard', ...(i.price.source === 'orchard' ? { scheme: 'Orchard Card' } : {}) }; changed = true; }
    }
    if (!l.retailer) { l.retailer = 'orchard'; changed = true; }
    if (changed) { await db.put(STORES.lists, l); counts.lists++; }
  }
  await db.put(STORES.meta, { ...settings, key: 'settings', onboarded: settings.onboarded ?? true });
  const record = { key: 'schema', version: SCHEMA_VERSION, at: Date.now(), from: schema, counts, backup: `backup-v${schema}` };
  await db.put(STORES.meta, record);
  return record;
}
/** The copy saved before the last migration, if any (for Settings → Backup). */
export async function getMigrationBackup() {
  const s = await db.get(STORES.meta, 'schema');
  return s?.backup ? (await db.get(STORES.meta, s.backup)) || null : null;
}
export const getSchemaInfo = () => db.get(STORES.meta, 'schema');

// --- Settings ---------------------------------------------------------------
export async function getSettings() {
  return { ...DEFAULT_SETTINGS, ...(await db.get(STORES.meta, 'settings')) };
}
/** The household's diet and allergen preferences, whatever shape an older backup left them in. */
export async function getDietPrefs() {
  const d = (await getSettings()).diet || {};
  return { needs: Array.isArray(d.needs) ? d.needs : [], avoid: Array.isArray(d.avoid) ? d.avoid : [], hideConflicts: d.hideConflicts !== false };
}
export async function saveSettings(patch) {
  const next = { ...(await getSettings()), ...patch, key: 'settings' };
  await db.put(STORES.meta, next);
  changed('settings');
  return next;
}

async function getCurrent() {
  return (await db.get(STORES.meta, 'current')) || { key: 'current' };
}
async function setCurrent(patch) {
  await db.put(STORES.meta, { ...(await getCurrent()), ...patch, key: 'current' });
}

// --- Safe read-modify-write ---------------------------------------------------
// Many things change the same plan or list at once: you typing, a recipe
// look-up finishing, prices arriving, a tick in the shop. Each used to read the
// whole document, change it and write it back, so two overlapping changes
// could overwrite each other and one of them quietly vanished. Every change now
// goes through this queue, one at a time, always starting from what is stored
// right now (never from a copy a screen has been holding on to).
// Across tabs too: each change holds a browser-wide lock while it reads and writes, so two tabs adding a meal at the
// same moment both keep theirs (without it, the second save overwrote the first). Older browsers without the Web
// Locks API still get the one-at-a-time queue within a tab.
let writeChain = Promise.resolve();
const locked = (job) => (typeof navigator !== 'undefined' && navigator.locks?.request ? navigator.locks.request('quick-shop-write', job) : job());
function inOrder(job) {
  const run = writeChain.then(() => locked(job));
  writeChain = run.catch(() => {});
  return run;
}

/**
 * updatePlan(plan => { plan.meals.push(…) })   → the saved plan
 *   fn may return false to say "nothing changed" (skips the save).
 *   opts: { silent } don't announce the change (the screen already shows it)
 *         { id }     change this plan instead of the current one
 */
export function updatePlan(fn, { silent = false, id = null } = {}) {
  return inOrder(async () => {
    let plan = id ? await db.get(STORES.plans, id) : null;
    if (!plan && !id) {
      const cur = await getCurrent();
      plan = cur.planId ? await db.get(STORES.plans, cur.planId) : null;
      if (!plan) { plan = blankPlan(); await setCurrent({ planId: plan.id }); }
    }
    if (!plan) return null;
    if ((await fn(plan)) === false) return plan;
    await db.put(STORES.plans, plan);
    if (!silent) changed('plan');
    return plan;
  });
}

/** Reads that wait for any change still in flight, so a screen never paints a half-saved state. */
export const readPlan = () => inOrder(() => getCurrentPlan());
export const readList = () => inOrder(() => getCurrentList());

/** Same for the current shopping list (null if there isn't one). */
export function updateList(fn, { silent = false } = {}) {
  return inOrder(async () => {
    const list = await getCurrentList();
    if (!list) return null;
    if ((await fn(list)) === false) return list;
    await db.put(STORES.lists, list);
    if (!silent) changed('list');
    return list;
  });
}

// --- Plans ------------------------------------------------------------------
const blankPlan = () => ({ id: uid(), createdAt: Date.now(), meals: [] });

export async function getCurrentPlan() {
  const { planId } = await getCurrent();
  // No plan id yet (first start, or mid-reset): a blank plan, not a database error.
  return (planId && (await db.get(STORES.plans, planId))) || blankPlan();
}
export async function savePlan(plan, { silent = false } = {}) {
  await db.put(STORES.plans, plan);
  if (!silent) changed('plan');
}
/** All plans that have meals, newest first (the history). */
export async function listPlans() {
  const all = await db.getAll(STORES.plans);
  return all.filter((p) => p.meals.length).sort((a, b) => (b.builtAt || b.createdAt) - (a.builtAt || a.createdAt));
}
export async function newPlan() {
  const plan = blankPlan();
  await db.put(STORES.plans, plan);
  await setCurrent({ planId: plan.id });
  changed('plan');
  return plan;
}
export async function loadPlan(id) {
  const plan = await db.get(STORES.plans, id);
  if (!plan) return;
  await setCurrent({ planId: id, listId: plan.listId ?? null });
  changed('plan');
  changed('list');
}
export async function duplicatePlan(id) {
  const src = await db.get(STORES.plans, id);
  if (!src) return;
  const plan = { ...blankPlan(), meals: src.meals.map((m) => ({ ...m, id: uid() })) };
  await db.put(STORES.plans, plan);
  await setCurrent({ planId: plan.id });
  changed('plan');
}
export async function deletePlan(id) {
  const plan = await db.get(STORES.plans, id);
  await db.delete(STORES.plans, id);
  if (plan?.listId) await db.delete(STORES.lists, plan.listId);
  const cur = await getCurrent();
  if (cur.planId === id) await newPlan();
  changed('plan');
}

// --- Favourites -------------------------------------------------------------
export const listFavourites = async () => (await db.getAll(STORES.favourites)).sort((a, b) => a.name.localeCompare(b.name));
export async function isFavourite(name) {
  return (await listFavourites()).some((f) => keyOf(f.name) === keyOf(name));
}
export async function toggleFavourite(meal) {
  const favs = await listFavourites();
  const hit = favs.find((f) => keyOf(f.name) === keyOf(meal.name));
  if (hit) await db.delete(STORES.favourites, hit.id);
  else await db.put(STORES.favourites, { id: uid(), name: meal.name, portions: meal.portions, source: meal.source });
  changed('favourites');
  return !hit;
}

// --- Lists ------------------------------------------------------------------
export async function getCurrentList() {
  const { listId } = await getCurrent();
  return listId ? (await db.get(STORES.lists, listId)) || null : null;
}
export async function saveList(list, { silent = false } = {}) {
  await db.put(STORES.lists, list);
  await setCurrent({ listId: list.id });
  if (!silent) changed('list');
}
/** Store a freshly built list against the current plan. */
export async function createListForPlan(plan, items, pantry) {
  const list = { id: uid(), planId: plan.id, createdAt: Date.now(), items, pantry, retailer: (await getActiveRetailer()).id };
  await db.put(STORES.lists, list);
  if (plan.listId && plan.listId !== list.id) await db.delete(STORES.lists, plan.listId);
  // Tag the plan as it is now, not the copy we were handed: it may have been edited while building.
  await updatePlan((p) => { p.listId = list.id; p.builtAt = Date.now(); }, { silent: true, id: plan.id });
  await setCurrent({ listId: list.id, planId: plan.id });
  changed('list');
  return list;
}

// --- Stores -----------------------------------------------------------------
/** Your stores: the primary first, then by name. */
export const listStores = async () => (await db.getAll(STORES.stores)).sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)) || a.name.localeCompare(b.name));
export const getStore = (id) => db.get(STORES.stores, id);
export async function getActiveStore() {
  const { activeStoreId } = await getSettings();
  return (await getStore(activeStoreId)) || (await listStores())[0] || DEFAULT_STORE;
}
export async function saveStore(store) {
  // Make sure every category appears exactly once (new categories get appended).
  const order = [...new Set(store.order.filter((id) => CATEGORY_IDS.includes(id)))];
  for (const id of CATEGORY_IDS) if (!order.includes(id)) order.splice(order.length - 1, 0, id);
  await db.put(STORES.stores, { ...store, order });
  changed('stores');
}
/** The retailer of the store you're using now. */
export const getActiveRetailer = async () => retailerOfStore(await getActiveStore());

/**
 * A new store: a retailer and a branch ("Corner & Co", "Mill Lane"). It starts with that kind of store's default walking
 * order, labelled "default — calibrate to your branch" until you change it. (A plain name still works: older callers.)
 */
export async function createStore(arg) {
  const { retailer = null, branch = '', name = null } = typeof arg === 'string' ? { name: arg } : (arg || {});
  const rid = retailer || guessRetailer(name || '');
  const r = retailerOf(rid);
  const label = name || `${r.name}${branch ? ` ${branch}` : ''}`;
  const existing = await db.getAll(STORES.stores);
  const store = { id: uid(), name: label, retailer: rid, branch: branch || label.replace(r.name, '').trim(), primary: !existing.length, template: 'default', order: templateOrder(r.template), hidden: [...HIDDEN_BY_DEFAULT] };
  await saveStore(store);
  return store;
}
/** Make one store your primary (the others stay on your list). */
export async function setPrimaryStore(id) {
  for (const st of await db.getAll(STORES.stores)) if (Boolean(st.primary) !== (st.id === id)) await db.put(STORES.stores, { ...st, primary: st.id === id });
  changed('stores');
}
export async function deleteStore(id) {
  const gone = await db.get(STORES.stores, id);
  await db.delete(STORES.stores, id);
  const rest = await listStores();
  if (gone?.primary && rest[0]) await db.put(STORES.stores, { ...rest[0], primary: true });
  const s = await getSettings();
  if (s.activeStoreId === id) await saveSettings({ activeStoreId: rest[0]?.id });
  changed('stores');
}

// --- Price book -------------------------------------------------------------
// One price book per store: your prices (and the product you chose) at Orchard are not your prices at Corner & Co.
const pbKey = (retailer, term) => `${retailer || 'orchard'}|${keyOf(term)}`;
/** Your price for an item at a store (or null). */
export async function getPrice(term, retailer = 'orchard') {
  return (await db.get(STORES.priceBook, pbKey(retailer, term))) || (retailer === 'orchard' ? (await db.get(STORES.priceBook, keyOf(term))) || null : null);
}
/** Remember a price, and the product you chose (your preferred product at that store). */
export async function setPrice(term, price, productName = '', { retailer = 'orchard', productId = null, link = null } = {}) {
  await db.put(STORES.priceBook, { term: pbKey(retailer, term), item: keyOf(term), retailer, price, productName, ...(productId ? { productId } : {}), ...(link ? { link } : {}) });
  changed('pricebook');
}
/** The price book: every store's, or one store's. Each entry: { term (key), item, retailer, price, productName }. */
export const listPrices = async (retailer = null) => (await db.getAll(STORES.priceBook))
  .map((e) => (String(e.term).includes('|') ? e : { ...e, item: e.term, retailer: 'orchard' }))
  .filter((e) => !retailer || e.retailer === retailer)
  .sort((a, b) => (a.retailer || '').localeCompare(b.retailer || '') || (a.item || a.term).localeCompare(b.item || b.term));
export async function deletePrice(term) {
  await db.delete(STORES.priceBook, term);
  changed('pricebook');
}

// --- Category overrides -----------------------------------------------------
export async function getOverrides() {
  return Object.fromEntries((await db.getAll(STORES.overrides)).map((o) => [o.key, o]));
}
export async function setOverride(name, category) {
  await db.put(STORES.overrides, { key: keyOf(name), name, category });
  changed('overrides');
}
export async function deleteOverride(key) {
  await db.delete(STORES.overrides, key);
  changed('overrides');
}

// --- Your recipes (kept from links and pasted ingredients) --------------------------
export const listUserRecipes = async () => (await db.getAll(STORES.recipes)).sort((a, b) => a.name.localeCompare(b.name));
export async function saveUserRecipe(recipe) {
  await db.put(STORES.recipes, { ...recipe, createdAt: recipe.createdAt || Date.now() });
  changed('recipes');
}
export async function deleteUserRecipe(key) {
  await db.delete(STORES.recipes, key);
  changed('recipes');
}

// --- Deals and meal ideas (device-side copies; the server holds the daily lookup) -----------
const metaGet = async (key) => (await db.get(STORES.meta, key)) || null;

/** The last deals answer from the server, kept for a day so we don't ask again. */
export const getDealsCache = () => metaGet('dealsCache');
export const saveDealsCache = (value) => db.put(STORES.meta, { ...value, key: 'dealsCache' });

/** What you've said "not for me" to, and which filter chips are on. */
export async function getIdeaPrefs() {
  return { disliked: {}, chips: [], ...(await metaGet('ideaPrefs')) };
}
export async function saveIdeaPrefs(prefs) {
  await db.put(STORES.meta, { ...prefs, key: 'ideaPrefs' });
  changed('ideaPrefs');
}

/** The Fresh Picks recipe pool, as last fetched from the server ({ version, updatedAt, recipes[] }). */
export const getRecipePool = async () => { const v = await metaGet('recipePool'); if (!v) return null; const { key, ...rest } = v; return rest; };
export const saveRecipePool = (pool) => db.put(STORES.meta, { ...pool, key: 'recipePool' });
/** When each pool recipe was last shown (url → ms), so it isn't suggested again too soon. */
export const getRecipeHistory = async () => { const v = await metaGet('recipeHistory'); if (!v) return {}; const { key, ...rest } = v; return rest; };
export const saveRecipeHistory = (h) => db.put(STORES.meta, { ...h, key: 'recipeHistory' });
/** The last shuffle's picks with their score breakdowns, for Settings → Diagnostics ("why am I seeing this?"). */
export const getLastShuffle = async () => { const v = await metaGet('lastShuffle'); if (!v) return null; const { key, ...rest } = v; return rest; };
export const saveLastShuffle = (v) => db.put(STORES.meta, { ...v, key: 'lastShuffle' });

/** Photos looked up for recipes that don't bring their own (recipe-book meals…): name → { image, source, page, kind, at }. */
export async function getRecipePhotos() {
  const { key, ...rest } = (await metaGet('recipePhotos')) || {};
  return rest;
}
export async function saveRecipePhotos(map) {
  await db.put(STORES.meta, { ...map, key: 'recipePhotos' });
  changed('photos');
}

// --- Backup -----------------------------------------------------------------
export async function exportAll() {
  const out = { app: 'quick-shop', version: 1, exportedAt: new Date().toISOString() };
  for (const s of Object.values(STORES)) out[s] = await db.getAll(s);
  return out;
}
export async function importAll(data) {
  if (data?.app !== 'quick-shop') throw new Error('This is not a Quick Shop backup.');
  for (const s of Object.values(STORES)) if (Array.isArray(data[s])) await db.replaceAll(s, data[s]);
  await init();
  changed('all');
}
export async function resetAll() {
  for (const s of Object.values(STORES)) await db.clear(s);
  await init();
  changed('all');
}
