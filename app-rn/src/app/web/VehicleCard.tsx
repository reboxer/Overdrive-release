// Browser: the sidebar's car: its charge, range and health, and the petrol of a hybrid (core.js updateEvStatus).
import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { sideCar } from '@components/car/carPicture';
import CarScene from '@components/car/CarScene';
import { useDash } from '@pages/dashboard/web/dashStore';
import {
  above,
  chargePower,
  dist,
  num,
  type Units,
} from '@pages/dashboard/web/format';
import { carRange } from '@pages/dashboard/web/range';
import { useModel } from '@pages/vehicle/stores/modelStore';
import LineIcon from '@components/icons/LineIcon';
import { clamp } from '@lib/values';
import { sweep, transition } from './motion';
import { PageColors, usePageColors } from '@theme/colors';
import { RangeIcon } from '@components/icons/lineIcons';
import { FuelIcon, ZapIcon } from '@components/icons/lucide';

/** Without a range from the car: about this far on one percent. */
const KM_PER_PERCENT = 4;

const gradient = (css: string) =>
  ({ backgroundImage: `linear-gradient(${css})` } as ViewStyle);
const fill = (light: string, mid: string, dark: string) =>
  gradient(`180deg, ${light}, ${mid} 50%, ${dark}`);
const HEALTHY = fill('#BBF7D0', '#22C55E', '#15803D');
const LOW = fill('#FDE68A', '#F59E0B', '#B45309');
const EMPTY = fill('#FECACA', '#EF4444', '#991B1B');
const fillFor = (soc: number) =>
  soc <= 20 ? EMPTY : soc <= 50 ? LOW : HEALTHY;

/** The stronger the charger, the faster the light runs. */
const SPEEDS = [
  [3.6, 5],
  [11, 3.6],
  [22, 2.6],
  [50, 1.6],
  [150, 1],
];
const sweepSeconds = (kw: number) =>
  kw > 0 ? SPEEDS.find(([most]) => kw <= most)?.[1] ?? 0.8 : 2.4;

const healthColor = (t: PageColors, percent: number) =>
  percent >= 90
    ? t.online
    : percent >= 80
    ? t.primary
    : percent >= 70
    ? t.warning
    : t.bad;

function Stage({
  soc,
  charging,
  kw,
}: {
  soc: number;
  charging: boolean;
  kw: number;
}) {
  const t = usePageColors();
  const { picture, set, look } = sideCar.use();
  const saves = useModel(s => s.saves);
  useEffect(() => {
    sideCar.read();
  }, [saves]);
  return (
    <View style={styles.stage}>
      {picture && (
        <Image
          source={{ uri: picture }}
          resizeMode="contain"
          style={StyleSheet.absoluteFill}
        />
      )}
      {set && (
        <View key={look} style={styles.drawing} pointerEvents="none">
          <CarScene picture="side" set={set} onState={sideCar.hear} />
        </View>
      )}
      <View style={styles.battery}>
        <View
          style={[
            styles.level,
            fillFor(soc),
            transition('width', 600),
            { width: `${soc}%` },
          ]}
        />
        {charging && (
          <View style={[styles.level, styles.light, sweep(sweepSeconds(kw))]} />
        )}
      </View>
      <View
        style={[
          styles.bolt,
          { backgroundColor: t.primary },
          transition('transform', 400, 'cubic-bezier(0.34, 1.56, 0.64, 1)'),
          { transform: [{ scale: charging ? 1 : 0 }] },
        ]}
      >
        <LineIcon icon={ZapIcon} size={14} color={t.onPrimary} />
      </View>
    </View>
  );
}

function Line({
  label,
  value,
  icons = [],
  color,
}: {
  label: string;
  value: string;
  icons?: ('bolt' | 'pump')[];
  color?: string;
}) {
  const t = usePageColors();
  return (
    <View style={styles.line}>
      <View style={styles.lineLabel}>
        {icons.map(name => (
          <LineIcon
            key={name}
            icon={name === 'bolt' ? ZapIcon : FuelIcon}
            size={13}
            color={name === 'bolt' ? t.primary : t.warning}
          />
        ))}
        <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
          {label}
        </Text>
      </View>
      <Text style={[styles.strong, { color: color ?? t.onSurface }]}>
        {value}
      </Text>
    </View>
  );
}

function FuelCard({
  percent,
  km,
  units,
}: {
  percent: number;
  km: number;
  units: Units;
}) {
  const t = usePageColors();
  const color = percent <= 15 ? t.bad : t.warning;
  return (
    <View style={[styles.card, { backgroundColor: t.warningSoft }]}>
      <View style={styles.line}>
        <View style={styles.lineLabel}>
          <LineIcon icon={FuelIcon} size={18} color={t.warning} />
          <Text style={[styles.title, { color: t.onSurfaceVariant }]}>
            {tr('vehicle.fuel')}
          </Text>
        </View>
        <Text style={[styles.fuelPercent, { color }]}>
          {`${Math.round(percent)}%`}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: t.warningSoft }]}>
        <View
          style={[
            styles.trackFill,
            transition('width', 600),
            { width: `${Math.min(100, percent)}%`, backgroundColor: color },
          ]}
        />
      </View>
      {km > 0 && (
        <Line
          icons={['pump']}
          label={tr('vehicle.personalized_label')}
          value={dist(km, units)}
        />
      )}
    </View>
  );
}

export default function VehicleCard() {
  const t = usePageColors();
  const { status, soc, reply } = useDash(
    useShallow(s => ({ status: s.status, soc: s.soc, reply: s.learned })),
  );
  const units: Units = {
    mi: status?.distanceUnit === 'mi',
    pressure: status?.pressureUnit ?? 'psi',
  };
  const range = status?.range;
  const waiting = soc === null && status?.vehicleDataReady === false;
  const own = carRange(status);
  const learned = reply?.success ? reply : null;
  const evKm = above(learned?.range?.predictedRangeKm);
  const fuelKm = above(learned?.fuelRange?.predictedRangeKm);
  const bothKm = above(learned?.totalRangeKm);
  // Learned when both legs are, else the car's own; an electric car has no second leg.
  const combinedKm =
    evKm && fuelKm && bothKm ? bothKm : own.fuelKm ? own.totalKm : 0;
  const charge = status?.charging;
  const charging = charge?.charging === true;
  const health = above(status?.soh?.percent);
  const fuel = above(range?.fuelPercent);

  let far = `-- ${units.mi ? 'mi' : 'km'}`;
  if (waiting) far = '—';
  else if (typeof range?.elecRangeKm === 'number')
    far = dist(range.elecRangeKm, units);
  else if (soc !== null) far = `~${dist(soc * KM_PER_PERCENT, units)}`;

  return (
    <>
      <View style={[styles.card, { backgroundColor: t.well }]}>
        <View style={styles.line}>
          <Text style={[styles.title, { color: t.onSurfaceVariant }]}>
            {tr('status.vehicle_status')}
          </Text>
          <Text
            style={[
              waiting ? styles.waiting : styles.percent,
              { color: t.onSurface },
            ]}
          >
            {waiting
              ? tr('status.waiting_vehicle')
              : soc === null
              ? '--%'
              : `${Math.round(soc)}%`}
          </Text>
        </View>
        <Stage
          soc={clamp(soc ?? 0, 0, 100)}
          charging={charging}
          kw={charge?.chargingPowerKW ?? 0}
        />
        <View style={styles.line}>
          <View style={styles.lineLabel}>
            <LineIcon icon={RangeIcon} size={14} color={t.outline} />
            <Text
              style={[
                styles.text,
                {
                  color: range?.isCritical
                    ? t.bad
                    : range?.isLow
                    ? t.warning
                    : t.onSurfaceVariant,
                },
              ]}
            >
              {far}
            </Text>
          </View>
          <Text
            style={[
              styles.strong,
              { color: charging ? t.primary : t.onSurface },
            ]}
          >
            {charging ? chargePower(charge) ?? tr('status.charging') : '-- kW'}
          </Text>
        </View>
        {health > 0 && (
          <Line
            label="SOH"
            value={`${num(health, 1)}%`}
            color={healthColor(t, health)}
          />
        )}
        {evKm > 0 && (
          <Line
            icons={['bolt']}
            label={tr('vehicle.personalized_label')}
            value={dist(evKm, units)}
          />
        )}
        {combinedKm > 0 && (
          <Line
            icons={['bolt', 'pump']}
            label={tr('vehicle.combined_label')}
            value={dist(combinedKm, units)}
          />
        )}
      </View>
      {fuel > 0 && (
        <FuelCard percent={fuel} km={fuelKm || own.fuelKm} units={units} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6, padding: 16, borderRadius: 20 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  lineLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  title: { flexShrink: 1, fontSize: 13, fontWeight: '600' },
  percent: {
    fontSize: 26,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  waiting: { flexShrink: 1, fontSize: 11, fontWeight: '600' },
  text: { flexShrink: 1, fontSize: 13 },
  strong: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  stage: { height: 200, marginVertical: 8 },
  drawing: { position: 'absolute', width: 320, height: 160, opacity: 0 },
  battery: {
    position: 'absolute',
    start: '35%',
    end: '35%',
    bottom: '38%',
    height: 9,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.18)',
  },
  level: { position: 'absolute', start: 0, top: 0, bottom: 0, borderRadius: 5 },
  light: { backgroundColor: 'rgba(255, 255, 255, 0.7)' },
  bolt: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fuelPercent: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 3 },
});
