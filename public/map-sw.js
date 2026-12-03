// Map cache: keeps the map library, basemap style and tiles on this device so
// a map opens from the device and refreshes quietly in the background.
//
// The same file is served by the admin panel (/map-sw.js) and the carrier
// portal (public/map-sw.js). Keep the two copies identical.
//
// It touches only map requests. Pages, the app's own code and every API call
// go straight to the network, so nothing else can ever be served stale.
//
//   library      maplibre-gl js/css, versioned in the URL  → device first
//   style        style.json, tile index, sprites, fonts    → device first, refreshed behind
//   tiles        z/x/y.pbf, versioned in the URL           → device first, oldest trimmed
//
// The page posts {type:'prewarm', urls, style, center} once someone is signed
// in, so the first map of the day finds everything already here.
const VERSION = 'v1';
const LIB = `map-lib-${VERSION}`;
const STYLE = `map-style-${VERSION}`;
const TILES = `map-tiles-${VERSION}`;
const KEEP = [LIB, STYLE, TILES];
// About 50 MB at 10–15 KB a tile.
const MAX_TILES = 4000;

const MAP_HOSTS = new Set(['tiles.openfreemap.org', 'api.maptiler.com', 'tiles.stadiamaps.com', 'basemaps.cartocdn.com']);
const isLib = (u) => /\/maplibre-gl@\d+\.\d+\.\d+\/.*maplibre-gl\.(js|css)$/.test(u.pathname);
const isTile = (u) => /\/\d+\/\d+\/\d+\.(pbf|mvt|png|webp|jpg)$/.test(u.pathname);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('map-') && !KEEP.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let u;
  try { u = new URL(req.url); } catch { return; }
  if (isLib(u)) return e.respondWith(deviceFirst(req, LIB));
  if (!MAP_HOSTS.has(u.hostname)) return;
  if (isTile(u)) return e.respondWith(deviceFirst(req, TILES, true));
  e.respondWith(refreshBehind(req, STYLE, e));
});

async function deviceFirst(req, name, trim = false) {
  const cache = await caches.open(name);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    await cache.put(req, res.clone());
    if (trim) void trimTiles(cache);
  }
  return res;
}

// Answer from the device at once and fetch a fresh copy for next time.
async function refreshBehind(req, name, e) {
  const cache = await caches.open(name);
  const hit = await cache.match(req, { ignoreVary: true });
  const fresh = fetch(req).then(async (res) => {
    if (res.ok) await cache.put(req, res.clone());
    return res;
  });
  if (hit) {
    e.waitUntil(fresh.catch(() => {}));
    return hit;
  }
  return fresh;
}

let puts = 0;
async function trimTiles(cache) {
  if (++puts % 50) return;
  const keys = await cache.keys();
  // Keys come back in insertion order: the first ones are the oldest.
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_TILES))) await cache.delete(k);
}

// ── Prewarm ─────────────────────────────────────────────────────────────────
self.addEventListener('message', (e) => {
  const m = e.data || {};
  if (m.type === 'prewarm') e.waitUntil(prewarm(m).catch(() => {}));
});

async function warm(url, name) {
  const cache = await caches.open(name);
  if (await cache.match(url, { ignoreVary: true })) return null;
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (res.ok) await cache.put(url, res.clone());
  return res.ok ? res : null;
}

async function prewarm({ urls = [], style, center, zoom = 11 }) {
  await Promise.all(urls.map((u) => warm(u, LIB).catch(() => null)));
  if (!style) return;
  // The style, then what it points at: tile index, sprite, the Latin font range.
  const sres = await warm(style, STYLE).catch(() => null);
  const s = sres ? await sres.json() : await readJson(STYLE, style);
  if (!s) return;
  const jobs = [];
  if (typeof s.sprite === 'string') {
    for (const ext of ['.json', '.png', '@2x.json', '@2x.png']) jobs.push(warm(s.sprite + ext, STYLE).catch(() => null));
  }
  if (typeof s.glyphs === 'string') {
    for (const font of fontsOf(s).slice(0, 3)) {
      jobs.push(warm(s.glyphs.replace('{fontstack}', encodeURIComponent(font)).replace('{range}', '0-255'), STYLE).catch(() => null));
    }
  }
  let tiles = null;
  for (const src of Object.values(s.sources || {})) {
    if (src.type !== 'vector') continue;
    if (Array.isArray(src.tiles)) tiles = src.tiles[0];
    else if (src.url) {
      const tres = await warm(src.url, STYLE).catch(() => null);
      const tj = tres ? await tres.json() : await readJson(STYLE, src.url);
      tiles = tj?.tiles?.[0] ?? null;
    }
    if (tiles) break;
  }
  // A 3×3 block of tiles around the city the map opens on.
  if (tiles && Array.isArray(center)) {
    const [x, y] = tileOf(center[0], center[1], zoom);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      jobs.push(warm(tiles.replace('{z}', zoom).replace('{x}', x + dx).replace('{y}', y + dy), TILES).catch(() => null));
    }
  }
  await Promise.all(jobs);
}

async function readJson(name, url) {
  const hit = await (await caches.open(name)).match(url, { ignoreVary: true });
  return hit ? hit.json().catch(() => null) : null;
}

function fontsOf(style) {
  const seen = new Set();
  for (const l of style.layers || []) {
    const f = l.layout && l.layout['text-font'];
    if (Array.isArray(f) && f.every((x) => typeof x === 'string')) seen.add(f.join(','));
  }
  return [...seen];
}

function tileOf(lng, lat, z) {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n)];
}
