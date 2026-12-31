// Shared: Charging: the Sessions / Stats / Settings tabs, and an opened session laid over the list so the
// list keeps its place.
import { usePagePad } from '@components/layout/layout';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { ChargingSession, Tariff } from '@api/endpoints/charging';
import { tr } from '@i18n/useT';
import { copyText } from '@platform/clipboard';
import { showToast } from '@platform/toast';
import type { Period } from '@components/calendar/period';
import PageTabs from '@components/layout/PageTabs';
import { askDeleteSession } from './chargingActions';
import { periodTotals, totalsOf, totalsText } from './chargingFormat';
import SessionDetail from './detail/SessionDetail';
import SessionsTab, { periodOptions, type Order } from './sessions/SessionsTab';
import SettingsTab from './settings/SettingsTab';
import StatsTab from './stats/StatsTab';
import { tariffName } from './settings/tariffMatch';
import { useCharging } from './useCharging';
import { useOwnTitle } from '@hooks/pageTitle';
import { useSavedTab } from '@hooks/savedTab';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { MONTH_LIMIT, monthPeriod, monthStart } from './simple/figures';
import OnePageCharging from './simple/OnePageCharging';
import { useLocationSessions } from './sessions/useLocationSessions';
import { isoDay } from '@lib/day';
import TabPane from '@components/layout/TabPane';
import { useOpened } from '@hooks/useOpened';

const TABS = ['sessions', 'stats', 'settings'] as const;
type TabId = (typeof TABS)[number];
const TITLES = {
  sessions: 'charge.title',
  stats: 'charge.tab_stats',
  settings: 'charge.tab_settings',
};
type SessionId = ChargingSession['id'];

/** The period in the copied summary: its dates, or "All time". */
function periodText(p: Period): string {
  if ('days' in p && p.days === 0)
    return periodOptions().find(o => o.value === 0)!.label;
  const to = 'days' in p ? Date.now() : p.to ?? Date.now();
  const from = 'days' in p ? to - p.days * 86400000 : p.from;
  return `${isoDay(from)} – ${isoDay(to)}`;
}

export default function ChargingScreen() {
  const padH = usePagePad();
  const link = useRoute().params as { id?: string } | undefined;
  const [tab, setTab, pressTab] = useSavedTab<TabId>('charging', TABS);
  const onePage = useUiMode(s => s.newInterface);
  /** One calendar month, newest first and every place. */
  const simple = useUiMode(isSimple);
  useOwnTitle(tr(TITLES[onePage ? 'sessions' : tab]));
  const [month, setMonth] = useState(() => monthStart());
  const [chosen, setPeriod] = useState<Period>({ days: 7 });
  const [chosenOrder, setOrder] = useState<Order>('recent');
  const [chosenPlace, setPicked] = useState<Tariff['id'] | null>(null);
  const period = useMemo(
    () => (simple ? monthPeriod(month) : chosen),
    [simple, month, chosen],
  );
  const order = simple ? 'recent' : chosenOrder;
  const picked = simple ? null : chosenPlace;
  const data = useCharging(period, simple ? MONTH_LIMIT : undefined);
  const { status, summary, sessions, config, units, tariffs } = data;
  const { hasMore, loadingMore, loadMore, patchSession } = data;
  const { dropSession } = data;

  const known = useMemo(() => tariffs?.tariffs ?? [], [tariffs]);
  const place = known.find(x => x.id === picked);
  const at = useLocationSessions(period, place?.id ?? null, known, sessions);
  const shown = place ? at.sessions : sessions;
  const ordered = useMemo(
    () =>
      shown &&
      [...shown].sort(
        (a, b) => (b.startTime - a.startTime) * (order === 'recent' ? 1 : -1),
      ),
    [shown, order],
  );

  const all = useMemo(
    () =>
      periodTotals(
        summary ?? {},
        sessions.find(s => s.inProgress),
        config,
      ),
    [summary, sessions, config],
  );
  const live = summary?.live;
  const totals = useMemo(() => {
    if (status !== 'ready') return null;
    if (!place) return all;
    return at.sessions && totalsOf(at.sessions, live, config);
  }, [status, place, all, at.sessions, live, config]);

  /** Recorded charges changed: every list and total again. */
  const changed = data.retry;

  const rows = ordered ?? [];
  const { open, show, gone, ...row } = useOpened<SessionId>({
    first: link?.id,
    ids: rows.map(s => s.id),
    hasMore: !place && hasMore,
    loading: loadingMore,
    loadMore,
    // Older sessions go below the newest-first list, above the other one.
    older: order === 'recent' ? 1 : -1,
  });
  // The whole link, so the same session can be opened twice.
  useEffect(() => {
    if (link?.id === undefined) return;
    setTab('sessions');
    show(link.id);
  }, [link, setTab, show]);

  const remove = useCallback(
    async (id: SessionId) => {
      if (!(await askDeleteSession(id))) return;
      gone(id);
      dropSession(id);
      changed();
    },
    [dropSession, changed, gone],
  );

  const copy = useCallback(async () => {
    if (!place || !totals) return;
    const texts = totalsText(totals, units);
    const line = (key: string, value: string) =>
      tr('common.label_value', { label: tr(key), value });
    const ok = await copyText(
      [
        tariffName(place),
        periodText(period),
        line('charge.summary_sessions', String(totals.sessions)),
        line('charge.summary_energy', texts.energy),
        line('charge.summary_cost', texts.cost),
      ].join('\n'),
    );
    showToast(
      tr(ok ? 'charge.summary_copied' : 'charge.summary_copy_failed'),
      ok ? 'success' : 'error',
    );
  }, [place, totals, units, period]);

  const list = {
    data,
    period,
    onPeriod: setPeriod,
    place: place?.id ?? null,
    onPlace: setPicked,
    order,
    onOrder: setOrder,
    sessions: ordered,
    placeFailed: at.failed,
    totals,
    onCopy: copy,
    onOpen: show,
    onDelete: remove,
  };
  return (
    <View style={styles.flex}>
      {!onePage && (
        <PageTabs<TabId>
          tabs={[
            { id: 'sessions', label: tr('charge.tab_sessions') },
            { id: 'stats', label: tr('charge.tab_stats') },
            { id: 'settings', label: tr('charge.tab_settings') },
          ]}
          active={tab}
          onChange={id => {
            show(null);
            pressTab(id);
          }}
        />
      )}
      <View style={styles.flex}>
        {onePage ? (
          <OnePageCharging
            {...list}
            all={all}
            month={month}
            onMonth={setMonth}
          />
        ) : tab === 'sessions' ? (
          <SessionsTab {...list} />
        ) : (
          <ScrollView
            key={tab}
            style={styles.flex}
            contentContainerStyle={styles.page}
            keyboardShouldPersistTaps="handled"
          >
            <TabPane
              id={tab}
              style={[styles.body, { paddingHorizontal: padH }]}
            >
              {tab === 'stats' ? (
                <StatsTab
                  data={data}
                  period={period}
                  onPeriod={setPeriod}
                  totals={all}
                />
              ) : (
                <SettingsTab data={data} onHistoryChanged={changed} />
              )}
            </TabPane>
          </ScrollView>
        )}
        {open !== null && (
          <View style={StyleSheet.absoluteFill}>
            <SessionDetail
              key={open}
              id={open}
              row={rows[row.at]}
              units={units}
              onBack={() => show(null)}
              onPrevious={row.previous}
              onNext={row.next}
              onDelete={remove}
              onChanged={(id, change) => {
                patchSession(id, change);
                changed();
              }}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  body: { paddingTop: 16 },
});
