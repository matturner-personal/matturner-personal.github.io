/** Plan: this week's meals, portions, favourites, history, "Build list". */
import { getActiveStore,
  getCurrentPlan, readPlan, updatePlan, listFavourites, toggleFavourite, listPlans,
  loadPlan, duplicatePlan, deletePlan, newPlan, getCurrentList, getSettings, getDietPrefs, listUserRecipes, bus,
} from '../lib/repo.js';
import { buildList, buildState, analysePlan } from '../lib/build.js';
import { findRecipe, BOOK_MEALS, mealKey } from '../lib/engine.js';
import { readRecipeLink, saveRecipeFromLines, lookupMealOnline } from '../lib/web-recipe.js';
import { openMealSheet } from './meal-sheet.js';
import { recipeSource, sourceLabel, mealFacts } from '../lib/meal-model.js';
import { thumbHtml, dietTagsHtml, conflictTagsHtml, minutesText, notCheckedTagHtml } from '../lib/view-bits.js';
import { knownPhotos, fillPhotos } from '../lib/photos.js';
import { photoFor } from '../lib/recipe-photos.js';
import { RECIPE_META } from '../lib/recipe-meta.js';
import { esc, el } from '../lib/dom.js';
import { mountFreshPicks } from './fresh-picks.js';
import { storePillHtml } from '../lib/store-switch.js';
import { icon } from '../lib/icons.js';
import { sheet, actionSheet, confirmSheet, stepperHtml, stepperClick, toast } from '../lib/ui.js';
import { uid, weekLabel, plural, keyOf } from '../lib/format.js';

const srcLabel = (m) => {
  if (m.source?.type === 'url') { try { return `${icon('globe', 14)} ${esc(new URL(m.source.value).hostname.replace(/^www\./, ''))}`; } catch { return `${icon('globe', 14)} Recipe link`; } }
  if (m.source?.type === 'ingredients') return `${icon('file', 14)} Own ingredients`;
  return '';
};

// Online look-ups in progress or failed, by meal id. Module-level so it
// survives re-renders and switching tabs.
const lookups = new Map();

// The screen is a fixed frame. The "Add a meal" box is created once and never
// replaced, so the keyboard stays up and nothing you type can be thrown away
// by a refresh. Only the regions below it are updated, and only when their
// content actually changed.
const SHELL = `
  <header class="nav">
    <div>
      <h1>Plan</h1>
      <p class="subtitle" id="plan-sub"></p>
      <div id="plan-store"></div>
    </div>
    <div class="nav-actions">
      <button class="icon-btn" type="button" data-action="new-plan" aria-label="Start a new plan">${icon('copyPlus')}</button>
    </div>
  </header>

  <section class="group" aria-labelledby="meals-h">
    <h2 class="group-head" id="meals-h"><span>This week</span><span class="count" id="meal-count"></span></h2>
    <div class="card" id="meals">
      <div id="meal-rows"></div>
      <form class="row add-row" id="add-form" autocomplete="off">
        <span class="lead">${icon('plus', 22)}</span>
        <label class="visually-hidden" for="add-meal">Add a meal</label>
        <input class="field left" id="add-meal" name="meal" maxlength="120" placeholder="Add a meal" enterkeyhint="done" list="meal-suggestions" autocapitalize="sentences">
        <datalist id="meal-suggestions"></datalist>
        <button type="button" class="icon-btn" data-action="add-advanced" aria-label="Add from a recipe link or ingredients">${icon('link', 20)}</button>
      </form>
    </div>
    <div id="meals-foot"></div>
  </section>

  <section class="group" id="shuffle" aria-labelledby="fresh-h"></section>

  <div id="favs"></div>
  <div id="past"></div>

  <div class="fab-wrap">
    <button type="button" class="btn btn-primary" id="build-btn" data-action="build">${icon('sparkles', 20)}<span>Build list</span></button>
  </div>`;

// Last HTML put into each region / row, so unchanged ones are left alone.
const shown = new WeakMap();
function setHtml(node, html) {
  if (shown.get(node) === html) return;
  shown.set(node, html);
  node.innerHTML = html;
}

/** What to refocus in a replaced row, so keyboard users don't lose their place. */
const focusKey = (n) => (n.dataset?.delta ? `[data-delta="${n.dataset.delta}"]` : n.dataset?.action ? `[data-action="${n.dataset.action}"]` : null);

/**
 * Make `container`'s children match `rows` ([{id, html}]) touching as little
 * as possible: unchanged rows stay put, so a tap on one is never lost.
 */
function syncRows(container, rows) {
  const have = new Map([...container.children].map((c) => [c.dataset.id, c]));
  const want = new Set(rows.map((r) => r.id));
  for (const [id, node] of have) if (!want.has(id)) { node.remove(); have.delete(id); }
  const make = (html, arriving = false) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    const node = t.content.firstElementChild;
    shown.set(node, html);
    if (arriving && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.classList.add('row-enter');
      node.addEventListener('animationend', () => node.classList.remove('row-enter'), { once: true });
    }
    return node;
  };
  let cursor = container.firstElementChild;
  for (const { id, html } of rows) {
    let node = have.get(id);
    if (node && shown.get(node) !== html) {
      const keep = node.contains(document.activeElement) ? focusKey(document.activeElement) : null;
      const fresh = make(html);
      node.replaceWith(fresh);
      if (cursor === node) cursor = fresh;
      node = fresh;
      if (keep) node.querySelector(keep)?.focus();
    } else if (!node) {
      node = make(html, container.children.length > 0 || container.dataset.painted === '1');
    }
    if (node === cursor) cursor = cursor.nextElementSibling;
    else container.insertBefore(node, cursor);
  }
  container.dataset.painted = '1'; // from now on, new rows arrive with a gentle animation
}

export async function render(main) {
  let alive = true;
  main.innerHTML = SHELL;
  const $id = (id) => main.querySelector(`#${id}`);
  const shuffle = mountFreshPicks($id('shuffle'));

  // --- Painting ---------------------------------------------------------------------
  // Refreshes can be requested from many places at once (a look-up finishing, a
  // save, a settings change). They are queued, and a pile-up becomes one more pass.
  let painting = null;
  let again = false;
  function draw() {
    if (painting) { again = true; return painting; }
    painting = (async () => {
      try {
        do { again = false; if (alive) await paint(); } while (again && alive);
      } finally {
        painting = null;
      }
    })();
    return painting;
  }

  async function paint() {
    // 1. Read everything first. The plan is read behind any save still in
    //    flight, so a tap on "+" is never painted over with the old number.
    const [plan, favs, history, settings, mine, prefs, photos] = await Promise.all([readPlan(), listFavourites(), listPlans(), getSettings(), listUserRecipes(), getDietPrefs(), knownPhotos()]);
    // 2. Then change the screen in one go, with nothing awaited in between.
    if (!alive || !$id('meal-rows')) return;
    const favKeys = new Set(favs.map((f) => keyOf(f.name)));
    const past = history.filter((p) => p.id !== plan.id).slice(0, 12);
    const n = plan.meals.length;

    const needPhotos = [];
    /** What a meal row says about its recipe: where it's from, how long, who it suits. */
    const rowFor = (m) => {
      const src = recipeSource(findRecipe(m, mine));
      const r = src?.recipe;
      const lab = sourceLabel(src);
      const state = lookups.get(m.id);
      // Line 1: the recipe's own title when it differs from what was typed. Line 2: where it's from, how long, how many it serves.
      const title = src?.kind === 'web' && r.title && keyOf(r.title) !== keyOf(m.name) ? esc(r.title) : '';
      const bits = [];
      if (m.source?.type === 'url' || m.source?.type === 'ingredients') bits.push(srcLabel(m));
      if (src?.kind === 'web') bits.push(`${icon('globe', 13)} ${esc(lab.short)}`);
      else if (src) bits.push(`${icon(src.kind === 'book' ? 'book' : src.kind === 'pasted' ? 'file' : 'sparkles', 13)} ${esc(lab.short)}`);
      else if (state === 'looking') bits.push(`${icon('globe', 13)} Finding a recipe…`);
      else if (m.estimated) bits.push(`${icon('sparkles', 13)} Estimated ingredients`);
      else if (state === 'failed' || m.source?.value) bits.push(`${icon('sparkles', 13)} No recipe found online`);
      else bits.push(`${icon('globe', 13)} Will look for a recipe`);
      if (src?.kind === 'book' && state === 'looking') bits.push('checking Kitchen Shelf…');
      const mins = src?.kind === 'web' ? r.minutes : src?.kind === 'book' ? RECIPE_META[r.name]?.[0] : null;
      const when = [];
      if (mins) when.push(`${icon('clock', 13)} ${esc(minutesText(mins))}`);
      if (src?.kind === 'web' && r.servings) when.push(`Serves ${r.servings}`);
      const facts = src ? mealFacts(src, prefs, m.portions) : null;
      const tags = facts ? [conflictTagsHtml(facts.conflicts, { max: 2 }), dietTagsHtml(facts.tags, { max: facts.conflicts.length ? 1 : 2 })].join('') : notCheckedTagHtml(prefs);
      const line = (items) => (items.length ? `<span class="ml">${items.map((b) => `<span class="mi">${b}</span>`).join('')}</span>` : '');
      // Every meal gets a photo: its recipe page's own, else one looked up for it (recipe book, pasted…), else the placeholder.
      const photo = photoFor(r ? { ...r, name: r.name || m.name } : { name: m.name }, photos);
      if (!photo) needPhotos.push(r ? { ...r, name: r.name || m.name } : { name: m.name });
      return { thumb: thumbHtml(photo?.src, { size: 44, name: m.name }), sub: title, meta: line(bits) + line(when), tags };
    };

    if (needPhotos.length) fillPhotos(needPhotos.filter(Boolean)); // in the background: the rows repaint when they arrive
    $id('plan-sub').textContent = `${weekLabel(plan.createdAt)}${n ? ` · ${plural(n, 'meal')}` : ''}`;
    getActiveStore().then((st) => { const html = storePillHtml(st); if ($id('plan-store') && $id('plan-store').dataset.html !== html) { $id('plan-store').innerHTML = html; $id('plan-store').dataset.html = html; } });
    $id('meal-count').textContent = n || '';

    syncRows($id('meal-rows'), plan.meals.map((m) => {
      const x = rowFor(m);
      return {
        id: m.id,
        html: `
        <div class="row meal-row" data-id="${m.id}">
          <button type="button" class="row-main row-main-btn meal-btn" data-action="edit" aria-label="${esc(m.name)}, details">
            ${x.thumb}
            <span class="meal-text">
              <span class="row-title">${esc(m.name)}${favKeys.has(keyOf(m.name)) ? ` <span class="fav-on inline-icon" role="img" aria-label="Favourite">${icon('star', 14)}</span>` : ''}</span>
              ${x.sub ? `<span class="row-sub meal-src">${x.sub}</span>` : ''}
              ${x.meta ? `<span class="meal-meta">${x.meta}</span>` : ''}
              ${x.tags ? `<span class="diet-tags">${x.tags}</span>` : ''}
            </span>
          </button>
          ${stepperHtml({ value: m.portions, label: `Portions for ${m.name}`, name: m.id })}
        </div>`,
      };
    }));

    setHtml($id('meals-foot'), n ? '' : '<p class="group-foot">Type a meal, like “chicken fajitas”. Portions default to 2.</p>');
    setHtml($id('meal-suggestions'), [...new Set([...mine.map((r) => r.name), ...BOOK_MEALS])].map((x) => `<option value="${esc(x)}"></option>`).join(''));

    setHtml($id('favs'), favs.length ? `
      <section class="group" aria-labelledby="fav-h">
        <h2 class="group-head" id="fav-h"><span>Favourites</span></h2>
        <div class="chips" role="list">
          ${favs.map((f) => `<button type="button" class="chip" role="listitem" data-fav="${f.id}" aria-label="Add ${esc(f.name)}">${icon('plus', 16)}${esc(f.name)}</button>`).join('')}
        </div>
      </section>` : '');

    setHtml($id('past'), past.length ? `
      <section class="group" aria-labelledby="hist-h">
        <h2 class="group-head" id="hist-h"><span>Past plans</span></h2>
        <div class="card">
          ${past.map((p) => `
            <button type="button" class="row row-btn" data-plan="${p.id}">
              <span class="row-main">
                <span class="row-title">${weekLabel(p.builtAt || p.createdAt)}</span>
                <span class="row-sub">${esc(p.meals.map((m) => m.name).join(', '))}</span>
              </span>
              <span class="row-end chev">${icon('right', 18)}</span>
            </button>`).join('')}
        </div>
      </section>` : '');

    const build = $id('build-btn');
    build.disabled = !(n && !buildState.running);
    const label = buildState.running ? 'Building…' : 'Build list';
    if (build.lastElementChild.textContent !== label) build.lastElementChild.textContent = label;
  }

  /** Look a meal up online (free, no AI) and keep the recipe. Throws on failure. */
  async function lookUp(meal, skip = 0) {
    lookups.set(meal.id, 'looking');
    if (alive) draw();
    try {
      const r = await lookupMealOnline(meal, { skip });
      lookups.delete(meal.id);
      return r;
    } catch (e) {
      lookups.set(meal.id, 'failed');
      throw e;
    } finally {
      if (alive) draw();
    }
  }

  /**
   * Look every newly added meal up on Kitchen Shelf straight away (Kitchen Shelf as a fallback), so its ingredients come from a
   * real recipe page. The recipe book keeps working meanwhile, and stays if nothing is found. A recipe page, or ingredients
   * you pasted, are never replaced.
   */
  async function autoLookUp(meal) {
    if (meal.source?.value) return;
    if ((await getSettings()).recipeLookup === false) return;
    const have = (await listUserRecipes()).find((r) => r.key === mealKey(meal.name));
    if (have && have.source !== 'claude' && have.source !== 'ideas') return;
    lookUp(meal).catch(() => {}); // the row says what happened
  }

  async function addMeal(name, extra = {}) {
    name = name.trim().slice(0, 120);
    if (!name) return;
    const meal = { id: uid(), name, portions: extra.portions || 2, ...(extra.source ? { source: extra.source } : {}) };
    let already = false;
    await updatePlan((p) => { already = Boolean(mealKey(name)) && p.meals.some((m) => mealKey(m.name) === mealKey(name)); p.meals.push(meal); });
    autoLookUp(meal);
    // A second "Chicken fajitas" may be on purpose (two nights of it) or a double tap: keep it, but say so.
    if (already) {
      toast(`${name} is already on this week's plan: added again`, { action: 'Undo', onAction: () => updatePlan((p) => { const i = p.meals.findIndex((m) => m.id === meal.id); if (i < 0) return false; p.meals.splice(i, 1); }) });
    }
  }

  /** Take a meal off the plan, with an Undo. */
  async function removeMeal(m) {
    let idx = -1;
    let removed = null;
    await updatePlan((p) => {
      idx = p.meals.findIndex((x) => x.id === m.id);
      if (idx < 0) return false;
      [removed] = p.meals.splice(idx, 1);
    });
    if (removed) {
      toast(`Removed ${removed.name}`, { action: 'Undo', onAction: () => updatePlan((p) => {
        if (!p.meals.some((x) => x.id === removed.id)) p.meals.splice(Math.min(idx, p.meals.length), 0, removed);
      }) });
    }
  }

  function editMeal(meal, isNew = false) {
    const m = meal || { id: uid(), name: '', portions: 2 };
    let type = m.source?.type || 'name';
    const body = el(`<form class="stack-8" autocomplete="off" novalidate>
      <div class="card">
        <div class="row input-row"><label for="m-name">Meal</label><input class="field" id="m-name" maxlength="120" value="${esc(m.name)}" placeholder="e.g. Chicken fajitas" enterkeyhint="done" autocapitalize="sentences"></div>
        <div class="row input-row"><span id="m-p-l" style="flex:1">Portions</span>${stepperHtml({ value: m.portions, label: 'Portions', name: 'portions' })}</div>
      </div>
      <div class="segmented" role="group" aria-label="Recipe source" style="margin-top:24px">
        <button type="button" data-type="name" aria-pressed="${type === 'name'}">Meal name</button>
        <button type="button" data-type="url" aria-pressed="${type === 'url'}">Recipe link</button>
        <button type="button" data-type="ingredients" aria-pressed="${type === 'ingredients'}">Ingredients</button>
      </div>
      <div class="card" data-src="url" ${type === 'url' ? '' : 'hidden'}>
        <div class="row"><label class="visually-hidden" for="m-url">Recipe link</label><input class="field left" id="m-url" type="url" inputmode="url" placeholder="https://…" value="${m.source?.type === 'url' ? esc(m.source.value) : ''}"></div>
      </div>
      <p class="note" data-src="url" ${type === 'url' ? '' : 'hidden'}>Paste a link to a recipe page (such as one from Kitchen Shelf). Quick Shop reads its ingredients and how many it serves.</p>
      <div class="card" data-src="ingredients" ${type === 'ingredients' ? '' : 'hidden'}>
        <div class="row"><label class="visually-hidden" for="m-ing">Ingredients</label><textarea class="field" id="m-ing" placeholder="Paste the ingredients list, one per line">${m.source?.type === 'ingredients' ? esc(m.source.value) : ''}</textarea></div>
        <div class="row input-row"><span style="flex:1">Recipe serves</span>${stepperHtml({ value: m.source?.serves || 4, label: 'Recipe serves', name: 'serves', max: 24 })}</div>
      </div>
      <p class="note" data-src="name" ${type === 'name' ? '' : 'hidden'}>Uses the recipe book, or looks the meal up on recipe websites (Kitchen Shelf). Free.</p>
      <div id="m-recipe"></div>
      ${isNew ? '' : `<div class="card" style="margin-top:24px">
        <button type="button" class="row row-btn accent" data-act="fav">${icon('star', 20)}<span data-fav-label>Favourite</span></button>
        <button type="button" class="row row-btn destructive" data-act="delete">${icon('trash', 20)}<span>Remove from plan</span></button>
      </div>`}
    </form>`);
    const s = sheet({
      title: isNew ? 'Add meal' : 'Edit meal',
      body,
      actions: `<button type="button" class="btn btn-primary btn-block" data-save>${isNew ? 'Add' : 'Done'}</button>`,
    });
    const favLabel = body.querySelector('[data-fav-label]');

    // Where this meal's recipe comes from, with "View" and "Try another recipe".
    let recipeHit = null;
    async function fillRecipeInfo() {
      const box = body.querySelector('#m-recipe');
      if (!box || isNew) return;
      const [settings, mine] = await Promise.all([getSettings(), listUserRecipes()]);
      if (settings.builder === 'api') { box.innerHTML = ''; return; }
      recipeHit = findRecipe(m, mine);
      const r = recipeHit?.recipe;
      const btn = (label, ic) => `<button type="button" class="row row-btn accent" data-act="another">${icon(ic, 20)}<span>${label}</span></button>`;
      let inner;
      if (recipeHit?.kind === 'yours' && r.source === 'web') {
        inner = `<div class="row">
            <span class="row-main"><span class="row-title">${esc(r.title || m.name)}</span>
              <span class="row-sub">${esc(r.site || 'web')} · serves ${r.servings} · ${r.ingredients.length} ingredients</span></span>
            ${r.url ? `<a class="btn btn-secondary btn-mini" href="${esc(r.url)}" target="_blank" rel="noopener">View</a>` : ''}
          </div>${m.source?.value ? '' : btn('Try another recipe', 'refresh')}`;
      } else if (recipeHit?.kind === 'book') {
        inner = `<div class="row"><span class="row-main"><span class="row-title">From the recipe book</span></span></div>${btn('Use a recipe from the web instead', 'globe')}`;
      } else if (recipeHit) {
        inner = `<div class="row"><span class="row-main"><span class="row-title">Your recipe</span><span class="row-sub">${r.source === 'pasted' ? 'From your ingredients' : 'Estimated'}</span></span></div>${m.source?.value ? '' : btn('Look it up online instead', 'globe')}`;
      } else if (!m.source?.value) {
        inner = `<div class="row"><span class="row-main"><span class="row-title">No recipe yet</span></span></div>${btn('Look it up online', 'globe')}`;
      }
      box.innerHTML = inner ? `<h3 class="group-head" style="padding-top:20px"><span>Recipe</span></h3><div class="card">${inner}</div>` : '';
    }
    fillRecipeInfo();
    if (favLabel) listFavourites().then((f) => { favLabel.textContent = f.some((x) => keyOf(x.name) === keyOf(m.name)) ? 'Remove from favourites' : 'Add to favourites'; });

    body.addEventListener('click', async (e) => {
      stepperClick(e);
      const seg = e.target.closest('[data-type]');
      if (seg) {
        type = seg.dataset.type;
        body.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b === seg)));
        body.querySelectorAll('[data-src]').forEach((c) => { c.hidden = c.dataset.src !== type; });
        body.querySelector(type === 'url' ? '#m-url' : type === 'ingredients' ? '#m-ing' : '#m-name').focus();
      }
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'another') {
        const b = e.target.closest('[data-act]');
        const skip = recipeHit?.kind === 'yours' && recipeHit.recipe.source === 'web' ? (recipeHit.recipe.lookup?.skip ?? 0) + 1 : 0;
        b.disabled = true;
        b.querySelector('span').textContent = 'Looking…';
        try {
          const r = await lookUp(m, skip);
          toast(`Now using “${r.title}” from ${r.site}`);
        } catch (err) {
          toast(err.message);
        }
        fillRecipeInfo();
        return;
      }
      if (act === 'fav') {
        const name = body.querySelector('#m-name').value.trim() || m.name;
        const on = await toggleFavourite({ ...m, name, portions: Number(body.querySelector('output').textContent), source: readSource() });
        favLabel.textContent = on ? 'Remove from favourites' : 'Add to favourites';
        toast(on ? 'Added to favourites' : 'Removed from favourites');
      }
      if (act === 'delete') { s.close(); removeMeal(m); }
    });

    const readSource = () => {
      if (type === 'url') { const v = body.querySelector('#m-url').value.trim(); return v ? { type, value: v } : undefined; }
      if (type === 'ingredients') { const v = body.querySelector('#m-ing').value.trim(); return v ? { type, value: v } : undefined; }
      return undefined;
    };
    const nameFromUrl = (u) => {
      try {
        const slug = new URL(u).pathname.split('/').filter(Boolean).pop() || '';
        const words = slug.replace(/\.[a-z]+$/, '').replace(/[-_]+/g, ' ').replace(/\b\d+\b/g, '').trim();
        return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Recipe';
      } catch { return 'Recipe'; }
    };
    const saveBtn = s.dialog.querySelector('[data-save]');
    let saving = false;

    const save = async () => {
      if (saving) return;
      let name = body.querySelector('#m-name').value.trim();
      const source = readSource();
      const portions = Number(body.querySelector('[data-stepper="portions"] output').textContent);
      const free = (await getSettings()).builder !== 'api';
      let note = '';

      // Free mode: read the recipe now (no AI) and keep it as one of "your recipes".
      if (free && source?.type === 'url') {
        saving = true;
        saveBtn.disabled = true;
        saveBtn.textContent = 'Reading recipe…';
        try {
          const r = await readRecipeLink(source.value);
          if (!name) name = r.title || nameFromUrl(source.value);
          const res = await saveRecipeFromLines({ name, lines: r.ingredients, servings: r.servings || 4, source: 'web', url: r.url, site: r.site });
          note = `Read ${res.ingredients} ingredients from ${r.site}${r.servings ? ` (serves ${r.servings})` : ' (assumed it serves 4)'}`;
        } catch (e) {
          note = `${e.message}. It goes on the list as one line.`;
        }
        saving = false;
        saveBtn.disabled = false;
        saveBtn.textContent = isNew ? 'Add' : 'Done';
      }
      if (!name && source?.type === 'url') name = nameFromUrl(source.value);
      if (!name) { body.querySelector('#m-name').focus(); return; }
      if (source?.type === 'ingredients') source.serves = Number(body.querySelector('[data-stepper="serves"] output').textContent);
      if (free && source?.type === 'ingredients') {
        try {
          const res = await saveRecipeFromLines({ name, lines: source.value.split(/\n+/), servings: source.serves, source: 'pasted' });
          note = `Read ${res.ingredients} ingredients${res.skipped ? ` (${res.skipped} lines skipped)` : ''}`;
        } catch (e) {
          note = `${e.message}. It goes on the list as one line.`;
        }
      }
      if (isNew) await addMeal(name, { portions, source });
      else {
        const renamed = mealKey(m.name) !== mealKey(name);
        // Change just this meal in what's stored now (not the copy this sheet opened with).
        const saved = await updatePlan((p) => {
          const target = p.meals.find((x) => x.id === m.id);
          if (!target) return false;
          Object.assign(target, { name, portions });
          if (source) target.source = source; else delete target.source;
        });
        if (renamed) {
          lookups.delete(m.id);
          const target = saved?.meals.find((x) => x.id === m.id);
          if (target) autoLookUp(target);
        }
      }
      s.close();
      if (note) toast(note, { duration: 6000 });
    };
    s.dialog.querySelector('[data-save]').addEventListener('click', save);
    body.addEventListener('submit', (e) => { e.preventDefault(); save(); });
    if (isNew) body.querySelector('#m-name').focus();
  }

  async function onClick(e) {
    if (e.target.closest('#shuffle')) return; // the Fresh Picks card handles its own taps (its stepper must not count twice)
    const step = stepperClick(e);
    if (step) {
      // The stepper already shows the new value, so save without a refresh.
      await updatePlan((p) => {
        const meal = p.meals.find((m) => m.id === step.name);
        if (!meal) return false;
        meal.portions = step.value;
      }, { silent: true });
      return;
    }
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'edit') {
      const id = e.target.closest('[data-id]').dataset.id;
      const meal = (await getCurrentPlan()).meals.find((m) => m.id === id);
      if (meal) openMealSheet({ mode: 'plan', meal, onEdit: editMeal, onRemove: removeMeal });
    }
    if (action === 'add-advanced') {
      const input = $id('add-meal');
      const name = input.value;
      input.value = ''; // moves into the sheet, so it isn't left behind in the box
      editMeal({ id: uid(), name, portions: 2, source: { type: 'url', value: '' } }, true);
    }
    if (action === 'new-plan') {
      if (!(await getCurrentPlan()).meals.length) return toast('This plan is already empty');
      await newPlan();
      toast('New plan started. The last one is in past plans.');
    }
    if (action === 'build') {
      let plan = await getCurrentPlan();
      const existing = await getCurrentList();
      if (existing?.planId === plan.id && existing.items.length) {
        const ok = await confirmSheet({ title: 'Rebuild list?', message: 'The list is worked out again from this week\'s meals. Items you added by hand and ticks are kept; changes to the other items are replaced.', confirmLabel: 'Rebuild' });
        if (!ok) return;
      }
      // Look unknown meals up first.
      {
        let { unknown } = await analysePlan(plan);
        const searchable = unknown.filter((m) => !m.source?.value && lookups.get(m.id) !== 'looking');
        if (searchable.length) {
          toast(`Looking up ${plural(searchable.length, 'recipe')} online…`, { duration: 30000 });
          for (const m of searchable) { try { await lookUp(m); } catch { /* it gets a line of its own */ } }
          ({ unknown } = await analysePlan(await getCurrentPlan()));
          toast(unknown.length ? `Couldn't find ${plural(unknown.length, 'meal')} online` : 'Found them all', { duration: 2500 });
        }
        // anything still unknown goes on the list as one line, so it isn't forgotten
      }
      plan = await getCurrentPlan(); // anything added or changed meanwhile is included
      buildList(plan);
      location.hash = '#/list';
    }
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      const f = (await listFavourites()).find((x) => x.id === favBtn.dataset.fav);
      if (f) { await addMeal(f.name, { portions: f.portions, source: f.source }); toast(`Added ${f.name}`); }
    }
    const planBtn = e.target.closest('[data-plan]');
    if (planBtn) {
      const id = planBtn.dataset.plan;
      const choice = await actionSheet({
        title: planBtn.querySelector('.row-title').textContent,
        options: [
          { label: 'Load this plan and its list', icon: 'history', value: 'load' },
          { label: 'Duplicate as new plan', icon: 'copyPlus', value: 'dup' },
          { label: 'Delete', icon: 'trash', destructive: true, value: 'del' },
        ],
      });
      if (choice === 'load') { await loadPlan(id); toast('Plan loaded'); }
      if (choice === 'dup') { await duplicatePlan(id); toast('Duplicated. Adjust and build.'); }
      if (choice === 'del') await deletePlan(id);
    }
  }

  function onSubmit(e) {
    if (e.target.id !== 'add-form') return;
    e.preventDefault();
    const input = $id('add-meal');
    const value = input.value.trim();
    if (!value) return;
    input.value = '';
    input.focus(); // keep the keyboard up for the next meal
    addMeal(value); // saved in the background; the row appears when it's stored
  }

  const onChange = (e) => { if (['plan', 'favourites', 'build', 'all', 'recipes', 'settings', 'photos'].includes(e.detail)) draw(); };
  main.addEventListener('click', onClick);
  main.addEventListener('submit', onSubmit);
  bus.addEventListener('change', onChange);
  await draw();
  return () => {
    alive = false;
    shuffle.dispose();
    main.removeEventListener('click', onClick);
    main.removeEventListener('submit', onSubmit);
    bus.removeEventListener('change', onChange);
  };
}
