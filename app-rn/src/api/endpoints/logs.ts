// Shared: sending a daemon's log to the maintainers (LogsApiHandler). Only official builds can.
import { apiGet, apiRaw } from '@api/client';

export interface LogInfo {
  name?: string;
  component?: string;
  sendWhen?: string;
}

export const getLogs = () =>
  apiGet<{
    available?: boolean;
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
