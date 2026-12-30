// Shared: the daemons' logs (LogsApiHandler): how much they hold, saving them, and sending one to the maintainers,
// which only official builds can.
import { apiAsk, apiGet, apiRaw, apiResponse } from '@api/client';

export interface LogInfo {
  name?: string;
  component?: string;
  sendWhen?: string;
}

export const getLogs = () =>
  apiGet<{
    /** They can be sent from this build. */
    available?: boolean;
    downloadAvailable?: boolean;
    daemons?: string[];
    descriptions?: Record<string, LogInfo>;
  }>('/api/logs/available');

/** The code the maintainers find the log under. Throws with the reason. */
export async function sendLog(daemon: string): Promise<string> {
  const { ok, status, data } = await apiRaw<{ code?: string; error?: string }>(
    `/api/logs/upload?daemon=${encodeURIComponent(daemon)}`,
    { method: 'POST' },
  );
  if (!ok || data?.error || !data?.code)
    throw new Error(data?.error || `HTTP ${status}`);
  return data.code;
}

const nameIn = (header: string | null) =>
  /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(header ?? '')?.[1];

/** One daemon's log as text, or all of them as a zip. Throws with the car's own words. */
export async function downloadLog(
  daemon?: string,
): Promise<{ file: Blob; name: string }> {
  const resp = await apiResponse(
    'GET',
    daemon
      ? `/api/logs/download?daemon=${encodeURIComponent(daemon)}`
      : '/api/logs/download-all',
  );
  const json = resp.headers.get('Content-Type')?.includes('application/json');
  if (!resp.ok || (!daemon && json)) {
    const { error } = await resp.json().catch(() => ({}));
    throw new Error(error || `HTTP ${resp.status}`);
  }
  return {
    file: await resp.blob(),
    name:
      nameIn(resp.headers.get('Content-Disposition')) ??
      (daemon ? `overdrive-${daemon}-log.txt` : 'overdrive-logs.zip'),
  };
}

export const LOG_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export interface LogDetail {
  minLevel: LogLevel;
  savedLevel?: LogLevel;
  writable?: boolean;
}

export const getLogDetail = () => apiAsk<LogDetail>('/api/logs/level');
export const saveLogDetail = (minLevel: LogLevel) =>
  apiAsk<LogDetail>('/api/logs/level', { minLevel });
