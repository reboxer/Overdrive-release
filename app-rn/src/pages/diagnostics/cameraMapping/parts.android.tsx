// Car: the Camera mapping dialog's building blocks (dialog_camera_mapping.xml).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, RadioButton } from 'react-native-paper';
import { tr } from '@i18n/useT';
import { useSpot } from '@hooks/spots';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import M3SwitchRow from '@components/forms/M3SwitchRow';
import { GAP, RADIUS } from '../layout';

/** An outlined card with its title, what is set now and what it is for. */
export function Panel({
  title,
  current,
  about,
  spot,
  children,
}: {
  title: string;
  current?: string;
  about?: string;
  /** Where the guide points at it. */
  spot?: string;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const ref = useSpot(spot);
  return (
    <View
      ref={ref}
      style={[
        styles.panel,
        { backgroundColor: t.surfaceContainer, borderColor: t.outlineVariant },
      ]}
    >
      <Text style={[m3.labelLarge, { color: t.onSurface }]}>{tr(title)}</Text>
      {!!current && <Note text={current} gap={2} />}
      {!!about && <Note text={tr(about)} />}
      {children}
    </View>
  );
}

export function Note({ text, gap = 6 }: { text: string; gap?: number }) {
  const t = useTheme();
  return (
    <Text style={[m3.bodySmall, { marginTop: gap, color: t.onSurfaceVariant }]}>
      {text}
    </Text>
  );
}

export function Overline({ text }: { text: string }) {
  const t = useTheme();
  return (
    <Text
      style={[m3.labelMedium, styles.overline, { color: t.onSurfaceVariant }]}
    >
      {tr(text)}
    </Text>
  );
}

export function Radios<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { value: T; label: string }[];
  /** null when none of them is set. */
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.radios}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => onChange(o.value)}
            android_ripple={{ color: t.outlineVariant }}
            style={[styles.radio, disabled && styles.off]}
          >
            <View
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              style={styles.circle}
            >
              <RadioButton.Android
                value={String(o.value)}
                status={on ? 'checked' : 'unchecked'}
                color={t.primary}
                uncheckedColor={t.primary}
              />
            </View>
            <Text style={[m3.bodyMedium, styles.flex, { color: t.onSurface }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A switch with what it does under it. */
export function SwitchNote({
  label,
  about,
  ...row
}: {
  label: string;
  about: string;
  value: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.switch}>
      <M3SwitchRow label={tr(label)} {...row} />
      <Note text={tr(about)} gap={2} />
    </View>
  );
}

/** An Action at the end of its card. */
export const EndAction = (props: React.ComponentProps<typeof Action>) => (
  <View style={styles.end}>
    <Action {...props} />
  </View>
);

export function Action({
  label,
  text,
  onPress,
  disabled,
}: {
  label: string;
  /** Only words, without a fill. */
  text?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Button
      mode={text ? 'text' : 'contained'}
      onPress={onPress}
      disabled={disabled}
      buttonColor={text ? undefined : t.primary}
      textColor={text ? t.primary : t.onPrimary}
      style={styles.button}
      contentStyle={styles.buttonContent}
      labelStyle={[m3.labelLarge, text ? styles.textLabel : styles.buttonLabel]}
    >
      {tr(label)}
    </Button>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  off: { opacity: 0.38 },
  panel: {
    marginTop: GAP,
    padding: 14,
    borderWidth: 1,
    borderRadius: RADIUS,
  },
  overline: { letterSpacing: 0.7, textTransform: 'uppercase' },
  radios: { marginTop: 8 },
  radio: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  circle: { width: 32, marginEnd: 8, alignItems: 'center' },
  switch: { marginTop: 12 },
  // A MaterialButton is 40 high in a 48-high touch area.
  button: { minWidth: 88, marginVertical: 4, borderRadius: RADIUS },
  end: { alignSelf: 'flex-end', marginTop: 8 },
  buttonContent: { height: 40 },
  buttonLabel: { marginHorizontal: 24, marginVertical: 0 },
  textLabel: { marginHorizontal: 16, marginVertical: 0 },
});
