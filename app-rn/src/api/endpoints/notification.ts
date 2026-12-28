// Shared: /api calls for notifications: the log, and web push for the browser.
import { apiGet, apiPost, apiRaw } from '@api/client';

export type Severity = 'info' | 'warn' | 'critical';

export interface NotifCategory {
  id: string;
  label?: string;
  group?: string;
  note?: string;
  severity?: Severity | 'auto';
  defaultEnabled?: boolean;
}

export interface NotifItem {
  id: number;
  ts?: number;
  category?: string;
  severity?: string;
  title?: string;
  body?: string;
  /** A web page of the app, e.g. /events.html?file=… */
  url?: string;
  data?: {
    filename?: string;
    snapshot?: string;
    place?: string;
    personCount?: number;
    vehicleCount?: number;
    bikeCount?: number;
    animalCount?: number;
    closestProximity?: string;
  } | null;
}

export interface NotifLogQuery {
  /** Last N days, 0 for all; not used with a range. */
  days: number;
  range: { from: number; to: number } | null;
  /** The start of the category ids, e.g. vehicle.charging. */
  group: string;
  severity: string;
  page: number;
}

interface NotifLogPage {
  notifications: NotifItem[];
  total: number;
  totalPages: number;
  page: number;
  categories?: NotifCategory[];
}

const PAGE_SIZE = 20;

export async function getNotifLog(q: NotifLogQuery): Promise<NotifLogPage> {
  const period = q.range
    ? `from=${q.range.from}&to=${q.range.to}`
    : `days=${q.days}`;
  const r = await apiGet<Partial<NotifLogPage> & { success?: boolean }>(
    `/api/notifications/log?${period}&page=${q.page}&pageSize=${PAGE_SIZE}` +
      (q.group ? `&group=${encodeURIComponent(q.group)}` : '') +
      (q.severity ? `&severity=${encodeURIComponent(q.severity)}` : ''),
  );
  if (r?.success !== true || !Array.isArray(r.notifications)) throw new Error();
  return {
    notifications: r.notifications,
    total: r.total || 0,
    totalPages: r.totalPages || 1,
    page: r.page || 1,
    categories: r.categories,
  };
}

interface Removed {
  success?: boolean;
  removed?: number;
}

/** Rejects unless the car says it is done. */
async function remove(path: string, body?: unknown): Promise<number | null> {
  const r = await apiPost<Removed>(`/api/notifications/log/${path}`, body);
  if (!r?.success) throw new Error();
  return r.removed ?? null;
}

export const deleteNotif = (id: number) => remove(`${id}/delete`, {});
export const deleteNotifs = (ids: number[]) => remove('bulk-delete', { ids });
export const clearNotifLog = () => remove('clear', {});

// ---- Web push (browser) ----

interface PushMeta {
  categories?: NotifCategory[];
  vapidPublicKey?: string;
}

/** 503 while the car has no push backend. */
export const getPushMeta = () =>
  apiRaw<PushMeta>('/api/notifications/categories');

export interface PushDevice {
  id: string;
  label?: string;
  lastSeenAt?: number;
  mutedCategories?: string[];
  minSeverity?: Severity;
}

/** Null when the car can't list them. */
export async function getPushDevices(): Promise<PushDevice[] | null> {
  const r = await apiRaw<{ subscriptions?: PushDevice[] }>(
    '/api/push/subscriptions',
  );
  return r.ok ? r.data?.subscriptions ?? [] : null;
}

const accepted = (r: { ok: boolean; data: Removed | null }) =>
  r.ok && r.data?.success !== false;

export const savePushPreferences = async (
  id: string,
  change: { mutedCategories: string[] } | { minSeverity: Severity },
): Promise<boolean> =>
  accepted(
    await apiRaw<Removed>('/api/push/preferences', {
      method: 'POST',
      body: { id, ...change },
    }),
  );

export const subscribePush = (body: object) =>
  apiRaw<{ id?: string }>('/api/push/subscribe', { method: 'POST', body });

export const unsubscribePush = async (
  which: { id: string } | { endpoint: string },
): Promise<boolean> =>
  accepted(
    await apiRaw<Removed>('/api/push/unsubscribe', {
      method: 'POST',
      body: which,
    }),
  );

/** With an id only that device gets it, whatever it muted; without, every device by its own choices. */
export const testPush = (id: string | null) =>
  apiRaw('/api/push/test', {
    method: 'POST',
    body: { severity: 'info', ...(id && { id }) },
  });
