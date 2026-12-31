// Shared: how charges are classified, totalled and worded (web/shared/charging.js).
import type {
  ChargingConfig,
  ChargingSession,
  ChargingSummary,
  LiveCharge,
} from '@api/endpoints/charging';
import { shortDay, timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import type { PageColors } from '@theme/colors';
import { dist, money, num, type Units } from '@lib/tripFormat';
import { pointOf } from './settings/tariffMatch';

type Kind = 'dc' | 'fast' | 'slow' | 'unk';

/** From here up an AC charge is a wallbox one. */
const AC_FAST_KW = 7.2;
const DC_KW = 25;
/** A real DC charge gets at least this far. */
const DC_MIN_PEAK_KW = 15;

export const isPoisoned = (s?: ChargingSession | null) =>
  s?.powerDataQuality === 'poisoned';
export const isChargingNow = (s: ChargingSession) =>
  s.inProgress === true && s.chargingNow !== false;

export function kindOf(s: ChargingSession): Kind {
  if (s.gunState === 1 || s.gunState === 5) return 'unk';
  if (s.isDc === true) return 'dc';
  const peak = s.peakPower ?? 0;
  if (s.isDc === false)
    return ((isPoisoned(s) ? s.livePowerKw : peak) ?? 0) >= AC_FAST_KW
      ? 'fast'
      : 'slow';
  if (peak >= DC_KW) return 'dc';
  if (peak >= AC_FAST_KW) return 'fast';
  return peak > 0 ? 'slow' : 'unk';
}

export const kindLabel = (s: ChargingSession) => {
  const kind = kindOf(s);
  return tr(`charge.type_${kind === 'unk' ? 'unknown' : kind}`);
};

export function kindTone(kind: Kind, t: PageColors) {
  if (kind === 'dc') return { back: t.tertiarySoft, ink: t.tertiary };
  if (kind === 'fast') return { back: t.primarySoft, ink: t.primary };
  if (kind === 'slow')
    return { back: t.secondaryContainer, ink: t.onSecondaryContainer };
  return { back: t.wellStrong, ink: t.onSurfaceVariant };
}

/** Anything but a complete reading of the metered counter is marked with a ~. */
function approximate(
  kwh: number | null | undefined,
  guessed: boolean | undefined,
  source: string | null | undefined,
): boolean {
  if (guessed) return true;
  return source ? source !== 'metered_counter' : (kwh ?? 0) > 0;
}
export const isApproximate = (s: ChargingSession) =>
  approximate(
    s.energyAdded,
    s.energyIncomplete || s.energyEstimated,
    s.energySource,
  );
export const isLiveApproximate = (l: LiveCharge) =>
  approximate(
    l.sessionKwh,
    l.sessionEnergyIncomplete || l.sessionEnergyEstimated,
    l.sessionEnergySource,
  );

export const peakOf = (s: ChargingSession) =>
  isPoisoned(s) ? 0 : s.peakPower ?? 0;
/** The measured or worked-out power of a charge going on. */
export const livePowerOf = (s: ChargingSession) =>
  isChargingNow(s) ? s.livePowerKw ?? 0 : 0;

export const kw = (v: number) => `${num(v, 1)} kW`;
const kwh = (v: number) => `${num(v, 1)} kWh`;
export const degrees = (v: number, d = 0) => `${num(v, d)}°C`;

export const energyText = (s: ChargingSession) =>
  !isPoisoned(s) && (s.energyAdded ?? 0) > 0
    ? `${isApproximate(s) ? '~' : '+'}${kwh(s.energyAdded!)}`
    : '--';

/** "45 min" or "3h 5m". */
export function minutesText(minutes?: number | null): string {
  if (minutes == null) return '--';
  const m = Math.round(minutes);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

const inPercent = (v?: number | null) => v != null && v >= 0 && v <= 100;
const percent = (v?: number | null) =>
  inPercent(v) ? `${Math.round(v!)}%` : '--';

/** "20% → 64%", or null when neither end is known. */
export const socText = (start?: number | null, end?: number | null) =>
  inPercent(start) || inPercent(end)
    ? `${percent(start)} → ${percent(end)}`
    : null;

/** The battery bar, in percent: from the start level, or from empty without one. */
export function socSpan(s: ChargingSession): { from: number; to: number } {
  const end = s.endSoc ?? s.startSoc;
  const to = inPercent(end) ? end! : 0;
  const from =
    s.endSoc != null && inPercent(s.startSoc) && s.startSoc! <= to
      ? s.startSoc!
      : 0;
  return { from, to };
}

/** The place's name, else its coordinates, else ''. */
export function placeOf(s: ChargingSession): string {
  if (s.placeLabel) return s.placeLabel;
  const at = pointOf(s);
  return at ? `${at.lat.toFixed(3)}, ${at.lng.toFixed(3)}` : '';
}

/** What ended it and the battery's last word, or '' when no cause was recorded: never a guess. */
export function stopText(s: ChargingSession): string {
  if (!s.stopSource) return '';
  const known = (start: string, code: string) =>
    tr(`charge.${start}_${code.replace(/-/g, '_')}`, { defaultValue: code });
  const { lastPackVoltageV: v, lastPackCurrentA: a, lastPackPowerKw: p } = s;
  return [
    known('stop_source', s.stopSource),
    s.lastBmsStateName
      ? known('bms_state', s.lastBmsStateName)
      : s.lastBmsStateCode != null
      ? tr('charge.bms_code', { code: s.lastBmsStateCode })
      : tr('charge.no_bms_code'),
    v != null && `${num(v, 0)} V`,
    a != null && `${num(a, 1)} A`,
    p != null && kw(p),
  ]
    .filter(Boolean)
    .join(' · ');
}

export const dateTime = (ms: number) => `${shortDay(ms)} ${timeOfDay(ms)}`;

export const tempOf = (s: ChargingSession) => s.tempAvg ?? s.tempHigh ?? null;

/** What a kWh of the charge going on costs: the car's own price first, it knows the location tariffs. */
export function liveRate(
  s: ChargingSession | undefined,
  config?: ChargingConfig,
): number {
  if ((s?.electricityRate ?? 0) > 0) return s!.electricityRate!;
  if (
    (config?.dcRate ?? 0) > 0 &&
    s?.gunState === 3 &&
    (s.peakPower ?? 0) >= DC_MIN_PEAK_KW
  )
    return config!.dcRate!;
  return config?.electricityRate ?? 0;
}

/** When the charge will be done: the value and, while it can be told, "Full at 18:30". */
export function completionOf(
  live?: LiveCharge,
): { value: string; at: string } | null {
  if (!live || live.fault) return null;
  if (live.full) return { value: tr('charge.completion_complete'), at: '' };
  if (live.plugged && !live.charging)
    return { value: tr('charge.completion_waiting'), at: '' };
  if (!live.charging || !((live.timeToFullMin ?? 0) > 0)) return null;
  const minutes = Math.max(1, Math.round(live.timeToFullMin!));
  // A clock time says nothing when it is another day.
  if (minutes >= 1440) return { value: minutesText(minutes), at: '' };
  return {
    value: minutesText(minutes),
    at: `${tr('charge.completion_full_at')} ${timeOfDay(
      Date.now() + minutes * 60000,
    )}`,
  };
}

/** The live power, else the average over the finished sessions listed, by their length. */
export function averagePower(
  live: LiveCharge | undefined,
  sessions: ChargingSession[],
): { kw: number; live: boolean } {
  if (live?.charging && !live.isEstimated && (live.powerKw ?? 0) > 0.15)
    return { kw: live.powerKw!, live: true };
  let energy = 0;
  let hours = 0;
  const averages: number[] = [];
  for (const s of sessions) {
    if (s.inProgress || isApproximate(s)) continue;
    if ((s.energyAdded ?? 0) > 0 && (s.durationMinutes ?? 0) > 0) {
      energy += s.energyAdded!;
      hours += s.durationMinutes! / 60;
    } else if ((s.avgPower ?? 0) > 0) averages.push(s.avgPower!);
  }
  if (hours > 0) return { kw: energy / hours, live: false };
  const total = averages.reduce((a, b) => a + b, 0);
  return { kw: averages.length ? total / averages.length : 0, live: false };
}

export interface Totals {
  sessions: number;
  energy: number;
  cost: number;
  dc: number;
  ac: number;
  rangeKm: number;
  approximate: boolean;
  /** The part of the cost the page worked out for the charge going on. */
  liveCost: number;
}

/** The charge going on, which the car's totals leave out until it ends. */
function withLive(
  done: Omit<Totals, 'liveCost'>,
  live: LiveCharge | undefined,
  open: ChargingSession | undefined,
  config?: ChargingConfig,
): Totals {
  if (!live?.charging) return { ...done, liveCost: 0 };
  const energy = Math.max(0, live.sessionKwh ?? 0);
  const liveCost = energy * liveRate(open, config);
  const kind = open ? kindOf(open) : 'unk';
  return {
    sessions: done.sessions + 1,
    energy: done.energy + energy,
    cost: done.cost + liveCost,
    dc: done.dc + (kind === 'dc' ? 1 : 0),
    ac: done.ac + (kind === 'fast' || kind === 'slow' ? 1 : 0),
    rangeKm: done.rangeKm + Math.max(0, open?.rangeGained ?? 0),
    approximate: done.approximate || (energy > 0 && isLiveApproximate(live)),
    liveCost,
  };
}

export function periodTotals(
  s: ChargingSummary,
  open: ChargingSession | undefined,
  config?: ChargingConfig,
): Totals {
  return withLive(
    {
      sessions: s.periodSessions ?? 0,
      energy: s.periodEnergyKwh ?? 0,
      cost: s.periodCost ?? 0,
      dc: s.periodDcCount ?? 0,
      ac: s.periodAcCount ?? 0,
      rangeKm: s.periodRangeGained ?? 0,
      approximate:
        (s.periodEstimatedSessions || s.periodIncompleteSessions || 0) > 0,
    },
    s.live,
    open,
    config,
  );
}

/** The same totals over some of the sessions; the open one counts when it is among them. */
export function totalsOf(
  sessions: ChargingSession[],
  live: LiveCharge | undefined,
  config?: ChargingConfig,
): Totals {
  const done = sessions.filter(s => !s.inProgress);
  const open = sessions.find(s => s.inProgress);
  const sum = (pick: (s: ChargingSession) => number | null | undefined) =>
    done.reduce((a, s) => a + Math.max(0, pick(s) ?? 0), 0);
  const kinds = done.map(kindOf);
  return withLive(
    {
      sessions: done.length,
      energy: sum(s => s.energyAdded),
      cost: sum(s => s.cost),
      dc: kinds.filter(k => k === 'dc').length,
      ac: kinds.filter(k => k === 'fast' || k === 'slow').length,
      rangeKm: sum(s => s.rangeGained),
      approximate: done.some(isApproximate),
    },
    open && live,
    open,
    config,
  );
}

/** The totals as text, "--" where there is nothing. */
export function totalsText(x: Totals, units: Units) {
  const mark = x.approximate ? '~' : '';
  return {
    sessions: x.sessions > 0 ? String(x.sessions) : '--',
    energy: x.energy > 0 ? mark + kwh(x.energy) : '--',
    cost: x.cost > 0 ? mark + money(x.cost, units.currency) : '--',
    kinds: `${x.dc} / ${x.ac}`,
    range: x.rangeKm > 0 ? mark + dist(x.rangeKm, units) : '--',
  };
}

/** What the "Charging now" tile shows; stats without a value are left out. */
export function liveTile(
  live: LiveCharge | undefined,
  open: ChargingSession | undefined,
  config: ChargingConfig | undefined,
  units: Units,
) {
  const charging = live?.charging === true;
  if (!charging && !(open && live?.charging !== false)) return null;
  const kind: Kind = open ? kindOf(open) : 'unk';
  const completion = completionOf(live);
  const soc = inPercent(live?.socPercent) ? live!.socPercent! : open?.endSoc;
  const level = open
    ? socText(open.startSoc, soc)
    : inPercent(soc)
    ? percent(soc)
    : null;

  const own = (open?.livePowerKw ?? 0) > 0;
  const power = own
    ? open!.livePowerKw!
    : charging && live?.powerSource !== 'nominalPlaceholder'
    ? live?.powerKw ?? 0
    : 0;
  const guessedPower = own ? open!.isEstimated : live?.isEstimated;

  const hidden = isPoisoned(open);
  const session = hidden ? 0 : Math.max(0, live?.sessionKwh ?? 0);
  const rowEnergy = !hidden && (open?.energyAdded ?? 0) > 0;
  const added = rowEnergy ? open!.energyAdded! : session;
  const guessedEnergy = rowEnergy
    ? isApproximate(open!)
    : !!live && isLiveApproximate(live);

  const rowCost = (open?.cost ?? 0) > 0;
  const cost = rowCost ? open!.cost! : session * liveRate(open, config);
  const guessedCost = rowCost ? isApproximate(open!) : true;
  const temp = open ? tempOf(open) : null;

  const stats: [string, string | false | undefined][] = [
    [
      'charge.metric_power',
      power > 0 && `${guessedPower ? '≈' : ''}${kw(power)}`,
    ],
    [
      'charge.metric_session',
      added > 0 && `${guessedEnergy ? '~' : ''}${kwh(added)}`,
    ],
    [
      'charge.hero_cost_session',
      cost > 0 && `${guessedCost ? '~' : ''}${money(cost, units.currency)}`,
    ],
    ['charge.detail_temp', temp !== null && degrees(temp)],
    ['charge.metric_ttf', completion?.value],
  ];
  return {
    dc: kind === 'dc',
    kicker: [
      tr('charge.in_progress'),
      open && placeOf(open),
      open && kind !== 'unk' && kindLabel(open),
    ]
      .filter(Boolean)
      .join(' · '),
    title:
      [level, completion?.at].filter(Boolean).join(' · ') ||
      tr('charge.state_charging'),
    percent: inPercent(soc) ? soc! : 0,
    stats: stats.filter((x): x is [string, string] => !!x[1]),
  };
}
