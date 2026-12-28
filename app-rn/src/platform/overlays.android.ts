// Car: make the app's floating overlays match the settings just saved.
import { NativeModules } from 'react-native';

const native = NativeModules.OverDriveRoadSense;

export const syncRoadSenseOverlay = (): void => native.syncOverlay();
export const syncBlindSpot = (): void => native.syncBlindSpot();
