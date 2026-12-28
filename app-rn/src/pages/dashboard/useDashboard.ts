// Car: the Dashboard's data while it is on screen, on the classic screen's schedule: the vehicle status every 15 s,
// services and tunnels every 5 s, the rest once per visit (today's clips retried while the index warms up).
import { readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { dashboardApi, type AiInsightReply } from '@api/endpoints/dashboard';
import i18n from '@i18n';
import {
  activityRows,
  parseStatus,
  storage,
  type VehicleState,
} from '@lib/dashboardModel';

const STATUS_MS = 15_000;
const DAEMONS_MS = 5_000;
const STATS_RETRY_MS = 1_500;
const STATS_RETRIES = 3;
const VEHICLE_RETRY_MS = 2_000;
const VEHICLE_RETRIES = 10;
const AI_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export interface AiInsight {
  title: string | null;
  text: string;
  createdAt: number;
  model: string;
}

/** No answer counts as a failed read: what is known stays. */
async function known<T>(read: Promise<T | null>): Promise<T> {
  const answer = await read;
  if (answer == null) throw new Error('no answer');
  return answer;
}

/** Asks again, a little later each time, until the answer will do or the tries are used up. */
const insist =
  <T>(
    read: (s: AbortSignal) => Promise<T>,
    done: (answer: T) => boolean,
    tries: number,
    stepMs: number,
  ) =>
  async (s: AbortSignal): Promise<T> => {
    for (let n = 1; ; n++) {
      const answer = await read(s);
      if (done(answer) || n > tries) return answer;
      await new Promise<void>(next => setTimeout(next, stepMs * n));
      if (s.aborted) throw new Error('left');
    }
  };

const readStatus = async (s: AbortSignal): Promise<VehicleState> =>
  parseStatus(
    ...(await Promise.all([
      dashboardApi.status(s),
      dashboardApi.learnedRange(s),
    ])),
  );
const readStats = insist(
  dashboardApi.recordingStats,
  st => !st?.warming,
  STATS_RETRIES,
  STATS_RETRY_MS,
);
// The capacity can be unknown for a while after the daemon starts, as for the classic tile.
const readNominal = insist(
  dashboardApi.nominalCapacity,
  n => !!n,
  VEHICLE_RETRIES,
  VEHICLE_RETRY_MS,
);

async function readActivity(lang: string, s: AbortSignal) {
  const [parking, lastCharge, sentry, stats, ai] = await Promise.all([
    dashboardApi.parkingDelta(s),
    dashboardApi.lastCharge(s),
    dashboardApi.newestSentry(s),
    dashboardApi.recordingStats(s),
    dashboardApi.aiInsight(lang, s),
  ]);
  const now = Date.now();
  const newestSentry =
    sentry && !sentry.warming && !sentry.indexUnavailable
      ? sentry.recordings?.[0]?.timestamp ?? null
      : null;
  return {
    rows: activityRows({ parking, lastCharge, newestSentry, stats, now }),
    ai: aiInsight(ai, now),
  };
}

function aiInsight(r: AiInsightReply | null, now: number): AiInsight | null {
  const item = r?.enabled ? r.item : null;
  const createdAt = item?.createdAt ?? 0;
  const text = (item?.text ?? '').trim();
  if (!item || createdAt <= 0 || now - createdAt > AI_MAX_AGE_MS || !text)
    return null;
  return {
    title: (item.title ?? '').trim() || null,
    text,
    createdAt,
    model: (item.model ?? '').trim(),
  };
}

const VEHICLE = ['dashboard', 'vehicle'];
const refreshVehicle = () => {
  readAgain(VEHICLE);
};

export function useDashboard() {
  const status = useRead(['dashboard', 'status'], readStatus, {
    every: STATUS_MS,
  });
  const daemons = useRead(
    ['dashboard', 'daemons'],
    s => known(dashboardApi.daemons(s)),
    { every: DAEMONS_MS },
  );
  const stats = useRead(['dashboard', 'stats'], s => known(readStats(s)));
  const disk = useRead(['dashboard', 'storage'], async s =>
    known(dashboardApi.storage(s).then(storage)),
  );
  const model = useRead([...VEHICLE, 'model'], s =>
    known(dashboardApi.selectedModel(s)),
  );
  const nominal = useRead([...VEHICLE, 'nominal'], readNominal);
  const lang = i18n.language || 'en';
  const activity = useRead(['dashboard', 'activity', lang], s =>
    readActivity(lang, s),
  );
  const kwh = nominal.data?.nominalKwh;
  const vehicle: VehicleState = status.failed
    ? { kind: 'unavailable' }
    : status.data ?? { kind: 'loading' };
  return {
    data: {
      vehicle,
      daemons: daemons.data,
      /** Undefined until the first answer, null when it can't be read; so are storage and activity. */
      stats: stats.data ?? (stats.failed ? null : undefined),
      storage: disk.data ?? (disk.failed ? null : undefined),
      model: model.data,
      nominalKwh: typeof kwh === 'number' && kwh > 0 ? kwh : null,
      activity: activity.data?.rows ?? (activity.failed ? null : undefined),
      ai: activity.data?.ai ?? null,
    },
    refreshVehicle,
  };
}
