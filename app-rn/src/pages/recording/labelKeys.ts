// Shared: i18n keys (web/i18n/en.json) for the Recording page's setting values.
import type { RecMode } from '@api/endpoints/recordingSettings';

export const MODE_NAMES: Record<RecMode, string> = {
  NONE: 'recording.mode_none_name',
  CONTINUOUS: 'recording.mode_continuous_name',
  DRIVE_MODE: 'recording.mode_drive_name',
  PROXIMITY_GUARD: 'recording.mode_proximity_name',
};

export const MODE_DESCS: Record<RecMode, string> = {
  NONE: 'recording.mode_none_desc',
  CONTINUOUS: 'recording.mode_continuous_desc',
  DRIVE_MODE: 'recording.mode_drive_desc',
  PROXIMITY_GUARD: 'recording.mode_proximity_desc',
};

/** The Recording Status card (updateFromStatus). */
export const REC_STATUS = {
  idle: { badge: 'recording.status_idle', state: 'common.idle' },
  recording: {
    badge: 'recording.status_recording',
    state: 'recording.state_recording',
  },
  armed: { badge: 'recording.status_armed', state: 'recording.state_armed' },
  problem: {
    badge: 'recording.status_problem',
    state: 'recording.state_problem',
  },
} as const;
