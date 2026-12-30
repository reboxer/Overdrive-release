// Shared: quality, codec, frame rate and clip length, with what they cost in space.
import React from 'react';
import type { Codec, Tier } from '@api/endpoints/recordingSettings';
import InfoBox from '@components/feedback/InfoBox';
import InfoNote from '@components/feedback/InfoNote';
import { tr } from '@i18n/useT';
import { ChoiceRow } from '@components/rows/controlRows';
import {
  CLIP_NAMES,
  CODEC_NAMES,
  TIER_NAMES,
  estimateOf,
  estimateText,
  type Estimates,
} from './quality';

const TIERS = Object.keys(TIER_NAMES) as Tier[];
const CODECS = Object.keys(CODEC_NAMES) as Codec[];
const FPS = [10, 15, 20, 25, 30].map(v => ({ value: v, label: String(v) }));
const CLIPS = [2, 5, 10];

interface Quality {
  tier: string;
  fps: number;
}

export default function QualityRows({
  words,
  value,
  saved,
  codec,
  clip,
  estimates,
  notes,
  actual,
  requested,
  native = tr('surveillance.native_mosaic_spec'),
  disabled,
  onChange,
  children,
}: {
  /** The page's own names: they say when each one counts. */
  words: { tier: string; tierDesc: string; fps: string; fpsDesc: string };
  value: Quality;
  /** What the car has now, to show what a change makes of it. */
  saved: Quality;
  codec: string;
  clip: number;
  estimates: {
    byFps: Record<string, Estimates> | null;
    any: Estimates | null;
  };
  notes: (string | null)[];
  /** The frame rate the camera really gives, and the one it was asked for. */
  actual: number | null;
  requested: number | null;
  native?: string;
  disabled?: boolean;
  onChange: (
    change:
      | { tier: Tier }
      | { codec: Codec }
      | { fps: number }
      | { clip: number },
  ) => void;
  /** More rows of the page's own, before the clip length. */
  children?: React.ReactNode;
}) {
  const estimate = (q: Quality) =>
    estimateOf(estimates.byFps, estimates.any, q.tier, q.fps);
  const before =
    value.tier === saved.tier && value.fps === saved.fps
      ? null
      : estimate(saved);
  const now = estimateText(estimate(value));
  const fpsText =
    actual == null
      ? null
      : requested
      ? tr('recording.fps_clamp_note', {
          actual: Math.round(actual),
          requested,
        })
      : tr('recording.unit_fps', { n: actual });
  return (
    <>
      <ChoiceRow
        mark="tier"
        name={words.tier}
        desc={[words.tierDesc]}
        options={TIERS.map(v => ({ value: v, label: tr(TIER_NAMES[v]) }))}
        value={value.tier as Tier}
        disabled={disabled}
        onChange={tier => onChange({ tier })}
      />
      <ChoiceRow
        mark="codec"
        name={tr('recording.codec')}
        desc={[tr('recording.codec_desc'), ...notes]}
        options={CODECS.map(v => ({ value: v, label: CODEC_NAMES[v] }))}
        value={codec as Codec}
        disabled={disabled}
        onChange={next => onChange({ codec: next })}
      />
      <ChoiceRow
        mark="fps"
        name={words.fps}
        desc={[words.fpsDesc]}
        options={FPS}
        value={value.fps}
        disabled={disabled}
        onChange={fps => onChange({ fps })}
      />
      {children}
      <ChoiceRow
        last
        mark="clip"
        name={tr('recording.clip_duration')}
        badge={tr('recording.applies_next_rotation')}
        desc={tr('recording.clip_duration_desc')}
        options={CLIPS.map(v => ({ value: v, label: tr(CLIP_NAMES[v]) }))}
        value={clip}
        disabled={disabled}
        onChange={next => onChange({ clip: next })}
      />
      <InfoNote warnIcon text={tr('recording.clip_duration_warning')} />
      <InfoBox
        rows={[
          {
            label: tr('recording.active_estimate'),
            value: before
              ? estimateText(before) + tr('recording.estimate_diff_arrow') + now
              : now,
          },
          {
            label: tr('recording.native_resolution'),
            value: native,
            minor: true,
          },
          ...(fpsText
            ? [
                {
                  label: tr('recording.fps_actual'),
                  value: fpsText,
                  minor: true,
                },
              ]
            : []),
        ]}
      />
    </>
  );
}
