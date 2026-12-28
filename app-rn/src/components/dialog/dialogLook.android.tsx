// Car: the classic dialog look (Theme.Overdrive.M3.Dialog / ThemeOverlay.Overdrive.M3.MaterialAlertDialog):
// surfaceContainerHigh, 8dp corners, HeadlineSmall title, BodyMedium message, and 48dp filled buttons with
// 8dp corners: primary on colorPrimary, the others on surfaceContainerHighest.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, RadioButton } from 'react-native-paper';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import type {
  DialogButtonProps,
  DialogItemProps,
  DialogLook,
} from './dialogLookTypes';

/** a over b at alpha, for #RRGGBB colours. */
function mix(b: string, a: string, alpha: number): string {
  const ch = (hex: string, i: number) =>
    parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map(i =>
    Math.round(ch(b, i) + (ch(a, i) - ch(b, i)) * alpha)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${out.join('')}`;
}

export function useDialogLook(): DialogLook {
  const t = useTheme();
  return {
    // MaterialAlertDialog tints its surfaceContainerHigh with primary (Material's elevation overlay): measured
    // #16372E on the dark theme, about 10% primary.
    frame: {
      backgroundColor: mix(t.surfaceContainerHigh, t.primary, 0.104),
      borderRadius: 8,
    },
    // Widget.Overdrive.M3.BottomSheet: surfaceContainerLow, 16dp top corners.
    sheet: {
      backgroundColor: t.surfaceContainerLow,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
    },
    // A MaterialAlertDialog is 45% of a landscape window less its 22dp background insets; the custom-view
    // dialogs (windowMinWidthMajor / Minor) are 68% landscape and 88% portrait, less 24dp insets.
    width: ({ width, height }, wide) => {
      const landscape = width > height;
      const w = wide
        ? width * (landscape ? 0.68 : 0.88) - 48
        : landscape
        ? width * 0.45 - 44
        : width * 0.72;
      return Math.max(280, Math.min(w, width - 48));
    },
    scrim: 'rgba(0, 0, 0, 0.32)',
    // MaterialAlertDialog tints its icon colorSecondary.
    accent: t.primary,
    iconColor: t.secondary,
    padding: 24,
    title: { ...m3.headlineSmall, color: t.onSurface },
    titleGap: 16,
    message: { ...m3.bodyMedium, color: t.onSurfaceVariant },
    actionsGap: 14,
    actionsBottom: 14,
    actionsEnd: 24,
  };
}

/** Widget.Overdrive.M3.Button.Dialog.Primary / .Neutral. */
export function DialogButton({
  label,
  primary,
  danger,
  errorLabel,
  disabled,
  onPress,
}: DialogButtonProps) {
  const t = useTheme();
  const fill = danger
    ? t.errorContainer
    : primary
    ? t.primary
    : t.surfaceContainerHighest;
  const ink = errorLabel
    ? t.error
    : danger
    ? t.onErrorContainer
    : primary
    ? t.onPrimary
    : t.onSurfaceVariant;
  return (
    <Button
      mode="contained"
      onPress={onPress}
      disabled={disabled}
      buttonColor={fill}
      textColor={ink}
      uppercase={false}
      style={styles.button}
      contentStyle={styles.buttonContent}
      labelStyle={[m3.labelLarge, styles.label]}
    >
      {label}
    </Button>
  );
}

/** A MaterialAlertDialog list row (BodyLarge), with a radio button in a single-choice list. */
export function DialogItem({
  label,
  swatch,
  selected,
  disabled,
  onPress,
}: DialogItemProps) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={styles.item}
    >
      {selected !== undefined && (
        <View style={styles.radio}>
          <RadioButton.Android
            value={label}
            status={selected ? 'checked' : 'unchecked'}
            color={t.primary}
            uncheckedColor={t.onSurfaceVariant}
            onPress={onPress}
          />
        </View>
      )}
      <Text style={[m3.bodyLarge, styles.itemText, { color: t.onSurface }]}>
        {label}
      </Text>
      {!!swatch && (
        <View style={[styles.swatch, { backgroundColor: swatch }]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 8, minWidth: 88, marginHorizontal: 4 },
  buttonContent: { height: 48 },
  label: { ...medium, marginHorizontal: 24, marginVertical: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 24,
  },
  radio: { marginStart: -8, marginEnd: 12 },
  swatch: { width: 24, height: 24, borderRadius: 12 },
  itemText: { flex: 1, paddingVertical: 12 },
});
