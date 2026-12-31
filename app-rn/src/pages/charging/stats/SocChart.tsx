// Shared: the battery level over the last day, week or month, with the charges shaded.
import React, { useCallback, useMemo } from 'react';
import { Path, Rect } from 'react-native-svg';
import type { SocPoint } from '@api/endpoints/charging';
import { shortDay, timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import Chart, { type Plot } from '@components/charts/Chart';
import { areaPath, linePath } from '@components/charts/linePath';
import PillTabs from '@components/buttons/PillTabs';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
import { useCompact } from '@components/layout/layout';
import { dateTime } from '../chargingFormat';
import { BatteryUprightIcon } from '@components/icons/lineIcons';

const CAR = sizes.button.height > 48;
const TICKS = [0, 25, 50, 75, 100].map(v => ({ at: v / 100, label: `${v}%` }));
const RANGES = [
  { value: 24, key: 'charge.period_24h' },
  { value: 168, key: 'charge.period_7d' },
  { value: 720, key: 'charge.period_30d' },
];

export default function SocChart({
  history,
  hours,
  onHours,
}: {
  history: SocPoint[];
  hours: number;
  onHours: (hours: number) => void;
}) {
  const t = usePageColors();
  const compact = useCompact();
  const { known, from, to } = useMemo(() => {
    const list = history.filter(p => p.soc != null);
    return {
      known: list,
      from: list[0]?.t ?? 0,
      to: list[list.length - 1]?.t ?? 0,
    };
  }, [history]);
  const share = useCallback(
    (ms: number) => (ms - from) / (to - from || 1),
    [from, to],
  );
  const points = useMemo(
    () =>
      known.map(p => ({
        x: share(p.t),
        y: p.soc! / 100,
        color: t.primary,
        lines: [`${Math.round(p.soc!)}%`, dateTime(p.t)],
      })),
    [known, share, t.primary],
  );
  const charges = useMemo(() => {
    const out: { from: number; to: number }[] = [];
    let start: number | null = null;
    known.forEach((p, i) => {
      if (p.charging && start === null) start = p.t;
      if (start !== null && (!p.charging || i === known.length - 1)) {
        out.push({ from: share(start), to: share(p.t) });
        start = null;
      }
    });
    return out;
  }, [known, share]);
  const draw = useCallback(
    (p: Plot) => {
      const line = points.map(q => ({ x: p.x(q.x), y: p.y(q.y) }));
      return (
        <>
          {charges.map(c => (
            <Rect
              key={c.from}
              x={p.x(c.from)}
              y={p.y(1)}
              width={Math.max(1, p.x(c.to) - p.x(c.from))}
              height={p.y(0) - p.y(1)}
              fill={t.primary}
              fillOpacity={0.22}
            />
          ))}
          <Path
            d={areaPath(line, p.y(0))}
            fill={t.primary}
            fillOpacity={0.12}
          />
          <Path
            d={linePath(line)}
            stroke={t.primary}
            strokeWidth={2}
            strokeLinejoin="round"
            fill="none"
          />
        </>
      );
    },
    [points, charges, t.primary],
  );
  // Over a week or a month the time of day says nothing.
  const mark = hours > 24 ? shortDay : timeOfDay;
  const tabs = (
    <PillTabs
      options={RANGES.map(r => ({ value: r.value, label: tr(r.key) }))}
      value={hours}
      onChange={onHours}
      height={CAR ? 50 : 38}
      padH={CAR ? 20 : 14}
      font={CAR ? sizes.fs.body : sizes.fs.label}
      checkGap={8}
    />
  );
  return (
    <WCard
      icon={BatteryUprightIcon}
      fold="never"
      title={tr('charge.chart_soc_title')}
      headerEnd={compact ? undefined : tabs}
    >
      {compact && tabs}
      {known.length > 1 && (
        <Chart
          label={tr('charge.chart_soc_title')}
          height={CAR ? 230 : 200}
          ticks={TICKS}
          axis={[mark(from), mark((from + to) / 2), mark(to)]}
          points={points}
          draw={draw}
        />
      )}
    </WCard>
  );
}
