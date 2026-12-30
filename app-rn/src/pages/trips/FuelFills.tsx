// Shared: the fuel a hybrid's owner bought: trips after a fill are costed at what was paid, until the next one.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  addFuelFill,
  deleteFuelFill,
  getFuelFills,
  type FuelFill,
} from '@api/endpoints/trip';
import { queries } from '@api/queries';
import WButton from '@components/buttons/WButton';
import { confirm } from '@components/dialog/dialog';
import Checkbox from '@components/forms/Checkbox';
import TextInputField from '@components/forms/TextInputField';
import SettingRow from '@components/rows/SettingRow';
import { useRead } from '@hooks/useRead';
import { amount } from '@i18n/amount';
import { shortWhenFull } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { dist, LITRES_PER_GAL, money, num, type Units } from '@lib/tripFormat';
import { KM_TO_MI } from '@lib/units';
import { showToast } from '@platform/toast';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';

const text = (key: string, vars: Record<string, unknown> = {}) =>
  tr(`trip.settings.fuel_fill_${key}`, vars);
const EMPTY = { volume: '', total: '', odometer: '', full: false };

function Fill({ fill, units: u }: { fill: FuelFill; units: Units }) {
  const t = usePageColors();
  const [busy, setBusy] = useState(false);
  const unit = u.gal ? 'gal' : 'L';
  const per = u.gal ? LITRES_PER_GAL : 1;
  const cur = fill.currency || '';
  const details = [
    shortWhenFull(fill.filledAt),
    fill.odometerKm && dist(fill.odometerKm, u),
    fill.fullTank && text('full'),
  ].filter(Boolean);
  const remove = async () => {
    const yes = await confirm({
      title: text('delete'),
      message: text('delete_confirm'),
      confirmLabel: text('delete'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    });
    if (!yes) return;
    setBusy(true);
    if (await deleteFuelFill(fill.id)) await repriced();
    else showToast(tr('common.error'), 'error');
    setBusy(false);
  };
  return (
    <View style={[styles.fill, { borderTopColor: t.hairline }]}>
      <View style={styles.text}>
        <Text style={{ color: t.onSurface, fontSize: sizes.fs.label }}>
          {text('row', {
            volume: `${num(fill.litres / per, 1)} ${unit}`,
            total: money(fill.totalCost, cur),
            price: `${money(fill.pricePerL * per, cur)}/${unit}`,
          })}
        </Text>
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
          {details.join(' · ')}
        </Text>
      </View>
      <WButton
        secondary
        label={text('delete')}
        disabled={busy}
        onPress={remove}
      />
    </View>
  );
}

/** A fill changes what saved trips cost. */
const repriced = () =>
  Promise.all([
    queries.invalidateQueries({ queryKey: ['fuelFills'] }),
    queries.invalidateQueries({ queryKey: ['trips'] }),
  ]);

export default function FuelFills({
  units: u,
  disabled,
}: {
  units: Units;
  disabled: boolean;
}) {
  const t = usePageColors();
  const { data } = useRead(['fuelFills'], getFuelFills);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const edit = (change: Partial<typeof EMPTY>) =>
    setForm(f => ({ ...f, ...change }));
  const add = async () => {
    const volume = amount(form.volume);
    const total = amount(form.total);
    if (!(volume > 0) || !(total > 0)) {
      showToast(text('invalid'), 'error');
      return;
    }
    const odometer = amount(form.odometer);
    setBusy(true);
    const ok = await addFuelFill({
      litres: u.gal ? volume * LITRES_PER_GAL : volume,
      totalCost: total,
      fullTank: form.full,
      ...(odometer > 0 && {
        odometerKm: u.mi ? odometer / KM_TO_MI : odometer,
      }),
    });
    if (ok) {
      setForm(EMPTY);
      await repriced();
    } else showToast(tr('common.error'), 'error');
    setBusy(false);
  };
  const beside = (words: string) => (
    <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.label }}>
      {words}
    </Text>
  );
  return (
    <SettingRow
      stack
      name={tr('trip.settings.fuel_fills_label')}
      desc={tr('trip.settings.fuel_fills_help')}
      control={
        <View style={styles.form}>
          <TextInputField
            width={104}
            keyboardType="numeric"
            placeholder="0.0"
            label={text('volume')}
            value={form.volume}
            disabled={disabled}
            onChangeText={volume => edit({ volume })}
          />
          {beside(u.gal ? 'gal' : 'L')}
          {beside((data?.currency || u.currency).trim())}
          <TextInputField
            width={104}
            keyboardType="numeric"
            placeholder="0.00"
            label={text('total')}
            value={form.total}
            disabled={disabled}
            onChangeText={total => edit({ total })}
          />
          <TextInputField
            width={190}
            keyboardType="numeric"
            placeholder={text('odometer')}
            label={text('odometer')}
            value={form.odometer}
            disabled={disabled}
            onChangeText={odometer => edit({ odometer })}
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: form.full, disabled }}
            disabled={disabled}
            onPress={() => edit({ full: !form.full })}
            style={styles.check}
          >
            <Checkbox checked={form.full} />
            {beside(text('full'))}
          </Pressable>
          <WButton
            label={text('add')}
            disabled={disabled || busy}
            onPress={add}
          />
        </View>
      }
    >
      {data?.fills?.map(f => (
        <Fill key={f.id} fill={f} units={u} />
      ))}
    </SettingRow>
  );
}

const styles = StyleSheet.create({
  form: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  fill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
});
