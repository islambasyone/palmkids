/* PalmKids offline shell. Caches the app files only. Data requests (Supabase) are never cached here and no
   write is ever queued or replayed by this worker: the page itself decides what an offline session may do. */
const CACHE = "pk-shell-v2-voucher-layout";
const HOME = "index.html";

async function precache() {
  const cache = await caches.open(CACHE);
  const res = await fetch(HOME, { cache: "reload" });
  const html = await res.clone().text();
  await cache.put(HOME, res);
  const urls = new Set(["config.js", "supabase.min.js", "workspace-design.css", "assets/palm.svg"]);
  for (const m of html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|svg)(?:\?[^"]*)?)"/g)) urls.add(m[1]);
  try {
    const store = await (await fetch(Array.from(urls).find(u => u.startsWith("store.js")) || "store.js")).text();
    for (const m of store.matchAll(/loadScript\("([^"]+)"\)/g)) urls.add(m[1]);
  } catch (e) { /* the page will cache them on first load */ }
  await Promise.all(Array.from(urls).filter(u => !/^https?:/.test(u)).map(async u => {
    try { const r = await fetch(u); if (r.ok) await cache.put(u, r); } catch (e) {}
  }));
}

self.addEventListener("install", e => { e.waitUntil(precache().then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && (k === "pk-shell-v2" || k.startsWith("pk-shell-v2-"))).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
        const r = await fetch(req, { signal: ctl.signal, cache: "no-store" }); clearTimeout(t);
        if (r.ok) cache.put(HOME, r.clone());
        return r;
      } catch (err) {
        return (await cache.match(HOME)) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const net = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || Response.error();
  })());
});
