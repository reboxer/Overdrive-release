// The chip on the picture: the object or road event at the playhead.
import type { Mark, TimelineData } from '@api/endpoints/timeline';
import { numberFormat } from '@i18n/formats';
import { tr } from '@i18n/useT';
import { kindOf, kindText } from './moments';
import type { Chip } from './state';
import { MIN, SEC } from './zone';

const SLACK = 300;
/** A road event stays this long around its moment. */
const ROAD_NEAR = 2 * SEC;
const LONGEST = 10 * MIN;
const ROAD: Record<string, string> = {
  pothole: 'tlview.roadPothole',
  breaker: 'tlview.roadBreaker',
  rough: 'tlview.roadRough',
};

/** An alert before anything else, then the surest. */
const surer = (a: Mark, b: Mark | null) =>
  !b || (!!a.alert !== !!b.alert ? !!a.alert : (a.conf ?? 0) > (b.conf ?? 0));

function markAt(marks: Mark[], t: number): Mark | null {
  let best: Mark | null = null;
  for (const m of marks) {
    if (m.t0 == null || m.t0 < t - LONGEST) continue;
    if (m.t0 > t + SLACK) break;
    if ((m.t1 ?? m.t0) + SLACK >= t && surer(m, best)) best = m;
  }
  return best;
}

const markName = (m: Mark) => {
  const kind = kindOf(m.kind);
  if (kind) return kindText(kind);
  if (m.kind === 'deterrent') return tr('tlview.kindDeterrent');
  return tr(m.kind === 'motion' ? 'tlview.kindMotion' : 'tlview.kindEvent');
};

export function chipAt(data: TimelineData, t: number): Chip | null {
  const mark = markAt(data.marks, t);
  if (mark) {
    const sure =
      mark.conf == null ? null : mark.conf / (mark.conf > 1 ? 100 : 1);
    return {
      kind: kindOf(mark.kind) ?? mark.kind,
      text: [
        markName(mark),
        sure !== null && numberFormat({ style: 'percent' }).format(sure),
      ]
        .filter(Boolean)
        .join(' · '),
    };
  }
  const road = data.road.find(r => Math.abs(r.t - t) <= ROAD_NEAR);
  return road
    ? {
        kind: `road_${road.kind}`,
        text: ROAD[road.kind] ? tr(ROAD[road.kind]) : road.kind,
      }
    : null;
}
