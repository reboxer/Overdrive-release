// Shared: the library's counts and the places to filter by.
import { recordingsApi, type Query } from '@api/endpoints/recordings';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';

/** The library's list, counts and places again. */
export const readLibrary = () =>
  queries.invalidateQueries({ queryKey: ['recordings', 'library'] });

/** While the car still builds its index (`busy`) they are asked for again and again. */
export function useLibraryInfo(query: Query, busy: boolean) {
  const every = busy ? 5000 : false;
  const stats = useRead(
    ['recordings', 'library', 'stats'],
    recordingsApi.stats,
    { every },
  );
  const places = useRead(
    ['recordings', 'library', 'places', query],
    signal => recordingsApi.places(query, signal),
    { every, keep: true },
  );
  return {
    /** Undefined until known, null when they can't be read. */
    stats: stats.data ?? (stats.failed ? null : undefined),
    places: places.data ?? undefined,
  };
}
