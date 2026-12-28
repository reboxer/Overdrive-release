// Shared: /api calls for the Daemons page (daemons.js): service status, the Wi-Fi radio and the
// Cloudflared token. The token is write-only: the car only says whether one is saved.
import { apiRaw } from '@api/client';

export interface DaemonInfo {
  id: string;
  name: string;
  process: string;
  group: 'core' | 'optional' | string;
  /** null when the car could not tell. */
  running?: boolean | null;
  userStopped?: boolean;
  starting?: boolean;
}

export interface TunnelInfo {
  type: 'cloudflared' | 'zrok' | 'tailscale' | 'wireguard' | string;
  running?: boolean;
  url?: string;
  /** WireGuard: connected | connecting | reloading | error. */
  state?: string;
}

export interface DaemonsReply {
  running?: number;
  total?: number;
  parkedShutdown?: boolean;
  urlsHidden?: boolean;
  daemons?: DaemonInfo[];
  tunnels?: TunnelInfo[];
}

interface WifiReply {
  success?: boolean;
  autoEnable?: boolean;
}

export interface CloudflaredReply {
  success?: boolean;
  isPaid?: boolean;
  hasToken?: boolean;
  message?: string;
  error?: string;
}

export const daemonsApi = {
  status: () => apiRaw<DaemonsReply>('/api/daemons'),
  wifi: () => apiRaw<WifiReply>('/api/network/wifi/auto-enable'),
  setWifi: (enabled: boolean) =>
    apiRaw<WifiReply>('/api/network/wifi', {
      method: 'POST',
      body: { enabled },
    }),
  cloudflared: () =>
    apiRaw<CloudflaredReply>('/api/daemons/cloudflared/config'),
  /** token undefined keeps the saved one; clearToken removes it. */
  saveCloudflared: (isPaid: boolean, token: string, clearToken: boolean) => {
    const body: Record<string, unknown> = { isPaid };
    if (clearToken) body.clearToken = true;
    else if (token.replace(/\s/g, '') !== '') body.token = token;
    return apiRaw<CloudflaredReply>('/api/daemons/cloudflared/config', {
      method: 'POST',
      body,
    });
  },
};
