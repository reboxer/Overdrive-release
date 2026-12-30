// Browser: the edit panel's building blocks: sections, named properties, choices, numbers and colours.
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { sizes } from '@theme/sizes';
import PillTabs from '@components/buttons/PillTabs';
import SliderTrack from '@components/forms/SliderTrack';
import TextInputField from '@components/forms/TextInputField';
import { hint } from '@platform/hint';
import { gradient } from '@theme/surface';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import Note from '@components/feedback/Note';
import { useBuilder } from './builderStore';
import { COLOURS, css } from './engine/colour';
import { shownNumber } from './signals';
import { say, sayOr } from './text';

export function Heading({ children }: { children: string }) {
  const t = usePageColors();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.heading, { color: t.onSurfaceVariant }]}
    >
      {children}
    </Text>
  );
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Heading>{title}</Heading>
      {children}
    </View>
  );
}

/** One property: its name, what it means, and its control. */
export function Prop({
  label,
  hint,
  end,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  /** At the end of the name's line. */
  end?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  return (
    <View style={styles.prop}>
      <View style={styles.name}>
        <Text
          style={[
            styles.label,
            { color: t.onSurface, fontSize: sizes.fs.body },
          ]}
        >
          {label}
        </Text>
        {end}
      </View>
      {!!hint && <Note>{hint}</Note>}
      {children}
    </View>
  );
}

export function Seg<V extends string | number>({
  options,
  value,
  onChange,
  label,
  small,
  stretch,
}: {
  options: readonly (readonly [V, string])[];
  value: V | null;
  onChange: (value: V) => void;
  label?: string;
  small?: boolean;
  stretch?: boolean;
}) {
  const pills = (
    <PillTabs<V>
      options={options.map(([v, text]) => ({ value: v, label: text }))}
      value={value}
      onChange={onChange}
      height={small ? 32 : 38}
      padH={12}
      font={sizes.fs.label}
      stretch={stretch}
      plain
    />
  );
  return (
    <View role="group" aria-label={label} style={!stretch && styles.seg}>
      {stretch ? (
        pills
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {pills}
        </ScrollView>
      )}
    </View>
  );
}

/** Typed with either decimal mark; null when empty, undefined while it isn't a number. */
function typed(text: string): number | null | undefined {
  if (!text.trim()) return null;
  const n = Number(text.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

export function NumberInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | undefined;
  /** null: emptied. */
  onChange: (value: number | null) => void;
}) {
  return (
    <TextInputField
      width={84}
      keyboardType="numeric"
      label={label}
      value={value === undefined ? '' : shownNumber(String(value))}
      onChangeText={text => {
        const n = typed(text);
        if (n !== undefined) onChange(n);
      }}
    />
  );
}

export function NumberSlider({
  label,
  range: [min, max, step],
  value,
  rest = min,
  onChange,
}: {
  label: string;
  range: [number, number, number];
  value: number | undefined;
  /** Where the thumb is without a value. */
  rest?: number;
  onChange: (value: number | null) => void;
}) {
  return (
    <View style={styles.slider}>
      <SliderTrack
        label={label}
        min={min}
        max={max}
        step={step}
        value={clamp(value ?? rest, min, max)}
        // Steps of 0.05 leave a tail of digits.
        onChange={v => onChange(Number(v.toFixed(4)))}
        style={styles.track}
      />
      <NumberInput label={label} value={value} onChange={onChange} />
    </View>
  );
}

export const PALETTE = [
  'glowAccent',
  'glowGood',
  'glowWarn',
  'glowDanger',
  'regen',
  'fuel',
  'accent',
  'good',
  'warn',
  'danger',
  'text',
  'text2',
  'text3',
  'etch',
  'white',
];

function Swatch({
  label,
  title = label,
  on,
  face,
  onPress,
}: {
  label: string;
  title?: string;
  on: boolean;
  face: ViewStyle;
  onPress: () => void;
}) {
  const t = usePageColors();
  return (
    <Pressable
      ref={hint(title)}
      accessibilityRole="button"
      aria-label={label}
      aria-pressed={on}
      onPress={onPress}
      style={[
        styles.swatch,
        { borderColor: t.outlineVariant },
        on && { boxShadow: `0 0 0 2px ${t.tile}, 0 0 0 4px ${t.onSurface}` },
        face,
      ]}
    />
  );
}

/** The theme's colours; `none` offers no colour too, and says whether that is chosen. */
export function Swatches({
  value,
  none,
  onPick,
}: {
  value: unknown;
  none?: boolean;
  onPick: (name: string) => void;
}) {
  const t = usePageColors();
  const look = useBuilder(s => s.look);
  return (
    <View style={styles.swatches}>
      {none !== undefined && (
        <Swatch
          label={say('colour_none')}
          on={none}
          onPress={() => onPick('none')}
          face={gradient(
            `repeating-linear-gradient(45deg, ${t.well} 0 4px, ${t.wellStrong} 4px 8px)`,
          )}
        />
      )}
      {PALETTE.map(name => {
        const label = sayOr(`colour_name.${name}`, name);
        return (
          <Swatch
            key={name}
            label={label}
            // Formulas use the short name.
            title={label === name ? name : `${label} (${name})`}
            on={value === name}
            onPress={() => onPick(name)}
            face={{ backgroundColor: css(COLOURS[look][name]) }}
          />
        );
      })}
    </View>
  );
}

/** A choice to tap on or off, or one of a few. */
export function Chip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole="button"
      aria-pressed={on}
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: on ? t.secondaryContainer : t.well },
      ]}
    >
      <Text
        style={[
          styles.label,
          {
            color: on ? t.onSecondaryContainer : t.onSurfaceVariant,
            fontSize: sizes.fs.label,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export const Chips = ({ children }: { children: React.ReactNode }) => (
  <View style={styles.chips}>{children}</View>
);

const styles = StyleSheet.create({
  heading: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  section: { gap: 10, marginTop: 20 },
  prop: { gap: 6, minWidth: 0, paddingVertical: 4 },
  name: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: { fontWeight: '600' },
  seg: { maxWidth: '100%', alignSelf: 'flex-start' },
  slider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  track: { flex: 1, minWidth: 0 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 4 },
  swatch: { width: 30, height: 30, borderWidth: 1, borderRadius: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
  },
});
