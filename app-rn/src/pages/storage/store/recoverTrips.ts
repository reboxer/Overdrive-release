// Shared: gets lost trips back.
import { storageApi as api } from '@api/endpoints/externalStorage';
import { showToast } from '@platform/toast';
import { trOr } from '@lib/storageFormat';
import { get, set, rt } from './state';
import { loadTrips } from './read';

export async function recoverTrips() {
  if (get().recover.running) return;
  set({ recover: { running: true, result: null } });
  const finish = (data: {
    success?: boolean;
    message?: string;
    recovered?: number;
  }) => {
    const msg =
      data.message ||
      (data.success
        ? trOr('trip.recover.done', null, 'Recovery complete.')
        : trOr('trip.recover.failed', null, 'Recovery failed.'));
    set({ recover: { running: false, result: msg } });
    showToast(
      msg,
      data.success ? ((data.recovered ?? 0) > 0 ? 'success' : 'info') : 'error',
    );
    // Recovered telemetry counts against the trip limit.
    if (data.success && (data.recovered ?? 0) > 0) loadTrips().catch(() => {});
  };
  const poll = async (attempt: number) => {
    if (!rt.alive) return set({ recover: { running: false, result: null } });
    // Up to ~10 minutes (200 × 3 s) for a large SD card.
    if (attempt > 200) {
      finish({
        success: false,
        message: trOr(
          'trip.recover.timeout',
          null,
          'Recovery is taking too long. Check the Trips tab shortly.',
        ),
      });
      return;
    }
    try {
      const { data } = await api.recoverStatus();
      if (data?.done) return finish(data);
    } catch {
      // Try again on the next round.
    }
    setTimeout(() => poll(attempt + 1), 3000);
  };
  try {
    const { ok, data } = await api.recover();
    if (!ok || data?.error) {
      finish({
        success: false,
        message:
          data?.message ||
          data?.error ||
          trOr('trip.recover.failed', null, 'Recovery failed.'),
      });
      return;
    }
    // started:false while another run goes: poll that one.
    poll(0);
  } catch {
    finish({
      success: false,
      message: trOr('trip.recover.failed', null, 'Recovery failed.'),
    });
  }
}
