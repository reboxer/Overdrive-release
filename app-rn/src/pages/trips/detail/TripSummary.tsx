// Shared: the trip's numbers (the detail summary tiles), its terrain and, on a plug-in hybrid, what it cost.
import React from 'react';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import type { Trip } from '@api/endpoints/trip';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import HeaderButton from '@components/buttons/HeaderButton';
import WCard from '@components/cards/WCard';
import {
  dist,
  distUnit,
  duration,
  hasSocPair,
  inUnit,
  isRecovered,
  LITRES_PER_GAL,
  money,
  num,
  perUnit,
  signedEnergy,
  speedUnit,
  type Units,
} from '@lib/tripFormat';
import TripIcon, { type TripIconName } from '../list/TripIcon';

interface Tile {
  key: string;
  label: string;
  value: string;
  color?: 'primary' | 'warning' | 'online' | 'bad';
}

const DASH = '--';
const PLAY = '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>';

function tiles(t: Trip, u: Units): Tile[] {
  const recovered = isRecovered(t);
  const socPair = hasSocPair(t);
  const used = t.energyUsedKwh || 0;
  const signed = signedEnergy(t, u);
  const energy = signed < 0 ? signed : used;
  const metered = !!t.energyMetered;
  const km = t.distanceKm || 0;
  const socPerKm = t.efficiencySocPerKm || 0;
  const unit = distUnit(u);

  // A metered zero is a real reading (the engine drove); without a meter it means no data.
  let energyText = DASH;
  if (energy !== 0) energyText = `${num(energy, metered ? 3 : 2)} kWh`;
  else if (metered) energyText = `${num(0, 3)} kWh`;
  else if (socPerKm > 0)
    energyText = `${num(perUnit(socPerKm, u), 2)} %/${unit}`;

  let consumption = DASH;
  if (km > 0.1) {
    const socDrop = (t.socStart || 0) - (t.socEnd || 0);
    if (energy !== 0) consumption = num(perUnit((energy / km) * 100, u), 2);
    else if (metered) consumption = num(0, 2);
    else if (socPair && socDrop > 0)
      consumption = `${num(perUnit((socDrop / km) * 100, u), 2)}%`;
  }

  const soc = (v?: number) => ((v || 0) > 0 ? `${num(v!, 2)}%` : DASH);
  const speed = (key: string) =>
    tr(`trip.detail.${key}_kmh`).replace('km/h', speedUnit(u));
  const out: Tile[] = [
    { key: 'distance', label: unit, value: num(inUnit(km, u), 2) },
    {
      key: 'duration',
      label: tr('trip.detail.duration'),
      value: duration(t.durationSeconds),
    },
    {
      key: 'soc',
      label: tr('trip.detail.soc_used'),
      value: socPair ? `${num(t.socStart! - t.socEnd!, 2)}%` : DASH,
    },
    {
      key: 'energy',
      label: tr('trip.detail.energy'),
      value: recovered ? DASH : energyText,
    },
    {
      key: 'consumption',
      label: `kWh/100${unit}`,
      value: recovered ? DASH : consumption,
      color: 'primary',
    },
    {
      key: 'efficiency',
      label: `${unit}/kWh`,
      value:
        !recovered && km > 0.1 && used > 0
          ? num(inUnit(km / used, u), 1)
          : DASH,
      color: 'primary',
    },
    {
      key: 'avg',
      label: speed('avg'),
      value: num(inUnit(t.avgSpeedKmh || 0, u), 1),
    },
    {
      key: 'max',
      label: speed('max'),
      value: num(inUnit(t.maxSpeedKmh || 0, u), 1),
    },
    {
      key: 'socStart',
      label: tr('trip.detail.start_soc'),
      value: soc(t.socStart),
    },
    { key: 'socEnd', label: tr('trip.detail.end_soc'), value: soc(t.socEnd) },
  ];
  const odoStart = t.odometerStartKm || 0;
  const odoEnd = t.odometerEndKm || 0;
  if (odoStart > 0 && odoEnd > 0) {
    // On a short trip both would round to the same number.
    const digits = Math.abs(inUnit(odoEnd - odoStart, u)) < 10 ? 1 : undefined;
    out.push(
      {
        key: 'odoStart',
        label: tr('trip.detail.start_odo'),
        value: dist(odoStart, u, digits),
      },
      {
        key: 'odoEnd',
        label: tr('trip.detail.end_odo'),
        value: dist(odoEnd, u, digits),
      },
    );
  }
  const fuelStart = t.fuelPctStart ?? -1;
  const fuelEnd = t.fuelPctEnd ?? -1;
  if (fuelStart >= 0 && fuelEnd >= 0) {
    out.push(
      {
        key: 'fuelStart',
        label: tr('trip.detail.start_fuel'),
        value: `${num(fuelStart, 2)}%`,
        color: 'warning',
      },
      {
        key: 'fuelEnd',
        label: tr('trip.detail.end_fuel'),
        value: `${num(fuelEnd, 2)}%`,
        color: 'warning',
      },
    );
    const litres = t.litresUsed || 0;
    if (litres > 0)
      out.push({
        key: 'litres',
        label: tr('trip.detail.litres_used'),
        value: u.gal
          ? `${num(litres / LITRES_PER_GAL, 2)} gal`
          : `${num(litres, 2)} L`,
        color: 'warning',
      });
  }
  const cost = t.tripCost || 0;
  const up = t.elevationGainM || 0;
  const down = t.elevationLossM || 0;
  out.push(
    {
      key: 'temp',
      label: tr('trip.detail.temp_c'),
      value: t.extTempC ? `${t.extTempC}°C` : DASH,
    },
    {
      key: 'cost',
      label: tr('trip.detail.cost'),
      value:
        !recovered && cost > 0 ? money(cost, t.currency || u.currency) : DASH,
      color: 'warning',
    },
    {
      key: 'up',
      label: tr('trip.detail.elev_up'),
      value: up > 0 ? `+${Math.round(up)}m` : DASH,
      color: 'online',
    },
    {
      key: 'down',
      label: tr('trip.detail.elev_down'),
      value: down > 0 ? `-${Math.round(down)}m` : DASH,
      color: 'bad',
    },
  );
  return out;
}

const TERRAIN: Record<string, { name: string; icon: TripIconName }> = {
  FLAT: { name: 'flat', icon: 'FLAT' },
  HILLY: { name: 'hilly', icon: 'HILLY' },
  MOUNTAIN_CLIMB: { name: 'climb', icon: 'MOUNTAIN_CLIMB' },
  MOUNTAIN_DESCENT: { name: 'descent', icon: 'MOUNTAIN_DESCENT' },
};

/** How much of a hybrid's trip the engine drove. Distance and percent round apart, so each shows only when real. */
function engineShare(t: Trip, u: Units): string | null {
  const km = t.distanceKm || 0;
  const engineKm = Math.min(t.iceDistanceKm || 0, km);
  if (engineKm > 0 && km > 0.1) {
    const pct = Math.round((engineKm / km) * 100);
    const shown = Math.round(inUnit(engineKm, u));
    const vars = { pct, km: shown, unit: distUnit(u) };
    if (shown >= 1 && pct >= 1)
      return tr('trip.ice_share_distance_label', vars);
    if (shown >= 1) return tr('trip.ice_share_distance_km_only', vars);
    if (pct >= 1) return tr('trip.ice_share_distance_pct_only', vars);
    return tr('trip.ice_share_distance_minimal');
  }
  // Older trips have only the engine's running time.
  const seconds = t.durationSeconds || 0;
  const pct = seconds ? Math.round(((t.iceSeconds || 0) / seconds) * 100) : 0;
  return pct > 0 ? tr('trip.ice_share_time_label', { pct }) : null;
}

function CostBreakdown({
  trip,
  units,
  tankL,
}: {
  trip: Trip;
  units: Units;
  tankL: number;
}) {
  const t = useWebTokens();
  const fs = sizes.fs;
  const fuel = trip.fuelCost || 0;
  const electric = trip.electricCost || 0;
  if (!trip.isPhev || (fuel <= 0 && electric <= 0)) return null;
  const sym = trip.currency || units.currency;
  const litres = trip.litresUsed || 0;
  const km = trip.distanceKm || 0;
  const foot = [
    litres > 0 && km > 0.1
      ? tr('trip.consumption_l_per_100km', {
          value: num((litres * 100) / km, 1),
        })
      : null,
    engineShare(trip, units),
  ].filter(Boolean);
  const line = (icon: TripIconName | null, label: string, value: string) => (
    <View
      style={[
        styles.costRow,
        !icon && [styles.costTotal, { borderTopColor: t.hairline }],
      ]}
    >
      <View style={styles.costLabel}>
        {icon && <TripIcon name={icon} size={16} color={t.onSurfaceVariant} />}
        <Text
          style={[
            { fontSize: fs.label, color: t.onSurfaceVariant },
            !icon && [styles.bold, { color: t.onSurface }],
          ]}
        >
          {label}
        </Text>
      </View>
      <Text
        style={[
          styles.tabular,
          { fontSize: fs.label, color: t.onSurface },
          !icon && styles.bold,
        ]}
      >
        {value}
      </Text>
    </View>
  );
  const caption = { fontSize: fs.caption, color: t.onSurfaceVariant };
  return (
    <View style={[styles.cost, { backgroundColor: t.tileRaised }]}>
      <Text style={[caption, styles.eyebrow]}>
        {tr('trip.cost_breakdown_title')}
      </Text>
      {electric > 0 &&
        line(
          'bolt',
          tr('trip.cost_electric_line', {
            kwh: num(trip.energyUsedKwh || 0, 1),
            rate: money(trip.electricityRate || 0, sym),
          }),
          money(electric, sym),
        )}
      {fuel > 0 &&
        line(
          'fuel',
          tr('trip.cost_petrol_line', {
            litres: num(litres, 2),
            rate: money(trip.fuelPricePerL || 0, sym),
          }),
          money(fuel, sym),
        )}
      {fuel <= 0 && litres <= 0 && tankL <= 0 && (
        <Text style={[caption, styles.costHint]}>
          {tr('trip.cost_set_tank_hint')}
        </Text>
      )}
      {line(null, tr('trip.cost_total_line'), money(trip.tripCost || 0, sym))}
      {foot.length > 0 && (
        <Text style={[caption, styles.costFoot]}>{foot.join(' · ')}</Text>
      )}
    </View>
  );
}

function title(ms: number): string {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return DASH;
  return new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(d);
}

export default function TripSummary({
  trip,
  units,
  tankL,
}: {
  trip: Trip;
  units: Units;
  tankL: number;
}) {
  const t = useWebTokens();
  const fs = sizes.fs;
  const compact = useCompact();
  const navigation = useNavigation<any>();
  const [width, setWidth] = React.useState(0);
  // As many 132px tiles as fit (repeat(auto-fill, minmax(132px, 1fr))), two on a phone.
  const columns = compact
    ? Math.max(2, Math.floor((width + 8) / 180))
    : Math.max(2, Math.floor((width + 8) / 140));
  const tileWidth = Math.floor((width - 8 * (columns - 1)) / columns);
  const key = trip.gradientProfile || '';
  const terrain = TERRAIN[key];
  const [soft, ink] =
    terrain?.name === 'hilly'
      ? [t.warningSoft, t.warning]
      : terrain?.name === 'climb'
      ? [t.badSoft, t.bad]
      : terrain?.name === 'descent'
      ? [t.tertiarySoft, t.tertiary]
      : [t.primarySoft, t.primary];
  return (
    <WCard>
      <Text style={[styles.title, { color: t.onSurface, fontSize: fs.title }]}>
        {title(trip.startTime)}
      </Text>
      <Text
        style={[
          styles.subtitle,
          { color: t.onSurfaceVariant, fontSize: fs.label },
        ]}
      >
        {timeOfDay(trip.startTime)}
        {trip.endTime ? ` – ${timeOfDay(trip.endTime)}` : ''}
      </Text>
      {trip.startTime > 0 && (
        <View style={styles.watch}>
          <HeaderButton
            icon={PLAY}
            label={tr('tlview.watchDrive')}
            onPress={() =>
              navigation.navigate('recordings', {
                view: 'timeline',
                t: trip.startTime,
                end: trip.endTime || undefined,
              })
            }
          />
        </View>
      )}
      <View
        style={styles.grid}
        onLayout={(e: LayoutChangeEvent) =>
          setWidth(e.nativeEvent.layout.width)
        }
      >
        {width > 0 &&
          tiles(trip, units).map(x => (
            <View
              key={x.key}
              style={[
                styles.tile,
                { width: tileWidth, backgroundColor: t.cssWell },
              ]}
            >
              <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
                {x.label}
              </Text>
              <Text
                style={[
                  styles.value,
                  {
                    color: x.color ? t[x.color] : t.onSurface,
                    fontSize: fs.title,
                  },
                ]}
              >
                {x.value}
              </Text>
            </View>
          ))}
      </View>
      {key !== '' && (
        <View style={[styles.pill, { backgroundColor: soft }]}>
          {terrain && <TripIcon name={terrain.icon} size={14} color={ink} />}
          <Text style={[styles.bold, { color: ink, fontSize: fs.caption }]}>
            {terrain ? tr(`trip.grad_profile.${terrain.name}`) : key}
          </Text>
        </View>
      )}
      {!isRecovered(trip) && (
        <CostBreakdown trip={trip} units={units} tankL={tankL} />
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 12, fontWeight: '600' },
  subtitle: { marginTop: 4 },
  watch: { alignSelf: 'flex-start', marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  tile: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 14 },
  value: {
    marginTop: 4,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  bold: { fontWeight: '600' },
  tabular: { fontVariant: ['tabular-nums'] },
  cost: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  eyebrow: {
    marginBottom: 8,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  costRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 4,
  },
  costLabel: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  costTotal: { marginTop: 2, paddingTop: 6, borderTopWidth: 1 },
  costHint: { marginBottom: 4 },
  costFoot: { marginTop: 4 },
});
