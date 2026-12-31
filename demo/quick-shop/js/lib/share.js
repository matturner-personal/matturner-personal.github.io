/** Export as text and read-only share links (the list travels in the URL). */
import { groupByRoute, totals } from './sort.js';
import { money, qtyText } from './format.js';
import { lineCosts } from './loyal.js';

export function listToText(list, store) {
  const lines = [`Shopping list — ${store.name}`];
  for (const s of groupByRoute(list.items, store)) {
    lines.push('', s.name.toUpperCase());
    for (const i of s.items) {
      const q = qtyText(i);
      const packs = i.packs > 1 ? ` ×${i.packs}` : '';
      const c = lineCosts(i);
      const price = c ? (c.hasLoyal ? `  Orchard Card ${money(c.loyal)} (was ${money(c.regular)})` : `  ${money(c.regular)}`) : '';
      lines.push(`${i.ticked ? '☑' : '☐'} ${i.name}${q ? ` — ${q}` : ''}${packs}${price}`);
    }
  }
  const t = totals(list.items);
  if (t.total) lines.push('', t.saving > 0.004 ? `Total with Orchard Card: ${money(t.loyalTotal)} · you save ${money(t.saving)} (regular ${money(t.total)})` : `Estimated total: ${money(t.total)}`);
  if (list.pantry?.length) lines.push('', `Check you have: ${list.pantry.map((p) => p.name).join(', ')}`);
  return lines.join('\n');
}

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

/** Compact snapshot -> URL-safe string. 'z' prefix = deflated, 'r' = raw. */
export async function encodeShare(list, store) {
  const payload = {
    s: store.name,
    o: store.order,
    t: list.createdAt,
    i: list.items.map((i) => [i.name, qtyText(i), i.category, i.price?.amount ?? null, i.packs || 1]),
    p: (list.pantry || []).map((p) => p.name),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  if ('CompressionStream' in window) return `z${b64url(await pipe(bytes, new CompressionStream('deflate-raw')))}`;
  return `r${b64url(bytes)}`;
}

export async function decodeShare(str) {
  const bytes = fromB64url(str.slice(1));
  const json = str[0] === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
  const p = JSON.parse(new TextDecoder().decode(json));
  return {
    store: { name: p.s, order: p.o, hidden: [] },
    list: {
      createdAt: p.t,
      items: p.i.map(([name, qty, category, amount, packs], idx) => ({
        id: String(idx), name, qtyLabel: qty, category, packs,
        price: amount == null ? null : { amount },
      })),
      pantry: p.p.map((name) => ({ name })),
    },
  };
}

export async function shareLink(list, store) {
  return `${location.origin}/#/view/${await encodeShare(list, store)}`;
}
