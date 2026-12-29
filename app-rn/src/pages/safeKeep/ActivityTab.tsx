// Shared: the uploads one by one, what would upload now, and getting trips and settings back.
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
import { sizes } from '@theme/sizes';
import { confirm } from '@components/dialog/dialog';
import type { LongList } from '@components/layout/LongPage';
import BtnGroup from '@components/buttons/BtnGroup';
import FormField from '@components/forms/FormField';
import SelectField from '@components/forms/SelectField';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { SelectRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { laneName } from './lanes';
import { RoundButton, Sub, Waiting } from './parts';
import { clock, networkText, queueError, reasonText, sk } from './safeKeepText';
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
  CircleQuestionMarkIcon,
  ListIcon,
  RotateCcwIcon,
  SkipForwardIcon,
} from '@components/icons/lucide';
const STATES: Record<string, string> = {
  PENDING: 'q_pending',
  ACTIVE: 'q_active',
  FAILED: 'q_failed',
  DONE: 'q_done',
};

function Item({ item: q }: { item: QueueItem }) {
  const t = useWebTokens();
  const error =
    q.state === 'FAILED' || q.errorClass
      ? queueError(q.errorClass, q.error)
      : '';
  const facts = [
    q.encrypted && sk('encrypted'),
    laneName(q.lane),
    storages().find(d => d.id === q.dest)?.name ?? q.dest,
    sizeText(q.size),
    STATES[q.state] ? sk(STATES[q.state]) : q.state,
    q.state === 'ACTIVE' &&
      q.size > 0 &&
      `${Math.round((q.sent * 100) / q.size)}%`,
    q.nextAttemptAt && sk('next_try', { time: clock(q.nextAttemptAt) }),
  ].filter(Boolean);
  return (
    <View style={[styles.item, { borderTopColor: t.hairline }]}>
      <View style={styles.flex}>
        <Text style={{ color: t.onSurface, fontSize: sizes.fs.body }}>
          {q.name}
        </Text>
        <Note text={facts.join(' · ')} />
        {!!error && <Note tone="bad" text={error} />}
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

/** The uploads: the start of their card, then one row each. */
export function useQueue(): LongList {
  const { filter, queue, status } = useSafeKeep(
    useShallow(s => ({ filter: s.filter, queue: s.queue, status: s.status })),
  );
  const before = (
    <WCard part="top" icon={ListIcon} title={sk('queue_title')}>
      <View style={styles.row}>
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
    </WCard>
  );
  const rows = ((status.enabled && queue) || []).map(q => ({
    key: String(q.id),
    draw: () => <Item item={q} />,
  }));
  return { before, rows, inCard: true };
}

function CheckCard() {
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
    <WCard icon={CircleQuestionMarkIcon} title={sk('check_title')}>
      <Note text={sk('check_desc')} />
      <View style={styles.row}>
        <WButton
          secondary
          label={sk('check_now')}
          disabled={result === 'running'}
          onPress={check}
        />
      </View>
      {show()}
    </WCard>
  );
}

function RestoreCard() {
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
    <WCard icon={RotateCcwIcon} title={sk('restore_title')}>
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
        secret
        label={sk('identity_label')}
        hint={sk('identity_hint')}
        autoComplete="off"
        value={identity}
        disabled={busy}
        onChangeText={setIdentity}
      />
      <View style={styles.row}>
        <WButton
          secondary
          label={sk('restore_trips')}
          disabled={busy}
          onPress={trips}
        />
        <WButton
          secondary
          label={sk('restore_settings')}
          disabled={busy}
          onPress={settings}
        />
      </View>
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
  flex: { flex: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginVertical: 12,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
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
