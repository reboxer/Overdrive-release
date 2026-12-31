// Shared: the cards the Recording and Surveillance pages both have.
import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import type { OemMode } from '@api/endpoints/recordingSettings';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import StatusBadge from '@components/feedback/StatusBadge';
import ChipGrid from '@components/forms/ChipGrid';
import ModeCards from '@components/forms/ModeCards';
import { usePageWidth } from '@components/layout/pageSize';
import SettingRow from '@components/rows/SettingRow';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import { SliderRow, SwitchRow } from '@components/rows/controlRows';
import LayoutTiles from './LayoutTiles';
import type { OemState } from './oemDashcam';
import { strengthText } from './quality';
import type { LineArt } from '@components/icons/LineIcon';
import {
  CamcorderIcon,
  CarSideIcon,
  DvrIcon,
  SmartIcon,
} from '@components/icons/lineIcons';
import {
  BanIcon,
  GlobeIcon,
  PanelsTopLeftIcon,
} from '@components/icons/lucide';

/** How the four cameras share the picture. */
export function LayoutCard({
  value,
  locked,
  hint,
  ruled,
  onChange,
}: {
  value: {
    layout: 'standard' | 'dashcam';
    useWindshield: boolean;
    windshieldAvailable: boolean;
    pending: boolean;
  };
  locked?: boolean;
  /** Below the description while the dashcam layout is chosen. */
  hint?: string;
  /** A line below the choice. */
  ruled: boolean;
  onChange: (layout: 'standard' | 'dashcam', useWindshield: boolean) => void;
}) {
  const { layout, useWindshield, windshieldAvailable, pending } = value;
  const dashcam = layout === 'dashcam';
  return (
    <WCard icon={PanelsTopLeftIcon} title={tr('recording.layout_title')}>
      <SettingRow
        stack
        mark="layout"
        name={tr('recording.layout_label')}
        badge={tr('recording.applies_live')}
        desc={[tr('recording.layout_desc'), dashcam && hint]}
        last={!ruled}
        control={
          <LayoutTiles
            value={layout}
            disabled={pending || locked}
            onChange={v => onChange(v, useWindshield)}
          />
        }
      />
      {dashcam && (
        <SwitchRow
          sub
          last
          mark="windshield"
          name={tr('recording.layout_use_windshield_label')}
          desc={[
            tr('recording.layout_use_windshield_desc'),
            !windshieldAvailable &&
              tr('recording.layout_windshield_unavailable'),
          ]}
          value={useWindshield}
          disabled={!windshieldAvailable || pending}
          onChange={v => onChange(layout, v)}
        />
      )}
    </WCard>
  );
}

/** What the driving data burnt into the picture can hold. */
export function FieldChips({
  catalog,
  selected,
  busy,
  onToggle,
}: {
  catalog: { key: string }[];
  selected: string[];
  busy: string[];
  onToggle: (key: string, on: boolean) => void;
}) {
  return (
    <ChipGrid
      options={catalog.map(({ key }) => ({
        key,
        label: tr(`recording.telemetry_field_${key}`, { defaultValue: key }),
      }))}
      selected={selected}
      busy={busy}
      onToggle={onToggle}
    />
  );
}

export function FisheyeCard({
  value,
  badge,
  plain,
  disabled,
  onChange,
}: {
  value: number;
  badge?: string;
  /** Without the description. */
  plain?: boolean;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <WCard
      icon={GlobeIcon}
      title={tr('recording.rectify_title')}
      titleBadge={badge && <StatusBadge state="inactive" text={badge} />}
    >
      <SliderRow
        last
        mark="rectifyStrength"
        name={tr('recording.rectify_label')}
        desc={[!plain && tr('recording.rectify_desc')]}
        min={0}
        max={100}
        value={value}
        label={strengthText(value)}
        ends={[tr('recording.rectify_min'), tr('recording.rectify_max')]}
        disabled={disabled}
        onChange={onChange}
      />
    </WCard>
  );
}

const MODES: { value: OemMode; icon: LineArt }[] = [
  { value: 'off', icon: BanIcon },
  { value: 'continuous', icon: CamcorderIcon },
  { value: 'smart', icon: SmartIcon },
];

/** When the car's own dashcam records; `children` are more of its settings. */
export function OemCard({
  use,
  oem,
  mode,
  desc,
  onChange,
  children,
}: {
  use: 'recording' | 'surveillance';
  oem: OemState;
  mode: OemMode;
  desc: string[];
  onChange: (mode: OemMode) => void;
  children?: React.ReactNode;
}) {
  // Three across only in the car's full width.
  const wide = usePageWidth() >= 1024 && Platform.OS !== 'web';
  const unset = oem.idUnset === true;
  return (
    <WCard
      icon={CarSideIcon}
      title={tr('oem_dashcam.title')}
      headerEnd={!unset && oem.badge && <StatusBadge {...oem.badge} />}
    >
      {unset ? (
        <SettingRow
          last
          name={tr('oem_dashcam.id_unset_title')}
          desc={tr('oem_dashcam.id_unset_desc')}
        />
      ) : (
        <>
          <SettingRow
            last
            mark="oemMode"
            name={tr(`oem_dashcam.${use}_mode_title`)}
            desc={desc}
          />
          <ModeCards
            columns={use === 'surveillance' ? 2 : wide ? 3 : 1}
            busy={oem.hydrating && !oem.ever}
            value={mode}
            onChange={onChange}
            options={MODES.map(m => ({
              ...m,
              name: tr(`oem_dashcam.mode_${m.value}`),
              desc: tr(`oem_dashcam.mode_${m.value}_desc_${use}`),
            }))}
          />
          {children}
          <SettingRow last name={oem.status} desc={[oem.hint]} />
        </>
      )}
    </WCard>
  );
}

/** Turns the recorder that came with the car on or off. */
export function NativeDvrCard({
  state,
  busy,
  onPress,
}: {
  state: string | null;
  busy: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  const off = state === 'disabled';
  return (
    <WCard icon={DvrIcon} title={tr('oem_dashcam.native_dvr_title')}>
      <SettingRow
        last
        mark="nativeDvr"
        desc={tr('oem_dashcam.native_dvr_explainer')}
        control={
          <WButton
            danger={!off}
            disabled={busy}
            label={
              off
                ? tr('oem_dashcam.native_dvr_enable')
                : tr('oem_dashcam.native_dvr_disable')
            }
            onPress={onPress}
          />
        }
      >
        <Text
          style={[
            styles.state,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {off
            ? tr('oem_dashcam.native_dvr_status_disabled')
            : tr('oem_dashcam.native_dvr_status_enabled')}
        </Text>
      </SettingRow>
    </WCard>
  );
}

const styles = StyleSheet.create({
  state: { marginTop: 8, fontWeight: '600' },
});
