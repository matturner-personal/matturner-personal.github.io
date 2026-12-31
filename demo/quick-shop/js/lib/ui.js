/** Shared UI pieces: bottom sheets, action sheets, toasts, steppers. */
import { el, esc } from './dom.js';
import { icon } from './icons.js';

// --- Bottom sheet (native <dialog> for focus trapping + Esc) -----------------
export function sheet({ title, body, onClose, actions = '' }) {
  const dlg = el(`
    <dialog class="sheet" aria-labelledby="sheet-title">
      <div class="sheet-inner">
        <header class="sheet-head">
          <h2 id="sheet-title">${esc(title)}</h2>
          <button class="icon-btn sheet-close" type="button" aria-label="Close">${icon('x', 20)}</button>
        </header>
        <div class="sheet-body"></div>
        ${actions ? `<footer class="sheet-foot">${actions}</footer>` : ''}
      </div>
    </dialog>`);
  const bodyEl = dlg.querySelector('.sheet-body');
  if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.append(body);
  // Pressing Enter / Go / Done only submits a form that has a submit button
  // (or exactly one text box). Sheet forms have several fields and keep their
  // main button in the footer, so Enter did nothing. Give each such form an
  // invisible submit button. Not display:none: iOS ignores hidden ones.
  for (const form of bodyEl.querySelectorAll('form')) {
    // Our own code checks the fields. Without this, a hidden field with an odd
    // value (a half-typed link, a price like 1.234) silently blocks Enter.
    form.noValidate = true;
    if (!form.querySelector('button[type="submit"], input[type="submit"]')) {
      form.insertAdjacentHTML('beforeend', '<button type="submit" class="visually-hidden" tabindex="-1" aria-hidden="true"></button>');
    }
  }
  document.body.append(dlg);

  let closed = false;
  const close = (value) => {
    if (closed) return;
    closed = true;
    dlg.classList.add('closing');
    const done = () => { dlg.close(); dlg.remove(); onClose?.(value); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else setTimeout(done, 200);
  };
  dlg.querySelector('.sheet-close').addEventListener('click', () => close());
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); }); // backdrop tap
  dlg.showModal();
  return { dialog: dlg, body: bodyEl, close };
}

/** iOS-style action sheet. options: [{ label, icon?, destructive?, value }] */
export function actionSheet({ title, options }) {
  return new Promise((resolve) => {
    const body = el(`<div class="card action-list">${options.map((o, i) => `
      <button type="button" class="row row-btn ${o.destructive ? 'destructive' : ''}" data-i="${i}">
        ${o.icon ? icon(o.icon, 20) : ''}<span>${esc(o.label)}</span>
      </button>`).join('')}</div>`);
    const s = sheet({ title, body, onClose: (v) => resolve(v ?? null) });
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]');
      if (b) s.close(options[Number(b.dataset.i)].value);
    });
  });
}

export function confirmSheet({ title, message, confirmLabel = 'Confirm', destructive = false }) {
  return new Promise((resolve) => {
    const s = sheet({
      title,
      body: `<p class="sheet-text">${esc(message)}</p>`,
      actions: `<button type="button" class="btn ${destructive ? 'btn-destructive' : 'btn-primary'} btn-block" data-ok>${esc(confirmLabel)}</button>`,
      onClose: (v) => resolve(Boolean(v)),
    });
    s.dialog.querySelector('[data-ok]').addEventListener('click', () => s.close(true));
  });
}

// --- Toast --------------------------------------------------------------------
let toastTimer;
export function toast(message, { action, onAction, actions = null, duration = 4000 } = {}) {
  let host = document.getElementById('toast');
  host.innerHTML = '';
  clearTimeout(toastTimer);
  const list = actions || (action ? [{ label: action, onAction }] : []); // one action ("Undo"), or several ("Undo", "Never show")
  const t = el(`<div class="toast" role="status">
      <span>${esc(message)}</span>
      ${list.map((a, i) => `<button type="button" class="toast-action" data-i="${i}">${esc(a.label)}</button>`).join('')}
    </div>`);
  host.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  const hide = () => { t.classList.remove('show'); setTimeout(() => t.remove(), 250); };
  t.querySelectorAll('.toast-action').forEach((b) => b.addEventListener('click', () => { clearTimeout(toastTimer); hide(); list[Number(b.dataset.i)]?.onAction?.(); }));
  toastTimer = setTimeout(hide, duration);
}

// --- Stepper ------------------------------------------------------------------
export function stepperHtml({ value, label, min = 1, max = 50, name = 'step' }) {
  return `<div class="stepper" role="group" aria-label="${esc(label)}" data-stepper="${esc(name)}" data-min="${min}" data-max="${max}">
    <button type="button" class="stepper-btn" data-delta="-1" aria-label="Decrease ${esc(label.toLowerCase())}" ${value <= min ? 'disabled' : ''}>${icon('minus', 18)}</button>
    <output class="stepper-val" aria-live="polite">${value}</output>
    <button type="button" class="stepper-btn" data-delta="1" aria-label="Increase ${esc(label.toLowerCase())}" ${value >= max ? 'disabled' : ''}>${icon('plus', 18)}</button>
  </div>`;
}

/** Read the stepper's next value after a click; returns null if not a stepper click. */
export function stepperClick(e) {
  const btn = e.target.closest('.stepper-btn');
  if (!btn) return null;
  const st = btn.closest('[data-stepper]');
  const out = st.querySelector('output');
  const next = Math.min(Number(st.dataset.max), Math.max(Number(st.dataset.min), Number(out.textContent) + Number(btn.dataset.delta)));
  out.textContent = next;
  st.querySelector('[data-delta="-1"]').disabled = next <= Number(st.dataset.min);
  st.querySelector('[data-delta="1"]').disabled = next >= Number(st.dataset.max);
  return { name: st.dataset.stepper, value: next, el: st };
}

/** Skeleton rows for loading states. */
export const skeletonRows = (n = 4) => Array.from({ length: n }, (_, i) => `
  <div class="row skeleton-row" aria-hidden="true">
    <span class="sk sk-circle"></span>
    <span class="sk-lines"><span class="sk" style="width:${55 + ((i * 17) % 30)}%"></span><span class="sk sk-sm" style="width:${30 + ((i * 11) % 20)}%"></span></span>
    <span class="sk sk-price"></span>
  </div>`).join('');

/** Size a price input to its contents so the £ sits right next to the number. */
export function autosizeMoney(input) {
  const fit = () => {
    const v = input.value || input.placeholder || '';
    const width = v.length - (v.includes('.') ? 0.55 : 0) + 0.35; // "." is narrower than 1ch
    input.style.width = `${Math.max(3, width)}ch`;
  };
  input.addEventListener('input', fit);
  fit();
}

/** Drop context-specific toasts (ones with an Undo) when leaving a screen. */
export function clearActionToasts() {
  const host = document.getElementById('toast');
  if (host?.querySelector('.toast-action')) host.innerHTML = '';
}
