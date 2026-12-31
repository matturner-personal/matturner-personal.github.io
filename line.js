// The line. It is worked out from where things actually sit on the page, so it fits any screen,
// either way round, at any text size. Nodes, in page order:
//   .sig   the signature            [data-sig], and [data-cross] for the bar of the t. The line leaves from the foot of the t
//   .art   a drawing                [data-art], in a 160-wide box, entered at the top and left at the bottom
//   .via   a point to pass through  (hidden ones are skipped, so CSS decides the route)
const Line = (() => {
  const NS = 'http://www.w3.org/2000/svg', still = matchMedia('(prefers-reduced-motion: reduce)');
  let page = null, svg = null, segs = [], tip = null, total = 0, now = 0, goal = 0, speed = 0, pace = 1, raf = 0, last = 0, tipY = 0, box = '', first = true;
  const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const quiet = () => still.matches || document.documentElement.dataset.still;
  const col = (n, v) => getComputedStyle(n).getPropertyValue(v).trim();
  const place = (d, x, y, s) => d.replace(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g, (_, a, b) => `${(x + a * s).toFixed(1)} ${(y + b * s).toFixed(1)}`);
  const ends = (d) => { const p = d.match(/-?[\d.]+/g).map(Number); return [p[0], p[1], p.at(-2), p.at(-1)]; };

  function nodes() {
    const o = page.getBoundingClientRect(), out = [];
    for (const n of page.querySelectorAll('.sig,.art,.via')) {
      const r = n.getBoundingClientRect(); if (!r.width || col(n, '--via') === '0') continue;
      const x = r.left - o.left, y = r.top - o.top, ink = col(document.documentElement, '--ink');
      if (n.dataset.sig) { const d = place(n.dataset.sig, x, y, r.width / 330); out.push({ d, x: n.dataset.cross && place(n.dataset.cross, x, y, r.width / 330), e: ends(d), c: ink, side: 1 }); }
      else if (n.dataset.art) { const d = place(n.dataset.art, x, y, r.width / 160); out.push({ d, n, e: ends(d), c: col(n, '--c') || ink }); }
      else { const cx = x + r.width / 2, cy = y + r.height / 2; out.push({ e: [cx, cy, cx, cy], c: (n.matches('.start,.behind,.under') ? col(n, '--hl') : col(n, '--c')) || ink }); }
    }
    return out;
  }
  function join(a, b) {
    const [, , x0, y0] = a.e, [x1, y1] = b.e, dy = y1 - y0, dx = Math.abs(x1 - x0);
    if (a.side && dy < 60) return `M${x0} ${y0}C${x0 + dx * .45} ${y0 - dx * .045} ${x1 - dx * .45} ${y1} ${x1} ${y1}`;   // next stop is beside it: a gentle wave across
    if (a.side) { const k = Math.min(90, Math.max(24, dx * .55)); return `M${x0} ${y0}C${Math.min(x0 + k * .7, x1)} ${y0 - k * .07} ${x1} ${y0 + Math.min(28, dy * .2)} ${x1} ${y0 + Math.min(120, dy * .6)}L${x1} ${y1}`; }
    if (dx < 1) return `M${x0} ${y0}L${x1} ${y1}`;
    // cross over in one long, soft S. Only a very long drop falls straight first
    const h = Math.min(dy, Math.max(260, dx * 1.1)), ys = y1 - h, k = h * .54;
    return `M${x0} ${y0}${dy > h ? `L${x0} ${ys}` : ''}C${x0} ${ys + k} ${x1} ${y1 - k} ${x1} ${y1}`;
  }
  function build(p, keep) {
    page = p; svg?.remove(); segs = []; if (!page) return;
    const list = nodes(); if (list.length < 2) return;
    const W = page.clientWidth, H = page.offsetHeight;
    svg = el('svg', { class: 'thread', width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    const defs = svg.appendChild(el('defs', {})), ahead = svg.appendChild(el('g', { class: 'ghost' }));
    const add = (d, a, b, art) => {
      let stroke = a; const [x0, y0, x1, y1] = ends(d), flat = y1 < y0 + 60 && x1 - x0 > 120;
      if (a !== b && (flat || y1 > y0 + 1)) { const id = 'g' + segs.length, g = defs.appendChild(el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', ...(flat ? { x1: x0, y1: 0, x2: x1, y2: 0 } : { x1: 0, y1: y0, x2: 0, y2: y1 }) })); g.append(el('stop', { offset: .2, 'stop-color': a }), el('stop', { offset: .8, 'stop-color': b })); stroke = `url(#${id})`; }
      ahead.appendChild(el('path', { d, stroke })); segs.push({ q: svg.appendChild(el('path', { d, stroke })), a, c: b, art, y0: Math.min(y0, y1), y1: Math.max(y0, y1) });
    };
    // the bar of the t draws itself as the dot runs past the foot of the t, so the dot never has to go back for it
    const bar = (d, stroke) => { ahead.appendChild(el('path', { d, stroke })); segs.at(-1).bar = { q: svg.appendChild(el('path', { d, stroke })), d }; };
    list.forEach((n, i) => { if (i) add(join(list[i - 1], n), list[i - 1].c, n.c); if (n.d) add(n.d, n.c, n.c, n.n); if (n.x) bar(n.x, n.c); });
    page.appendChild(svg);
    total = 0; for (const s of segs) { s.len = s.q.getTotalLength(); s.at = total; total += s.len; s.bits = s.art ? bits(s) : []; if (s.bar) foot(s); }
    tip = svg.appendChild(el('circle', { class: 'tip', r: 9 })); box = W + 'x' + H; pace = Math.max(1, Math.min(1.9, W / 560)); speed = 0;
    if (quiet()) { now = goal = total; paint(); return; }
    if (!keep) { now = goal = 0; } else if (first) now = Math.min(now, total); else { goal = 0; goal = now = reach(); }
    paint(); aim();
  }
  // the lowest point after the top of the t (the bar crosses there): that is when the bar starts
  function foot(s) {
    const [bx, by, ex] = ends(s.bar.d), mid = (bx + ex) / 2, p = (l) => s.q.getPointAtLength(l), step = s.len / 240; let l = s.len, low = -1, at = s.len;
    for (; l > 0; l -= step) { const c = p(l); if (c.y < by && Math.abs(c.x - mid) < (ex - bx)) break; if (c.y > low) { low = c.y; at = l; } }
    s.bar.at = at; s.bar.len = s.bar.q.getTotalLength(); s.bar.q.style.display = 'none';
  }
  // the finer details of a drawing: find the moment the line comes past each one
  function bits(s) {
    const all = [...s.art.querySelectorAll('[data-n]')]; if (!all.length) return all;
    const r = s.art.getBoundingClientRect(), o = page.getBoundingClientRect(), k = r.width / 160, pts = [];
    for (let i = 0; i <= 90; i++) { const l = s.len * i / 90, p = s.q.getPointAtLength(l); pts.push([(p.x - r.left + o.left) / k, (p.y - r.top + o.top) / k, l]); }
    return all.map((e) => { const [x, y] = e.dataset.n.split(' ').map(Number); let best = 1e9, at = 0; for (const [a, b, l] of pts) { const d = Math.hypot(a - x, b - y); if (d < best - 4) { best = d; at = l; } } return { e, at }; });
  }
  // how much of the line should be there by now. Each stretch, plain or a drawing, fills evenly as you scroll past it
  function reach() {
    const top = -page.getBoundingClientRect().top, y = top + innerHeight * .72; if (scrollY + innerHeight >= document.documentElement.scrollHeight - 8) return total;
    let g = 0; for (const s of segs) { if (y >= s.y1) g = s.at + s.len; else { if (y > s.y0) g = s.at + s.len * (y - s.y0) / (s.y1 - s.y0); break; } }
    return Math.max(g, goal);                                          // what is drawn stays drawn
  }
  function aim() {
    if (!segs.length || quiet()) return;
    goal = reach();
    const top = -page.getBoundingClientRect().top; let past = 0; for (const s of segs) if (s.y1 < top - 20) past = s.at + s.len;
    if (now < past) { now = past; paint(); }                           // nobody can see up there, so don't make them wait for it
    if (!raf && goal - now > .5) { last = 0; raf = requestAnimationFrame(tick); }
  }
  // A pen, not a rocket: it eases in, holds a steady pace, and eases out. Falling behind only makes it a little quicker
  function tick(t) {
    const dt = last ? Math.min(40, t - last) / 1000 : .016; last = t;
    const gap = goal - now, high = Math.max(0, Math.min(1, 1 - (tipY + page.getBoundingClientRect().top) / (innerHeight * .4)));   // 1 when the tip is about to be left behind at the top of the screen
    const top = (first ? 950 : 1250 + 1150 * Math.min(1, gap / 2600) + 2300 * high * high) * pace, pull = 22 * gap - 9.4 * speed;
    speed = Math.max(0, Math.min(top, speed + Math.min(pull, 5200 * pace) * dt));
    now = Math.min(goal, now + speed * dt); if (gap < .6) { now = goal; speed = 0; }
    paint(); if (now === goal && now > 0) first = false;
    raf = now === goal ? 0 : requestAnimationFrame(tick);
  }
  function paint() {
    let at = null;
    for (const s of segs) {
      const l = Math.max(0, Math.min(s.len, now - s.at)), f = l <= 0 && s.len > .5 ? 0 : l >= s.len - .5 ? 2 : 1;
      if (f !== s.f || f === 1) { s.q.style.display = f ? '' : 'none'; s.q.style.strokeDasharray = f === 1 ? `${l} ${s.len + 20}` : ''; s.f = f; for (const b of s.bits) if (b.in !== (f === 2 || l > b.at)) b.e.classList.toggle('in', b.in = f === 2 || l > b.at); }
      if (f === 1 || (l > 0 && now <= s.at + s.len)) at = [s, l];
      if (s.bar && s.bar.on !== (l >= s.bar.at)) {
        const { q, len } = s.bar; s.bar.on = l >= s.bar.at; q.style.display = s.bar.on ? '' : 'none';
        if (s.bar.on && f === 1 && !quiet()) q.animate([{ strokeDasharray: `0 ${len + 20}` }, { strokeDasharray: `${len} ${len + 20}` }], { duration: 300, easing: 'cubic-bezier(.4, 0, .3, 1)' });
      }
    }
    if (at) { const p = at[0].q.getPointAtLength(at[1]); tipY = p.y; tip.setAttribute('cx', p.x); tip.setAttribute('cy', p.y); tip.setAttribute('fill', at[1] < at[0].len * .5 ? at[0].a : at[0].c); }
    tip.style.display = now <= 0 || now >= total ? 'none' : '';
  }
  let wait = 0;
  const again = () => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => { if (page && box !== page.clientWidth + 'x' + page.offsetHeight) build(page, true); }); };
  addEventListener('scroll', () => { first = false; aim(); }, { passive: true }); addEventListener('resize', () => { again(); aim(); });
  still.addEventListener('change', () => build(page, true));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => build(page, true));
  new MutationObserver(() => build(page, true)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const sizes = new ResizeObserver(again);
  const seen = 'IntersectionObserver' in window ? new IntersectionObserver((l) => l.forEach((e) => e.target.classList.toggle('near', e.isIntersecting))) : null;   // lights and smoke only move while you can see them
  document.fonts?.ready.then(() => build(page, true));
  return { show(p) { sizes.disconnect(); seen?.disconnect(); build(p); if (p) { sizes.observe(p); p.querySelectorAll('.art').forEach((a) => seen?.observe(a)); } } };
})();
