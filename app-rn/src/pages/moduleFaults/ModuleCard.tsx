// Shared: one vehicle module, its state and the readings behind it.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type {
  FaultModule,
  FaultReading,
  FaultStatus,
} from '@api/endpoints/moduleFaults';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { usePageColors, type PageColors } from '@theme/colors';
import Pill from '@components/feedback/Pill';
import { useTile } from '@theme/surface';

const KNOWN: string[] = [
  'warning',
  'clear',
  'partial',
  'unavailable',
  'not_scanned',
] satisfies FaultStatus[];

const statusOf = (s?: string) =>
  (s && KNOWN.includes(s) ? s : 'unavailable') as FaultStatus;

const colorOf = (s: FaultStatus, t: PageColors) =>
  s === 'clear'
    ? t.online
    : s === 'warning' || s === 'partial'
    ? t.warning
    : t.onSurfaceVariant;

function StatusPill({ status }: { status: FaultStatus }) {
  const t = usePageColors();
  return (
    <Pill
      text={tr(`moduleFaults.status_${status}`)}
      ink={colorOf(status, t)}
      style={styles.pill}
      textStyle={styles.pillText}
    />
  );
}

function metric(r: FaultReading): string {
  const parts = [];
  if (Number.isFinite(r.pressureKpa)) parts.push(`${r.pressureKpa} kPa`);
  if (Number.isFinite(r.voltage))
    parts.push(`${r.voltage} ${r.voltageUnit || 'V'}`);
  return parts.join(' · ');
}

export default function ModuleCard({ module: m }: { module: FaultModule }) {
  const t = usePageColors();
  const tile = useTile();
  const fs = sizes.fs;
  const status = statusOf(m.status);
  const sub = { color: t.onSurfaceVariant };
  return (
    <View
      style={[
        styles.card,
        {
          ...tile,
          borderColor:
            status === 'unavailable' || status === 'not_scanned'
              ? t.hairline
              : colorOf(status, t),
        },
        (status === 'unavailable' || status === 'not_scanned') && styles.quiet,
      ]}
    >
      <View style={styles.top}>
        <Text style={[styles.name, { color: t.onSurface, fontSize: fs.body }]}>
          {m.name || tr('moduleFaults.fallback_module_name')}
        </Text>
        <StatusPill status={status} />
      </View>
      {!!m.summary && (
        <Text style={[styles.summary, sub, { fontSize: fs.label }]}>
          {m.summary}
        </Text>
      )}
      {!!m.readings?.length && (
        <View style={[styles.readings, { borderColor: t.hairline }]}>
          {m.readings.map((r, i) => {
            const value = metric(r);
            return (
              <View
                key={r.id ?? i}
                style={[
                  styles.reading,
                  i > 0 && [styles.divider, { borderColor: t.hairline }],
                ]}
              >
                <View style={styles.top}>
                  <Text
                    style={[
                      styles.label,
                      { color: t.onSurface, fontSize: fs.caption },
                    ]}
                  >
                    {r.label || tr('moduleFaults.fallback_reading_name')}
                  </Text>
                  <StatusPill status={statusOf(r.status)} />
                </View>
                {!!r.summary && (
                  <Text style={[styles.line, sub, { fontSize: fs.caption }]}>
                    {r.summary}
                  </Text>
                )}
                {!!value && (
                  <Text
                    style={[
                      styles.metric,
                      { color: t.outline, fontSize: fs.caption },
                    ]}
                  >
                    {value}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}
      {!!m.source && (
        <Text
          style={[styles.source, { color: t.outline, fontSize: fs.caption }]}
        >
          {m.source}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: 16,
    borderWidth: 1,
    borderRadius: 20,
  },
  quiet: { opacity: 0.88 },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  name: { flexShrink: 1, fontWeight: '600' },
  pill: { flexShrink: 0, paddingVertical: 4, paddingHorizontal: 9 },
  pillText: { fontSize: 11, fontWeight: '700' },
  summary: { marginTop: 10, lineHeight: 20 },
  readings: { marginTop: 13, borderTopWidth: 1 },
  reading: { paddingVertical: 10 },
  divider: { borderTopWidth: 1 },
  label: { flexShrink: 1, fontWeight: '700' },
  line: { marginTop: 4, lineHeight: 18 },
  metric: { marginTop: 4, fontVariant: ['tabular-nums'] },
  source: { marginTop: 10 },
});
