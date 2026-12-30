// Shared: the trip's five driving scores; a tap on one opens what it means and how to improve it.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Trip } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useNarrow } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { END } from '@theme/sides';
import ProgressBar from '@components/feedback/ProgressBar';
import {
  EyeIcon,
  LightbulbIcon,
  PentagonIcon,
  RulerIcon,
  TargetIcon,
  ZapIcon,
} from '@components/icons/lucide';

const ROWS: {
  field: keyof Trip;
  name: string;
  text: string;
  icon: LineArt;
}[] = [
  {
    field: 'anticipationScore',
    name: 'anticipation',
    text: 'anticipation',
    icon: EyeIcon,
  },
  {
    field: 'smoothnessScore',
    name: 'smoothness',
    text: 'smoothness',
    icon: '<path d="M2 9c2.5-2.5 4.5-2.5 7 0s4.5 2.5 7 0 4.5-2.5 6 0"/><path d="M2 15c2.5-2.5 4.5-2.5 7 0s4.5 2.5 7 0 4.5-2.5 6 0"/>',
  },
  {
    field: 'speedDisciplineScore',
    name: 'speed_discipline',
    text: 'speed_disc',
    icon: TargetIcon,
  },
  {
    field: 'efficiencyScore',
    name: 'efficiency',
    text: 'efficiency',
    icon: ZapIcon,
  },
  {
    field: 'consistencyScore',
    name: 'consistency',
    text: 'consistency',
    icon: RulerIcon,
  },
];

export default function DnaBreakdown({ trip }: { trip: Trip }) {
  const t = usePageColors();
  const fs = sizes.fs;
  const narrow = useNarrow();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const hint = (
    <View style={styles.hint}>
      <LineIcon icon={LightbulbIcon} size={14} color={t.primary} />
      <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
        {tr('trip.scores.tap_for_coaching')}
      </Text>
    </View>
  );
  return (
    <WCard
      icon={PentagonIcon}
      fold="never"
      title={tr('trip.scores.breakdown_title')}
      headerEnd={narrow ? undefined : hint}
    >
      {narrow && hint}
      {ROWS.map((r, i) => {
        const score = Math.round(Number(trip[r.field]) || 0);
        const color = score < 40 ? t.bad : score < 70 ? t.warning : t.primary;
        const expanded = !!open[r.name];
        return (
          <Pressable
            key={r.name}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => setOpen(o => ({ ...o, [r.name]: !o[r.name] }))}
            style={[
              styles.item,
              i > 0 && { borderTopWidth: 1, borderTopColor: t.hairline },
            ]}
          >
            <View style={styles.line}>
              <View style={[styles.icon, { backgroundColor: t.well }]}>
                <LineIcon icon={r.icon} size={18} color={t.onSurfaceVariant} />
              </View>
              <Text
                style={[
                  styles.label,
                  { color: t.onSurface, fontSize: fs.label },
                ]}
              >
                {tr(`trip.scores.${r.name}`)}
              </Text>
              <ProgressBar
                percent={score}
                color={color}
                height={6}
                style={styles.track}
              />
              <Text
                style={[
                  styles.score,
                  { color: t.onSurface, fontSize: fs.body },
                ]}
              >
                {score}
              </Text>
            </View>
            {expanded && (
              <View style={styles.more}>
                <Text
                  style={{
                    color: t.onSurfaceVariant,
                    fontSize: fs.label,
                    lineHeight: fs.label * 1.5,
                  }}
                >
                  {tr(`trip.scores.${r.text}_text`)}
                </Text>
                <View style={styles.tip}>
                  <LineIcon icon={LightbulbIcon} size={14} color={t.primary} />
                  <Text
                    style={[
                      styles.tipText,
                      { color: t.primary, fontSize: fs.caption },
                    ]}
                  >
                    {tr(`trip.scores.${r.text}_tip`)}
                  </Text>
                </View>
              </View>
            )}
          </Pressable>
        );
      })}
    </WCard>
  );
}

const styles = StyleSheet.create({
  hint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  item: { paddingVertical: 14 },
  line: { flexDirection: 'row', alignItems: 'center' },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    marginEnd: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, minWidth: 0, fontWeight: '600' },
  track: {
    flex: 1,
    marginHorizontal: 12,
  },
  score: {
    width: 36,
    textAlign: END,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  more: { paddingTop: 8, paddingHorizontal: 48 },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 6 },
  tipText: { flex: 1 },
});
