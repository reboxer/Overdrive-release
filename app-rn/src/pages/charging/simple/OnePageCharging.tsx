// Shared: Charging in the new interface, on one page: the charge under way, the battery in one line, then the month
// with its cost and its charges, and the prices. Advanced shows the classic charts and list in the month's place.
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import {
  chargingExportPath,
  getChargingSessions,
  type ChargingSession,
  type LiveCharge,
} from '@api/endpoints/charging';
import { useSavedCopy } from '@api/offlineCopy';
import { PageLookContext } from '@components/cards/changed';
import Skeleton from '@components/feedback/Skeleton';
import { usePagePad } from '@components/layout/layout';
import AdvancedTile from '@components/rows/AdvancedTile';
import { BigCard, BigRow } from '@components/rows/BigRows';
import { saveAndTell } from '@hooks/saveAndTell';
import { useLinkedTab } from '@hooks/savedTab';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { useRead } from '@hooks/useRead';
import { groupByDay, monthName } from '@i18n/dateText';
import { num } from '@lib/tripFormat';
import { usePageColors } from '@theme/colors';
import { isChargingNow, type Totals } from '../chargingFormat';
import SessionsTab, { type SessionsProps } from '../sessions/SessionsTab';
import SettingsTab from '../settings/SettingsTab';
import StatsTab from '../stats/StatsTab';
import { REFRESH, type Charging } from '../useCharging';
import { marked, monthPeriod, say } from './figures';
import MonthCard, { DayCharges } from './MonthCard';
import { BatteryLine, NowCard, Stopped } from './TopCards';

const LOOK = { onePage: true, changed: [], revealed: false };
const LINKS = ['settings'];
const NOT_KNOWN: LiveCharge = {};

/** The charge under way: listed, or read on its own when it began in another month than the one shown. */
function useOpenCharge(data: Charging, charging: boolean) {
  const listed = data.sessions.find(isChargingNow);
  const { data: newest } = useRead(
    ['charging', 'open'],
    signal => getChargingSessions({ days: 0 }, 0, 5, signal),
    {
      every: REFRESH,
      off:
        !charging ||
        !!listed ||
        data.status !== 'ready' ||
        // Nothing is recorded, so there is nothing to find.
        data.config?.enabled === false,
    },
  );
  return charging ? listed ?? newest?.find(isChargingNow) : undefined;
}

interface Props extends SessionsProps {
  /** Of the whole period, for the charts. */
  all: Totals;
  /** The month shown: its first moment. */
  month: number;
  onMonth: (month: number) => void;
}

export default function OnePageCharging({
  all,
  month,
  onMonth,
  ...list
}: Props) {
  const { data, onOpen } = list;
  const t = usePageColors();
  const pad = usePagePad();
  const simple = useUiMode(isSimple);
  /** Claims nothing live, and offers nothing to change. */
  const copy = useSavedCopy();
  const scroll = useRef<FlashListRef<unknown>>(null);
  /** Counts the times the price was asked for. */
  const [price, setPrice] = useState(0);
  const { status, summary, sessions, config, tariffs } = data;
  const live = (!copy && summary?.live) || NOT_KNOWN;
  const open = useOpenCharge(data, live.charging === true);
  const { data: before } = useRead(
    ['charging', 'before', month],
    signal => getChargingSessions({ from: 0, to: month - 1 }, 0, 1, signal),
    { off: !simple },
  );
  const days = useMemo(
    () =>
      simple && status === 'ready'
        ? groupByDay(
            sessions.filter(s => s.id !== open?.id),
            s => s.startTime,
          )
        : [],
    [simple, status, sessions, open?.id],
  );
  const toEnd = () => scroll.current?.scrollToEnd({ animated: false });
  useLinkedTab(LINKS, () => {
    // The settings are the last thing on the page; they show once they are read.
    setTimeout(toEnd, 600);
  });

  const read = !copy && !!config && !!tariffs;
  const range = monthPeriod(month);
  const inMonth = (s: ChargingSession) =>
    s.startTime >= range.from && s.startTime <= range.to;
  const ever = summary?.lifetimeEnergyKwh ?? 0;
  const sides = { paddingHorizontal: pad };
  const lead = (
    <View style={[styles.stack, styles.lead, !simple && styles.apart, sides]}>
      <Stopped data={data} live={live} />
      {live.charging && (
        <NowCard data={data} live={live} open={open} onOpen={onOpen} />
      )}
      <BatteryLine data={data} live={live} />
      {simple ? (
        <>
          <MonthCard
            data={data}
            month={month}
            // Not known yet: the arrow stays usable.
            older={before?.length !== 0}
            pending={
              sessions.some(s => s.inProgress) || (!!open && inMonth(open))
            }
            onMonth={onMonth}
            onPrice={
              read && !((config?.electricityRate ?? 0) > 0)
                ? () => {
                    setPrice(n => n + 1);
                    // Once its card has unfolded.
                    setTimeout(toEnd, 340);
                  }
                : undefined
            }
          />
          {status === 'loading' && (
            <Skeleton style={[styles.waiting, { backgroundColor: t.tile }]} />
          )}
        </>
      ) : (
        <StatsTab
          onePage
          data={data}
          period={list.period}
          onPeriod={list.onPeriod}
          totals={all}
        />
      )}
    </View>
  );
  const tail = (
    <PageLookContext.Provider value={LOOK}>
      <View style={[styles.stack, styles.tail, sides]}>
        {simple && ever > 0 && (
          <BigCard>
            {/* No count: the car's also has the plugs that added nothing. */}
            <BigRow
              first
              name={say('all_time')}
              value={`${marked(num(ever, 0), {
                least: (summary?.lifetimeIncompleteSessions ?? 0) > 0,
                approx: (summary?.lifetimeEstimatedSessions ?? 0) > 0,
              })} kWh`}
            />
          </BigCard>
        )}
        {read && (
          <SettingsTab
            data={data}
            askRate={price}
            onHistoryChanged={data.retry}
          />
        )}
        {simple && (
          <BigCard>
            <BigRow
              first
              name={say('export', { month: monthName(month) })}
              onPress={() =>
                saveAndTell(
                  chargingExportPath(range, null),
                  'charging-sessions.csv',
                  'charge',
                )
              }
            />
          </BigCard>
        )}
        {/* This page shows information rather than options. */}
        <AdvancedTile name={say('charts')} note={say('charts_hint')} />
      </View>
    </PageLookContext.Provider>
  );
  if (!simple)
    return (
      <SessionsTab
        {...list}
        onePage
        listRef={scroll as never}
        lead={lead}
        tail={tail}
      />
    );
  return (
    <FlashList
      ref={scroll as never}
      data={days}
      extraData={data}
      keyExtractor={x => x.day}
      renderItem={({ item }) => (
        <View style={sides}>
          <DayCharges
            day={item.day}
            sessions={item.items}
            data={data}
            onOpen={onOpen}
          />
        </View>
      )}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={lead}
      ListFooterComponent={tail}
      contentContainerStyle={styles.page}
    />
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 32 },
  stack: { gap: 12 },
  lead: { paddingTop: 16 },
  /** From the filters. */
  apart: { paddingBottom: 12 },
  tail: { paddingTop: 16 },
  waiting: { height: 96, borderRadius: 20, opacity: 0.6 },
});
