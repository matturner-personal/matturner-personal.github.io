/**
 * Minimal promise wrapper around IndexedDB.
 *
 * Every record carries `updatedAt` (ms) so a future sync layer can do
 * last-write-wins merging; nothing else here assumes a server.
 */
const DB_NAME = 'quick-shop-demo';
const DB_VERSION = 2; // v2: + recipes

export const STORES = {
  meta: 'meta',             // key/value: settings, current plan/list ids
  plans: 'plans',           // weekly plans (current + history)
  favourites: 'favourites', // saved meals
  lists: 'lists',           // generated shopping lists
  stores: 'stores',         // shops with their walking order
  priceBook: 'priceBook',   // user-entered prices, keyed by search term
  overrides: 'overrides',   // item -> category overrides, keyed by normalised name
  recipes: 'recipes',       // recipes kept from links and pasted ingredients, keyed by meal key
};

const KEYS = { meta: 'key', plans: 'id', favourites: 'id', lists: 'id', stores: 'id', priceBook: 'term', overrides: 'key', recipes: 'key' };

let dbPromise;

function open() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    // Creates whatever stores are missing, so upgrading keeps existing data.
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, keyPath] of Object.entries(KEYS)) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath });
      }
    };
    req.onsuccess = () => {
      const conn = req.result;
      // If a newer version of the app opens the database (in another tab, or
      // after an update), let go so its upgrade isn't blocked.
      conn.onversionchange = () => { conn.close(); dbPromise = undefined; };
      resolve(conn);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const result = fn(t.objectStore(store));
    t.oncomplete = () => resolve(result instanceof IDBRequest ? result.result : result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const db = {
  get: (store, key) => tx(store, 'readonly', (s) => s.get(key)),
  getAll: (store) => tx(store, 'readonly', (s) => s.getAll()),
  put: (store, value) => tx(store, 'readwrite', (s) => s.put({ ...value, updatedAt: Date.now() })),
  delete: (store, key) => tx(store, 'readwrite', (s) => s.delete(key)),
  clear: (store) => tx(store, 'readwrite', (s) => s.clear()),
  /** Replace a whole store's contents (used by import). */
  async replaceAll(store, values) {
    const db_ = await open();
    return new Promise((resolve, reject) => {
      const t = db_.transaction(store, 'readwrite');
      const s = t.objectStore(store);
      s.clear();
      for (const v of values) s.put(v);
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
  },
};
