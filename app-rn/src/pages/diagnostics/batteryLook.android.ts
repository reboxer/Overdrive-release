// Car: the battery health number as the Diagnostics tile and dialog read it: only the car's own answer counts.
import type { BatteryHealth } from '@api/endpoints/performance';

/** The health in percent, or null while there is none. */
export function healthPercent(b: BatteryHealth | null): number | null {
  const soh = b?.displaySoh ?? -1;
  return soh > 0 &&
    soh <= 100 &&
    (b?.displaySource ?? 'unavailable') !== 'unavailable'
    ? soh
    : null;
}
