// Bump this version when a release replaces the bundled fast-shell media.
const CACHE_VERSION = 3;
const root = new URL(self.registration.scope);
const prefix = `byt06-fast:${root.href}:`;
const cacheName = prefix + CACHE_VERSION;
const htmlMarker = '<meta name="byt-offline-shell" content="06-fast">';
const renderNames = ['living', 'media', 'kitchen', 'kitchen-detail', 'bedroom', 'bathroom', 'bath-vanity', 'bath-tub', 'wc', 'hall', 'balcony'];
const landingPaths = new Set([root.href, new URL('./index.html', root).href]);

function isLanding(url) {
  return landingPaths.has(url.split('#', 1)[0]);
}

function asset(path, types, options = {}) {
  return { url: new URL(path, root).href, types, ...options };
}

const shell = asset('./', ['text/html'], { html: true });
const scriptTypes = ['text/javascript', 'application/javascript', 'application/x-javascript', 'text/ecmascript', 'application/ecmascript'];
const shellFiles = [
  asset('./fast.css', ['text/css']),
  asset('./fast.mjs', scriptTypes),
  asset('./plan.mjs', scriptTypes),
  asset('./manifest.webmanifest', ['application/manifest+json', 'application/json']),
];
const mediaFiles = [
  asset('./app-icon-192.png', ['image/png'], { immutable: true }),
  asset('./app-icon-512.png', ['image/png'], { immutable: true }),
  ...renderNames.map(name => asset(`./renders/byt06-${name}.webp`, ['image/webp'], { immutable: true })),
];
const detailFiles = renderNames.map(name => asset(`./renders/byt06-${name}-hd.webp`, ['image/webp'], { immutable: true }));
const filesByUrl = new Map([...shellFiles, ...mediaFiles, ...detailFiles].map(file => [file.url, file]));
const retainedHeaders = [
  'content-type', 'content-security-policy', 'permissions-policy', 'referrer-policy',
  'x-content-type-options', 'x-frame-options', 'cross-origin-embedder-policy', 'cross-origin-resource-policy',
  'cross-origin-opener-policy',
];

async function isCacheable(response, file) {
  if (response.status !== 200 || response.type === 'opaque' || !response.url) return false;
  const type = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (!file.types.includes(type)) return false;
  if (file.html) {
    if (!isLanding(response.url)) return false;
    return (await response.clone().text()).includes(htmlMarker);
  }
  return !response.redirected && response.url === file.url;
}

function offlineResponse(response) {
  const headers = new Headers();
  for (const name of retainedHeaders) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(response.clone().body, { headers });
}

async function precache(file, cache) {
  const response = await fetch(file.url, { cache: 'no-store', credentials: 'same-origin' });
  if (!await isCacheable(response, file)) throw new Error(`Offline asset unavailable: ${file.url}`);
  await cache.put(file.url, offlineResponse(response));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // A private access page cannot install the app, and all shell code must be available offline.
    await Promise.all([
      Promise.all([shell, ...shellFiles].map(file => precache(file, cache))),
      Promise.allSettled(mediaFiles.map(file => precache(file, cache))),
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const previous = await caches.keys();
    await Promise.all(previous.filter(name => name.startsWith(prefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function cached(file) {
  try {
    return await (await caches.open(cacheName)).match(file.url);
  } catch {
    return undefined;
  }
}

async function remember(response, file) {
  try {
    if (await isCacheable(response, file)) {
      await (await caches.open(cacheName)).put(file.url, offlineResponse(response));
    }
  } catch {
    // Storage limits do not prevent online use.
  }
}

async function networkFirst(event, file) {
  let response;
  try {
    response = await fetch(event.request, { cache: 'no-store' });
  } catch {
    return await cached(file) ?? Response.error();
  }
  // Authorization responses and other HTTP failures are passed through unchanged.
  event.waitUntil(remember(response.clone(), file));
  return response;
}

async function immutableAsset(event, file) {
  const stored = await cached(file);
  if (stored) return stored;
  return networkFirst(event, file);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  if (request.mode === 'navigate') {
    if (isLanding(request.url)) event.respondWith(networkFirst(event, shell));
    return;
  }
  const file = filesByUrl.get(request.url);
  if (!file) return;
  event.respondWith(file.immutable ? immutableAsset(event, file) : networkFirst(event, file));
});
