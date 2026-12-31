// Shared: a dashboard button that starts the climate for a while.
import { SelectRow } from '@components/rows/controlRows';
import ActionRow from '@components/buttons/ActionRow';
import FormField from '@components/forms/FormField';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import type { KeyAction, QuickControl } from '@api/endpoints/keymap';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { km } from './actionText';
import { saveQuick, useKeymap } from './keymapStore';
import { Hint } from './parts';
import { ClimatePulseIcon } from '@components/icons/lineIcons';
import { CheckIcon } from '@components/icons/lucide';

const PATH = '/api/vehicle/climate-preset';
export const isClimatePreset = (a: KeyAction) =>
  a.kind === 'api' && a.id === 'climate_preset' && a.path === PATH;

const KEEP = 'keep';
const NEW = {
  name: '',
  temp: '22',
  durationMinutes: '20',
  airflowMode: '2',
  fanLevel: KEEP,
  driverHeat: KEEP,
  passengerHeat: KEEP,
};
type Preset = typeof NEW;

const MINUTES = ['10', '15', '20', '25', '30'];
const LEVELS = ['1', '2', '3', '4', '5', '6', '7'];
const AIRFLOW: Record<string, string> = {
  1: 'airflow_face',
  2: 'airflow_face_feet',
  3: 'airflow_feet',
  4: 'airflow_feet_windscreen',
  5: 'airflow_windscreen',
  6: 'airflow_face_feet_windscreen',
  7: 'airflow_face_windscreen',
};
const HEAT: Record<string, string> = {
  off: 'off',
  low: 'climate_preset_level_1',
  high: 'climate_preset_level_2',
};

/** null when its settings can't be read. */
export function presetOf(q: QuickControl): Preset | null {
  try {
    const b = JSON.parse(q.action.body ?? '');
    if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
    const text = (v: unknown, none: string) => (v == null ? none : String(v));
    return {
      name: q.label,
      temp: text(b.temp, ''),
      durationMinutes: text(b.durationMinutes, '20'),
      airflowMode: text(b.airflowMode, KEEP),
      fanLevel: text(b.fanLevel, KEEP),
      driverHeat: text(b.driverHeat, KEEP),
      passengerHeat: text(b.passengerHeat, KEEP),
    };
  } catch {
    return null;
  }
}

/** The button's action, or the text key of the first thing wrong. */
function actionOf(p: Preset): KeyAction | string {
  const temp = p.temp.trim() ? Number(p.temp) : NaN;
  if (!p.name.trim()) return 'climate_preset_need_name';
  if (!Number.isInteger(temp) || temp < 17 || temp > 31)
    return 'climate_preset_invalid_temp';
  if (!MINUTES.includes(p.durationMinutes))
    return 'climate_preset_invalid_duration';
  if ([p.driverHeat, p.passengerHeat].some(h => h !== KEEP && !HEAT[h]))
    return 'climate_preset_invalid_seat_heat';
  if (p.airflowMode !== KEEP && !AIRFLOW[p.airflowMode])
    return 'climate_preset_invalid_airflow';
  if (p.fanLevel !== KEEP && !LEVELS.includes(p.fanLevel))
    return 'climate_preset_invalid_fan_speed';
  return {
    kind: 'api',
    id: 'climate_preset',
    method: 'POST',
    path: PATH,
    body: JSON.stringify({
      temp,
      durationMinutes: Number(p.durationMinutes),
      driverHeat: p.driverHeat,
      passengerHeat: p.passengerHeat,
      ...(p.airflowMode !== KEEP && { airflowMode: Number(p.airflowMode) }),
      ...(p.fanLevel !== KEEP && { fanLevel: Number(p.fanLevel) }),
    }),
  };
}

export default function ClimatePreset({
  editing,
  onDone,
}: {
  /** The button to change; null adds one. */
  editing: QuickControl | null;
  onDone: () => void;
}) {
  const busy = useKeymap(s => s.quickSaving);
  const [preset, setPreset] = useState(
    () => (editing && presetOf(editing)) ?? NEW,
  );

  const save = async () => {
    const action = actionOf(preset);
    if (typeof action === 'string') return showToast(km(action), 'error');
    if (!(await saveQuick(preset.name.trim(), action, editing?.id))) return;
    if (editing) onDone();
    else setPreset(p => ({ ...p, name: '' }));
  };
  const select = (
    key: Exclude<keyof Preset, 'name' | 'temp'>,
    title: string,
    options: [value: string, text: string][],
    desc?: string,
    last = false,
  ) => (
    <SelectRow
      last={last}
      name={km(title)}
      desc={desc && km(desc)}
      value={preset[key]}
      onChange={v => setPreset({ ...preset, [key]: v })}
      options={options.map(([value, text]) => ({ value, label: km(text) }))}
    />
  );
  const keep: [string, string] = [KEEP, 'climate_preset_keep'];
  const heat = [keep, ...Object.entries(HEAT)];
  return (
    <WCard
      icon={ClimatePulseIcon}
      title={km(editing ? 'climate_preset_edit' : 'climate_preset_title')}
    >
      <Hint text={km('climate_preset_desc')} />
      <FormField
        inside
        label={km('climate_preset_name')}
        maxLength={40}
        value={preset.name}
        onChangeText={name => setPreset({ ...preset, name })}
      />
      <SettingRow
        name={km('climate_preset_temp')}
        desc={km('climate_preset_temp_hint')}
        control={
          <TextInputField
            width={96}
            keyboardType="numeric"
            value={preset.temp}
            onChangeText={temp => setPreset({ ...preset, temp })}
          />
        }
      />
      {select(
        'durationMinutes',
        'climate_preset_duration',
        MINUTES.map(m => [m, `climate_preset_minutes_${m}`]),
      )}
      {select(
        'airflowMode',
        'climate_preset_airflow',
        [keep, ...Object.entries(AIRFLOW)],
        'climate_preset_airflow_hint',
      )}
      {select(
        'fanLevel',
        'climate_preset_fan_speed',
        [
          keep,
          ...LEVELS.map((n): [string, string] => [
            n,
            `climate_preset_fan_level_${n}`,
          ]),
        ],
        'climate_preset_fan_speed_hint',
      )}
      {select('driverHeat', 'climate_preset_driver_heat', heat)}
      {select(
        'passengerHeat',
        'climate_preset_passenger_heat',
        heat,
        undefined,
        true,
      )}
      <ActionRow style={styles.buttons}>
        <WButton
          full
          disabled={busy}
          icon={CheckIcon}
          label={km(editing ? 'save_changes' : 'climate_preset_save')}
          onPress={save}
        />
        {editing && (
          <WButton
            full
            secondary
            disabled={busy}
            label={tr('common.cancel')}
            onPress={onDone}
          />
        )}
      </ActionRow>
    </WCard>
  );
}

const styles = StyleSheet.create({
  buttons: { marginTop: 12 },
  flex: { flex: 1 },
});
