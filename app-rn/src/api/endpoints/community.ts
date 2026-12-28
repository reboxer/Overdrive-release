// Shared: /api calls for the automations people share with each other.
import { apiChange, apiGet, apiRaw } from '@api/client';
import type { ActionGroup, Automation } from './automation';

const API = '/api/community';
const at = (what: string, id: string) =>
  `${API}/${what}/${encodeURIComponent(id)}`;

export const CATEGORIES = [
  'comfort',
  'climate',
  'lighting',
  'security',
  'driving',
  'energy',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface SharedAutomation {
  id: string;
  name?: string;
  description?: string;
  category?: Category;
  authorName?: string;
  ratingAvg?: number;
  ratingCount?: number;
  downloadCount?: number;
  createdMs?: number;
  /** Published from this car. */
  mine?: boolean;
}

export interface SharedDetail extends SharedAutomation {
  rules?: Automation;
  compatible?: boolean;
  unsupportedActions?: string[];
}

export interface Query {
  sort: 'updated' | 'rating' | 'downloads' | 'created';
  category: Category | 'all';
  text: string;
  minRating: number;
  minDownloads: number;
  mineOnly: boolean;
}

export interface Page {
  items: SharedAutomation[];
  page: number;
  totalPages: number;
}

/** Rejects with the catalog's words, or none. */
export async function browse(q: Query, page: number): Promise<Page> {
  const params = Object.entries({
    sort: q.sort,
    order: 'desc',
    page,
    pageSize: 12,
    category: q.category === 'all' ? '' : q.category,
    q: q.text,
    minRating: q.minRating || '',
    minDownloads: q.minDownloads || '',
    mine: q.mineOnly ? 1 : '',
  })
    .filter(([, v]) => v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  const { data } = await apiRaw<Partial<Page> & { error?: string }>(
    `${API}/list?${params.join('&')}`,
  );
  if (!data || data.error || !Array.isArray(data.items))
    throw new Error(data?.error ?? '');
  return {
    items: data.items,
    page: data.page || page,
    totalPages: data.totalPages || 1,
  };
}

export async function getShared(id: string): Promise<SharedDetail> {
  const reply = await apiGet<{ automation?: SharedDetail }>(
    at('automation', id),
  );
  if (!reply?.automation) throw new Error('No such automation');
  return reply.automation;
}

export interface Published {
  /** The name last published under. */
  author: string;
  /** The shared copy of each local automation. */
  ids: Record<string, string>;
}

export async function getPublished(): Promise<Published> {
  const reply = await apiGet<{
    authorName?: string;
    publishedIds?: Record<string, string>;
  }>(`${API}/settings`);
  return { author: reply?.authorName ?? '', ids: reply?.publishedIds ?? {} };
}

export interface Publication {
  authorName: string;
  name: string;
  description: string;
  category: Category;
  rules: Automation;
  localId: string;
  actionGroups: Record<string, Pick<ActionGroup, 'name' | 'actions'>>;
}

/** With an id, replaces that shared copy. Resolves true when it updated one. */
export async function publish(
  id: string | undefined,
  what: Publication,
): Promise<boolean> {
  const { data } = await apiRaw<{
    id?: string;
    success?: boolean;
    updated?: boolean;
    error?: string;
  }>(id === undefined ? `${API}/publish` : at('automation', id), {
    method: id === undefined ? 'POST' : 'PUT',
    body: what,
  });
  if (!data || !(data.id || data.success || data.updated))
    throw new Error(data?.error ?? '');
  return id !== undefined || !!data.updated;
}

/** Adds it to this car's automations, disabled. */
export const addShared = (id: string) => apiChange('POST', at('import', id));

export async function unpublish(
  id: string,
): Promise<{ done: boolean; notOwner: boolean; error?: string }> {
  const { status, data } = await apiRaw<{
    ok?: boolean;
    deleted?: boolean;
    error?: string;
  }>(at('automation', id), { method: 'DELETE' });
  return {
    done: !!(data?.ok || data?.deleted),
    notOwner: status === 404,
    error: data?.error,
  };
}

type Answer = { ok?: boolean; error?: string } | null;
export const rate = async (id: string, stars: number): Promise<Answer> =>
  (await apiRaw<Answer>(at('rate', id), { method: 'POST', body: { stars } }))
    .data;
export const report = async (id: string): Promise<Answer> =>
  (
    await apiRaw<Answer>(at('report', id), {
      method: 'POST',
      body: { reason: 'user-report' },
    })
  ).data;
