// Persistent cache for 3D model files (.glb).
//
// Many products share one model (every regular-fit tee, for instance), and the models are the heaviest download
// in the app. The first time a model is needed it is fetched once and stored on the device (browser Cache
// Storage — which lives inside the Telegram WebView on the user's phone); every later product, screen or app
// launch that needs the same file is served from there with no network. Within one session drei's `useGLTF`
// additionally keeps the parsed scene per URL, and we always hand it the same blob URL for the same model, so
// products sharing a model also share the parsed scene in memory.
//
// Note: Telegram's own DeviceStorage / SecureStorage only hold tiny string values (≈2 KB each), so they cannot
// hold a model file; Cache Storage is the right device-side store for binaries.

const CACHE_NAME = "model-cache-v1";
const INDEX_KEY = "model-cache-index-v1";
/** Total budget for cached models; least-recently-used files are dropped past it. */
export const MAX_CACHE_BYTES = 150 * 1024 * 1024;

interface IndexEntry { size: number; ts: number }
type Index = Record<string, IndexEntry>;

const VOLATILE_PARAMS = /^(expires|signature|token|x-amz-.*|x-goog-.*|se|sig|sp|sv)$/i;

/** Stable cache key for a model URL: signed-URL parameters change on every request and must not split the cache. */
export function modelCacheKey(url: string): string {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) if (VOLATILE_PARAMS.test(k)) u.searchParams.delete(k);
    u.hash = "";
    return u.toString();
  } catch {
    return url;
  }
}

/** Which keys to drop (oldest first) so the total fits the budget; the key just stored is never dropped. */
export function planEviction(index: Index, keep: string, max = MAX_CACHE_BYTES): string[] {
  let total = Object.values(index).reduce((n, e) => n + e.size, 0);
  const out: string[] = [];
  for (const [k, e] of Object.entries(index).sort((a, b) => a[1].ts - b[1].ts)) {
    if (total <= max) break;
    if (k === keep) continue;
    out.push(k);
    total -= e.size;
  }
  return out;
}

function readIndex(): Index {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) ?? "{}") as Index;
  } catch {
    return {};
  }
}
function writeIndex(i: Index) {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(i));
  } catch {
    /* index is best-effort */
  }
}

const supported = () => typeof caches !== "undefined" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function";

const resolved = new Map<string, string>(); // original url → blob url (same blob for every product using it)
const pending = new Map<string, Promise<void>>();

async function store(cache: Cache, key: string, res: Response, size: number) {
  try {
    await cache.put(key, res);
    const index = readIndex();
    index[key] = { size, ts: Date.now() };
    for (const old of planEviction(index, key)) {
      await cache.delete(old);
      delete index[old];
    }
    writeIndex(index);
  } catch {
    /* quota or private mode: the model still loads, it just isn't kept */
  }
}

async function resolve(url: string): Promise<string> {
  if (!supported() || /^(blob|data):/.test(url)) return url;
  try {
    const key = modelCacheKey(url);
    const cache = await caches.open(CACHE_NAME);
    let res = await cache.match(key);
    if (res) {
      const index = readIndex();
      if (index[key]) { index[key]!.ts = Date.now(); writeIndex(index); }
    } else {
      const net = await fetch(url, { mode: "cors" });
      if (!net.ok) return url;
      const blob = await net.clone().blob();
      void store(cache, key, net, blob.size);
      return URL.createObjectURL(blob);
    }
    return URL.createObjectURL(await res.blob());
  } catch {
    return url; // any failure: let the loader fetch it normally
  }
}

/**
 * Suspense-style lookup: returns the (cached) URL to give the loader, or throws a promise while it is resolved.
 * Call it from a component rendered under <Suspense>, right before `useGLTF`.
 */
export function cachedModelUrl(url: string): string {
  const hit = resolved.get(url);
  if (hit) return hit;
  let p = pending.get(url);
  if (!p) {
    p = resolve(url).then((u) => {
      resolved.set(url, u);
      pending.delete(url);
    });
    pending.set(url, p);
  }
  throw p;
}

/** Warm a model in the background (e.g. the next product's), without rendering it. */
export function prefetchModel(url: string | undefined | null) {
  if (!url || resolved.has(url) || pending.has(url)) return;
  const p = resolve(url).then((u) => {
    resolved.set(url, u);
    pending.delete(url);
  });
  pending.set(url, p);
}

/** Forget a model that failed to load (corrupt copy): the next attempt fetches it fresh. */
export async function forgetModel(url: string) {
  const blob = resolved.get(url);
  resolved.delete(url);
  if (blob?.startsWith("blob:")) URL.revokeObjectURL(blob);
  if (!supported()) return;
  try {
    const key = modelCacheKey(url);
    await (await caches.open(CACHE_NAME)).delete(key);
    const index = readIndex();
    delete index[key];
    writeIndex(index);
  } catch {
    /* ignore */
  }
}
