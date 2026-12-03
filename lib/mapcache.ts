// The map cache on this device (public/map-sw.js) and the remembered API
// answers that let a map page draw before the network replies.
//
// The worker only ever answers map requests (library, style, tiles). API data
// is kept separately, per carrier, and wiped on sign-out.

export const MAP_STYLE = {
  dark: process.env.NEXT_PUBLIC_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/dark',
  light: process.env.NEXT_PUBLIC_MAP_STYLE_URL_LIGHT || 'https://tiles.openfreemap.org/styles/positron',
};
export const DOUALA: [number, number] = [9.73, 4.05];

const DATA_CACHE = 'mk-portal-data-v1';

let reg: Promise<ServiceWorkerRegistration | null> | null = null;
function register(): Promise<ServiceWorkerRegistration | null> {
  if (reg) return reg;
  reg = typeof navigator !== 'undefined' && 'serviceWorker' in navigator
    ? navigator.serviceWorker.register('/map-sw.js', { scope: '/' }).then((r) => {
      void navigator.storage?.persist?.().catch(() => false);
      return r;
    }).catch(() => null)
    : Promise.resolve(null);
  return reg;
}

let warmed = false;
/** Once per page load, after sign-in: fetch the map's files while the carrier does other things. */
export function prewarmMap(theme: 'dark' | 'light') {
  if (warmed || typeof window === 'undefined') return;
  warmed = true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  const idle = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback
    ?? ((f: () => void) => window.setTimeout(f, 3000));
  idle(() => {
    // The map component and MapLibre itself: a hashed chunk the browser keeps.
    void import('@/components/MapView').catch(() => {});
    void register().then((r) => {
      const sw = r && (r.active || r.waiting || r.installing);
      sw?.postMessage({ type: 'prewarm', urls: [], style: MAP_STYLE[theme], center: DOUALA });
    });
  }, { timeout: 8000 });
}

const keyFor = (scope: string, path: string) => `https://portal.cache/${encodeURIComponent(scope)}${path.startsWith('/') ? '' : '/'}${path}`;

export async function remembered<T>(scope: string, path: string): Promise<T | null> {
  try {
    const hit = await (await caches.open(DATA_CACHE)).match(keyFor(scope, path));
    return hit ? ((await hit.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function remember(scope: string, path: string, value: unknown): Promise<void> {
  try {
    await (await caches.open(DATA_CACHE)).put(keyFor(scope, path), new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } }));
  } catch {
    /* storage off or full */
  }
}

/** Signed out: nothing about the company stays on this device. */
export async function forgetRemembered(): Promise<void> {
  try {
    await caches.delete(DATA_CACHE);
  } catch {
    /* no Cache Storage */
  }
}
