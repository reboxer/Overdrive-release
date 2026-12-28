// Shared: settings backup and restore (ConfigBackupApiHandler).
import { apiRaw } from '@api/client';
import { within } from '@api/within';

export interface RestoreResult {
  success?: boolean;
  message?: string;
  error?: string;
  warnings?: string[];
}

export interface BackupCheck {
  valid?: boolean;
  message?: string;
  warnings?: string[];
}

const send = <T>(path: string, json: string, ms: number) =>
  within(ms, signal => apiRaw<T>(path, { method: 'POST', json, signal }));

/** Each call takes how long to wait: a browser can be on a slow link with a year of trips in the file. */
export const backupApi = {
  /** The backup's own text (its numbers must stay as the car wrote them); without it the car refused. */
  export: async (
    trips: boolean,
    ms = 15_000,
  ): Promise<{ text?: string; error?: string }> => {
    const { ok, data, text } = await within(ms, signal =>
      apiRaw<{ manifest?: object; error?: string }>(
        `/api/backup/export${trips ? '?trips=true' : ''}`,
        { signal },
      ),
    );
    if (!ok && !data?.error) throw new Error('No answer');
    return ok && data?.manifest ? { text } : { error: data?.error };
  },
  /** Whether the car can use the file, and what it warns about. */
  preview: async (json: string, ms = 20_000): Promise<BackupCheck> => {
    const { ok, data } = await send<BackupCheck>(
      '/api/backup/import/preview',
      json,
      ms,
    );
    if (!ok || !data) throw new Error('No answer');
    return data;
  },
  restore: async (json: string, ms = 20_000): Promise<RestoreResult> => {
    const { ok, data } = await send<RestoreResult>(
      '/api/backup/import?confirm=true',
      json,
      ms,
    );
    if (!ok && !data?.error && !data?.message) throw new Error('No answer');
    return { ...data, success: ok && data?.success === true };
  },
};
