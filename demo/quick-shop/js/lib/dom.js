/** Tiny DOM helpers: escaping and a tagged template that returns elements. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** html`<div>${x}</div>` -> DocumentFragment (values are NOT escaped; use esc()). */
export function frag(str) {
  const t = document.createElement('template');
  t.innerHTML = str.trim();
  return t.content;
}
export const el = (str) => frag(str).firstElementChild;

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function haptic(ms = 10) {
  try { navigator.vibrate?.(ms); } catch { /* unsupported */ }
}

/**
 * Whole-screen refreshes are triggered by things that happen in the background
 * (prices arriving, a look-up finishing). If one lands while a finger is
 * mid-tap, or while you're typing, the button or box is replaced under you and
 * the tap or keystroke is lost. calmRedraw() holds a refresh back until you've
 * lifted your finger (plus a moment for the tap to finish) and left the text box.
 *
 *   const calm = calmRedraw(main, draw);   // call calm.request() instead of draw(),
 *   …and inside draw(), after its awaits and before it paints:  if (calm.hold()) return;
 *   …and in the screen's cleanup: calm.dispose()
 */
export function calmRedraw(root, draw, { settleMs = 350 } = {}) {
  let down = false;
  let pending = false;
  let disposed = false; // once the screen is gone, late requests (a slow check finishing) do nothing
  let timer = null;
  const typing = () => {
    const a = document.activeElement;
    return root.contains(a) && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]), textarea');
  };
  const busy = () => down || typing();
  const flush = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!pending || disposed) return;
      if (busy()) return; // still busy: the next release / blur tries again
      pending = false;
      draw();
    }, settleMs);
  };
  const request = () => {
    if (disposed) return Promise.resolve();
    if (busy()) { pending = true; return Promise.resolve(); }
    pending = false;
    return draw();
  };
  /**
   * Ask this right before painting, after the screen has finished reading its data. If a finger went
   * down (or typing started) while it was reading, it answers true and the paint waits for the
   * release: replacing the page now would swallow the tap.   if (calm.hold()) return;
   */
  const hold = () => {
    if (disposed) return true;
    if (busy()) { pending = true; return true; }
    return false;
  };
  const onDown = () => { down = true; };
  const onUp = () => { down = false; if (pending) flush(); };
  root.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onUp, true);
  root.addEventListener('focusout', () => { if (pending) flush(); });
  return {
    request,
    hold,
    dispose() {
      disposed = true;
      clearTimeout(timer);
      root.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
    },
  };
}
