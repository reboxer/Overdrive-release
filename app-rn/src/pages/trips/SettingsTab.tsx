// Shared: the Settings tab: recording switch, rates and units. Nothing is saved until the car's own settings
// were read, so a failed read can't overwrite them with defaults.
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useUiMode } from '@hooks/uiMode';
import { useTimer } from '@hooks/useTimer';
import { saveTripConfig, type TripConfig } from '@api/endpoints/trip';
import { amount } from '@i18n/amount';
import { currencyOptions } from '@i18n/currencies';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import BtnGroup from '@components/buttons/BtnGroup';
import LoadFailed from '@components/feedback/LoadFailed';
import LinkCard from '@components/cards/LinkCard';
import SelectField from '@components/forms/SelectField';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { useFold } from '@components/cards/fold';
import FuelFills from './FuelFills';
import { LITRES_PER_GAL, money, unitsFrom } from '@lib/tripFormat';
import { ChoiceRow, SwitchRow } from '@components/rows/controlRows';
import { HardDriveIcon, RouteIcon } from '@components/icons/lucide';

/** What Apply saves. Fuel amounts stay in litres whichever unit shows them. */
interface Draft {
  electricityRate: number;
  currency: string;
  tankCapacityL: number;
  fuelPricePerL: number;
  fuelUnit: string;
}

const draftFrom = (c?: TripConfig): Draft => ({
  electricityRate: c?.electricityRate || 0,
  currency: c?.currency || '$',
  tankCapacityL: c?.tankCapacityL || 0,
  fuelPricePerL: c?.fuelPricePerL || 0,
  fuelUnit: c?.fuelUnit === 'gal' ? 'gal' : 'L',
});

/** The electricity rate that new trips will be costed at, when it is not simply the one above. */
function rateNote(c?: TripConfig): string {
  const rate = c?.lastChargeRate || 0;
  if (rate > 0) {
    const text = money(rate, c?.lastChargeCurrency || c?.currency || '$');
    return c?.lastChargeTariffLabel
      ? tr('trip.settings.rate_from_charge_named', {
          rate: text,
          label: c.lastChargeTariffLabel,
        })
      : tr('trip.settings.rate_from_charge', { rate: text });
  }
  return (c?.electricityRate || 0) > 0
    ? tr('trip.settings.rate_source_note')
    : '';
}

interface Props {
  config?: TripConfig;
  /** The car's settings could not be read. */
  failed: boolean;
  onSaved: (change: Partial<TripConfig>) => void;
  onReload: () => void;
  /** Goes up each time the page is asked for the electricity rate. */
  askRate?: number;
}

export default function SettingsTab({
  config,
  failed,
  onSaved,
  onReload,
  askRate = 0,
}: Props) {
  const { newInterface: own, advanced } = useUiMode();
  const simple = own && !advanced;
  const units = useMemo(() => unitsFrom(config), [config]);
  const title = tr(own ? 'trip.simple.settings' : 'trip.settings.title');
  const fold = useFold(title, own);
  const about = (key: string) => (simple ? undefined : tr(key));
  const [asked, setAsked] = useState(askRate);
  if (asked !== askRate) {
    setAsked(askRate);
    if (!fold.open) fold.toggle();
  }
  const t = usePageColors();
  const navigation = useNavigation();
  const [edits, setEdits] = useState<Partial<Draft>>({});
  /** Values on their way to the car: shown at once, and put back when it refuses them. */
  const [pending, setPending] = useState<Partial<TripConfig>>({});
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const timer = useTimer();

  const shown = { ...config, ...pending };
  const draft = { ...draftFrom(config), ...edits };
  const locked = !config;
  const dirty = Object.keys(edits).length > 0;
  const edit = (change: Partial<Draft>) => {
    setApplied(false);
    setEdits(e => ({ ...e, ...change }));
  };

  const save = async (change: Partial<TripConfig>) => {
    const ok = await saveTripConfig(change);
    if (ok) onSaved(change);
    else showToast(tr('common.error'), 'error');
    return ok;
  };
  /** Saves one control straight away; it takes no second press until the car has answered. */
  const saveNow = async <K extends 'enabled' | 'distanceUnit'>(
    key: K,
    value: TripConfig[K],
  ) => {
    if (key in pending) return;
    setPending(p => ({ ...p, [key]: value }));
    await save({ [key]: value });
    setPending(({ [key]: _, ...rest }) => rest);
  };
  const apply = async () => {
    const sent = edits;
    setApplying(true);
    // Only what was edited: the rest may have changed since, on Charging or another device.
    const ok = await save(sent);
    setApplying(false);
    if (!ok) return;
    // The car fills in missing costs with the new values.
    onReload();
    // What was typed while this was saving still waits for its own Apply.
    setEdits(now =>
      Object.fromEntries(
        Object.entries(now).filter(([k, v]) => sent[k as keyof Draft] !== v),
      ),
    );
    setApplied(true);
    timer.start(() => setApplied(false), 2000);
  };

  const gal = draft.fuelUnit === 'gal';
  const suffix = (text: string) => (
    <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
      {text}
    </Text>
  );
  const note = rateNote(config);
  return (
    <>
      {failed && !config && (
        <View style={styles.failed}>
          <LoadFailed
            text={tr('trip.settings.not_loaded')}
            onRetry={onReload}
          />
        </View>
      )}
      <WCard icon={RouteIcon} title={title} fold={fold}>
        <SwitchRow
          name={tr(own ? 'trip.simple.record' : 'trip.settings.title')}
          desc={about('trip.settings.auto_record')}
          value={shown.enabled === true}
          disabled={locked}
          onChange={enabled => saveNow('enabled', enabled)}
        />
        <SettingRow
          name={tr('trip.settings.elec_rate_label')}
          desc={about('trip.settings.rate_help')}
          control={
            <View style={styles.inputs}>
              <SelectField
                label={tr('trip.settings.elec_rate_label')}
                width={132}
                options={currencyOptions(draft.currency)}
                value={draft.currency}
                disabled={locked}
                onChange={currency => edit({ currency })}
              />
              <TextInputField
                // A new one, ready to type in, each time it is asked for.
                key={askRate}
                autoFocus={askRate > 0}
                width={104}
                keyboardType="numeric"
                placeholder="0.00"
                value={
                  draft.electricityRate ? String(draft.electricityRate) : ''
                }
                disabled={locked}
                onChangeText={v => edit({ electricityRate: amount(v) })}
              />
              {suffix('/kWh')}
            </View>
          }
        >
          {note !== '' && (
            <Text
              style={[
                styles.note,
                {
                  color: t.onSurfaceVariant,
                  fontSize: sizes.fs.caption,
                  lineHeight: sizes.fs.caption * 1.45,
                },
              ]}
            >
              {note}
            </Text>
          )}
        </SettingRow>
        {config?.isPhev && (
          <>
            <SettingRow
              name={tr('trip.settings.tank_capacity_label')}
              desc={about('trip.settings.tank_capacity_help')}
              control={
                <View style={styles.inputs}>
                  <TextInputField
                    width={104}
                    keyboardType="numeric"
                    placeholder="0"
                    value={
                      draft.tankCapacityL
                        ? (
                            draft.tankCapacityL / (gal ? LITRES_PER_GAL : 1)
                          ).toFixed(1)
                        : ''
                    }
                    disabled={locked}
                    onChangeText={v =>
                      edit({
                        tankCapacityL: amount(v) * (gal ? LITRES_PER_GAL : 1),
                      })
                    }
                  />
                  <BtnGroup
                    options={[
                      { value: 'L', label: tr('trip.settings.fuel_unit_l') },
                      {
                        value: 'gal',
                        label: tr('trip.settings.fuel_unit_gal'),
                      },
                    ]}
                    value={draft.fuelUnit}
                    disabled={locked}
                    onChange={fuelUnit => edit({ fuelUnit })}
                  />
                </View>
              }
            />
            <SettingRow
              name={tr('trip.settings.fuel_price_label')}
              desc={about('trip.settings.fuel_price_help')}
              control={
                <View style={styles.inputs}>
                  <TextInputField
                    width={104}
                    keyboardType="numeric"
                    placeholder="0.00"
                    value={
                      draft.fuelPricePerL
                        ? (
                            draft.fuelPricePerL * (gal ? LITRES_PER_GAL : 1)
                          ).toFixed(2)
                        : ''
                    }
                    disabled={locked}
                    onChangeText={v =>
                      edit({
                        fuelPricePerL: amount(v) / (gal ? LITRES_PER_GAL : 1),
                      })
                    }
                  />
                  {suffix(gal ? '/gal' : '/L')}
                </View>
              }
            />
            {!simple && <FuelFills units={units} disabled={locked} />}
          </>
        )}
        <ChoiceRow
          last
          name={tr('trip.settings.distance_unit')}
          desc={about('trip.settings.distance_unit_desc')}
          options={[
            { value: 'km', label: tr('trip.settings.unit_km') },
            { value: 'mi', label: tr('trip.settings.unit_miles') },
          ]}
          value={shown.distanceUnit === 'mi' ? 'mi' : 'km'}
          disabled={locked}
          onChange={unit => {
            if (unit !== shown.distanceUnit) saveNow('distanceUnit', unit);
          }}
        />
        <View style={styles.apply}>
          <WButton
            large
            label={
              applying
                ? tr('trip.applying')
                : applied
                ? tr('trip.applied_check')
                : tr('common.apply_changes')
            }
            disabled={locked || applying || !dirty}
            onPress={apply}
          />
        </View>
      </WCard>
      {!simple && (
        <View style={!own && styles.link}>
          <LinkCard
            icon={HardDriveIcon}
            title={tr('recording.tab_storage')}
            desc={tr('trip.settings.storage_location_desc')}
            onPress={() => navigation.navigate('storage' as never)}
          />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  failed: { marginBottom: 16 },
  inputs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  note: { marginTop: 6, maxWidth: 720 },
  apply: { marginTop: 16, alignItems: 'flex-end' },
  link: { marginTop: 16 },
});
