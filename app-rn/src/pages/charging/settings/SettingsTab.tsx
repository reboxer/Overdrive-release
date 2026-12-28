// Shared: the Settings tab: recording, rates, location tariffs, and clearing the history.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  saveChargingConfig,
  type ChargingConfig,
} from '@api/endpoints/charging';
import { amount } from '@i18n/amount';
import { currencyOptions } from '@i18n/currencies';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import InfoNote from '@components/feedback/InfoNote';
import SelectField from '@components/forms/SelectField';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import { askClearHistory } from '../chargingActions';
import { ICON } from '../icons';
import TariffsCard from './TariffsCard';
import type { Charging } from '../useCharging';

export default function SettingsTab({
  data,
  onHistoryChanged,
}: {
  data: Charging;
  /** Charges were deleted or priced again. */
  onHistoryChanged: () => void;
}) {
  const t = useWebTokens();
  const { config } = data;
  /** Only what differs from the car's settings. */
  const [edits, setEdits] = useState<ChargingConfig>({});
  const [applying, setApplying] = useState(false);

  const shown = { ...config, ...edits };
  const locked = !config;
  const edit = (change: ChargingConfig) =>
    setEdits(now =>
      Object.fromEntries(
        Object.entries({ ...now, ...change }).filter(
          ([k, v]) => (config?.[k as keyof ChargingConfig] || 0) !== (v || 0),
        ),
      ),
    );
  const apply = async () => {
    const sent = edits;
    setApplying(true);
    const ok = await saveChargingConfig(sent);
    setApplying(false);
    showToast(
      tr(ok ? 'charge.saved' : 'charge.save_failed'),
      ok ? 'success' : 'error',
    );
    if (!ok) return;
    data.patchConfig(sent);
    // What was changed while this was saving still waits for its own Apply.
    setEdits(now =>
      Object.fromEntries(
        Object.entries(now).filter(
          ([k, v]) => sent[k as keyof ChargingConfig] !== v,
        ),
      ),
    );
  };

  const rate = (key: 'electricityRate' | 'dcRate') => (
    <>
      <TextInputField
        width={104}
        keyboardType="numeric"
        placeholder="0.00"
        value={shown[key] ? String(shown[key]) : ''}
        disabled={locked}
        onChangeText={v => edit({ [key]: amount(v) })}
      />
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
        {tr('charge.per_kwh')}
      </Text>
    </>
  );
  return (
    <View style={styles.page}>
      {data.configFailed && !config && (
        <View style={styles.failed}>
          <InfoNote warning text={tr('errors.load_failed')} />
          <WButton
            secondary
            label={tr('trip_briefing.retry')}
            onPress={data.retry}
          />
        </View>
      )}
      <WCard icon={ICON.bolt} title={tr('charge.settings_title')}>
        <SwitchRow
          name={tr('charge.settings_auto_record')}
          desc={tr('charge.settings_auto_record_desc')}
          value={shown.enabled === true}
          disabled={locked}
          onChange={enabled => edit({ enabled })}
        />
        <SettingRow
          name={tr('charge.settings_rate')}
          desc={tr('charge.settings_rate_desc')}
          control={
            <View style={styles.inputs}>
              <SelectField
                label={tr('charge.settings_rate')}
                width={132}
                options={currencyOptions(shown.currency || '$')}
                value={shown.currency || '$'}
                disabled={locked}
                onChange={currency => edit({ currency })}
              />
              {rate('electricityRate')}
            </View>
          }
        />
        <SettingRow
          last
          name={tr('charge.settings_dc_rate')}
          desc={tr('charge.settings_dc_rate_desc')}
          control={<View style={styles.inputs}>{rate('dcRate')}</View>}
        />
        <View style={styles.apply}>
          <WButton
            label={tr(applying ? 'charge.applying' : 'common.apply_changes')}
            disabled={locked || applying || !Object.keys(edits).length}
            onPress={apply}
          />
        </View>
        <Text
          style={[
            styles.note,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
          ]}
        >
          {tr('charge.baking_note')}
        </Text>
      </WCard>
      <TariffsCard data={data} onChanged={onHistoryChanged} />
      <WCard icon={ICON.warning} title={tr('charge.settings_data_title')}>
        <SettingRow
          last
          name={tr('charge.settings_clear')}
          desc={tr('charge.settings_clear_desc')}
          control={
            <WButton
              danger
              label={tr('charge.settings_clear')}
              onPress={async () => {
                if (await askClearHistory()) data.retry();
              }}
            />
          }
        />
      </WCard>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16 },
  failed: { gap: 12, alignItems: 'flex-start' },
  inputs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  apply: { marginTop: 16, alignItems: 'flex-end' },
  note: { marginTop: 12 },
});
