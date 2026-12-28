// Shared: /api calls for the car's position.
import { apiGet, apiPost } from '@api/client';

export interface CarPosition {
  hasLocation?: boolean;
  lat?: number;
  lng?: number;
  heading?: number;
  lastUpdate?: number;
  isStale?: boolean;
  /** The last one before the car was turned off. */
  isCached?: boolean;
}

export const startGps = () => apiPost('/api/gps/start', {});

export const getCarPosition = () =>
  apiGet<{ gps?: CarPosition; distanceUnit?: string }>('/status');
