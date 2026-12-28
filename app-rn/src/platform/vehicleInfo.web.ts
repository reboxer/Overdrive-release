// Browser: no local source; useVehicleInfo asks the car API.
import type { VehicleInfo } from '@api/endpoints/about';

export const LOCAL_VEHICLE_INFO = false;

export function readVehicleInfo(): VehicleInfo {
  throw new Error('No local vehicle info in the browser');
}
