// Shared: asks for another read of the garage signs and follows it to its result, also while another
// session or the list is on screen (parking.js requeueSignage / pollSignage).
import { useCallback, useEffect, useState } from 'react';
import {
  getParkingSession,
  readSignageAgain,
  type ParkingSession,
} from '@api/endpoints/parking';
import { queries } from '@api/queries';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';

const EVERY = 3000;
/** Takes seconds to a minute or two: sentry clips come first. */
const GIVE_UP = 180000;

export function useSignsRead(onRead: (session: ParkingSession) => void) {
  const [reading, setReading] = useState<{ id: string; since: number } | null>(
    null,
  );

  useEffect(() => {
    if (!reading) return;
    let timer: ReturnType<typeof setTimeout>;
    let live = true;
    const late = () => Date.now() - reading.since >= GIVE_UP;
    const poll = async () => {
      const session = await getParkingSession(reading.id)
        .then(d => d.session)
        .catch(() => null);
      if (!live) return;
      if (session?.signageState !== 'pending' && session) {
        onRead(session);
        // The opened session has the signs' own cards.
        queries.invalidateQueries({ queryKey: ['parking', 'session'] });
      } else if (!late()) {
        timer = setTimeout(poll, EVERY);
        return;
      }
      setReading(null);
    };
    timer = setTimeout(poll, EVERY);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [reading, onRead]);

  const readAgain = useCallback(async (id: string) => {
    const ok = await readSignageAgain(id).catch(() => false);
    showToast(
      tr(ok ? 'parking.requeued' : 'parking.requeue_failed'),
      ok ? 'success' : 'error',
    );
    if (ok) setReading({ id, since: Date.now() });
  }, []);

  return { readingId: reading?.id ?? null, readAgain };
}
