// The drawings. Each sits in a 160 x 350 box. `d` is the line itself: one stroke, in at the top, out at the bottom.
// `under` and `over` are the finer details. Anything with data-n="x y" appears as the line gets to that point.
const f = (n) => +n.toFixed(1);
const { hypot, sin, cos, PI } = Math;

// a route through points, with soft corners
function route(pts, r) {
  let d = `M${pts[0].join(' ')}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, p, b] = [pts[i - 1], pts[i], pts[i + 1]], la = hypot(p[0] - a[0], p[1] - a[1]), lb = hypot(b[0] - p[0], b[1] - p[1]);
    const q = Math.min(pts[i][2] ?? r, la / (i === 1 ? 1 : 2), lb / (i === pts.length - 2 ? 1 : 2)), s = [p[0] - (p[0] - a[0]) / la * q, p[1] - (p[1] - a[1]) / la * q], e = [p[0] + (b[0] - p[0]) / lb * q, p[1] + (b[1] - p[1]) / lb * q], k = .56;
    d += `L${f(s[0])} ${f(s[1])}C${f(s[0] + (p[0] - s[0]) * k)} ${f(s[1] + (p[1] - s[1]) * k)} ${f(e[0] + (p[0] - e[0]) * k)} ${f(e[1] + (p[1] - e[1]) * k)} ${f(e[0])} ${f(e[1])}`;
  }
  return d + `L${pts.at(-1).slice(0, 2).join(' ')}`;
}
const box = (x, y, w, h) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;

// ---------- Quick Shop: the floor of a shop, seen from above ----------
const shelf = (x, y0, y1, seed) => {   // products on both sides of a shelf, a few of them bright
  const kinds = { p: '', g: '', b: '', m: '', gold: '' };
  for (let y = y0 + 4, i = seed; y + 9 <= y1 - 2; y += 11.5, i++) for (const side of [0, 1]) {
    const k = (i * 7 + side * 5) % 9; kinds[k === 2 ? 'g' : k === 5 ? 'b' : k === 7 ? 'm' : k === 0 ? 'gold' : 'p'] += box(x + 1.8 + side * 6.4, y, 5, 8.500);
  }
  return `<rect class="tint" x="${x}" y="${y0}" width="15" height="${y1 - y0}" rx="3.500"/>` + Object.entries(kinds).filter(([, d]) => d).map(([k, d]) => `<path class="${k}" d="${d}"/>`).join('');
};
const fruit = (x, y, w, cls) => { let o = ''; for (let j = 0; j < 3; j++) for (let i = 0; i < w; i++) o += `<circle cx="${f(x + i * 7 + (j % 2) * 3.5)}" cy="${f(y + j * 6.4)}" r="3.100"/>`; return `<g class="${cls}">${o}</g>`; };
const quick = {
  d: route([[14, 0], [14, 276], [47, 276], [47, 146], [80, 146], [80, 276], [113, 276], [113, 74], [146, 74], [146, 350]], 16.5),
  under: `<path class="th wall" d="M4 16L2 16Q-4 16 -4 22L-4 312Q-4 318 2 318L134 318M24 16L158 16Q164 16 164 22L164 312Q164 318 158 318"/>
<g data-n="14 40"><rect class="tint" x="32" y="26" width="34" height="26" rx="5"/>${fruit(38.5, 32.500, 3, 'g')}<rect class="tint" x="72" y="26" width="34" height="26" rx="5"/>${fruit(78.5, 32.500, 3, 'b')}<rect class="tint" x="112" y="26" width="34" height="26" rx="5"/>${fruit(118.5, 32.500, 3, 'gold')}</g>
<g data-n="14 170">${shelf(23, 74, 254, 1)}</g><g data-n="47 210">${shelf(56, 168, 254, 4)}</g>
<g data-n="47 160"><circle class="tint" cx="63.500" cy="104" r="16"/><path class="th" d="M54 100C58 94 69 94 73 100M53 107C58 101 69 101 74 107M56 113C60 108 67 108 71 113"/></g>
<g data-n="80 220">${shelf(89, 74, 254, 2)}</g><g data-n="113 160">${shelf(122, 96, 254, 6)}</g>
<g data-n="146 262"><path class="p" d="${[28, 58, 88].map((x) => box(x, 290, 9, 20) + box(x + 12, 294, 6, 7)).join('')}"/></g>`,
  over: `<g class="ring">${[[14, 112, 'gold'], [14, 214, 'm'], [47, 226, 'g'], [80, 200, 'b'], [113, 206, 'gold'], [113, 118, 'g'], [146, 172, 'm']].map(([x, y, k]) => `<g data-n="${x} ${y}" class="pop"><circle cx="${x}" cy="${y}" r="7.500"/><circle class="${k} dot" cx="${x}" cy="${y}" r="3.400"/></g>`).join('')}</g>`,
};

// ---------- Paris: the tower at night, with its light going round ----------
const TW = [[80, 46], [84, 145], [96, 260], [144, 340]];
const half = (y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const t = (a + b) / 2, u = 1 - t; (u ** 3 * 46 + 3 * u * u * t * 145 + 3 * u * t * t * 260 + t ** 3 * 340 < y) ? a = t : b = t; } const u = 1 - a; return u ** 3 * 80 + 3 * u * u * a * 84 + 3 * u * a * a * 96 + a ** 3 * 144 - 80; };
const cross = (y0, y1, n) => { let d = ''; for (let i = 0; i < n; i++) { const a = y0 + (y1 - y0) * i / n, b = y0 + (y1 - y0) * (i + 1) / n, p = half(a), q = half(b); d += `M${f(80 - p)} ${f(a)}L${f(80 + q)} ${f(b)}M${f(80 + p)} ${f(a)}L${f(80 - q)} ${f(b)}`; } return d; };
const legs = () => { let d = ''; for (const s of [-1, 1]) { let on = 0; for (let y = 274; y <= 334; y += 10) { const inn = 20 + (y - 266) * .33 + Math.max(0, y - 312) * .18, x = on ? inn : half(y); d += `${on || y > 274 ? 'L' : 'M'}${f(80 + s * x)} ${f(y)}`; on = 1 - on; } } return d; };
const stars = [[12, 40, 1.4], [34, 14, 1], [30, 92, 1.6], [8, 130, 1], [44, 168, 1.1], [20, 216, 1.4], [128, 24, 1.500], [150, 70, 1.1], [120, 104, 1], [146, 148, 1.600], [116, 190, 1.1], [150, 226, 1.2]];
const paris = {
  d: 'M80 0L80 46C84 145 96 260 144 340L122 340C112 288 48 288 38 340L16 340C29.6 317 40 292 48.700 265L111.300 265L48.700 265C57 238 63 209 68 180L92 180L68 180C75 135 78 89 80 46C78 89 75 135 68 180C63 209 57 238 48.700 265C40 292 29.600 317 16 340L16 350',
  under: `<defs><linearGradient id="bm%" gradientUnits="userSpaceOnUse" x1="-110" y1="0" x2="270" y2="0"><stop offset="0" stop-color="#FFF3C9" stop-opacity="0"/><stop offset=".5" stop-color="#FFF3C9" stop-opacity=".85"/><stop offset="1" stop-color="#FFF3C9" stop-opacity="0"/></linearGradient><radialGradient id="gl%"><stop offset="0" stop-color="#FFFBEA"/><stop offset=".25" stop-color="#FFF0B8" stop-opacity=".75"/><stop offset="1" stop-color="#FFE48A" stop-opacity="0"/></radialGradient></defs>
<g class="stars">${stars.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" style="--i:${i}"/>`).join('')}</g>
<g data-n="80 46"><path class="beam" fill="url(#bm%)" d="M80 47.500L-110 26L-110 74L80 52.500L270 74L270 26Z"/></g>
<path class="th" data-n="92 180" d="${cross(66, 176, 6)}"/><path class="th" data-n="104 240" d="${cross(186, 261, 3)}"/><path class="th" data-n="130 320" d="${legs()}M51 272L109 272"/>
<g class="g" data-n="144 340"><circle cx="150" cy="334" r="7"/><circle cx="160" cy="336" r="5.500"/><circle cx="6" cy="336" r="6"/><circle cx="-3" cy="337" r="4.500"/></g>`,
  over: `<g data-n="80 46"><circle class="flare" cx="80" cy="50" r="24" fill="url(#gl%)"/><circle cx="80" cy="50" r="4.600" fill="#FFFBEA"/></g>
<g class="twinkle" data-n="38 340">${[[80, 96], [75, 140], [88, 158], [66, 196], [95, 214], [60, 240], [101, 246], [54, 282], [109, 286], [34, 318], [126, 322], [80, 268]].map(([x, y], i) => `<path style="--i:${i * 5 % 12}" d="M${x} ${y - 5}L${x + 1.2} ${y - 1.2}L${x + 5} ${y}L${x + 1.2} ${f(y + 1.2)}L${x} ${y + 5}L${f(x - 1.2)} ${f(y + 1.2)}L${x - 5} ${y}L${f(x - 1.2)} ${f(y - 1.2)}Z"/>`).join('')}</g>
<g class="stop-dots"><circle class="pop" data-n="111 265" cx="111" cy="265" r="7"/><circle class="pop" data-n="16 340" cx="16" cy="340" r="7"/></g>`,
};

// ---------- Twig: a hazel twig from a field guide ----------
const veins = (x0, y0, x1, y1, w) => {
  const L = hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L; let d = `M${x0} ${y0}L${f(x0 + ux * L * .9)} ${f(y0 + uy * L * .9)}`;
  for (const t of [.22, .38, .54, .7]) for (const s of [-1, 1]) { const px = x0 + ux * L * t, py = y0 + uy * L * t, k = w * sin(PI * Math.min(1, t + .08)) * .66; d += `M${f(px)} ${f(py)}L${f(px + ux * k * .75 - uy * k * s)} ${f(py + uy * k * .75 + ux * k * s)}`; }
  return d;
};
const catkin = (x, y, h) => { let o = ''; for (let i = 0; i * 5.2 < h - 6; i++) o += `M${x - 2.6} ${f(y + 6 + i * 5.2)}l5.200 2.200`; return `<rect class="gold" x="${x - 4.5}" y="${y}" width="9" height="${h}" rx="4.500"/><path class="th" d="${o}"/>`; };
const twig = {
  d: 'M118 0C118 20 116 36 112 52C80 14 34 20 18 62C48 84 88 80 112 52C108 84 98 108 92 130C112 98 140 98 156 122C142 152 112 152 92 130C86 160 76 186 72 210C46 174 14 182 4 212C22 240 52 236 72 210C68 244 62 262 62 285C86 254 118 260 134 286C118 316 84 316 62 285C60 312 70 330 70 350',
  under: `<path class="tint" d="M112 52C80 14 34 20 18 62C48 84 88 80 112 52ZM92 130C112 98 140 98 156 122C142 152 112 152 92 130ZM72 210C46 174 14 182 4 212C22 240 52 236 72 210ZM62 285C86 254 118 260 134 286C118 316 84 316 62 285Z"/>
<path class="th" data-n="100 65" d="${veins(112, 52, 20, 60, 27)}"/><path class="th" data-n="98 137" d="${veins(92, 130, 154, 122, 22)}"/><path class="th" data-n="60 222" d="${veins(72, 210, 6, 211, 24)}"/><path class="th" data-n="70 296" d="${veins(62, 285, 132, 286, 22)}"/>
<g data-n="98 112" class="drop"><path class="th" d="M97 110C82 100 60 102 48 112M66 104C64 106 63 109 63 112"/>${catkin(48, 111, 46)}${catkin(63, 111, 36)}</g>
<g data-n="78 185" class="drop"><path class="th" d="M78 184C92 180 104 186 110 196M97 183C112 178 128 182 134 194"/><circle class="nut" cx="110" cy="208" r="11.500"/><path class="g" d="M97 205C98 193 122 193 123 205C119 201 116 207 113 202C111 207 108 207 106 202C104 207 100 202 97 205Z"/><circle class="nut" cx="135" cy="205" r="10"/><path class="g" d="M124 202C125 191 145 191 146 202C143 199 140 204 137 200C135 204 132 204 130 200C128 204 126 200 124 202Z"/></g>
<g data-n="64 262" class="g"><path d="M65 250C54 248 48 240 48 232C57 234 65 240 65 250Z"/><path d="M62 316C50 316 42 309 40 300C51 301 60 306 62 316Z"/></g>`,
  over: `<g data-n="118 278" class="pop"><path class="b" d="M112 272A8 8 0 0 1 128 272Z"/><path d="M120 264L120 272" stroke="#1c1410" stroke-width="1.500"/><circle cx="116" cy="269" r="1.400" fill="#1c1410"/><circle cx="124" cy="269" r="1.400" fill="#1c1410"/><circle cx="130" cy="270" r="2.600" fill="#1c1410"/></g>`,
};

// ---------- Small Steps: a bear off to a party, one small step at a time ----------
const paw = (x, y, a, n) => `<g data-n="${n}" class="pop"><g class="face" transform="translate(${x} ${y}) rotate(${a})"><ellipse cx="0" cy="2.500" rx="5" ry="4.200"/><circle cx="-5" cy="-3.200" r="1.900"/><circle cx="-1.700" cy="-5.400" r="1.900"/><circle cx="2" cy="-5.400" r="1.900"/><circle cx="5.200" cy="-3" r="1.900"/></g></g>`;
const BEAR = 'M136.2 163.8C142.5 161.1 147.1 155.5 148.5 148.7C149.9 142 147.9 135 143.2 130C138.5 125 131.6 122.7 124.8 123.7C118 124.8 112.1 129.1 109.1 135.3C90.9 125.6 69.1 125.6 50.9 135.3C47.9 129.1 42 124.8 35.2 123.7C28.4 122.7 21.5 125 16.8 130C12.1 135 10.1 142 11.5 148.7C12.9 155.5 17.5 161.1 23.8 163.8C14.9 183 16.3 205.4 27.7 223.3C39.1 241.2 58.8 252 80 252C101.2 252 120.9 241.2 132.3 223.3C143.7 205.4 145.1 183 136.2 163.8';
const steps = {
  d: `M150 0C150 60 160 120 136.2 163.8${BEAR.slice(12)}C156 206 150 284 150 350`,
  under: `<g data-n="80 128" class="drop"><g transform="rotate(-9 80 128)"><path class="m" d="M58 131L80 74L102 131C88 124 72 124 58 131Z"/><path class="hatline" d="M66.500 109C76 105 86 106 94 111M72.500 93.500C78 91.500 83 92 88 94.500"/><circle class="b" cx="80" cy="73" r="7"/></g></g>
<path class="b" data-n="80 252" d="M42 240C64 256 96 256 118 240L121 254C98 270 62 270 39 254Z"/><path class="b" data-n="60 250" d="M54 258L48 290L64 292L68 262Z"/><path class="hatline" data-n="60 250" d="M52.500 270L66.500 272.500M50.800 279L65.500 281.500"/>
<path class="tint" d="${BEAR}Z"/>
<g data-n="125 124"><circle class="cheek" cx="128" cy="143" r="9.500"/></g><g data-n="35 124"><circle class="cheek" cx="32" cy="143" r="9.500"/></g><g data-n="28 223"><circle class="cheek" cx="42" cy="204" r="8"/><circle class="cheek" cx="118" cy="204" r="8"/><ellipse class="muz" cx="80" cy="212" rx="26" ry="19"/></g>`,
  over: `<g class="face" data-n="50 135"><circle cx="57" cy="182" r="6.500"/><circle cx="103" cy="182" r="6.500"/><ellipse cx="80" cy="203" rx="10" ry="7"/><path d="M80 210C80 223 66 225 62 217M80 210C80 223 94 225 98 217"/></g><g fill="#fff" data-n="50 135"><circle cx="59.200" cy="179.600" r="2.100"/><circle cx="105.200" cy="179.600" r="2.100"/><ellipse cx="77" cy="200.500" rx="3" ry="1.700"/></g>
${paw(126, 284, 200, '150 280')}${paw(136, 302, 200, '150 300')}${paw(122, 318, 200, '150 318')}${paw(134, 336, 200, '150 336')}`,
};

// ---------- Home Plan: the house, with the week in its windows ----------
const week = ['MBMMBBM', 'BMBMBMB', 'MMBBMBM', 'BMMBMMB'];
const plan = {
  d: route([[80, 0], [80, 56, 0], [152, 126, 14], [152, 292, 18], [8, 292, 18], [8, 126, 14], [80, 56, 0], [8, 126, 14], [8, 350]], 16),
  under: `<g data-n="116 91"><path class="roof" d="M112 100L112 56L128 56L128 110Z"/><path class="th" d="M109 56L131 56"/><g class="smoke"><circle cx="121" cy="44" r="4"/><circle cx="126" cy="33" r="5.500"/><circle cx="134" cy="19" r="7"/></g></g>
<path class="tint" d="M80 56L152 126L152 274Q152 292 134 292L26 292Q8 292 8 274L8 126Z"/>
<g data-n="152 160"><circle class="lit" cx="80" cy="99" r="11"/><path class="th" d="M80 88L80 110M69 99L91 99"/><circle class="th" cx="80" cy="99" r="11"/></g>
<path class="th" data-n="152 200" d="M18 130L142 130M18 224L142 224"/>
<g data-n="110 292"><path class="door" d="M65 291L65 252Q65 238 80 238Q95 238 95 252L95 291Z"/><circle class="gold" cx="89" cy="267" r="2.300"/><path class="th" d="M58 291L102 291"/><rect class="lit" x="108" y="240" width="32" height="28" rx="3"/><path class="th" d="M124 240L124 268M108 254L140 254M105 270L143 270"/></g>
<g data-n="40 292"><rect class="lit" x="20" y="240" width="32" height="28" rx="3"/><path class="th" d="M36 240L36 268M20 254L52 254M17 270L55 270"/></g>
<g data-n="8 300" class="g"><circle cx="30" cy="289" r="7"/><circle cx="41" cy="290" r="5.500"/><circle cx="122" cy="289" r="7"/><circle cx="133" cy="290" r="5.500"/></g>`,
  over: week.map((r, j) => `<g data-n="152 ${150 + j * 34}">${[...r].map((k, i) => `<circle class="${k.toLowerCase()}" cx="${23 + i * 19}" cy="${146 + j * 20.5}" r="6.300"/>`).join('')}</g>`).join(''),
};

// ---------- Family Tree: four generations, each one a face ----------
const who = (x, y, r, cls) => `<g data-n="${x} ${y}" class="pop"><circle class="${cls}" cx="${x}" cy="${y}" r="${r}"/><circle class="skin" cx="${x}" cy="${f(y - r * .16)}" r="${f(r * .36)}"/><path class="skin" d="M${f(x - r * .62)} ${f(y + r * .7)}C${f(x - r * .56)} ${f(y + r * .18)} ${f(x + r * .56)} ${f(y + r * .18)} ${f(x + r * .62)} ${f(y + r * .7)}C${f(x + r * .3)} ${f(y + r * .98)} ${f(x - r * .3)} ${f(y + r * .98)} ${f(x - r * .62)} ${f(y + r * .7)}Z"/></g>`;
const leaf = (x, y, a, s = 1) => `<path class="g" transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 0C3 -6 10 -7 15 -3C12 3 5 4 0 0Z"/>`;
const tree = {
  d: route([[144, 0], [144, 112], [123, 112, 10], [102, 112], [102, 62], [102, 112], [123, 112, 12], [123, 212], [37, 212], [37, 112, 12], [58, 112], [58, 62], [58, 112], [37, 112, 10], [16, 112], [16, 62], [16, 112], [37, 112, 12], [37, 212], [80, 212, 14], [80, 350]], 13),
  under: [16, 58, 102, 144].map((x, i) => `<g data-n="${x} 62"><path class="th" d="M${x - 10} 22L${x - 10} 30Q${x - 10} 38 ${x - 2} 38L${x + 2} 38Q${x + 10} 38 ${x + 10} 30L${x + 10} 22M${x} 38L${x} 48"/><circle class="k${i}" cx="${x - 10}" cy="16" r="6.500"/><circle class="k${i}" cx="${x + 10}" cy="16" r="6.500"/></g>`).join('')
    + `<g data-n="123 190">${leaf(125, 196, -30)}${leaf(121, 132, 200)}${leaf(105, 212, 60, .9)}</g><g data-n="37 180">${leaf(35, 190, 205)}${leaf(39, 134, -25)}${leaf(56, 212, 110, .9)}</g><g data-n="80 320">${leaf(82, 322, -20, 1.1)}${leaf(78, 334, 200, 1.1)}</g>`,
  over: `<g class="ring big">${who(16, 64, 14, 'k0')}${who(58, 64, 14, 'k1')}${who(102, 64, 14, 'k2')}${who(144, 64, 14, 'k3')}${who(37, 160, 17, 'k1')}${who(123, 160, 17, 'k3')}${who(80, 268, 23, 'kme')}</g>`,
};

// ---------- Heirloom: every ancestor in one fan, opening out above an old book ----------
// Like the fan inside the app: three family lines in three colours, pale where nothing is proven yet.
const FX = 80, FY = 128, R0 = 17, RING = 7.9;
let seed = 177; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cells = [];
const grow = (k, a, b, line, sure) => {        // one ancestor, then their two parents, until the records run out
  cells.push({ k, a, b, line, sure }); if (k >= 7 || b - a < 4) return;
  const m = (a + b) / 2, parts = k % 2 || b - a > 60 ? [[a, m], [m, b]] : [[a, b]];
  for (const [p, q] of parts) if (sure && rnd() < 1.14 - k * .07) grow(k + 1, p, q, line, rnd() < 1.25 - k * .1);
};
grow(0, 0, 180, 'gold', 1); grow(0, 180, 268, 'teal', 1); grow(0, 268, 360, 'red', 1);
const pt = (r, a) => { const t = (a - 90) * PI / 180; return `${f(FX + r * cos(t))} ${f(FY + r * sin(t))}`; };
const wedge = (r, s, a, b) => `M${pt(r, a)}A${f(r)} ${f(r)} 0 0 1 ${pt(r, b)}L${pt(s, b)}A${f(s)} ${f(s)} 0 0 0 ${pt(s, a)}Z`;
const SLICE = 20, blades = [];
for (let a = 0; a < 360; a += SLICE) {
  const b = a + SLICE, inks = {}; let cuts = '';
  for (const c of cells) {
    const p = Math.max(a, c.a), q = Math.min(b, c.b); if (q - p < .5) continue;
    const r = R0 + c.k * RING, s = r + RING, key = c.line + (c.sure ? '' : ' pale');
    inks[key] = (inks[key] ?? '') + wedge(r, s, p, q === b && c.b > b ? q + .5 : q);
    cuts += `M${pt(s, p)}A${f(s)} ${f(s)} 0 0 1 ${pt(s, q)}`; if (c.a >= a) cuts += `M${pt(r, c.a)}L${pt(s, c.a)}`; if (c.b <= b) cuts += `M${pt(r, c.b)}L${pt(s, c.b)}`;
  }
  const turn = a < 180 ? -a : 360 - a - SLICE;  // folded up, every blade sits at the top
  blades.push(`<g class="blade" style="--r:${turn}deg;--i:${a < 180 ? a / SLICE : (340 - a) / SLICE}">${Object.entries(inks).map(([k, d]) => `<path class="f-${k}" d="${d}"/>`).join('')}<path class="cuts" d="${cuts}"/></g>`);
}
const book = {
  d: 'M80 0L80 113C71.700 113 65 119.700 65 128C65 136.300 71.700 143 80 143C88.300 143 95 136.300 95 128C95 119.700 88.300 113 80 113C71.700 113 65 119.700 65 128C65 136.300 71.700 143 80 143L80 350',
  under: `<g class="fan" data-n="65 128">${blades.join('')}</g>
<g data-n="80 290"><path class="cover" d="M6 270L6 306C32 300 62 302 80 314C98 302 128 300 154 306L154 270Z"/><path class="pp" d="M80 306C62 293 34 291 12 296L12 262C34 256 62 259 80 273Z"/><path class="pp" d="M80 306C98 293 126 291 148 296L148 262C126 256 98 259 80 273Z"/><path class="th" d="M22 269C38 266 54 268 68 275M22 277C38 274 54 276 68 283M22 285C36 282 46 283 56 287M138 269C122 266 106 268 92 275M138 277C122 274 106 276 92 283M138 285C124 282 114 283 104 287"/></g>`,
  over: `<g class="pop" data-n="95 128"><circle cx="80" cy="128" r="12.500" fill="var(--paper,#fff)"/>${[[75, 'f-red'], [85, 'f-gold']].map(([x, k]) => `<circle class="${k}" cx="${x}" cy="124.500" r="3.100"/><path class="${k}" d="M${x - 5} 134.500C${x - 4.500} 128 ${x + 4.500} 128 ${x + 5} 134.500Z"/>`).join('')}</g>`,
};

// ---------- Baby, Today: the comma from its icon, with a morning inside ----------
const COMMA = 'M80 100C110 100 130 122 130 152C130 206 98 246 50 258C76 242 94 220 96 192C92 194 86 195 80 195C54 195 32 176 32 148C32 122 52 100 80 100';
let rays = ''; for (let i = 0; i < 9; i++) { const a = PI + PI * i / 8; rays += `M${f(82 + cos(a) * 21)} ${f(158 + sin(a) * 21)}L${f(82 + cos(a) * 28)} ${f(158 + sin(a) * 28)}`; }
const today = {
  d: 'M80 0L80 100C110 100 130 122 130 152C130 206 98 246 50 258C76 242 94 220 96 192C92 194 86 195 80 195C54 195 32 176 32 148C32 122 52 100 80 100C110 100 130 122 130 152C130 206 98 246 50 258C40 262 40 300 40 350',
  under: `<clipPath id="cm%"><path d="${COMMA}Z"/></clipPath><path class="tint" d="${COMMA}Z"/>
<g clip-path="url(#cm%)"><g class="rise" data-n="32 148"><circle class="sun" cx="82" cy="158" r="15"/><path class="rays" d="${rays}"/></g><path class="hill2" d="M20 172C44 150 70 154 92 164C108 171 122 160 140 150L140 270L20 270Z"/><path class="hill" d="M20 184C46 172 66 178 84 182C104 187 120 178 140 170L140 270L20 270Z"/></g>
<g data-n="80 60"><path class="th" d="M16 84C20 79 24 79 27 84C30 79 34 79 38 84M42 66C45 62 48 62 50 66C52 62 55 62 58 66M128 74C131 70 134 70 136 74C138 70 141 70 144 74"/></g>
<g data-n="44 270"><path class="th" d="M40 318C52 316 60 308 62 296M40 336C28 332 21 325 18 314"/>${leaf(61, 299, -70, 1.05)}${leaf(19, 317, 235, 1.05)}</g>`,
  over: '',
};

// ---------- House Hub: the box that catches everything ----------
const hub = {
  d: route([[140, 0], [140, 250], [20, 250], [20, 128], [140, 128, 0], [140, 350]], 18),
  under: `<g data-n="140 60" class="drop"><g transform="rotate(-9 46 100)"><path class="pp" d="M26 70L66 70L66 150L26 150Z"/><path class="th" d="M33 82L58 82M33 92L52 92M33 102L58 102"/></g></g>
<g data-n="140 110" class="drop" style="--i:1"><g transform="rotate(5 84 90)"><path class="pp" d="M62 54L106 54L106 150L62 150Z"/><path class="b" d="M62 54L106 54L106 65L62 65Z"/><path class="th" d="M70 76L76 76M81 76L87 76M92 76L98 76M70 87L76 87M81 87L87 87M92 87L98 87M70 98L76 98M81 98L87 98"/></g></g>
<g data-n="140 160" class="drop" style="--i:2"><g transform="rotate(12 116 112)"><path class="gold" d="M98 90L130 90L130 140L98 140Z"/><path class="th ink" d="M104 101L122 101M104 110L118 110"/></g></g>
<path class="tint" d="M140 128L140 232Q140 250 122 250L38 250Q20 250 20 232L20 146Q20 128 38 128Z"/>
<path class="th" data-n="80 250" d="M34 143L126 143M30 262L130 262M44 262L40 272M116 262L120 272"/>`,
  over: '<path class="tick" data-n="20 180" d="M52 192L74 214L112 170"/><g class="pop" data-n="60 128"><circle class="b" cx="22" cy="130" r="11"/><path d="M18.500 127C18.500 123.500 25.500 123.500 25.500 127C25.500 130 19 132 18.500 135L26 135" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>',
};

export const ART = { 'quick-shop': quick, 'pocket-trip': paris, twig, 'small-steps': steps, 'home-plan': plan, 'family-tree': tree, heirloom: book, 'baby-today': today, 'house-hub': hub };
