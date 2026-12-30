// One choice of several, side by side.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { medium } from '@theme/fonts';
import { useTimelineColours } from './look';

export default function Choices<T extends string>({
  items,
  value,
  onChange,
  fill,
}: {
  items: { id: T; label: string }[];
  /** Null when none is the current one. */
  value: T | null;
  onChange: (id: T) => void;
  /** They share the whole width, in a track. */
  fill?: boolean;
}) {
  const t = useTimelineColours();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.row, fill && [styles.track, { backgroundColor: t.panel }]]}
    >
      {items.map(({ id, label }) => {
        const on = id === value;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(id)}
            style={[styles.item, fill && styles.fill]}
          >
            <View
              // Flattened away while plain, it comes back without its corners.
              collapsable={false}
              style={[styles.face, on && { backgroundColor: t.picked }]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.text,
                  medium,
                  { color: on ? t.onPicked : t.textSoft },
                ]}
              >
                {label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', height: 56, gap: 4 },
  track: { paddingHorizontal: 5, gap: 2, borderRadius: 28 },
  item: { justifyContent: 'center' },
  fill: { flex: 1 },
  face: {
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 21,
  },
  text: { fontSize: 15 },
});
