// Shared: the Recording page's Capture tab (mode, Proximity Guard, layout, place tagging, storage link).
import React from 'react';
import { StyleSheet, Text, View, Platform } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { RecMode } from '@api/endpoints/recordingSettings';
import { sizes } from '@theme/sizes';
import ChoiceCards from '@components/forms/ChoiceCards';
import InfoNote from '@components/feedback/InfoNote';
import { useNarrow } from '@components/layout/layout';
import LinkCard from '@components/cards/LinkCard';
import ModeCards, { type ModeOption } from '@components/forms/ModeCards';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { useShallow } from 'zustand/react/shallow';
import { LayoutCard } from '@features/dashcam/cards';
import { recording } from './store/recording';
import { useRecording } from './store/state';
import { MODE_DESCS, MODE_NAMES } from './labelKeys';
import { tr } from '@i18n/useT';
import { usePageWidth } from '@components/layout/pageSize';
import { SliderRow, SwitchRow } from '@components/rows/controlRows';
import type { LineArt } from '@components/icons/LineIcon';
import { CamcorderIcon, ShieldRadarIcon } from '@components/icons/lineIcons';
import {
  BanIcon,
  HardDriveIcon,
  ListIcon,
  MapPinIcon,
  ShieldIcon,
  SteeringWheelIcon,
  VideoIcon,
} from '@components/icons/lucide';

const MODES: RecMode[] = [
  'NONE',
  'CONTINUOUS',
  'DRIVE_MODE',
  'PROXIMITY_GUARD',
];
const MODE_ICONS: Record<RecMode, LineArt> = {
  NONE: BanIcon,
  CONTINUOUS: CamcorderIcon,
  DRIVE_MODE: SteeringWheelIcon,
  PROXIMITY_GUARD: ShieldRadarIcon,
};

function ZoneIcon({ yellow }: { yellow: boolean }) {
  const t = usePageColors();
  const size = sizes.button.height > 48 ? 24 : 20;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle
        cx={12}
        cy={12}
        r={10.5}
        fill="none"
        stroke={t.outline}
        strokeWidth={1.5}
      />
      {yellow ? (
        <Circle cx={12} cy={12} r={7} fill="#F5B13D" />
      ) : (
        <Circle
          cx={12}
          cy={12}
          r={7}
          fill="none"
          stroke={t.outline}
          strokeWidth={1.5}
          strokeDasharray="2 2"
        />
      )}
      <Circle cx={12} cy={12} r={4} fill="#F2564B" />
    </Svg>
  );
}

function Timeline({ pre, post }: { pre: number; post: number }) {
  const t = usePageColors();
  const narrow = useNarrow();
  const label = (color: string) => [
    styles.tlLabel,
    { color, fontSize: sizes.fs.caption },
  ];
  return (
    <View style={styles.timeline}>
      <View
        style={[styles.seg, styles.pre, { backgroundColor: t.tertiarySoft }]}
      >
        <Text style={label(t.tertiary)}>{`${tr('recording.timeline_pre')} ${tr(
          'recording.unit_seconds',
          { n: pre },
        )}`}</Text>
      </View>
      <View
        style={[
          styles.seg,
          { backgroundColor: t.warningSoft, minWidth: narrow ? 0 : 100 },
        ]}
      >
        <Text style={label(t.warning)}>{tr('recording.timeline_event')}</Text>
      </View>
      <View
        style={[styles.seg, styles.post, { backgroundColor: t.primarySoft }]}
      >
        <Text style={label(t.primary)}>{`${tr('recording.timeline_post')} ${tr(
          'recording.unit_seconds',
          { n: post },
        )}`}</Text>
      </View>
    </View>
  );
}

function ModeCard() {
  const width = usePageWidth();
  const mode = useRecording(s => s.config.recordingMode);
  const modes: ModeOption<RecMode>[] = MODES.map(m => ({
    value: m,
    name: tr(MODE_NAMES[m]),
    desc: tr(MODE_DESCS[m]),
    icon: MODE_ICONS[m],
  }));
  return (
    <WCard icon={VideoIcon} title={tr('recording.mode_title')}>
      <SettingRow
        name={tr('recording.select_mode')}
        desc={tr('recording.select_mode_desc')}
        last
      />
      <ModeCards
        tiles
        columns={Platform.OS === 'web' && width >= 1024 ? 4 : 2}
        options={modes}
        value={mode}
        onChange={m => recording.setMode(m)}
      />
    </WCard>
  );
}

/** Only with the mode that uses it. */
export function GuardCard() {
  const { recordingMode, proximityGuard: pg } = useRecording(s => s.config);
  if (recordingMode !== 'PROXIMITY_GUARD') return null;
  return (
    <WCard icon={ShieldIcon} title={tr('recording.proximity_settings_title')}>
      <SettingRow
        name={tr('recording.trigger_sensitivity')}
        desc={tr('recording.trigger_sensitivity_desc')}
        stack
        control={
          <ChoiceCards
            options={[
              {
                value: 'RED',
                label: tr('recording.trigger_red'),
                icon: <ZoneIcon yellow={false} />,
              },
              {
                value: 'YELLOW_RED',
                label: tr('recording.trigger_yellow_red'),
                icon: <ZoneIcon yellow />,
              },
            ]}
            value={pg.triggerLevel}
            onChange={v => recording.setGuard({ triggerLevel: v })}
          />
        }
      />
      <SwitchRow
        name={tr('recording.trigger_blind_spot')}
        desc={tr('recording.trigger_blind_spot_desc')}
        value={pg.blindSpotTrigger}
        onChange={v => recording.setGuard({ blindSpotTrigger: v })}
      />
      <SliderRow
        name={tr('recording.pre_event_buffer')}
        desc={tr('recording.pre_event_buffer_desc')}
        min={2}
        max={15}
        value={pg.preRecordSeconds}
        label={tr('recording.unit_seconds', { n: pg.preRecordSeconds })}
        onChange={v => recording.setGuard({ preRecordSeconds: v })}
      />
      <SliderRow
        name={tr('recording.post_event_buffer')}
        desc={tr('recording.post_event_buffer_desc')}
        last
        min={5}
        max={30}
        value={pg.postRecordSeconds}
        label={tr('recording.unit_seconds', {
          n: pg.postRecordSeconds,
        })}
        onChange={v => recording.setGuard({ postRecordSeconds: v })}
      />
      <Timeline pre={pg.preRecordSeconds} post={pg.postRecordSeconds} />
      <InfoNote text={tr('recording.timeline_note')} />
    </WCard>
  );
}

export function LayoutSettings() {
  const lay = useRecording(s => s.layout);
  return (
    <LayoutCard
      value={lay}
      hint={tr('recording.layout_dashcam_hint')}
      ruled={lay.layout !== 'dashcam'}
      onChange={recording.saveLayout}
    />
  );
}

export function PlacesCard() {
  const geo = useRecording(s => s.geo);
  return (
    <WCard icon={MapPinIcon} title={tr('recording.geocoding_title')}>
      <SwitchRow
        name={tr('recording.geocoding_enabled_name')}
        desc={tr('recording.geocoding_enabled_desc')}
        value={geo.enabled}
        disabled={geo.busy}
        onChange={v => recording.toggleGeoEnabled(v)}
      />
      <SwitchRow
        sub
        name={tr('recording.geocoding_online_name')}
        desc={tr('recording.geocoding_online_desc')}
        value={geo.allowOnline}
        disabled={!geo.enabled || geo.busy}
        onChange={v => recording.toggleGeoOnline(v)}
      />
      <SettingRow
        sub
        name={tr('recording.geocoding_custom_url_name')}
        desc={tr('recording.geocoding_custom_url_desc')}
        control={
          <TextInputField
            keyboardType="url"
            value={geo.url}
            placeholder="https://nominatim.example.com"
            disabled={!geo.enabled || geo.busy}
            onCommit={v => recording.saveGeoUrl(v)}
          />
        }
      />
      <SwitchRow
        last
        name={tr('recording.geocoding_embed_location_name')}
        desc={tr('recording.geocoding_embed_location_desc')}
        value={geo.embedLocation}
        disabled={geo.busy}
        onChange={recording.toggleGeoEmbed}
      />
    </WCard>
  );
}

/** Matters once the car has dashcam clips. */
export function ListCard() {
  const { anyClips, on, busy } = useRecording(
    useShallow(s => ({ anyClips: s.anyClips, ...s.listAdvanced })),
  );
  if (!anyClips) return null;
  return (
    <WCard icon={ListIcon} title={tr('recording.list_card_title')}>
      <SwitchRow
        last
        name={tr('recording.list_advanced')}
        desc={tr('recording.list_advanced_desc')}
        value={!!on}
        disabled={busy || on === null}
        onChange={recording.toggleListAdvanced}
      />
    </WCard>
  );
}

export default function CaptureTab({ onStorage }: { onStorage: () => void }) {
  return (
    <>
      <ModeCard />
      <GuardCard />
      <LayoutSettings />
      <PlacesCard />
      <ListCard />
      <LinkCard
        icon={HardDriveIcon}
        title={tr('recording.tab_storage')}
        desc={tr('recording.storage_location_desc')}
        onPress={onStorage}
      />
    </>
  );
}

const styles = StyleSheet.create({
  timeline: {
    flexDirection: 'row',
    minHeight: 40,
    marginTop: 16,
    marginBottom: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  seg: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  pre: { flex: 1 },
  post: { flex: 2 },
  tlLabel: { fontWeight: '700', letterSpacing: 0.5, textAlign: 'center' },
});
