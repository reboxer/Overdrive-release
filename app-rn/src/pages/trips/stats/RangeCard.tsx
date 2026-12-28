// Shared: the Personalized Range gauge (trips.js renderRange) and the way into calibrating it.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RangeReply } from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { distUnit, inUnit, num, perUnit, type Units } from '@lib/tripFormat';
import { calibrateRange, canCalibrate, isCalibrated } from './calibrateRange';
import { GaugeTile, GaugePill, Ring } from './Gauge';
import { SlidersHorizontalIcon, ZapIcon } from '@components/icons/lucide';
const BOLT =
  '<path d="M13.4 2 4.8 13.2h6.1L9.8 22l9.4-12.5h-6.1L13.4 2z" fill="currentColor" stroke="none"/>';
const RING = '#0EA5E9';

export default function RangeCard({
  reply,
  units,
  width,
  onReply,
  onReload,
}: {
  reply: RangeReply | null;
  units: Units;
  width: number;
  onReply: (reply: RangeReply) => void;
  onReload: () => void;
}) {
  const t = useWebTokens();
  const fs = sizes.fs;
  const range = reply?.range;
  const unit = distUnit(units);
  const whole = (km?: number) => Math.round(inUnit(km || 0, units));
  const predicted = range?.predictedRangeKm || 0;
  const builtIn = range?.builtInRangeKm || 0;
  const petrol =
    reply?.fuelRange?.predictedRangeKm || reply?.halFuelRangeKm || 0;
  const has = !!range && predicted > 0;

  const rows: [string, string][] = [];
  const notes: string[] = [];
  if (has) {
    rows.push([
      tr('trip.range_confidence'),
      `${whole(range.lowerBoundKm)} – ${whole(range.upperBoundKm)} ${unit}`,
    ]);
    if (range.kwhPer100Km)
      rows.push([
        tr('trip.range_cal.expected_use'),
        `${num(perUnit(range.kwhPer100Km, units), 1)} kWh/100${unit}`,
      ]);
    if (isCalibrated(range))
      rows.push([
        tr('trip.range_cal.calibration_row'),
        `${Math.round(range.calibration!.sharePct!)}%`,
      ]);
    if ((range.liveSharePct || 0) > 0)
      rows.push([
        tr('trip.range_cal.live_row'),
        `${Math.round(range.liveSharePct!)}%`,
      ]);
    if (range.tempFactor && Math.abs(range.tempFactor - 1) >= 0.01)
      notes.push(
        tr('trip.range_cal.temp_adjust', {
          temp: `${Math.round(range.tempC || 0)} °C`,
        }),
      );
    if ((range.basisKm || 0) > 0)
      notes.push(
        tr('trip.range_cal.basis', {
          km: `${whole(range.basisKm)} ${unit}`,
          count: range.sampleCount || 0,
        }),
      );
  }
  const note = has && (
    <>
      <Text style={[styles.head, { color: t.onSurface, fontSize: fs.body }]}>
        {tr('trip.range_tooltip_title')}
      </Text>
      {rows.map(([label, value], i) => (
        <View
          key={label}
          style={[
            styles.row,
            i < rows.length - 1 && {
              borderBottomWidth: 1,
              borderBottomColor: t.hairline,
            },
          ]}
        >
          <Text
            style={[
              styles.shrink,
              { color: t.onSurfaceVariant, fontSize: fs.caption },
            ]}
          >
            {label}
          </Text>
          <Text
            style={[styles.bold, { color: t.onSurface, fontSize: fs.caption }]}
          >
            {value}
          </Text>
        </View>
      ))}
      {notes.map(x => (
        <Text
          key={x}
          style={[styles.basis, { color: t.tertiary, fontSize: fs.caption }]}
        >
          {x}
        </Text>
      ))}
    </>
  );

  const delta = whole(predicted) - whole(builtIn);
  const calibrated = isCalibrated(range);
  return (
    <GaugeTile
      icon={ZapIcon}
      title={tr('trip.card.personalized_range')}
      note={note || undefined}
      width={width}
    >
      <Ring share={has ? predicted / (builtIn || 500) : 0} color={RING}>
        <LineIcon icon={BOLT} size={20} color={t.tertiary} />
        <Text
          style={[
            styles.value,
            { color: has ? t.onSurface : t.onSurfaceVariant },
          ]}
        >
          {has ? whole(predicted) : '--'}
        </Text>
        <Text style={{ color: t.onSurfaceVariant, fontSize: fs.caption }}>
          {unit}
        </Text>
      </Ring>
      {!has ? (
        <Text
          style={[
            styles.none,
            { color: t.onSurfaceVariant, fontSize: fs.label },
          ]}
        >
          {tr('trip.drive_more_unlock')}
        </Text>
      ) : builtIn > 0 ? (
        <GaugePill
          text={`${tr('trip.range_vs_builtin', {
            predicted: whole(predicted),
            builtIn: whole(builtIn),
            unit,
          })} (${delta >= 0 ? '+' : ''}${delta})`}
          ink={delta >= 0 ? t.primary : t.danger}
          back={delta >= 0 ? t.primarySoft : t.badSoft}
        />
      ) : (
        <GaugePill
          text={tr('trip.range_band', {
            lower: whole(range.lowerBoundKm),
            upper: whole(range.upperBoundKm),
            unit,
          })}
          ink={t.tertiary}
          back={t.tertiarySoft}
        />
      )}
      {petrol > 0 && (
        <Text
          style={[styles.petrol, { color: t.warning, fontSize: fs.caption }]}
        >
          {tr('trip.range_petrol_label', { km: whole(petrol), unit })}
        </Text>
      )}
      {petrol > 0 && has && (
        <Text
          style={[
            styles.total,
            { color: t.onSurfaceVariant, fontSize: fs.caption },
          ]}
        >
          {tr('trip.range_total_label', {
            km: whole(reply?.totalRangeKm || predicted + petrol),
            unit,
          })}
        </Text>
      )}
      {canCalibrate(range) && (
        <View style={styles.calibrate}>
          {calibrated && (
            <View style={[styles.chip, { backgroundColor: t.primarySoft }]}>
              <Text
                style={[
                  styles.bold,
                  { color: t.primary, fontSize: fs.caption },
                ]}
              >
                {tr('trip.range_cal.chip')}
              </Text>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => calibrateRange(range, units, onReply, onReload)}
            style={[
              styles.button,
              {
                borderColor: t.hairline,
                minHeight: sizes.button.height > 48 ? 48 : 36,
              },
            ]}
          >
            <LineIcon
              icon={SlidersHorizontalIcon}
              size={16}
              color={t.onSurface}
            />
            <Text
              style={[
                styles.bold,
                { color: t.onSurface, fontSize: fs.caption },
              ]}
            >
              {tr(`trip.range_cal.${calibrated ? 'adjust' : 'button'}`)}
            </Text>
          </Pressable>
        </View>
      )}
    </GaugeTile>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  shrink: { flexShrink: 1 },
  value: {
    marginTop: 4,
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  none: { paddingHorizontal: 10, paddingVertical: 8, textAlign: 'center' },
  petrol: { marginTop: 8, fontWeight: '600' },
  total: { marginTop: 2 },
  head: { marginBottom: 8, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
  },
  basis: { marginTop: 8 },
  calibrate: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  chip: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 999,
  },
});
