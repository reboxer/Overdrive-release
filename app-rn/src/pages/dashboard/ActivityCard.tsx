// Car: the Recent activity card (up to three rows from DashboardInsightProvider).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from '@components/icons/Icon';
import { useTheme } from '@theme/colors';
import { tr } from '@i18n/useT';
import { CardTitle, DashCard } from './DashCard';
import type { ActivityRow } from '@lib/dashboardModel';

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
      {empty != null ? (
        <Text style={[styles.text, styles.row, { color: t.onSurfaceVariant }]}>
          {empty}
        </Text>
      ) : (
        rows!.map(r => (
          <View key={r.text} style={[styles.row, styles.line]}>
            <Icon name={r.icon} size={20} color={t.primary} />
            <Text style={[styles.text, styles.grow, { color: t.onSurface }]}>
              {r.text}
            </Text>
          </View>
        ))
      )}
    </DashCard>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 12 },
  row: { marginTop: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  text: { fontSize: 14, lineHeight: 20, letterSpacing: 0.25 },
});
