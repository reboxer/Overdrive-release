// Shared: the trip under way, read every 5 seconds while the page shows, and the moment it ends.
import { useEffect, useRef, useState } from 'react';
import { getLiveTrip } from '@api/endpoints/trip';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';

/** The car writes the finished trip a moment after it ends. */
const WRITTEN_MS = 8000;

export function useLiveTrip() {
  const { data } = useRead(['liveTrip'], getLiveTrip, { every: 5000 });
  const driving = !!data;
  /** Over, but not in the list yet. */
  const [ended, setEnded] = useState(false);
  const drove = useRef(false);
  useEffect(() => {
    if (driving === drove.current) return;
    drove.current = driving;
    setEnded(!driving);
    if (driving) return;
    const timer = setTimeout(async () => {
      await queries.invalidateQueries({ queryKey: ['trips'] });
      setEnded(false);
    }, WRITTEN_MS);
    return () => clearTimeout(timer);
  }, [driving]);
  return { trip: data, ended };
}

export type Live = ReturnType<typeof useLiveTrip>;
