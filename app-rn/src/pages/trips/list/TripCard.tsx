// Shared: one trip in the list (trips.js createTripCard).
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import CardDelete from '@components/buttons/CardDelete';
import type { ParkingSession } from '@api/endpoints/parking';
import type { Trip } from '@api/endpoints/trip';
import { sizes } from '@theme/sizes';
import { KM_TO_MI } from '@lib/units';
import ParkingStrip from './ParkingStrip';
import {
  avgScore,
  costSplit,
  dist,
  duration,
  hasScoreData,
  hasSocPair,
  isPartial,
  isRecovered,
  num,
  signedEnergy,
  tripCost,
  type Units,
} from '@lib/tripFormat';
import type { TripLayout } from '../tripLayoutTypes';
import { timeOfDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { useTile } from '@theme/surface';
import { usePageColors } from '@theme/colors';
import { OdometerIcon } from '@components/icons/lineIcons';
import {
  BatteryIcon,
  ChevronRightIcon,
  ClockIcon,
  FuelIcon,
  MapPinIcon,
  MountainIcon,
  RoadIcon,
  RotateCcwIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  WalletIcon,
  ZapIcon,
} from '@components/icons/lucide';

interface Metric {
  key: string;
  icon: LineArt;
  value: string;
  label: string;
  split?: React.ReactNode;
}

const GRAD_ICONS: Record<string, LineArt> = {
  FLAT: RoadIcon,
  HILLY: MountainIcon,
  MOUNTAIN_CLIMB: TrendingUpIcon,
  MOUNTAIN_DESCENT: TrendingDownIcon,
};

function metrics(
  t: Trip,
  u: Units,
  recovered: boolean,
  split: React.ReactNode,
): Metric[] {
  const out: Metric[] = [
    {
      key: 'dur',
      icon: ClockIcon,
      value: duration(t.durationSeconds),
      label: tr('trip.detail.duration'),
    },
  ];
  const effRaw = t.efficiencySocPerKm || 0;
  const energyUsed = t.energyUsedKwh || 0;
  const signed = signedEnergy(t, u);
  const shown = signed < 0 ? signed : energyUsed;
  if (!recovered && (shown !== 0 || effRaw > 0)) {
    const eff = num(u.mi ? effRaw / KM_TO_MI : effRaw, 2);
    out.push({
      key: 'energy',
      icon: ZapIcon,
      value:
        shown !== 0 ? `${num(shown, 2)} kWh` : `${eff} %/${u.mi ? 'mi' : 'km'}`,
      label: tr('trip.detail.energy'),
    });
  }
  if (hasSocPair(t)) {
    out.push({
      key: 'soc',
      icon: BatteryIcon,
      value: `${num(t.socStart!, 2)} → ${num(t.socEnd!, 2)}%`,
      label: tr('trip.timeline.soc'),
    });
  }
  const odoS = t.odometerStartKm || 0;
  const odoE = t.odometerEndKm || 0;
  if (odoS > 0 && odoE > 0) {
    out.push({
      key: 'odo',
      icon: OdometerIcon,
      value: `${dist(odoS, u)} → ${dist(odoE, u)}`,
      label: tr('charge.detail_odometer'),
    });
  }
  const fs = t.fuelPctStart ?? -1;
  const fe = t.fuelPctEnd ?? -1;
  if (fs >= 0 && fe >= 0) {
    out.push({
      key: 'fuel',
      icon: FuelIcon,
      value: `${num(fs, 2)} → ${num(fe, 2)}%`,
      label: tr('trip.cost_petrol_label'),
    });
  }
  const elev = t.elevationGainM || 0;
  if (elev > 0) {
    out.push({
      key: 'elev',
      icon: GRAD_ICONS[t.gradientProfile || ''] || MountainIcon,
      value: `+${Math.round(elev)}m`,
      label: tr('trip.detail.elev_up'),
    });
  }
  const cost = recovered ? '' : tripCost(t, u);
  if (cost)
    out.push({
      key: 'cost',
      icon: WalletIcon,
      value: cost,
      label: tr('trip.detail.cost'),
      split,
    });
  if (!recovered && t.rateSource === 'charge' && t.rateLabel) {
    out.push({
      key: 'rate',
      icon: MapPinIcon,
      value: t.rateLabel,
      label: tr('charge.detail_tariff'),
    });
  }
  return out;
}

interface Props {
  trip: Trip;
  units: Units;
  layout: TripLayout;
  /** Where the car then parked. */
  stay?: ParkingSession;
  onOpen: (id: Trip['id']) => void;
  onDelete: (id: Trip['id']) => void;
  onStay: (stay: ParkingSession) => void;
}

function TripCard({
  trip,
  units,
  layout: L,
  stay,
  onOpen,
  onDelete,
  onStay,
}: Props) {
  const t = usePageColors();
  const tile = useTile();
  const fs = sizes.fs;
  const recovered = isRecovered(trip);
  const noScore = recovered || !hasScoreData(trip);
  const score = avgScore(trip);
  const tone =
    score >= 70
      ? { bg: t.primarySoft, fg: t.primary }
      : score >= 40
      ? { bg: t.warningSoft, fg: t.warning }
      : { bg: t.badSoft, fg: t.bad };
  const tag = recovered
    ? tr('trip.recovered.tag')
    : isPartial(trip)
    ? tr('trip.partial.tag')
    : '';

  const legs = recovered ? null : costSplit(trip, units);
  const split = legs && (
    <View style={styles.split}>
      {legs.electric && (
        <>
          <LineIcon icon={ZapIcon} size={12} color={t.onSurfaceVariant} />
          <Text
            style={[
              styles.splitText,
              { color: t.onSurfaceVariant, fontSize: fs.caption },
            ]}
          >
            {` ${legs.electric}  +  `}
          </Text>
        </>
      )}
      <LineIcon icon={FuelIcon} size={12} color={t.onSurfaceVariant} />
      <Text
        style={[
          styles.splitText,
          { color: t.onSurfaceVariant, fontSize: fs.caption },
        ]}
      >
        {` ${legs.petrol}${legs.litres ? ` · ${legs.litres}` : ''}`}
      </Text>
    </View>
  );
  const cells = metrics(trip, units, recovered, split);
  const rows: (Metric | null)[][] = [];
  for (let i = 0; i < cells.length; i += L.capsuleCols) {
    const row: (Metric | null)[] = cells.slice(i, i + L.capsuleCols);
    while (row.length < L.capsuleCols) row.push(null);
    rows.push(row);
  }

  const primary = (
    <View style={[styles.primary, L.wide && { width: L.primaryWidth }]}>
      <View
        style={[
          styles.badge,
          {
            width: L.badge.size,
            height: L.badge.size,
            borderRadius: L.badge.radius,
            backgroundColor: noScore ? t.wellStrong : tone.bg,
          },
        ]}
      >
        {noScore ? (
          <LineIcon icon={RotateCcwIcon} size={18} color={t.onSurfaceVariant} />
        ) : (
          <Text
            style={[
              styles.badgeText,
              { color: tone.fg, fontSize: L.badge.font },
            ]}
          >
            {score}
          </Text>
        )}
      </View>
      <View style={styles.open}>
        <View style={styles.headLine}>
          <Text
            style={[
              styles.time,
              {
                color: t.onSurface,
                fontSize: fs.body,
                lineHeight: fs.body * 1.3,
              },
            ]}
          >
            {timeOfDay(trip.startTime)}
          </Text>
          {tag !== '' && (
            <Text
              style={[
                styles.tag,
                {
                  color: t.onSurfaceVariant,
                  backgroundColor: t.wellStrong,
                  fontSize: fs.caption,
                },
              ]}
            >
              {tag}
            </Text>
          )}
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.dist,
            {
              color: t.onSurface,
              fontSize: fs.headline,
              lineHeight: Math.ceil(fs.headline * 1.2),
            },
          ]}
        >
          {dist(trip.distanceKm || 0, units)}
        </Text>
      </View>
    </View>
  );

  const metricsBlock = (
    <View style={[styles.metrics, !L.wide && styles.metricsStacked]}>
      {rows.map((row, r) => (
        <View
          key={r}
          style={[
            styles.metricRow,
            { columnGap: L.capsuleColGap },
            r > 0 && styles.rowGap,
          ]}
        >
          {row.map((m, c) =>
            m ? (
              <View key={m.key} style={styles.capsule}>
                <View style={{ marginEnd: L.iconGap }}>
                  <LineIcon
                    icon={m.icon}
                    size={16}
                    color={t.onSurfaceVariant}
                  />
                </View>
                <View style={styles.copy}>
                  <Text
                    style={[
                      styles.value,
                      {
                        color: t.onSurface,
                        fontSize: L.metricValueFs,
                        lineHeight: L.metricValueFs * 1.3,
                      },
                    ]}
                  >
                    {m.value}
                  </Text>
                  {m.split}
                  <Text
                    style={[
                      styles.label,
                      {
                        color: t.onSurfaceVariant,
                        fontSize: fs.caption,
                        lineHeight: fs.caption * 1.3,
                      },
                    ]}
                  >
                    {m.label}
                  </Text>
                </View>
              </View>
            ) : (
              <View key={`empty-${c}`} style={styles.capsule} />
            ),
          )}
        </View>
      ))}
    </View>
  );

  const parked = stay && (
    <View style={!L.wide && styles.foot}>
      <ParkingStrip stay={stay} onPress={() => onStay(stay)} />
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(trip.id)}
      style={({ pressed }) => [
        styles.card,
        !L.wide && styles.wrap,
        {
          ...tile,
          minHeight: L.cardMinHeight || undefined,
          paddingTop: L.cardPad.top,
          paddingEnd: L.cardPad.end,
          paddingBottom: L.cardPad.bottom,
          paddingStart: L.cardPad.start,
          columnGap: L.colGap,
        },
        pressed && styles.pressed,
      ]}
    >
      {({ hovered }: { hovered?: boolean; pressed: boolean }) => (
        <>
          <View style={styles.stack}>
            {L.wide ? (
              <View style={[styles.side, { columnGap: L.colGap }]}>
                {primary}
                {metricsBlock}
              </View>
            ) : (
              <>
                {primary}
                {metricsBlock}
              </>
            )}
            {L.wide && parked}
          </View>
          <View style={[styles.actions, { width: L.actionWidth }]}>
            <LineIcon
              icon={ChevronRightIcon}
              size={20}
              color={t.onSurfaceVariant}
            />
            <CardDelete
              label={tr('trip.delete_trip_title')}
              size={L.deleteSize}
              cardHovered={!!hovered}
              onPress={() => onDelete(trip.id)}
            />
          </View>
          {!L.wide && parked}
        </>
      )}
    </Pressable>
  );
}

export default memo(TripCard);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    overflow: 'hidden',
  },
  wrap: { flexWrap: 'wrap' },
  // Its own line, under the arrow too.
  foot: { width: '100%' },
  pressed: { transform: [{ scale: 0.99 }] },
  stack: { flex: 1, minWidth: 0, flexBasis: 0 },
  side: { flexDirection: 'row', alignItems: 'center' },
  primary: { flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  badge: { alignItems: 'center', justifyContent: 'center', marginEnd: 14 },
  badgeText: { fontWeight: '700' },
  open: { flex: 1, minWidth: 0 },
  headLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  time: { fontWeight: '700' },
  tag: {
    marginVertical: 2,
    marginStart: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
    fontWeight: '700',
  },
  dist: { marginTop: 2, fontWeight: '700' },
  metrics: { flex: 1, minWidth: 0 },
  metricsStacked: { flex: 0, marginTop: 14 },
  metricRow: { flexDirection: 'row' },
  rowGap: { marginTop: 12 },
  capsule: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  copy: { flex: 1, minWidth: 0 },
  value: { fontWeight: '600' },
  label: { marginTop: 2 },
  split: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  splitText: { fontWeight: '500' },
  actions: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
