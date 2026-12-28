// Shared: /api calls for remote commands to the car.
import { apiGet, apiRaw } from '@api/client';

/** What can reach the car: BYD Cloud (signed in and checked), and the car's own remote key. */
export async function getRemotePaths(): Promise<{
  cloud: boolean;
  localKey: boolean;
}> {
  const r = await apiGet<{
    configured?: boolean;
    verified?: boolean;
    localRemoteKey?: boolean;
  }>('/api/vehicle/cloud-status');
  return {
    cloud: !!(r.configured && r.verified),
    localKey: !!r.localRemoteKey,
  };
}

export interface CommandReply {
  success?: boolean;
  outcome?: string;
  message?: string;
  error?: string;
}

/** The car's answer, also when it refuses; empty when there was none. */
export async function sendCommand(
  path: string,
  body: object = {},
): Promise<CommandReply> {
  try {
    const r = await apiRaw<CommandReply>(path, { method: 'POST', body });
    return r.data ?? {};
  } catch {
    return {};
  }
}
