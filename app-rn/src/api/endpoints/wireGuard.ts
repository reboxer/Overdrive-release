// Shared: /api calls for the WireGuard tunnel. The config is write-only: the car never returns the private key.
import { apiRaw } from '@api/client';
import { within } from '@api/within';

interface WireGuardPeer {
  endpoint?: string;
  /** Unix seconds; 0 or missing before the first one. */
  last_handshake?: number;
}

export interface WireGuardReply {
  configured?: boolean;
  running?: boolean;
  expose_dashboard?: boolean;
  summary?: {
    endpoints?: string[];
    addresses?: string[];
    routes?: string[];
  } | null;
  status?: {
    /** connected | connecting | reloading | error | stopped */
    state?: string;
    error?: string;
    addresses?: string[];
    routes?: string[];
    /** Ports the dashboard answers on inside the tunnel. */
    expose?: number[];
    peers?: WireGuardPeer[];
  } | null;
}

export interface WireGuardResult {
  success?: boolean;
  error?: string;
}

const TIMEOUT_MS = 8000;

const call = <T>(
  path: string,
  method: 'GET' | 'POST' | 'DELETE' = 'GET',
  body?: unknown,
): Promise<T | null> =>
  within(
    TIMEOUT_MS,
    async signal => (await apiRaw<T>(path, { method, body, signal })).data,
  );

export const wireGuardApi = {
  status: () => call<WireGuardReply>('/api/wireguard'),
  save: (config: string) =>
    call<WireGuardResult>('/api/wireguard/config', 'POST', { config }),
  remove: () => call<WireGuardResult>('/api/wireguard/config', 'DELETE'),
  setExposed: (enabled: boolean) =>
    call<WireGuardResult>('/api/wireguard/expose', 'POST', { enabled }),
};
