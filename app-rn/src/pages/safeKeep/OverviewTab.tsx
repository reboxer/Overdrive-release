// Shared: SafeKeep on or off, and what it is doing.
import { useCardFold } from '@components/cards/fold';
import AutoGrid from '@components/cards/AutoGrid';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import type { LaneId } from '@api/endpoints/safeKeep';
import { sizeText } from '@i18n/bytes';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { laneName } from './lanes';
import { Bar, Sub } from './parts';
import {
  ago,
  dayText,
  networkText,
  routeText,
  sk,
  speedText,
  statusReason,
} from '@features/safeKeep/safeKeepText';
import {
  pause,
  resume,
  setEnabled,
  storages,
  syncNow,
  useSafeKeep,
} from './safeKeepStore';
import { addStorage } from './storageForms';
import { ActivityIcon, ShieldIcon } from '@components/icons/lucide';
import { timeOfDay } from '@i18n/dateText';
const CLOUD_CHECK =
  '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/><path d="m9 14 2.5 2.5L16 12"/>';
const CLOUD_PLUS =
  '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/><path d="M12 11v6M9 14h6"/>';
const COUNTED: LaneId[] = ['evidence', 'archive', 'trips', 'settings'];
const PAUSES = [
  { value: 60, label: 'pause_1h' },
  { value: 480, label: 'pause_8h' },
  { value: 1440, label: 'pause_24h' },
  { value: 0, label: 'pause_forever' },
];

export function StatusCard() {
  const t = usePageColors();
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
            ? sk('st_paused_until', { time: timeOfDay(s.pausedUntil) })
            : sk('st_paused'),
          t.outline,
        ]
      : s.state === 'waiting'
      ? [sk('st_waiting'), t.outline]
      : [sk('st_idle'), t.online];
  const why =
    statusReason(s, s.reason) ||
    (s.lastOkAt ? sk('last_upload', { ago: ago(s.lastOkAt) }) : '');
  const cap = (s.mobile?.capMb ?? 0) * 1024 * 1024;
  const used = s.mobile?.usedBytes ?? 0;
  const nameOf = (id: string) => storages().find(d => d.id === id)?.name ?? id;
  const small = { color: t.onSurfaceVariant, fontSize: 12 };
  const quiet = { color: t.outline, fontSize: 12 };
  const ends = { color: t.onSurfaceVariant, fontSize: sizes.fs.label };
  return (
    <WCard
      icon={ActivityIcon}
      fold={useCardFold('never')}
      title={sk('status_title')}
    >
      <View style={styles.state}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.stateText, { color: t.onSurface }]}
        >
          {label}
        </Text>
      </View>
      {!!why && (
        <Text style={[styles.why, { color: t.onSurfaceVariant }]}>{why}</Text>
      )}
      {s.current?.map(c => (
        <View key={c.name + c.dest} style={styles.gap}>
          <View style={styles.transfer}>
            <Text
              numberOfLines={1}
              style={[styles.file, { color: t.onSurface }]}
            >
              {c.name} → {nameOf(c.dest)}
            </Text>
            <Text style={[styles.mono, quiet]}>
              {sizeText(c.sent)} / {sizeText(c.size)}
              {!!c.kbps && ` · ${speedText(c.kbps)}`}
            </Text>
          </View>
          <Bar part={c.size > 0 ? c.sent / c.size : 0} />
        </View>
      ))}
      <View style={styles.tiles}>
        <AutoGrid fill min={140} gap={10}>
          {COUNTED.map(id => {
            const x = s.backlog?.[id] ?? {};
            return (
              <View
                key={id}
                style={[
                  styles.stat,
                  { backgroundColor: t.well, borderColor: t.hairline },
                ]}
              >
                <Text style={[styles.lane, { color: t.outline }]}>
                  {laneName(id).toUpperCase()}
                </Text>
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
        </AutoGrid>
      </View>
      {(cap > 0 || used > 0) && (
        <>
          <Sub text={sk('mobile_month')} />
          <Bar part={cap > 0 ? used / cap : 0} />
          <View style={styles.between}>
            <Text style={ends}>{sizeText(used)}</Text>
            <Text style={ends}>
              {cap > 0
                ? sk('of_cap_resets', {
                    cap: sizeText(cap),
                    date: dayText(s.mobile?.resetsOn),
                  })
                : sk('no_mobile')}
            </Text>
          </View>
          {!!s.mobile?.heldAfterRepair && (
            <Note
              text={sk('mobile_held_repair', {
                date: dayText(s.mobile.resetsOn),
              })}
            />
          )}
        </>
      )}
      <Text style={[styles.gap, quiet]}>
        {[networkText(s.network), routeText(s.network?.route)]
          .filter(Boolean)
          .join(' · ')}
      </Text>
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
  const t = usePageColors();
  const { status, config, busy } = useSafeKeep(
    useShallow(s => ({ status: s.status, config: s.config, busy: s.busy })),
  );
  const on = !!status.enabled;
  return (
    <>
      <WCard icon={ShieldIcon} fold="never" title={sk('master_title')}>
        <View style={styles.hero}>
          <View
            style={[styles.heroIcon, { backgroundColor: t.primaryContainer }]}
          >
            <LineIcon icon={CLOUD_CHECK} size={26} color={t.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.heroTitle, { color: t.onSurface }]}>
              {sk('hero_title')}
            </Text>
            <Text style={[styles.heroText, { color: t.onSurfaceVariant }]}>
              {sk('hero_text')}
            </Text>
          </View>
        </View>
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
                icon={CLOUD_PLUS}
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
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  heroIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  heroTitle: { marginBottom: 4, fontSize: 17, fontWeight: '700' },
  heroText: { fontSize: 13, lineHeight: 19.5 },
  stateText: { fontSize: 16, fontWeight: '700' },
  why: { marginTop: 6, fontSize: 13 },
  transfer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  file: { flexShrink: 1, fontSize: 13 },
  mono: { fontFamily: 'monospace' },
  lane: { fontSize: 11, letterSpacing: 0.55 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  gap: { marginTop: 12 },
  tiles: { marginVertical: 12 },
  stat: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 14,
  },
  count: { marginTop: 2, fontSize: 18, fontWeight: '700' },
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
