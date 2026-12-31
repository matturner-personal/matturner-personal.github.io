// Everything Milo has "done" so far. All of it is invented, and dated back from one Wednesday in May.
window.DEMO = ({ add, iso, DEMO_DAY, ACTS, W0 }) => {
  const S = { weeks: {}, miles: {}, words: {}, moments: {}, events: {}, settings: {}, notes: {}, favs: {}, nights: {}, checks: {} };
  let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const at = (days, hour = 19, min = 10) => { const d = add(DEMO_DAY, -days); d.setHours(hour, min); return +d; }, by = () => (rnd() < .5 ? 'p1' : 'p2');
  const now = Math.round((DEMO_DAY - W0) / 864e5), week = Math.floor(now / 7), AREAS = ['talk', 'move', 'feel', 'think', 'do', 'rest'];
  // stickers: most weeks are full, one was a rainy-day week, this one is half done
  for (let w = 0; w <= week; w++) {
    const t = {}, left = now - w * 7, mark = (k, d) => (t[k] = { by: by(), at: at(Math.max(0, left - d), 17 + (d % 3), 5 + d * 7) }), last = w === week;
    const step = (i) => (w < 16 ? `s${i}` : w < 26 ? `s${i}_p${w - 16}` : null);
    [0, 1, 2].forEach((i) => (last ? i < 1 : rnd() < .93) && mark(step(i), 1 + i * 2));
    AREAS.forEach((a, i) => (last ? i < 2 : w === 8 ? i === 5 : rnd() < .84) && mark(a, i));
    if (last) for (const k of ['d2b', 'd2m']) mark(k, 2);
    S.weeks[`w${String(w + 1).padStart(2, '0')}`] = w === 8 ? { t: { ...t, r0: { by: 'p2', at: at(left) }, r1: { by: 'p1', at: at(left - 1) }, r2: { by: 'p2', at: at(left - 3) } }, rainy: true } : { t };
  }
  // words, newest last
  ['mama:en', 'tata:cz', 'ball:en', 'auto:cz', 'haf:own', 'more:en', 'ještě:cz', 'duck:en', 'voda:cz', 'bus:en', 'nana:own', 'moon:en', 'bota:cz', 'up:en', 'pápá:cz', 'cheese:en', 'medvěd:cz', 'no:en', 'ne:cz', 'dog:en', 'pes:cz', 'puddle:en', 'boty:cz', 'mine:en', 'brm:own', 'jablko:cz', 'spoon:en', 'měsíc:cz', 'again:en', 'dům:cz', 'dig:en', 'vlak:cz', 'snail:en', 'pojď:cz', 'two:en', 'dva:cz', 'hot:en', 'knížka:cz', 'bubble:en', 'dešť:cz', 'potty:en', 'hotovo:cz', 'big digger:en', 'tata spí:cz']
    .forEach((x, i, l) => { const [t, k] = x.split(':'); S.words[`d${i}`] = { t, l: k, by: k === 'cz' ? 'p1' : 'p2', at: at((l.length - i) * 2.7) }; });
  [['Carried one leaf all the way home and put it to bed.', 'p1', 1], ['Told the dentist "no thank you" and then opened his mouth.', 'p2', 6], ['First whole song by himself. The words were his own.', 'p2', 13], ['Shared his banana with a pigeon. On purpose.', 'p1', 21], ['Blew out both candles before we had finished singing.', 'p1', 29], ['Went down the big slide, sat still, and said "again".', 'p2', 41], ['Fell asleep on Leo in eleven minutes. We counted.', 'p1', 66]]
    .forEach(([t, b, d], i) => (S.moments[`d${i}`] = { t, by: b, at: at(d) }));
  [['Swimming with Leo', 3], ['Picnic with the neighbours', 9], ['Visit the nursery together', 26]].forEach(([t, d], i) => (S.events[`d${i}`] = { t, d: iso(add(DEMO_DAY, d)), by: 'p2', at: at(4 + i) }));
  [['Spare trousers are in the pram bag now. Three pairs!', 'p2', 0, 9], ['He asked for the potty at the library. I nearly cried.', 'p1', 1, 18], ['Could you do Thursday bedtime? I have pottery.', 'p2', 2, 12]].forEach(([t, b, d, h], i) => (S.notes[`d${i}`] = { t, by: b, at: at(d, h) }));
  ACTS.filter((x, i) => [3, 17, 41, 58, 77, 102, 131].includes(i)).forEach((x, i) => (S.favs[x.id] = { on: true, by: by(), at: at(8 + i * 9) }));
  for (let d = 13; d >= 1; d--) { const n = add(DEMO_DAY, -d), p1 = [0, 1, 5, 6].includes(n.getDay()); S.nights[iso(n)] = { who: p1 ? 'p1' : 'p2', how: d === 9 ? 2 : rnd() < .74 ? 0 : 1, by: p1 ? 'p1' : 'p2', at: at(d, 20) }; }
  // checkpoints: an uneven start, then steadily better
  S.checks.c1 = { a: { q0: 1, q1: 2, q2: 1, q3: 0, q4: 0, par: 1 }, by: 'p1', at: at(now - 5), note: 'He sleeps best after a walk. Songs work, whispering does not.' };
  S.checks.c2 = { a: { q0: 0, q1: 0, q2: 0, q3: 1, q4: 0, par: 0 }, by: 'p2', at: at(now - 54), note: 'Fridays are easy now. Sundays not yet.' };
  S.checks.c3 = { a: { q0: 0, q1: 0, q2: 1, q3: 0, q4: 0, par: 0 }, by: 'p1', at: at(now - 110), note: 'Everyone slept through on his birthday.' };
  ['a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a7', 'a8', 'a9', 'b0', 'b3', 'z0', 'z1', 'z3', 'z4', 'z5', 'z6'].forEach((k, i) => (S.miles[k] = { on: true, by: by(), at: at(90 - i * 4) }));
  S.settings.plan = { nur: 'yes', cot: 'later', cot_by: 'p2', cot_at: at(12) };
  return S;
};
