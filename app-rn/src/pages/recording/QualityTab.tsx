// Shared: the Recording page's Quality tab (video quality, fisheye correction, overlay, cabin audio).
import React from 'react';
import SettingRow from '@components/rows/SettingRow';
import WCard from '@components/cards/WCard';
import { useShallow } from 'zustand/react/shallow';
import QualityRows from '@features/dashcam/QualityRows';
import { FieldChips, FisheyeCard } from '@features/dashcam/cards';
import { recording } from './store/recording';
import { useRecording, WIDTHS } from './store/state';
import { tr } from '@i18n/useT';
import { useUiMode } from '@hooks/uiMode';
import { ChoiceRow, SwitchRow } from '@components/rows/controlRows';
import { MicIcon, PenLineIcon, VideoIcon } from '@components/icons/lucide';

/** What the overlay of one kind of recording shows. */
export function OverlayFields({ flow }: { flow: string }) {
  const { catalog, fields, fieldBusy } = useRecording(s => s.telemetry);
  if (!catalog) return null;
  return (
    <FieldChips
      catalog={catalog}
      selected={fields[flow] || []}
      busy={fieldBusy
        .filter(k => k.startsWith(`${flow}:`))
        .map(k => k.slice(flow.length + 1))}
      onToggle={(key, on) => recording.toggleField(flow, key, on)}
    />
  );
}

export default function QualityTab() {
  const s = useRecording(
    useShallow(st => ({
      config: st.config,
      saved: st.saved,
      codecNote: st.codecNote,
      runtimeNote: st.runtimeNote,
      showRectify: st.showRectify,
      showDl5: st.showDl5,
      dl5Strength: st.dl5Strength,
      telemetry: st.telemetry,
      audio: st.audio,
      audioHold: st.audioHold,
      engineNow: st.engineNow,
    })),
  );
  const onePage = useUiMode(u => u.newInterface);
  const c = s.config;
  const { active, why } = s.engineNow;
  const saved = s.saved ?? c;
  const native =
    c.nativeResolution &&
    c.nativeResolution !== '2560×1920 mosaic · 4 × 1280×960 cameras'
      ? c.nativeResolution
      : tr('surveillance.native_mosaic_spec');
  const tel = s.telemetry;
  return (
    <>
      <WCard icon={VideoIcon} title={tr('recording.video_quality_title')}>
        <QualityRows
          words={{
            tier: tr('recording.recording_quality'),
            tierDesc: tr('recording.recording_quality_desc'),
            fps: tr('recording.camera_fps'),
            fpsDesc: tr('recording.camera_fps_desc'),
          }}
          value={{ tier: c.recordingQuality, fps: c.cameraFps }}
          saved={{ tier: saved.recordingQuality, fps: saved.cameraFps }}
          codec={c.recordingCodec}
          clip={c.segmentDurationMinutes}
          estimates={{
            byFps: c.qualityOptionsByFps,
            any: c.recordingQualityOptions,
          }}
          notes={[s.codecNote, s.runtimeNote]}
          actual={c.cameraFpsActual}
          requested={c.cameraFpsRequested}
          native={native}
          onChange={recording.setQuality}
        >
          <ChoiceRow
            name={tr('recording.driving_resolution')}
            desc={tr('recording.driving_resolution_desc')}
            options={WIDTHS.map(value => ({
              value,
              label: value
                ? `${value}×${(value * 3) / 4}`
                : tr('recording.driving_resolution_native'),
            }))}
            value={c.outputWidth}
            onChange={width => recording.setQuality({ width })}
          />
          <ChoiceRow
            name={tr('recording.recording_engine')}
            desc={[
              tr('recording.recording_engine_desc'),
              !!active &&
                tr('recording.recording_engine_in_use', {
                  engine: active.toUpperCase(),
                }) +
                  // Why the CPU was picked but isn't used.
                  (why &&
                  active.toUpperCase() === 'GPU' &&
                  c.recordingEngine === 'cpu'
                    ? ` (${why})`
                    : ''),
            ]}
            options={[
              { value: 'gpu', label: 'GPU' },
              { value: 'cpu', label: 'CPU' },
            ]}
            value={c.recordingEngine ?? ''}
            onChange={engine =>
              recording.setQuality({ engine: engine as 'gpu' | 'cpu' })
            }
          />
        </QualityRows>
      </WCard>

      {s.showRectify && (
        <FisheyeCard
          value={c.rectifyStrength}
          onChange={recording.setRectify}
        />
      )}
      {s.showDl5 && (
        <FisheyeCard
          plain
          badge="DiLink 5 · Tang"
          value={s.dl5Strength}
          onChange={recording.setDl5}
        />
      )}

      <WCard icon={PenLineIcon} title={tr('recording.telemetry_overlay_title')}>
        <SwitchRow
          name={tr('recording.telemetry_show_label')}
          desc={tr('recording.telemetry_show_desc')}
          last={!tel.enabled}
          value={tel.enabled}
          disabled={tel.busy}
          onChange={v => recording.toggleTelemetry(v)}
        />
        {tel.enabled && tel.catalog && (
          <SettingRow
            name={tr('recording.telemetry_fields_label')}
            desc={tr('recording.telemetry_fields_desc')}
            last
          >
            <OverlayFields flow="accOn" />
          </SettingRow>
        )}
      </WCard>

      <WCard icon={MicIcon} title={tr('recording.audio_title')}>
        {!onePage && (
          <SwitchRow
            name={tr('recording.audio_label')}
            desc={tr('recording.audio_desc')}
            value={s.audio.enabled}
            disabled={s.audio.busy}
            onChange={v => recording.toggleAudio(v)}
          />
        )}
        <SwitchRow
          last
          name={tr('recording.audio_hold_label')}
          desc={tr('recording.audio_hold_desc')}
          value={!!s.audioHold.on}
          disabled={s.audioHold.busy || s.audioHold.on === null}
          onChange={recording.toggleAudioHold}
        />
      </WCard>
    </>
  );
}
