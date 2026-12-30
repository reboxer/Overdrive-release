// Shared: a row of range pills (.filter-tabs), the chosen one with a check mark.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { PLACED } from '@theme/sides';
import { usePageColors } from '@theme/colors';
import Animated from 'react-native-reanimated';
import {
  MovingPressable,
  PICK_FACE,
  PICK_TEXT,
} from '@components/motion/motion';

interface Props<V extends string | number> {
  /** `title` is read aloud when the label is short. */
  options: { value: V; label: string; title?: string; disabled?: boolean }[];
  /** Matching none leaves every pill unchosen. */
  value: V | null;
  onChange: (value: V) => void;
  height: number;
  padH: number;
  font: number;
  checkGap?: number;
  /** The pills share the full width (phones). */
  stretch?: boolean;
  /** No check mark on the chosen one. */
  plain?: boolean;
  /** All of them as wide. */
  equal?: boolean;
  /** Around the pills. */
  pad?: number;
  back?: string;
  /** What they choose, read aloud. */
  label?: string;
  disabled?: boolean;
}

export default function PillTabs<V extends string | number>({
  options,
  value,
  onChange,
  height,
  padH,
  font,
  checkGap = 0,
  stretch = false,
  plain = false,
  equal = false,
  pad = 3,
  back,
  label,
  disabled = false,
}: Props<V>) {
  const t = usePageColors();
  return (
    <View
      accessibilityLabel={label}
      style={[
        styles.bar,
        stretch ? styles.barStretch : styles.barFit,
        { padding: pad, backgroundColor: back ?? t.well },
        disabled && styles.off,
      ]}
    >
      {options.map((o, i) => {
        const active = o.value === value;
        const color = active ? t.onSecondaryContainer : t.onSurfaceVariant;
        return (
          <MovingPressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityLabel={o.title}
            accessibilityState={{
              selected: active,
              disabled: disabled || o.disabled,
            }}
            disabled={disabled || o.disabled}
            onPress={() => onChange(o.value)}
            style={[
              styles.tab,
              stretch && styles.tabStretch,
              equal && styles.tabEqual,
              {
                minHeight: height,
                paddingHorizontal: padH,
                gap: checkGap,
                marginStart: i > 0 ? 2 : 0,
              },
              {
                backgroundColor: active ? t.secondaryContainer : 'transparent',
              },
              PICK_FACE,
              o.disabled && !disabled && styles.off,
            ]}
          >
            {active && !plain && (
              <View style={[styles.check, PLACED, { borderColor: color }]} />
            )}
            <Animated.Text
              numberOfLines={equal ? 1 : undefined}
              style={[
                styles.label,
                { fontSize: font, lineHeight: Math.ceil(font * 1.3), color },
                PICK_TEXT,
              ]}
            >
              {o.label}
            </Animated.Text>
          </MovingPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderRadius: 999 },
  barFit: { alignSelf: 'flex-start' },
  barStretch: { alignSelf: 'stretch' },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  tabStretch: { flexGrow: 1 },
  tabEqual: { flex: 1, minWidth: 44 },
  off: { opacity: 0.45 },
  // A corner turned into a check mark.
  check: {
    width: 10,
    height: 5,
    marginBottom: 3,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
    transform: [{ rotate: '-45deg' }],
  },
  label: { fontWeight: '600' },
});
