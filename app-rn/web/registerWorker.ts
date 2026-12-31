// Installs the service worker (worker/sw.ts). index.html loads it, apart from the app.
const { serviceWorker } = navigator;

async function register() {
  const first = !serviceWorker.controller;
  await serviceWorker.register('/sw.js', { scope: '/' });
  const { active } = await serviceWorker.ready;
  // What this page loaded before the worker was there, for when the car can't be reached.
  if (first)
    active?.postMessage({
      type: 'CACHE_URLS', // Workbox's own: what its routes take, it keeps.
      payload: {
        urlsToCache: performance.getEntriesByType('resource').map(r => r.name),
      },
    });
}

// Browsers have none without https. Not on the car's own address either: its screen keeps the classic pages.
if (
  serviceWorker &&
  !['127.0.0.1', 'localhost', '0.0.0.0'].includes(window.location.hostname)
)
  register().catch(e => console.warn('No service worker:', e));
