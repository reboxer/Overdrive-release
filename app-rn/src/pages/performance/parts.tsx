// Shared: the performance page's building blocks: chart cards, metric cards and their rows of values.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { gradient } from '@theme/surface';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useCompact } from '@components/layout/layout';
import { usePageColors, type PageColors } from '@theme/colors';
import ProgressBar from '@components/feedback/ProgressBar';
import type { Level } from './perfText';

const CAR = sizes.button.height > 48;

const levelColor = (level: Level, t: PageColors, normal: string) =>
  level === 'danger' ? t.bad : level === 'warning' ? t.warning : normal;

export function ChartCard({
  icon,
  iconColor,
  title,
  end,
  tint,
  children,
}: {
  icon?: LineArt;
  iconColor?: string;
  title: string;
  /** Beside the title, below it on phones. */
  end?: React.ReactNode;
  /** "r, g, b": the border and the lower corner of the highlighted cards. */
  tint?: string;
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  const compact = useCompact();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: t.tile, borderColor: t.hairline },
        tint && {
          borderColor: `rgba(${tint}, 0.25)`,
          ...gradient(
            `linear-gradient(135deg, rgba(${tint}, 0) 0%, rgba(${tint}, 0.05) 100%)`,
          ),
        },
      ]}
    >
      <View style={[styles.head, compact && styles.headStacked]}>
        <View style={styles.title}>
          {icon && (
            <LineIcon icon={icon} size={20} color={iconColor ?? t.primary} />
          )}
          <Text
            accessibilityRole="header"
            style={[
              styles.titleText,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {title}
          </Text>
        </View>
        {end}
      </View>
      {children}
    </View>
  );
}

/** The time ranges of a chart. */
export function Ranges({
  options,
  value,
  onChange,
}: {
  options: { value: number; label: string }[];
  value: number;
  onChange: (value: number) => void;
}) {
  const t = usePageColors();
  return (
    <View style={[styles.ranges, { backgroundColor: t.well }]}>
      {options.map(o => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.range, on && { backgroundColor: t.tile }]}
          >
            <Text
              style={[
                styles.rangeText,
                {
                  color: on ? t.primary : t.onSurfaceVariant,
                  fontSize: sizes.fs.caption,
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

interface Stat {
  label: string;
  value: string;
  color?: string;
}

/** The numbers above a chart. */
export function StatsRow({ stats }: { stats: Stat[] }) {
  const t = usePageColors();
  return (
    <View style={[styles.stats, { backgroundColor: t.well }]}>
      {stats.map(s => (
        <View key={s.label} style={styles.stat}>
          <Text
            style={[
              styles.statValue,
              { color: s.color ?? t.onSurface, fontSize: sizes.fs.title },
            ]}
          >
            {s.value}
          </Text>
          <Text style={[styles.statLabel, { color: t.outline }]}>
            {s.label.toUpperCase()}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Legend({
  items,
  hint,
}: {
  items: { color: string; label: string }[];
  /** A line above it. */
  hint?: string;
}) {
  const t = usePageColors();
  return (
    <>
      {hint && <Text style={[styles.hint, { color: t.outline }]}>{hint}</Text>}
      <View style={styles.legend}>
        {items.map(i => (
          <View key={i.label} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: i.color }]} />
            <Text
              style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}
            >
              {i.label}
            </Text>
          </View>
        ))}
      </View>
    </>
  );
}

export function StateBadge({
  text,
  color,
  back,
}: {
  text: string;
  color: string;
  back: string;
}) {
  return (
    <Text style={[styles.badge, { color, backgroundColor: back }]}>
      {text.toUpperCase()}
    </Text>
  );
}

export function MetricCard({
  icon,
  title,
  badge,
  value,
  unit,
  level = 'ok',
  children,
}: {
  icon: LineArt;
  title: string;
  badge?: React.ReactNode;
  value: string;
  unit: string;
  level?: Level;
  children?: React.ReactNode;
}) {
  const t = usePageColors();
  const compact = useCompact();
  return (
    <View
      style={[
        styles.metric,
        { backgroundColor: t.tile, borderColor: t.hairline },
      ]}
    >
      <View
        style={[
          styles.metricTop,
          { backgroundColor: levelColor(level, t, t.primary) },
          level === 'ok' && styles.metricTopQuiet,
        ]}
      />
      <View style={styles.metricHead}>
        <View style={styles.title}>
          <LineIcon icon={icon} size={20} color={t.primary} />
          <Text
            accessibilityRole="header"
            style={[
              styles.metricTitle,
              { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
            ]}
          >
            {title.toUpperCase()}
          </Text>
        </View>
        {badge}
      </View>
      <Text
        style={[
          styles.metricValue,
          compact && styles.metricValueSmall,
          { color: t.onSurface },
        ]}
      >
        {value}
        <Text style={[styles.metricUnit, { color: t.outline }]}> {unit}</Text>
      </Text>
      {children}
    </View>
  );
}

export function Subtitle({
  children,
  small = false,
}: {
  children: React.ReactNode;
  small?: boolean;
}) {
  const t = usePageColors();
  return (
    <Text
      style={[
        styles.subtitle,
        {
          color: t.outline,
          fontSize: small ? sizes.fs.caption - 1 : sizes.fs.label,
        },
      ]}
    >
      {children}
    </Text>
  );
}

export function Bar({
  percent,
  level = 'ok',
  color,
}: {
  percent: number;
  level?: Level;
  color?: string;
}) {
  const t = usePageColors();
  return (
    <ProgressBar
      percent={percent}
      color={levelColor(level, t, color ?? t.primary)}
      back={t.well}
      style={styles.bar}
    />
  );
}

/** Small values under a metric. */
export function Details({ stats }: { stats: Stat[] }) {
  const t = usePageColors();
  return (
    <View style={[styles.details, { borderColor: t.hairline }]}>
      {stats.map(s => (
        <View key={s.label}>
          <Text style={[styles.statLabel, { color: t.outline }]}>
            {s.label.toUpperCase()}
          </Text>
          <Text
            style={[
              styles.detailValue,
              { color: s.color ?? t.onSurface, fontSize: sizes.fs.label },
            ]}
          >
            {s.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, borderWidth: 1, borderRadius: 14 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  headStacked: { flexWrap: 'wrap' },
  title: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleText: { flexShrink: 1, fontWeight: '600' },
  ranges: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    gap: 4,
    padding: 4,
    borderRadius: 10,
  },
  range: {
    minHeight: CAR ? 44 : 30,
    justifyContent: 'center',
    paddingHorizontal: CAR ? 18 : 12,
    borderRadius: 8,
  },
  rangeText: { fontWeight: '500' },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  stat: { alignItems: 'center', minWidth: 60 },
  statValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  statLabel: { marginTop: 2, fontSize: 11, letterSpacing: 0.5 },
  hint: { marginTop: 8, fontSize: 11, textAlign: 'center' },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 16,
    rowGap: 6,
    marginTop: 10,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  badge: {
    flexShrink: 0,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 10,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  metric: {
    flexGrow: 1,
    padding: 20,
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  metricTop: { position: 'absolute', top: 0, start: 0, end: 0, height: 3 },
  metricTopQuiet: { opacity: 0.6 },
  metricHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 16,
  },
  metricTitle: { flexShrink: 1, fontWeight: '600', letterSpacing: 0.5 },
  metricValue: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricValueSmall: { fontSize: 28, lineHeight: 34 },
  metricUnit: { fontSize: 16, fontWeight: '500' },
  subtitle: { marginTop: 8, lineHeight: 19, fontVariant: ['tabular-nums'] },
  bar: { marginTop: 16 },
  details: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 24,
    rowGap: 12,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  detailValue: {
    marginTop: 4,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
