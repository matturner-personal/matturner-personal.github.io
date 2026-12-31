/**
 * The meal detail sheet: tap a meal on the Plan screen, or a Deals suggestion, and a bottom sheet opens with the
 * photo, where the recipe is from (a link you can check), the time, the portions, the ingredients already scaled
 * with the Orchard product matched to each (price, Orchard Card price, a link to its page), what the meal costs and
 * saves, the diet tags and allergens with the ingredient behind each, and a short method.
 *
 *   openMealSheet({ mode: 'plan', meal, onEdit, onRemove })
 *   openMealSheet({ mode: 'idea', idea, portions, deals, onAdd })       a Shuffle suggestion
 *
 * Nothing here is invented: ingredients come from the recipe page's own data, the recipe book, or are labelled
 * "Suggested by Quick Shop" / "Estimated ingredients". Prices come from Orchard when it answers, and the sheet says when it didn't.
 */
import { getDietPrefs, getSettings, updatePlan, bus } from '../lib/repo.js';
import { sheet, stepperHtml, stepperClick, toast } from '../lib/ui.js';
import { esc, el } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { money } from '../lib/format.js';
import { loadDeals } from '../lib/deals.js';
import { readRecipeLink, findCandidates, useRecipeLink } from '../lib/web-recipe.js';
import { recipeForMeal, webRecipeFromResult, findBbcForIdea, priceRows } from '../lib/meal-detail.js';
import { mealRows, ideaSource, sourceLabel, rowLine, estimateMeal, savingHeadline, dealsForRows, analyseMeal, methodSummary, siteName } from '../lib/meal-model.js';
import { priceFromProduct } from '../lib/loyal.js';
import { allergenList, conflictsFor, dietTags, allergenLabel, dietLabel, DISCLAIMER, BASIS_INGREDIENTS } from '../lib/allergens.js';
import { notCheckedTagHtml, priceBlock, productLinkHtml, checkedNote, dietTagsHtml, conflictTagsHtml, minutesText, thumbHtml, safeUrl, photoHtml, photoCredit } from '../lib/view-bits.js';
import { knownPhotos, fillPhotos } from '../lib/photos.js';
import { photoFor } from '../lib/recipe-photos.js';
import { endsPhrase } from '../lib/deal-format.js';
import { RECIPE_META } from '../lib/recipe-meta.js';
import { checkedLabel } from '../lib/loyal.js';

const asList = (names) => names.join(', ');

export function openMealSheet({ mode = 'plan', meal = null, idea = null, portions = 2, deals = null, onAdd = null, onEdit = null, onRemove = null } = {}) {
  const name = mode === 'plan' ? meal.name : idea.name;
  const S = {
    portions: mode === 'plan' ? meal.portions : portions, src: null, rows: [], prices: {}, states: {}, pricing: false, lookupError: null,
    deals: deals?.deals || deals || [], dealsCheckedAt: deals?.checkedAt || null, prefs: { needs: [], avoid: [], hideConflicts: true }, choices: [], found: null, token: 0, lookingForRecipe: false, noRecipe: false, photos: {}, askedPhoto: false,
  };

  const s = sheet({
    title: name,
    body: `<div id="ms-hero"></div><div id="ms-top"></div><div id="ms-tags"></div><div id="ms-saving"></div><div id="ms-deals"></div><div id="ms-cost"></div>
      <h3 class="sheet-subhead">Ingredients</h3><div id="ms-ing"></div>
      <h3 class="sheet-subhead">Allergens</h3><div id="ms-allergens"></div><div id="ms-method"></div><div id="ms-more"></div>`,
    actions: mode === 'idea'
      ? '<button type="button" class="btn btn-primary btn-block" data-act="add">Add to plan</button>'
      : '<button type="button" class="btn btn-primary btn-block" data-act="done">Done</button>',
    onClose: () => { S.token++; },
  });
  s.dialog.classList.add('meal-sheet');
  const $ = (sel) => s.body.querySelector(sel);
  const shown = new WeakMap();
  const setHtml = (node, html) => { if (!node || shown.get(node) === html) return; shown.set(node, html); node.innerHTML = html; };

  // --- Pieces of the sheet -------------------------------------------------------------------------------------------------------
  const recipe = () => S.src?.recipe || null;
  // A Deals suggestion that has no real recipe page behind it says so: "Suggested by Quick Shop".
  const label = () => (mode === 'idea' && S.src && S.src.kind !== 'web'
    ? { label: 'Suggested by Quick Shop', short: 'Suggested', url: null, verified: false, note: S.src.kind === 'book' ? "Typical ingredients from Quick Shop's recipe book, not from a recipe page" : 'A suggestion, not from a recipe page' }
    : sourceLabel(S.src));
  const analysis = () => analyseMeal(S.rows, S.prices);
  const estimate = () => estimateMeal(S.rows, S.prices, S.portions);

  function paintHero() {
    const r = recipe();
    const forPhoto = r ? { ...r, name: r.name || name } : { name };
    const photo = photoFor(forPhoto, S.photos);
    if (!photo && !S.askedPhoto) { S.askedPhoto = true; fillPhotos([forPhoto]).then((p) => { S.photos = p; if (photoFor(forPhoto, p)) repaint('hero'); }); }
    setHtml($('#ms-hero'), `<div class="ms-hero">${photoHtml({ src: photo?.src, name: r?.title || name, ratio: '16x9', width: 720 })}${photo ? photoCredit(photo) : ''}</div>`);
  }

  function paintTop() {
    const r = recipe();
    const l = label();
    const web = S.src?.kind === 'web';
    const title = web && r.title ? r.title : name;
    const bits = [];
    if (web && l.url) bits.push(`<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">${esc(l.label)} ${icon('external', 14)}</a>`);
    else bits.push(`<span class="src-tag">${esc(l.label)}</span>`);
    if (S.lookingForRecipe) bits.push('<span>Looking for a recipe…</span>');
    else if (!S.src) bits.push('<span>No recipe yet</span>');
    else if (!web && l.note) bits.push(`<span>${esc(l.note)}</span>`);
    const facts = [];
    const mins = web ? r.minutes : idea?.minutes ?? (S.src?.kind === 'book' ? RECIPE_META[r?.name]?.[0] : null) ?? r?.minutes ?? null;
    if (mins) facts.push(`<span>${icon('clock', 16)}${esc(minutesText(mins))}</span>`);
    if (web && r.servings) facts.push(`<span>${icon('users', 16)}${r.assumedServings ? 'Serves 4 (assumed)' : `Serves ${r.servings}`}</span>`);
    setHtml($('#ms-top'), `
      <h3 class="ms-title">${esc(title)}</h3>
      <div class="ms-source">${bits.join('')}</div>
      ${facts.length ? `<div class="ms-meta"><div class="ms-facts">${facts.join('')}</div></div>` : ''}
      <div class="card ms-portions-card"><div class="row"><span class="row-main" id="ms-p-l">Portions</span>${stepperHtml({ value: S.portions, label: 'Portions', name: 'portions', max: 24 })}</div></div>`);
  }

  function paintTags() {
    if (!S.src || !S.rows.length) { setHtml($('#ms-tags'), notCheckedTagHtml(S.prefs) ? `<div class="diet-tags">${notCheckedTagHtml(S.prefs)}</div><p class="ms-note">No ingredients yet, so this meal hasn't been checked for your diet and allergens.</p>` : ''); return; }
    const a = analysis();
    const { conflicts, unsure } = conflictsFor(a, S.prefs);
    const tags = dietTags(a);
    const html = [conflictTagsHtml(conflicts, { max: 6 }), dietTagsHtml(tags, { max: 6 })].join('');
    const unsureNote = unsure.length ? `<p class="ms-note">Couldn't confirm ${asList(unsure.map((u) => dietLabel(u.id).toLowerCase()))}${unsure[0].via.length ? ` — check ${esc(asList([...new Set(unsure.flatMap((u) => u.via))].slice(0, 3)))}` : ''}.</p>` : '';
    setHtml($('#ms-tags'), `${html ? `<div class="diet-tags">${html}</div>` : ''}${unsureNote}`);
  }

  function paintSaving() {
    const e = estimate();
    const line = savingHeadline(e, money);
    setHtml($('#ms-saving'), line ? `<p class="ms-saving">${esc(line)}</p>` : '');
  }

  function paintDeals() {
    // A Deals suggestion says which deal items it uses (matched to its own ingredient lines by the server): show exactly those.
    const fromIdea = mode === 'idea' && idea?.dealsUsed?.length && S.found?.url === idea.recipe?.url
      ? idea.dealsUsed.map((d) => ({ row: S.rows.find((r) => r.raw === d.line) || { name: d.term, searchTerm: d.term }, deal: d })) : null;
    const used = fromIdea || dealsForRows(S.rows, S.deals);
    if (!used.length) { setHtml($('#ms-deals'), ''); return; }
    const rowsHtml = used.map(({ row, deal }) => {
      const price = priceFromProduct(deal, row.searchTerm);
      const ends = endsPhrase(deal);
      return `<div class="row ing-row ms-deal"><span class="row-main"><span class="row-title">${esc(deal.name)}</span>
        <span class="row-sub">For the ${esc(row.name)}${ends ? ` · ${esc(ends)}` : ''}${deal.promoText && !price.loyalPrice && !price.multibuy && !price.wasPrice ? ` · ${esc(deal.promoText)}` : ''}</span>
        <span class="price-line">${priceBlock({ price, packs: 1 }).replace(/<span class="price-stack">/, '<span class="price-inline">').replace(/<span class="price-sub">/, '<span class="price-sub"> ')}</span></span>
        <span class="row-end">${productLinkHtml(deal)}</span></div>`;
    }).join('');
    setHtml($('#ms-deals'), `<h3 class="sheet-subhead">This week's deals it uses</h3><div class="card">${rowsHtml}</div>`);
  }

  function paintCost() {
    const e = estimate();
    const total = S.rows.filter((r) => !r.pantry).length;
    let html = '';
    if (e.priced) {
      html = `<h3 class="sheet-subhead">Estimated cost</h3><div class="card ms-cost"><span class="big">${money(e.total)}</span><span class="per">${money(e.perPortion)} a portion</span></div>
        <p class="ms-note">Worked out from the part of each pack this meal uses${e.assumed ? ' (a few amounts are assumed: spices, garlic, packs of unknown size)' : ''}. ${e.priced} of ${total} ingredients priced.${e.regularTotal - e.total >= 0.05 ? ` Without Orchard Card prices it would be ${money(e.regularTotal)}.` : ''}</p>`;
    } else if (S.pricing) html = '<p class="ms-note">Checking prices…</p>';
    else if (S.lookupError) html = `<p class="ms-note"><strong>Prices unavailable.</strong> ${esc(S.lookupError)}.</p>`;
    setHtml($('#ms-cost'), html);
  }

  const checkedAtOldest = () => {
    const times = Object.values(S.prices).filter((p) => p?.source === 'orchard' && p.checkedAt).map((p) => Date.parse(p.checkedAt)).filter(Number.isFinite);
    return times.length ? new Date(Math.min(...times)).toISOString() : null;
  };

  function ingRow(row) {
    if (row.pantry) return `<div class="row ing-row cupboard"><span class="row-main"><span class="row-title">${esc(row.name)}</span><span class="row-sub">Cupboard staple</span></span></div>`;
    const p = S.prices[row.key];
    const price = p && Number.isFinite(p.amount) ? p : null;
    const waiting = S.pricing && !(row.key in S.states);
    const recipeLine = row.raw && S.src?.kind === 'web' ? `<span class="row-sub quiet">Recipe: ${esc(row.raw)}</span>` : '';
    const product = price?.productName
      ? `<span class="row-sub">${esc(price.productName)}${price.source === 'pricebook' ? ' · your price' : ''}${price.suspect ? ' <span class="tag warn">Check match</span>' : ''}</span>` : '';
    const right = price ? `${priceBlock({ price, packs: 1 })}${productLinkHtml(price)}`
      : waiting ? '<span class="sk price-pending" aria-label="Looking up price"></span>' : '<span class="price-add">No price</span>';
    return `<div class="row ing-row" data-row="${esc(row.key)}"><span class="row-main"><span class="row-title">${esc(rowLine(row))}</span>${product}${recipeLine}</span><span class="row-end">${right}</span></div>`;
  }

  function paintIngredients() {
    if (!S.src) { setHtml($('#ms-ing'), `<div class="card"><div class="row"><span class="row-main"><span class="row-sub" style="margin:0">${S.lookingForRecipe ? 'Looking for a recipe…' : 'No ingredients yet. Find a recipe online below, or Build list will estimate them.'}</span></span></div></div>`); return; }
    const when = checkedAtOldest();
    const note = checkedNote(when);
    setHtml($('#ms-ing'), `<div class="card">${S.rows.map(ingRow).join('')}</div>${note ? `<p class="ms-note">${esc(note)}.</p>` : ''}${S.src.kind === 'web' ? `<p class="ms-note">The ingredient list is the recipe page's own data${S.src.recipe.servings ? ` (it serves ${S.src.recipe.servings}${S.portions !== S.src.recipe.servings ? `, scaled to ${S.portions}` : ''})` : ''}.</p>` : ''}`);
  }

  function paintAllergens() {
    if (!S.src) { setHtml($('#ms-allergens'), ''); return; }
    const a = analysis();
    const list = allergenList(a);
    const avoid = new Set(S.prefs.avoid);
    const rowFor = (x) => {
      const bits = [];
      if (x.contains.length) bits.push(`<span class="row-sub">${esc(asList(x.contains))}</span>`);
      if (x.may.length) bits.push(`<span class="row-sub">May contain, from: ${esc(asList(x.may))}</span>`);
      return `<div class="row ms-allergen"><span class="row-main"><span class="row-title">${esc(x.label)}${x.contains.length ? '' : ' <span class="tag">may</span>'}${avoid.has(x.id) ? ` <span class="diet-tag warn">${icon('warning', 12)}You avoid this</span>` : ''}</span>${bits.join('')}</span></div>`;
    };
    const basis = a.fromProduct ? `From Orchard product data for ${a.fromProduct} of ${a.total} ingredients; the rest ${BASIS_INGREDIENTS.charAt(0).toLowerCase()}${BASIS_INGREDIENTS.slice(1)}` : BASIS_INGREDIENTS;
    setHtml($('#ms-allergens'), `${list.length ? `<div class="card">${list.map(rowFor).join('')}</div>` : `<div class="card"><div class="row"><span class="row-main"><span class="row-title">None of the 14 UK allergens found</span><span class="row-sub">in the ingredients listed</span></span></div></div>`}
      <p class="ms-note"><strong>${esc(basis)}.</strong>${a.unknown.length ? ` Couldn't check: ${esc(asList(a.unknown.slice(0, 5)))}.` : ''}</p>
      <p class="ms-note">${esc(DISCLAIMER)}</p>`);
  }

  function paintMethod() {
    const r = recipe();
    if (S.src?.kind !== 'web') { setHtml($('#ms-method'), ''); return; }
    const m = methodSummary(r.steps, { max: 3, chars: 150 });
    const link = safeUrl(r.url);
    if (!m.steps.length && !link) { setHtml($('#ms-method'), ''); return; }
    setHtml($('#ms-method'), `<h3 class="sheet-subhead">Method</h3><div class="card">${m.steps.length ? `<ol class="ms-method">${m.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}
      ${link ? `<a class="row row-btn accent" href="${esc(link)}" target="_blank" rel="noopener noreferrer"><span class="row-main">${m.steps.length ? "View full method" : "View the method"} on ${esc(r.source || siteName(r.site))}${m.total > m.steps.length ? ` <span class="ms-pick-current">(${m.steps.length} of ${m.total} steps shown)</span>` : ''}</span>${icon('external', 18)}</a>` : ''}</div>`);
  }

  function paintMore() {
    const web = S.src?.kind === 'web';
    const canSwap = web || S.choices.length || mode === 'idea' || !S.src;
    const swap = canSwap ? `<button type="button" class="row row-btn accent" data-act="not-this">${icon('refresh', 20)}<span>${web ? 'Not this one' : mode === 'idea' ? 'Find a different recipe' : 'Find a recipe online'}</span></button>` : '';
    const paste = `<button type="button" class="row row-btn accent" data-act="paste-link">${icon('link', 20)}<span>Paste a recipe link</span></button>`;
    const planActions = mode === 'plan' ? `<div class="card" style="margin-top:16px">
      <button type="button" class="row row-btn accent" data-act="edit">${icon('pencil', 20)}<span>Edit name or favourite</span></button>
      <button type="button" class="row row-btn destructive" data-act="remove">${icon('trash', 20)}<span>Remove from plan</span></button></div>` : '';
    setHtml($('#ms-more'), `<h3 class="sheet-subhead">Recipe</h3><div class="card">${swap}${paste}</div>${planActions}`);
  }

  let frame = 0;
  const pending = new Set();
  function repaint(...zones) {
    zones.forEach((z) => pending.add(z));
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const zs = [...pending]; pending.clear();
      if (zs.includes('all')) { paintHero(); paintTop(); paintMore(); }
      if (zs.includes('top')) paintTop();
      if (zs.includes('hero')) paintHero();
      paintTags(); paintSaving(); paintDeals(); paintCost(); paintIngredients(); paintAllergens(); paintMethod();
    });
  }
  const paintAll = () => { pending.add('all'); if (frame) cancelAnimationFrame(frame); frame = 0; paintHero(); paintTop(); paintMore(); paintTags(); paintSaving(); paintDeals(); paintCost(); paintIngredients(); paintAllergens(); paintMethod(); };

  // --- Loading ----------------------------------------------------------------------------------------------------------------------
  function setSource(src, { keepPrices = false } = {}) {
    S.src = src;
    S.rows = mealRows(src, S.portions);
    if (!keepPrices) { S.prices = {}; S.states = {}; }
  }

  async function startPricing(token) {
    if (!S.src || !S.rows.length) return;
    S.pricing = true; S.lookupError = null;
    repaint();
    const res = await priceRows(S.rows, {
      deals: S.deals, dealsCheckedAt: S.dealsCheckedAt, isStale: () => token !== S.token,
      onPrice: (row, price, state) => {
        if (token !== S.token) return;
        S.states[row.key] = state;
        if (price) S.prices[row.key] = price; else delete S.prices[row.key];
        repaint();
      },
    });
    if (token !== S.token) return;
    S.pricing = false;
    S.lookupError = res.error || null;
    repaint();
  }

  async function load() {
    const token = ++S.token;
    const [prefs, settings, dealInfo, photos] = await Promise.all([getDietPrefs(), getSettings(), deals ? Promise.resolve(null) : loadDeals({ waitMs: 0 }).catch(() => null), knownPhotos()]);
    if (token !== S.token) return;
    S.prefs = prefs;
    S.photos = photos;
    if (dealInfo) { S.deals = dealInfo.deals || []; S.dealsCheckedAt = dealInfo.checkedAt || null; }
    if (mode === 'plan') {
      const { src } = await recipeForMeal(meal);
      if (token !== S.token) return;
      setSource(src);
      S.choices = src?.recipe?.choices || [];
      paintAll();
      startPricing(token);
      return;
    }
    // A Fresh Picks suggestion is already a real recipe page: show it and price it. Nothing to look up.
    if (idea.source === 'web' && idea.recipe) {
      S.found = idea.recipe;
      setSource(ideaSource(idea));
      paintAll();
      startPricing(token);
      return;
    }
    // An older kind of suggestion: show it and price it straight away, then look for a real recipe page to replace it with.
    setSource(ideaSource(idea));
    paintAll();
    startPricing(token);
    if (settings.recipeLookup !== false && navigator.onLine) {
      S.lookingForRecipe = true; repaint('top');
      const found = await findBbcForIdea(idea.name);
      if (token !== S.token) return;
      S.lookingForRecipe = false;
      S.choices = found.results || [];
      if (found.best) {
        const t2 = ++S.token; // the suggestion's own look-ups stop; the real recipe's start
        S.found = found.best;
        setSource({ kind: 'web', recipe: webRecipeFromResult(found.best, idea.name) });
        paintAll();
        startPricing(t2);
      } else repaint('top');
    }
  }

  // --- Changing the recipe: "Not this one" and a pasted link -----------------------------------------------------------
  async function chooseRecipe(url) {
    const token = ++S.token;
    S.lookingForRecipe = true; repaint('top');
    try {
      if (mode === 'plan') {
        const r = await useRecipeLink(meal, url, { choices: S.choices });
        toast(`Now using “${r.title}” from ${siteName(r.site)}`);
        S.lookingForRecipe = false;
        const { src } = await recipeForMeal(meal);
        setSource(src);
        S.choices = src?.recipe?.choices || S.choices;
      } else {
        const r = await readRecipeLink(url);
        S.found = { ...r, provider: 'link' };
        S.lookingForRecipe = false;
        setSource({ kind: 'web', recipe: webRecipeFromResult(S.found, idea.name) });
        toast(`Now using “${r.title}” from ${siteName(r.site)}`);
      }
    } catch (e) {
      S.lookingForRecipe = false;
      toast(e.message);
    }
    paintAll();
    startPricing(S.token);
  }

  async function openPicker({ focusLink = false } = {}) {
    let choices = S.choices;
    if (!choices.length) {
      try { choices = await findCandidates(name, { limit: 5 }); S.choices = choices; } catch (e) { choices = []; toast(e.message); }
    }
    const current = recipe()?.url;
    const others = choices.filter((c) => c.url !== current);
    const rowHtml = (c) => `<div class="row ms-choice">${thumbHtml(c.image, { size: 52 })}<span class="row-main"><span class="row-title">${esc(c.title)}</span>
      <span class="row-sub">${esc([siteName(c.site), minutesText(c.minutes), c.servings ? `Serves ${c.servings}` : ''].filter(Boolean).join(' · '))}</span></span>
      <button type="button" class="btn btn-secondary btn-mini" data-pick="${esc(c.url)}">Use</button></div>`;
    const body = el(`<div>
      <h3 class="sheet-subhead">${others.length ? 'Other recipes found' : 'No other recipes found'}</h3>
      ${others.length ? `<div class="card">${others.map(rowHtml).join('')}</div>` : '<p class="ms-note">Try pasting a link to a recipe page below.</p>'}
      <h3 class="sheet-subhead">Or paste a recipe link</h3>
      <form class="card" novalidate><div class="row"><label class="visually-hidden" for="pk-url">Recipe link</label><input class="field left" id="pk-url" type="url" inputmode="url" placeholder="https://… (any site with recipe data)" autocapitalize="off" autocorrect="off"></div>
      <button type="submit" class="row row-btn accent">${icon('link', 20)}<span>Use this link</span></button></form>
      <p class="ms-note">Works with Kitchen Shelf, the made-up recipe site in this demo.</p></div>`);
    const picker = sheet({ title: 'Choose a recipe', body });
    if (focusLink) setTimeout(() => body.querySelector('#pk-url')?.focus(), 350);
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick]');
      if (b) { picker.close(); chooseRecipe(b.dataset.pick); }
    });
    body.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const url = body.querySelector('#pk-url').value.trim();
      if (!/^https?:\/\//i.test(url)) { toast("That doesn't look like a web link"); return; }
      picker.close(); chooseRecipe(url);
    });
  }

  // --- Events ---------------------------------------------------------------------------------------------------------------------------
  s.body.addEventListener('click', async (e) => {
    const step = stepperClick(e);
    if (step) {
      S.portions = step.value;
      S.rows = mealRows(S.src, S.portions);
      repaint();
      if (mode === 'plan') await updatePlan((p) => { const m = p.meals.find((x) => x.id === meal.id); if (!m || m.portions === step.value) return false; m.portions = step.value; });
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'not-this') openPicker();
    if (act === 'paste-link') openPicker({ focusLink: true });
    if (act === 'edit') { s.close(); onEdit?.(meal); }
    if (act === 'remove') { s.close(); onRemove?.(meal); }
  });
  // A recipe that arrives while the sheet is open (the look-up finishing) replaces what it is showing.
  const sig = (x) => (x ? `${x.kind}:${x.recipe?.url || x.recipe?.key || x.recipe?.name}` : '');
  const onRecipes = async (e) => {
    if (mode !== 'plan' || e.detail !== 'recipes' || S.lookingForRecipe) return;
    const { src } = await recipeForMeal(meal);
    if (!src || sig(src) === sig(S.src)) return;
    const token = ++S.token;
    setSource(src);
    S.choices = src.recipe?.choices || S.choices;
    paintAll();
    startPricing(token);
  };
  bus.addEventListener('change', onRecipes);
  s.dialog.addEventListener('close', () => bus.removeEventListener('change', onRecipes));
  s.dialog.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'done') s.close();
    if (act === 'add') {
      const a = analysis();
      onAdd?.({ portions: S.portions, found: S.found, choices: S.choices, conflicts: conflictsFor(a, S.prefs).conflicts });
      s.close();
    }
  });

  paintAll();
  load();
  return { close: s.close, dialog: s.dialog };
}
