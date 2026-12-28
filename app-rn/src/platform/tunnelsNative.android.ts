// Car: the Zrok and Tailscale setup work (OverDriveTunnels), on the app's own tunnel controllers.
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveTunnels;

export interface TailscaleOptions {
  proxy: boolean;
  https: boolean;
  adb: boolean;
}

export const tunnelsNative = {
  /** '' when none is saved. */
  zrokToken: (): Promise<string> => native.zrokToken(),
  saveZrokToken: (token: string): Promise<boolean> =>
    native.saveZrokToken(token),
  deleteZrokToken: (): Promise<boolean> => native.deleteZrokToken(),
  /** error: what kept the environment from being removed. */
  resetZrok: (): Promise<{ tokenDeleted: boolean; error: string | null }> =>
    native.resetZrok(),
  tailscale: (): Promise<TailscaleOptions> => native.tailscale(),
  /** "100.x.y.z:5555", or null unless remote ADB can be reached. */
  tailscaleAdbEndpoint: (): Promise<string | null> =>
    native.tailscaleAdbEndpoint(),
  /** The address to sign in at. Never answers when Tailscale could not start. */
  tailscaleLogin: (): Promise<string | null> => native.tailscaleLogin(),
  /** true once signed in, false when stopWaiting ends the wait. */
  tailscaleSignedIn: (): Promise<boolean> => native.tailscaleSignedIn(),
  stopWaiting: (): void => native.stopWaiting(),
  saveTailscaleHttps: (on: boolean): Promise<boolean> =>
    native.saveTailscaleHttps(on),
  saveTailscaleAdb: (on: boolean): Promise<boolean> =>
    native.saveTailscaleAdb(on),
  /** null when nothing had to change. */
  saveTailscaleProxy: (on: boolean): Promise<boolean | null> =>
    native.saveTailscaleProxy(on),
  /** What went wrong, or null. */
  resetTailscale: (): Promise<string | null> => native.resetTailscale(),
};
