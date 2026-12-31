// Counts visits with Umami: no cookies, no names, and never anything typed into an app.
// It only runs on the real site, and not on a device that has asked to be left out (the button at the foot of the home page).
{
  const SITE = 'matturner-personal.github.io', ID = '66098546-f1ba-495c-a090-fcd9fb66bd50', OFF = 'umami.disabled';
  const left = () => { try { return Boolean(localStorage.getItem(OFF)); } catch { return false; } };
  const on = location.hostname === SITE && !left();
  const waiting = [], send = (f) => { if (left()) return; window.umami ? f() : waiting.push(f); };
  // of the address, only the path and the label on a shared link (?ref=cv or ?utm_source=cv) are kept
  const label = () => { const q = new URLSearchParams([...new URLSearchParams(location.search)].filter(([k]) => k === 'ref' || k.startsWith('utm_'))).toString(); return q ? `?${q}` : ''; };
  let first = true, here = location.pathname;

  window.Stats = {
    /** A page was opened. */
    page(path, title) { if (!on) return; const again = !first, url = path + (first ? label() : ''); first = false; here = path;
      send(() => umami.track((p) => ({ ...p, url, title, referrer: again || document.referrer.startsWith(location.origin) ? '' : p.referrer }))); },
    /** Something was done, such as "Opened the code" with { app: 'Twig' }. */
    did(name, data) { if (on) send(() => umami.track((p) => ({ ...p, url: here, name, data }))); },
    out: left,
    /** Leave this device out of the count, or put it back. */
    leave(yes) { try { yes ? localStorage.setItem(OFF, '1') : localStorage.removeItem(OFF); } catch { /* private window */ } },
  };

  if (on) {
    const s = document.createElement('script');
    Object.assign(s, { src: 'https://cloud.umami.is/script.js', async: true, onload: () => { if (window.umami) waiting.splice(0).forEach((f) => f()); } });
    s.dataset.websiteId = ID; s.dataset.autoTrack = 'false';
    document.head.append(s);
  }
  // The apps that share this address (/demo/… and /turners-in-paris/) load this file too, and count as one page each.
  if (!document.querySelector('.page')) Stats.page(location.pathname.replace(/index\.html$/, ''), document.title);
}
