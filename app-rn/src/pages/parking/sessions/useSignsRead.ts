// Shared: asks for another read of the garage signs and follows it to its result, also while another
// session or the list is on screen (parking.js requeueSignage / pollSignage).
import { useState } from 'react';
import {
  getParkingSession,
  readSignageAgain,
  type ParkingSession,
} from '@api/endpoints/parking';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';

const EVERY = 3000;
/** Takes seconds to a minute or two: sentry clips come first. */
const GIVE_UP = 180000;

export function useSignsRead(onRead: (session: ParkingSession) => void) {
  const [reading, setReading] = useState<{ id: string; since: number } | null>(
    null,
  );

  useRead(
    ['parking', 'signs', reading?.id, reading?.since],
    async () => {
      if (!reading) return;
      const { session } = await getParkingSession(reading.id);
      const late = Date.now() - reading.since >= GIVE_UP;
      if (session && session.signageState !== 'pending') {
        onRead(session);
        // The opened session has the signs' own cards.
        queries.invalidateQueries({ queryKey: ['parking', 'session'] });
      } else if (!late) return;
      setReading(null);
    },
    { every: EVERY, off: !reading },
  );

  const readAgain = async (id: string) => {
    const ok = await readSignageAgain(id).catch(() => false);
    showToast(
      tr(ok ? 'parking.requeued' : 'parking.requeue_failed'),
      ok ? 'success' : 'error',
    );
    if (ok) setReading({ id, since: Date.now() });
  };

  return { readingId: reading?.id ?? null, readAgain };
}
