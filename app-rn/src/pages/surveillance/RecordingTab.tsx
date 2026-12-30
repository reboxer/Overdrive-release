// Shared: the Surveillance page's Recording tab (surveillance.html data-tab="recording"): parked
// clip buffers, quality, codec, frame rate and clip length (Apply), layout, telemetry overlay,
// status indicator and fisheye strength, and the storage link.
import { secs } from './detection/parts';
import Unsaved from '@components/feedback/Unsaved';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import LinkCard from '@components/cards/LinkCard';
import SettingRow from '@components/rows/SettingRow';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { ICONS } from '@features/dashcam/recordingIcons';
import { tr } from '@i18n/useT';
import QualityRows from '@features/dashcam/QualityRows';
import { FieldChips, FisheyeCard, LayoutCard } from '@features/dashcam/cards';
import { clipMinutes } from '@features/dashcam/quality';
import { SliderRow, SwitchRow } from '@components/rows/controlRows';
import { type Config } from './survCore';
import { saveLayout, survRec, useSurvRec } from './survRecording';
import { useSurv } from './survStore';
import { EyeIcon } from '@components/icons/lucide';

function Timeline({ pre, post }: { pre: number; post: number }) {
  const t = usePageColors();
  const label = (color: string) => [
    styles.tlLabel,
    { color, fontSize: sizes.fs.caption },
  ];
  return (
    <View style={styles.tlWrap}>
      <View style={styles.timeline}>
        <View
          style={[
            styles.seg,
            { flex: pre / 10, backgroundColor: t.tertiarySoft },
          ]}
        >
          <Text style={label(t.tertiary)}>
            {tr('surveillance.timeline_pre')}
          </Text>
        </View>
        <View
          style={[styles.seg, styles.event, { backgroundColor: t.primary }]}
        >
          <Text style={label(t.onPrimary)}>
            {tr('surveillance.timeline_event')}
          </Text>
        </View>
        <View
          style={[
            styles.seg,
            { flex: post / 20, backgroundColor: t.warningSoft },
          ]}
        >
          <Text style={label(t.warning)}>
            {tr('surveillance.timeline_post')}
          </Text>
        </View>
      </View>
      <View style={styles.tlLabels}>
        <Text style={label(t.onSurfaceVariant)}>
          {tr('surveillance.before_seconds', { n: pre })}
        </Text>
        <Text style={label(t.onSurfaceVariant)}>
          {tr('surveillance.timeline_motion_detected')}
        </Text>
        <Text style={label(t.onSurfaceVariant)}>
          {tr('surveillance.after_seconds', { n: post })}
        </Text>
      </View>
    </View>
  );
}

const qualityOf = (c: Config) => ({
  tier: c.surveillanceQuality,
  fps: Number(c.surveillanceCameraFps) || 15,
});

export function SettingsCard() {
  const { c, saved, dirty, hydrated } = useSurv(
    useShallow(s => ({
      c: s.config,
      saved: s.saved,
      dirty: s.dirty.recording,
      hydrated: s.hydrated,
    })),
  );
  const q = useSurvRec(
    useShallow(s => ({
      codecNote: s.codecNote,
      runtimeNote: s.runtimeNote,
      fpsActual: s.fpsActual,
      fpsRequested: s.fpsRequested,
      opts: s.opts,
      byFps: s.byFps,
    })),
  );
  const pre = Number(c.preRecordSeconds) || 5;
  const post = Number(c.postRecordSeconds) || 10;
  return (
    <WCard
      icon={ICONS.video}
      title={tr('surveillance.recording_settings_title')}
      headerEnd={dirty ? <Unsaved /> : undefined}
    >
      <SliderRow
        mark="preRecordSeconds"
        name={tr('recording.pre_event_buffer')}
        desc={tr('surveillance.pre_event_buffer_desc')}
        min={2}
        max={30}
        value={pre}
        label={secs(pre)}
        disabled={!hydrated}
        onChange={v => survRec.setPre(v)}
      />
      <SliderRow
        mark="postRecordSeconds"
        name={tr('recording.post_event_buffer')}
        desc={tr('surveillance.post_event_buffer_desc')}
        min={5}
        max={30}
        value={post}
        label={secs(post)}
        disabled={!hydrated}
        onChange={v => survRec.setPost(v)}
      />
      <QualityRows
        words={{
          tier: tr('surveillance.recording_quality'),
          tierDesc: tr('surveillance.recording_quality_desc'),
          fps: tr('surveillance.camera_fps'),
          fpsDesc: tr('surveillance.camera_fps_desc_split'),
        }}
        value={qualityOf(c)}
        saved={qualityOf(saved ?? c)}
        codec={c.recordingCodec}
        clip={clipMinutes(c.segmentDurationMinutes)}
        estimates={{ byFps: q.byFps, any: q.opts }}
        notes={[q.codecNote, q.runtimeNote]}
        actual={q.fpsActual}
        requested={q.fpsRequested}
        disabled={!hydrated}
        onChange={survRec.setQuality}
      />
      <Timeline pre={pre} post={post} />
    </WCard>
  );
}

export function SentryLayout() {
  const layout = useSurvRec(s => s.layout);
  return (
    <LayoutCard
      value={layout}
      locked={!layout.loaded}
      ruled={layout.layout === 'dashcam'}
      onChange={saveLayout}
    />
  );
}

export function TelemetryCard() {
  const tel = useSurvRec(s => s.tel);
  const hydrated = useSurv(s => s.hydrated);
  return (
    <WCard icon={ICONS.pen} title={tr('recording.telemetry_overlay_title')}>
      <SwitchRow
        mark="telemetry"
        name={tr('surveillance.telemetry_show_label')}
        desc={tr('surveillance.telemetry_show_desc')}
        last={!tel.enabled}
        value={tel.enabled}
        disabled={tel.busy || !hydrated}
        onChange={v => survRec.toggleTelemetry(v)}
      />
      {tel.enabled && tel.catalog && (
        <SettingRow
          mark="telemetryFields"
          name={tr('recording.telemetry_fields_label')}
          desc={tr('surveillance.telemetry_fields_desc')}
          last
        >
          <FieldChips
            catalog={tel.catalog}
            selected={tel.fields}
            busy={tel.busy ? tel.catalog.map(f => f.key) : []}
            onToggle={survRec.toggleField}
          />
        </SettingRow>
      )}
    </WCard>
  );
}

export function StatusOverlayCard() {
  const o = useSurvRec(s => s.overlay);
  const hydrated = useSurv(s => s.hydrated);
  const off = !hydrated || o.busy || !o.s;
  const toggle = (
    key: 'cameraVisible' | 'replayVisible' | 'tripVisible',
    name: string,
    desc: string,
  ) => (
    <SwitchRow
      mark={`overlay.${key}`}
      name={name}
      desc={desc}
      value={!!(o.s && o.s[key])}
      disabled={off}
      onChange={v => survRec.toggleOverlay(key, v)}
    />
  );
  return (
    <WCard icon={EyeIcon} title={tr('surveillance.status_overlay_title')}>
      {toggle(
        'cameraVisible',
        tr('surveillance.status_overlay_camera'),
        tr('surveillance.status_overlay_camera_desc'),
      )}
      {toggle(
        'replayVisible',
        tr('surveillance.status_overlay_replay'),
        tr('surveillance.status_overlay_replay_desc'),
      )}
      {toggle(
        'tripVisible',
        tr('surveillance.status_overlay_trip'),
        tr('surveillance.status_overlay_trip_desc'),
      )}
      <SliderRow
        mark="overlay.chipOpacity"
        name={tr('surveillance.status_overlay_chip_opacity')}
        desc={tr('surveillance.status_overlay_chip_opacity_desc')}
        min={0}
        max={80}
        step={5}
        value={o.pos.chipOpacity}
        label={`${o.pos.chipOpacity}%`}
        disabled={off}
        onChange={v => survRec.previewSlider('chipOpacity', v)}
        onRelease={v => survRec.saveSlider('chipOpacity', v)}
      />
      <SliderRow
        mark="overlay.iconOpacity"
        name={tr('surveillance.status_overlay_icon_opacity')}
        desc={tr('surveillance.status_overlay_icon_opacity_desc')}
        min={0}
        max={80}
        step={5}
        value={o.pos.iconOpacity}
        label={`${o.pos.iconOpacity}%`}
        disabled={off}
        onChange={v => survRec.previewSlider('iconOpacity', v)}
        onRelease={v => survRec.saveSlider('iconOpacity', v)}
      />
      <SliderRow
        last
        mark="overlay.iconSizeDp"
        name={tr('surveillance.status_overlay_icon_size')}
        min={12}
        max={32}
        step={2}
        value={o.pos.iconSizeDp}
        label={String(o.pos.iconSizeDp)}
        disabled={off}
        onChange={v => survRec.previewSlider('iconSizeDp', v)}
        onRelease={v => survRec.saveSlider('iconSizeDp', v)}
      />
    </WCard>
  );
}

export function RectifyCard() {
  const { v, hydrated } = useSurv(
    useShallow(s => ({
      v: Number(s.config.rectifyStrength) || 0,
      hydrated: s.hydrated,
    })),
  );
  return (
    <FisheyeCard value={v} disabled={!hydrated} onChange={survRec.setRectify} />
  );
}

export default function RecordingTab({ onStorage }: { onStorage: () => void }) {
  const cameraMode = useSurv(s => s.cameraMode);
  return (
    <>
      <SettingsCard />
      <SentryLayout />
      <TelemetryCard />
      <StatusOverlayCard />
      {cameraMode !== 'dilink4' && <RectifyCard />}
      <LinkCard
        icon={ICONS.storage}
        title={tr('recording.tab_storage')}
        desc={tr('surveillance.storage_location_desc')}
        onPress={onStorage}
      />
    </>
  );
}

const styles = StyleSheet.create({
  tlWrap: { marginTop: 16 },
  timeline: {
    flexDirection: 'row',
    height: 36,
    borderRadius: 10,
    overflow: 'hidden',
    gap: 2,
  },
  seg: { alignItems: 'center', justifyContent: 'center', minWidth: 44 },
  event: { flex: 0.4 },
  tlLabel: { fontWeight: '600' },
  tlLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
});
