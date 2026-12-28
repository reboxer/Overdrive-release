// Shared: /api calls for the Network & Hotspot page (network.js). The daemon only reports the app-process
// hotspot owner's state and stores intent; nothing here drives the radio.
import { apiRaw, apiAsk } from '@api/client';

interface HotspotClientInfo {
  name?: string;
  ip?: string;
  mac?: string;
}

export interface HotspotStatus {
  enabled?: boolean;
  transitioning?: boolean;
  lastError?: string;
  ssid?: string;
  activeSsid?: string;
  activePassword?: string;
  dataCapMb?: number;
  dataUsedBytes?: number;
  sessionBytes?: number;
  keepAlive?: boolean;
  autoStartBoot?: boolean;
  proxySystemWide?: boolean;
  proxyForClients?: boolean;
  clientTunnel?: boolean;
  clientTunnelPort?: number;
  relayPort?: number;
  gateway?: string;
  rxBytes?: number;
  txBytes?: number;
  uptimeSeconds?: number;
  clientCount?: number;
  clients?: HotspotClientInfo[];
  warnAck?: boolean;
}

export type HotspotSettings = Partial<
  Pick<
    HotspotStatus,
    | 'dataCapMb'
    | 'keepAlive'
    | 'autoStartBoot'
    | 'proxySystemWide'
    | 'proxyForClients'
    | 'clientTunnel'
    | 'warnAck'
  >
>;

export const hotspotApi = {
  /** Null when the daemon has no status to give. */
  status: async (): Promise<HotspotStatus | null> => {
    const r = await apiRaw<{ success?: boolean; status?: HotspotStatus }>(
      '/api/hotspot',
    );
    return r.ok && r.data?.success && r.data.status ? r.data.status : null;
  },
  enable: () => apiAsk('/api/hotspot/enable', {}),
  disable: () => apiAsk('/api/hotspot/disable', {}),
  resetUsage: () => apiAsk('/api/hotspot/reset-usage', {}),
  /** Send only the keys that changed, so settings can't overwrite each other. */
  settings: (values: HotspotSettings) =>
    apiAsk('/api/hotspot/settings', values),
};
