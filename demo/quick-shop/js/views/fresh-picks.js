/**
 * Fresh Picks (formerly "Deals of the week"): the card on the Plan screen.
 *
 * Tap shuffle → three great recipes, instantly. They come from a local pool of real recipes from several sites (in this
 * demo, all from kitchen.js), kept on the phone and refreshed in
 * the background (lib/pool.js). Each shuffle ranks the whole pool (lib/pool-rank.js): rating, what's in season, the
 * active store's member prices (a boost, never a requirement), time, family fit, variety, your diet and what you've
 * seen lately; then mixes the three: one deal-led, one seasonal, one crowd-pleaser, no protein twice, at most two from
 * one site, and never a recipe from the set before.
 *
 * Per card: Add, "Not now" (snooze: 2 weeks by default), and ⋯ / long-press for "Don't suggest again" and "Why am I
 * seeing this?". Swipe a card away to skip it (this session). Chips combine (Deals + Seasonal + Veggie…). It never runs
 * dry: when filters and rejections leave too few, it widens and says so, and asks the server for more recipes in the
 * background. Nothing on the tap path touches the network.
 *
 * The component owns its own DOM, so the Plan screen refreshing never interrupts an animation or a swipe.
 */
import { icon } from '../lib/icons.js';
import { esc, el, haptic } from '../lib/dom.js';
import { toast, stepperHtml, stepperClick, actionSheet, sheet } from '../lib/ui.js';
import { loadDeals } from '../lib/deals.js';
import { dealTag, endsPhrase, dealsSummary } from '../lib/deal-format.js';
import { FILTERS } from '../lib/ideas.js';
import { ideaFromPick, snoozeIdea, neverIdea, restoreIdea, snoozeDays, saveChips, addIdeaToPlan } from '../lib/ideas-flow.js';
import { pickSet, rejectionEntry, enrich, recipeId } from '../lib/pool-rank.js';
import { loadPool, refreshPool, poolIsStale, prefetchImages } from '../lib/pool.js';
import { getIdeaPrefs, getDietPrefs, getSettings, saveSettings, getRecipeHistory, saveRecipeHistory, saveLastShuffle, getActiveRetailer, bus } from '../lib/repo.js';
import { openMealSheet } from './meal-sheet.js';
import { mealFacts, ideaSource, siteName } from '../lib/meal-model.js';
import { dietTagsHtml, conflictTagsHtml, photoHtml, productLinkHtml, minutesText, safeUrl } from '../lib/view-bits.js';
import { checkedLabel } from '../lib/loyal.js';
import { money } from '../lib/format.js';

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The session: lives until the page is reloaded, so leaving Plan and coming back keeps your place.
const S = {
  open: false,
  shown: [],               // the cards on the table
  sessionSeen: new Map(),  // recipe id → when it was shown this session (never repeated until the pool runs out)
  sessionSnoozed: new Set(), // "Not now" when Settings says "this session only"
  lastSet: [],             // the set before this one: never shown again straight away
  portions: new Map(),
  chips: new Set(),
  pool: null,              // { version, updatedAt, recipes[] } from the phone's cache
  deals: null,             // loadDeals() answer (cached on the phone)
  history: {},             // url → last shown (any session)
  rejected: {},            // recipe id → { name, at, kind: 'snooze' | 'never', until, … }
  similarEcho: true,
  scheme: 'Orchard Card',        // the active store's loyalty scheme (Orchard Card, Corner Points…)
  storeId: null,
  hasLoyalty: true,        // the store has member prices (no Deals chip at Penny Basket)
  prefs: { needs: [], avoid: [], hideConflicts: true },
  note: '',
  quiet: '',               // "Couldn't refresh: showing the last saved recipes"
  refreshing: false,
  lastLatency: null,
  lastDragAt: 0,
};

const FRAME = `
  <div class="card shuffle-head-card">
    <div class="shuffle-head">
      <button type="button" class="shuffle-titles" data-act="toggle" aria-expanded="false" aria-controls="shuffle-body">
        <span class="shuffle-title" id="fresh-h">Fresh Picks</span>
        <span class="shuffle-sub" id="deals-sub" role="status" aria-live="polite"></span>
      </button>
      <button type="button" class="icon-btn shuffle-btn" data-act="shuffle" aria-label="Shuffle Fresh Picks">${icon('shuffle', 22)}</button>
    </div>
  </div>
  <div class="shuffle-body" id="shuffle-body" hidden>
    <div class="chips filter-chips" role="group" aria-label="Filter ideas">
      ${FILTERS.map((f) => `<button type="button" class="chip filter-chip" data-chip="${f.id}" aria-pressed="false">${f.id === 'deals' ? `${icon('tag', 14)}<span class="chip-scheme">Deals</span>` : esc(f.label)}</button>`).join('')}
    </div>
    <div class="idea-cards" id="idea-cards" aria-live="off"></div>
    <p class="shuffle-note" id="shuffle-note" role="status" aria-live="polite"></p>
    <div class="shuffle-foot" id="shuffle-foot"></div>
  </div>`;

function savingLine(idea) {
  if (idea.saving > 0.004) return `Save ${money(idea.saving)}${idea.member ? ` with ${S.scheme}` : ''} this week`;
  if (idea.dealsUsed.length) return "Uses this week's offers";
  return '';
}
const stars = (r) => (r?.value ? `★ ${r.value.toFixed(1)}${r.count ? ` (${r.count >= 1000 ? `${Math.round(r.count / 100) / 10}k` : r.count})` : ''}` : '');

function cardHtml(idea) {
  const portions = S.portions.get(idea.key) ?? 2;
  const source = idea.sourceName || siteName(idea.site);
  const meta = [source, idea.minutes ? minutesText(idea.minutes) : null, idea.servings ? `Serves ${idea.servings}` : null, stars(idea.rating)].filter(Boolean).join(' · ');
  const saving = savingLine(idea);
  const facts = mealFacts(ideaSource(idea), S.prefs, portions);
  const tags = [conflictTagsHtml(facts.conflicts, { max: 2 }), dietTagsHtml(facts.tags, { max: 3 })].join('');
  const used = idea.dealsUsed.slice(0, 2).map((d) => {
    const ends = endsPhrase(d);
    return `<li class="deal-tag">${icon('tag', 14)}<span>Uses ${esc(dealTag(d).replace(/^(.)/, (c) => c.toLowerCase()))}${ends ? ` · ${esc(ends)}` : ''}</span>${productLinkHtml(d)}</li>`;
  }).join('');
  const season = idea.inSeason.length ? `<p class="in-season">${icon('sparkles', 13)}<span>In season: ${esc(idea.inSeason.slice(0, 3).join(', '))}</span></p>` : '';
  const href = safeUrl(idea.url);
  return `<article class="idea-card has-photo" data-key="${esc(idea.key)}" role="group" aria-label="${esc(idea.name)}, from ${esc(source)}" tabindex="0" aria-keyshortcuts="Delete">
    <button type="button" class="visually-hidden" data-act="skip">Skip ${esc(idea.name)}</button>
    <button type="button" class="idea-open idea-photo" data-act="open" tabindex="-1" aria-hidden="true">${photoHtml({ src: idea.image, name: idea.name, ratio: '16x9', width: 640 })}</button>
    ${saving ? `<p class="idea-saving">${esc(saving)}</p>` : ''}
    <h3 class="idea-h"><button type="button" class="idea-open" data-act="open" aria-label="Details: ${esc(idea.name)}"><span class="idea-name">${esc(idea.name)}</span><span class="idea-meta">${esc(meta)}</span></button></h3>
    ${season}
    ${used ? `<ul class="idea-deals" aria-label="Deal items it uses">${used}</ul>` : ''}
    ${href ? `<a class="idea-source" href="${esc(href)}" target="_blank" rel="noopener noreferrer">View recipe on ${esc(source)} ${icon('external', 14)}</a>` : ''}
    ${tags ? `<div class="diet-tags">${tags}</div>` : ''}
    <div class="idea-actions">
      <button type="button" class="btn btn-sm idea-notnow" data-act="notnow" aria-label="Not now: ${esc(idea.name)}">Not now</button>
      <button type="button" class="icon-btn idea-more" data-act="more" aria-label="More for ${esc(idea.name)}" aria-haspopup="dialog">${icon('more', 20)}</button>
      <span class="spacer"></span>
      ${stepperHtml({ value: portions, label: `Portions of ${idea.name}`, name: idea.key, max: 12 })}
      <button type="button" class="btn btn-primary" data-act="add">Add</button>
    </div>
  </article>`;
}

const skeletonHtml = (n = 3) => Array.from({ length: n }, () => `
  <div class="idea-card idea-skeleton" aria-hidden="true">
    <span class="sk" style="width:100%;aspect-ratio:2/1;height:auto;border-radius:12px"></span>
    <span class="sk" style="width:62%;height:18px;margin-top:14px"></span>
    <span class="sk" style="width:42%;margin-top:12px"></span>
    <span class="sk" style="width:100%;height:44px;margin-top:18px;border-radius:22px"></span>
  </div>`).join('');

export function mountFreshPicks(root) {
  let alive = true;
  let busy = false;
  let pending = 0;
  root.innerHTML = FRAME;
  const $ = (sel) => root.querySelector(sel);
  const cardsEl = $('#idea-cards');
  const cardEl = (idea) => el(cardHtml(idea));
  const dealsList = () => (S.deals?.status === 'ok' ? S.deals.deals || [] : []);
  const poolSize = () => S.pool?.recipes?.length || 0;

  // --- Words ------------------------------------------------------------------------------------------------------
  function subtitle() {
    if (S.deals?.status === 'off') return 'Great recipes for this week. Tap shuffle.';
    if (dealsList().length) return dealsSummary(dealsList());
    if (!poolSize() && S.refreshing) return 'Getting recipes ready…';
    if (S.deals?.status === 'unsupported') return `${S.deals.storeName || 'This store'} has no offer data here: great recipes anyway`;
    if (S.deals?.status === 'empty') return `No ${S.scheme} offers on your staples right now: great recipes anyway`;
    if (S.deals?.status === 'unavailable') return `Couldn't check ${S.deals.storeName || 'the store'}'s offers: great recipes anyway`;
    return 'Great recipes for this week, with what’s in season. Tap shuffle.';
  }
  const timeOf = (iso) => (iso ? checkedLabel(iso) : null);

  function paintChrome() {
    $('#deals-sub').textContent = subtitle();
    $('[data-act="toggle"]').setAttribute('aria-expanded', String(S.open));
    $('#shuffle-body').hidden = !S.open;
    for (const chip of root.querySelectorAll('[data-chip]')) {
      chip.setAttribute('aria-pressed', String(S.chips.has(chip.dataset.chip)));
      if (chip.dataset.chip === 'deals') {
        // Labelled with the store's own scheme (Orchard Card, Corner Points…); hidden when the store has no offer data.
        chip.querySelector('.chip-scheme').textContent = S.scheme;
        chip.setAttribute('aria-label', `${S.scheme} deals only`);
        chip.hidden = S.deals?.status === 'unsupported' || S.deals?.status === 'off' || !S.hasLoyalty;
      }
    }
    $('#shuffle-note').textContent = [S.note, S.quiet].filter(Boolean).join(' · ');
    const lines = [];
    if (S.open && S.prefs.hideConflicts === false && (S.prefs.needs.length || S.prefs.avoid.length)) {
      lines.push('<p class="shuffle-hidden">Showing recipes that don\'t suit your diet, with a warning. <button type="button" class="text-btn" data-act="hide-unsuitable">Hide them</button></p>');
    } else if (S.open && (S.prefs.needs.length || S.prefs.avoid.length)) {
      const n = (S.pool?.recipes || []).filter((r) => enrich(r, S.prefs).conflicts.length).length;
      if (n) lines.push(`<p class="shuffle-hidden">${n} ${n === 1 ? 'recipe is' : 'recipes are'} left out: they don't suit your diet. <button type="button" class="text-btn" data-act="show-unsuitable">Show them</button></p>`);
    }
    if (S.open) {
      const d = S.deals?.checkedAt ? `Deals updated ${esc(timeOf(S.deals.checkedAt))}` : S.deals?.status === 'off' ? 'Deals off' : 'Deals not checked';
      const p = S.pool?.updatedAt ? `${poolSize()} recipes, updated ${esc(timeOf(S.pool.updatedAt))}` : poolSize() ? `${poolSize()} recipes` : 'Recipes not fetched yet';
      lines.push(`<p class="deals-updated"><span>${d} · ${p}</span>
        <button type="button" class="text-btn" data-act="refresh" ${S.refreshing ? 'aria-busy="true"' : ''}>${icon('refresh', 16)} ${S.refreshing ? 'Updating…' : 'Refresh'}</button></p>`);
    }
    $('#shuffle-foot').innerHTML = lines.join('');
  }

  // --- Animations ------------------------------------------------------------------------------------------------------
  const animateOut = (card, dir = -1, delay = 0, distance = 56) => (reduced() ? Promise.resolve() : card.animate(
    [{ transform: card.style.transform || 'none', opacity: getComputedStyle(card).opacity }, { transform: `translateX(${dir * distance}px) scale(0.98)`, opacity: 0 }],
    { duration: 220, delay, easing: EASE, fill: 'forwards' },
  ).finished.catch(() => {}));
  const animateIn = (card, dir = 1, delay = 0) => { if (!reduced()) card.animate([{ transform: `translateX(${dir * 56}px) scale(0.98)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay, easing: EASE, fill: 'backwards' }); };

  // --- Picking (local, instant) ----------------------------------------------------------------------------------------
  const recentProteins = () => {
    const byKey = new Map((S.pool?.recipes || []).map((r) => [recipeId(r), r]));
    return [...S.sessionSeen.keys()].slice(-6).map((k) => byKey.get(k)).filter(Boolean).map((r) => enrich(r, S.prefs).protein);
  };
  const ctxFor = (extra = {}) => ({
    deals: dealsList(), prefs: S.prefs, chips: [...S.chips].filter((c) => c !== 'deals' || !root.querySelector('[data-chip="deals"]')?.hidden),
    rejected: S.rejected, sessionSnoozed: S.sessionSnoozed, history: S.history, recentProteins: recentProteins(), similarEcho: S.similarEcho, scheme: S.scheme, ...extra,
  });
  let lastTopUp = 0;
  function pick(n = 3, { avoid = [] } = {}) {
    const t0 = performance.now();
    // The cards on screen (the set before this one) never come straight back.
    const exclude = new Set([...S.shown.map((i) => i.key), ...avoid]);
    const res = pickSet(S.pool?.recipes || [], ctxFor({ sessionSeen: new Map(S.sessionSeen), exclude }));
    S.lastLatency = Math.round(performance.now() - t0);
    S.note = res.note;
    const picks = res.set.slice(0, n).map(ideaFromPick);
    const t = Date.now();
    for (const i of picks) { S.sessionSeen.set(i.key, t); S.history[i.key] = t; }
    saveRecipeHistory(S.history).catch(() => {});
    saveLastShuffle({ at: new Date(t).toISOString(), ms: S.lastLatency, level: res.level, note: res.note, chips: res.chips, candidates: res.candidates, counts: res.counts, poolSize: poolSize(), picks: picks.map((i) => ({ title: i.name, url: i.url, source: i.sourceName || siteName(i.site), slot: i.slot, recycled: i.recycled, score: i.score, parts: i.parts })) }).catch(() => {});
    // Running low: ask the server for more recipes in the background (at most every 10 minutes).
    if (res.needTopUp && Date.now() - lastTopUp > 600_000) { lastTopUp = Date.now(); refreshPool({ force: res.level >= 2 }).then((r) => { if (alive && r.changed) { S.pool = r.pool; paintChrome(); } }).catch(() => {}); }
    // Warm the photos of what's most likely next.
    setTimeout(() => {
      if (!alive) return;
      const next = pickSet(S.pool?.recipes || [], ctxFor({ sessionSeen: new Map(S.sessionSeen), exclude: new Set(S.shown.map((i) => i.key)) }));
      prefetchImages(next.set.map((p) => p.recipe));
    }, 50);
    return picks;
  }

  async function swapAll(ideas) {
    const old = [...cardsEl.children];
    await Promise.all(old.map((c, i) => animateOut(c, -1, i * 40)));
    S.lastSet = S.shown.map((i) => i.key);
    S.shown = ideas;
    cardsEl.replaceChildren(...ideas.map(cardEl));
    [...cardsEl.children].forEach((c, i) => animateIn(c, 1, i * 60));
  }

  async function replaceOne(card, dir = -1) {
    const idx = [...cardsEl.children].indexOf(card);
    if (idx < 0) return;
    pending++;
    try {
      const [next] = pick(1, { avoid: S.shown.map((i) => i.key) });
      await animateOut(card, dir, 0, 80);
      if (next) { S.shown[idx] = next; const fresh = cardEl(next); card.replaceWith(fresh); animateIn(fresh, -dir, 0); } else { S.shown.splice(idx, 1); card.remove(); }
    } finally { pending--; paintChrome(); }
  }

  /** The first time ever, the phone has no pool yet: wait for the server's (it is built in the background). */
  async function waitForPool() {
    cardsEl.innerHTML = skeletonHtml();
    S.refreshing = true; paintChrome();
    for (let i = 0; i < 30 && alive && poolSize() < 9; i++) { // a first-ever pool fills up in the background: start as soon as there's enough
      const r = await refreshPool();
      S.pool = r.pool;
      if (poolSize() >= 9) break;
      if (r.ok && !r.refreshing && i >= 2) break; // the server has finished trying and has nothing: don't keep the card spinning
      $('#shuffle-note').textContent = r.ok ? 'Getting recipes ready for the first time… (this happens once)' : r.error;
      await sleep(4000);
    }
    S.refreshing = false;
  }

  async function show() {
    if (busy) return;
    busy = true;
    try {
      if (poolSize() < 9) await waitForPool();
      if (!poolSize()) { cardsEl.innerHTML = `<div class="card idea-error" role="alert"><p><strong>No recipes yet.</strong> There are none to show (the recipe sites may be blocking it). Try Refresh later.</p></div>`; S.shown = []; return; }
      const picks = pick(3);
      if (!picks.length) {
        S.lastSet = S.shown.map((i) => i.key); S.shown = [];
        cardsEl.innerHTML = `<div class="card idea-empty" role="status"><p>${esc(S.note || 'Nothing to suggest right now.')}</p></div>`;
        return;
      }
      if (S.shown.length) await swapAll(picks);
      else { S.shown = picks; cardsEl.replaceChildren(...picks.map(cardEl)); [...cardsEl.children].forEach((c, i) => animateIn(c, 1, i * 60)); }
    } finally { busy = false; paintChrome(); }
  }

  async function reshuffle() {
    if (pending) return;
    if (!S.open) { S.open = true; paintChrome(); }
    haptic(8);
    await show();
  }

  async function applyChips() {
    await saveChips([...S.chips]);
    paintChrome();
    if (S.open && poolSize()) { for (const i of S.shown) S.sessionSeen.delete(i.key); S.lastSet = []; S.shown.length ? await swapAll(pick(3)) : await show(); paintChrome(); }
  }

  async function refreshAll() {
    if (S.refreshing) return;
    S.refreshing = true; S.quiet = ''; paintChrome();
    const [d, p] = await Promise.all([loadDeals({ interactive: true, waitMs: 8000, force: true }).catch(() => null), refreshPool({ force: true })]);
    if (d) S.deals = d;
    S.pool = p.pool;
    S.refreshing = false;
    S.quiet = !p.ok ? `Couldn't refresh (${p.error}): showing the last saved recipes` : d?.status === 'unavailable' ? `Couldn't reach ${d.storeName || 'the store'}: deals are from the last check` : p.refreshing ? 'Fetching new recipes in the background' : '';
    paintChrome();
  }

  function openIdeaSheet(idea) {
    openMealSheet({
      mode: 'idea', idea, portions: S.portions.get(idea.key) ?? 2, deals: { deals: dealsList(), checkedAt: S.deals?.checkedAt || null },
      onAdd: async ({ portions, found, choices }) => {
        S.portions.set(idea.key, portions);
        const card = [...cardsEl.children].find((c) => c.dataset.key === idea.key);
        if (card) { const out = card.querySelector('output'); if (out) out.textContent = String(portions); return add(card, { found, choices }); }
        const meal = await addIdeaToPlan(idea, portions, { recipe: found, choices });
        toast(meal ? `Added ${idea.name}` : `${idea.name} is already in this week's plan`);
      },
    });
  }

  async function add(card, extra = {}) {
    const idea = S.shown.find((i) => i.key === card.dataset.key);
    if (!idea || card.dataset.busy) return;
    card.dataset.busy = '1';
    const addBtn = card.querySelector('[data-act="add"]');
    addBtn.disabled = true;
    try {
      const meal = await addIdeaToPlan(idea, S.portions.get(idea.key) ?? 2, { recipe: extra.found || null, choices: extra.choices || [] });
      if (!meal) { toast(`${idea.name} is already in this week's plan`); addBtn.disabled = false; delete card.dataset.busy; return; }
      haptic(12);
      card.classList.add('added');
      addBtn.innerHTML = `${icon('check', 18)} Added`;
      toast(`Added ${idea.name}`, { duration: 2500 });
      await sleep(reduced() ? 300 : 800);
      await replaceOne(card, -1);
    } catch (e) { toast(`Couldn't add it: ${e.message}`); addBtn.disabled = false; delete card.dataset.busy; }
  }

  async function skip(card) {
    const idea = S.shown.find((i) => i.key === card.dataset.key);
    if (!idea || card.dataset.busy) return;
    card.dataset.busy = '1';
    await replaceOne(card, -1);
  }

  /** "Not now": snoozed (Settings decides how long; this session at least), nothing similar is penalised. */
  async function notNow(card) {
    const idea = S.shown.find((i) => i.key === card.dataset.key);
    if (!idea || card.dataset.busy) return;
    card.dataset.busy = '1';
    const { until, sessionOnly } = await snoozeIdea(idea);
    if (sessionOnly) S.sessionSnoozed.add(idea.key);
    else S.rejected[idea.key] = { name: idea.name, at: Date.now(), kind: 'snooze', until, protein: idea.protein, cuisine: idea.cuisine, dish: idea.dish };
    const when = sessionOnly ? 'for now' : `until ${new Date(until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
    toast(`Not now: ${idea.name} is hidden ${when}`, {
      duration: 5000,
      actions: [{ label: 'Undo', onAction: async () => { S.sessionSnoozed.delete(idea.key); delete S.rejected[idea.key]; await restoreIdea(idea.key); } }],
    });
    await replaceOne(card, -1);
  }

  /** "Don't suggest again": for good, with one-tap Undo. */
  async function never(card) {
    const idea = S.shown.find((i) => i.key === card.dataset.key);
    if (!idea || card.dataset.busy) return;
    card.dataset.busy = '1';
    S.rejected[idea.key] = { name: idea.name, at: Date.now(), kind: 'never', until: null, protein: idea.protein, cuisine: idea.cuisine, dish: idea.dish };
    await neverIdea(idea);
    toast(`Won't suggest ${idea.name} again`, {
      duration: 5000,
      actions: [{ label: 'Undo', onAction: async () => { delete S.rejected[idea.key]; await restoreIdea(idea.key); } }],
    });
    await replaceOne(card, -1);
  }

  /** "Why am I seeing this?": the score breakdown, in words. */
  function why(idea) {
    const L = { popularity: 'Rating and popularity', seasonal: 'In season now', deal: `${S.scheme} deals it uses`, time: 'Time to make', family: 'Family-friendly', recency: 'Seen lately', variety: 'Variety (protein)', similarRejected: 'Like ones you ruled out', shuffle: 'A little randomness' };
    const slot = { deal: `Deal-led pick (uses ${S.scheme} prices)`, seasonal: 'Seasonal pick', crowd: 'Crowd-pleaser', score: 'Best of the rest' }[idea.slot] || '';
    const rows = Object.entries(idea.parts || {}).map(([k, v]) => `<div class="row why-row"><span class="row-main"><span class="row-title">${esc(L[k] || k)}</span></span><span class="row-end ${v < 0 ? 'neg' : v > 0 ? 'pos' : ''}">${v > 0 ? '+' : ''}${v.toFixed(2)}</span></div>`).join('');
    sheet({
      title: 'Why am I seeing this?',
      body: `<p class="sheet-text"><strong>${esc(idea.name)}</strong> · ${esc(idea.sourceName || siteName(idea.site))}<br>${esc(slot)}${idea.recycled ? ` · ${idea.recycled === 'snoozed' ? 'back from "Not now" (widened)' : 'shown earlier this session'}` : ''}</p>
        <div class="card">${rows}<div class="row why-row total"><span class="row-main"><span class="row-title">Score</span></span><span class="row-end">${Number(idea.score).toFixed(2)}</span></div></div>
        ${idea.alsoAt?.length ? `<p class="group-foot">Also on ${esc(idea.alsoAt.join(', '))}: shown once.</p>` : ''}`,
    });
  }

  async function moreMenu(card) {
    const idea = S.shown.find((i) => i.key === card.dataset.key);
    if (!idea || card.dataset.busy) return;
    haptic(8);
    const days = await snoozeDays();
    const v = await actionSheet({
      title: idea.name,
      options: [
        { label: days ? `Not now (hide for ${days === 7 ? 'a week' : days === 14 ? '2 weeks' : `${days} days`})` : 'Not now (this session)', icon: 'clock', value: 'notnow' },
        { label: "Don't suggest again", icon: 'eyeOff', value: 'never', destructive: true },
        { label: 'Why am I seeing this?', icon: 'sliders', value: 'why' },
      ],
    });
    if (v === 'notnow') return notNow(card);
    if (v === 'never') return never(card);
    if (v === 'why') return why(idea);
  }

  // --- Swipe -------------------------------------------------------------------------------------------------------
  function onPointerDown(e) {
    const card = e.target.closest('.idea-card');
    const control = e.target.closest('button, a, .stepper, input');
    if (!card || card.dataset.busy || card.classList.contains('idea-skeleton') || (control && !control.classList.contains('idea-open'))) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const startX = e.clientX; const startY = e.clientY; const t0 = performance.now();
    let dx = 0; let mode = null;
    // Long-press (about half a second, without moving): the same menu as ⋯.
    const press = setTimeout(() => { if (!mode) { mode = 'press'; S.lastDragAt = performance.now(); moreMenu(card); } }, 550);
    const move = (ev) => {
      dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!mode && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) { clearTimeout(press); mode = Math.abs(dx) > Math.abs(dy) ? 'drag' : 'scroll'; if (mode === 'drag') { card.setPointerCapture?.(e.pointerId); card.classList.add('dragging'); } }
      if (mode !== 'drag') return;
      card.style.transform = `translateX(${dx}px)`;
      card.style.opacity = String(1 - Math.min(0.75, Math.abs(dx) / 300));
    };
    const end = async (ev) => {
      clearTimeout(press);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      if (mode !== 'drag') return;
      S.lastDragAt = performance.now();
      card.classList.remove('dragging');
      const speed = Math.abs(dx) / Math.max(1, performance.now() - t0);
      if (ev.type !== 'pointercancel' && (Math.abs(dx) > 90 || speed > 0.6)) { card.dataset.busy = '1'; await replaceOne(card, dx < 0 ? -1 : 1); } else if (!reduced()) {
        const a = card.animate([{ transform: card.style.transform, opacity: card.style.opacity }, { transform: 'none', opacity: 1 }], { duration: 260, easing: EASE });
        card.style.transform = ''; card.style.opacity = ''; await a.finished.catch(() => {});
      } else { card.style.transform = ''; card.style.opacity = ''; }
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  }

  // --- Events ------------------------------------------------------------------------------------------------------
  async function onClick(e) {
    const step = stepperClick(e);
    if (step) { S.portions.set(step.name, step.value); return; }
    const chip = e.target.closest('[data-chip]');
    if (chip) { const id = chip.dataset.chip; if (S.chips.has(id)) S.chips.delete(id); else S.chips.add(id); await applyChips(); return; }
    const card = e.target.closest('.idea-card');
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'shuffle') return reshuffle();
    if (act === 'toggle') { S.open = !S.open; paintChrome(); if (S.open && !S.shown.length) show(); return; }
    if (act === 'open' && card) { if (performance.now() - S.lastDragAt < 400) return; const idea = S.shown.find((i) => i.key === card.dataset.key); if (idea) openIdeaSheet(idea); return; }
    if (act === 'show-unsuitable' || act === 'hide-unsuitable') { const prefs = await getDietPrefs(); await saveSettings({ diet: { ...prefs, hideConflicts: act === 'hide-unsuitable' } }); return; }
    if (act === 'add' && card) return add(card);
    if (act === 'skip' && card) return skip(card);
    if (act === 'notnow' && card) return notNow(card);
    if (act === 'more' && card) return moreMenu(card);
    if (act === 'refresh') return refreshAll();
  }
  function onKey(e) {
    const card = e.target.closest?.('.idea-card');
    if (card && e.target === card && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); skip(card); }
  }
  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('keydown', onKey);

  async function onBus(e) {
    if (!alive) return;
    if (e.detail === 'settings') {
      const st = await getSettings();
      S.similarEcho = st.similarEcho !== false;
      if (st.activeStoreId !== S.storeId) { S.storeId = st.activeStoreId; S.deals = await loadDeals({ waitMs: 0 }); { const r = await getActiveRetailer(); S.scheme = S.deals?.scheme || r.loyalty?.scheme || 'member'; S.hasLoyalty = Boolean(r.loyalty) && !r.loyalty.cashback && !r.loyalty.appOnly; } S.chips.delete('deals'); paintChrome(); }
    }
    if (e.detail === 'settings') { const prefs = await getDietPrefs(); if (JSON.stringify(prefs) !== JSON.stringify(S.prefs)) { S.prefs = prefs; if (S.open && S.shown.length) await swapAll(pick(3)); paintChrome(); } return; }
    if (e.detail === 'ideaPrefs') { S.rejected = Object.fromEntries(Object.entries((await getIdeaPrefs()).disliked).map(([k, v]) => [k, rejectionEntry(v)])); return; }
    if (e.detail === 'deals') { S.deals = await loadDeals({ waitMs: 0 }); S.scheme = S.deals?.scheme || S.scheme; paintChrome(); }
    if (e.detail === 'pool') { S.pool = await loadPool(); paintChrome(); }
  }
  bus.addEventListener('change', onBus);

  // --- First paint: everything from the phone's own storage, then a quiet background refresh --------------------------
  (async () => {
    if (S.shown.length) cardsEl.replaceChildren(...S.shown.map(cardEl));
    const [prefs, ideaPrefs, history, pool, settings] = await Promise.all([getDietPrefs(), getIdeaPrefs(), getRecipeHistory(), loadPool(), getSettings()]);
    S.prefs = prefs; S.history = history; S.pool = pool; S.similarEcho = settings.similarEcho !== false; S.storeId = settings.activeStoreId;
    { const r = await getActiveRetailer(); S.scheme = r.loyalty?.scheme || 'member'; S.hasLoyalty = Boolean(r.loyalty) && !r.loyalty.cashback && !r.loyalty.appOnly; }
    S.rejected = Object.fromEntries(Object.entries(ideaPrefs.disliked).map(([k, v]) => [k, rejectionEntry(v)]));
    if (!S.chips.size) S.chips = new Set(ideaPrefs.chips.filter((c) => FILTERS.some((f) => f.id === c)));
    paintChrome();
    // Work out every recipe's facts now, while you look at the screen, so the first shuffle is instant.
    const warm = () => { if (alive && S.pool?.recipes?.length) for (const r of S.pool.recipes) enrich(r, S.prefs); };
    (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(warm);
    S.deals = await loadDeals({ waitMs: 0, interactive: false });
    S.scheme = S.deals?.scheme || S.scheme;
    if (alive) paintChrome();
    if (S.deals?.refreshing) loadDeals({ waitMs: 30_000 }).then((d) => { if (alive && d) { S.deals = d; S.scheme = d.scheme || S.scheme; paintChrome(); } });
    if (poolIsStale(S.pool)) {
      const r = await refreshPool();
      if (!alive) return;
      S.pool = r.pool;
      if (!r.ok && poolSize()) S.quiet = `Couldn't refresh the recipes (${r.error}): showing the last saved ones`;
      (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(warm);
      paintChrome();
    }
  })();

  return {
    dispose() {
      alive = false;
      root.removeEventListener('click', onClick); root.removeEventListener('pointerdown', onPointerDown); root.removeEventListener('keydown', onKey);
      bus.removeEventListener('change', onBus);
    },
  };
}
export const _state = S; // for tests and Diagnostics
