// Car: Network & Hotspot (OverDriveNetwork, the copy of NetworkFragment). Reads the hotspot owner's snapshot
// and forwards intent.
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveNetwork;

interface HotspotClient {
  name: string;
  ip: string;
  mac: string;
}

export interface HotspotSnapshot {
  enabled: boolean;
  transitioning: boolean;
  warnAck: boolean;
  /** The last one, or empty. */
  error: string;
  ssid: string;
  password: string;
  /** The saved limit in MB, 0 when there is none. */
  dataCapMb: number;
  keepAlive: boolean;
  autoStartBoot: boolean;
  proxySystemWide: boolean;
  proxyForClients: boolean;
  clientTunnel: boolean;
  clientTunnelPort: number;
  /** What connected devices use as their proxy. */
  gateway: string;
  relayPort: number;
  rxBytes: number;
  txBytes: number;
  uptimeSeconds: number;
  /** Everything counted towards the limit. */
  usedBytes: number;
  clients: HotspotClient[];
}

export type HotspotSwitch =
  | 'keepAlive'
  | 'autoStartBoot'
  | 'proxySystemWide'
  | 'proxyForClients'
  | 'clientTunnel'
  /** The single-radio warning was accepted. */
  | 'warnAck';

export const networkNative = {
  /** Null when the hotspot owner could not be read. */
  snapshot: (): Promise<HotspotSnapshot | null> => native.snapshot(),
  setHotspot: (on: boolean): Promise<{ ok: boolean; message: string }> =>
    native.setHotspot(on),
  setSwitch: (key: HotspotSwitch, value: boolean): void =>
    native.setSwitch(key, value),
  /** Resolves false when the text is not a whole number of megabytes. */
  saveLimit: (raw: string): Promise<boolean> => native.saveLimit(raw),
  resetUsage: (): void => native.resetUsage(),
  /** label: what Android calls the copied text. */
  copy: (value: string, label: string): Promise<boolean> =>
    native.copy(value, label),
};
