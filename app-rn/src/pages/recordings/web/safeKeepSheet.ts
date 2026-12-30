// Browser: a clip's SafeKeep badge and what can be done from it (shared/safekeep-badges.js).
import {
  recordingsApi,
  type Clip,
  type SafeKeepState,
} from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import { showDialog } from '@components/dialog/dialog';
import { isEvent, keptState, videosOf, type KeptState } from '../events';
import { expectAll, lockEvent, type Answer } from '../lockEvent';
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
  mobile_repair: 'mobile_repair',
  waiting_lan: 'waiting_lan',
  auth_retry: 'auth_retry',
  dest_auth_retry: 'auth_retry',
  connection_refused: 'connection_refused',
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

export function badgeText(s: KeptState): string {
  if (s.partly) return tr('safekeep.badge_partly');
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

/** Which video of a partly locked event is kept. */
export const partlyText = (clip: Clip, { states }: SafeKeep) =>
  tr(
    states[clip.filename]?.locked
      ? 'safekeep.partly_360'
      : 'safekeep.partly_front',
  );

const LOST: Answer = { success: false };
const isFull = (r: Answer) =>
  r.error === 'lock_quota' || r.error === 'lock_full';

/** The car's own words come in the app's language; a bare code is not for reading. */
export const errorText = (r: Answer) =>
  isFull(r)
    ? tr('safekeep.lock_full')
    : r.error === 'no_destination'
    ? tr('safekeep.no_storage')
    : r.message && r.message !== r.error
    ? r.message
    : tr('safekeep.err_generic');

const again = (safeKeep: SafeKeep) => setTimeout(() => safeKeep.read(), 800);
async function lockOne(safeKeep: SafeKeep, clip: Clip, locked: boolean) {
  const undo = safeKeep.expect(clip.filename, { locked });
  const r = await recordingsApi
    .safeKeepLock(clip.filename, locked)
    .catch(() => LOST);
  if (!r.success) {
    undo();
    return showToast(errorText(r), 'error');
  }
  showToast(
    tr(locked ? 'safekeep.locked_toast' : 'safekeep.unlocked'),
    'success',
  );
  again(safeKeep);
}

async function upload(safeKeep: SafeKeep, clips: Clip[], mobileOk: boolean) {
  const undo = expectAll(safeKeep, clips, { state: 'queued' });
  const all = await Promise.all(
    clips.map(v =>
      recordingsApi.safeKeepUpload(v.filename, mobileOk).catch(() => LOST),
    ),
  );
  const bad = all.find(r => !r.success);
  if (bad) {
    undo();
    showToast(errorText(bad), 'error');
  } else showToast(tr('safekeep.upload_queued'), 'success');
  again(safeKeep);
}

export async function openSafeKeep(
  safeKeep: SafeKeep,
  clip: Clip,
  advanced: boolean,
) {
  const { states } = safeKeep;
  const s: KeptState = keptState(clip, states) ?? {};
  const event = isEvent(clip);
  const videos = videosOf(clip);
  const link = s.link && /^https?:\/\//i.test(s.link) ? s.link : null;
  const toSend = videos.filter(
    v => !['saved', 'uploading'].includes(states[v.filename]?.state ?? ''),
  );
  const lines = videos.map((v, i) => {
    const one = states[v.filename] ?? {};
    return [
      tr(i ? 'safekeep.line_front' : 'safekeep.line_360'),
      badgeText(one),
      ...(s.locked || s.partly
        ? [tr(one.locked ? 'safekeep.is_locked' : 'safekeep.not_locked')]
        : []),
    ].join(' · ');
  });
  // The summary is of the video that sets the state, or its numbers would differ from that line's.
  const status = statusText(s.own ?? s);
  const which = event ? '_event' : '';
  const pick = await showDialog({
    title: event && !advanced ? tr('safekeep.page_title') : clip.filename,
    message: event ? [...lines, '', status].join('\n') : status,
    actions: [
      { id: 'close', label: tr('common.close') },
      ...(link ? [{ id: 'cloud', label: tr('safekeep.open_cloud') }] : []),
      ...(s.locked || s.partly
        ? [{ id: 'unlock', label: tr(`safekeep.unlock${which}`) }]
        : []),
      ...(s.partly
        ? [
            {
              id: 'lock',
              label: tr(
                states[clip.filename]?.locked
                  ? 'safekeep.lock_front_too'
                  : 'safekeep.lock_360_too',
              ),
            },
          ]
        : s.locked
        ? []
        : [{ id: 'lock', label: tr(`safekeep.lock${which}`) }]),
      ...(toSend.length && safeKeep.metered
        ? [{ id: 'mobile', label: tr('safekeep.upload_mobile') }]
        : []),
      ...(toSend.length
        ? [{ id: 'upload', label: tr('safekeep.upload_now'), primary: true }]
        : []),
    ],
  });
  if (pick === 'cloud' && link) return openUrl(link);
  if (pick === 'lock' || pick === 'unlock') {
    const locked = pick === 'lock';
    return event
      ? lockEvent(safeKeep, clip, locked, advanced, {
          failed: r => showToast(errorText(r), 'error'),
          lockOne: () => lockOne(safeKeep, clip, true),
        })
      : lockOne(safeKeep, clip, locked);
  }
  if (pick === 'upload' || pick === 'mobile')
    await upload(safeKeep, toSend, pick === 'mobile');
}
