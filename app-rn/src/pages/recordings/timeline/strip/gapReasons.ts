// Why nothing was recorded, as a text key: deleted clips say it first, then the recorder's journal, sentry, a drive.
import type { TimelineData } from '@api/endpoints/timeline';
import type { Interval } from './intervals';
import { lowerBound } from './physics';

const DELETED: Record<string, string> = {
  user: 'deleted',
  retention: 'overwritten',
  free_space: 'overwritten',
  relief: 'overwritten',
  removed: 'removed',
};
const REASONS = [
  'user_off',
  'acc_on',
  'owner_returned',
  'schedule_end',
  'safe_zone',
  'lease_revoked',
  'pipeline_down',
  'soc_cutoff',
  'lv_low',
  'daemon_stop',
  'storage_unavailable',
  'storage_full',
];
const SENTRY = [
  'surveillance_off',
  'vehicle_on_only',
  'suppressed_safe_zone',
  'suppressed_schedule',
  'pipeline_down',
  'lock_wait',
];
/** What stands for a journal entry whose reason is not one of these. */
const BY_KIND: Record<string, string> = {
  daemon: 'daemon_stop',
  storage: 'storage_unavailable',
  surveillance: 'user_off',
};
/** A source explains a gap only when it covers this much of it. */
const SHARE = 0.5;

interface Entry {
  start: number;
  end?: number | null;
  reason?: string | null;
  kind?: string | null;
  sentry?: string | null;
}

const reasonOf: ((x: Entry) => string)[] = [
  x => `tlview.reason.${DELETED[x.reason ?? ''] ?? 'removed'}`,
  x =>
    `tlview.reason.${
      REASONS.includes(x.reason ?? '')
        ? x.reason
        : BY_KIND[x.kind ?? ''] ?? 'unknown'
    }`,
  x => `tlview.sentry.${x.sentry}`,
  () => 'tlview.reason.driving',
];

export function gapReasons(
  gaps: Interval[],
  d: TimelineData,
  now: number,
): (string | null)[] {
  const ends = gaps.map(g => g[1]);
  const sources: Entry[][] = [
    d.reaped,
    d.states,
    d.sessions.filter(s => SENTRY.includes(s.sentry ?? '')),
    d.trips,
  ];
  const found = sources.map(list => {
    const best = gaps.map(() => ({
      most: 0,
      total: 0,
      by: null as Entry | null,
    }));
    for (const x of list) {
      const end = x.end ?? now;
      if (!(end > x.start)) continue;
      for (
        let g = lowerBound(ends, ends.length, x.start + 1e-9);
        g < gaps.length && gaps[g][0] < end;
        g++
      ) {
        const shared =
          Math.min(end, gaps[g][1]) - Math.max(x.start, gaps[g][0]);
        if (shared <= 0) continue;
        best[g].total += shared;
        if (shared > best[g].most)
          Object.assign(best[g], { most: shared, by: x });
      }
    }
    return best;
  });
  return gaps.map(([s, e], g) => {
    const i = found.findIndex(
      f => f[g].by !== null && f[g].total >= (e - s) * SHARE,
    );
    return i < 0 ? null : reasonOf[i](found[i][g].by!);
  });
}
