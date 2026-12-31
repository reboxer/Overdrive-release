// Shared: the head unit's busiest processes, read again every 2.5 seconds.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { performanceApi, type ProcessRow } from '@api/endpoints/performance';
import { sizeText } from '@i18n/bytes';
import { clockTime } from '@i18n/dateText';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useRead } from '@hooks/useRead';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { clamp } from '@lib/values';
import { num, orDash, say } from '../perfText';
import { END } from '@theme/sides';
import ProgressBar from '@components/feedback/ProgressBar';
import { RotateCwIcon } from '@components/icons/lucide';

const MONO = { fontFamily: 'monospace' } as const;

function Row({ row: p, wide }: { row: ProcessRow; wide: boolean }) {
  const t = usePageColors();
  const cpu = p.cpuPercent ?? 0;
  const size = sizeText(p.residentBytes ?? 0, 1);
  const cell = (text: string, style: object) => (
    <Text
      numberOfLines={1}
      style={[styles.number, style, MONO, { color: t.onSurfaceVariant }]}
    >
      {text}
    </Text>
  );
  return (
    <View
      style={[
        styles.row,
        { borderColor: t.hairline },
        p.isOverdrive && { backgroundColor: t.primarySoftCard },
      ]}
    >
      <View style={styles.process}>
        <Text
          numberOfLines={1}
          style={[
            MONO,
            styles.command,
            { color: t.onSurface, fontSize: sizes.fs.caption },
          ]}
        >
          {p.command || '--'}
        </Text>
        <Text numberOfLines={1} style={[styles.detail, { color: t.outline }]}>
          {[
            p.state || '?',
            p.cpuTime || '--',
            p.user || '--',
            `PID ${p.pid ?? '--'}`,
            `RES ${size}`,
          ].join(' · ')}
        </Text>
      </View>
      <View style={styles.cpu}>
        <Text style={[MONO, styles.cpuText, { color: t.onSurface }]}>
          {num(cpu, 0, 1)}%
        </Text>
        <ProgressBar
          percent={clamp(cpu, 2, 100)}
          color={cpu >= 100 ? t.bad : cpu >= 60 ? t.warning : undefined}
          height={4}
          style={styles.track}
        />
      </View>
      {wide && (
        <>
          {cell(`${num(p.memoryPercent ?? 0, 0, 1)}%`, styles.ram)}
          {cell(size, styles.ram)}
          {cell(p.user || '--', styles.user)}
          {cell(String(p.pid ?? '--'), styles.pid)}
        </>
      )}
    </View>
  );
}

export default function ProcessPanel() {
  const t = usePageColors();
  const wide = !useCompact();
  const {
    data: top,
    failed: noAnswer,
    reading: busy,
    again: read,
  } = useRead(['processes'], performanceApi.top, { every: 2500 });
  const failed = noAnswer || top?.available === false;

  const good = failed ? null : top;
  const { tasks, swap } = good ?? {};
  const rows = (good?.processes ?? []).filter(p => !p.isSampler);
  const summary = (label: string, value: string, detail: string) => (
    <View style={styles.summaryItem}>
      <Text style={[styles.small, { color: t.outline }]}>
        {label.toUpperCase()}
      </Text>
      <Text
        style={[
          styles.summaryValue,
          { color: t.onSurface, fontSize: sizes.fs.title },
        ]}
      >
        {value}
      </Text>
      <Text style={[styles.small, { color: t.outline }]}>{detail}</Text>
    </View>
  );
  const heading = (key: string, style: object) => (
    <Text
      style={[styles.small, styles.heading, style, { color: t.outline }]}
      numberOfLines={1}
    >
      {say(key).toUpperCase()}
    </Text>
  );
  const updated = failed
    ? say('unavailable')
    : !good
    ? say('waiting')
    : [
        good.timestamp ? clockTime(good.timestamp) : say('meta_updated'),
        ...(good.durationMs === undefined
          ? []
          : [`${Math.round(good.durationMs)} ms`]),
      ].join(' · ');
  const note = failed
    ? 'process_unavailable'
    : !good
    ? 'waiting_snapshot'
    : rows.length
    ? null
    : 'no_process_rows';

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: t.tile, borderColor: t.hairline },
      ]}
    >
      <View style={styles.head}>
        <View style={styles.grow}>
          <View style={styles.title}>
            <Text
              accessibilityRole="header"
              style={[
                styles.titleText,
                { color: t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {say('live_processes')}
            </Text>
            <Text
              style={[
                styles.badge,
                { color: t.online, backgroundColor: t.successSoft },
              ]}
            >
              ● {say('live').toUpperCase()}
            </Text>
          </View>
          <Text style={[MONO, styles.meta, { color: t.outline }]}>
            {`${good?.source ?? 'top -b -n 1'} · ${updated}`}
          </Text>
          <Text
            style={[
              styles.about,
              { color: t.outline, fontSize: sizes.fs.caption },
            ]}
          >
            {say('process_scope_hint')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={say('refresh_snapshot')}
          disabled={busy}
          onPress={read}
          style={[
            styles.refresh,
            { backgroundColor: t.well },
            busy && styles.off,
          ]}
        >
          <LineIcon icon={RotateCwIcon} size={18} color={t.onSurfaceVariant} />
        </Pressable>
      </View>
      <View style={[styles.summary, { backgroundColor: t.well }]}>
        {summary(
          say('tasks'),
          tasks?.running !== undefined && tasks.total !== undefined
            ? `${tasks.running} / ${tasks.total}`
            : '--',
          tasks?.sleeping === undefined
            ? '--'
            : [
                say('tasks_sleeping', { n: tasks.sleeping }),
                ...(tasks.zombie
                  ? [say('tasks_zombie', { count: tasks.zombie })]
                  : []),
              ].join(' · '),
        )}
        {summary(
          say('swap'),
          swap?.usedBytes === undefined ? '--' : sizeText(swap.usedBytes, 1),
          swap?.totalBytes === undefined
            ? orDash(null)
            : say('swap_total', { size: sizeText(swap.totalBytes, 1) }),
        )}
      </View>
      {wide && (
        <View
          style={[styles.row, styles.headings, { borderColor: t.hairline }]}
        >
          {heading('col_process', styles.process)}
          {heading('col_cpu_per_core', styles.cpu)}
          {heading('col_ram_percent', styles.ram)}
          {heading('col_resident', styles.ram)}
          {heading('col_user', styles.user)}
          {heading('col_pid', styles.pid)}
        </View>
      )}
      {rows.map((p, i) => (
        <Row key={p.pid ?? i} row={p} wide={wide} />
      ))}
      {note && (
        <Text
          style={[styles.note, { color: t.outline, fontSize: sizes.fs.label }]}
        >
          {say(note)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  head: { flexDirection: 'row', gap: 16, padding: 20, paddingBottom: 16 },
  grow: { flex: 1 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleText: { flexShrink: 1, fontWeight: '600' },
  badge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: '700',
  },
  meta: { marginTop: 5, fontSize: 11 },
  about: { maxWidth: 760, marginTop: 8, lineHeight: 18 },
  refresh: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.45 },
  summary: { flexDirection: 'row' },
  summaryItem: { flex: 1, paddingVertical: 14, paddingHorizontal: 20 },
  summaryValue: {
    marginVertical: 4,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  small: { fontSize: 11 },
  headings: { minHeight: 0, paddingVertical: 10 },
  heading: { fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 58,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  process: { flex: 1, minWidth: 0 },
  command: { fontWeight: '600' },
  detail: { marginTop: 4, fontSize: 11 },
  number: { fontSize: 12, textAlign: END },
  cpu: { width: 110, textAlign: END },
  cpuText: { fontSize: 12, fontWeight: '700', textAlign: END },
  track: { marginTop: 6 },
  ram: { width: 84, textAlign: END },
  user: { width: 96, textAlign: END },
  pid: { width: 64, textAlign: END },
  note: { paddingVertical: 34, paddingHorizontal: 20, textAlign: 'center' },
});
