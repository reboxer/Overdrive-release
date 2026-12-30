// Shared: the Parking Intelligence settings, on the Parking page and on Surveillance's General tab.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import SettingHint from '@components/rows/SettingHint';
import SettingRow from '@components/rows/SettingRow';
import StatusBadge from '@components/feedback/StatusBadge';
import TextInputField from '@components/forms/TextInputField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { clamp } from '@lib/values';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import { saveParking, saveParkingGeo, useParking } from './parkingStore';
import { SquareLetterPIcon } from '@components/icons/lucide';

const END_TRIGGERS = ['return', 'power_on', 'drive_away'] as const;

function NumberRow({
  setting,
  name,
  value,
  min,
  max,
  disabled,
  last = false,
}: {
  setting: 'retentionDays' | 'storageCapMb';
  name: string;
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  last?: boolean;
}) {
  return (
    <SettingRow
      last={last}
      mark={`parking.${setting}`}
      name={name}
      control={
        <TextInputField
          width={120}
          keyboardType="numeric"
          value={String(value)}
          disabled={disabled}
          onCommit={text => {
            const v = parseInt(text, 10);
            if (isFinite(v)) saveParking(setting, clamp(v, min, max));
          }}
        />
      }
    />
  );
}

export default function ParkingSettingsCard({
  onOpenPage,
}: {
  /** On Surveillance: a button to the Parking page, which has the rest. */
  onOpenPage?: () => void;
}) {
  const { config, models, geo } = useParking(
    useShallow(s => ({
      config: s.status?.config,
      models: s.status?.signageModels,
      geo: s.geo,
    })),
  );
  const c = config ?? {};
  const on = !!c.enabled;
  // Nothing can be saved before the car's own values were read.
  const locked = !config;

  const toggle = (
    key: 'snapshots' | 'neighbours' | 'signage',
    hint?: string,
  ) => (
    <SwitchRow
      mark={`parking.${key}`}
      name={tr(`parking.settings_${key}`)}
      desc={[tr(`parking.settings_${key}_desc`)]}
      hint={hint}
      value={c[key] !== false}
      disabled={locked}
      onChange={v => saveParking(key, v)}
    />
  );

  return (
    <WCard
      icon={SquareLetterPIcon}
      title={tr('parking.settings_title')}
      headerEnd={
        <StatusBadge
          state={on ? 'active' : 'inactive'}
          text={tr(on ? 'status.on' : 'status.off')}
        />
      }
    >
      {onOpenPage && <SettingHint text={tr('parking.settings_desc')} />}
      <SwitchRow
        mark="parking.enabled"
        name={tr('parking.settings_enabled')}
        desc={[!onOpenPage && tr('parking.settings_desc')]}
        value={on}
        disabled={locked}
        onChange={v => saveParking('enabled', v)}
      />
      <View style={!on && styles.faded}>
        {!onOpenPage && (
          <SelectRow
            name={tr('parking.settings_end_trigger')}
            desc={tr('parking.settings_end_trigger_desc')}
            options={END_TRIGGERS.map(value => ({
              value,
              label: tr(`parking.end_trigger_${value}`),
            }))}
            value={c.endTrigger ?? 'return'}
            disabled={locked}
            onChange={v => saveParking('endTrigger', v)}
          />
        )}
        {toggle('snapshots')}
        {toggle('neighbours')}
        {toggle(
          'signage',
          models === undefined
            ? undefined
            : tr(`parking.settings_models_${models ? 'present' : 'missing'}`),
        )}
        <SwitchRow
          mark="parking.geo"
          name={tr('parking.settings_geocoding')}
          desc={tr('parking.settings_geocoding_desc')}
          hint={
            geo?.inherited ? tr('parking.settings_geocoding_inherited') : null
          }
          value={!!geo?.enabled}
          disabled={!geo}
          onChange={v => saveParkingGeo('enabled', v)}
        />
        <SwitchRow
          mark="parking.geoOnline"
          name={tr('parking.settings_geocoding_online')}
          desc={tr('parking.settings_geocoding_online_desc')}
          value={!!geo?.allowOnline}
          disabled={!geo?.enabled}
          onChange={v => saveParkingGeo('allowOnline', v)}
        />
        <NumberRow
          setting="retentionDays"
          name={tr('parking.settings_retention')}
          value={c.retentionDays || 90}
          min={7}
          max={730}
          disabled={locked}
        />
        <NumberRow
          last
          setting="storageCapMb"
          name={tr('parking.settings_cap')}
          value={c.storageCapMb || 300}
          min={50}
          max={4096}
          disabled={locked}
        />
      </View>
      {onOpenPage && (
        <View style={styles.gapTop}>
          <WButton
            secondary
            full
            label={tr('parking.settings_open_page')}
            onPress={onOpenPage}
          />
        </View>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  faded: { opacity: 0.55 },
  gapTop: { marginTop: 12 },
});
