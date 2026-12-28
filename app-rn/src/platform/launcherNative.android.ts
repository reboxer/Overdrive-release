// Car: OverDrive Launcher, as the car service reports it, and what can be asked of it (OverDriveLauncher).
import { DeviceEventEmitter, NativeModules } from 'react-native';

const native = NativeModules.OverDriveLauncher;

export interface LauncherReport {
  /** False: the car service can't be reached, this is what the app sees by itself. */
  live: boolean;
  phase: 'idle' | 'checking' | 'installing' | 'retryWait' | 'working';
  bundled: boolean;
  bundledCode: number;
  bundledName: string | null;
  installed: boolean;
  installedCode: number;
  installedName: string | null;
  updateDue: boolean;
  /** Installed, but signed by somebody else. */
  foreign: boolean;
  ours: boolean;
  enabled: boolean;
  homeEligible: boolean;
  defaultHome: boolean;
  /** False: Android asks each time. */
  homeSet: boolean;
  homeLabel: string | null;
  /** BYD's own home. */
  stockLabel: string | null;
  homeTaken: boolean;
  homeFailing: boolean;
  /** The last install try failed its checks. */
  checkRefused: boolean;
  lastAt: number;
  nextRetryAt: number;
  everOn: boolean;
  driving: boolean;
  /** Android's own dialog can ask for the home. */
  canAskRole: boolean;
}

export type LauncherAction =
  | 'check'
  | 'enable'
  | 'disable'
  | 'prepareDefault'
  | 'makeDefault'
  | 'restore';

export interface LauncherAnswer {
  ok: boolean;
  reached: boolean;
  failure:
    | 'invalid'
    | 'noOtherHome'
    | 'foreign'
    | 'newer'
    | 'unavailable'
    | 'notInstalled'
    | 'failed'
    | null;
  report: LauncherReport | null;
}

export interface LauncherPictures {
  icon: string | null;
  preview: { uri: string; width: number; height: number } | null;
}

export const launcherNative = {
  /** False in builds without the launcher. */
  carried: (): boolean => native.carried(),
  /** Calls back at once and on every change; returns how to stop. */
  watch(listener: (report: LauncherReport) => void): () => void {
    const sub = DeviceEventEmitter.addListener('OverDriveLauncher', listener);
    native.watch(true);
    return () => {
      sub.remove();
      native.watch(false);
    };
  },
  refresh: (): void => native.refresh(),
  request: (action: LauncherAction): Promise<LauncherAnswer> =>
    native.request(action),
  askHomeRole: (): Promise<boolean> => native.askHomeRole(),
  openRecovery: (): void => native.openRecovery(),
  openHomeSettings: (): void => native.openHomeSettings(),
  openHome: (): void => native.openHome(),
  /** The invitation to try it wasn't answered yet. */
  invitePending: (): boolean => native.invitePending(),
  answerInvite: (answer: string): void => native.answerInvite(answer),
  pictures: (): Promise<LauncherPictures> => native.pictures(),
};

/**
 * Make default home, as the owner's own choice: Android's dialog first. Refused, or where there is none, the car
 * service sets it.
 */
export async function makeDefaultHome(
  report: LauncherReport | null,
): Promise<LauncherAnswer> {
  if (report?.canAskRole) {
    const ready = await launcherNative.request('prepareDefault');
    if (ready.ok && (await launcherNative.askHomeRole())) {
      launcherNative.refresh();
      return { ...ready, report: null };
    }
  }
  return launcherNative.request('makeDefault');
}
