// Shared: everything the live texts are worked out from; null until the car answered.
import { useShallow } from 'zustand/react/shallow';
import { useNow } from '@hooks/useNow';
import { effective } from './proximityDraft';
import { useProximity } from './proximityStore';
import type { Live } from './view/common';

/** tick: again every second, for texts that hold an age. */
export function useProximityLive(tick = false): Live | null {
  const { status, draft, receivedAt, failures, viewAddress } = useProximity(
    useShallow(s => ({
      status: s.status,
      draft: s.draft,
      receivedAt: s.receivedAt,
      failures: s.failures,
      viewAddress: s.viewAddress,
    })),
  );
  const running = useProximity(
    s => s.stream !== 'off' && s.stream !== 'paused',
  );
  const now = useNow(tick && running);
  if (!status || !draft) return null;
  return {
    status,
    draft: effective(draft, status),
    receivedAt,
    failures,
    viewAddress,
    now: tick ? Math.max(now, receivedAt) : receivedAt,
  };
}
