// Shared: which row of a list is opened over it, and the way to the ones before and after it.
import { useCallback, useEffect, useState } from 'react';
import { useBackKey } from './useBackKey';

export function useOpened<Id extends string | number>({
  first,
  ids,
  hasMore,
  loading,
  loadMore,
  older = 1,
}: {
  /** Opened from the start (a link). */
  first?: Id;
  /** In the order on screen. */
  ids: Id[];
  hasMore: boolean;
  loading: boolean;
  loadMore: () => void;
  /** Where the rows still to load go: after the last one, or before the first. */
  older?: 1 | -1;
}) {
  const [open, setOpen] = useState<Id | null>(first ?? null);
  /** Asked for past the end of the list: opened once the older rows are in. */
  const [wanted, setWanted] = useState(0);
  const show = useCallback((id: Id | null) => {
    setWanted(0);
    setOpen(id);
  }, []);
  const gone = useCallback(
    (id: Id) => setOpen(o => (String(o) === String(id) ? null : o)),
    [],
  );
  useBackKey(open !== null, () => show(null));

  // A link carries the id as text.
  const at =
    open === null ? -1 : ids.findIndex(id => String(id) === String(open));
  const target = wanted ? ids[at + wanted] : undefined;
  useEffect(() => {
    if (!wanted || loading) return;
    if (at >= 0 && target !== undefined) show(target);
    else setWanted(0);
  }, [wanted, loading, at, target, show]);

  /** Opens the row that way; undefined when there is none. */
  const step = (by: 1 | -1) => {
    if (at < 0 || wanted) return undefined;
    const to = ids[at + by];
    if (to !== undefined) return () => show(to);
    if (!hasMore || by !== older) return undefined;
    return () => {
      loadMore();
      setWanted(by);
    };
  };
  return { open, show, gone, at, previous: step(-1), next: step(1) };
}
