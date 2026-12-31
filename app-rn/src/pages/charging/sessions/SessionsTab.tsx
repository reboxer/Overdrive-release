// Shared: the Sessions tab: filters, the charge going on, the period's totals, then the charges by day.
import { usePagePad } from '@components/layout/layout';
import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import {
  FlashList,
  type FlashListRef,
  type ListRenderItem,
} from '@shopify/flash-list';
import {
  chargingExportPath,
  type ChargingSession,
  type Tariff,
} from '@api/endpoints/charging';
import { groupByDay, shortDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import CustomRange from '@components/calendar/CustomRange';
import type { Period } from '@components/calendar/period';
import PeriodFilters from '@components/calendar/PeriodFilters';
import SelectField from '@components/forms/SelectField';
import { usePageColors } from '@theme/colors';
import { saveAndTell } from '@hooks/saveAndTell';
import WButton from '@components/buttons/WButton';
import { liveTile, totalsText, type Totals } from '../chargingFormat';
import { useChargingLayout } from '../chargingLayout';
import LiveTile from '../LiveTile';
import { EstimateNote } from '../Notes';
import SessionCard from './SessionCard';
import SummaryTiles from './SummaryTiles';
import { tariffName } from '../settings/tariffMatch';
import type { Charging } from '../useCharging';
import Skeleton from '@components/feedback/Skeleton';
import { useRise } from '@components/motion/useRise';
import {
  ArrowDownWideNarrowIcon,
  MapPinIcon,
  ZapIcon,
} from '@components/icons/lucide';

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
        | 'filters'
        | 'range'
        | 'live'
        | 'summary'
        | 'title'
        | 'empty'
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

export interface SessionsProps {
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

interface Props extends SessionsProps {
  /** Between other things, in the new interface: the filters scroll along, and what goes on now is above. */
  onePage?: boolean;
  listRef?: React.Ref<FlashListRef<Row>>;
  lead?: React.ReactElement;
  tail?: React.ReactElement;
}

export default function SessionsTab(props: Props) {
  const padH = usePagePad();
  const { data, period, place, sessions } = props;
  const { onPeriod, onOpen, onDelete, onePage = false } = props;
  const t = usePageColors();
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

  const showLive = live !== null && !onePage;
  const more = place === null && data.hasMore;
  const failed = status === 'error' || props.placeFailed;
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = onePage ? [{ kind: 'filters' }] : [];
    if (custom) out.push({ kind: 'range' });
    if (showLive) out.push({ kind: 'live' });
    out.push({ kind: 'summary' }, { kind: 'title' });
    if (failed) return [...out, { kind: 'error' }];
    if (status === 'loading' || !sessions)
      return [
        ...out,
        ...[0, 1, 2].map(n => ({ kind: 'skeleton' as const, n })),
      ];
    if (!sessions.length) return [...out, { kind: 'empty' }];
    groupByDay(sessions, s => s.startTime, shortDay).forEach((g, n) => {
      out.push({ kind: 'day', label: g.day, first: n === 0 });
      g.items.forEach((session, i) =>
        out.push({ kind: 'session', session, afterDay: i === 0 }),
      );
    });
    if (more) out.push({ kind: 'more' });
    return out;
  }, [onePage, custom, status, showLive, failed, sessions, more]);

  const message = (title: string, text?: string) => (
    <>
      <LineIcon icon={ZapIcon} size={48} color={t.outline} strokeWidth={1.6} />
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
  const filters = (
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
          chip={{ icon: MapPinIcon, height: layout.chipHeight }}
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
  const draw = (item: Row): React.ReactElement => {
    switch (item.kind) {
      case 'filters':
        return filters;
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
            <View style={styles.copy}>
              <WButton
                secondary
                label={tr('charge.export_csv')}
                onPress={() =>
                  saveAndTell(
                    chargingExportPath(period, place),
                    'charging-sessions.csv',
                    'charge',
                  )
                }
              />
              {place !== null && (
                <WButton
                  secondary
                  label={tr('charge.copy_summary')}
                  disabled={!x}
                  onPress={props.onCopy}
                />
              )}
            </View>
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
              chip={{
                icon: ArrowDownWideNarrowIcon,
                height: layout.chipHeight,
              }}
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
      case 'error':
        return (
          <View style={styles.empty}>
            {message(tr('errors.load_failed'))}
            <View style={styles.retry}>
              <WButton
                secondary
                label={tr('common.retry')}
                onPress={data.retry}
              />
            </View>
          </View>
        );
      case 'more':
        return (
          <View style={styles.more}>
            {data.loadingMore ? (
              <Spinner instant size="large" />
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
      // These bring their own margins.
      const own = item.kind === 'range' || item.kind === 'filters';
      return (
        <View style={!own && { paddingHorizontal: padH }}>{draw(item)}</View>
      );
    },
    // draw only uses what is listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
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

  const list = (
    <FlashList
      data={rows}
      extraData={renderItem}
      {...useRise(renderItem)}
      keyExtractor={rowKey}
      getItemType={row => row.kind}
      ref={props.listRef}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={props.lead}
      ListFooterComponent={props.tail}
      contentContainerStyle={styles.content}
    />
  );
  if (onePage) return list;
  return (
    <View style={styles.tab}>
      {filters}
      {list}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flex: 1, paddingTop: 12 },
  content: { paddingBottom: 32 },
  block: { marginBottom: 16 },
  summary: { gap: 10 },
  copy: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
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
