// Browser: the Dashboard's first card: what the car is doing, its charge and range, and the car from above.
import React from 'react';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { finite } from '@lib/values';
import { readSentryToday } from './reads';
import { tr } from '@i18n/useT';
import Toggle from '@components/forms/Toggle';
import { confirmDialog } from '@components/dialog/ConfirmDialog';
import { useRead } from '@hooks/useRead';
import {
  climateFact,
  doorsFact,
  tyresFact,
  tyreViews,
  windowsFact,
  type Fact,
} from './carGlance';
import CarDrawing from './CarDrawing';
import Chips from './Chips';
import { preferLearned, send, useDash } from './dashStore';
import { driveState, gearName, type DriveState } from './driveState';
import {
  above,
  dist,
  distUnit,
  distValue,
  percent,
  speed,
  speedUnit,
  type Units,
} from './format';
import { Bar, Figure, ICON, Ico } from './parts';
import type { CarRange, LearnedRange } from './range';
import { useClip } from './useClip';
import {
  CircleDotIcon,
  Rows2Icon,
  ShieldIcon,
  SnowflakeIcon,
} from '@components/icons/lucide';
import type { LineArt } from '@components/icons/LineIcon';

const ROW_ICON = {
  climate: SnowflakeIcon,
  windows: Rows2Icon,
  tyres: CircleDotIcon,
  sentry: ShieldIcon,
};

function Drive({ state, units }: { state: DriveState; units: Units }) {
  const { mode, on, gear, kmh, title, detail } = state;
  const power = tr(
    `dashboard.drive_power_${
      mode === 'pending' ? 'pending' : on ? 'on' : 'off'
    }`,
  );
  const known = gear !== '--';
  return (
    <div className={`db-drive is-${mode}`} role="status">
      <div
        className="db-gear"
        title={known ? gearName(gear) : undefined}
        aria-label={`${tr('dashboard.drive_metric_gear')} ${gearName(gear)}`}
      >
        {gear}
      </div>
      <div>
        <h2>{title}</h2>
        <p>{detail ? `${power} · ${detail}` : power}</p>
      </div>
      {kmh !== null && (
        <div className="db-speed">
          <span>{tr('dashboard.drive_metric_speed')}</span>
          <strong>
            {speed(kmh, units)}
            <small className="db-unit">{speedUnit(units)}</small>
          </strong>
        </div>
      )}
    </div>
  );
}

/** The learned range beside the car's own, and which of them leads. */
function Learned({
  own,
  learned,
  units,
}: {
  own: CarRange;
  learned: LearnedRange;
  units: Units;
}) {
  const navigation = useNavigation();
  const { learnedFirst, saving } = useDash(
    useShallow(s => ({
      learnedFirst: s.learnedFirst,
      saving: s.savingFirst,
    })),
  );
  const label = tr('dashboard.prefer_personalized_range');
  return (
    <div className="db-learned">
      {own.totalKm > 0 && (
        <div className="db-prefer">
          <span>{label}</span>
          <div className="db-mini-switch">
            <Toggle
              value={learnedFirst}
              disabled={saving}
              label={label}
              onChange={preferLearned}
            />
          </div>
        </div>
      )}
      <div
        className={`db-ranges ${
          !learnedFirst && own.totalKm > 0 ? 'own-first' : ''
        }`}
      >
        <span>
          {tr('trip.card.personalized_range')}
          <strong>{dist(learned.km, units)}</strong>
        </span>
        <span>
          {tr('dashboard.kicker_vehicle')}
          <strong>{own.totalKm > 0 ? dist(own.totalKm, units) : '--'}</strong>
        </span>
      </div>
      <div className="db-meta">
        {learned.lowerKm > 0 && learned.upperKm > 0 && (
          <span>
            {tr('trip.range_confidence')} · {distValue(learned.lowerKm, units)}–
            {distValue(learned.upperKm, units)} {distUnit(units)}
          </span>
        )}
        {learned.samples > 0 && (
          <span>{tr('trip.range.samples', { count: learned.samples })}</span>
        )}
        {learned.legs && (
          <span>
            {tr('dashboard.range_breakdown', {
              ev: dist(learned.legs.evKm, units),
              fuel: dist(learned.legs.fuelKm, units),
            })}
          </span>
        )}
        <button
          type="button"
          className="db-link"
          onClick={() =>
            (navigation.navigate as (name: string, params: object) => void)(
              'trips',
              { tab: 'calibrate-range' },
            )
          }
        >
          {tr('trip.range_cal.button')}
        </button>
      </div>
    </div>
  );
}

function Row({
  icon,
  label,
  fact,
  onClick,
}: {
  icon: LineArt;
  label: string;
  fact: Fact;
  onClick?: () => void;
}) {
  const className = `db-row ${fact.tone}`;
  const inside = (
    <>
      <Ico d={icon} size={18} />
      <span>{label}</span>
      <strong>{fact.text}</strong>
    </>
  );
  return onClick ? (
    <button type="button" className={className} onClick={onClick}>
      {inside}
    </button>
  ) : (
    <div className={className}>{inside}</div>
  );
}

/** Sentry and proximity events recorded today. */
function useSentryToday(): Fact {
  const { data: n } = useRead(
    ['sentryToday'],
    async () => {
      const got = await readSentryToday();
      // Without an answer the last one stays.
      if (got === undefined) throw new Error('no answer');
      return got;
    },
    { every: 60000 },
  );
  if (n === null) return { text: '--', tone: '' };
  return n > 0
    ? { text: tr('dashboard.glance_sentry_count', { n }), tone: 'warn' }
    : { text: tr('dashboard.glance_sentry_none'), tone: 'good' };
}

async function unlock() {
  const sure = await confirmDialog({
    title: tr('dashboard.unlock_car_confirm'),
    body: '',
    confirmLabel: tr('vehicle.unlock'),
    cancelLabel: tr('common.cancel'),
  });
  if (sure) send('unlock', '/api/vehicle/unlock');
}

export default function Hero({
  units,
  own,
  learned,
}: {
  units: Units;
  own: CarRange;
  learned: LearnedRange | null;
}) {
  const navigation = useNavigation();
  const { status, health, car, learnedFirst } = useDash(
    useShallow(s => ({
      status: s.status,
      health: s.health,
      car: s.car,
      learnedFirst: s.learnedFirst,
    })),
  );
  const sentry = useSentryToday();
  const clip = useClip();
  const state = driveState(status);
  const tyres = tyreViews(car);
  const soc = status?.soc?.percent;
  const known = finite(soc) && soc >= 0;
  const level = !known ? '' : soc < 20 ? 'is-low' : soc < 50 ? 'is-mid' : '';
  const km =
    learned && (learnedFirst || !own.totalKm) ? learned.km : own.totalKm;
  const fuel = above(status?.range?.fuelPercent);
  return (
    <section className="db-card db-hero">
      <div
        className={`db-glance ${status?.charging?.charging ? 'charging' : ''}`}
      >
        <Drive state={state} units={units} />
        <CarDrawing
          car={car}
          tyres={tyres}
          units={units}
          mode={state.mode}
          onUnlock={unlock}
        />
        <div className="db-side">
          <div className={`db-soc ${level}`}>
            <Figure text={known ? percent(soc) : '--'} count />
          </div>
          <div className="db-range">
            <Figure text={km > 0 ? dist(km, units) : '--'} count />
          </div>
          <Bar percent={known ? soc : 0} className={level} />
          {learned && <Learned own={own} learned={learned} units={units} />}
          {fuel > 0 && (
            <div
              className={`db-fuel ${
                fuel <= 15 ? 'is-low' : fuel <= 30 ? 'is-warn' : ''
              }`}
            >
              <Ico d={ICON.fuel} size={16} />
              <div>
                <i style={{ width: `${Math.min(100, fuel)}%` }} />
              </div>
              <span>
                {Math.round(fuel)}%
                {own.fuelKm > 0 && ` · ${dist(own.fuelKm, units)}`}
              </span>
            </div>
          )}
        </div>
        <Chips status={status} health={health} clipMs={clip?.ms ?? null} />
        <div className="db-rows">
          <Row
            icon={ICON.lock}
            label={tr('dashboard.metric_lock')}
            fact={doorsFact(car)}
          />
          <Row
            icon={ROW_ICON.climate}
            label={tr('dashboard.glance_climate')}
            fact={climateFact(car)}
            onClick={() =>
              (navigation.navigate as (name: string, params: object) => void)(
                'vehicle',
                { tab: 'climate' },
              )
            }
          />
          <Row
            icon={ROW_ICON.windows}
            label={tr('dashboard.glance_windows')}
            fact={windowsFact(car)}
          />
          <Row
            icon={ROW_ICON.tyres}
            label={tr('dashboard.glance_tyres')}
            fact={tyresFact(tyres)}
          />
          <Row
            icon={ROW_ICON.sentry}
            label={tr('dashboard.glance_sentry')}
            fact={sentry}
          />
        </div>
        {clip && (
          <div className="db-strip">
            <i />
            <span>{clip.text}</span>
          </div>
        )}
      </div>
    </section>
  );
}
