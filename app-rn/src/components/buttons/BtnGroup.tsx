// Shared: a segmented choice (.btn-group of .btn-toggle; the active one gets a check).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import Animated from 'react-native-reanimated';
import {
  MovingPressable,
  PICK_FACE,
  PICK_TEXT,
} from '@components/motion/motion';

export interface BtnGroupProps<V extends string | number> {
  /** An option's `disabled` greys out that one button (an unmounted SD card). */
  options: { value: V; label: string; disabled?: boolean }[];
  value: V | null;
  onChange: (value: V) => void;
  disabled?: boolean;
  /** No check on the chosen one. */
  plain?: boolean;
}

export default function BtnGroup<V extends string | number>({
  options,
  value,
  onChange,
  disabled,
  plain = false,
}: BtnGroupProps<V>) {
  const t = usePageColors();
  const full = useCompact();
  const car = sizes.button.height > 48;
  return (
    <View
      style={[
        styles.group,
        { backgroundColor: t.well },
        plain && styles.plainGroup,
        full && styles.full,
        disabled && styles.disabled,
      ]}
    >
      {options.map(o => {
        const on = o.value === value;
        const off = disabled || o.disabled;
        return (
          <MovingPressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on, disabled: off }}
            disabled={off}
            onPress={() => onChange(o.value)}
            style={[
              styles.button,
              { minHeight: sizes.button.height },
              plain && [styles.plain, { minHeight: car ? 50 : 38 }],
              full && styles.grow,
              { backgroundColor: on ? t.secondaryContainer : 'transparent' },
              PICK_FACE,
              o.disabled && !disabled && styles.disabled,
            ]}
          >
            {on && !plain && (
              <View style={styles.check}>
                <Svg width={12} height={12} viewBox="0 0 24 24">
                  <Path
                    d="M20 6 9 17l-5-5"
                    fill="none"
                    stroke={t.onSecondaryContainer}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
            )}
            <Animated.Text
              style={[
                styles.label,
                plain && car && { fontSize: sizes.fs.body, lineHeight: 20 },
                { color: on ? t.onSecondaryContainer : t.onSurfaceVariant },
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
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    padding: 4,
    borderRadius: 24,
    alignSelf: 'flex-start',
  },
  plainGroup: { gap: 2, padding: 3, borderRadius: 999 },
  plain: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999 },
  full: { alignSelf: 'stretch' },
  disabled: { opacity: 0.55 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  grow: { flexGrow: 1, flexBasis: 0 },
  check: { marginEnd: 8 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 17,
    textAlign: 'center',
  },
});
