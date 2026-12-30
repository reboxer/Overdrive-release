// Shared: the parking stay that followed each listed trip (trips.js _loadParkingGaps).
import { useMemo } from 'react';
import {
  getParkingSessions,
  type ParkingSession,
} from '@api/endpoints/parking';
import type { Trip } from '@api/endpoints/trip';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { two } from '@lib/values';

const MIN = 60000;
const HOUR = 60 * MIN;

/** By trip id. Silent when parking has nothing or can't be read. */
export function useParkingStays(
  trips: Trip[],
): Map<Trip['id'], ParkingSession> {
  // The first and last moment on the list.
  const from = Math.min(...trips.map(x => x.startTime));
  const to = Math.max(...trips.map(x => x.endTime || x.startTime));
  const { data } = useRead(
    ['parking', 'near', from, to],
    signal =>
      getParkingSessions(
        { from: from - HOUR, to: to + HOUR, limit: 200 },
        signal,
      ),
    { off: !trips.length, keep: true },
  );
  const stays = data?.sessions;
  return useMemo(() => {
    const byTrip = new Map<Trip['id'], ParkingSession>();
    for (const x of trips) {
      if (!x.endTime) continue;
      const end = x.endTime;
      const stay = stays?.find(
        s => s.startedMs >= end - 5 * MIN && s.startedMs <= end + 20 * MIN,
      );
      if (stay) byTrip.set(x.id, stay);
    }
    return byTrip;
  }, [trips, stays]);
}

export function stayDuration(s: ParkingSession): string {
  if (s.open) return tr('parking.now_parked');
  const mins = Math.max(
    0,
    Math.floor(((s.endedMs || Date.now()) - s.startedMs) / MIN),
  );
  const h = Math.floor(mins / 60);
  if (h >= 48) return `${Math.floor(h / 24)} d ${h % 24} h`;
  return h > 0 ? `${h} h ${two(mins % 60)} m` : `${mins} m`;
}
