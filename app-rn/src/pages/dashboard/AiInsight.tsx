// Car: the stored AI insight card (include_dashboard_ai_insight.xml): two lines, tap to read it all.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from '@components/icons/Icon';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { tr } from '@i18n/useT';
import { carRelativeTime } from '@i18n/carFormat';
import { CardTitle, DashCard } from './DashCard';
import type { AiInsight as Insight } from './useDashboard';
import { Chevron, Grow } from '@components/motion/Expand';

export default function AiInsight({ insight }: { insight: Insight }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const meta = [carRelativeTime(insight.createdAt), insight.model]
    .filter(Boolean)
    .join(' · ');
  return (
    <DashCard
      onPress={() => setOpen(o => !o)}
      label={tr(
        open
          ? 'dashboard.dashboard_ai_insight_collapse'
          : 'dashboard.ai_insight_open',
      )}
      style={styles.card}
    >
      <View style={styles.head}>
        <View style={styles.grow}>
          <View style={styles.kicker}>
            <Icon name="smart_toy" size={20} color={t.primary} />
            <Text style={[styles.kickerText, { color: t.primary }]}>
              {tr('dashboard.dashboard_ai_insight_kicker')}
            </Text>
          </View>
          <View style={styles.title}>
            <CardTitle>
              {insight.title ??
                tr('dashboard.dashboard_ai_insight_default_title')}
            </CardTitle>
          </View>
        </View>
        <Chevron open={open} color={t.onSurfaceVariant} />
      </View>
      <Grow>
        <Text
          style={[styles.body, { color: t.onSurfaceVariant }]}
          numberOfLines={open ? undefined : 2}
        >
          {insight.text}
        </Text>
        {open && meta !== '' && (
          <Text style={[styles.meta, { color: t.onSurfaceVariant }]}>
            {meta}
          </Text>
        )}
      </Grow>
    </DashCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kickerText: {
    ...medium,
    fontSize: 12,
    letterSpacing: 0.96,
    textTransform: 'uppercase',
  },
  title: { marginTop: 6 },
  body: { fontSize: 13.5, lineHeight: 19, marginTop: 4 },
  meta: { fontSize: 12, lineHeight: 16, marginTop: 10 },
});
