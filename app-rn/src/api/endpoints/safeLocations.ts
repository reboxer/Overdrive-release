// Shared: /api calls for the Safe Locations other pages use by name.
import { apiChange, apiGet } from '@api/client';

const API = '/api/surveillance/safe-locations';

interface Zone {
  name: string;
  lat: number;
  lng: number;
  radiusM: number;
}

export interface Zones {
  names: string[];
  /** Where the car is, when it knows. */
  here?: { lat: number; lng: number };
}

export async function getZones(): Promise<Zones> {
  const r = await apiGet<{
    zones?: { name: string }[];
    lat?: number;
    lng?: number;
  }>(API);
  return {
    names: (r?.zones ?? []).map(z => z.name),
    here:
      r?.lat !== undefined && r.lng !== undefined
        ? { lat: r.lat, lng: r.lng }
        : undefined,
  };
}

/** Resolves its name as stored; rejects with the car's words, or none. */
export async function createZone(zone: Zone): Promise<string> {
  const r = await apiChange<{ zone: Zone }>('POST', API, zone);
  if (!r.success || !r.zone) throw new Error(r.error ?? '');
  return r.zone.name;
}
