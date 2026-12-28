// Shared: trips for the chosen period, its totals and the trip settings, a page at a time.
import { useMemo } from 'react';
import {
  getTrips,
  getTripSummary,
  TRIP_PAGE_SIZE,
  type Trip,
  type TripWindow,
} from '@api/endpoints/trip';
import { queries } from '@api/queries';
import { statusOf, usePages } from '@hooks/usePages';
import { useRead } from '@hooks/useRead';
import { useTripConfig } from '@hooks/useTripConfig';
import { uniqueBy } from '@lib/values';

/** The offset counts consumed rows; the cursor wins when the car sends one. */
interface At {
  offset: number;
  cursor: string | null;
}

const NONE: Trip[] = [];
const retry = () => {
  queries.invalidateQueries({ queryKey: ['tripConfig'] });
  return queries.invalidateQueries({ queryKey: ['trips'] });
};

export function useTripList(window: TripWindow) {
  const list = usePages(
    ['trips', 'list', window],
    (at: At | undefined, signal) =>
      getTrips(window, at?.offset ?? 0, at?.cursor ?? null, signal),
    (last, all): At | undefined => {
      const rows = last.trips?.length ?? 0;
      if (!rows || !(last.hasMore ?? rows >= TRIP_PAGE_SIZE)) return undefined;
      return {
        offset: all.reduce((n, p) => n + (p.trips?.length ?? 0), 0),
        cursor: last.nextCursor || null,
      };
    },
  );
  const summary = useRead(['trips', 'summary', window], signal =>
    getTripSummary(window, signal),
  );
  const { config, failed: configFailed } = useTripConfig();
  const { pages } = list;
  // Pages can overlap.
  const trips = useMemo(
    () =>
      pages
        ? uniqueBy(
            pages.flatMap(p => p.trips ?? []),
            x => String(x.id),
          )
        : NONE,
    [pages],
  );
  const error = list.error ?? (summary.data ? null : summary.error);
  // The totals and units come with the rows, or they would jump.
  const ready = !!pages && !!summary.data && (!!config || configFailed);
  return {
    status: statusOf(
      ready,
      list.status === 'loading' || (summary.reading && !summary.data),
      error,
    ),
    trips: ready ? trips : NONE,
    period: summary.data?.period ?? null,
    config,
    configFailed,
    hasMore: ready && list.hasMore,
    loadingMore: list.loadingMore,
    loadMore: list.loadMore,
    error: error?.message ?? '',
    retry,
  };
}

export type TripList = ReturnType<typeof useTripList>;
