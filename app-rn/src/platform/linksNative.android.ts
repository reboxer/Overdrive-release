// Car: the page that whoever opened the app asks for, such as the launcher's cards (OverDriveLinks).
import { DeviceEventEmitter, NativeModules } from 'react-native';

const native = NativeModules.OverDriveLinks;

export interface LaunchLink {
  page: string;
  /** The recording to play, for "sentry". */
  clipId?: string;
}

export const linksNative = {
  /** Each link is given out once. */
  take: (): Promise<LaunchLink | null> => native.take(),
  onLink: (listener: () => void) =>
    DeviceEventEmitter.addListener('OverDriveLink', listener),
};
