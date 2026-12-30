// Shared: /api/mcp: what Muse, an AI agent of the owner's, may do with this car.
import { apiRaw } from '@api/client';

export type MuseScope = 'read' | 'control';

/** Times are in seconds; 0 or none: never. */
export interface MuseToken {
  id: string;
  label?: string;
  scope: MuseScope;
  createdSec?: number;
  expiresSec?: number;
  lastUsedSec?: number;
  lastUsedLink?: string;
}

/** An address the car can be reached at. */
interface MuseLink {
  url?: string;
  kind?: string;
  /** Stays the same when the tunnel starts again. */
  stable?: boolean;
  note?: string;
}

export interface MuseStatus {
  enabled: boolean;
  allowControl: boolean;
  /** The Face ID / fingerprint lock is on. */
  lockOn?: boolean;
  tokens?: MuseToken[];
  maxTokens?: number;
  endpoint?: MuseLink | null;
  links?: MuseLink[];
  guideUrl?: string;
  limits?: {
    readPerMin?: number;
    controlPerMin?: number;
    cameraPerMin?: number;
  };
}

export interface MuseTool {
  name: string;
  title?: string;
  scope: MuseScope;
}

/** One of Muse's calls. The agent can have made up any of its texts. */
export interface MuseCall {
  /** When, in seconds or milliseconds. */
  t?: number;
  ok?: boolean;
  code?: string;
  tool?: string;
  /** The method, when it isn't a tool. */
  m?: string;
  /** What was done, in words. */
  s?: string;
  id?: string;
  label?: string;
  link?: string;
}

export interface NewMuseToken {
  /** Only ever told here. */
  token: string;
  info?: MuseToken;
  endpoint?: MuseLink | null;
}

/** Refused or failed; `message` is empty when the car gave no reason. */
export class MuseError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const { ok, status, data } = await apiRaw<
    T & { success?: boolean; error?: string; message?: string }
  >(`/api/mcp/${path}`, body === undefined ? {} : { method: 'POST', body });
  if (!ok || data?.success !== true)
    throw new MuseError(data?.error || data?.message || '', status);
  return data;
}

export const museApi = {
  status: () => call<MuseStatus>('status'),
  tools: () => call<{ tools?: MuseTool[] }>('tools').then(r => r.tools ?? []),
  calls: () =>
    call<{ entries?: MuseCall[] }>('audit?limit=200').then(
      r => r.entries ?? [],
    ),
  clearCalls: () => call('audit/clear', {}),
  save: (change: { enabled: boolean } | { allowControl: boolean }) =>
    call<Partial<MuseStatus>>('settings', change),
  create: (label: string, scope: MuseScope, expiresInDays: number) =>
    call<NewMuseToken>('tokens', { label, scope, expiresInDays }),
  setScope: (id: string, scope: MuseScope) =>
    call<{ info?: MuseToken }>('tokens/scope', { id, scope }),
  revoke: (id: string) => call('tokens/revoke', { id }),
  revokeAll: () => call('tokens/revoke-all', {}),
};
