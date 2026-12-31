/** The first visit: a week of meals, last week's list in the history, two shops and a few favourites. */
import { createStore, getCurrentPlan, getSettings, listStores, newPlan, saveSettings, saveStore, toggleFavourite, updateList, updatePlan } from './repo.js';
import { buildList } from './build.js';
import { backfillBook } from './photos.js';
import { uid } from './format.js';

const meals = (list) => list.map(([name, portions]) => ({ id: uid(), name, portions }));

export async function seedDemo() {
  if ((await getSettings()).demoSeeded) return;
  await saveSettings({ demoSeeded: true, onboarded: true });
  const have = (await listStores()).map((s) => s.retailer);
  if (!have.includes('corner')) await saveStore({ ...(await createStore({ retailer: 'corner', branch: 'Mill Lane' })), template: 'calibrated' });
  if (!have.includes('basket')) await saveStore({ ...(await createStore({ retailer: 'basket', branch: 'Station Road' })), template: 'calibrated' });
  await backfillBook(); // the pictures
  // last week, already bought
  const old = await newPlan();
  await updatePlan((p) => { p.meals = meals([['Fish pie', 4], ['Lentil dahl', 3], ['Homemade pizza', 2], ['Tomato soup', 3]]); p.createdAt = Date.now() - 7 * 864e5; }, { silent: true, id: old.id });
  await buildList(await getCurrentPlan());
  await updateList((l) => { l.items.forEach((i) => { i.ticked = true; }); }, { silent: true });
  await updatePlan((p) => { p.builtAt = Date.now() - 7 * 864e5; }, { silent: true, id: old.id });
  // this week
  const plan = await newPlan();
  await updatePlan((p) => { p.meals = meals([['Chicken fajitas', 4], ['Spaghetti bolognese', 4], ['Salmon with rice and broccoli', 2], ['Overnight oats', 5], ['Mushroom risotto', 3]]); }, { silent: true, id: plan.id });
  await buildList(await getCurrentPlan());
  for (const [name, portions] of [['Homemade pizza', 2], ['Lentil dahl', 3], ['Pancakes', 3], ['Fish pie', 4]]) await toggleFavourite({ name, portions });
}

/** Settings → Start the demo again. */
export async function restartDemo() {
  const { resetAll } = await import('./repo.js');
  await resetAll();
  location.hash = '#/plan';
  location.reload();
}
