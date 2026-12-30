// Browser: every clip there is, or every one the filters find, read in the largest pages the car gives.
import {
  recordingsApi,
  type Clip,
  type Query,
} from '@api/endpoints/recordings';
import { keyOf } from '@lib/clip';

const BIG_PAGE = 200;

/** `most`: enough once this many are found. Throws when the car can't list them all. */
export async function readAll(query: Query, most = Infinity) {
  const found = new Map<string, Clip>();
  let total = 0;
  for (let page = 1, last = 1; page <= last && found.size < most; page++) {
    const p = await recordingsApi.page({ ...query, page, pageSize: BIG_PAGE });
    // A list still being built is not an empty one.
    if (p.indexUnavailable || p.warming || p.reconciling)
      throw new Error('list not ready');
    if (page > 1 && p.totalCount !== total) throw new Error('list changed');
    total = p.totalCount;
    last = p.totalPages;
    for (const c of p.recordings) found.set(keyOf(c), c);
  }
  return { clips: [...found.values()], total };
}
