// Shared: what every live text starts from.
import type { ProximityStatus } from '@api/endpoints/remoteAccess';
import { finite } from '@lib/values';
import type { Draft } from '../proximityDraft';

export const secs = (ms: number | undefined) => Math.floor((ms || 0) / 1000);

/** With a real minus sign. */
export const signalText = (v: number | null | undefined) =>
  finite(v) ? String(Math.round(v * 10) / 10).replace('-', '−') : '—';

/** Everything a view needs: the status, when it came, the draft, and the time now. */
export interface Live {
  status: ProximityStatus;
  receivedAt: number;
  failures: number;
  draft: Draft;
  viewAddress: string;
  now: number;
}
