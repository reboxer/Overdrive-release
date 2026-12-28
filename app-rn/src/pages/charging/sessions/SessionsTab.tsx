// Shared: the Sessions tab: filters (pinned), the charge going on, the period's totals, then the charges by day.
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import type { ChargingSession, Tariff } from '@api/endpoints/charging';
import { groupByDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import CustomRange from '@components/calendar/CustomRange';
import type { Period } from '@components/calendar/period';
import PeriodFilters from '@components/calendar/PeriodFilters';
import SelectField from '@components/forms/SelectField';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import SignInCard from '@auth/SignInCard';
import { liveTile, totalsText, type Totals } from '../chargingFormat';
import { useChargingLayout } from '../chargingLayout';
import { ICON } from '../icons';
import LiveTile from '../LiveTile';
import { EstimateNote } from '../Notes';
import SessionCard from './SessionCard';
import SummaryTiles from './SummaryTiles';
import { tariffName } from '../settings/tariffMatch';
import type { Charging } from '../useCharging';
import Skeleton from '@components/feedback/Skeleton';
import { useRise } from '@components/motion/useRise';

export type Order = 'recent' | 'oldest';

export const periodOptions = () =>
  [
    { value: 7, key: 'charge.filter_7d' },
    { value: 30, key: 'charge.filter_30d' },
    { value: 0, key: 'charge.filter_all' },
  ].map(p => ({ value: p.value, label: tr(p.key) }));

type Row =
  | {
      kind:
        | 'header'
        | 'filters'
        | 'range'
        | 'live'
        | 'summary'
        | 'title'
        | 'empty'
        | 'signin'
        | 'error'
        | 'more';
    }
  | { kind: 'day'; label: string; first: boolean }
  | { kind: 'session'; session: ChargingSession; afterDay: boolean }
  | { kind: 'skeleton'; n: number };

const rowKey = (row: Row) =>
  row.kind === 'session'
    ? `session-${row.session.id}`
    : row.kind === 'day'
    ? `day-${row.label}`
    : row.kind === 'skeleton'
    ? `skeleton-${row.n}`
    : row.kind;

interface Props {
  header: React.ReactNode;
  data: Charging;
  period: Period;
  onPeriod: (period: Period) => void;
  /** The tariff whose place is shown, or null for every place. */
  place: Tariff['id'] | null;
  onPlace: (id: Tariff['id'] | null) => void;
  order: Order;
  onOrder: (order: Order) => void;
  /** In the order shown; null while the place's sessions load. */
  sessions: ChargingSession[] | null;
  placeFailed: boolean;
  /** Of what is shown; null while they load. */
  totals: Totals | null;
  onCopy: () => void;
  onOpen: (id: ChargingSession['id']) => void;
  onDelete: (id: ChargingSession['id']) => void;
}

export default function SessionsTab(props: Props) {
  const { data, period, place, sessions, header } = props;
  const { onPeriod, onOpen, onDelete } = props;
  const t = useWebTokens();
  const fs = sizes.fs;
  const layout = useChargingLayout();
  const [custom, setCustom] = useState('from' in period);
  const { status, summary, config, units } = data;
  const live = useMemo(
    () =>
      liveTile(
        summary?.live,
        data.sessions.find(s => s.inProgress),
        config,
        units,
      ),
    [summary, data.sessions, config, units],
  );

  const showLive = live !== null && status !== 'signin';
  const more = place === null && data.hasMore;
  const failed = status === 'error' || props.placeFailed;
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [{ kind: 'header' }, { kind: 'filters' }];
    if (custom) out.push({ kind: 'range' });
    if (status === 'signin') return [...out, { kind: 'signin' }];
    if (showLive) out.push({ kind: 'live' });
    out.push({ kind: 'summary' }, { kind: 'title' });
    if (failed) return [...out, { kind: 'error' }];
    if (status === 'loading' || !sessions)
      return [
        ...out,
        ...[0, 1, 2].map(n => ({ kind: 'skeleton' as const, n })),
      ];
    if (!sessions.length) return [...out, { kind: 'empty' }];
    groupByDay(sessions, s => s.startTime).forEach((g, n) => {
      out.push({ kind: 'day', label: g.day, first: n === 0 });
      g.items.forEach((session, i) =>
        out.push({ kind: 'session', session, afterDay: i === 0 }),
      );
    });
    if (more) out.push({ kind: 'more' });
    return out;
  }, [custom, status, showLive, failed, sessions, more]);

  const message = (title: string, text?: string) => (
    <>
      <LineIcon icon={ICON.bolt} size={48} color={t.muted} strokeWidth={1.6} />
      <Text
        style={[styles.emptyTitle, { color: t.onSurface, fontSize: fs.title }]}
      >
        {title}
      </Text>
      {text && (
        <Text
          style={[
            styles.emptyText,
            { color: t.onSurfaceVariant, fontSize: fs.label },
          ]}
        >
          {text}
        </Text>
      )}
    </>
  );

  const tariffs = data.tariffs?.tariffs ?? [];
  const draw = (item: Row): React.ReactElement => {
    switch (item.kind) {
      case 'header':
        return <View style={styles.header}>{header}</View>;
      case 'filters':
        return (
          <PeriodFilters
            periods={periodOptions()}
            days={!custom && 'days' in period ? period.days : null}
            onDays={days => {
              setCustom(false);
              onPeriod({ days });
            }}
            onCustom={() => setCustom(c => !c)}
            layout={layout}
          >
            {tariffs.length > 0 && (
              <SelectField
                chip={{ icon: ICON.pin, height: layout.chipHeight }}
                label={tr('charge.filter_location')}
                options={[
                  { value: '', label: tr('charge.filter_all_locations') },
                  ...tariffs.map(x => ({ value: x.id, label: tariffName(x) })),
                ]}
                value={place ?? ''}
                onChange={id => props.onPlace(id || null)}
              />
            )}
          </PeriodFilters>
        );
      case 'range':
        return <CustomRange window={period} onApply={onPeriod} />;
      case 'live':
        return (
          <View style={styles.block}>
            <LiveTile tile={live!} layout={layout} />
          </View>
        );
      case 'summary': {
        const x = props.totals;
        const guessed =
          x && (x.approximate || x.liveCost > 0 || summary?.live?.isEstimated);
        return (
          <View style={[styles.block, styles.summary]}>
            {place !== null && (
              <View style={styles.copy}>
                <WButton
                  secondary
                  label={tr('charge.copy_summary')}
                  disabled={!x}
                  onPress={props.onCopy}
                />
              </View>
            )}
            <SummaryTiles texts={x && totalsText(x, units)} layout={layout} />
            {guessed && <EstimateNote />}
          </View>
        );
      }
      case 'title':
        return (
          <View style={styles.title}>
            <Text
              accessibilityRole="header"
              style={[
                styles.titleText,
                { color: t.onSurface, fontSize: fs.title },
              ]}
            >
              {tr('charge.sessions_title')}
            </Text>
            <SelectField<Order>
              chip={{ icon: ICON.sort, height: layout.chipHeight }}
              label={tr('charge.sort_recent')}
              options={[
                { value: 'recent', label: tr('charge.sort_recent') },
                { value: 'oldest', label: tr('charge.sort_oldest') },
              ]}
              value={props.order}
              onChange={props.onOrder}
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
                fontSize: layout.dayFs,
                marginTop: item.first ? 2 : 24,
              },
            ]}
          >
            {item.label}
          </Text>
        );
      case 'session':
        return (
          <View style={!item.afterDay && styles.cardGap}>
            <SessionCard
              session={item.session}
              units={units}
              layout={layout}
              onOpen={onOpen}
              onDelete={onDelete}
            />
          </View>
        );
      case 'skeleton':
        return (
          <Skeleton style={[styles.skeleton, { backgroundColor: t.tile }]} />
        );
      case 'empty':
        return (
          <View style={styles.empty}>
            {place !== null
              ? message(tr('charge.no_sessions_location'))
              : message(
                  tr('charge.no_sessions_yet'),
                  tr('charge.no_sessions_hint'),
                )}
          </View>
        );
      case 'signin':
        return <SignInCard onSignedIn={data.retry} />;
      case 'error':
        return (
          <View style={styles.empty}>
            {message(tr('errors.load_failed'))}
            <View style={styles.retry}>
              <WButton
                secondary
                label={tr('trip_briefing.retry')}
                onPress={data.retry}
              />
            </View>
          </View>
        );
      case 'more':
        return (
          <View style={styles.more}>
            {data.loadingMore ? (
              <ActivityIndicator color={t.primary} size="large" />
            ) : (
              <WButton
                secondary
                label={tr('charge.load_more')}
                onPress={data.loadMore}
              />
            )}
          </View>
        );
    }
  };
  const renderItem: ListRenderItem<Row> = useCallback(
    ({ item }) => {
      // The header, filters and range bring their own margins.
      const own = ['header', 'filters', 'range', 'signin'].includes(item.kind);
      return (
        <View style={!own && { paddingHorizontal: sizes.pagePadH }}>
          {draw(item)}
        </View>
      );
    },
    // draw only uses what is listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      header,
      period,
      custom,
      layout,
      t,
      place,
      data,
      live,
      props.totals,
      props.order,
      props.onCopy,
      onOpen,
      onDelete,
    ],
  );

  return (
    <FlashList
      data={rows}
      extraData={renderItem}
      {...useRise(renderItem)}
      keyExtractor={rowKey}
      getItemType={row => row.kind}
      stickyHeaderIndices={[1]}
      contentContainerStyle={styles.content}
      style={{ backgroundColor: t.body }}
    />
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: 16 },
  content: { paddingBottom: 32 },
  block: { marginBottom: 16 },
  summary: { gap: 10 },
  copy: { alignItems: 'flex-end' },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
    marginBottom: 12,
  },
  titleText: { flexShrink: 1, fontWeight: '600' },
  day: { marginBottom: 8, marginHorizontal: 4, fontWeight: '700' },
  cardGap: { marginTop: 10 },
  skeleton: { height: 96, borderRadius: 20, marginBottom: 10, opacity: 0.6 },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyTitle: { marginTop: 16, fontWeight: '600', textAlign: 'center' },
  emptyText: { marginTop: 6, textAlign: 'center' },
  retry: { marginTop: 16 },
  more: { alignSelf: 'center', width: '100%', maxWidth: 360, marginTop: 16 },
});
