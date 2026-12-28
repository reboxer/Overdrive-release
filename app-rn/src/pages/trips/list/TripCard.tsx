// Shared: one trip in the list (trips.js createTripCard).
import React, { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ParkingSession } from '@api/endpoints/parking';
import type { Trip } from '@api/endpoints/trip';
import { useTheme } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { KM_TO_MI } from '@lib/units';
import ParkingStrip from './ParkingStrip';
import TripIcon, { type TripIconName } from './TripIcon';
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
import { useWebTokens } from '@theme/webTokens';

interface Metric {
  key: string;
  icon: TripIconName;
  value: string;
  label: string;
  split?: React.ReactNode;
}

const GRAD_ICONS: Record<string, TripIconName> = {
  FLAT: 'FLAT',
  HILLY: 'HILLY',
  MOUNTAIN_CLIMB: 'MOUNTAIN_CLIMB',
  MOUNTAIN_DESCENT: 'MOUNTAIN_DESCENT',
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
      icon: 'clock',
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
      icon: 'bolt',
      value:
        shown !== 0 ? `${num(shown, 2)} kWh` : `${eff} %/${u.mi ? 'mi' : 'km'}`,
      label: tr('trip.detail.energy'),
    });
  }
  if (hasSocPair(t)) {
    out.push({
      key: 'soc',
      icon: 'battery',
      value: `${num(t.socStart!, 2)} → ${num(t.socEnd!, 2)}%`,
      label: tr('trip.timeline.soc'),
    });
  }
  const odoS = t.odometerStartKm || 0;
  const odoE = t.odometerEndKm || 0;
  if (odoS > 0 && odoE > 0) {
    out.push({
      key: 'odo',
      icon: 'gauge',
      value: `${dist(odoS, u)} → ${dist(odoE, u)}`,
      label: tr('charge.detail_odometer'),
    });
  }
  const fs = t.fuelPctStart ?? -1;
  const fe = t.fuelPctEnd ?? -1;
  if (fs >= 0 && fe >= 0) {
    out.push({
      key: 'fuel',
      icon: 'fuel',
      value: `${num(fs, 2)} → ${num(fe, 2)}%`,
      label: tr('trip.cost_petrol_label'),
    });
  }
  const elev = t.elevationGainM || 0;
  if (elev > 0) {
    out.push({
      key: 'elev',
      icon: GRAD_ICONS[t.gradientProfile || ''] || 'HILLY',
      value: `+${Math.round(elev)}m`,
      label: tr('trip.detail.elev_up'),
    });
  }
  const cost = recovered ? '' : tripCost(t, u);
  if (cost)
    out.push({
      key: 'cost',
      icon: 'wallet',
      value: cost,
      label: tr('trip.detail.cost'),
      split,
    });
  if (!recovered && t.rateSource === 'charge' && t.rateLabel) {
    out.push({
      key: 'rate',
      icon: 'pin',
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

/** With a mouse it shows on hover; the pointer reaching it ends the card's own hover, so it keeps count itself. */
function DeleteButton({
  layout: L,
  cardHovered,
  onPress,
}: {
  layout: TripLayout;
  cardHovered: boolean;
  onPress: () => void;
}) {
  const t = useWebTokens();
  const [over, setOver] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('trip.delete_trip_title')}
      onPress={onPress}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.delete,
        {
          width: L.deleteSize,
          height: L.deleteSize,
          opacity: over || focused || cardHovered ? 1 : L.deleteTouch ? 0.7 : 0,
        },
        over && { backgroundColor: t.badSoft },
      ]}
    >
      <TripIcon
        name="trash"
        size={18}
        color={over ? t.danger : t.onSurfaceVariant}
      />
    </Pressable>
  );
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
  const t = useTheme().web;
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
          <TripIcon name="bolt" size={12} color={t.sub} />
          <Text
            style={[styles.splitText, { color: t.sub, fontSize: fs.caption }]}
          >
            {` ${legs.electric}  +  `}
          </Text>
        </>
      )}
      <TripIcon name="fuel" size={12} color={t.sub} />
      <Text style={[styles.splitText, { color: t.sub, fontSize: fs.caption }]}>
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
            backgroundColor: noScore ? t.well : tone.bg,
          },
        ]}
      >
        {noScore ? (
          <TripIcon name="noScore" size={18} color={t.sub} />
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
              { color: t.text, fontSize: fs.body, lineHeight: fs.body * 1.3 },
            ]}
          >
            {timeOfDay(trip.startTime)}
          </Text>
          {tag !== '' && (
            <Text
              style={[
                styles.tag,
                { color: t.sub, backgroundColor: t.well, fontSize: fs.caption },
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
              color: t.text,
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
                  <TripIcon name={m.icon} size={16} color={t.sub} />
                </View>
                <View style={styles.copy}>
                  <Text
                    style={[
                      styles.value,
                      {
                        color: t.text,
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
                        color: t.sub,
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

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(trip.id)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: t.tile,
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
            {stay && <ParkingStrip stay={stay} onPress={() => onStay(stay)} />}
          </View>
          <View style={[styles.actions, { width: L.actionWidth }]}>
            <TripIcon name="chevron" size={20} color={t.sub} />
            <DeleteButton
              layout={L}
              cardHovered={!!hovered}
              onPress={() => onDelete(trip.id)}
            />
          </View>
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
  pressed: { transform: [{ scale: 0.99 }] },
  stack: { flex: 1, minWidth: 0 },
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
  delete: {
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
});
