// Browser: web push. The service worker (/sw.js) shows the notifications; the car keeps each device's subscription.
import {
  getPushMeta,
  subscribePush,
  unsubscribePush,
} from '@api/endpoints/notification';
import { makeQueue } from '@lib/queue';

const { hostname } = window.location;
const LOOPBACK = ['127.0.0.1', 'localhost', '0.0.0.0'].includes(hostname);

/** Push needs https and an address that stays the same; a quick tunnel gets a new one on every restart. */
export const PUSH_ORIGIN =
  window.isSecureContext &&
  !LOOPBACK &&
  !/\.trycloudflare\.com$/i.test(hostname);
export const ZROK_ORIGIN = /\.share\.zrok\.io$/i.test(hostname);

export type PushPermission =
  | 'zrok_required'
  | 'unsupported_install'
  | 'unsupported'
  | 'denied'
  | 'granted'
  | 'default';

const installed = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

async function current(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker?.getRegistration();
  return (await reg?.pushManager?.getSubscription()) ?? null;
}

export async function pushPermission(): Promise<PushPermission> {
  if (!PUSH_ORIGIN) return 'zrok_required';
  if (typeof Notification === 'undefined')
    return installed() ? 'unsupported' : 'unsupported_install';
  if (Notification.permission === 'denied') return 'denied';
  // Allowed by the browser is not enough: the subscription may be gone.
  return (await current()) ? 'granted' : 'default';
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/[=]+$/, '');

function fromBase64url(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

/** This browser's id in the car's list: the start of the endpoint's SHA-256, as the car makes it. */
export async function ownDeviceId(): Promise<string | null> {
  try {
    const sub = await current();
    if (!sub) return null;
    const hash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(sub.endpoint),
    );
    return base64url(new Uint8Array(hash).slice(0, 12));
  } catch {
    return null;
  }
}

/** A subscription made for another car key is dropped first: stricter browsers refuse the new one otherwise. */
async function subscribe(
  reg: ServiceWorkerRegistration,
  key: string,
): Promise<PushSubscription> {
  const want = fromBase64url(key);
  const options = { userVisibleOnly: true, applicationServerKey: want };
  const drop = async () => {
    const old = await reg.pushManager.getSubscription();
    await old?.unsubscribe().catch(() => false);
  };
  const old = await reg.pushManager.getSubscription();
  const has = old?.options?.applicationServerKey;
  if (old && has && base64url(new Uint8Array(has)) === base64url(want))
    return old;
  await drop();
  try {
    return await reg.pushManager.subscribe(options);
  } catch (e) {
    // Some browsers recover from an earlier failure after a clean start.
    if (!['AbortError', 'InvalidStateError'].includes((e as Error)?.name))
      throw e;
    await drop();
    return reg.pushManager.subscribe(options);
  }
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (!/Android/i.test(ua)) return 'Browser';
  return /Android[^;]*;\s*([^)]+)\)/.exec(ua)?.[1].trim() ?? 'Android';
}

/** `force` also brings back a device that was just removed from the list. */
const send = (sub: PushSubscription, force: boolean) => {
  const { endpoint, keys } = sub.toJSON();
  return subscribePush({
    endpoint,
    keys,
    label: deviceLabel(),
    ...(force && { force }),
  });
};

const queue = makeQueue();

/** One at a time (browsers refuse a second subscribe meanwhile), each given up after 30 seconds. */
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  return queue(() => {
    let timer: ReturnType<typeof setTimeout>;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('subscribe-timeout')), 30000);
    });
    return Promise.race([work(), late]).finally(() => clearTimeout(timer));
  });
}

const register = async () => {
  const first = !navigator.serviceWorker.controller;
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  // What this page loaded before the worker was there, for when the car can't be reached.
  if (first)
    reg.active?.postMessage({
      keep: performance
        .getEntriesByType('resource')
        .map(r => new URL(r.name).pathname),
    });
  return reg;
};

/** On start: installs the service worker (web/worker), and quietly subscribes again when the browser lost the subscription. */
export async function startPush(): Promise<void> {
  if (LOOPBACK || !window.isSecureContext || !navigator.serviceWorker) return;
  try {
    const reg = await register();
    if (
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted' ||
      (await reg.pushManager.getSubscription())
    )
      return;
    await inTurn(async () => {
      const key = (await getPushMeta()).data?.vapidPublicKey;
      if (!key) return;
      const sub = await subscribe(reg, key);
      // 410: someone removed this device from the list.
      if ((await send(sub, false)).status === 410) await sub.unsubscribe();
    });
  } catch {
    // The Notifications page shows the reason when the user enables it there.
  }
}

type EnableResult =
  | { id: string }
  | {
      reason:
        | 'denied'
        | 'default'
        | 'no_key'
        | 'unreachable'
        | 'refused'
        | 'register_failed';
      error?: string;
    };

const text = (e: unknown) =>
  e instanceof Error ? [e.name, e.message].filter(Boolean).join(': ') : '';

/** Asks for permission, so only from a tap. */
export async function enablePush(): Promise<EnableResult> {
  const allowed = await Notification.requestPermission();
  if (allowed !== 'granted') return { reason: allowed };
  const reg = await register();
  return inTurn<EnableResult>(async () => {
    let key: string | undefined;
    try {
      const meta = await getPushMeta();
      key = meta.data?.vapidPublicKey;
    } catch (e) {
      return { reason: 'unreachable', error: text(e) };
    }
    if (!key) return { reason: 'no_key' };
    let sub: PushSubscription;
    try {
      sub = await subscribe(reg, key);
    } catch (e) {
      return { reason: 'refused', error: text(e) };
    }
    try {
      const id = (await send(sub, true)).data?.id;
      return id ? { id } : { reason: 'register_failed' };
    } catch (e) {
      return { reason: 'register_failed', error: text(e) };
    }
  });
}

export async function disablePush(): Promise<void> {
  const sub = await current();
  if (!sub) return;
  // The browser stops either way.
  await unsubscribePush({ endpoint: sub.endpoint }).catch(() => false);
  await sub.unsubscribe().catch(() => false);
}
