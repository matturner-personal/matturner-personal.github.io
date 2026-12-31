// Moving between pages, the screen galleries, and installing. Without this file the site is one long page that still reads fine.
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
  const pages = new Map($$('.page').map((p) => [p.id, p])), places = new Map();
  let here = null, clicked = false, back = '';
  history.scrollRestoration = 'manual';

  // ---------- pages ----------
  function show(first) {
    if (location.hash === '#paris-plan') history.replaceState(history.state, '', '#pocket-trip');   // its old name
    const id = decodeURIComponent(location.hash.slice(1)), p = pages.get(id) || pages.get('home');
    if (p === here) { if (clicked) scrollTo({ top: 0, behavior: 'smooth' }); clicked = false; return; }
    here?.classList.remove('on'); p.classList.add('on'); here = p;
    root.classList.toggle('athero', p.id === 'home');
    document.title = p.id === 'home' ? 'Made by Mat' : `${p.dataset.title} · Made by Mat`;
    const bar = $('#bar'); bar.style.setProperty('--bar', p.dataset.bar || ''); bar.style.setProperty('--barink', p.dataset.ink || '');
    for (const m of $$('meta[name=theme-color]')) { m.dataset.own ??= m.content; m.content = p.dataset.bar || m.dataset.own; }
    // a tapped link starts at the top; Back returns to where you were
    const was = first ? null : places.get(p.id);
    if (back && was == null) $(`[data-stop="${back}"]`).scrollIntoView({ block: 'start' }); else scrollTo(0, clicked || first ? 0 : was || 0);
    back = '';
    if (!first) { ($('h1', p) || $('#content')).focus({ preventScroll: true }); $('#say').textContent = p.dataset.title; }
    clicked = false; Line.show(p); $$('.gal', p).forEach(arrows); look(true);
    Stats.page(p.id === 'home' ? '/' : `/${p.id}`, p.id === 'home' ? 'Home' : p.dataset.title);
  }
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return;
    if (a.id === 'totop') { e.preventDefault(); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); ($('h1', here) || $('#content')).focus({ preventScroll: true }); return; }
    if (a.classList.contains('skip')) { e.preventDefault(); $('#content').focus(); return; }
    // "Back to all apps" returns to where you were, or to this app's place on the home page if you came straight here
    if ('back' in a.dataset) { back = here.id; return; }
    clicked = true; if (a.hash === location.hash || (a.hash === '#home' && !location.hash)) { e.preventDefault(); show(); } });
  addEventListener('hashchange', () => show());
  // The banner fills in once the big signature has gone. The links under the introduction wait for their turn: as they reach the banner
  // they lose their words, and the icons slide up into its right-hand end. Scrolling back undoes it.
  const bar = $('#bar'), row = $('.hero .me'), nav = $('.topnav'), more = $('#more'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const spots = (e) => $$('svg', e).map((x) => x.getBoundingClientRect());
  function look(jump) {
    if (here?.id !== 'home') { root.classList.remove('greet'); return; }
    root.classList.toggle('athero', $('.sig').getBoundingClientRect().bottom > bar.offsetHeight * .7);
    more.classList.toggle('gone', scrollY > 24);
    const r = row.getBoundingClientRect(), up = r.top + r.height / 2 > bar.offsetHeight + 12;
    if (up === root.classList.contains('greet')) return;
    const from = spots(up ? nav : row); root.classList.toggle('greet', up);
    if (jump === true || calm.matches || root.dataset.still) return;
    const list = up ? row : nav, to = spots(list);
    $$('svg', list).forEach((x, i) => x.animate([{ transform: `translate(${from[i].left - to[i].left}px, ${Math.max(-64, Math.min(64, from[i].top - to[i].top))}px)` }, { transform: 'none' }], { duration: 420 + i * 50, easing: 'cubic-bezier(.3, .7, .2, 1)' }));
  }
  let t = 0;
  more.onclick = () => $('.stop').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
  addEventListener('scroll', () => { look(); clearTimeout(t); const p = here; t = setTimeout(() => { if (p === here) places.set(p.id, scrollY); }, 90); }, { passive: true });

  // ---------- galleries ----------
  const go = (s, dir) => { const w = s.firstElementChild.getBoundingClientRect().width + (parseFloat(getComputedStyle(s).columnGap) || 0); s.scrollBy({ left: dir * w, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  function arrows(g) { const s = $('.strip', g), room = s.scrollWidth - s.clientWidth; g.classList.toggle('more', room > 8); const [a, b] = $$('.gbtn button', g); a.disabled = s.scrollLeft < 8; b.disabled = s.scrollLeft > room - 8; }
  const fit = new ResizeObserver((l) => l.forEach((x) => arrows(x.target.closest('.gal'))));
  for (const g of $$('.gal')) { const s = $('.strip', g); fit.observe(s); s.addEventListener('scroll', () => arrows(g), { passive: true });
    s.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && e.target === s) { e.preventDefault(); go(s, d); } });
    g.addEventListener('click', (e) => { const d = e.target.closest('[data-dir]'), z = e.target.closest('[data-zoom]'); if (d) go(s, +d.dataset.dir); if (z) open(g, +z.dataset.zoom); }); }

  const zoom = $('#zoom'), zs = $('.z-strip', zoom); let caps = [], from = null;
  const at = () => Math.round(zs.scrollLeft / Math.max(1, zs.clientWidth));
  const mark = () => { const i = at(); $('.z-cap', zoom).textContent = caps[i] ? `${caps[i]} (${i + 1} of ${caps.length})` : ''; $('.z-prev', zoom).hidden = i <= 0; $('.z-next', zoom).hidden = i >= caps.length - 1; };
  const to = (i, soft = true) => zs.scrollTo({ left: i * zs.clientWidth, behavior: soft && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
  function open(g, i) {
    from = $$('[data-zoom]', g)[i]; caps = $$('figcaption', g).map((c) => c.textContent);
    zs.replaceChildren(...$$('figure img', g).map((m, k) => { const d = document.createElement('div'), n = new Image(390, 844); n.src = m.getAttribute('src').replace('-s.webp', '.webp'); n.alt = $$('[data-zoom]', g)[k].getAttribute('aria-label').replace('Enlarge: ', ''); d.append(n); return d; }));
    zoom.showModal(); to(i, false); mark();
  }
  zs.addEventListener('scroll', mark, { passive: true });
  $('.z-close', zoom).onclick = () => zoom.close(); $('.z-prev', zoom).onclick = () => to(at() - 1); $('.z-next', zoom).onclick = () => to(at() + 1);
  zoom.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); to(at() + d); } });
  zs.addEventListener('click', (e) => { if (e.target.tagName !== 'IMG') zoom.close(); });
  zoom.addEventListener('close', () => from?.focus());
  let turn = 0; addEventListener('resize', () => { if (!zoom.open) return; const i = turn ||= at() + 1; clearTimeout(turn.t); setTimeout(() => { to(i - 1, false); mark(); turn = 0; }, 120); });

  // ---------- trying an app ----------
  // On a phone in the browser a demo simply opens. On bigger screens, in the installed site and in previews it opens here in a phone, so there is always a way back.
  const box = $('#try'), framed = self !== top;
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-demo]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const own = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (!framed && !own && !matchMedia('(min-width:700px) and (min-height:560px)').matches) return;
    e.preventDefault(); const f = document.createElement('iframe'), href = a.getAttribute('href');
    f.title = a.dataset.demo; f.src = href + 'index.html'; f.allow = 'clipboard-write; fullscreen';
    f.onload = () => { try { const c = f.contentDocument.createElement('style'); c.textContent = '*{scrollbar-width:none}'; f.contentDocument.head.append(c); } catch { /* fine with a scrollbar */ } };   // a phone has no scrollbars
    $('#t-name').textContent = a.dataset.demo; const full = $('.t-full', box); full.href = href; full.hidden = framed;
    $('.t-phone', box).replaceChildren(f); box.showModal(); from = a;
  });
  $('.t-close', box).onclick = () => box.close();
  box.addEventListener('close', () => { $('.t-phone', box).replaceChildren(); from?.focus(); });

  // ---------- counting visits (see stats.js) ----------
  // how far down the home page people get, which code they open, and which screens they enlarge
  const seen = new IntersectionObserver((l) => l.forEach((x) => { if (!x.isIntersecting) return; seen.unobserve(x.target); Stats.did(x.target.dataset.seen); }), { threshold: .35 });
  $$('[data-seen]').forEach((x) => seen.observe(x));
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[target=_blank]'), z = e.target.closest('[data-zoom]');
    if (a && /linkedin\.com/.test(a.href)) Stats.did('Opened LinkedIn');
    else if (a && /github\.com/.test(a.href)) Stats.did(a.dataset.code ? 'Opened the code' : 'Opened GitHub', a.dataset.code ? { app: a.dataset.code } : undefined);
    if (z) Stats.did('Enlarged a screen', { app: here.dataset.title });
  });
  const note = $('#note'), privacy = $('#privacy');
  privacy.onclick = () => { note.hidden = !note.hidden; privacy.setAttribute('aria-expanded', !note.hidden); if (!note.hidden) note.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); };
  const count = $('#count'), told = () => { const o = Stats.out(); count.textContent = o ? 'You’re left out. Count me again' : 'Leave me out'; };
  count.onclick = () => { Stats.leave(!Stats.out()); told(); }; told();

  // ---------- on the home screen ----------
  try {
    if (self === top && 'serviceWorker' in navigator && /^https:|localhost/.test(location.href)) navigator.serviceWorker.register('sw.js').catch(() => {});
    const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (self === top && !app && /iPhone|iPad/.test(navigator.userAgent)) $('#ios').hidden = false;
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); const b = $('#install'); b.hidden = false; b.onclick = () => { e.prompt(); b.hidden = true; }; });
  } catch { /* some frames refuse; the site doesn't need it */ }

  show(true);
}
