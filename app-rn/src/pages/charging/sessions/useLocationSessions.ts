// Shared: every session of the period at one tariff's place. The place is worked out here, so all of the
// period's sessions are read, not only the listed pages.
import { useMemo } from 'react';
import { useRead } from '@hooks/useRead';
import {
  getChargingSessions,
  type ChargingSession,
  type Tariff,
} from '@api/endpoints/charging';
import type { Period } from '@components/calendar/period';
import { ownerOf } from '../settings/tariffMatch';

const PAGE = 200;
const MAX_PAGES = 50;

/**
 * Null while they load, or without a tariff. `listed` is the page's own newest rows, which are fresher.
 */
export function useLocationSessions(
  period: Period,
  tariffId: Tariff['id'] | null,
  tariffs: Tariff[],
  listed: ChargingSession[],
): { sessions: ChargingSession[] | null; failed: boolean } {
  const { data: all, failed } = useRead(
    ['charging', 'all', period],
    async signal => {
      const rows: ChargingSession[] = [];
      for (let n = 0; n < MAX_PAGES; n++) {
        const page = await getChargingSessions(
          period,
          rows.length,
          PAGE,
          signal,
        );
        rows.push(...page);
        if (page.length < PAGE) break;
      }
      return rows;
    },
    { off: tariffId === null },
  );

  const sessions = useMemo(() => {
    if (tariffId === null || !all) return null;
    const rows = new Map(all.map(s => [String(s.id), s]));
    listed.forEach(s => rows.set(String(s.id), s));
    return [...rows.values()].filter(s => ownerOf(s, tariffs) === tariffId);
  }, [tariffId, all, listed, tariffs]);
  return { sessions, failed: failed && !all };
}
