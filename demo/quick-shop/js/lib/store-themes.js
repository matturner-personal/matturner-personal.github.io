/**
 * Store colours: the app's accent follows the store you're using. ONE editable list.
 *
 *   accent   button fills, tick circles, the active-store pill, chips
 *   ink      optional: a second colour for text and links when the accent is too light to read
 *
 * Everything else is worked out by themeFor(): every shade used for text passes WCAG AA (4.5:1) on white, on the
 * accent's own tint and in dark mode; the label on a filled button is white or near-black, whichever passes; and when
 * a colour can't pass as it is, the smallest change that does is used and listed in `adjustments`.
 */
import { contrast, mix } from './theme.js';

export const STORE_THEMES = {
  orchard: { accent: '#F06C00' }, // orange
  corner: { accent: '#0B6E8F' }, // blue green
  basket: { accent: '#7A2E8E' }, // plum
};

const WHITE = '#ffffff';
const NEAR_BLACK = '#1d1d1f';
const LIGHT_BG = '#f2f2f7';
const DARK_CARD = '#1c1c1e';
const DARK_BG = '#000000';
/** Move `hex` towards `target` in small steps until `ok(c)`; returns { color, t } (t = how far it moved, 0–1). */
function nudge(hex, target, ok) {
  for (let t = 0; t <= 1.0001; t += 0.01) { const c = mix(hex, target, t); if (ok(c)) return { color: c, t: Math.round(t * 100) / 100 }; }
  return { color: target, t: 1 };
}

/**
 * All the shades for one accent.
 * @returns {{ accent, fill, onAccent, textLight, textDark, soft, ring, ringDark, themeLight, themeDark, adjustments: string[], ratios }}
 */
export function themeFor(accent, ink = null) {
  const adjustments = [];
  // Button fill + its label: white if the brand colour passes with white (or nearly: a small darkening, like
  // Orchard orange always had), else near-black text on the brand colour itself, else the smallest change.
  let fill = accent; let onAccent = WHITE;
  if (contrast(accent, WHITE) < 4.5) {
    const darker = nudge(accent, '#000000', (c) => contrast(c, WHITE) >= 4.5);
    if (darker.t <= 0.25) { fill = darker.color; adjustments.push(`button fill ${accent} → ${fill} (darkened ${Math.round(darker.t * 100)}%) so its white label passes AA`); } else if (contrast(accent, NEAR_BLACK) >= 4.5) {
      onAccent = NEAR_BLACK; adjustments.push(`button label is near-black on ${accent} (white would be ${contrast(accent, WHITE).toFixed(2)}:1)`);
    } else { fill = darker.color; adjustments.push(`button fill ${accent} → ${fill} so its white label passes AA`); }
  }
  // Text, links, selected tab, icons on white cards and on the accent's tint (light mode)…
  const lightTint = mix(WHITE, accent, 0.12);
  const textBase = ink && contrast(ink, lightTint) >= 4.5 ? ink : accent;
  const tl = nudge(textBase, '#000000', (c) => contrast(c, lightTint) >= 4.5 && contrast(c, LIGHT_BG) >= 4.5);
  if (tl.t > 0) adjustments.push(`text (light mode) ${textBase} → ${tl.color} for 4.5:1 on white and on the tint`);
  else if (textBase === ink) adjustments.push(`text (light mode) uses the brand's second colour ${ink}`);
  // …and in dark mode.
  const darkTint = mix(DARK_CARD, accent, 0.12);
  const td = nudge(accent, WHITE, (c) => contrast(c, darkTint) >= 4.5 && contrast(c, DARK_BG) >= 4.5);
  if (td.t > 0) adjustments.push(`text (dark mode) ${accent} → ${td.color} for 4.5:1 on dark cards`);
  // Focus rings and other non-text marks need 3:1 against the page.
  const ring = contrast(accent, LIGHT_BG) >= 3 ? accent : tl.color;
  const ringDark = contrast(accent, DARK_BG) >= 3 ? accent : td.color;
  return {
    accent, fill, onAccent, textLight: tl.color, textDark: td.color, soft: `${accent}1f`, lightTint, darkTint, ring, ringDark,
    // the browser / status bar tint: the brand colour, a little deeper in dark mode
    themeLight: accent, themeDark: mix(accent, '#000000', 0.45),
    adjustments,
    ratios: {
      label: contrast(fill, onAccent), textOnWhite: contrast(tl.color, WHITE), textOnTint: contrast(tl.color, lightTint), textDark: contrast(td.color, darkTint),
      ring: contrast(ring, LIGHT_BG), ringDark: contrast(ringDark, DARK_BG), check: contrast(fill, onAccent), // the tick circle uses the button fill and label colours
    },
  };
}

/** The theme for a store (falls back to Orchard orange, the original accent). */
export const storeTheme = (retailerId) => { const t = STORE_THEMES[retailerId] || STORE_THEMES.orchard; return themeFor(t.accent, t.ink); };
