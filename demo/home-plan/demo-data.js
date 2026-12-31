// A made-up family, filled in backwards from today so the demo always looks lived in.
// Leo, Nina and Milo don't exist. Every name, sum and date here is invented.
window.DEMO = () => {
  const at = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const wd = (at(0).getDay() + 6) % 7, day = (n) => iso(at(n - wd)), W = (w, i) => day(w * 7 + i);   // W(0, 0) is this Monday
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
  const S = { famR: {}, famX: {}, famA: {}, famM: {}, famF: {}, famO: {}, famN: {}, famW: {}, famS: {}, famC: {}, famT: {} };
  S.famC.people = { p1: 'Leo', p2: 'Nina', kid: 'Milo' };

  // ---- the usual week, going back almost a year ----
  const PAST = 50, from = W(-PAST, 0), c = (w, s, x = {}) => ({ w, s, t: null, e: null, ad: null, n: null, ...x });
  const routine = (id, name, cat, o, days) => (S.famR[id] = { name, cat, o, tr: null, v: { [from]: days } });
  const all = (f) => Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [i, f(i)]));
  routine('up', 'Up with Milo', 'care', 0, all((i) => c('1212121'[i] === '1' ? 'p1' : 'p2', 0)));
  routine('office', 'Leo office', 'work', 1, { 1: c('p1', 1, { ad: 1 }), 3: c('p1', 1, { ad: 1 }) });
  routine('work', 'Nina work', 'work', 2, { 0: c('p2', 1, { t: '09:30', e: '13:00' }), 2: c('p2', 1, { t: '09:30', e: '13:00' }), 4: c('p2', 1, { t: '09:30', e: '12:30', n: 'Studio' }) });
  routine('nap', 'Nap', 'care', 3, all((i) => c(i === 0 || i === 2 || i === 6 ? 'p1' : 'p2', 3, i === 6 ? { n: 'Pram' } : {})));
  routine('bath', 'Bath', 'care', 4, all((i) => c(i === 2 ? 'skip' : i % 2 ? 'p2' : 'p1', 5)));
  routine('bed', 'Bedtime', 'care', 5, all((i) => c(i % 2 ? 'p1' : 'p2', 5)));
  routine('t1', 'Leo time', 'own', 6, { 0: c('p1', 6, { t: '20:00', n: 'Climbing' }), 5: c('p1', 1, { n: 'Run' }) });
  routine('t2', 'Nina time', 'own', 7, { 2: c('p2', 6, { t: '19:30', n: 'Pottery' }), 6: c('p2', 1, { n: 'Swim' }) });
  routine('us', 'Film night', 'us', 8, { 4: c('both', 6) });

  // ---- real weeks are never quite the usual one ----
  for (let w = -PAST; w < 0; w++) {
    if (rnd() < .5) { const i = Math.floor(rnd() * 7), b = S.famR.bath.v[from][i].w; S.famX[`${W(w, i)}_bath`] = c(b === 'p1' ? 'p2' : 'p1', 5); }
    if (rnd() < .3) S.famX[`${W(w, 4)}_us`] = c('', 6);
    if (rnd() < .25) S.famX[`${W(w, 3)}_office`] = c('', 1);
  }
  S.famX[`${W(0, 3)}_bath`] = c('p1', 5, { n: 'Hair wash' }); S.famX[`${W(0, 5)}_nap`] = c('p1', 3, { n: 'In the carrier, on a walk' });
  const once = (d, name, cat, w, s, x) => (S.famA[`a${Object.keys(S.famA).length}`] = { ...c(w, s, x), name, cat, d });
  once(W(0, 1), 'Health visitor', 'care', 'p2', 1, { t: '10:30', e: '11:15' }); once(W(0, 5), 'Lunch with Grandma Ines', 'home', 'both', 2, { t: '12:30', n: 'Bring the cake' });
  once(W(0, 6), 'Forest walk', 'home', 'both', 3); once(W(1, 2), 'Flat inspection', 'home', 'p1', 1, { t: '11:00' }); once(W(1, 5), 'Swimming, first lesson', 'care', 'p1', 1, { t: '09:45', e: '10:15' }); once(W(-1, 6), 'Museum of trains', 'home', 'both', 1);

  // ---- dinners ----
  const FOOD = ['Fish pie', 'Chickpea curry', 'Pasta with peas', 'Roast chicken', 'Leftovers', 'Tomato soup', 'Lentil bake', 'Risotto', 'Omelette and salad', 'Homemade pizza', 'Salmon and rice', 'Veg chilli', 'Pancakes', 'Noodle stir-fry'];
  for (let w = -PAST; w < 0; w++) for (let i = 0; i < 7; i++) if (rnd() < .82) S.famM[W(w, i)] = { n: i === 5 ? 'Homemade pizza' : pick(FOOD), w: pick(['p1', 'p2', 'both']) };
  ['Soup', 'Fish pie', 'Veg chilli', 'Tacos', 'Pizza', 'Roast'].forEach((n, i) => (S.famM[W(0, i)] = { n, w: i % 2 ? 'p2' : 'p1' }));
  ['Lentil bake', 'Fish pie'].forEach((n, i) => (S.famM[W(1, i)] = { n, w: i ? 'p2' : 'p1' }));

  // ---- to do ----
  const now = Date.now(), todo = (x, w, d, n = '', ago = 3, done = null) => (S.famT[`t${Object.keys(S.famT).length}`] = { x, w, d, n, at: now - ago * 864e5, done });
  const t = iso(at(0));
  todo('Book the car in for its MOT', 'p1', t, 'Before the end of the month', 9); todo('Reply to nursery about settling-in days', 'p2', t); todo('Buy a wedding card', '', iso(at(1)), 'Tom and Yara'); todo('Return the library books', 'p1', iso(at(3)));
  todo('New winter boots for Milo', 'p2', iso(at(9)), 'Size 23'); todo('Fix the dripping kitchen tap', 'p1', null, '', 23); todo('Choose photos for the album', '', null, '', 40); todo('Find a new home for the baby bath', 'p2', null, '', 16);
  [['Renew the contents insurance', 'p1', 2], ['Order more nappies', 'p2', 3], ['Post Grandma’s birthday parcel', '', 5], ['Descale the kettle', 'p1', 8], ['Register for swimming', 'p2', 12], ['Clear the balcony', '', 19], ['Update the emergency contacts', 'p2', 24]].forEach(([x, w, d]) => todo(x, w, iso(at(-d)), '', d + 4, iso(at(-d))));

  // ---- money, in pence ----
  const mo = (n) => { const d = at(0); d.setDate(1); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); }, fix = (id, name, sg, a, dom) => (S.famF[id] = { name, sg, v: { [mo(-7)]: { a, dom, on: 1 } } });
  fix('f1', 'Leo’s pay', 1, 241000, 28); fix('f2', 'Nina’s pay', 1, 128000, 25); fix('f3', 'Child benefit', 1, 10400, 4); fix('f4', 'Rent', -1, 142000, 1); fix('f5', 'Energy', -1, 13800, 6); fix('f6', 'Council tax', -1, 15600, 3); fix('f7', 'Phones and broadband', -1, 5200, 12); fix('f8', 'Savings', -1, 30000, 29); fix('f9', 'Groceries', -1, 52000, 15);
  const last = (m) => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate(), other = (m, d, name, sg, a) => (S.famO[`o${Object.keys(S.famO).length}`] = { name, sg, a, d: `${m}-${String(Math.min(d, last(m))).padStart(2, '0')}` });
  for (let n = -6; n <= 0; n++) { const m = mo(n); other(m, 9, pick(['Shoes', 'Dentist', 'Garden centre', 'Train tickets']), -1, 2400 + Math.floor(rnd() * 60) * 100); other(m, 17, pick(['Eating out', 'Birthday present', 'Bike repair', 'Zoo']), -1, 1800 + Math.floor(rnd() * 50) * 100); if (rnd() < .5) other(m, 21, 'Pottery sold', 1, 3500 + Math.floor(rnd() * 40) * 100); }
  [1184000, 1217500, 1236000, 1279000, 1301500, 1348000, 1392000].forEach((a, i) => (S.famN[mo(i - 6)] = { a }));

  // ---- Sunday check-ins, and one week that was simply too much ----
  const GOOD = ['Swapping bath on the late days', 'Two proper lie-ins', 'Cooking twice as much on Sunday', 'Phones away at dinner', 'A walk every day, even in the rain', 'Film night actually happened'], NEXT = ['Lay out clothes the night before', 'Book the sitter earlier', 'Keep Wednesday evening free', 'Plan dinners on Saturday', 'Start bedtime ten minutes sooner'];
  for (let w = -PAST; w < 0; w++) if (rnd() < .8) S.famW[W(w, 0)] = { feel: pick([3, 3, 2, 3, 2, 3, 1]), good: pick(GOOD), next: pick(NEXT), done: 1 };
  S.famW[W(-9, 0)] = { rough: 1, feel: 1, good: 'We all had the same cold. Soup helped.', next: '', done: 1 };

  // ---- sleep, for the last two months ----
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  for (let n = -60; n < 0; n++) { const d = iso(at(n)); ((S.famS[d.slice(0, 7)] ??= { d: {} }).d)[d.slice(8)] = { wake: hm(375 + Math.floor(rnd() * 45)), nap: 70 + Math.floor(rnd() * 50), bed: hm(1155 + Math.floor(rnd() * 40)) }; }
  return S;
};
