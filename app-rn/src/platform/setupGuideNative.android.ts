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
}

export const setupGuideNative = {
  /** null when it was finished for this install, or has nothing to say. */
  due: (): Promise<SetupGuideInfo | null> => native.due(),
  overlayAllowed: (): Promise<boolean> => native.overlayAllowed(),
  /** false: it didn't work, and the car's own settings were opened for it. */
  enableAutoStart: (): Promise<boolean> => native.enableAutoStart(),
  setReapply: (on: boolean): void => native.setReapply(on),
  openOverlaySettings: (): void => native.openOverlaySettings(),
  /** It stays away until the next install or update. */
  finish: (): void => native.finish(),
};
