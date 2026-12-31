/**
 * The demo has no server. Every request the app would send is answered here, by demo-shop.js, some after a short pause.
 */
import { answer } from './demo-shop.js';

export const getAccessCode = () => '';
export const setAccessCode = () => {};

export async function api(url, opts = {}) {
  const { status = 200, wait = 0, body } = await answer(new URL(url, 'https://demo.example'), opts);
  if (wait) await new Promise((done) => setTimeout(done, wait));
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
