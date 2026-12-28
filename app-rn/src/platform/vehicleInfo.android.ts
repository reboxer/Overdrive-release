// Car: the About version details, read in the app like the classic About page (no HTTP round trip).
import { NativeModules } from 'react-native';
import type { VehicleInfo } from '@api/endpoints/about';

const native = NativeModules.OverDriveVehicleInfo;

/** True where readVehicleInfo answers; the browser asks the car API instead. */
export const LOCAL_VEHICLE_INFO = true;

/** Synchronous: only Android system properties, so the page has them on its first frame. */
export function readVehicleInfo(): VehicleInfo {
  return native.read() as VehicleInfo;
}

/** What this build calls itself. */
export const APP: { version: string; build: string } = native.getConstants();

/** The installed release's name. */
export const readVersion = (): Promise<string | null> => native.version();

/** null when the car service doesn't know it. */
export const readVin = (): Promise<{ vin: string; masked: string } | null> =>
  native.vin();
