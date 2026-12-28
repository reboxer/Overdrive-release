// Browser: /api calls for the widgets people build, on the car and in the community.
import { askedToSignIn } from '@auth/signInGate';
import type { Units, WidgetDoc } from './engine';
import { apiRaw } from '@api/client';

const OWN = '/api/widgets/custom';
const SHARED = '/api/community/widgets';
const seg = encodeURIComponent;

/** Never throws: the pages word a failure by its status (0: no answer) and the car's own text. */
export interface Reply<T> {
  ok: boolean;
  status: number;
  error: string;
  data: Partial<T>;
}

async function call<T extends object>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<Reply<T>> {
  try {
    const r = await apiRaw<Partial<T> & { success?: boolean; error?: unknown }>(
      path,
      { method, body },
    );
    return {
      ok: r.ok && !!r.data && r.data.success !== false,
      status: r.status,
      error: typeof r.data?.error === 'string' ? r.data.error : '',
      data: r.data ?? {},
    };
  } catch (e) {
    return {
      ok: false,
      status: askedToSignIn(e) ? 401 : 0,
      error: '',
      data: {},
    };
  }
}

/** A reading a widget can show. */
export interface Signal {
  key: string;
  group?: string;
  unit?: string;
  type?: 'number' | 'bool' | 'enum';
  min?: number;
  max?: number;
  step?: number;
  /** Sent several times a second while shown. */
  live?: boolean;
  label?: string;
  def?: number | boolean | null;
  options?: [number, string][];
}

export const getSignals = () =>
  call<{ signals: Signal[]; units: Partial<Record<keyof Units, string>> }>(
    'GET',
    '/api/widgets/signals',
  );
export const getValues = () =>
  call<{ values: Record<string, unknown> }>('GET', '/api/widgets/values');
/** The Home Assistant channels the car has seen. */
export const getChannels = () =>
  call<{ channels: { channel: string; value: unknown }[] }>(
    'GET',
    '/api/widgets/mqtt',
  );
export const getChannelValues = (channels: string[]) =>
  call<{ values: Record<string, unknown> }>(
    'GET',
    `/api/widgets/mqtt?channels=${channels.map(seg).join(',')}`,
  );

export interface OwnWidget {
  id: string;
  doc: WidgetDoc;
  updatedMs?: number;
  /** On the car's screen. */
  shown?: boolean;
  /** Made here, or added from the community. */
  source?: 'local' | 'community';
  /** Its copy in the community, or the one it was added from. */
  communityId?: string | null;
}

export const getOwn = () =>
  call<{
    widgets: OwnWidget[];
    limits: { maxWidgets?: number; maxBytes?: number };
  }>('GET', OWN);
export const saveOwn = (id: string, doc: WidgetDoc) =>
  call<{ id: string; doc: WidgetDoc }>('PUT', `${OWN}/${seg(id)}`, { doc });
export const deleteOwn = (id: string) => call('DELETE', `${OWN}/${seg(id)}`);
export const showOwn = (id: string, shown: boolean) =>
  call('POST', `${OWN}/${seg(id)}/show`, { shown });

export const CATEGORIES = [
  'battery',
  'charging',
  'driving',
  'trip',
  'tyres',
  'road',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];
export const SORTS = ['updated', 'created', 'downloads', 'rating'] as const;
type Sort = (typeof SORTS)[number];

export interface SharedWidget {
  id: string;
  /** null when its file can't be read. */
  widget: WidgetDoc | null;
  mine: boolean;
  name: string;
  authorName: string;
  description: string;
  category: Category;
  ratingAvg: number;
  ratingCount: number;
  downloads: number;
  updatedMs: number;
}
type RawShared = Partial<Omit<SharedWidget, 'widget'>> & { widget?: unknown };

function readShared(it: RawShared | undefined): SharedWidget | null {
  if (typeof it?.id !== 'string') return null;
  let doc = it.widget;
  if (typeof doc === 'string')
    try {
      doc = JSON.parse(doc);
    } catch {
      doc = null;
    }
  const widget = Array.isArray((doc as WidgetDoc | null)?.layers)
    ? (doc as WidgetDoc)
    : null;
  const n = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? v : 0;
  return {
    id: it.id,
    widget,
    mine: it.mine === true,
    name: String(it.name || widget?.name || ''),
    authorName: String(it.authorName || ''),
    description: String(it.description || ''),
    category: CATEGORIES.find(c => c === it.category) ?? 'other',
    ratingAvg: n(it.ratingAvg),
    ratingCount: n(it.ratingCount),
    downloads: n(it.downloads),
    updatedMs: n(it.updatedMs),
  };
}

export interface Search {
  text: string;
  sort: Sort;
  category: Category | '';
}

export async function browseShared(
  { text, sort, category }: Search,
  cursor: string | null,
) {
  const query = [`sort=${sort}`, 'pageSize=12'];
  if (text) query.push(`q=${seg(text)}`);
  if (category) query.push(`category=${category}`);
  if (cursor) query.push(`cursor=${seg(cursor)}`);
  const r = await call<{
    items: RawShared[];
    nextCursor: string | number | null;
  }>('GET', `${SHARED}/list?${query.join('&')}`);
  const { items, nextCursor } = r.data;
  return {
    ...r,
    ok: r.ok && Array.isArray(items),
    items: (items ?? []).map(readShared).filter(it => it !== null),
    next: nextCursor == null ? null : String(nextCursor) || null,
  };
}

export async function getShared(id: string): Promise<SharedWidget | null> {
  const r = await call<{ item: RawShared }>('GET', `${SHARED}/item/${seg(id)}`);
  return r.ok ? readShared(r.data.item) : null;
}

export interface SharedText {
  name: string;
  description: string;
  category: Category;
}
/** The car sends the copy it has saved; a widget shared before is updated. */
export const publishShared = (
  what: SharedText & { localId: string; authorName: string },
) => call<{ updated: boolean }>('POST', `${SHARED}/publish`, what);
/** Its words, or (localId) the widget file itself. */
export const updateShared = (
  id: string,
  change: SharedText | { localId: string },
) => call('PUT', `${SHARED}/item/${seg(id)}`, change);
export const removeShared = (id: string) =>
  call('DELETE', `${SHARED}/item/${seg(id)}`);
export const rateShared = (id: string, stars: number) =>
  call('POST', `${SHARED}/rate/${seg(id)}`, { stars });
export const reportShared = (id: string, reason: string) =>
  call('POST', `${SHARED}/report/${seg(id)}`, { reason });
/** Saves it on the car, off the screen. */
export const importShared = (id: string) =>
  call<{ localId: string }>('POST', `${SHARED}/import/${seg(id)}`, {});
