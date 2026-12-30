// Shared: the tyre pressure limits. The unit saves at once; the numbers wait for Save, as they depend on each other.
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import {
  getTyreLimits,
  saveTyreLimits,
  type PressureUnit,
} from '@api/endpoints/tyreLimits';
import { useRead } from '@hooks/useRead';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import SettingRow from '@components/rows/SettingRow';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { useCardFold } from '@components/cards/fold';
import WCard from '@components/cards/WCard';
import { ChoiceRow } from '@components/rows/controlRows';
import {
  check,
  convert,
  DEFAULTS,
  toTexts,
  UNIT_LABEL,
  type TyreField,
} from './tyreForm';
import { GaugeIcon } from '@components/icons/lucide';

const UNITS = (Object.keys(UNIT_LABEL) as PressureUnit[]).map(value => ({
  value,
  label: UNIT_LABEL[value],
}));

function NumberBox({
  value,
  label,
  bad,
  onChange,
}: {
  value: string;
  label: string;
  bad: boolean;
  onChange: (text: string) => void;
}) {
  const t = usePageColors();
  const [focused, setFocused] = useState(false);
  const car = sizes.button.height > 48;
  return (
    <TextInput
      value={value}
      accessibilityLabel={label}
      keyboardType="numeric"
      selectTextOnFocus
      maxLength={6}
      onChangeText={onChange}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.box,
        car && styles.boxCar,
        {
          fontSize: car ? sizes.fs.body : sizes.fs.label,
          color: t.onSurface,
          backgroundColor: t.well,
          borderColor: bad ? t.bad : focused ? t.primary : t.outlineVariant,
        },
      ]}
    />
  );
}

interface Form {
  unit: PressureUnit;
  texts: ReturnType<typeof toTexts>;
}

export default function TyreLimitsCard() {
  const fold = useCardFold('never');
  const t = usePageColors();
  const { data, error } = useRead(['tyreLimits'], getTyreLimits);
  /** Null: as the car has them. */
  const [draft, setForm] = useState<Form | null>(null);
  const known = data?.pressureUnit ?? 'psi';
  const form: Form =
    draft ??
    (data?.limits
      ? { unit: known, texts: toTexts(data.limits, known) }
      : { unit: 'psi', texts: toTexts(DEFAULTS, 'psi') });
  const [bad, setBad] = useState<TyreField[]>([]);
  const [said, setHint] = useState<string | null>(null);
  const hint = said ?? (error && !data ? tr('notif.tyre_load_failed') : '');
  const [busy, setBusy] = useState(false);
  const { unit, texts } = form;

  const showUnit = (to: PressureUnit) =>
    setForm(f => {
      const now = f ?? form;
      return { unit: to, texts: convert(now.texts, now.unit, to) };
    });
  const pickUnit = async (to: PressureUnit) => {
    if (to === unit) return;
    showUnit(to);
    try {
      const r = await saveTyreLimits({ pressureUnit: to });
      if (!r?.success) throw new Error();
      showToast(tr('notif.tyre_unit_saved'), 'success');
    } catch {
      showUnit(unit);
      showToast(tr('notif.tyre_unit_save_failed'), 'error');
    }
  };

  const type = (field: TyreField, text: string) => {
    const next = { ...texts, [field]: text };
    setForm({ unit, texts: next });
    // Typing only ever clears a red field; half a number is not a mistake yet.
    const r = check(next, unit);
    setBad(b => b.filter(f => 'bad' in r && r.bad.includes(f)));
  };

  const say = (error: string) => {
    setHint(error);
    showToast(error, 'error');
  };
  const save = async () => {
    const r = check(texts, unit);
    if ('error' in r) {
      setBad(r.bad);
      return say(r.error);
    }
    setBad([]);
    setHint('');
    setBusy(true);
    try {
      const reply = await saveTyreLimits(r.limits);
      if (!reply?.success)
        return say(reply?.error || tr('notif.tyre_save_failed'));
      // The car may have clamped them.
      const kept = reply.limits;
      if (kept)
        setForm(f => {
          const to = f?.unit ?? unit;
          return { unit: to, texts: toTexts(kept, to) };
        });
      showToast(tr('notif.tyre_saved'), 'success');
    } catch {
      say(tr('notif.tyre_save_failed'));
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    setForm({ unit, texts: toTexts(DEFAULTS, unit) });
    setBad([]);
    setHint(tr('notif.tyre_reset_hint'));
  };

  const box = (field: TyreField, label: string) => (
    <NumberBox
      value={texts[field]}
      label={tr(`notif.tyre_${label}_limit_aria`)}
      bad={bad.includes(field)}
      onChange={text => type(field, text)}
    />
  );
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  const unitText = <Text style={[small, styles.unit]}>{UNIT_LABEL[unit]}</Text>;
  return (
    <WCard
      icon={GaugeIcon}
      fold={fold}
      title={tr('notif.tyre_limits')}
      desc={tr('notif.tyre_limits_sub')}
    >
      <ChoiceRow
        wide
        name={tr('notif.tyre_unit')}
        desc={tr('notif.tyre_unit_limits_note')}
        plain
        options={UNITS}
        value={unit}
        onChange={pickUnit}
      />
      {(['front', 'rear'] as const).map(axle => (
        <SettingRow
          wide
          key={axle}
          name={tr(`notif.tyre_${axle}`)}
          desc={tr('notif.tyre_axle_note')}
          control={
            <View style={styles.range}>
              {box(`${axle}Low`, `${axle}_low`)}
              <Text style={small}>–</Text>
              {box(`${axle}High`, `${axle}_high`)}
              {unitText}
            </View>
          }
        />
      ))}
      <SettingRow
        wide
        last
        name={tr('notif.tyre_critical')}
        desc={tr('notif.tyre_critical_note')}
        control={
          <View style={styles.range}>
            {box('criticalLow', 'critical_low')}
            {unitText}
          </View>
        }
      />
      <View style={styles.actions}>
        <Text accessibilityLiveRegion="polite" style={[small, styles.hint]}>
          {hint}
        </Text>
        <WButton
          quiet
          height={sizes.button.height > 48 ? 56 : 40}
          label={tr('notif.tyre_reset')}
          disabled={busy}
          onPress={reset}
        />
        <WButton
          height={sizes.button.height > 48 ? 56 : 40}
          label={tr('common.save')}
          disabled={busy}
          onPress={save}
        />
      </View>
    </WCard>
  );
}

const styles = StyleSheet.create({
  range: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  box: {
    width: 76,
    height: 44,
    paddingHorizontal: 8,
    paddingVertical: 0,
    borderWidth: 1,
    borderRadius: 8,
    textAlign: 'center',
    fontFamily: 'monospace',
  },
  boxCar: { width: 88, height: 56 },
  unit: { minWidth: 28 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  hint: { flexGrow: 1, flexShrink: 1, flexBasis: 200 },
});
