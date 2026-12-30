// Shared: one field of a step, as the car describes it.
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { FieldSpec, StepOption, Value } from '@api/endpoints/automation';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import InfoNote from '@components/feedback/InfoNote';
import SmallChips from '@components/forms/SmallChips';
import SelectField from '@components/forms/SelectField';
import TextInputField from '@components/forms/TextInputField';
import TimePicker from '@components/forms/TimePicker';
import { usePageColors } from '@theme/colors';
import {
  loadList,
  useAutomations,
  type ListKind,
} from '@features/automations/automationsStore';
import {
  enumChoices,
  missing,
  optionLabel,
  withCurrent,
  type Choice,
} from '@features/automations/rules/schema';
import {
  accentValue,
  fieldWrong,
  isHex,
} from '@features/automations/rules/steps';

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
  search,
}: {
  label: string;
  options: Choice[];
  /** A long one can be searched. */
  search?: boolean;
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
      search={search}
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
      options={withCurrent(
        spec.any
          ? [
              { value: 'any', label: tr('automation.position_any') },
              ...(list ?? []),
            ]
          : list ?? [],
        value,
        gone,
      )}
      value={value}
      invalid={!value}
      onChange={onChange}
    />
  );
}

/** A whole number; anything else typed stays as text, marked wrong. */
const typed = (text: string): Value =>
  /^-?\d+$/.test(text.trim()) ? parseInt(text, 10) : text;

function Swatch({
  colour,
  label = colour,
  on,
  onPress,
}: {
  colour: string;
  label?: string;
  on: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  const size = sizes.button.height > 48 ? 40 : 28;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={on}
      onPress={onPress}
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
}

function Colours({ spec, value, onChange }: FieldProps) {
  return (
    <View accessibilityRole="radiogroup" style={styles.colours}>
      {(spec.colourCodes ?? []).map((colour, i) => (
        <Swatch
          key={i}
          colour={colour}
          on={Number(value) === i + 1}
          onPress={() => onChange(i + 1)}
        />
      ))}
    </View>
  );
}

/** The launcher's accent: what it follows, the launcher's own colours, then the car's. */
function Accent({ spec, value, onChange }: FieldProps) {
  const t = usePageColors();
  const options = spec.options ?? [];
  const now = accentValue(spec, value);
  const codes = (spec.colourCodes ?? []).map(c => c.toUpperCase());
  // A saved colour this car doesn't have stays in sight.
  if (isHex(now) && !codes.includes(now)) codes.push(now);
  return (
    <View accessibilityRole="radiogroup">
      <SmallChips
        options={options
          .filter(o => !o.swatch)
          .map(o => ({ key: o.id, label: optionLabel(o) }))}
        selected={[now]}
        onToggle={onChange}
      />
      <View style={styles.colours}>
        {options.map(
          o =>
            o.swatch && (
              <Swatch
                key={o.id}
                colour={o.swatch}
                label={optionLabel(o)}
                on={now === o.id}
                onPress={() => onChange(o.id)}
              />
            ),
        )}
      </View>
      {codes.length > 0 && (
        <>
          <Text
            style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}
          >
            {spec.coloursLabel}
          </Text>
          <View style={styles.colours}>
            {codes.map(c => (
              <Swatch
                key={c}
                colour={c}
                on={now === c}
                onPress={() => onChange(c)}
              />
            ))}
          </View>
        </>
      )}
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
    case 'accent':
      return <Accent spec={spec} value={value} onChange={onChange} />;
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
  spec.type === 'colour' ||
  spec.type === 'accent';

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
