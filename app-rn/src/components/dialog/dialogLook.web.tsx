// Browser: the web pages' dialog (core.js BYD.utils.confirmDialog): the hero surface with a hairline border,
// 24px corners, a semibold title, and pill buttons on the well (primary or danger for the main one).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import type {
  DialogButtonProps,
  DialogItemProps,
  DialogLook,
} from './dialogLookTypes';

export function useDialogLook(): DialogLook {
  const t = usePageColors();
  const fs = sizes.fs;
  return {
    frame: {
      backgroundColor: t.tile,
      borderColor: t.outlineVariant,
      borderWidth: StyleSheet.hairlineWidth,
      borderRadius: 24,
    },
    sheet: {
      backgroundColor: t.tile,
      borderColor: t.outlineVariant,
      borderWidth: StyleSheet.hairlineWidth,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
    },
    width: ({ width }, wide) => Math.min(wide ? 720 : 520, width - 48),
    scrim: 'rgba(0, 0, 0, 0.55)',
    accent: t.primary,
    iconColor: t.primary,
    padding: 24,
    title: { color: t.onSurface, fontSize: fs.body * 1.15, fontWeight: '600' },
    titleGap: 12,
    message: {
      color: t.onSurfaceVariant,
      fontSize: fs.label,
      lineHeight: fs.label * 1.5,
    },
    actionsGap: 24,
    actionsBottom: 24,
    actionsEnd: 28,
  };
}

export function DialogButton({
  label,
  primary,
  danger: dangerous,
  errorLabel,
  disabled,
  onPress,
}: DialogButtonProps) {
  const t = usePageColors();
  const danger = dangerous || errorLabel;
  const main = primary || danger;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.btn,
        {
          minHeight: sizes.button.height,
          backgroundColor: danger ? t.badSoft : main ? t.primary : t.well,
        },
        disabled && styles.off,
      ]}
    >
      <Text
        style={[
          styles.btnText,
          {
            color: danger ? t.bad : main ? t.onPrimary : t.onSurface,
            fontSize: sizes.button.font,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function DialogItem({
  label,
  swatch,
  selected,
  disabled,
  onPress,
}: DialogItemProps) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'radio'}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.item}
    >
      {selected !== undefined && (
        <View
          style={[
            styles.radio,
            { borderColor: selected ? t.primary : t.outline },
          ]}
        >
          {selected && (
            <View style={[styles.dot, { backgroundColor: t.primary }]} />
          )}
        </View>
      )}
      <Text style={[styles.itemText, { color: t.onSurface }]}>{label}</Text>
      {!!swatch && (
        <View style={[styles.swatch, { backgroundColor: swatch }]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingHorizontal: 20,
    marginStart: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontWeight: '600' },
  off: { opacity: 0.5 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 24,
  },
  itemText: { flex: 1, fontSize: sizes.fs.label },
  swatch: { width: 24, height: 24, borderRadius: 12 },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
