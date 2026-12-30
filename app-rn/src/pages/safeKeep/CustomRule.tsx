// Shared: a rule put together by hand: network, car, hours and extra conditions.
import SmallChips from '@components/forms/SmallChips';
import ActionRow from '@components/buttons/ActionRow';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Condition, Rule } from '@api/endpoints/safeKeep';
import SelectField from '@components/forms/SelectField';
import SettingRow from '@components/rows/SettingRow';
import TextInputField from '@components/forms/TextInputField';
import TimePicker from '@components/forms/TimePicker';
import WButton from '@components/buttons/WButton';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import {
  COMPARE_SIGNS,
  COMPARE_WORDS,
  CONDITIONS,
  DAYS,
  newCondition,
  valueName,
} from './lanes';
import { RoundButton, Sub } from './parts';
import { sk } from '@features/safeKeep/safeKeepText';
import { XIcon } from '@components/icons/lucide';

const choices = (prefix: string, values: string[]) =>
  values.map(value => ({ value, label: sk(`${prefix}_${value}`) }));
const number = (text: string) =>
  Math.max(0, parseFloat(text.replace(',', '.')) || 0);

function ConditionRow({
  condition: c,
  onChange,
  onRemove,
}: {
  condition: Condition;
  onChange: (c: Condition) => void;
  onRemove: () => void;
}) {
  const kind = CONDITIONS[c.type] ?? CONDITIONS.power;
  const set = (value: string | number) => onChange({ ...c, value });
  const minutes = Number(c.value) || 0;
  const words = kind.kind === 'enum' || kind.kind === 'text';
  return (
    <View style={styles.condition}>
      <SelectField
        label={sk('conditions')}
        options={Object.entries(CONDITIONS).map(([value, x]) => ({
          value,
          label: sk(x.label),
        }))}
        value={c.type}
        onChange={type => onChange(newCondition(type))}
      />
      <SelectField
        width={92}
        label={sk('match')}
        options={
          words
            ? COMPARE_WORDS.map(o => ({ ...o, label: sk(o.label) }))
            : COMPARE_SIGNS
        }
        value={c.comparator || 'eq'}
        onChange={comparator => onChange({ ...c, comparator })}
      />
      {kind.kind === 'enum' ? (
        <SelectField
          label={sk(kind.label)}
          options={kind.values.map(value => ({
            value,
            label: valueName(c.type, value),
          }))}
          value={String(c.value)}
          onChange={set}
        />
      ) : kind.kind === 'time' ? (
        <TimePicker
          everyMinute
          label={sk(kind.label)}
          hour={Math.floor(minutes / 60)}
          min={minutes % 60}
          onChange={(h, m) => set(h * 60 + m)}
        />
      ) : kind.kind === 'int' ? (
        <TextInputField
          width={96}
          keyboardType="numeric"
          value={String(c.value)}
          onChangeText={text => set(parseInt(text, 10) || 0)}
        />
      ) : (
        <TextInputField value={String(c.value)} onChangeText={set} />
      )}
      <RoundButton
        danger
        icon={XIcon}
        label={sk('remove')}
        onPress={onRemove}
      />
    </View>
  );
}

export default function CustomRule({
  rule: r,
  onChange,
}: {
  rule: Rule;
  onChange: (rule: Rule) => void;
}) {
  const change = (c: Partial<Rule>) => onChange({ ...r, ...c });
  const w = r.window;
  const days = w?.days?.length ? w.days : DAYS;
  const { logic = 'AND', conditions = [] } = r.advanced ?? {};
  const setConditions = (next: Condition[]) =>
    change({
      advanced: next.length ? { logic, conditions: next } : undefined,
    });
  return (
    <>
      <Sub text={sk('custom_rule')} />
      <SelectRow
        name={sk('wifi')}
        options={choices('wifi', ['any', 'home', 'off'])}
        value={r.network?.wifi || 'any'}
        onChange={wifi =>
          change({ network: { mobile: 'off', ...r.network, wifi } })
        }
      />
      <SelectRow
        name={sk('mobile')}
        options={choices('mobile', ['off', 'snapshots', 'on'])}
        value={r.network?.mobile || 'off'}
        onChange={mobile =>
          change({ network: { wifi: 'any', ...r.network, mobile } })
        }
      />
      <SelectRow
        name={sk('vehicle')}
        options={choices('vehicle', ['any', 'parked', 'driving'])}
        value={r.vehicle || 'any'}
        onChange={vehicle => change({ vehicle })}
      />
      <SwitchRow
        name={sk('charging_only')}
        value={r.charging === 'only'}
        onChange={on => change({ charging: on ? 'only' : 'any' })}
      />
      <SwitchRow
        name={sk('window')}
        value={!!w}
        onChange={on =>
          change({ window: on ? { from: 0, to: 360, days: [] } : undefined })
        }
      />
      {w && (
        <View style={styles.window}>
          {(['from', 'to'] as const).map(end => (
            <View key={end} style={styles.end}>
              <Note text={sk(end)} />
              <TimePicker
                everyMinute
                label={sk(end)}
                hour={Math.floor(w[end] / 60)}
                min={w[end] % 60}
                onChange={(h, m) =>
                  change({ window: { ...w, [end]: h * 60 + m } })
                }
              />
            </View>
          ))}
          <SmallChips
            options={DAYS.map(key => ({ key, label: sk(`day_${key}`) }))}
            selected={days}
            onToggle={(day, on) => {
              const next = DAYS.filter(d =>
                d === day ? on : days.includes(d),
              );
              // All seven are stored as none; the last one stays on, as none would mean every day.
              if (next.length)
                change({
                  window: { ...w, days: next.length === 7 ? [] : next },
                });
            }}
          />
        </View>
      )}
      <SettingRow
        name={sk('max_mbps')}
        control={
          <TextInputField
            width={96}
            keyboardType="numeric"
            value={String(r.maxMbps || 0)}
            onChangeText={text => change({ maxMbps: number(text) })}
          />
        }
      />
      <Sub text={sk('conditions')} />
      <Note text={sk('conditions_desc')} />
      {conditions.length > 0 && (
        <SelectRow
          last
          name={sk('match')}
          options={[
            { value: 'AND', label: sk('match_all') },
            { value: 'OR', label: sk('match_any') },
          ]}
          value={logic}
          onChange={next => change({ advanced: { logic: next, conditions } })}
        />
      )}
      {conditions.map((c, i) => (
        <ConditionRow
          key={i}
          condition={c}
          onChange={next =>
            setConditions(conditions.map((x, j) => (j === i ? next : x)))
          }
          onRemove={() => setConditions(conditions.filter((_, j) => j !== i))}
        />
      ))}
      <ActionRow style={styles.add}>
        <WButton
          full
          secondary
          label={sk('add_condition')}
          onPress={() =>
            setConditions([
              ...conditions,
              { ...newCondition('locationZone'), value: 'Home' },
            ])
          }
        />
      </ActionRow>
    </>
  );
}

const styles = StyleSheet.create({
  condition: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  window: { gap: 12, paddingBottom: 14 },
  end: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  add: { marginVertical: 12 },
});
