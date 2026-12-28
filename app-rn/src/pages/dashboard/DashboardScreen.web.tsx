// Browser: the Dashboard (index.html): the car at a glance, then cards the user can put in another order.
// The car's own Dashboard is another page: DashboardScreen.android.tsx.
import React, { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useTranslation } from 'react-i18next';
import { useOnFocus } from '@hooks/useOnFocus';
import ThemeButton from '@app/web/ThemeButton';
import TabbedPage from '@components/layout/TabbedPage';
import { useRead } from '@hooks/useRead';
import { useWebTokens, type WebTokens } from '@theme/webTokens';
import Charging from './web/Charging';
import Commands from './web/Commands';
import { readCar, useDash, watchStatus } from './web/dashStore';
import { num } from './web/format';
import type { Units } from './web/format';
import Hero from './web/Hero';
import Info from './web/Info';
import Location from './web/Location';
import { FaultsCard, InsightCard } from './web/Notices';
import { CardHead, ICON, Ico } from './web/parts';
import { carRange, learnedRange } from './web/range';
import { readDrain, readFaults, readInsight } from './web/reads';
import { useCardOrder, type CardId } from './web/useCardOrder';
import './web/dash.css';
import { useColorScheme } from '@theme/scheme';
import { GripVerticalIcon } from '@components/icons/lucide';
const TITLES: Record<CardId, [kicker: string, title: string]> = {
  commands: ['dashboard.kicker_commands', 'dashboard.card_commands'],
  charging: ['charge.kicker', 'charge.card_title'],
  location: ['dashboard.kicker_position', 'dashboard.card_location'],
  info: ['dashboard.kicker_vehicle', 'dashboard.card_info'],
};

/** The theme's colours for dash.css. */
const colours = (t: WebTokens) =>
  ({
    '--tile': t.tile,
    '--text': t.onSurface,
    '--sub': t.onSurfaceVariant,
    '--outline': t.outline,
    '--well': t.cssWell,
    '--well-2': t.cssWell2,
    '--primary': t.primary,
    '--primary-soft': t.primarySoft,
    '--on-primary': t.onPrimary,
    '--tertiary': t.tertiary,
    '--tertiary-soft': t.tertiarySoft,
    '--warning': t.warning,
    '--warning-soft': t.warningSoft,
    '--bad': t.bad,
    '--bad-soft': t.badSoft,
    '--online': t.online,
    '--sheen': t.sheen,
    '--more': t.secondaryContainer,
    '--on-more': t.onSecondaryContainer,
  } as React.CSSProperties);

function useSlowReads() {
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const ai = useDash(s => s.status?.genAiDashboardEnabled === true);
  const { data: insight } = useRead(
    ['insight', lang],
    () => readInsight(lang),
    { every: 300000, off: !ai },
  );
  const { data: drain } = useRead(['drain'], readDrain, { every: 60000 });
  // Faults stay as they were while the car doesn't answer.
  const { data: faults } = useRead(['faults'], readFaults, { every: 60000 });
  return { insight: ai ? insight : null, drain, faults: faults ?? [] };
}

function Cards() {
  const { t: tr } = useTranslation();
  const t = useWebTokens();
  const light = useColorScheme() === 'light';
  const { status, reply } = useDash(
    useShallow(s => ({
      status: s.status,
      reply: s.learned,
    })),
  );
  useOnFocus(watchStatus);
  useRead(['dashboard'], readCar, { every: 6000 });
  const { insight, drain, faults } = useSlowReads();
  const { order, drag, grid, cards, start, place } = useCardOrder();

  const units: Units = {
    mi: status?.distanceUnit === 'mi',
    pressure: status?.pressureUnit ?? 'psi',
  };
  const { own, learned } = useMemo(() => {
    const range = carRange(status);
    return { own: range, learned: learnedRange(range, reply) };
  }, [status, reply]);

  const head = (id: CardId) => (
    <CardHead
      kicker={tr(TITLES[id][0])}
      title={tr(TITLES[id][1])}
      start={
        id === 'charging' && (
          <div className="db-tile">
            <Ico d={ICON.bolt} size={20} />
          </div>
        )
      }
      end={
        <button
          type="button"
          tabIndex={-1}
          className="db-grip"
          aria-label={tr('dashboard.drag_to_reorder')}
          onPointerDown={start(id)}
        >
          <Ico d={GripVerticalIcon} size={18} />
        </button>
      }
    />
  );
  const body: Record<CardId, React.ReactNode> = {
    commands: <Commands />,
    charging: <Charging />,
    location: <Location head={head('location')} />,
    info: <Info units={units} own={own} learned={learned} />,
  };

  return (
    <div className={`db ${light ? 'is-light' : ''}`} style={colours(t)}>
      <header className="db-top">
        <div>
          <h1>{tr('dashboard.heading')}</h1>
          <p>{tr('dashboard.subtitle')}</p>
          {drain && (
            <p className="db-drain">
              {tr(`dashboard.parked_drain${drain.kwh === null ? '' : '_kwh'}`, {
                soc: `${num(drain.soc, 1)}%`,
                kwh: num(drain.kwh ?? 0, 1),
              })}
            </p>
          )}
        </div>
        <ThemeButton />
      </header>
      <div ref={grid} className={`db-grid ${insight ? '' : 'no-insight'}`}>
        <Hero units={units} own={own} learned={learned} />
        {insight && (
          <InsightCard
            key={insight.id ?? insight.createdAt}
            insight={insight}
          />
        )}
        {faults.length > 0 && <FaultsCard faults={faults} />}
        {order.map(id => (
          <section
            key={id}
            ref={el => {
              cards.current[id] = el;
            }}
            className={`db-card db-${id} ${
              drag?.id === id ? 'db-dragged' : ''
            }`}
            style={place(id)}
          >
            {id !== 'location' && head(id)}
            {body[id]}
          </section>
        ))}
        {drag && (
          <div
            className={`db-ghost db-${drag.id}`}
            style={{
              order: drag.order.indexOf(drag.id) + 1,
              height: drag.height,
              minHeight: 0,
            }}
          />
        )}
      </div>
    </div>
  );
}

export default function DashboardScreen({
  header,
}: {
  header?: React.ReactNode;
}) {
  return (
    <TabbedPage header={header}>
      <Cards />
    </TabbedPage>
  );
}
