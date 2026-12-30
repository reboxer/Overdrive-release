// Car: what "Getting Started" shows and does (OverDriveSetupGuide).
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveSetupGuide;

export interface SetupGuideInfo {
  /** The new version, after an update; null after a first install. */
  updatedTo: string | null;
  autoStart: 'open' | 'done' | 'notNeeded';
  /** Whether auto-start is allowed again by itself after updates; null where that can't be done. */
  reapply: boolean | null;
  overlay: boolean;
  /** DiLink 5 has no auto-start list of its own to open. */
  diLink5: boolean;
}

/** After an update the app may still allow auto-start again by itself: ask again later. */
interface Waiting {
  waiting: true;
}

export const setupGuideNative = {
  /** null when it was finished for this install, or has nothing to say. */
  due: (): Promise<SetupGuideInfo | Waiting | null> => native.due(),
  overlayAllowed: (): Promise<boolean> => native.overlayAllowed(),
  /** When it didn't work the car's own settings were opened for it, or on DiLink 5 there is a reason. */
  enableAutoStart: (): Promise<{ ok: boolean; reason: string | null }> =>
    native.enableAutoStart(),
  setReapply: (on: boolean): void => native.setReapply(on),
  openOverlaySettings: (): void => native.openOverlaySettings(),
  /** It stays away until the next install or update. */
  finish: (): void => native.finish(),
};
