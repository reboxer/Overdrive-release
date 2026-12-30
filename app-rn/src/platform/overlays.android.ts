// Car: make the app's floating overlays match the settings just saved.
import { NativeModules } from 'react-native';
import { setupGuideNative } from './setupGuideNative';

const native = NativeModules.OverDriveRoadSense;

export const syncRoadSenseOverlay = (): void => native.syncOverlay();
export const syncBlindSpot = (): void => native.syncBlindSpot();
/** Whether the app may draw over other apps; without it no overlay shows. */
export const overlaysAllowed = (): Promise<boolean> =>
  setupGuideNative.overlayAllowed().catch(() => true);
