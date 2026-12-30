// Browser: the Dashboard's slower reads: today's events, the drain while parked, the AI summary, module faults.
import { dashboardApi, type AiInsightReply } from '@api/endpoints/dashboard';
import { getParkingNow } from '@api/endpoints/browserDashboard.web';
import { getModuleFaults, type FaultModule } from '@api/endpoints/moduleFaults';
import { safeKeepApi, type SafeKeepStatus } from '@api/endpoints/safeKeep';
import { within } from '@api/within';
import { finite } from '@lib/values';

const DAY = 86400e3;

/** null: the car can't say; undefined: no answer, so the last one stays. */
export async function readSentryToday(): Promise<number | null | undefined> {
  const s = await dashboardApi.recordingStats();
  if (!s) return undefined;
  if (!s.success || s.indexUnavailable) return null;
  return (
    ((s.byType?.sentry ? s.byType.sentry.todayCount : s.sentryTodayCount) ??
      0) +
    ((s.byType?.proximity
      ? s.byType.proximity.todayCount
      : s.proximityTodayCount) ?? 0)
  );
}

export interface Drain {
  soc: number;
  kwh: number | null;
}

const worthTelling = (soc?: number, kwh?: number): Drain | null =>
  finite(soc) && soc < -0.5 && soc >= -100
    ? { soc: -soc, kwh: finite(kwh) && kwh < 0 && kwh > -500 ? -kwh : null }
    : null;

/** What the car used in this park, or in the last one. */
export async function readDrain(): Promise<Drain | null> {
  const now = await getParkingNow().catch(() => null);
  const park = now?.success ? now.current : null;
  if (park) {
    const { energy } = park;
    return park.open &&
      !park.clockUntrusted &&
      Date.now() - (park.startedMs ?? NaN) >= 600e3 &&
      energy?.live
      ? worthTelling(energy.socDelta, energy.kwh)
      : null;
  }
  const last = await dashboardApi.parkingDelta();
  const age = Date.now() - (last?.onTs ?? NaN);
  return last && last.available !== false && age >= 0 && age <= 7 * DAY
    ? worthTelling(last.deltaSoc, last.deltaKwh)
    : null;
}

export type Insight = NonNullable<AiInsightReply['item']> & {
  text: string;
  createdAt: number;
};

/** The stored AI summary, unless it is a month old. */
export async function readInsight(lang: string): Promise<Insight | null> {
  const r = await dashboardApi.aiInsight(lang);
  const item = r?.enabled ? r.item : null;
  const text = item?.text?.trim();
  const createdAt = Number(item?.createdAt);
  return item && text && createdAt > 0 && Date.now() - createdAt <= 30 * DAY
    ? { ...item, text, createdAt }
    : null;
}

/** null once it stops answering: whether it is on is still known from before. */
export async function readSafeKeep(): Promise<SafeKeepStatus> {
  const s = await within(15000, () => safeKeepApi.status());
  if (!s.success || typeof s.enabled !== 'boolean')
    throw new Error('no SafeKeep status');
  return s;
}

export async function readFaults(): Promise<FaultModule[]> {
  const r = await within(15000, getModuleFaults);
  if (r.success !== true) throw new Error('no module faults');
  return (r.modules ?? []).filter(m => m?.status === 'warning');
}
