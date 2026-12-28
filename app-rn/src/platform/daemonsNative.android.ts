// Car: the classic Background services screen's own work (OverDriveDaemons): daemon cards from the app's
// DaemonsViewModel, start and stop, the tunnel setup work and the Wi-Fi switch.
import { NativeModules } from 'react-native';
import type { AppText } from '@i18n/appText';

const native = NativeModules.OverDriveDaemons;

export type DaemonTone = 'running' | 'stopped' | 'error' | 'pending';

export interface DaemonCard {
  /** DaemonType name (CAMERA_DAEMON, ...). */
  id: string;
  line: AppText;
  tone: DaemonTone;
  checked: boolean;
  enabled: boolean;
  needsConfig: boolean;
  configurable: boolean;
  /** This build keeps its log and can send it. */
  hasLog: boolean;
  subprocesses: { name: string; pid: string; uptime: string }[];
}

export interface DaemonList {
  daemons: DaemonCard[];
  /** How many of them run. */
  running: number;
}

/** A second public tunnel: switch to the new one, run both, or cancel. */
interface TunnelConflict {
  token: number;
  /** The one that runs. */
  running: string;
}

/** CloudflaredPaidConfig.SaveResult. */
export type CloudflaredResult =
  | 'SAVED'
  | 'TOKEN_REQUIRED'
  | 'TOKEN_INVALID'
  | 'ENCRYPT_FAILED'
  | 'SAVE_FAILED';

interface ConfigFile {
  path: string;
  name: string;
  folder: string;
}

/** A read WireGuard file: its config text, or why there is none. */
export interface ReadConfig {
  result: 'text' | 'too_large' | 'no_qr' | 'unreadable' | 'no_picker';
  text: string | null;
}

export const daemonsNative = {
  /** null when the React Native activity is not in front. */
  list: (): Promise<DaemonList | null> => native.list(),
  refresh: (): void => native.refresh(),
  /** Resolves the conflict to ask when another public tunnel is running; otherwise it is applied. */
  toggle: (id: string, enabled: boolean): Promise<TunnelConflict | null> =>
    native.toggle(id, enabled),
  /** 'both' or 'switch'; null cancels. */
  answerToggle: (token: number, choice: 'both' | 'switch' | null): void =>
    native.answerToggle(token, choice),
  cloudflared: (): Promise<{ isPaid: boolean; token: string }> =>
    native.cloudflared(),
  /** A running tunnel restarts with the saved settings. */
  saveCloudflared: (
    isPaid: boolean,
    token: string,
  ): Promise<CloudflaredResult> => native.saveCloudflared(isPaid, token),
  restartWireGuard: (): void => native.restartWireGuard(),
  /** Starts the tunnel after a save, unless it runs already. */
  wireGuardSaved: (running: boolean): void => native.wireGuardSaved(running),
  wireGuardDeleted: (): void => native.wireGuardDeleted(),
  /** The clipboard's text (a private key is cleared from it), or null when it is empty. */
  pasteWireGuard: (): Promise<string | null> => native.pasteWireGuard(),
  /** The .conf files to offer, or null when the system picker can show them. */
  wireGuardFiles: (): Promise<ConfigFile[] | null> => native.wireGuardFiles(),
  /** null when nothing was picked. */
  pickWireGuardFile: (type: '*/*' | 'image/*'): Promise<ReadConfig | null> =>
    native.pickWireGuardFile(type),
  readWireGuardFile: (path: string): Promise<ReadConfig> =>
    native.readWireGuardFile(path),
  /** Where a phone reaches the dashboard, or null. */
  dashboardUrl: (): Promise<string | null> => native.dashboardUrl(),
  wifi: (): Promise<boolean> => native.wifi(),
  /** Resolves the saved state, which the switch shows. */
  setWifi: (enabled: boolean): Promise<boolean> => native.setWifi(enabled),
};
