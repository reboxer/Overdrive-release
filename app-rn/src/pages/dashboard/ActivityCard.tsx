// Car: the Recent activity card (up to three rows from DashboardInsightProvider).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from '@components/icons/Icon';
import { useTheme } from '@theme/colors';
import { tr } from '@i18n/useT';
import { CardTitle, DashCard } from './DashCard';
import type { ActivityRow } from '@lib/dashboardModel';

/** Its numbers (or the part it names) in bold, the odd pieces of the split. */
function pieces({ text, bold }: ActivityRow): string[] {
  if (!bold) return text.split(/(\d[\d.,]*)/);
  const at = text.indexOf(bold);
  if (at < 0) return [text];
  return [text.slice(0, at), bold, text.slice(at + bold.length)];
}

export default function ActivityCard({
  rows,
}: {
  /** undefined while loading; null when it could not be read. */
  rows: ActivityRow[] | null | undefined;
}) {
  const t = useTheme();
  const empty =
    rows === undefined
      ? tr('dashboard.modern_activity_loading')
      : rows === null
      ? tr('dashboard.modern_activity_unavailable')
      : rows.length === 0
      ? tr('dashboard.modern_no_activity')
      : null;
  return (
    <DashCard style={styles.card}>
      <CardTitle>{tr('dashboard.modern_recent_activity')}</CardTitle>
      <View style={styles.gap} />
      {empty != null ? (
        <Text
          style={[
            styles.text,
            styles.row,
            styles.empty,
            { color: t.onSurfaceVariant },
          ]}
        >
          {empty}
        </Text>
      ) : (
        rows!.map(r => (
          <View key={r.text} style={[styles.row, styles.line]}>
            <Icon name={r.icon} size={20} color={t.onSurfaceVariant} />
            <Text style={[styles.text, styles.grow, { color: t.onSurface }]}>
              {pieces(r).map((piece, i) =>
                i % 2 ? (
                  <Text key={i} style={styles.bold}>
                    {piece}
                  </Text>
                ) : (
                  piece
                ),
              )}
            </Text>
          </View>
        ))
      )}
    </DashCard>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12 },
  gap: { height: 4 },
  row: { minHeight: 48 },
  empty: { textAlignVertical: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bold: { fontWeight: '700' },
  grow: { flex: 1 },
  text: { fontSize: 14, lineHeight: 20, letterSpacing: 0.25 },
});
