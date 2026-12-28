// Shared: a label / value table on the well (.info-box of .info-row).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import { END } from '@theme/sides';

export interface InfoRow {
  label: string;
  value: string;
  /** Smaller secondary row (.rec-info-minor). */
  minor?: boolean;
}

export default function InfoBox({ rows }: { rows: InfoRow[] }) {
  const t = useWebTokens();
  return (
    <View style={[styles.box, { backgroundColor: t.cssWell }]}>
      {rows.map((r, i) => {
        const fs = r.minor ? sizes.fs.caption : sizes.fs.label;
        return (
          <View key={r.label} style={[styles.row, i > 0 && styles.next]}>
            <Text
              style={[
                styles.label,
                { color: t.onSurfaceVariant, fontSize: fs },
              ]}
            >
              {r.label}
            </Text>
            <Text
              style={[
                styles.value,
                {
                  color: r.minor ? t.onSurfaceVariant : t.onSurface,
                  fontSize: fs,
                },
              ]}
            >
              {r.value}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 16, padding: 16, borderRadius: 12 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  next: { marginTop: 8 },
  label: { flexShrink: 1 },
  value: {
    flexShrink: 1,
    marginStart: 16,
    textAlign: END,
    fontVariant: ['tabular-nums'],
  },
});
