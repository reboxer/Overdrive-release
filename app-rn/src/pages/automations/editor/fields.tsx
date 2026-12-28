// Shared: one field of a step, as the car describes it.
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { FieldSpec, StepOption, Value } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import InfoNote from '@components/feedback/InfoNote';
import SelectField from '@components/forms/SelectField';
import TextInputField from '@components/forms/TextInputField';
import TimePicker from '@components/forms/TimePicker';
import { useWebTokens } from '@theme/webTokens';
import {
  loadList,
  useAutomations,
  type ListKind,
} from '@features/automations/automationsStore';
import {
  enumChoices,
  missing,
  withCurrent,
  type Choice,
} from '@features/automations/rules/schema';
import { fieldWrong } from '@features/automations/rules/steps';

export interface FieldProps {
  spec: FieldSpec;
  value: Value;
  onChange: (value: Value) => void;
}

/** As wide as its row gives it; a wide one takes the row. */
export function Cell({
  wide,
  children,
}: {
  wide?: boolean;
  children: React.ReactNode;
}) {
  return <View style={wide ? styles.wide : styles.cell}>{children}</View>;
}

export function Select({
  label,
  options,
  value,
  onChange,
  invalid,
}: {
  label: string;
  options: Choice[];
  value: Value;
  onChange: (value: string) => void;
  invalid?: boolean;
}) {
  return (
    <SelectField
      stretch
      label={label}
      placeholder={label}
      options={options}
      value={String(value ?? '')}
      invalid={invalid}
      onChange={onChange}
    />
  );
}

/** One of the car's own things: an app, a sound, a seat position. */
function FromList({ spec, value, onChange }: FieldProps) {
  const kind = spec.type as ListKind;
  const list = useAutomations(s => s.lists[kind]);
  useEffect(() => {
    if (!useAutomations.getState().lists[kind]) loadList(kind);
  }, [kind]);
  const gone = (v: string) => {
    if (!list || kind === 'app') return v;
    return kind === 'savedSeatPosition'
      ? `${v} (${tr('automation.position_missing')})`
      : missing(v);
  };
  return (
    <Select
      label={spec.label}
      options={withCurrent(list ?? [], value, gone)}
      value={value}
      invalid={!value}
      onChange={onChange}
    />
  );
}

/** A whole number; anything else typed stays as text, marked wrong. */
const typed = (text: string): Value =>
  /^-?\d+$/.test(text.trim()) ? parseInt(text, 10) : text;

function Colours({ spec, value, onChange }: FieldProps) {
  const t = useWebTokens();
  const size = sizes.button.height > 48 ? 40 : 28;
  return (
    <View accessibilityRole="radiogroup" style={styles.colours}>
      {(spec.colourCodes ?? []).map((colour, i) => {
        const on = Number(value) === i + 1;
        return (
          <Pressable
            key={i}
            accessibilityRole="radio"
            accessibilityLabel={colour}
            aria-checked={on}
            onPress={() => onChange(i + 1)}
            style={[
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: colour,
                borderColor: on ? t.onSurface : 'transparent',
              },
              styles.colour,
            ]}
          />
        );
      })}
    </View>
  );
}

const NO_SIGNALS: StepOption[] = [];

export default function Field({ spec, value, onChange }: FieldProps) {
  const invalid = fieldWrong(spec, value, NO_SIGNALS);
  switch (spec.type) {
    case 'enum':
      return (
        <Select
          label={spec.label}
          options={enumChoices(spec, value)}
          value={value}
          invalid={invalid}
          onChange={onChange}
        />
      );
    case 'string':
      return (
        <>
          <TextInputField
            stretch
            label={spec.label}
            placeholder={spec.label}
            value={String(value ?? '')}
            maxLength={spec.maxLength}
            lines={(spec.maxLength ?? Infinity) > 64 ? 4 : undefined}
            invalid={invalid}
            onChangeText={onChange}
          />
          {!!spec.warning && <InfoNote warning text={spec.warning} />}
        </>
      );
    case 'int':
      return (
        <TextInputField
          stretch
          keyboardType="numeric"
          label={spec.label}
          placeholder={spec.label}
          value={String(value ?? '')}
          invalid={invalid}
          onChangeText={text => onChange(typed(text))}
        />
      );
    case 'colour':
      return <Colours spec={spec} value={value} onChange={onChange} />;
    case 'time': {
      const minutes = typeof value === 'number' ? value : -60;
      return (
        <TimePicker
          everyMinute
          label={spec.label}
          hour={Math.floor(minutes / 60)}
          min={minutes < 0 ? -1 : minutes % 60}
          invalid={invalid}
          onChange={(h, m) => onChange(h * 60 + m)}
        />
      );
    }
    case 'app':
    case 'savedSeatPosition':
    case 'audio':
    case 'actionGroup':
    case 'automationRef':
      return <FromList spec={spec} value={value} onChange={onChange} />;
    default:
      return (
        <TextInputField
          stretch
          disabled
          value=""
          placeholder={spec.label || tr('automation.unsupported_input')}
        />
      );
  }
}

/** Takes the whole row. */
export const isWide = (spec: FieldSpec) =>
  (spec.type === 'string' && (spec.maxLength ?? Infinity) > 64) ||
  spec.type === 'colour';

const styles = StyleSheet.create({
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 },
  wide: { flexGrow: 1, flexBasis: '100%', minWidth: 0 },
  colours: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 6,
  },
  colour: { borderWidth: 3 },
});
