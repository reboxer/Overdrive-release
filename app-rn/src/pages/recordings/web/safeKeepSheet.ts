// Browser: a clip's SafeKeep badge and what can be done from it (shared/safekeep-badges.js).
import { recordingsApi, type SafeKeepState } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import { showDialog } from '@components/dialog/dialog';
import type { SafeKeep } from '../useClipSafeKeep';

/** The upload engine's codes, in safekeep.r_*. */
const REASON: Record<string, string> = {
  waiting_wifi: 'waiting_wifi',
  waiting_home_wifi: 'waiting_home_wifi',
  waiting_parked: 'waiting_parked',
  waiting_charging: 'waiting_charging',
  outside_window: 'outside_window',
  manual_only: 'manual_only',
  mobile_cap: 'mobile_cap',
  waiting_lan: 'waiting_lan',
  live_view: 'live_view',
  event_recording: 'event',
  recorder_busy: 'recorder_busy',
  needs_auth: 'needs_auth',
  quota_full: 'quota_full',
  paused_by_user: 'paused',
  offline: 'offline',
  hotspot_is_mobile: 'hotspot',
  waiting_mobile: 'waiting_mobile',
  waiting_driving: 'waiting_driving',
  conditions_not_met: 'conditions',
  conditions_invalid: 'conditions_invalid',
  clock_not_set: 'clock',
  on_only_mode: 'on_only',
  low_12v: 'low_12v',
  parked_time_cap: 'parked_cap',
  too_hot: 'too_hot',
  interactive: 'interactive',
  backoff: 'backoff',
  rate_limited: 'rate_limited',
  dest_needs_auth: 'needs_auth',
  dest_quota_full: 'quota_full',
  dest_unavailable: 'dest_unavailable',
  LOCAL_IO: 'local_io',
  paused: 'paused_generic',
  stopping: 'paused_generic',
  yield: 'yield',
  NETWORK: 'network',
  SESSION_GONE: 'restarting',
  CLOCK_SKEW: 'clock',
  PERMANENT: 'refused',
  CONFLICT: 'conflict',
};
const FAILED: Record<string, string> = {
  NETWORK: 'network',
  SESSION_GONE: 'restarting',
  CLOCK_SKEW: 'clock',
  PERMANENT: 'refused',
  CONFLICT: 'conflict',
};

export function badgeText(s: SafeKeepState): string {
  switch (s.state) {
    case 'saved':
      return `✓ ${tr('safekeep.b_saved')}`;
    case 'uploading':
      return `↑ ${s.progress ?? 0}%`;
    case 'queued':
      return tr('safekeep.b_queued');
    case 'waiting':
      return tr('safekeep.b_waiting');
    case 'failed':
      return `! ${tr('safekeep.b_failed')}`;
    default:
      return tr('safekeep.b_none');
  }
}

function statusText(s: SafeKeepState): string {
  switch (s.state) {
    case 'saved':
      return tr('safekeep.s_saved');
    case 'uploading':
      return tr('safekeep.s_uploading', { p: s.progress ?? 0 });
    case 'queued':
      return tr('safekeep.s_queued');
    case 'waiting':
      return tr(
        REASON[s.reason ?? '']
          ? `safekeep.r_${REASON[s.reason!]}`
          : 'safekeep.s_waiting',
      );
    case 'failed': {
      const why = FAILED[s.errorClass ?? ''];
      return why
        ? tr('safekeep.s_failed', { why: tr(`safekeep.f_${why}`) })
        : tr('safekeep.s_failed_plain');
    }
    default:
      return tr('safekeep.s_none');
  }
}

export async function openSafeKeep(safeKeep: SafeKeep, file: string) {
  const s = safeKeep.states[file] ?? {};
  const link = s.link && /^https?:\/\//i.test(s.link) ? s.link : null;
  const sends = s.state !== 'saved' && s.state !== 'uploading';
  const pick = await showDialog({
    title: file,
    message: statusText(s),
    actions: [
      { id: 'close', label: tr('common.close') },
      ...(link ? [{ id: 'cloud', label: tr('safekeep.open_cloud') }] : []),
      {
        id: 'lock',
        label: tr(s.locked ? 'safekeep.unlock' : 'safekeep.lock'),
      },
      ...(sends && safeKeep.metered
        ? [{ id: 'mobile', label: tr('safekeep.upload_mobile') }]
        : []),
      ...(sends
        ? [{ id: 'upload', label: tr('safekeep.upload_now'), primary: true }]
        : []),
    ],
  });
  if (pick === 'cloud' && link) return openUrl(link);
  if (pick !== 'lock' && pick !== 'upload' && pick !== 'mobile') return;
  const locks = pick === 'lock';
  const undo = safeKeep.expect(
    file,
    locks ? { locked: !s.locked } : { state: 'queued' },
  );
  const r = await (locks
    ? recordingsApi.safeKeepLock(file, !s.locked)
    : recordingsApi.safeKeepUpload(file, pick === 'mobile')
  ).catch(() => ({ success: false, error: '', message: '' }));
  if (!r.success) {
    undo();
    const full = r.error === 'lock_quota' || r.error === 'lock_full';
    // The car's own words come in the app's language; a bare code is not for reading.
    const words = r.message && r.message !== r.error ? r.message : null;
    return showToast(
      full ? tr('safekeep.lock_full') : words ?? tr('safekeep.err_generic'),
      'error',
    );
  }
  showToast(
    tr(
      !locks
        ? 'safekeep.upload_queued'
        : s.locked
        ? 'safekeep.unlocked'
        : 'safekeep.locked_toast',
    ),
    'success',
  );
  setTimeout(() => safeKeep.read().catch(() => undefined), 800);
}
