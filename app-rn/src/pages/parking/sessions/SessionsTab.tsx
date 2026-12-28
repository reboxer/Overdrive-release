// Shared: the Sessions tab: the open session, the range pills, then the sessions grouped by day.
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import type { ParkingSession } from '@api/endpoints/parking';
import { groupByDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import PillTabs from '@components/buttons/PillTabs';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import SignInCard from '@auth/SignInCard';
import OpenSession from './OpenSession';
import { useParkingLayout } from '../parkingLayout';
import { saveParking, useParking } from '@features/parking/parkingStore';
import SessionCard from './SessionCard';
import type { SessionList } from './useSessionList';
import Skeleton from '@components/feedback/Skeleton';
import { useRise } from '@components/motion/useRise';
import EmptyState from '@components/feedback/EmptyState';
import { SquareLetterPIcon } from '@components/icons/lucide';

type Row =
  | { kind: 'header' }
  | { kind: 'open'; session: ParkingSession }
  | { kind: 'filters' }
  | { kind: 'day'; label: string }
  | { kind: 'session'; session: ParkingSession; current: boolean }
  | { kind: 'skeleton'; n: number }
  | { kind: 'empty' }
  | { kind: 'signin' }
  | { kind: 'error' }
  | { kind: 'more' };

function rowKey(row: Row): string {
  if (row.kind === 'session') return row.session.sessionId;
  if (row.kind === 'day') return `day-${row.label}`;
  return row.kind === 'skeleton' ? `skeleton-${row.n}` : row.kind;
}

function Notice(
  notice: Pick<
    React.ComponentProps<typeof EmptyState>,
    'title' | 'text' | 'children'
  >,
) {
  const t = useWebTokens();
  return (
    <EmptyState
      {...notice}
      icon={SquareLetterPIcon}
      iconSize={56}
      big
      style={[styles.notice, { backgroundColor: t.tile }]}
    />
  );
}

function Empty({
  inRange,
  onEnabled,
}: {
  /** There are sessions, only none in the chosen range. */
  inRange: boolean;
  onEnabled: () => void;
}) {
  const off = useParking(s => s.status?.enabled === false);
  const [busy, setBusy] = useState(false);
  // While switching on, the store already says on: keep the button until the car has answered.
  if (!off && !busy)
    return (
      <Notice
        title={tr('parking.no_sessions_title')}
        text={tr(inRange ? 'parking.no_sessions_range' : 'parking.no_sessions')}
      />
    );
  const enable = async () => {
    setBusy(true);
    const ok = await saveParking('enabled', true);
    setBusy(false);
    if (ok) onEnabled();
  };
  return (
    <Notice
      title={tr('parking.disabled_title')}
      text={tr('parking.disabled_body')}
    >
      <WButton label={tr('parking.enable')} disabled={busy} onPress={enable} />
    </Notice>
  );
}

interface Props {
  header: React.ReactNode;
  list: SessionList;
  days: number;
  onDays: (days: number) => void;
  onOpen: (id: string) => void;
  /** Parking was switched on from the empty list. */
  onEnabled: () => void;
}

export default function SessionsTab({
  header,
  list,
  days,
  onDays,
  onOpen,
  onEnabled,
}: Props) {
  const t = useWebTokens();
  const layout = useParkingLayout();
  const current = useParking(s => s.status?.current ?? null);
  const { status, sessions, hasMore } = list;

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [{ kind: 'header' }];
    if (status === 'signin') return [...out, { kind: 'signin' }];
    if (current) out.push({ kind: 'open', session: current });
    out.push({ kind: 'filters' });
    if (status === 'loading')
      return [
        ...out,
        ...[0, 1, 2].map(n => ({ kind: 'skeleton' as const, n })),
      ];
    if (status === 'error') return [...out, { kind: 'error' }];
    if (!sessions.length) return [...out, { kind: 'empty' }];
    for (const g of groupByDay(sessions, s => s.startedMs)) {
      out.push({ kind: 'day', label: g.day });
      for (const s of g.items) {
        const now = !!current && s.sessionId === current.sessionId;
        // The status copy also has the energy used so far.
        out.push({ kind: 'session', session: now ? current : s, current: now });
      }
    }
    if (hasMore) out.push({ kind: 'more' });
    return out;
  }, [status, sessions, hasMore, current]);

  const renderItem: ListRenderItem<Row> = useCallback(
    ({ item }) => {
      const pad = { paddingHorizontal: sizes.pagePadH };
      switch (item.kind) {
        case 'header':
          return <View style={styles.header}>{header}</View>;
        case 'open':
          return <OpenSession session={item.session} onOpen={onOpen} />;
        case 'filters':
          return (
            <View style={[pad, styles.filters]}>
              <PillTabs
                options={[
                  { value: 7, label: tr('trip.filter.days_7') },
                  { value: 30, label: tr('trip.filter.days_30') },
                  { value: 90, label: tr('parking.filter_days_90') },
                  { value: 0, label: tr('parking.filter_all') },
                ]}
                value={days}
                onChange={onDays}
                stretch={layout.phone}
                {...layout.filter}
              />
            </View>
          );
        case 'day':
          return (
            <Text
              accessibilityRole="header"
              style={[
                styles.day,
                {
                  color: t.onSurfaceVariant,
                  fontSize: layout.subFs,
                  marginHorizontal: sizes.pagePadH + 4,
                },
              ]}
            >
              {item.label}
            </Text>
          );
        case 'session':
          return (
            <View style={[pad, styles.card]}>
              <SessionCard
                session={item.session}
                current={item.current}
                layout={layout}
                onOpen={onOpen}
              />
            </View>
          );
        case 'skeleton':
          return (
            <View style={[pad, styles.card]}>
              <Skeleton
                style={[styles.skeleton, { backgroundColor: t.tile }]}
              />
            </View>
          );
        case 'empty':
          return (
            <View style={pad}>
              <Empty
                inRange={days > 0 && list.total > 0}
                onEnabled={onEnabled}
              />
            </View>
          );
        case 'signin':
          return <SignInCard onSignedIn={list.retry} />;
        case 'error':
          return (
            <View style={pad}>
              <Notice title={tr('errors.load_failed')}>
                <WButton
                  secondary
                  label={tr('trip_briefing.retry')}
                  onPress={list.retry}
                />
              </Notice>
            </View>
          );
        case 'more':
          return (
            <View style={[pad, styles.more]}>
              <WButton
                secondary
                label={tr('parking.load_more')}
                disabled={list.loadingMore}
                onPress={list.loadMore}
              />
            </View>
          );
      }
    },
    [
      header,
      onOpen,
      days,
      onDays,
      onEnabled,
      layout,
      t,
      list.total,
      list.retry,
      list.loadMore,
      list.loadingMore,
    ],
  );

  return (
    <FlashList
      data={rows}
      extraData={renderItem}
      {...useRise(renderItem)}
      keyExtractor={rowKey}
      getItemType={row => row.kind}
      contentContainerStyle={styles.content}
      style={{ backgroundColor: t.body }}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  header: { paddingBottom: 16 },
  filters: { paddingBottom: 8 },
  day: { marginTop: 10, marginBottom: 8, fontWeight: '700' },
  card: { paddingBottom: 10 },
  skeleton: { height: 96, borderRadius: 20, opacity: 0.6 },
  notice: {
    gap: 12,
    marginTop: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  more: { alignItems: 'center', paddingTop: 8 },
});
