// Shared: the System tab: processor, memory, graphics and the app's own use, then the running processes.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { megabytes } from '@i18n/bytes';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import AutoGrid from '@components/cards/AutoGrid';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { gpuHealth } from './gpuHealth';
import { useMonitor } from './liveStore';
import { Bar, Details, MetricCard, StateBadge, Subtitle } from '../parts';
import { labelled, levelOf, orDash, say } from '../perfText';
import ProcessPanel from './ProcessPanel';
import {
  CheckIcon,
  CpuIcon,
  GpuIcon,
  LayersIcon,
  MemoryStickIcon,
  TriangleExclamationPointIcon,
} from '@components/icons/lucide';

const one = (v?: number, unit = '') => orDash(v, unit, 0, 1);

function CpuCard() {
  const c = useMonitor(s => s.now?.cpu) ?? {};
  const cores = c.cores || 1;
  const level = levelOf(c.system ?? 0);
  return (
    <MetricCard
      icon={CpuIcon}
      title={say('card_system_cpu')}
      value={one(c.system)}
      unit="%"
      level={level}
    >
      <Subtitle>{say('system_cpu_basis')}</Subtitle>
      <Subtitle>
        {labelled(
          say('card_overdrive_app'),
          one(c.app === undefined ? undefined : c.app / cores, '%'),
        )}{' '}
        {say('cpu_scope_device')}
      </Subtitle>
      <Bar percent={c.system ?? 0} level={level} />
      <Subtitle small>
        {[
          say('cpu_per_core_prefix'),
          `${say('cpu_per_core_app')} ${one(c.app, '%')}`,
          `${say('cpu_per_core_system')} ${one(
            c.system === undefined ? undefined : c.system * cores,
            '%',
          )}`,
          `${orDash(c.cores)} ${say('cpu_cores')} (${say('cpu_max')} ${orDash(
            c.cores && c.cores * 100,
          )}%)`,
        ].join(' · ')}
      </Subtitle>
      <Details
        stats={[
          {
            label: say('card_frequency'),
            value: `${[
              one(c.freqMhz),
              ...(c.maxFreqMhz ? [one(c.maxFreqMhz)] : []),
            ].join(' / ')} MHz`,
          },
          {
            label: say('card_temperature'),
            value: one(c.tempC || undefined, '°C'),
          },
        ]}
      />
    </MetricCard>
  );
}

function RamCard() {
  const t = usePageColors();
  const compact = useCompact();
  const m = useMonitor(s => s.now?.memory) ?? {};
  const level = levelOf(m.usagePercent ?? 0);
  const parts = [
    ['card_app_pss', m.appTotalMb],
    ['card_native', m.appNativeMb],
    ['card_java_heap', m.appJavaMb],
  ] as const;
  return (
    <MetricCard
      icon={MemoryStickIcon}
      title={say('card_system_ram')}
      value={one(m.usagePercent)}
      unit="%"
      level={level}
    >
      <Subtitle>
        {say('card_used_total_mb', {
          used: orDash(m.usedMb),
          total: orDash(m.totalMb),
        })}
      </Subtitle>
      <Subtitle>{say('system_ram_basis')}</Subtitle>
      <Bar percent={m.usagePercent ?? 0} level={level} />
      <Details
        stats={[
          {
            label: say('card_temperature'),
            value: one(m.tempC || undefined, '°C'),
          },
        ]}
      />
      <View style={[styles.parts, compact && styles.partsStacked]}>
        {parts.map(([key, mb]) => (
          <View
            key={key}
            style={[
              styles.part,
              !compact && styles.grow,
              { backgroundColor: t.well },
            ]}
          >
            <Text
              style={[
                styles.partValue,
                { color: t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {mb === undefined ? '--' : megabytes(mb)}
            </Text>
            <Text style={[styles.partLabel, { color: t.outline }]}>
              {say(key)}
            </Text>
          </View>
        ))}
      </View>
      <Subtitle small>{say('app_memory_basis')}</Subtitle>
    </MetricCard>
  );
}

function GpuCard() {
  const t = usePageColors();
  const { g, recent } = useMonitor(
    useShallow(s => ({
      g: s.now?.gpu,
      recent: s.gpuRecent,
    })),
  );
  const usage = g?.usage || 0;
  const health = g && gpuHealth(recent, usage, g.freqMhz || 0);
  const [color, back] =
    health?.state === 'critical'
      ? [t.bad, t.badSoft]
      : health?.state === 'efficient'
      ? [t.online, t.successSoft]
      : [t.primary, t.primarySoft];
  return (
    <MetricCard
      icon={GpuIcon}
      title={say('card_gpu')}
      value={g ? one(usage) : '--'}
      unit="%"
      level={health?.state === 'critical' ? 'danger' : 'ok'}
      badge={
        health?.badge && (
          <StateBadge text={health.badge} color={color} back={back} />
        )
      }
    >
      <Subtitle>
        {health?.subtitle ?? say('card_gpu_default_subtitle')}
      </Subtitle>
      {g?.usageSource === 'freq_ratio_hardcoded' && (
        <Subtitle small>{say('gpu_estimated_title')}</Subtitle>
      )}
      <Bar percent={usage} level={levelOf(usage)} />
      <Details
        stats={[
          {
            label: say('card_frequency'),
            value: orDash(g?.freqMhz || null, ' MHz'),
          },
          {
            label: say('card_temperature'),
            value: orDash(g?.tempC || null, '°C', 0, 1),
          },
        ]}
      />
      {health?.hint && (
        <View style={[styles.hint, { backgroundColor: back }]}>
          <LineIcon
            icon={
              health.state === 'critical'
                ? TriangleExclamationPointIcon
                : CheckIcon
            }
            size={16}
            color={color}
          />
          <Text
            style={[
              styles.grow,
              { color: t.onSurface, fontSize: sizes.fs.caption },
            ]}
          >
            {health.hint}
          </Text>
        </View>
      )}
    </MetricCard>
  );
}

function AppCard() {
  const a = useMonitor(s => s.now?.app) ?? {};
  return (
    <MetricCard
      icon={LayersIcon}
      title={say('card_app_stats')}
      value={orDash(a.threads)}
      unit={say('unit_threads')}
    >
      <Subtitle>{say('card_active_threads')}</Subtitle>
      <Details
        stats={[
          { label: say('card_open_fds'), value: orDash(a.openFds) },
          { label: say('card_gc_count'), value: orDash(a.gcCount) },
        ]}
      />
    </MetricCard>
  );
}

export default function SystemTab() {
  return (
    <>
      <AutoGrid min={280} gap={16}>
        <CpuCard />
        <RamCard />
        <GpuCard />
        <AppCard />
      </AutoGrid>
      <ProcessPanel />
    </>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  parts: { flexDirection: 'row', gap: 12, marginTop: 16 },
  partsStacked: { flexDirection: 'column' },
  part: { padding: 12, borderRadius: 10, alignItems: 'center' },
  partValue: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  partLabel: { marginTop: 4, fontSize: 11, textAlign: 'center' },
  hint: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
});
