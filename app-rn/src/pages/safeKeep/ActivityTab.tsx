// Shared: the uploads one by one, what would upload now, and getting trips and settings back.
import { useCardFold, type Fold } from '@components/cards/fold';
import ActionRow from '@components/buttons/ActionRow';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import {
  safeKeepApi,
  type DryRun,
  type QueueItem,
  type Reply,
} from '@api/endpoints/safeKeep';
import { sizeText } from '@i18n/bytes';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import LineIcon from '@components/icons/LineIcon';
import { confirm } from '@components/dialog/dialog';
import type { LongList } from '@components/layout/LongPage';
import BtnGroup from '@components/buttons/BtnGroup';
import FormField from '@components/forms/FormField';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SelectRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { laneName } from './lanes';
import { RoundButton, Sub, Waiting } from './parts';
import {
  networkText,
  queueError,
  reasonText,
  sk,
} from '@features/safeKeep/safeKeepText';
import {
  needsOn,
  refusal,
  retry,
  setFilter,
  skip,
  storages,
  useSafeKeep,
} from './safeKeepStore';
import {
  CircleCheckBigIcon,
  ListIcon,
  LockIcon,
  RotateCcwIcon,
  SkipForwardIcon,
} from '@components/icons/lucide';
import { timeOfDay } from '@i18n/dateText';
const STATES: Record<string, string> = {
  PENDING: 'q_pending',
  ACTIVE: 'q_active',
  FAILED: 'q_failed',
  DONE: 'q_done',
};

function Item({ item: q }: { item: QueueItem }) {
  const t = usePageColors();
  const error =
    q.state === 'FAILED' || q.errorClass
      ? queueError(q.errorClass, q.error)
      : '';
  const facts = [
    laneName(q.lane),
    storages().find(d => d.id === q.dest)?.name ?? q.dest,
    sizeText(q.size),
    STATES[q.state] ? sk(STATES[q.state]) : q.state,
    q.state === 'ACTIVE' &&
      q.size > 0 &&
      `${Math.round((q.sent * 100) / q.size)}%`,
    q.nextAttemptAt && sk('next_try', { time: timeOfDay(q.nextAttemptAt) }),
  ].filter(Boolean);
  return (
    <View style={[styles.item, { borderTopColor: t.hairline }]}>
      <View style={styles.flex}>
        <Text style={[styles.name, { color: t.onSurface }]}>{q.name}</Text>
        <View style={styles.facts}>
          {q.encrypted && (
            <View accessible accessibilityLabel={sk('encrypted')}>
              <LineIcon icon={LockIcon} size={12} color={t.outline} />
            </View>
          )}
          <Text style={[styles.flex, styles.small, { color: t.outline }]}>
            {facts.join(' · ')}
          </Text>
        </View>
        {!!error && (
          <Text style={[styles.small, { color: t.bad }]}>{error}</Text>
        )}
      </View>
      {(q.state === 'FAILED' || q.state === 'PENDING') && (
        <>
          <WButton secondary label={sk('retry')} onPress={() => retry(q.id)} />
          <RoundButton
            icon={SkipForwardIcon}
            label={`${sk('skip')}: ${q.name}`}
            onPress={() => skip(q.id)}
          />
        </>
      )}
    </View>
  );
}

/** Which uploads to list, and why there are none. */
function QueueHead() {
  const { filter, queue, status } = useSafeKeep(
    useShallow(s => ({ filter: s.filter, queue: s.queue, status: s.status })),
  );
  return (
    <>
      <View style={[styles.row, styles.apart]}>
        <BtnGroup
          options={[
            { value: '', label: sk('filter_open') },
            { value: 'FAILED', label: sk('filter_failed') },
            { value: 'DONE', label: sk('filter_done') },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <WButton
          secondary
          label={sk('retry_failed')}
          disabled={!status.enabled}
          onPress={() => retry()}
        />
      </View>
      {!status.enabled ? (
        <Note text={sk('turn_on_first')} />
      ) : (
        queue?.length === 0 && <Note text={sk('queue_empty')} />
      )}
    </>
  );
}

const listed = (s: ReturnType<typeof useSafeKeep.getState>) =>
  s.status.enabled ? s.queue : null;

/** The uploads: the start of their card, then one row each. */
export function useQueue(): LongList {
  const items = useSafeKeep(listed) ?? [];
  return {
    before: (
      <WCard part="top" fold="never" icon={ListIcon} title={sk('queue_title')}>
        <QueueHead />
      </WCard>
    ),
    rows: items.map(q => ({
      key: String(q.id),
      draw: () => <Item item={q} />,
    })),
    inCard: true,
  };
}

/** The same in one card that folds (the new interface's one page). */
export function QueueCard({ fold }: { fold: Fold }) {
  const items = useSafeKeep(listed) ?? [];
  return (
    <WCard fold={fold} icon={ListIcon} title={sk('queue_title')}>
      <QueueHead />
      {items.map(q => (
        <Item key={q.id} item={q} />
      ))}
    </WCard>
  );
}

export function CheckCard() {
  const [result, setResult] = useState<
    'running' | (Reply & Partial<DryRun>) | null
  >(null);
  const check = async () => {
    if (!needsOn()) return;
    setResult('running');
    setResult(await safeKeepApi.dryRun());
  };
  const show = () => {
    if (!result) return null;
    if (result === 'running') return <Waiting text={sk('checking')} />;
    if (!result.success) return <Note tone="bad" text={refusal(result)} />;
    const { now = {}, routes = [] } = result;
    const facts = [
      networkText(now),
      sk(now.parked ? 'vehicle_parked' : 'vehicle_driving'),
      now.charging && sk('charging'),
    ].filter(Boolean);
    return (
      <View style={styles.result}>
        <Note text={facts.join(' · ')} />
        {routes.map((r, i) => (
          <View key={i} style={styles.between}>
            <View style={styles.flex}>
              <Note
                text={`${laneName(r.lane)} → ${r.destName}${
                  r.pendingCount
                    ? ` (${r.pendingCount}, ${sizeText(r.pendingBytes ?? 0)})`
                    : ''
                }`}
              />
            </View>
            <Note
              tone={r.mediaAllowed ? 'good' : 'warning'}
              text={
                r.mediaAllowed
                  ? sk('would_upload')
                  : r.smallAllowed
                  ? sk('small_only')
                  : reasonText(r.reason)
              }
            />
          </View>
        ))}
        {!routes.length && <Note text={sk('no_routes')} />}
      </View>
    );
  };
  return (
    <WCard
      icon={CircleCheckBigIcon}
      fold={useCardFold()}
      title={sk('check_title')}
    >
      <Note text={sk('check_desc')} />
      <ActionRow style={styles.actions}>
        <WButton
          full
          secondary
          label={sk('check_now')}
          disabled={result === 'running'}
          onPress={check}
        />
      </ActionRow>
      {show()}
    </WCard>
  );
}

export function RestoreCard() {
  const all = useSafeKeep(s => s.config.destinations);
  const from = all?.filter(d => !d.params?.writeOnly) ?? [];
  const [picked, setPicked] = useState('');
  const [identity, setIdentity] = useState('');
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    text: string;
    tone?: 'bad' | 'plain';
    waiting?: boolean;
  } | null>(null);
  const dest = from.some(d => d.id === picked) ? picked : from[0]?.id ?? '';

  /** One thing at a time; the secret key is forgotten once the car has used it. */
  const run = async (text: string, work: () => Promise<void>) => {
    if (!needsOn()) return;
    if (!dest) return showToast(sk('pick_storage'), 'warn');
    setBusy(true);
    setResult({ text, waiting: true });
    await work();
    setBusy(false);
  };
  const failed = (r: Reply) =>
    setResult({
      tone: 'bad',
      text: r.error === 'identity_required' ? sk('need_identity') : refusal(r),
    });

  const trips = () =>
    run(sk('restoring'), async () => {
      const r = await safeKeepApi.restoreTrips(dest, identity.trim());
      setIdentity('');
      if (!r.success) return failed(r);
      const text = sk('restored_trips', {
        found: r.found ?? 0,
        added: r.imported ?? 0,
      });
      setResult({
        text: r.failed ? `${text} ${sk('n_failed', { n: r.failed })}` : text,
      });
    });
  const settings = () =>
    run(sk('listing'), async () => {
      const list = await safeKeepApi.settingsBackups(dest);
      if (!list.success) return failed(list);
      const file = list.files?.[0];
      if (!file) return setResult({ text: sk('no_settings_backup') });
      const body = { dest, ...file, identity: identity.trim() };
      const checked = await safeKeepApi.restoreSettings({
        ...body,
        apply: false,
      });
      if (!checked.success) return failed(checked);
      setResult(null);
      const ok = await confirm({
        title: sk('restore_settings'),
        message: [
          sk('settings_confirm', { name: file.name }),
          checked.warnings?.join('\n'),
        ]
          .filter(Boolean)
          .join('\n\n'),
        confirmLabel: sk('apply'),
        cancelLabel: tr('common.cancel'),
      });
      if (!ok) return;
      const r = await safeKeepApi.restoreSettings({ ...body, apply: true });
      setIdentity('');
      if (!r.success) return failed(r);
      setResult({
        text: [
          r.message || sk('saved'),
          r.restartRequired && sk('restart_needed'),
        ]
          .filter(Boolean)
          .join(' '),
      });
    });
  const past = async () => {
    if (!needsOn()) return;
    const r = await safeKeepApi.queuePastTrips(days);
    showToast(
      r.success ? sk('trips_queued') : refusal(r),
      r.success ? 'success' : 'error',
    );
  };
  return (
    <WCard icon={RotateCcwIcon} fold="closed" title={sk('restore_title')}>
      {from.length > 0 ? (
        <SelectRow
          last
          name={sk('restore_from')}
          options={from.map(d => ({ value: d.id, label: d.name }))}
          value={dest}
          onChange={setPicked}
        />
      ) : (
        <Note text={sk('no_storage')} />
      )}
      <FormField
        inside
        secret
        label={sk('identity_label')}
        hint={sk('identity_hint')}
        autoComplete="off"
        value={identity}
        disabled={busy}
        onChangeText={setIdentity}
      />
      <ActionRow style={styles.actions}>
        <WButton
          full
          secondary
          label={sk('restore_trips')}
          disabled={busy}
          onPress={trips}
        />
        <WButton
          full
          secondary
          label={sk('restore_settings')}
          disabled={busy}
          onPress={settings}
        />
      </ActionRow>
      {result &&
        (result.waiting ? (
          <Waiting text={result.text} />
        ) : (
          <Note tone={result.tone} text={result.text} />
        ))}
      <Sub text={sk('backfill_title')} />
      <View style={styles.row}>
        <SelectField
          label={sk('backfill_title')}
          options={[
            { value: 30, label: sk('last_30') },
            { value: 365, label: sk('last_year') },
            { value: 0, label: sk('all_history') },
          ]}
          value={days}
          onChange={setDays}
        />
        <WButton secondary label={sk('queue_trips')} onPress={past} />
      </View>
    </WCard>
  );
}

/** Below the uploads: the end of their card, and the other cards. */
export default function ActivityTab() {
  return (
    <>
      <WCard part="bottom">{null}</WCard>
      <CheckCard />
      <RestoreCard />
    </>
  );
}

const styles = StyleSheet.create({
  actions: { marginTop: 12 },
  flex: { flex: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginVertical: 12,
  },
  apart: { justifyContent: 'space-between' },
  name: { fontSize: 13 },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  small: { fontSize: 12, lineHeight: 17 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  result: { gap: 8 },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
});
