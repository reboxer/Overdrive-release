// Browser: /api calls for the signed-in browsers and the tokens an iPhone Shortcut uses.
import { apiRaw } from '@api/client';

/** Times are in seconds. */
export interface BrowserSession {
  id: string;
  label?: string;
  current?: boolean;
  createdAt?: number;
  lastSeenAt?: number;
  expiresAt?: number;
}

export interface ShortcutToken {
  id: string;
  label?: string;
  lastUsedAt?: number;
  expiresAt?: number;
}

/** What to type into the Shortcut. */
export interface ShortcutRecipe {
  path?: string;
  header?: string;
  headerValue?: string;
  body?: Record<string, unknown>;
}

interface Reply {
  success?: boolean;
  error?: string;
}

/** Throws unless the car says it worked; what it says is the message. */
async function call<T extends Reply>(path: string, body?: unknown): Promise<T> {
  const { ok, data } = await apiRaw<T>(
    path,
    body === undefined ? {} : { method: 'POST', body },
  );
  if (!ok || data?.success !== true) throw new Error(data?.error || '');
  return data;
}

export const sessionsApi = {
  list: async () =>
    (await call<Reply & { sessions?: BrowserSession[] }>('/api/auth/sessions'))
      .sessions ?? [],
  /** True when it was this browser's own session. */
  revoke: async (id: string) =>
    !!(
      await call<Reply & { current?: boolean }>('/api/auth/sessions/revoke', {
        id,
      })
    ).current,
  revokeOthers: () => call('/api/auth/sessions/revoke-others', {}),
  tokens: async () =>
    (
      await call<Reply & { tokens?: ShortcutToken[] }>(
        '/api/auth/shortcut-tokens',
      )
    ).tokens ?? [],
  createToken: (label: string) =>
    call<
      Reply & {
        token?: string;
        recipe?: ShortcutRecipe;
        tokens?: ShortcutToken[];
      }
    >('/api/auth/shortcut-tokens', { label }),
  revokeToken: async (id: string) =>
    (
      await call<Reply & { tokens?: ShortcutToken[] }>(
        '/api/auth/shortcut-tokens/revoke',
        { id },
      )
    ).tokens ?? [],
};
