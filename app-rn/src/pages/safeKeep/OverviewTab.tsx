// Shared: SafeKeep on or off, and what it is doing.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { LaneId } from '@api/endpoints/safeKeep';
import i18next from '@i18n';
import { sizeText } from '@i18n/bytes';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import SelectField from '@components/forms/SelectField';
import { SettingDesc } from '@components/rows/SettingRow';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { laneName } from './lanes';
import { Bar, Sub } from './parts';
import {
  ago,
  clock,
  dayText,
  networkText,
  reasonText,
  routeText,
  sk,
} from './safeKeepText';
import {
  pause,
  resume,
  setEnabled,
  storages,
  syncNow,
  useSafeKeep,
} from './safeKeepStore';
import { addStorage } from './storageForms';
import { ActivityIcon, ShieldCheckIcon } from '@components/icons/lucide';
const COUNTED: LaneId[] = ['evidence', 'archive', 'trips', 'settings'];
const PAUSES = [
  { value: 60, label: 'pause_1h' },
  { value: 480, label: 'pause_8h' },
  { value: 1440, label: 'pause_24h' },
  { value: 0, label: 'pause_forever' },
];

function speed(kbps: number): string {
  if (kbps < 1000) return sk('speed_kbps', { n: kbps });
  const n = (kbps / 1000).toLocaleString(i18next.language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return sk('speed_mbps', { n });
}

function StatusCard() {
  const t = useWebTokens();
  const { status: s, busy } = useSafeKeep(
    useShallow(s => ({ status: s.status, busy: s.busy })),
  );
  const [minutes, setMinutes] = useState(60);
  const [label, color] =
    s.state === 'uploading'
      ? [sk('st_uploading'), t.primary]
      : s.state === 'paused'
      ? [
          s.pausedUntil
            ? sk('st_paused_until', { time: clock(s.pausedUntil) })
            : sk('st_paused'),
          t.outline,
        ]
      : s.state === 'waiting'
      ? [sk('st_waiting'), t.outline]
      : [sk('st_idle'), t.online];
  const why =
    reasonText(s.reason) ||
    (s.lastOkAt ? sk('last_upload', { ago: ago(s.lastOkAt) }) : '');
  const cap = (s.mobile?.capMb ?? 0) * 1024 * 1024;
  const used = s.mobile?.usedBytes ?? 0;
  const nameOf = (id: string) => storages().find(d => d.id === id)?.name ?? id;
  const small = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  return (
    <WCard icon={ActivityIcon} title={sk('status_title')}>
      <View style={styles.state}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.bold,
            { color: t.onSurface, fontSize: sizes.fs.title },
          ]}
        >
          {label}
        </Text>
      </View>
      {!!why && <Note text={why} />}
      {s.current?.map(c => (
        <View key={c.name + c.dest} style={styles.gap}>
          <Text style={[small, { color: t.onSurface }]}>
            {c.name} → {nameOf(c.dest)}
          </Text>
          <Bar part={c.size > 0 ? c.sent / c.size : 0} />
          <Text style={small}>
            {sizeText(c.sent)} / {sizeText(c.size)}
            {!!c.kbps && ` · ${speed(c.kbps)}`}
          </Text>
        </View>
      ))}
      <View style={styles.grid}>
        {COUNTED.map(id => {
          const x = s.backlog?.[id] ?? {};
          return (
            <View
              key={id}
              style={[styles.stat, { backgroundColor: t.cssWell }]}
            >
              <Text style={small}>{laneName(id)}</Text>
              <Text style={[styles.count, { color: t.onSurface }]}>
                {x.count ?? 0}
              </Text>
              <Text style={small}>
                {x.count
                  ? sk('to_upload', { size: sizeText(x.bytes ?? 0) })
                  : sk('all_saved')}
                {!!x.failed && (
                  <Text style={{ color: t.warning }}>
                    {' · '}
                    {sk('n_failed', { n: x.failed })}
                  </Text>
                )}
              </Text>
            </View>
          );
        })}
      </View>
      {(cap > 0 || used > 0) && (
        <>
          <Sub text={sk('mobile_month')} />
          <Bar part={cap > 0 ? used / cap : 0} />
          <View style={styles.between}>
            <Text style={small}>{sizeText(used)}</Text>
            <Text style={small}>
              {cap > 0
                ? sk('of_cap_resets', {
                    cap: sizeText(cap),
                    date: dayText(s.mobile?.resetsOn),
                  })
                : sk('no_mobile')}
            </Text>
          </View>
        </>
      )}
      <View style={styles.gap}>
        <Note
          text={[networkText(s.network), routeText(s.network?.route)]
            .filter(Boolean)
            .join(' · ')}
        />
      </View>
      <View style={styles.actions}>
        <WButton label={sk('sync_now')} disabled={busy} onPress={syncNow} />
        {s.paused ? (
          <WButton
            secondary
            label={sk('resume')}
            disabled={busy}
            onPress={resume}
          />
        ) : (
          <>
            <SelectField
              label={sk('pause')}
              options={PAUSES.map(p => ({ ...p, label: sk(p.label) }))}
              value={minutes}
              onChange={setMinutes}
            />
            <WButton
              secondary
              label={sk('pause')}
              disabled={busy}
              onPress={() => pause(minutes)}
            />
          </>
        )}
      </View>
    </WCard>
  );
}

export default function OverviewTab() {
  const t = useWebTokens();
  const { status, config, busy } = useSafeKeep(
    useShallow(s => ({ status: s.status, config: s.config, busy: s.busy })),
  );
  const on = !!status.enabled;
  return (
    <>
      <WCard icon={ShieldCheckIcon} title={sk('master_title')}>
        <Text
          style={[styles.bold, { color: t.onSurface, fontSize: sizes.fs.body }]}
        >
          {sk('hero_title')}
        </Text>
        <SettingDesc text={sk('hero_text')} />
        <SwitchRow
          last
          name={sk('master_toggle')}
          desc={sk('master_toggle_desc')}
          value={on}
          disabled={busy}
          onChange={setEnabled}
        />
      </WCard>
      {on &&
        (config.destinations?.length ? (
          <StatusCard />
        ) : (
          <WCard>
            <View style={styles.empty}>
              <LineIcon
                icon={ShieldCheckIcon}
                size={40}
                color={t.onSurfaceVariant}
              />
              <Note text={sk('setup_empty')} />
              <WButton label={sk('add_storage')} onPress={addStorage} />
            </View>
          </WCard>
        ))}
    </>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: '600' },
  state: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  gap: { marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  stat: {
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 0,
    padding: 14,
    borderRadius: 12,
  },
  count: { marginVertical: 2, fontSize: 24, fontWeight: '700' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  empty: { alignItems: 'center', gap: 16, paddingVertical: 24 },
});
