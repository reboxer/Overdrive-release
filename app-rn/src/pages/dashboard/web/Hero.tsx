// Browser: the Dashboard's first card: what the car is doing, its charge and range, and the car from above.
import { isRtl } from '@theme/sides';
import React, { useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import Loop from '@components/motion/Loop';
import { CLIP_DOT } from '@components/motion/motion';
import { usePageColors, type PageColors } from '@theme/colors';
import { gradient } from '@theme/surface';
import { useCell } from './CardGrid';
import { hint } from '@platform/hint';
import { useDashSize } from './look';
import { useNavigation } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { finite } from '@lib/values';
import { readSentryToday } from './reads';
import { tr } from '@i18n/useT';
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
import CarDrawing, { carHeight } from './CarDrawing';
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
import {
  Bar,
  DashCard,
  Figure,
  ICON,
  Link,
  MiniToggle,
  Rows,
  tinted,
} from './parts';
import type { CarRange, LearnedRange } from './range';
import { useClip } from './useClip';
import {
  CircleDotIcon,
  Rows2Icon,
  ShieldIcon,
  SnowflakeIcon,
} from '@components/icons/lucide';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';

const ROW_ICON = {
  climate: SnowflakeIcon,
  windows: Rows2Icon,
  tyres: CircleDotIcon,
  sentry: ShieldIcon,
};

/** The gear's colour, and what is behind it. */
function driveColors(
  mode: DriveState['mode'],
  t: PageColors,
): [string, string] {
  switch (mode) {
    case 'ready':
    case 'driving':
      return [t.primary, t.primarySoft];
    case 'charging':
      return [t.tertiary, t.tertiarySoft];
    case 'reverse':
    case 'neutral':
    case 'plugged':
      return [t.warning, t.warningSoft];
    case 'fault':
      return [t.bad, t.badSoft];
    default:
      return [t.onSurface, t.well];
  }
}

function Drive({ state, units }: { state: DriveState; units: Units }) {
  const t = usePageColors();
  const { mode, on, gear, kmh, title, detail } = state;
  const power = tr(
    `dashboard.drive_power_${
      mode === 'pending' ? 'pending' : on ? 'on' : 'off'
    }`,
  );
  const [ink, face] = driveColors(mode, t);
  const soft = { color: t.onSurfaceVariant };
  return (
    <View role="status" style={styles.drive}>
      <View
        ref={hint(gear !== '--' ? gearName(gear) : undefined)}
        role="img"
        aria-label={`${tr('dashboard.drive_metric_gear')} ${gearName(gear)}`}
        style={[styles.gear, { backgroundColor: face }]}
      >
        <Text style={[styles.gearText, { color: ink }]}>{gear}</Text>
      </View>
      <View style={styles.fill}>
        <Text
          role="heading"
          aria-level={2}
          style={[styles.title, { color: t.onSurface }]}
        >
          {title}
        </Text>
        <Text style={[styles.detail, soft]}>
          {detail ? `${power} · ${detail}` : power}
        </Text>
      </View>
      {kmh !== null && (
        <View style={styles.speed}>
          <Text style={[styles.speedName, soft]}>
            {tr('dashboard.drive_metric_speed')}
          </Text>
          <Text style={[styles.speedText, { color: t.onSurface }]}>
            {speed(kmh, units)}
            <Text style={[styles.speedUnit, soft]}>{speedUnit(units)}</Text>
          </Text>
        </View>
      )}
    </View>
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
  const t = usePageColors();
  const navigation = useNavigation();
  const { learnedFirst, saving } = useDash(
    useShallow(s => ({
      learnedFirst: s.learnedFirst,
      saving: s.savingFirst,
    })),
  );
  const label = tr('dashboard.prefer_personalized_range');
  const small = [styles.small, { color: t.onSurfaceVariant }];
  const ranges = [
    [tr('trip.card.personalized_range'), dist(learned.km, units)],
    [
      tr('dashboard.kicker_vehicle'),
      own.totalKm > 0 ? dist(own.totalKm, units) : '--',
    ],
  ];
  if (!learnedFirst && own.totalKm > 0) ranges.reverse();
  return (
    <View style={styles.learned}>
      {own.totalKm > 0 && (
        <View style={styles.prefer}>
          <Text style={[small, styles.shrink]}>{label}</Text>
          <MiniToggle
            value={learnedFirst}
            disabled={saving}
            label={label}
            onChange={preferLearned}
          />
        </View>
      )}
      <View style={styles.ranges}>
        {ranges.map(([name, value]) => (
          <View key={name} style={styles.pair}>
            <Text style={small}>{name}</Text>
            <Text style={[small, styles.rangeValue, { color: t.onSurface }]}>
              {value}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.meta}>
        {learned.lowerKm > 0 && learned.upperKm > 0 && (
          <Text style={small}>
            {tr('trip.range_confidence')} · {distValue(learned.lowerKm, units)}–
            {distValue(learned.upperKm, units)} {distUnit(units)}
          </Text>
        )}
        {learned.samples > 0 && (
          <Text style={small}>
            {tr('trip.range.samples', { count: learned.samples })}
          </Text>
        )}
        {learned.legs && (
          <Text style={small}>
            {tr('dashboard.range_breakdown', {
              ev: dist(learned.legs.evKm, units),
              fuel: dist(learned.legs.fuelKm, units),
            })}
          </Text>
        )}
        <Link
          label={tr('trip.range_cal.button')}
          size={12}
          onPress={() =>
            (navigation.navigate as (name: string, params: object) => void)(
              'trips',
              { tab: 'calibrate-range' },
            )
          }
          style={styles.calibrate}
        />
      </View>
    </View>
  );
}

function Fuel({ percent, km }: { percent: number; km: string }) {
  const t = usePageColors();
  const color = percent <= 15 ? t.bad : percent <= 30 ? t.warning : t.primary;
  return (
    <View style={[styles.fuel, { backgroundColor: t.well }]}>
      <LineIcon icon={ICON.fuel} size={16} color={t.onSurface} />
      <Bar
        percent={percent}
        height={6}
        face={{ backgroundColor: color }}
        style={styles.fuelBar}
      />
      <Text style={[styles.fuelText, { color: t.onSurface }]}>
        {Math.round(percent)}%{km}
      </Text>
    </View>
  );
}

function Row({
  icon,
  label,
  fact,
  onPress,
}: {
  icon: LineArt;
  label: string;
  fact: Fact;
  onPress?: () => void;
}) {
  const t = usePageColors();
  const plain = { backgroundColor: t.well };
  const tones: Record<Fact['tone'], [string, ViewStyle]> = {
    good: [t.primary, plain],
    warn: [t.warning, tinted(t.well, t.warningSoft)],
    alert: [t.bad, tinted(t.well, t.badSoft)],
    '': [t.onSurfaceVariant, plain],
  };
  const [ink, face] = tones[fact.tone];
  const loud = fact.tone === 'warn' || fact.tone === 'alert';
  return (
    <Pressable
      accessibilityRole={onPress && 'button'}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.row, face]}
    >
      <LineIcon icon={icon} size={18} color={ink} />
      <Text style={[styles.rowName, { color: t.onSurfaceVariant }]}>
        {label}
      </Text>
      <Text style={[styles.rowText, { color: loud ? ink : t.onSurface }]}>
        {fact.text}
      </Text>
    </Pressable>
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
  const t = usePageColors();
  const navigation = useNavigation();
  const { phone, folded, soc: size, car: carWidth, beside } = useDashSize();
  const { measure } = useCell();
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
  const color = !known || soc >= 50 ? null : soc < 20 ? t.bad : t.warning;
  const km =
    learned && (learnedFirst || !own.totalKm) ? learned.km : own.totalKm;
  const fuel = above(status?.range?.fuelPercent);
  // What the row in the middle is taller than its content.
  const parts = useRef({ middle: 0, above: 0, below: 0 });
  const note =
    (part: 'middle' | 'above' | 'below') => (e: LayoutChangeEvent) => {
      parts.current[part] = e.nativeEvent.layout.height;
      const { middle, above: over, below } = parts.current;
      measure('slack', Math.min(over + below, middle - carHeight(carWidth)));
    };
  const chips = (
    <Chips status={status} health={health} clipMs={clip?.ms ?? null} />
  );
  return (
    <DashCard
      stretches
      face={gradient(
        `radial-gradient(380px 320px at ${isRtl() ? 20 : 80}% 42%, ${
          t.primarySoft
        }, transparent 72%), linear-gradient(180deg, ${
          t.sheen
        }, transparent 140px)`,
      )}
      style={styles.clip}
    >
      <Drive state={state} units={units} />
      <View
        onLayout={note('middle')}
        style={[styles.middle, { columnGap: beside }]}
      >
        <View style={styles.fill}>
          <View style={styles.slack} onLayout={note('above')} />
          <View style={{ marginTop: phone ? 16 : 20 }}>
            <Figure
              count
              text={known ? percent(soc) : '--'}
              style={[
                styles.soc,
                {
                  color: color ?? t.onSurface,
                  fontSize: size,
                  lineHeight: size * 0.95,
                },
              ]}
              unit={{
                marginStart: 2,
                fontSize: size * 0.37,
                fontWeight: '600',
              }}
            />
            <Figure
              count
              text={km > 0 ? dist(km, units) : '--'}
              style={[styles.range, { color: t.onSurface }]}
              unit={styles.rangeUnit}
            />
            <Bar
              percent={known ? soc : 0}
              height={10}
              face={
                color
                  ? { backgroundColor: color }
                  : gradient(
                      `linear-gradient(90deg, ${t.primary}, ${t.tertiary})`,
                    )
              }
              sweep={!!status?.charging?.charging}
              style={styles.bar}
            />
            {learned && <Learned own={own} learned={learned} units={units} />}
            {fuel > 0 && (
              <Fuel
                percent={fuel}
                km={own.fuelKm > 0 ? ` · ${dist(own.fuelKm, units)}` : ''}
              />
            )}
          </View>
          <View style={styles.slack} onLayout={note('below')} />
          {!phone && chips}
        </View>
        <View style={[styles.car, phone && styles.carPhone]}>
          <CarDrawing
            car={car}
            tyres={tyres}
            units={units}
            mode={state.mode}
            width={carWidth}
            onUnlock={unlock}
          />
        </View>
      </View>
      {phone && chips}
      <View style={styles.rows}>
        <Rows of={folded ? [3, 2] : [5]} gap={8}>
          {[
            <Row
              icon={ICON.lock}
              label={tr('dashboard.metric_lock')}
              fact={doorsFact(car)}
            />,
            <Row
              icon={ROW_ICON.climate}
              label={tr('dashboard.glance_climate')}
              fact={climateFact(car)}
              onPress={() =>
                (navigation.navigate as (name: string, params: object) => void)(
                  'vehicle',
                  { tab: 'climate' },
                )
              }
            />,
            <Row
              icon={ROW_ICON.windows}
              label={tr('dashboard.glance_windows')}
              fact={windowsFact(car)}
            />,
            <Row
              icon={ROW_ICON.tyres}
              label={tr('dashboard.glance_tyres')}
              fact={tyresFact(tyres)}
            />,
            <Row
              icon={ROW_ICON.sentry}
              label={tr('dashboard.glance_sentry')}
              fact={sentry}
            />,
          ]}
        </Rows>
      </View>
      {clip && (
        <View style={[styles.strip, { backgroundColor: t.badSoft }]}>
          <Loop
            motion={CLIP_DOT}
            style={[styles.stripDot, { backgroundColor: t.bad }]}
          />
          <Text style={[styles.stripText, { color: t.bad }]}>{clip.text}</Text>
        </View>
      )}
    </DashCard>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  clip: { overflow: 'hidden' },
  drive: { flexDirection: 'row', alignItems: 'center', columnGap: 14 },
  gear: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearText: { fontSize: 19, fontWeight: '800' },
  title: { fontSize: 22, fontWeight: '700', lineHeight: 26.4 },
  detail: { marginTop: 2, fontSize: 13, lineHeight: 17.55 },
  speed: { alignItems: 'flex-end' },
  speedName: { fontSize: 12, fontWeight: '500', lineHeight: 16.8 },
  speedText: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 23.8,
    fontVariant: ['tabular-nums'],
  },
  speedUnit: {
    marginStart: 4,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 12,
  },
  middle: { flexGrow: 1, flexDirection: 'row' },
  slack: { flexGrow: 1 },
  soc: { fontWeight: '700' },
  range: { marginTop: 8, fontSize: 22, fontWeight: '600', lineHeight: 25.3 },
  rangeUnit: { marginStart: 4, fontSize: 13 },
  bar: { marginTop: 18 },
  car: { justifyContent: 'center' },
  carPhone: { marginTop: 16 },
  learned: { marginTop: 14 },
  small: { fontSize: 12, fontWeight: '500', lineHeight: 16.2 },
  prefer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 },
  pair: { flexDirection: 'row', gap: 6 },
  rangeValue: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    marginTop: 2,
  },
  calibrate: { marginStart: 'auto' },
  fuel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  fuelBar: { flex: 1, minWidth: 30 },
  fuelText: { fontSize: 13, fontWeight: '600' },
  rows: { marginTop: 20 },
  row: { flexGrow: 1, alignItems: 'flex-start', padding: 12, borderRadius: 16 },
  rowName: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 15.6,
  },
  rowText: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 18.75,
    ...({ hyphens: 'auto', overflowWrap: 'anywhere' } as object),
  },
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  stripDot: { width: 7, height: 7, borderRadius: 4 },
  stripText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 16.9,
    fontVariant: ['tabular-nums'],
  },
});
