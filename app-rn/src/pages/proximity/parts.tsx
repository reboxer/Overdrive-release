// Shared: the pieces the Proximity cards are made of (.ra-*): the same sizes in the car and the browser.
import SharedNote from '@components/feedback/Note';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import TextInputField from '@components/forms/TextInputField';
import { useChanged } from '@components/cards/changed';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { say } from './proximityDraft';
import { usePageWidth } from '@components/layout/pageSize';
import Toggle from '@components/forms/Toggle';

/** The page's breakpoints: cards side by side above 820, icons and wide margins above 540. */
export function useWidth() {
  const width = usePageWidth();
  return { stacked: width <= 820, phone: width <= 540 };
}

export function Card({
  eyebrow,
  title,
  end,
  style,
  children,
}: {
  eyebrow?: string;
  title: string;
  /** At the end of the heading. */
  end?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  const { phone } = useWidth();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.tile, borderColor: t.outlineVariant },
        phone && styles.cardPhone,
        style,
      ]}
    >
      <View style={styles.heading}>
        <View style={styles.headingText}>
          {eyebrow && (
            <Text style={[styles.eyebrow, { color: t.primary }]}>
              {say(eyebrow)}
            </Text>
          )}
          <Text
            accessibilityRole="header"
            style={[
              styles.title,
              phone && styles.titlePhone,
              { color: t.onSurface },
            ]}
          >
            {title}
          </Text>
        </View>
        {end}
      </View>
      {children}
    </View>
  );
}

/** Small grey text. */
export function Hint({
  text,
  alert,
  style,
}: {
  text: string;
  alert?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = usePageColors();
  return (
    <View style={style}>
      <Text
        accessibilityRole={alert ? 'alert' : undefined}
        style={[styles.hint, { color: alert ? t.bad : t.outline }]}
      >
        {text}
      </Text>
    </View>
  );
}

/** Text on a darker box. */
export const Note = ({ text }: { text: string }) => (
  <SharedNote boxed text={text} style={styles.note} />
);

/** A setting that is on or off; the whole row switches it. */
export function Rule({
  mark,
  icon,
  title,
  desc,
  more,
  value,
  onChange,
  disabled,
  style,
}: {
  /** Tagged when it differs from the default (PageLookContext). */
  mark?: string;
  icon?: LineArt;
  title: string;
  desc: string;
  /** A second paragraph. */
  more?: string;
  value: boolean;
  onChange: (on: boolean) => void;
  disabled: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = usePageColors();
  const { phone } = useWidth();
  const changed = useChanged(mark);
  return (
    <Pressable
      // The switch is what a screen reader finds.
      accessible={false}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={[styles.rule, style]}
    >
      {icon && (
        <View style={phone ? styles.iconPhone : styles.icon}>
          <LineIcon
            icon={icon}
            size={23}
            color={t.onSurfaceVariant}
            strokeWidth={1.7}
          />
        </View>
      )}
      <View style={styles.ruleText}>
        <Text style={[styles.ruleTitle, { color: t.onSurface }]}>{title}</Text>
        {changed && (
          <Text
            style={[
              styles.tag,
              { color: t.onSurfaceVariant, backgroundColor: t.wellStrong },
            ]}
          >
            {tr('ui_mode.custom_tag')}
          </Text>
        )}
        <Text style={[styles.hint, { color: t.outline }]}>{desc}</Text>
        {more && (
          <Text style={[styles.hint, { color: t.outline }]}>{more}</Text>
        )}
      </View>
      <Toggle
        size="normal"
        value={value}
        onChange={onChange}
        disabled={disabled}
        label={title}
      />
    </Pressable>
  );
}

/** Two side by side, one below the other on a narrow page. */
export function Pair({ children }: { children: React.ReactNode }) {
  const { stacked } = useWidth();
  return (
    <View style={stacked ? styles.pairStacked : styles.pair}>
      {React.Children.map(
        children,
        child => child && <View style={!stacked && styles.half}>{child}</View>,
      )}
    </View>
  );
}

export function Field({
  label,
  unit,
  children,
  style,
}: {
  label: string;
  /** Lighter, beside the label. */
  unit?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = usePageColors();
  return (
    <View style={[styles.field, style]}>
      <Text style={[styles.fieldLabel, { color: t.onSurfaceVariant }]}>
        {label}
        {unit && (
          <Text style={[styles.unit, { color: t.outline }]}>{`  ${unit}`}</Text>
        )}
      </Text>
      {children}
    </View>
  );
}

export function NumberField({
  label,
  unit,
  value,
  onChange,
  disabled,
  style,
}: {
  label: string;
  unit?: string;
  value: string;
  onChange: (text: string) => void;
  disabled: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Field label={label} unit={unit} style={style}>
      <TextInputField
        stretch
        keyboardType="numeric"
        value={value}
        disabled={disabled}
        onChangeText={onChange}
      />
    </Field>
  );
}

export function ErrorBox({ text }: { text: string }) {
  const t = usePageColors();
  return (
    <Text
      accessibilityRole="alert"
      style={[styles.error, { color: t.bad, backgroundColor: t.badSoft }]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 22,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  cardPhone: { paddingHorizontal: 18 },
  heading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
  },
  headingText: { flexShrink: 1 },
  eyebrow: {
    marginBottom: 7,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  title: { fontSize: 19, fontWeight: '600' },
  titlePhone: { fontSize: 17 },
  hint: { fontSize: 10, lineHeight: 15.5 },
  note: { fontSize: 11, lineHeight: 17.6 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  icon: { width: 32, alignItems: 'center' },
  iconPhone: { width: 22, alignItems: 'center' },
  ruleText: { flex: 1, gap: 5 },
  tag: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 10,
    fontWeight: '600',
  },
  ruleTitle: { fontSize: 12, fontWeight: '500' },
  pair: { flexDirection: 'row', gap: 24 },
  pairStacked: { gap: 14 },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  field: { gap: 8 },
  fieldLabel: { fontSize: 11, fontWeight: '500' },
  unit: { fontSize: 10, fontWeight: '400' },
  error: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    overflow: 'hidden',
    fontSize: 13,
    lineHeight: 20,
  },
});
