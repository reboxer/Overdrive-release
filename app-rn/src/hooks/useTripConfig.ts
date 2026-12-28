// Shared: the trip settings (units, rate, currency, tank), which Trips and Charging both show.
import {
  getTripConfig,
  type TripConfig,
  type TripConfigReply,
} from '@api/endpoints/trip';
import { queries } from '@api/queries';
import { useRead } from './useRead';

const KEY = ['tripConfig'];

export function useTripConfig() {
  const { data, failed } = useRead(KEY, getTripConfig);
  /** Undefined until the car's settings were really read. */
  const config = data?.config;
  return { config, failed: !config && (failed || !!data) };
}

/** After a setting was saved: the new value, without reading it again. */
export const patchTripConfig = (change: Partial<TripConfig>) =>
  queries.setQueryData<TripConfigReply>(
    KEY,
    r => r && { ...r, config: { ...r.config, ...change } },
  );
