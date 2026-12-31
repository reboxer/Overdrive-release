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
import LoadFailed from '@components/feedback/LoadFailed';
import SelectField from '@components/forms/SelectField';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useFold } from '@components/cards/fold';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { SwitchRow } from '@components/rows/controlRows';
import { askClearHistory, mayStop } from '../chargingActions';
import TariffsCard from './TariffsCard';
import { word } from './words';
import type { Charging } from '../useCharging';
import {
  TriangleExclamationPointIcon,
  ZapIcon,
} from '@components/icons/lucide';

export default function SettingsTab({
  data,
  onHistoryChanged,
  askRate = 0,
}: {
  data: Charging;
  /** Charges were deleted or priced again. */
  onHistoryChanged: () => void;
  /** Goes up each time the page is asked for the price. */
  askRate?: number;
}) {
  const own = useUiMode(s => s.newInterface);
  const simple = useUiMode(isSimple);
  const title = word('charge.settings_title');
  const fold = useFold(title, own);
  const [asked, setAsked] = useState(askRate);
  if (asked !== askRate) {
    setAsked(askRate);
    if (!fold.open) fold.toggle();
  }
  const t = usePageColors();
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
    if (own && sent.enabled === false && !(await mayStop()))
      return setApplying(false);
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
        // A new one, ready to type in, each time it is asked for.
        key={key === 'electricityRate' ? askRate : 0}
        autoFocus={key === 'electricityRate' && askRate > 0}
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
      {data.configFailed && !config && <LoadFailed onRetry={data.retry} />}
      <WCard icon={ZapIcon} title={title} fold={fold}>
        <SwitchRow
          name={word('charge.settings_auto_record')}
          desc={word('charge.settings_auto_record_desc')}
          value={shown.enabled === true}
          disabled={locked}
          onChange={enabled => edit({ enabled })}
        />
        <SettingRow
          name={word('charge.settings_rate')}
          desc={word('charge.settings_rate_desc')}
          control={
            <View style={styles.inputs}>
              <SelectField
                label={word('charge.settings_rate')}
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
          name={word('charge.settings_dc_rate')}
          desc={word('charge.settings_dc_rate_desc')}
          control={<View style={styles.inputs}>{rate('dcRate')}</View>}
        />
        <View style={styles.apply}>
          <WButton
            label={tr(applying ? 'charge.applying' : 'common.apply_changes')}
            disabled={locked || applying || !Object.keys(edits).length}
            onPress={apply}
          />
        </View>
        {!own && (
          <Text
            style={[
              styles.note,
              { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
            ]}
          >
            {tr('charge.baking_note')}
          </Text>
        )}
      </WCard>
      <TariffsCard data={data} onChanged={onHistoryChanged} />
      {!simple && (
        <WCard
          icon={TriangleExclamationPointIcon}
          title={tr('charge.settings_data_title')}
        >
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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16 },
  inputs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  apply: { marginTop: 16, alignItems: 'flex-end' },
  note: { marginTop: 12 },
});
