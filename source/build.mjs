// Turns content/apps.mjs into the site's index.html and offline list. No packages needed: node build.mjs [folder of the site]
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { apps, story } from './content/apps.mjs';

const OUT = (process.argv[2] || new URL('..', import.meta.url).pathname).replace(/\/?$/, '/');
const GH = 'https://github.com/matturner-personal';

const by = Object.fromEntries(apps.map((a) => [a.id, a]));
const SIG = 'M8 90C14 70 26 58 34 64C42 72 36 110 32 138C36 100 52 60 72 60C90 60 84 98 80 138C84 100 100 60 120 60C140 60 132 98 129 120C127 140 142 144 154 128C164 114 170 86 184 72C198 58 216 60 226 72C210 56 186 64 176 92C166 122 178 142 196 138C214 134 224 104 228 70C224 98 220 120 226 132C234 147 256 128 266 100C274 76 280 44 282 12C278 48 270 92 270 116C270 138 286 142 302 134C312 129 320 125 330 124';
const CROSS = 'M250 62L308 58';   // the bar of the t, a second stroke like in real handwriting
const icons = {
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.500v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  apps: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.800"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.800"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.800"/>',
  story: '<path d="M4 7c3-4 5 3 8 0s5-1 5 2-8 2-8 5 8 0 8 3-3 3-5 2"/>',
  left: '<path d="M14.500 5.500 8 12l6.500 6.500"/>', right: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${icons[n]}</svg>`;
const sig = (cls) => `<svg class="${cls}" viewBox="0 0 330 150" aria-hidden="true"><path d="${SIG}${CROSS}"/></svg>`;
const vars = (a) => `--cl:${a.c};--cd:${a.cd};--tl:${a.tl};--td:${a.td};--hb:${a.hb};--hi:${a.hi};--hs:${a.hs};--hl:${a.hl}`;
// GitHub's own icon, from Octicons (MIT). Drawn once at the top of the page and reused.
const OCTICON = 'M12 1C5.923 1 1 5.923 1 12c0 4.867 3.149 8.979 7.521 10.436.55.096.756-.233.756-.522 0-.262-.013-1.128-.013-2.049-2.764.509-3.479-.674-3.699-1.292-.124-.317-.66-1.293-1.127-1.554-.385-.207-.936-.715-.014-.729.866-.014 1.485.797 1.691 1.128.99 1.663 2.571 1.196 3.204.907.096-.715.385-1.196.701-1.471-2.448-.275-5.005-1.224-5.005-5.432 0-1.196.426-2.186 1.128-2.956-.111-.275-.496-1.402.11-2.915 0 0 .921-.288 3.024 1.128a10.2 10.2 0 0 1 2.75-.371c.936 0 1.871.123 2.75.371 2.104-1.43 3.025-1.128 3.025-1.128.605 1.513.221 2.64.111 2.915.701.77 1.127 1.747 1.127 2.956 0 4.222-2.571 5.157-5.019 5.432.399.344.743 1.004.743 2.035 0 1.471-.014 2.654-.014 3.025 0 .289.206.632.756.522C19.851 20.979 23 16.854 23 12c0-6.077-4.922-11-11-11';
const mark = '<svg class="ghi" aria-hidden="true"><use href="#gh-mark"/></svg>';
const code = (a) => `<a class="gh" href="${GH}/${a.repo}" target="_blank" rel="noopener" title="${a.name} on GitHub">${mark}<span class="sr">${a.name} on GitHub</span></a>`;
const icon = (a, cls = '') => `<img class="icon ${cls}" src="img/icon-${a.id}.webp" width="96" height="96" alt="" decoding="async">`;
const shot = (a, i, sizes, { lazy = true, alt } = {}) =>
  `<img src="img/${a.id}-${i}-s.webp" srcset="img/${a.id}-${i}-s.webp 400w, img/${a.id}-${i}.webp 780w" sizes="${sizes}" width="390" height="844" alt="${alt ?? `${a.name}: ${a.shots[i - 1][0].toLowerCase()}`}" ${lazy ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async">`;
const screen = (a, sizes, o) => `<span class="scr" style="background:linear-gradient(${a.edge[0]} 50%,${a.edge[1]} 50%)">${shot(a, 1, sizes, o)}</span>`;
const art = (a, on) => `<div class="art" data-art="${a.art.d}" style="${on ? `--cl:${a.hl};--cd:${a.hl}` : vars(a)}" aria-hidden="true"><svg viewBox="0 0 160 350">${a.art.under.replaceAll('%"', `${on ? 'n' : 'h'}"`).replaceAll('%)', `${on ? 'n' : 'h'})`)}<path class="own" d="${a.art.d}"/></svg><svg class="over" viewBox="0 0 160 350">${a.art.over.replaceAll('%)', `${on ? 'n' : 'h'})`)}</svg></div>`;
const via = (cls, a) => `<i class="via ${cls}"${a ? ` style="--cl:${a.c};--cd:${a.cd}"` : ''} aria-hidden="true"></i>`;

// ---------- home ----------
const main = ['quick-shop', 'paris-plan', 'twig', 'small-steps', 'home-plan', 'family-tree', 'heirloom', 'baby-today', 'house-hub'].map((id) => by[id]);
const home = `
<section class="page" id="home" data-title="Made by Mat">
  <div class="hero wrap">
    <div class="hero-text">
      <h1 class="hero-h"><span class="by">made by</span><span class="sr"> Mat. </span><span class="sig" data-sig="${SIG}" data-cross="${CROSS}">${sig('sigsvg')}</span>${via('gut')}<span class="lead">I make small apps for the people I&nbsp;live&nbsp;with.</span></h1>
      <p class="sub">A shopping list that knows the aisles. A field guide to twigs. Three days in Paris with a pram. Follow the line.</p>
      <p class="cta"><a class="btn" href="#apps">See all nine apps</a><a class="btn quiet" href="#story">Read my story</a></p>
      ${via('gut')}
    </div>
    <ul class="beads" aria-label="Jump to an app">${apps.map((a, i) => `<li class="b${i}"><a href="#${a.id}" title="${a.name}" class="via bead" style="--cl:${a.c};--cd:${a.cd}">${icon(a)}<span class="sr">${a.name}</span></a></li>`).join('')}</ul>
  </div>
  <div class="stops">
  ${main.map((app, i) => { const a = { ...app, ...app.night }; return `<article class="stop ${i % 2 ? 'flip' : ''} ${app.night ? 'night' : ''}" style="${vars(a)}"><div class="wrap">
    <div class="txt">${via('gut', a)}<h2>${a.name}</h2><p>${a.short}</p><p class="pair"><a class="go" href="#${a.id}">${a.link}<span class="sr">: ${a.name}</span></a>${code(a)}</p>${via('gut', a)}</div>
    <div class="vis">${art(a)}<a class="phone" href="#${a.id}" tabindex="-1" aria-hidden="true">${screen(a, '(min-width:1000px) 250px, 42vw', { alt: '', lazy: i > 0 })}</a></div>
  </div></article>`; }).join('\n  ')}
  </div>
  <div class="hello wrap">
    <div class="hi">${via('gut')}
      <h2>Hi, I’m Mat.</h2>
      <p>I’m a consultant in the week. In the evenings I make small apps for the three of us, usually because one of us needed something that day.</p>
      <p><a class="go" href="#story">Read the whole story</a></p>
    </div>
    <div class="art knot" data-art="M150 0C150 90 120 120 78 112C46 104 46 66 74 66C104 66 100 116 58 124C30 128 14 132 4 146" data-open="1" aria-hidden="true"><svg viewBox="0 0 160 160"><path class="own" d="M150 0C150 90 120 120 78 112C46 104 46 66 74 66C104 66 100 116 58 124C30 128 14 132 4 146"/></svg><svg class="over" viewBox="0 0 160 160"><circle class="nextdot" cx="4" cy="146" r="8"/></svg></div>
    <p class="nextone">The next one starts here.</p>
  </div>
</section>`;

// ---------- all apps ----------
const row = (a) => `<li style="${vars(a)}"><a href="#${a.id}"><span class="via bead" style="--cl:${a.c};--cd:${a.cd}">${icon(a)}</span><span class="r-main"><strong>${a.name}</strong><span>${a.line}</span></span><span class="r-date">${a.month}</span></a>${code(a)}</li>`;
const all = `
<section class="page" id="apps" data-title="All apps">
  <div class="wrap narrow top">
    <h1 tabindex="-1">All nine apps</h1>
    <p class="intro">Newest at the top. Most began as private apps for my family. These are the versions anyone can open, filled with people I made up.</p>
    <ol class="rows" reversed>${[...apps].sort((x, y) => order(y) - order(x)).map(row).join('')}</ol>
  </div>
</section>`;
function order(a) { return ['house-hub', 'twig', 'baby-today', 'quick-shop', 'paris-plan', 'family-tree', 'heirloom', 'small-steps', 'home-plan'].indexOf(a.id); }

// ---------- story ----------
const about = `
<section class="page" id="story" data-title="My story">
  <div class="wrap narrow top">
    <h1 tabindex="-1">Hi, I’m Mat.</h1>
    <div class="prose">
      <p>I live in London with my wife and our son. In the week I’m a consultant. Around the edges of that I make apps, mostly after bedtime.</p>
      <p>None of them began as a portfolio. We needed to get round the shop faster, or plan a trip, or remember who was doing bath. I made something small, put it on our phones and changed it until we stopped complaining.</p>
      <p>I build them with AI. The first few came from Codex and the later ones from Claude. I decide what an app is for, how it should feel and when it isn’t good enough yet.</p>
    </div>
    <h2>Nine apps, one after another</h2>
    <p class="intro">2026, by each app’s first day on GitHub.</p>
    <ol class="months">${story.map(([m, ids, t]) => `<li>${via('dot', by[ids[0]])}<h3>${m}</h3><p>${t}</p><ul class="chips">${ids.map((id) => `<li><a href="#${id}">${icon(by[id])}${by[id].name}</a></li>`).join('')}</ul></li>`).join('')}</ol>
    <h2>What they have in common</h2>
    <ul class="common">
      <li><strong>One job each.</strong> The first app tried to do everything, so the rest don’t.</li>
      <li><strong>Phone first.</strong> They live on the home screen and work with one hand.</li>
      <li><strong>Each its own look.</strong> A twig, a shop and a family tree shouldn’t feel like the same website.</li>
      <li><strong>Private by default.</strong> Our own copies sit behind a password or stay on the phone. What you see here is made up.</li>
    </ul>
    <h2>Yours to try</h2>
    <p>Every app here opens. The families, weeks and prices inside are invented, so you can tap anything, and whatever you type stays on your own device. </p>
    <p><a class="go" href="${GH}" target="_blank" rel="noopener">${mark}See the code for all nine</a></p>
    <p class="last">The next one starts whenever one of us needs something.</p>
  </div>
</section>`;

// ---------- one page per app ----------
const seq = main;
const step = (n, h, body, a) => `<section class="step">${via('num', a)}<span class="n" aria-hidden="true">${n}</span><h2>${h}</h2>${body}</section>`;
const appPage = (a) => {
  const next = seq[(seq.indexOf(a) + 1) % seq.length];
  const links = `<a class="btn" href="demo/${a.demo}/" data-demo="${a.name}">${a.open || 'Try the demo'}</a><a class="btn quiet" href="${GH}/${a.repo}" target="_blank" rel="noopener">${mark}See the code</a>`;
  return `
<section class="page ap f-${a.font}" id="${a.id}" data-title="${a.name}" data-bar="${a.hb}" data-ink="${a.hi}" style="${vars(a)}">
  <header class="ahead"><div class="wrap">
    <div class="a-text">
      <p class="when">${a.month}</p>
      <h1 tabindex="-1" style="font-weight:${a.weight}">${a.name}</h1>
      <p class="a-line">${a.line}</p>
      <p class="cta">${links}</p>
    </div>
    ${via('start')}
    <div class="a-phone"><div class="frame">${via('behind')}${via('under')}${screen(a, '(min-width:1000px) 280px, 240px', { lazy: true })}</div></div>
  </div></header>
  <div class="wrap abody">
    ${via('g-in', a)}
    <dl class="facts">${a.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="steps">
      ${step(1, 'Why I made it', `<p>${a.why}</p>`, a)}
      ${step(2, 'What it does', `<p>${a.what}</p>
        <div class="gal" role="group" aria-label="Screens from ${a.name}"><div class="strip" tabindex="0" role="region" aria-label="Screens, scroll sideways">${a.shots.map(([alt, cap], i) => `<figure><button type="button" data-zoom="${i}" aria-label="Enlarge: ${alt}">${shot(a, i + 1, '(min-width:700px) 230px, 60vw', { alt: '' })}</button><figcaption>${cap}</figcaption></figure>`).join('')}</div>
        <div class="gbtn"><button type="button" data-dir="-1" aria-label="Previous screen">${ic('left')}</button><button type="button" data-dir="1" aria-label="Next screen">${ic('right')}</button></div></div>`, a)}
      ${step(3, 'How it’s built', `<ul class="built">${a.built.map(([b, t]) => `<li><strong>${b}</strong> ${t}</li>`).join('')}</ul>`, a)}
      ${step(4, 'The hard bit', `<p>${a.hard}</p>`, a)}
      ${step(5, 'What I learnt', `<p>${a.learnt}</p>`, a)}
      ${via('g-out', a)}
    </div>
  </div>
  <a class="next f-${next.font}" href="#${next.id}" style="${vars(next)}"><span class="wrap"><span class="n-text"><span class="n-k">Next stop</span><strong style="font-weight:${next.weight}">${next.name}</strong><span class="n-l">${next.line}</span></span>${art(next, true)}</span></a>
</section>`;
};

const foot = `<footer class="foot"><div class="wrap"><p>Made by Mat, in London.</p><nav aria-label="Footer"><a href="#home">Home</a><a href="#apps">Apps</a><a href="#story">Story</a><a href="${GH}" target="_blank" rel="noopener">${mark}GitHub</a></nav>
<p class="install" id="ios" hidden>Keep it on your phone: tap Share, then Add to Home Screen.</p><button class="btn quiet" id="install" type="button" hidden>Install this site</button></div></footer>`;
const nav = [['home', 'Home'], ['apps', 'Apps'], ['story', 'Story']];

const html = `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Made by Mat</title>
<meta name="claude:search" content="Made by Mat, a portfolio site of nine small family web apps. One coloured line runs down the home page and turns into a drawing for each app; each app has a page on why it was made, how it is built and what was learnt. Also a list of all apps and a story page.">
<meta name="description" content="Nine small apps, made at home. Follow the line.">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#101216" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-title" content="Made by Mat"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="icons/icon-180.png">
<link rel="preload" href="fonts/outfit.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="site.css">
<script>document.documentElement.className='js'</script>
</head>
<body>
<a class="skip" href="#content">Skip to the content</a>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="gh-mark" viewBox="0 0 24 24"><path d="${OCTICON}"/></symbol></svg>
<header class="bar" id="bar"><div class="wrap"><a class="brand" href="#home" aria-label="Made by Mat, home"><span class="b-by">made by</span>${sig('brandsvg')}</a>
<nav class="topnav" aria-label="Main">${nav.slice(1).map(([h, t]) => `<a href="#${h}" data-nav="${h}">${t}</a>`).join('')}<a href="${GH}" target="_blank" rel="noopener">${mark}GitHub</a></nav></div></header>
<main id="content" tabindex="-1">${home}${all}${about}${apps.map(appPage).join('')}
</main>
${foot}
<nav class="tabs" aria-label="Main">${nav.map(([h, t]) => `<a href="#${h}" data-nav="${h}">${ic(h)}<span>${t}</span></a>`).join('')}</nav>
<dialog class="zoom" id="zoom" aria-label="Screen, enlarged"><div class="z-strip" tabindex="0"></div><p class="z-cap" aria-live="polite"></p><button type="button" class="z-close" aria-label="Close">${ic('close')}</button><button type="button" class="z-prev" aria-label="Previous screen">${ic('left')}</button><button type="button" class="z-next" aria-label="Next screen">${ic('right')}</button></dialog>
<dialog class="try" id="try" aria-labelledby="t-name"><div class="t-bar"><strong id="t-name"></strong><a class="t-full" target="_blank" rel="noopener">Full size</a><button type="button" class="t-close">Close</button></div><div class="t-phone"></div></dialog>
<p class="sr" id="say" aria-live="polite"></p>
<script src="line.js"></script>
<script src="site.js"></script>
</body>
</html>
`;
writeFileSync(OUT + 'index.html', html);
writeFileSync(OUT + '404.html', `<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nothing here · Made by Mat</title>
<style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-content:center;gap:8px;padding:28px;font:400 1.0625rem/1.5 system-ui,sans-serif;text-align:center}h1{margin:0;font-weight:500}a{color:inherit;display:inline-block;padding:12px}</style></head>
<body><h1>There’s nothing at this address.</h1><p><a href="/">Go to Made by Mat</a></p></body></html>
`);

// The offline list is rebuilt each time, with a version made from the files themselves. The demos look after themselves.
const list = [], walk = (d) => readdirSync(OUT + d).forEach((f) => { const p = d + f; if (/^(demo|source|\.git)$|\.DS_Store/.test(p)) return; statSync(OUT + p).isDirectory() ? walk(p + '/') : list.push(p); });
walk('');
const files = list.filter((f) => !/^(sw\.js|404\.html|README\.md|LICENSE|\.\w+)$/.test(f)).sort();
const h = createHash('sha256'); files.forEach((f) => h.update(readFileSync(OUT + f)));
const core = files.filter((f) => !/^img\/.*\d\.webp$/.test(f));
writeFileSync(OUT + 'sw.js', `// Written by build.mjs. Keeps the portfolio working offline and updates it in the background.
// Other sites live under the same address (/demo/ and any project page), so this one only touches its own files and caches.
const NAME = 'made-by-mat-', V = NAME + '${h.digest('hex').slice(0, 10)}', CORE = ${JSON.stringify(['./', ...core])};
const HOME = new URL('./', location.href).pathname, OWN = /^(index\\.html|[\\w-]+\\.(css|js|webmanifest)|(img|icons|fonts)\\/.+)?$/;
addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith(NAME) && x !== V).map((x) => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(HOME) || !OWN.test(u.pathname.slice(HOME.length))) return;
  const keep = (r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((s) => s.put(e.request, c)); } return r; };
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then(keep).catch(() => caches.open(V).then((c) => c.match('./'))));
  else e.respondWith(caches.open(V).then((c) => c.match(e.request)).then((m) => m || fetch(e.request).then(keep)));
});
`);
console.log('built', (html.length / 1024).toFixed(0) + ' KB,', files.length, 'files');
