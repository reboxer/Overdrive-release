// Browser: the clip being recorded, counting on each second between two answers of the car.
import { useShallow } from 'zustand/react/shallow';
import { useNow } from '@hooks/useNow';
import { tr } from '@i18n/useT';
import { finite } from '@lib/values';
import { clockAt } from '@lib/clip';
import { useDash } from './dashStore';

/** Without a newer answer the count is no longer worth showing. */
const STALE_MS = 15000;
const MODES: Record<string, string> = {
  CONTINUOUS: 'recording.mode_continuous_name',
  DRIVE_MODE: 'recording.mode_drive_name',
  PROXIMITY_GUARD: 'recording.mode_proximity_name',
  SURVEILLANCE: 'status.sentry',
};
const say = (key: string, args: Record<string, unknown> = {}) =>
  tr(`dashboard.rec_${key}`, args);

export function useClip(): { ms: number; text: string } | null {
  const { recording, at } = useDash(
    useShallow(s => ({
      recording: s.status?.recordingStatus,
      at: s.statusAt,
    })),
  );
  const clip = recording?.isRecording ? recording.clip : null;
  const counting = finite(clip?.elapsedMs);
  // Drawn again every second; the age is counted on the clock `at` comes from.
  useNow(counting);
  if (!clip || !finite(clip.elapsedMs)) return null;
  const age = Math.max(0, performance.now() - at);
  if (age > STALE_MS) return null;
  const elapsed = Math.max(0, clip.elapsedMs) + age;
  const total = Number(clip.durationMs) || 0;
  const rotates =
    total > 0 && (clip.kind === 'CONTINUOUS' || clip.kind === 'DRIVE_MODE');
  const ms = rotates ? Math.min(elapsed, total) : elapsed;
  const next = () =>
    clip.rotationPending || elapsed >= total
      ? say('next_pending')
      : say('next_in', {
          time: clockAt(Math.ceil((total - elapsed) / 1000) * 1000),
        });
  const parts = [
    ...(rotates
      ? [
          say('clip_progress', { elapsed: clockAt(ms), total: clockAt(total) }),
          next(),
        ]
      : [say('clip_elapsed', { elapsed: clockAt(ms) })]),
    clip.kind && MODES[clip.kind] && tr(MODES[clip.kind]),
    say(clip.layout === 'dashcam' ? 'layout_dashcam' : 'layout_grid'),
    say(clip.audio ? 'audio_on' : 'audio_off'),
  ];
  return { ms, text: parts.filter(Boolean).join(' · ') };
}
