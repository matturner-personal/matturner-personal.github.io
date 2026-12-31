/** Settings: accent colour, recipe book, deals, diet, price book, section overrides, backup. */
import { getActiveRetailer,
  getSettings, saveSettings, listPrices, setPrice, deletePrice, getOverrides, deleteOverride,
  exportAll, importAll, resetAll, listUserRecipes, deleteUserRecipe, getIdeaPrefs, bus, getDietPrefs } from '../lib/repo.js';
import { BOOK_MEALS } from '../lib/engine.js';
import { knownPhotos, backfillBook } from '../lib/photos.js';
import { photoFor } from '../lib/recipe-photos.js';
import { thumbHtml, photoCredit } from '../lib/view-bits.js';
import { getStaples, normaliseStaples, loadDeals } from '../lib/deals.js';
import { DEFAULT_STAPLES, MAX_STAPLES } from '../lib/staples.js';
import { retailerOf } from '../lib/retailers.js';
import { restoreIdea, listRejections, makeNever, resetRejections, snoozeDays } from '../lib/ideas-flow.js';
import { ACCENTS } from '../lib/theme.js';
import { CATEGORY_BY_ID } from '../lib/categories.js';
import { money } from '../lib/format.js';
import { esc, el, calmRedraw } from '../lib/dom.js';
import { ALLERGENS, DIET_NEEDS, allergenLabel, dietLabel } from '../lib/allergens.js';
import { icon } from '../lib/icons.js';
import { sheet, confirmSheet, toast, autosizeMoney } from '../lib/ui.js';
import { restartDemo } from '../lib/demo-seed.js';

export async function render(main) {
  async function draw() {
    const [settings, prices, overrides, mine, ideaPrefs, staples, diet, photos] = await Promise.all([getSettings(), listPrices(), getOverrides(), listUserRecipes(), getIdeaPrefs(), getStaples(), getDietPrefs(), knownPhotos()]);
    if (calm.hold()) return; // a finger went down (or typing began) while this was reading: paint after it lifts
    const dealsOn = settings.dealsEnabled !== false;
    const rej = await listRejections();
    const snoozeFor = await snoozeDays();
    const isPreset = ACCENTS.some((a) => a.value.toLowerCase() === settings.accent.toLowerCase());
    const ovList = Object.values(overrides).sort((a, b) => a.name.localeCompare(b.name));

    main.innerHTML = `
      <header class="nav"><div><h1>Settings</h1></div></header>

      <section class="group" aria-labelledby="ac-h">
        <h2 class="group-head" id="ac-h"><span>Accent colour</span></h2>
        <div class="card swatches" role="group" aria-label="Accent colour">
          ${ACCENTS.map((a) => `<button type="button" class="swatch" style="background:${a.value};--swatch:${a.value}" data-accent="${a.value}" aria-pressed="${settings.accentMode === 'custom' && a.value.toLowerCase() === settings.accent.toLowerCase()}" aria-label="${a.name}">${settings.accentMode === 'custom' && a.value.toLowerCase() === settings.accent.toLowerCase() ? icon('check', 20) : ''}</button>`).join('')}
          <label class="swatch custom" style="--swatch:${settings.accent}" aria-pressed="${!isPreset}">
            <span class="visually-hidden">Custom colour</span>
            <input type="color" value="${settings.accent}" data-custom>
          </label>
        </div>
        <div class="card" style="margin-top:12px">
          <label class="row" for="accent-shop">
            <span class="row-main"><span class="row-title">Match the shop</span><span class="row-sub">Each shop has its own colour</span></span>
            <span class="switch"><input type="checkbox" id="accent-shop" role="switch" ${settings.accentMode !== 'custom' ? 'checked' : ''}><span></span></span>
          </label>
        </div>
      </section>

      <section class="group" aria-labelledby="lb-h">
        <h2 class="group-head" id="lb-h"><span>Recipe book</span></h2>
        <div class="card">
          <button type="button" class="row row-btn" data-action="book">
            <span class="row-main"><span class="row-title">Recipe book</span><span class="row-sub">${BOOK_MEALS.length} meals built in</span></span>
            <span class="row-end">${icon('right', 18, 'chev')}</span>
          </button>
        </div>
        <p class="group-foot">Quick Shop works out the list for any of these on this phone, even offline.</p>
      </section>

      ${mine.length ? `
      <section class="group" aria-labelledby="yr-h">
        <h2 class="group-head" id="yr-h"><span>Your recipes</span><span class="count">${mine.length}</span></h2>
        <div class="card">
          ${mine.map((r) => `
            <div class="row has-thumb">
              ${thumbHtml(photoFor(r, photos)?.src, { size: 44, name: r.name })}
              <span class="row-main"><span class="row-title">${esc(r.name)}</span><span class="row-sub">${r.ingredients.length} ingredients · ${r.source === 'web' ? `from ${esc(r.site || 'the web')}` : r.source === 'pasted' ? 'from your ingredients' : 'estimated'}</span></span>
              <button type="button" class="icon-btn del-btn" data-recipe="${esc(r.key)}" aria-label="Forget ${esc(r.name)}">${icon('x', 20)}</button>
            </div>`).join('')}
        </div>
        <p class="group-foot">Recipes from links and pasted ingredients. Forget one to have it worked out again next time.</p>
      </section>` : ''}

      <section class="group" aria-labelledby="dl-h">
        <h2 class="group-head" id="dl-h"><span>Deals of the week</span></h2>
        <div class="card">
          <label class="row" for="deals-on">
            <span class="row-main"><span class="row-title">Look for this week's deals</span><span class="row-sub">Meal ideas are built around them</span></span>
            <span class="switch"><input type="checkbox" id="deals-on" role="switch" ${dealsOn ? 'checked' : ''}><span></span></span>
          </label>
          <button type="button" class="row row-btn" data-action="staples">
            <span class="row-main"><span class="row-title">Staples to check</span><span class="row-sub">${staples.length} · each looked up every 12 hours</span></span>
            <span class="row-end">${icon('right', 18, 'chev')}</span>
          </button>
        </div>
        <p class="group-foot">Quick Shop checks the things you buy most at the shop you're using and keeps the ones on offer.</p>
      </section>

      <section class="group" aria-labelledby="rc-h">
        <h2 class="group-head" id="rc-h"><span>Recipes</span></h2>
        <div class="card">
          <label class="row" for="recipe-on">
            <span class="row-main"><span class="row-title">Look up recipes online</span><span class="row-sub">Kitchen Shelf, a made-up recipe site</span></span>
            <span class="switch"><input type="checkbox" id="recipe-on" role="switch" ${settings.recipeLookup !== false ? 'checked' : ''}><span></span></span>
          </label>
        </div>
        <p class="group-foot">When you add a meal, its ingredients are read from a recipe page's own data. Off uses the recipe book and your own recipes.</p>
      </section>

      <section class="group" aria-labelledby="dt-h">
        <h2 class="group-head" id="dt-h"><span>Diet &amp; allergens</span></h2>
        <div class="card">
          <button type="button" class="row row-btn" data-action="diet-needs">
            <span class="row-main"><span class="row-title">Diets we follow</span><span class="row-sub">${diet.needs.length ? esc(diet.needs.map(dietLabel).join(', ')) : 'None'}</span></span>
            <span class="row-end">${icon('right', 18, 'chev')}</span>
          </button>
          <button type="button" class="row row-btn" data-action="diet-avoid">
            <span class="row-main"><span class="row-title">Allergens to avoid</span><span class="row-sub">${diet.avoid.length ? esc(diet.avoid.map((a) => allergenLabel(a, true)).join(', ')) : 'None'}</span></span>
            <span class="row-end">${icon('right', 18, 'chev')}</span>
          </button>
          <label class="row" for="diet-hide">
            <span class="row-main"><span class="row-title">Leave out meals that don't suit</span><span class="row-sub">In Fresh Picks. Off shows them with a warning</span></span>
            <span class="switch"><input type="checkbox" id="diet-hide" role="switch" ${diet.hideConflicts ? 'checked' : ''}><span></span></span>
          </label>
        </div>
        <p class="group-foot">Meals that don't suit get a warning tag on the Plan screen and in the meal sheet. This is worked out from ingredients, so it is indicative: always check product labels.</p>
      </section>

      <section class="group" aria-labelledby="fp-h">
        <h2 class="group-head" id="fp-h"><span>Fresh Picks</span></h2>
        <div class="card">
          <div class="row row-stack">
            <span class="row-main"><span class="row-title" id="snooze-l">"Not now" hides a recipe for</span></span>
            <div class="segmented" role="group" aria-labelledby="snooze-l">
              ${[[0, 'This session'], [7, '1 week'], [14, '2 weeks'], [28, '4 weeks']].map(([d, l]) => `<button type="button" data-snooze="${d}" aria-pressed="${snoozeFor === d}">${l}</button>`).join('')}
            </div>
          </div>
          <label class="row" for="similar-echo">
            <span class="row-main"><span class="row-title">Fewer very similar recipes</span><span class="row-sub">After "Don't suggest again", near-identical recipes are a little less likely for a few weeks</span></span>
            <span class="switch"><input type="checkbox" id="similar-echo" role="switch" ${settings.similarEcho !== false ? 'checked' : ''}><span></span></span>
          </label>
        </div>
      </section>

      ${rej.snoozed.length ? `
      <section class="group" aria-labelledby="sn-h">
        <h2 class="group-head" id="sn-h"><span>Snoozed</span><span class="count">${rej.snoozed.length}</span></h2>
        <div class="card">
          ${rej.snoozed.map((d) => `
            <div class="row dislike-row" data-kind="snooze">
              <span class="row-main"><span class="row-title">${esc(d.name)}</span><span class="row-sub">Back ${esc(new Date(d.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}${d.site ? ` · ${esc(d.site)}` : ''}</span></span>
              <button type="button" class="text-btn" data-never="${esc(d.key)}" aria-label="Never suggest ${esc(d.name)}">Never</button>
              <button type="button" class="text-btn strong" data-undislike="${esc(d.key)}" aria-label="Restore ${esc(d.name)}">Restore</button>
            </div>`).join('')}
          <button type="button" class="row row-btn destructive" data-action="reset-snoozed">${icon('refresh', 20)}<span>Reset snoozed</span></button>
        </div>
        <p class="group-foot">"Not now" hides a recipe for a while, with no effect on similar ones.</p>
      </section>` : ''}

      ${rej.never.length ? `
      <section class="group" aria-labelledby="nv-h">
        <h2 class="group-head" id="nv-h"><span>Never suggest</span><span class="count">${rej.never.length}</span></h2>
        <div class="card">
          ${rej.never.map((d) => `
            <div class="row dislike-row" data-kind="never">
              <span class="row-main"><span class="row-title">${esc(d.name)}</span><span class="row-sub">Since ${esc(new Date(d.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}${d.site ? ` · ${esc(d.site)}` : ''}</span></span>
              <button type="button" class="text-btn strong" data-undislike="${esc(d.key)}" aria-label="Restore ${esc(d.name)}">Restore</button>
            </div>`).join('')}
          <button type="button" class="row row-btn destructive" data-action="reset-never">${icon('refresh', 20)}<span>Reset never suggest</span></button>
        </div>
      </section>` : ''}

      <section class="group" aria-labelledby="pb-h">
        <h2 class="group-head" id="pb-h"><span>Price book</span><span class="count">${prices.length}</span></h2>
        <div class="card">
          ${prices.length ? prices.map((p) => `
            <button type="button" class="row row-btn" data-price="${esc(p.term)}">
              <span class="row-main"><span class="row-title">${esc(p.item || p.term)}</span><span class="row-sub">${esc([retailerOf(p.retailer).name, p.productName].filter(Boolean).join(' · '))}</span></span>
              <span class="row-end">${money(p.price)} ${icon('right', 18, 'chev')}</span>
            </button>`).join('') : '<div class="row"><span class="row-sub" style="margin:0">Prices you enter or correct on your list appear here.</span></div>'}
        </div>
      </section>

      ${ovList.length ? `
      <section class="group" aria-labelledby="ov-h">
        <h2 class="group-head" id="ov-h"><span>Remembered sections</span><span class="count">${ovList.length}</span></h2>
        <div class="card">
          ${ovList.map((o) => `
            <div class="row">
              <span class="row-main"><span class="row-title">${esc(o.name)}</span><span class="row-sub">${esc(CATEGORY_BY_ID[o.category]?.name || o.category)}</span></span>
              <button type="button" class="icon-btn del-btn" data-ov="${esc(o.key)}" aria-label="Forget section for ${esc(o.name)}">${icon('x', 20)}</button>
            </div>`).join('')}
        </div>
      </section>` : ''}

      <section class="group" aria-labelledby="da-h">
        <h2 class="group-head" id="da-h"><span>Data</span></h2>
        <div class="card">
          <button type="button" class="row row-btn accent" data-action="export">${icon('download', 20)}<span>Export backup (JSON)</span></button>
          <label class="row row-btn accent" style="cursor:pointer">${icon('upload', 20)}<span>Import backup</span><input type="file" accept="application/json,.json" data-import class="visually-hidden"></label>
          <button type="button" class="row row-btn accent" data-action="restart">${icon('refresh', 20)}<span>Start the demo again</span></button>
          <button type="button" class="row row-btn destructive" data-action="reset">${icon('trash', 20)}<span>Erase all data</span></button>
        </div>
        <p class="group-foot">Everything is stored on this device only. The shops, prices and recipes are made up.</p>
      </section>`;
  }

  const calm = calmRedraw(main, () => draw());

  function editPrice(term) {
    listPrices().then((all) => {
      const p = all.find((x) => x.term === term);
      if (!p) return;
      const body = el(`<form autocomplete="off"><div class="card">
          <div class="row input-row"><label for="pb-price">Price</label><span class="money-input" style="margin-left:auto">£<input class="field" id="pb-price" type="number" inputmode="decimal" min="0" step="0.01" value="${p.price.toFixed(2)}"></span></div>
        </div>
        <div class="card" style="margin-top:24px"><button type="button" class="row row-btn destructive" data-del>${icon('trash', 20)}<span>Remove from price book</span></button></div>
      </form>`);
      const s = sheet({ title: `${p.item || p.term} · ${retailerOf(p.retailer).name}`, body, actions: '<button type="button" class="btn btn-primary btn-block" data-ok>Save</button>' });
      autosizeMoney(body.querySelector('#pb-price'));
      const ok = async () => {
        const v = Number(body.querySelector('input').value);
        if (Number.isFinite(v) && v >= 0) await setPrice(p.item || p.term, Math.round(v * 100) / 100, p.productName, { retailer: p.retailer, productId: p.productId, link: p.link });
        s.close();
      };
      s.dialog.querySelector('[data-ok]').addEventListener('click', ok);
      body.addEventListener('submit', (e) => { e.preventDefault(); ok(); });
      body.querySelector('[data-del]').addEventListener('click', async () => { await deletePrice(p.term); s.close(); });
    });
  }

  async function onClick(e) {
    const undis = e.target.closest('[data-undislike]');
    if (undis) return restoreIdea(undis.dataset.undislike).then(() => draw());
    const never = e.target.closest('[data-never]');
    if (never) return makeNever(never.dataset.never).then(() => draw());
    const snz = e.target.closest('[data-snooze]');
    if (snz) return saveSettings({ snoozeDays: Number(snz.dataset.snooze) });
    if (e.target.closest('[data-action="reset-snoozed"]') && await confirmSheet({ title: 'Reset snoozed?', message: 'Every recipe you said "Not now" to can be suggested again.', confirmLabel: 'Reset', destructive: true })) { await resetRejections('snooze'); toast('Snoozed recipes reset'); draw(); return; }
    if (e.target.closest('[data-action="reset-never"]') && await confirmSheet({ title: 'Reset never suggest?', message: 'Every recipe you said "Don\'t suggest again" to can be suggested again.', confirmLabel: 'Reset', destructive: true })) { await resetRejections('never'); toast('Never suggest list reset'); draw(); return; }
    const rec = e.target.closest('[data-recipe]');
    if (rec) {
      const r = (await listUserRecipes()).find((x) => x.key === rec.dataset.recipe);
      if (r && await confirmSheet({ title: `Forget ${r.name}?`, message: 'Next time you plan it, Quick Shop will work it out again.', confirmLabel: 'Forget', destructive: true })) await deleteUserRecipe(r.key);
      return;
    }
    const sw = e.target.closest('[data-accent]');
    if (sw) return saveSettings({ accent: sw.dataset.accent, accentMode: 'custom' });
    const pb = e.target.closest('[data-price]');
    if (pb) return editPrice(pb.dataset.price);
    const ov = e.target.closest('[data-ov]');
    if (ov) return deleteOverride(ov.dataset.ov);
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'export') {
      const blob = new Blob([JSON.stringify(await exportAll(), null, 2)], { type: 'application/json' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `quick-shop-${new Date().toISOString().slice(0, 10)}.json` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    if (action === 'staples') return editStaples();
    if (action === 'diet-needs') return editDietNeeds();
    if (action === 'diet-avoid') return editAllergens();
    if (action === 'book') {
      // Every recipe-book meal with its photo (looked up once: the same dish on Kitchen Shelf, else its main
      // ingredient on Orchard), credited to where it came from; the app's placeholder when there's none.
      const bookRows = (known) => BOOK_MEALS.map((n) => {
        const p = photoFor({ name: n }, known);
        return `<div class="row has-thumb book-row">${thumbHtml(p?.src, { size: 52, name: n })}<span class="row-main"><span class="row-title">${esc(n)}</span>${p ? `<span class="row-sub">${photoCredit(p)}</span>` : ''}</span></div>`;
      }).join('');
      const known = await knownPhotos();
      const missing = BOOK_MEALS.filter((n) => !photoFor({ name: n }, known)).length;
      const s = sheet({ title: 'Recipe book', body: `<p class="sheet-text">Type any of these (or close to it) and Quick Shop works out the list itself, offline. Anything else is looked up on Kitchen Shelf.</p>
        
        <div class="card" id="book-rows">${bookRows(known)}</div>` });
      if (missing) {
        backfillBook().then(async () => {
          const now = await knownPhotos();
          const left = BOOK_MEALS.filter((n) => !photoFor({ name: n }, now)).length;
          const rows = s.dialog.querySelector('#book-rows');
          if (rows) rows.innerHTML = bookRows(now);
        });
      }
    }
    if (action === 'restart' && await confirmSheet({ title: 'Start the demo again?', message: 'Your changes are cleared and the example week comes back.', confirmLabel: 'Start again' })) await restartDemo();
    if (action === 'reset' && await confirmSheet({ title: 'Erase all data?', message: 'Plans, lists, favourites, stores and your price book will be deleted from this device.', confirmLabel: 'Erase everything', destructive: true })) {
      await resetAll();
      await saveSettings({ demoSeeded: true });
      toast('All data erased');
    }
  }
  async function onChangeInput(e) {
    if (e.target.id === 'accent-shop') return saveSettings({ accentMode: e.target.checked ? 'store' : 'custom' });
    if (e.target.id === 'recipe-on') return saveSettings({ recipeLookup: e.target.checked });
    if (e.target.id === 'similar-echo') return saveSettings({ similarEcho: e.target.checked });
    if (e.target.id === 'diet-hide') return saveSettings({ diet: { ...(await getDietPrefs()), hideConflicts: e.target.checked } });
    if (e.target.id === 'deals-on') { await saveSettings({ dealsEnabled: e.target.checked }); if (e.target.checked) loadDeals({ waitMs: 0 }); return; }
    if (e.target.matches('[data-custom]')) return saveSettings({ accent: e.target.value, accentMode: 'custom' });
    if (e.target.matches('[data-import]')) {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (!(await confirmSheet({ title: 'Import backup?', message: 'This replaces everything on this device with the backup.', confirmLabel: 'Import' }))) return;
        await importAll(data);
        toast('Backup imported');
      } catch (err) {
        toast(err.message || "Couldn't read that file");
      }
    }
  }
  const onBus = () => calm.request();
  main.addEventListener('click', onClick);
  main.addEventListener('change', onChangeInput);
  bus.addEventListener('change', onBus);
  await draw();
  return () => {
    calm.dispose();
    main.removeEventListener('click', onClick);
    main.removeEventListener('change', onChangeInput);
    bus.removeEventListener('change', onBus);
  };
}
