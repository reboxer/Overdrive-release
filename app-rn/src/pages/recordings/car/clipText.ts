// Car: how the classic library words a clip (RecordingUiText).
import type { ActorKind, Clip } from '@api/endpoints/recordings';
import { numberFormat } from '@i18n/formats';
import { tr } from '@i18n/useT';
import { actorsOf } from '@lib/clip';
import type { KeptState } from '../events';

export function headline(c: Clip): string {
  const actors = actorsOf(c);
  if (actors.length > 1) return tr('recordings.recording_headline_activity');
  if (actors.length === 1) {
    const { kind, count } = actors[0];
    return tr(`recordings.recording_headline_${kind}`, { count });
  }
  if (c.type === 'sentry' || c.type === 'proximity')
    return tr('recordings.recording_headline_motion');
  if (c.type === 'oemDashcam')
    return tr('recordings.recording_headline_forward_camera');
  if (c.type === 'replay') return tr('recordings.recording_headline_replay');
  return tr('recordings.recording_headline_dashcam');
}

/** "1 person · 2 vehicles", or '' when nobody was seen. */
export const actorText = (c: Clip) =>
  actorsOf(c)
    .map(a => tr(`recordings.recording_actor_${a.kind}`, { count: a.count }))
    .join(' · ');

const DISTANCE: Record<string, string> = {
  VERY_CLOSE: 'recordings.recording_distance_very_close',
  CLOSE: 'recordings.recording_distance_close',
  MID: 'recordings.recording_distance_mid',
  FAR: 'recordings.recording_distance_far',
};
export const distanceText = (c: Clip) => {
  const name = DISTANCE[c.peakProximity?.toUpperCase() ?? ''];
  return name ? tr(name) : '';
};

export const typeText = (c: Clip) =>
  tr(
    {
      normal: 'recordings.type_normal',
      sentry: 'recordings.type_event',
      proximity: 'recordings.type_proximity',
      oemDashcam: 'recordings.type_oem',
      replay: 'recordings.type_replay',
    }[c.type] ?? 'recordings.type_normal',
  );

/** Only Alert and Critical are worth a badge. */
export const severityOf = (c: Clip): 'ALERT' | 'CRITICAL' | null => {
  const s = c.peakSeverity?.toUpperCase();
  return s === 'ALERT' || s === 'CRITICAL' ? s : null;
};
export const severityText = (s: 'ALERT' | 'CRITICAL') =>
  tr(s === 'ALERT' ? 'recordings.chip_alert' : 'recordings.chip_critical');

type Where = 'sd' | 'usb' | 'internal' | null;
export const storageOf = (c: Clip): Where =>
  c.storage === 'SD_CARD'
    ? 'sd'
    : c.storage === 'USB'
    ? 'usb'
    : c.storage === 'INTERNAL'
    ? 'internal'
    : null;

export const placeOf = (c: Clip) => c.place?.medium || c.place?.short || '';

const TONES = {
  saved: 'success',
  uploading: 'info',
  queued: 'warning',
  waiting: 'warning',
  failed: 'danger',
} as const as Record<string, 'success' | 'info' | 'warning' | 'danger'>;

/** The badge on a clip's picture: its words, and whether it is locked. Null: nothing to say. */
export function safeKeepBadge(s?: KeptState): {
  text: string;
  locked: boolean;
  tone: 'success' | 'info' | 'warning' | 'danger' | null;
} | null {
  if (!s) return null;
  if (s.partly)
    return {
      text: tr('recordings.recording_safekeep_partly'),
      locked: true,
      tone: 'warning',
    };
  const locked = s.locked === true;
  const word = {
    uploading: () =>
      numberFormat({ style: 'percent' }).format((s.progress ?? 0) / 100),
    queued: () => tr('recordings.recording_safekeep_queued'),
    waiting: () => tr('recordings.recording_safekeep_waiting'),
    failed: () => tr('recordings.recording_safekeep_failed'),
    // Saved is the cloud alone, unless it is locked.
    saved: () => (locked ? tr('recordings.recording_safekeep_saved') : ''),
  }[s.state ?? ''];
  if (!word && !locked) return null;
  return {
    text:
      word?.() || (locked ? tr('recordings.recording_safekeep_locked') : ''),
    locked,
    tone: TONES[s.state ?? ''] ?? null,
  };
}

export const ACTOR_ICON = {
  person: 'person',
  vehicle: 'directions_car',
  bike: 'pedal_bike',
  animal: 'pets',
} as const satisfies Record<ActorKind, string>;
