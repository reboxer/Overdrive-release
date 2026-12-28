// Browser: the learned range beside the car's own (core.js personalizedRangeSnapshot).
import type { CarStatus } from '@api/endpoints/browserDashboard.web';
import type { RangeEstimate, RangeReply } from '@api/endpoints/trip';
import { finite } from '@lib/values';
import { above } from './format';

export interface CarRange {
  hybrid: boolean;
  evKm: number;
  fuelKm: number;
  totalKm: number;
}

/** The car's own range; a petrol leg or tank means a plug-in hybrid. */
export function carRange(s: CarStatus | null): CarRange {
  const r = s?.range ?? {};
  const evKm = above(r.elecRangeKm);
  const fuelKm = above(r.fuelRangeKm);
  const hybrid = r.isPhev === true || fuelKm > 0 || finite(r.fuelPercent);
  return {
    hybrid,
    evKm,
    fuelKm,
    totalKm: above(r.totalRangeKm) || evKm + (hybrid ? fuelKm : 0),
  };
}

export interface LearnedRange {
  km: number;
  lowerKm: number;
  upperKm: number;
  samples: number;
  /** Both legs of a hybrid, else null. */
  legs: { evKm: number; fuelKm: number } | null;
}

function estimate(e?: RangeEstimate | null) {
  const km = above(e?.predictedRangeKm);
  if (!e || !km) return null;
  const a = above(e.lowerBoundKm) || km;
  const b = above(e.upperBoundKm) || km;
  return {
    km,
    lower: Math.min(a, b),
    upper: Math.max(a, b),
    samples: Math.round(above(e.sampleCount)),
  };
}

/** What earlier trips say this charge is good for; null while they say nothing. */
export function learnedRange(
  own: CarRange,
  reply: RangeReply | null,
): LearnedRange | null {
  if (!reply?.success) return null;
  const ev = estimate(reply.range);
  const fuel = estimate(reply.fuelRange);
  if (!ev && !fuel) return null;
  if (!own.hybrid && !fuel)
    return {
      km: ev!.km,
      lowerKm: ev!.lower,
      upperKm: ev!.upper,
      samples: ev!.samples,
      legs: null,
    };
  // A leg without an estimate keeps the car's own number.
  const evKm = ev?.km ?? own.evKm;
  const fuelKm = fuel?.km ?? own.fuelKm;
  return {
    km: Math.round(above(reply.totalRangeKm)) || evKm + fuelKm,
    lowerKm: (ev?.lower ?? own.evKm) + (fuel?.lower ?? own.fuelKm),
    upperKm: (ev?.upper ?? own.evKm) + (fuel?.upper ?? own.fuelKm),
    samples: (ev?.samples ?? 0) + (fuel?.samples ?? 0),
    legs: evKm > 0 && fuelKm > 0 ? { evKm, fuelKm } : null,
  };
}
