/**
 * A small record of the last build and price lookup, kept on this device to help when something looks wrong.
 */
const KEY = 'qs-diag';

export function readLocalDiag() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export function recordLocal(kind, entry) {
  try {
    const all = readLocalDiag();
    all[kind] = { at: new Date().toISOString(), ...entry };
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage full or disabled: diagnostics are best-effort */ }
}

/** The more recent of two records (each has an ISO `at`). */
export const newer = (a, b) => (!a ? b : !b ? a : (a.at > b.at ? a : b));
