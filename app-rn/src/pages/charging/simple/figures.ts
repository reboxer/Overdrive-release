// Shared: what the one-page Charging says about charges: no energy from readings that contradict each other, and how
// exact the rest is. A total carries the marks of the charges it is made of.
import type {
  ChargingSession,
  LiveCharge,
  Tariff,
} from '@api/endpoints/charging';
import { tr } from '@i18n/useT';
import { dist, money, num, type Units } from '@lib/tripFormat';
import {
  completionOf,
  isApproximate,
  isLiveApproximate,
  isPoisoned,
  kindOf,
  minutesText,
  socText,
} from '../chargingFormat';
import { ownerOf } from '../settings/tariffMatch';
import { word } from '../settings/words';

/** The car sends no more at once. */
export const MONTH_LIMIT = 200;

export const say = (key: string, vars: Record<string, unknown> = {}) =>
  tr(`charge.simple.${key}`, vars);

export function monthStart(at = Date.now(), step = 0): number {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth() + step, 1).getTime();
}
export const monthPeriod = (start: number) => ({
  from: start,
  to: monthStart(start, 1) - 1,
});

interface Marks {
  /** Part of it wasn't seen. */
  least: boolean;
  approx: boolean;
}
const mark = (on: Marks, add: Marks) => {
  on.least ||= add.least;
  on.approx ||= add.approx;
};

function figureOf(s: ChargingSession) {
  const kwh = !isPoisoned(s) && (s.energyAdded ?? 0) > 0 ? s.energyAdded! : 0;
  return {
    kwh,
    // To the cent, so that lines and totals add up. Only a real 0 is free.
    cost: s.cost == null ? null : Math.round(s.cost * 100) / 100 || s.cost,
    least: s.energyIncomplete === true,
    approx: isApproximate(s),
    /** A plug that added nothing is not a charge. */
    counts: (s.energyAdded ?? 0) > 0 || (s.endSoc ?? 0) > (s.startSoc ?? 0),
  };
}

export function sumOf(sessions: ChargingSession[], currency: string) {
  const none = () => ({ least: false, approx: false });
  const sum = {
    count: 0,
    priced: 0,
    kwh: 0,
    energy: none(),
    /** By currency: two have no sum. */
    money: new Map<string, Marks & { value: number }>(),
    /** What the average per kWh is taken over. */
    known: { cost: 0, kwh: 0, approx: false },
    unreadable: sessions.some(isPoisoned),
  };
  for (const s of sessions) {
    const f = figureOf(s);
    if (f.counts) sum.count++;
    if (f.counts && f.cost !== null) sum.priced++;
    if (f.cost !== null) {
      const own = s.currency || currency;
      const total = sum.money.get(own) ?? { value: 0, ...none() };
      total.value += f.cost;
      mark(total, f);
      sum.money.set(own, total);
      if (f.kwh) {
        sum.known.cost += f.cost;
        sum.known.kwh += f.kwh;
        // The ratio of two lower bounds is no bound.
        sum.known.approx ||= f.approx || f.least;
      }
    }
    if (f.kwh) {
      sum.kwh += f.kwh;
      mark(sum.energy, f);
    }
  }
  return sum;
}
type Sum = ReturnType<typeof sumOf>;

/** The mark before it keeps "~" in front of the figure in Arabic and Hebrew. */
export const marked = (text: string, f: Marks) =>
  f.least
    ? say('at_least', { value: text })
    : f.approx
    ? `\u200e~${text}`
    : text;

const costText = (value: number, currency: string, f: Marks) =>
  value === 0 ? say('free') : marked(money(value, currency), f);

/** On one line that breaks between two, never inside one; in Arabic and Hebrew they don't run together. */
const facts = (list: (string | false | null)[]) =>
  list
    .filter((x): x is string => !!x)
    .map(x => `\u2068${x.replace(/ /g, '\u00a0')}\u2069`)
    .join('\u00a0· ');

const countText = (count: number) => say('count', { count });
const pricedText = (x: Sum) =>
  x.priced < x.count && say('priced', { priced: x.priced, total: x.count });

/** The saved place it was made at. Not the one that priced it: a default also prices charges elsewhere. */
function placeText(s: ChargingSession, tariffs: Tariff[]): string {
  const owner = ownerOf(s, tariffs);
  return (
    tariffs.find(x => x.id === owner)?.label ||
    s.placeLabel ||
    (!tariffs.length && s.tariffLabel) ||
    ''
  );
}

/** The month's figures: the cost first, then what a kWh came to, and the energy. */
export function monthFigures(x: Sum) {
  const byCost = [...x.money].sort((a, b) => b[1].value - a[1].value);
  const [first, second] = byCost;
  return {
    cost: first && {
      value: byCost
        .slice(0, 3)
        .map(([currency, m]) => costText(m.value, currency, m))
        .join('\n'),
      label: pricedText(x) || say('cost'),
    },
    average:
      first && !second && x.known.kwh > 0
        ? {
            value: marked(money(x.known.cost / x.known.kwh, first[0]), {
              least: false,
              approx: x.known.approx,
            }),
            label: say('average'),
          }
        : undefined,
    energy: {
      value: x.kwh ? marked(num(x.kwh, 0), x.energy) : '--',
      unit: 'kWh',
      label: countText(x.count),
    },
  };
}

const used = (x: Sum) => x.count > 0 || x.money.size > 0;
const total = (x: Sum) =>
  [...x.money.values()].reduce((n, m) => n + m.value, 0);

/** Where the money went: up to three saved places, then "Other". Nothing without two groups to tell apart. */
export function splitOf(
  sessions: ChargingSession[],
  tariffs: Tariff[],
  currency: string,
) {
  const owners = new Map(sessions.map(s => [s, ownerOf(s, tariffs)]));
  const at = (test: (owner: string | null) => boolean) =>
    sumOf(
      sessions.filter(s => test(owners.get(s) ?? null)),
      currency,
    );
  const places = [...new Set(owners.values())]
    .filter(id => id !== null)
    .map(id => ({ id, sum: at(owner => owner === id) }))
    .filter(p => used(p.sum))
    .sort((a, b) => total(b.sum) - total(a.sum))
    .slice(0, 3);
  const other = at(owner => !places.some(p => p.id === owner));
  if (!places.length || places.length + (used(other) ? 1 : 0) < 2) return [];
  const part = (id: string, name: string, x: Sum) => {
    const [paid] = x.money;
    return {
      id,
      name,
      what: facts([
        x.kwh > 0 && `${marked(num(x.kwh, 0), x.energy)} kWh`,
        (paid && pricedText(x)) || countText(x.count),
      ]),
      cost: paid ? costText(paid[1].value, paid[0], paid[1]) : say('no_price'),
    };
  };
  return [
    ...places.map(p =>
      part(
        p.id,
        tariffs.find(x => x.id === p.id)?.label ||
          word('charge.tariff_unnamed'),
        p.sum,
      ),
    ),
    ...(used(other) ? [part('', say('other'), other)] : []),
  ];
}

/** One line of the month's statement. */
export function lineOf(s: ChargingSession, tariffs: Tariff[], units: Units) {
  const f = figureOf(s);
  return {
    place:
      placeText(s, tariffs) ||
      say(kindOf(s) === 'dc' ? 'fast_charge' : 'charge'),
    what: facts([
      f.kwh
        ? `${marked(num(f.kwh, 1), f)} kWh`
        : !f.counts && say('nothing_added'),
      s.startSoc != null && s.endSoc != null && socText(s.startSoc, s.endSoc),
      !s.inProgress &&
        s.durationMinutes != null &&
        minutesText(s.durationMinutes),
    ]),
    priced: f.cost !== null,
    cost:
      f.cost !== null
        ? costText(f.cost, s.currency || units.currency, f)
        : f.counts
        ? say('no_price')
        : '',
  };
}

/** The charge under way, its cost first. `open` is its record, once the car has one. */
export function nowFigures(
  live: LiveCharge,
  open: ChargingSession | undefined,
  tariffs: Tariff[],
  units: Units,
) {
  const f = figureOf(open ?? { id: '', startTime: 0 });
  const kwh =
    f.kwh || (isPoisoned(open) ? 0 : Math.max(0, live.sessionKwh ?? 0));
  const marks = {
    least: f.least || live.sessionEnergyIncomplete === true,
    approx: f.approx || isLiveApproximate(live),
  };
  const added = kwh ? say('added', { kwh: marked(num(kwh, 1), marks) }) : '';
  const cost =
    f.cost !== null
      ? say('so_far', {
          cost: costText(f.cost, open?.currency || units.currency, marks),
        })
      : '';
  const done = live.full ? null : completionOf(live);
  const place = open && placeText(open, tariffs);
  return {
    where: [say('charging'), place].filter(Boolean).join(' · '),
    title: cost || added || say('charging'),
    cells: [
      done && (done.at || say('left', { duration: done.value })),
      !!cost && added,
    ].filter((x): x is string => !!x),
  };
}

/** Live values only: an old level would read as the level now. */
export function batteryFacts(live: LiveCharge, phev: boolean, units: Units) {
  const { socPercent: soc, sohPercent: soh, rangeKm: range } = live;
  const state = live.fault
    ? ('fault' as const)
    : live.full
    ? ('full' as const)
    : live.plugged && !live.charging
    ? ('plugged' as const)
    : null;
  // A hybrid at exactly 100% may show the estimator's starting value.
  const health =
    soh != null && soh > 0 && soh <= 100 && !(phev && Math.round(soh) === 100);
  return {
    percent: soc != null && soc >= 0 && soc <= 100 ? Math.round(soc) : null,
    state,
    more: [
      range != null &&
        range >= 0 &&
        say(phev ? 'range_left_electric' : 'range_left', {
          distance: dist(range, units),
        }),
      health && say('health', { value: `${Math.round(soh)}%` }),
    ].filter((x): x is string => !!x),
  };
}
