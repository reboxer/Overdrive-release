// Shared: multi-select chips (.telemetry-fields-grid of .checkbox-item; the active ones get a check).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';

interface Props {
  options: { key: string; label: string }[];
  selected: string[];
  onToggle: (key: string, on: boolean) => void;
  /** Keys whose save is on its way. */
  busy?: string[];
}

export default function ChipGrid({
  options,
  selected,
  onToggle,
  busy = [],
}: Props) {
  const t = useWebTokens();
  const car = sizes.button.height > 48;
  return (
    <View style={styles.grid}>
      {options.map(o => {
        const on = selected.includes(o.key);
        const off = busy.includes(o.key);
        return (
          <Pressable
            key={o.key}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on, disabled: off }}
            disabled={off}
            onPress={() => onToggle(o.key, !on)}
            style={[
              styles.chip,
              {
                minHeight: car ? 56 : 44,
                paddingHorizontal: car ? 20 : 16,
                backgroundColor: on ? t.secondaryContainer : t.cssWell,
              },
              off && styles.busy,
            ]}
          >
            {on && (
              <View style={styles.check}>
                <Svg width={14} height={14} viewBox="0 0 24 24">
                  <Path
                    d="M20 6 9 17l-5-5"
                    fill="none"
                    stroke={t.onSecondaryContainer}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>
            )}
            <Text
              style={[
                styles.label,
                {
                  color: on ? t.onSecondaryContainer : t.onSurfaceVariant,
                  fontSize: sizes.fs.label,
                },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', borderRadius: 999 },
  busy: { opacity: 0.55 },
  check: { marginEnd: 8 },
  label: { fontWeight: '600' },
});
