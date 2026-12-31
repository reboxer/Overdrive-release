// Shared: everything the Charging page shows: the chosen period's totals and sessions, the battery level over
// time, the settings and the tariffs. The totals and newest sessions are read again while the page is open.
import { useMemo, useState } from 'react';
import {
  CHARGING_PAGE_SIZE,
  getChargingBootstrap,
  getChargingConfig,
  getChargingOverview,
  getChargingSessions,
  getSocHistory,
  getTariffs,
  type ChargingConfig,
  type ChargingOverview,
  type ChargingSession,
  type SocPoint,
} from '@api/endpoints/charging';
import { queries, readAgain } from '@api/queries';
import { statusOf } from '@hooks/usePages';
import { useRead } from '@hooks/useRead';
import { useStateFor } from '@hooks/useStateFor';
import { useTripConfig } from '@hooks/useTripConfig';
import { tr } from '@i18n/useT';
import { uniqueBy } from '@lib/values';
import { showToast } from '@platform/toast';
import type { Period } from '@components/calendar/period';
import { unitsFrom } from '@lib/tripFormat';

export const REFRESH = 15000;
/** What came with the first answer isn't asked for again right after it. */
const FRESH = 5000;
const NOT_LIVE = { charging: false, plugged: false, full: false, fault: false };

const ALL = ['charging'];
const OVERVIEW = [...ALL, 'overview'];
const CONFIG = [...ALL, 'config'];
const TARIFFS = [...ALL, 'tariffs'];
const socKey = (hours: number) => [...ALL, 'soc', hours];

/** The first answer brings the settings, the tariffs and the battery level along. */
async function readOverview(
  period: Period,
  hours: number,
  limit: number,
  signal: AbortSignal,
): Promise<ChargingOverview> {
  if (queries.getQueryData(CONFIG))
    return getChargingOverview(period, limit, signal);
  const b = await getChargingBootstrap(period, hours, limit, signal);
  queries.setQueryData(CONFIG, b.config);
  queries.setQueryData(TARIFFS, b.tariffs);
  queries.setQueryData(socKey(hours), b.soc);
  return b.summary && b.sessions
    ? b
    : getChargingOverview(period, limit, signal);
}

/** The car stopped answering: no charge may keep looking live. */
const notLive = (x: ChargingSession): ChargingSession =>
  x.inProgress
    ? {
        ...x,
        chargingNow: false,
        livePowerKw: null,
        timeToFullMin: null,
        isEstimated: false,
      }
    : x;

async function readConfig(signal: AbortSignal): Promise<ChargingConfig> {
  const config = await getChargingConfig(signal);
  if (!config) throw new Error('no settings');
  return config;
}

const NONE: ChargingSession[] = [];
const NO_SOC: SocPoint[] = [];
const retry = () => queries.invalidateQueries({ queryKey: ALL });
const reloadTariffs = () => readAgain(TARIFFS);
/** The totals and newest sessions again, in place. */
const refresh = () => readAgain(OVERVIEW);
/** After a setting was saved. */
const patchConfig = (change: ChargingConfig) =>
  queries.setQueryData<ChargingConfig>(CONFIG, c => ({ ...c, ...change }));

/** `limit`: how many sessions come at once. */
export function useCharging(period: Period, limit = CHARGING_PAGE_SIZE) {
  const key = [...OVERVIEW, period, limit];
  const [socHours, setSocHours] = useState(168);
  const {
    data: overview,
    failed,
    old,
    reading,
    error,
  } = useRead(key, signal => readOverview(period, socHours, limit, signal), {
    every: REFRESH,
    keep: true,
  });
  const rest = { off: !overview && !failed, fresh: FRESH };
  const { data: config, failed: noConfig } = useRead(CONFIG, readConfig, rest);
  const { data: tariffs } = useRead(TARIFFS, getTariffs, rest);
  const { data: soc } = useRead(
    socKey(socHours),
    signal => getSocHistory(socHours, signal),
    { ...rest, keep: true },
  );
  const { config: trips } = useTripConfig();

  // The pages after the first, as they were read. Another period starts over.
  const [older, setOlder] = useStateFor(JSON.stringify(period), () => ({
    rows: NONE,
    more: true,
    loading: false,
  }));
  // Another period's totals stay until its own are in; its sessions go.
  const first = old ? undefined : overview?.sessions;
  const more = (first?.length ?? 0) >= limit;
  const sessions = useMemo(() => {
    if (!first) return NONE;
    // Rows the fresh page no longer has are gone.
    const oldest = first[first.length - 1]?.startTime;
    const rows = more
      ? uniqueBy(
          [...first, ...older.rows.filter(x => x.startTime < oldest)],
          x => String(x.id),
        )
      : first;
    return failed ? rows.map(notLive) : rows;
  }, [first, more, older.rows, failed]);
  const summary = useMemo(() => {
    const s = overview?.summary;
    return failed && s
      ? { ...s, live: { ...NOT_LIVE, sohPercent: s.live?.sohPercent } }
      : s;
  }, [overview, failed]);

  const loadMore = async () => {
    if (older.loading) return;
    setOlder(o => ({ ...o, loading: true }));
    const page = await getChargingSessions(period, sessions.length).catch(
      () => null,
    );
    if (!page) showToast(tr('errors.load_failed'), 'error');
    setOlder(o => ({
      rows: [...o.rows, ...(page ?? NONE)],
      more: page ? page.length >= CHARGING_PAGE_SIZE : o.more,
      loading: false,
    }));
  };

  const editSessions = (
    edit: (rows: ChargingSession[]) => ChargingSession[],
  ) => {
    queries.setQueryData<ChargingOverview>(
      key,
      o => o && { ...o, sessions: o.sessions && edit(o.sessions) },
    );
    setOlder(o => ({ ...o, rows: edit(o.rows) }));
  };
  const patchSession = (
    id: ChargingSession['id'],
    change: Partial<ChargingSession>,
  ) =>
    editSessions(rows =>
      rows.map(x => (x.id === id ? { ...x, ...change } : x)),
    );
  const dropSession = (id: ChargingSession['id']) =>
    editSessions(rows => rows.filter(x => x.id !== id));

  const currency = config?.currency;
  const rate = config?.electricityRate;
  // Trips has the distance unit.
  const mi = unitsFrom(trips).mi;
  const units = useMemo(
    () =>
      unitsFrom({
        distanceUnit: mi ? 'mi' : 'km',
        currency,
        electricityRate: rate,
      }),
    [mi, currency, rate],
  );

  return {
    status: statusOf(!!first, reading, error),
    /** The last read failed, whatever is still shown. */
    failed,
    summary: summary ?? undefined,
    sessions,
    hasMore: more && older.more,
    loadingMore: older.loading,
    soc: soc ?? NO_SOC,
    config: config ?? undefined,
    configFailed: !config && noConfig,
    tariffs: tariffs ?? undefined,
    units,
    socHours,
    setSocHours,
    refresh,
    reloadTariffs,
    loadMore,
    retry,
    patchConfig,
    patchSession,
    dropSession,
  };
}

export type Charging = ReturnType<typeof useCharging>;
