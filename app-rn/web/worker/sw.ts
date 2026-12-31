// The website's service worker, sent as /sw.js: shows the car's notifications, and opens the app when the car can't be
// reached. The classic pages have theirs at the same address, so each takes the other's place and a phone stays
// subscribed. The last answers are kept by the app itself (src/api/offlineCopy.web.ts).
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope;
/** Filled in by the build (vite.config.mjs): everything it made, and what the first page needs. */
declare const __APP_FILES__: string[];
declare const __START_FILES__: string[];

/** The classic worker throws away older "overdrive-3d-" ones, so this one doesn't stay behind either. */
const FILES = 'overdrive-3d-app';
/** The car's last answers (src/platform/keptAnswers.web.ts). */
const ANSWERS = 'overdrive-offline-v1';
/** The page, whatever the address. */
const PAGE = '/';
const PAGE_WAIT_S = 15;
/** Addresses that look like a page but aren't this app's. */
// .html, here and below: only while the classic pages exist (navigation/webLink.ts).
const OTHERS = /^\/(status|ws|dashboard-builder)(\.html)?$/;

const fromCar = (r: Response) => r.headers.get('X-OverDrive') === '1';

self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      // Another version, or the classic pages, may have kept them differently.
      if (self.registration.active) await caches.delete(ANSWERS);
      try {
        const files = await caches.open(FILES);
        // One at a time: the open page is loading too.
        for (const name of __START_FILES__) await files.add(name);
        const start = await fetch(PAGE, { cache: 'reload' });
        if (start.ok && fromCar(start)) await files.put(PAGE, start);
      } catch {
        // Notifications work without it; the files are kept as they are used.
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name !== FILES && name.startsWith('overdrive-3d-'))
          await caches.delete(name);
      const files = await caches.open(FILES);
      const current = new Set([PAGE, ...__APP_FILES__]);
      for (const { url } of await files.keys())
        if (!current.has(new URL(url).pathname)) await files.delete(url);
      await self.clients.claim();
    })(),
  );
});

/** A file's name changes with its content, so one that is kept is right. */
registerRoute(
  ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/app/'),
  new CacheFirst({
    cacheName: FILES,
    plugins: [
      {
        cacheWillUpdate: async ({ response }) =>
          response.status === 200 && fromCar(response) ? response : null,
      },
    ],
  }),
);

/** The car's page, or the kept one when the car doesn't answer. */
registerRoute(
  ({ sameOrigin, request, url: { pathname } }) =>
    sameOrigin &&
    request.mode === 'navigate' &&
    /^\/[a-z0-9-]*(\.html)?$/.test(pathname) &&
    !OTHERS.test(pathname),
  new NetworkFirst({
    cacheName: FILES,
    networkTimeoutSeconds: PAGE_WAIT_S,
    plugins: [
      {
        cacheKeyWillBeUsed: async () => PAGE,
        // Only the install keeps it, together with the files it needs.
        cacheWillUpdate: async () => null,
        // The tunnel's own error page counts as no answer; a sign-in of the tunnel's must stay visible.
        fetchDidSucceed: async ({ response }) => {
          if (response.status >= 500 && !fromCar(response)) throw new Error();
          return response;
        },
        // Nothing kept: whatever there is to see.
        handlerDidError: ({ request }) => fetch(request),
      },
    ],
  }),
);

interface Payload {
  title?: string;
  body?: string;
  severity?: 'info' | 'warn' | 'critical';
  tag?: string;
  category?: string;
  ts?: number;
  url?: string;
  data?: { snapshot?: string; stage?: string };
}

self.addEventListener('push', event => {
  let payload: Payload = {};
  try {
    payload = event.data?.json() ?? {};
  } catch {
    payload = { body: '(unreadable payload)' };
  }
  const { severity } = payload;
  // At the start of a recording the picture isn't written yet; the last message brings it.
  const picture =
    payload.data?.stage === 'start' ? undefined : payload.data?.snapshot;
  // TypeScript's list lacks some of what Android's browsers take.
  const options: NotificationOptions & Record<string, unknown> = {
    body: payload.body ?? '',
    icon: '/app/app-icon-dark.webp',
    badge: '/app/app-icon-dark.webp',
    tag: payload.tag || payload.category || 'overdrive',
    timestamp: payload.ts || Date.now(),
    data: { url: payload.url, picture },
    renotify: severity === 'critical',
    requireInteraction: severity === 'critical',
    vibrate:
      severity === 'critical'
        ? [300, 100, 300, 100, 300]
        : severity === 'warn'
        ? [200]
        : undefined,
    // Its address is signed: the system fetches it without the sign-in.
    image: picture,
  };
  event.waitUntil(
    self.registration.showNotification(payload.title || 'OverDrive', options),
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const { url = '/', picture } = event.notification.data ?? {};
  // iPhones don't show the picture in the notification, so the page does.
  const to = picture
    ? `${url}${url.includes('?') ? '&' : '?'}hero=${encodeURIComponent(
        picture,
      )}`
    : url;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      try {
        await open.focus();
        await open.navigate(to);
      } catch {
        await self.clients.openWindow(to);
      }
    })(),
  );
});
