/**
 * Accent colour handling. The chosen accent is used as-is for graphic fills
 * (ticks, toggles). For text and button labels we derive shades that meet
 * WCAG AA (4.5:1) in light and dark mode, so any accent the user picks stays
 * readable.
 */
const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbToHex = (rgb) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const lum = (rgb) => {
  const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [l1, l2] = [lum(hexToRgb(a)), lum(hexToRgb(b))].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
export const mix = (hex, target, t) => {
  const a = hexToRgb(hex), b = hexToRgb(target);
  return rgbToHex(a.map((v, i) => v + (b[i] - v) * t));
};
/** Move `hex` towards `target` until it reaches `ratio` against `against`. */
function adjust(hex, against, target, ratio = 4.5) {
  for (let t = 0; t <= 1; t += 0.02) {
    const c = mix(hex, target, t);
    if (contrast(c, against) >= ratio) return c;
  }
  return target;
}

export const ACCENTS = [
  { name: 'Orange', value: '#F06C00' },
  { name: 'Blue', value: '#0071E3' },
  { name: 'Green', value: '#248A3D' },
  { name: 'Indigo', value: '#5E5CE6' },
  { name: 'Pink', value: '#D6246E' },
];

/**
 * The shades derived from an accent colour. Text in the accent colour sits on white cards, on dark cards,
 * AND on the accent's own soft tint (deal tags, the shuffle button, small badges), where it's lower
 * contrast than on plain white, so the text shades are made to reach AA on the tint (which covers the rest).
 */
export function accentShades(accent = '#F06C00') {
  const lightTint = mix('#ffffff', accent, 0.12);
  const darkTint = mix('#1c1c1e', accent, 0.12);
  return {
    accent,
    fill: adjust(accent, '#ffffff', '#000000'), // button fill with a white label
    textLight: adjust(accent, lightTint, '#000000'),
    textDark: adjust(accent, darkTint, '#ffffff'),
    soft: `${accent}1f`,
    lightTint,
    darkTint,
  };
}

/**
 * Apply an accent: a colour picked in Settings, or a store's theme (store-themes.js: themeFor()). CSS variables only, so
 * the change is instant (and crossfades: app.css registers the colour properties so they transition).
 */
export async function applyAccent(accentOrTheme = '#F06C00') {
  const root = document.documentElement.style;
  let t = accentOrTheme;
  if (typeof t === 'string') { const { themeFor } = await import('./store-themes.js'); t = themeFor(t); }
  root.setProperty('--accent', t.accent); // graphic fills
  root.setProperty('--accent-fill', t.fill);
  root.setProperty('--on-accent', t.onAccent);
  root.setProperty('--accent-text-light', t.textLight);
  root.setProperty('--accent-text-dark', t.textDark);
  root.setProperty('--accent-soft', t.soft);
  root.setProperty('--accent-ring-light', t.ring);
  root.setProperty('--accent-ring-dark', t.ringDark);
  // The browser bar and status bar follow the store too.
  document.querySelector('meta[name="theme-color"][media*="light"]')?.setAttribute('content', t.themeLight);
  document.querySelector('meta[name="theme-color"][media*="dark"]')?.setAttribute('content', t.themeDark);
  return t;
}
