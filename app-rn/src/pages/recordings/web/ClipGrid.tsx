// Browser: the listed clips, day by day.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Clip } from '@api/endpoints/recordings';
import { LIST_IN } from '@components/motion/motion';
import { fullDay, groupByDay } from '@i18n/dateText';
import { keyOf } from '@lib/clip';
import { usePageColors } from '@theme/colors';
import type { SafeKeep } from '../useClipSafeKeep';
import ClipCard from './ClipCard';
import type { Join } from './useJoin';

export const GAP = 12;

export default function ClipGrid({
  rows,
  picked,
  saved,
  onPress,
  onDelete,
  ...card
}: {
  rows: Clip[];
  width: number;
  /** Null while nothing is being chosen. */
  picked: Map<string, Clip> | null;
  /** The clip that was being recorded a moment ago. */
  saved: string | null;
  /** Rows are moments. */
  grouped: boolean;
  advanced: boolean;
  /** A clip plays: pictures not there yet wait for it. */
  paused: boolean;
  safeKeep: SafeKeep;
  join: Join;
  onPress: (clip: Clip) => void;
  onDelete: (clip: Clip) => void;
}) {
  const t = usePageColors();
  return (
    <Animated.View key={String(card.grouped)} style={LIST_IN}>
      {groupByDay(rows, c => c.timestamp).map(group => (
        <View key={group.day} style={styles.day}>
          <Text
            accessibilityRole="header"
            style={[
              styles.dayName,
              { color: t.onSurfaceVariant, backgroundColor: t.body },
            ]}
          >
            {fullDay(group.items[0].timestamp)}
          </Text>
          <View style={styles.grid}>
            {group.items.map(clip => (
              <ClipCard
                key={keyOf(clip)}
                {...card}
                clip={clip}
                justSaved={clip.filename === saved}
                selected={picked && picked.has(keyOf(clip))}
                onPress={() => onPress(clip)}
                onDelete={() => onDelete(clip)}
              />
            ))}
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  day: { marginBottom: 16 },
  dayName: {
    position: 'sticky' as 'relative',
    top: 0,
    zIndex: 2,
    fontSize: 13,
    fontWeight: '600',
    paddingVertical: 8,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
});
