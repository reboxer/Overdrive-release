// Shared: video quality as the Recording and Surveillance pages word it: the choices, the size
// estimates and what the car says about its codecs.
import type {
  Codec,
  CodecAvailability,
  QualityReply,
  Tier,
  TierEstimate,
} from '@api/endpoints/recordingSettings';
import { tr } from '@i18n/useT';

export const TIER_NAMES: Record<Tier, string> = {
  ECONOMY: 'recording.tier_economy',
  STANDARD: 'recording.tier_standard',
  HIGH: 'recording.tier_high',
  PREMIUM: 'recording.tier_premium',
  MAX: 'recording.tier_max',
};
export const CLIP_NAMES: Record<number, string> = {
  2: 'recording.clip_2min',
  5: 'recording.clip_5min',
  10: 'recording.clip_10min',
};
/** Codec names are the same in every language, so these are labels, not keys. */
export const CODEC_NAMES: Record<Codec, string> = {
  H264: 'H.264',
  H265: 'H.265',
};

/** A clip length the car knows; anything else is two minutes. */
export const clipMinutes = (v: unknown) =>
  v === 2 || v === 5 || v === 10 ? v : 2;

export type Estimates = Record<string, TierEstimate>;

/** The tier's estimate for a frame rate, from the car's table. */
export const estimateOf = (
  byFps: Record<string, Estimates> | null,
  any: Estimates | null,
  tier: string,
  fps: number,
): TierEstimate | null => (byFps?.[String(fps)] ?? any ?? {})[tier] ?? null;

export function estimateText(est: TierEstimate | null): string {
  if (!est) return '—';
  const parts = [tr('recording.unit_mbps', { n: est.bitrateMbps ?? '—' })];
  if (est.mbPer2Min != null)
    parts.push(tr('recording.unit_mb_per_2min', { n: est.mbPer2Min }));
  if (est.qualityEquivalent) parts.push(est.qualityEquivalent);
  return parts.join(' · ');
}

export const strengthText = (v: number) =>
  v === 0 ? tr('recording.rectify_off') : `${v}%`;

/** What the encoder is doing now. */
function runtimeText(runtime: QualityReply['recordingCodecRuntime']) {
  const codec = runtime?.codec;
  if (codec !== 'H264' && codec !== 'H265') return null;
  return codec === 'H264' && runtime?.hevcFallback
    ? tr('recording.codec_runtime_fallback')
    : `${tr('recording.codec_runtime_output')} ${CODEC_NAMES[codec]}`;
}

const canText = (v: unknown) =>
  v === true
    ? tr('recording.codec_capability_advertised')
    : v === false
    ? tr('recording.codec_capability_missing')
    : tr('recording.codec_capability_unknown');

/** The two lines under the codec choice. */
export function codecNotes(
  can: CodecAvailability | null | undefined,
  runtime: QualityReply['recordingCodecRuntime'],
): { codecNote: string | null; runtimeNote: string | null } {
  const runtimeNote = runtimeText(runtime);
  if (typeof can?.H264 !== 'boolean' && typeof can?.H265 !== 'boolean')
    return { codecNote: null, runtimeNote };
  const scope =
    can.stale === true
      ? tr('recording.codec_capability_stale')
      : tr('recording.codec_capability_scope');
  return {
    codecNote: `${scope} H.264: ${canText(can.H264)}; H.265: ${canText(
      can.H265,
    )}`,
    runtimeNote,
  };
}
