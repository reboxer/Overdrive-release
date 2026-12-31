// Shared: adding or changing a location tariff, under the list.
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  saveTariff,
  type ChargingSession,
  type Tariff,
  type TariffReply,
} from '@api/endpoints/charging';
import { amount } from '@i18n/amount';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import SelectField from '@components/forms/SelectField';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { placeOf } from '../chargingFormat';
import { pointOf } from './tariffMatch';
import { word } from './words';
import { isSimple, useUiMode } from '@hooks/uiMode';
import type { Charging } from '../useCharging';

/** Metres (TariffProfile.DEFAULT_RADIUS_M and its limits). */
const RADIUS = { usual: 50, min: 25, max: 2000 };
const MAX_LABEL = 48;
const MAX_RATE = 100000;
/** The picker's choice for the car's own position. */
const HERE = 'gps';

const typed = (v?: number) => (v && v > 0 ? String(v) : '');

/** The places of the listed charges, one per spot of about 100 m. */
function placesOf(sessions: ChargingSession[]) {
  const places = new Map<string, { lat: number; lng: number; name: string }>();
  for (const s of sessions) {
    const at = pointOf(s);
    if (!at) continue;
    const key = `${at.lat.toFixed(3)},${at.lng.toFixed(3)}`;
    if (!places.has(key)) places.set(key, { ...at, name: placeOf(s) });
  }
  return places;
}

export default function TariffEditor({
  tariff,
  data,
  onSaved,
  onTyped,
  onCancel,
}: {
  /** The one to change; without it a new one is added. */
  tariff?: Tariff;
  data: Charging;
  onSaved: (reply: TariffReply, radiusM: number) => void;
  /** Whether it holds something not saved. */
  onTyped: (typed: boolean) => void;
  onCancel: () => void;
}) {
  const own = useUiMode(s => s.newInterface);
  const simple = useUiMode(isSimple);
  const t = usePageColors();
  const fs = sizes.fs;
  const { config, tariffs: list, sessions } = data;
  // A new one starts from the usual rates: often only the place needs a name.
  const [label, setLabel] = useState(tariff?.label ?? '');
  const [ac, setAc] = useState(
    typed(tariff ? tariff.acRate : config?.electricityRate),
  );
  const [dc, setDc] = useState(typed(tariff ? tariff.dcRate : config?.dcRate));
  const [radius, setRadius] = useState(String(tariff?.radiusM || RADIUS.usual));
  const [pick, setPick] = useState(HERE);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const form = JSON.stringify([label, ac, dc, radius, pick]);
  const [opened] = useState(form);
  const typedIn = form !== opened;
  useEffect(() => onTyped(typedIn), [typedIn, onTyped]);
  /** Simple shows the distance only when it was changed from the usual one. */
  const usual = !tariff?.radiusM || tariff.radiusM === RADIUS.usual;

  const places = useMemo(() => placesOf(sessions), [sessions]);
  const at = pointOf(tariff ?? places.get(pick) ?? list ?? {});

  /** What is wrong with the form, or ''. */
  const problem = (acRate: number, dcRate: number, radiusM: number) => {
    const name = label.trim().toLowerCase();
    if (!acRate && !dcRate) return 'no_rate';
    if (acRate >= MAX_RATE || dcRate >= MAX_RATE) return 'rate_range';
    if (radiusM < RADIUS.min || radiusM > RADIUS.max) return 'radius';
    if (name.length > MAX_LABEL) return 'label';
    const taken = list?.tariffs.some(
      x => name && x.label?.toLowerCase() === name && x.id !== tariff?.id,
    );
    return taken ? 'dupe_label' : '';
  };

  const save = async () => {
    const acRate = amount(ac);
    const dcRate = amount(dc);
    const radiusM = amount(radius) || RADIUS.usual;
    const wrong = problem(acRate, dcRate, radiusM);
    setError(wrong && word(`charge.tariff_err_${wrong}`));
    if (wrong) return;
    setSaving(true);
    // Without a position the car takes its own, or says that it has none.
    const reply = await saveTariff({
      label: label.trim(),
      acRate,
      dcRate,
      radiusM,
      // The new interface keeps a place's own currency.
      currency: (own && tariff?.currency) || config?.currency || '$',
      ...(tariff ? { id: tariff.id } : at),
    });
    setSaving(false);
    if (reply?.success || reply?.tariffSaved) onSaved(reply, radiusM);
    else setError(reply?.error || word('charge.tariff_err_save'));
  };

  const number = (
    value: string,
    onChange: (text: string) => void,
    unit: string,
  ) => (
    <View style={styles.number}>
      <TextInputField
        width={104}
        keyboardType="numeric"
        placeholder={unit === 'm' ? undefined : '0.00'}
        value={value}
        disabled={saving}
        onChangeText={onChange}
      />
      <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
        {unit}
      </Text>
    </View>
  );
  const pickable = !tariff && places.size > 0;
  const perKwh = tr('charge.per_kwh');
  return (
    <View style={[styles.editor, { borderTopColor: t.hairline }]}>
      <SettingRow
        name={word('charge.tariff_label')}
        control={
          <TextInputField
            width={240}
            maxLength={MAX_LABEL}
            placeholder={tr('charge.tariff_label_placeholder')}
            value={label}
            disabled={saving}
            onChangeText={setLabel}
          />
        }
      />
      <SettingRow
        name={word('charge.tariff_ac_rate')}
        control={number(ac, setAc, perKwh)}
      />
      <SettingRow
        name={word('charge.tariff_dc_rate')}
        desc={word('charge.tariff_dc_rate_hint')}
        control={number(dc, setDc, perKwh)}
      />
      {!(simple && usual) && (
        <SettingRow
          name={word('charge.tariff_radius')}
          desc={word('charge.tariff_radius_hint')}
          control={number(radius, setRadius, 'm')}
        />
      )}
      <SettingRow
        last
        name={word('charge.tariff_location')}
        desc={[pickable && tr('charge.tariff_loc_pick_desc')]}
        control={
          <View style={styles.place}>
            {pickable && (
              <SelectField
                label={word('charge.tariff_location')}
                width={240}
                options={[
                  { value: HERE, label: tr('charge.tariff_loc_gps') },
                  ...[...places].map(([value, p]) => ({
                    value,
                    label: p.name,
                  })),
                ]}
                value={pick}
                disabled={saving}
                onChange={setPick}
              />
            )}
            <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
              {at
                ? `${at.lat.toFixed(5)}, ${at.lng.toFixed(5)}`
                : word('charge.tariff_no_gps')}
            </Text>
          </View>
        }
      />
      {error !== '' && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: t.bad, fontSize: fs.label }}
        >
          {error}
        </Text>
      )}
      {own && (
        <Text style={{ color: t.onSurfaceVariant, fontSize: fs.label }}>
          {tr('charge.simple.place_hint')}
        </Text>
      )}
      <View style={styles.buttons}>
        <WButton
          secondary
          label={tr('common.cancel')}
          disabled={saving}
          onPress={onCancel}
        />
        <WButton
          label={tr(saving ? 'common.saving' : 'common.save')}
          disabled={saving}
          onPress={save}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { marginTop: 16, borderTopWidth: 1 },
  number: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  place: { gap: 6 },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
  },
});
