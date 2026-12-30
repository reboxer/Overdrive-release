// Shared: choosing a signal, with what it reads now; and a value that may come from a signal or a variable.
import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { StepOption, Value } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import TextInputField from '@components/forms/TextInputField';
import { usePageColors } from '@theme/colors';
import { useAutomations } from '@features/automations/automationsStore';
import {
  missing,
  optionLabel,
  optionsOf,
  stepChoices,
  withCurrent,
} from '@features/automations/rules/schema';
import {
  fromSignal,
  fromVariable,
  isText,
  liveValue,
  newAddress,
  readAddress,
  signalOption,
  signalValues,
  sourceOf,
  writeAddress,
} from '@features/automations/rules/signals';
import { valueWrong } from '@features/automations/rules/steps';
import Field, { Cell, Select, type FieldProps } from './fields';
import ZoneField from './ZoneField';

/** What the signal reads now, and what it can be. */
function SignalHint({ address }: { address: string }) {
  const t = usePageColors();
  const { now, signals } = useAutomations(
    useShallow(s => ({
      now: liveValue(address, s.now),
      signals: optionsOf(s.schema, 'conditions'),
    })),
  );
  if (!address) return null;
  const say = (key: string) => tr(`automation.signal_${key}`);
  const option = signalOption(address, signals);
  const values = signalValues(address, signals);
  const spec = option?.value;
  const known = values?.find(v => v.id === String(now));
  const reads =
    now === undefined || now === null
      ? say('unknown')
      : now === ''
      ? say('empty')
      : known
      ? `${optionLabel(known)} (${now})`
      : String(now);
  const range = values
    ? `${say('allowed')} ${values.map(optionLabel).join(' · ')}`
    : spec?.type === 'int' && spec.min !== undefined && spec.max !== undefined
    ? tr('automation.signal_range', { 0: spec.min, 1: spec.max })
    : isText(address, signals)
    ? say('text_valued')
    : '';
  const text = { color: t.onSurfaceVariant, fontSize: sizes.fs.caption };
  return (
    <View style={[styles.hint, { backgroundColor: t.well }]}>
      <Text style={text}>
        {say('now')}
        {'  '}
        <Text style={[styles.now, { color: t.onSurface }]}>{reads}</Text>
      </Text>
      {!!range && <Text style={text}>{range}</Text>}
      {!!option?.mqtt && (
        <Text style={[text, styles.mono]}>
          {tr('automation.signal_mqtt', { 0: option.mqtt })}
        </Text>
      )}
    </View>
  );
}

/** Which signal, and which of its parts (a door, a unit). */
export function SignalField({
  options,
  address,
  onChange,
  gone = v => v,
}: {
  options: StepOption[];
  address: string;
  onChange: (address: string) => void;
  /** What one this car doesn't have is called. */
  gone?: (signal: string) => string;
}) {
  const { signal, attrs } = readAddress(address);
  const fields = options.find(o => o.id === signal)?.variables ?? [];
  return (
    <View style={styles.stack}>
      <Select
        search
        label={tr('automation.cond_signal_placeholder')}
        options={withCurrent(stepChoices(options), signal, gone)}
        value={signal}
        invalid={!signal}
        onChange={next =>
          onChange(
            newAddress(next, options.find(o => o.id === next)?.variables),
          )
        }
      />
      {fields.length > 0 && (
        <View style={styles.row}>
          {fields.map(f => (
            <Cell key={f.id}>
              <Field
                spec={signal === 'variable' ? { ...f, required: true } : f}
                value={attrs[f.id]}
                onChange={value =>
                  onChange(
                    writeAddress(
                      { signal, attrs: { ...attrs, [f.id]: value } },
                      fields,
                    ),
                  )
                }
              />
            </Cell>
          ))}
        </View>
      )}
      <SignalHint address={address} />
    </View>
  );
}

const SOURCES = ['value', 'var', 'signal'] as const;

/** `signals`: those it may come from. `self`: the condition it belongs to. */
export function ValueField({
  spec,
  value,
  onChange,
  signals,
  self,
}: FieldProps & { signals: StepOption[]; self?: string }) {
  const t = usePageColors();
  const from = sourceOf(value);
  /** Back from a variable or a signal: what it was before. */
  const literal = useRef<Value>(undefined);
  useEffect(() => {
    if (from.kind === 'value') literal.current = value;
  }, [from.kind, value]);
  if (self === 'locationZone' && spec.id === 'zone')
    return <ZoneField spec={spec} value={value} onChange={onChange} />;
  const pick = (kind: (typeof SOURCES)[number]) => {
    if (kind === from.kind) return;
    if (kind === 'var') onChange(fromVariable(''));
    else if (kind === 'signal') onChange(fromSignal(''));
    else onChange(literal.current ?? (spec.type === 'string' ? '' : undefined));
  };
  return (
    <View style={styles.stack}>
      <View style={[styles.sources, { backgroundColor: t.well }]}>
        {SOURCES.filter(s => s !== 'signal' || signals.length > 0).map(s => {
          const on = s === from.kind;
          return (
            <Pressable
              key={s}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => pick(s)}
              style={[
                styles.source,
                sizes.button.height > 48 && styles.carSource,
                on && { backgroundColor: t.secondaryContainer },
              ]}
            >
              <Text
                style={{
                  color: on ? t.onSecondaryContainer : t.onSurfaceVariant,
                  fontSize: sizes.fs.caption,
                }}
              >
                {tr(`automation.cond_mode_${s}`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {from.kind === 'var' ? (
        <TextInputField
          stretch
          maxLength={40}
          label={tr('automation.cond_var_placeholder')}
          placeholder={tr('automation.cond_var_placeholder')}
          value={from.name}
          invalid={valueWrong(spec, value, signals)}
          onChangeText={name => onChange(fromVariable(name.trim()))}
        />
      ) : from.kind === 'signal' ? (
        <SignalField
          options={signals}
          address={from.address}
          onChange={address => onChange(fromSignal(address))}
          gone={missing}
        />
      ) : (
        <Field spec={spec} value={value} onChange={onChange} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  hint: { gap: 2, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8 },
  now: { fontWeight: '600' },
  mono: { fontFamily: 'monospace' },
  sources: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'flex-start',
    gap: 2,
    padding: 2,
    borderRadius: 8,
  },
  source: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 6 },
  carSource: { paddingVertical: 12, paddingHorizontal: 18 },
});
