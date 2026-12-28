// Shared: the range calibration dialog: the driver says how far they usually get, the car blends that in.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PLACED } from '@theme/sides';
import {
  removeRangeCalibration,
  saveRangeCalibration,
  type RangeEstimate,
  type RangeReply,
} from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import { showDialog, type DialogAction } from '@components/dialog/dialog';
import { useDialogControl } from '@components/dialog/DialogHost';
import SliderTrack from '@components/forms/SliderTrack';
import { useWebTokens } from '@theme/webTokens';
import { distUnit, inUnit, num, type Units } from '@lib/tripFormat';
import { clamp } from '@lib/values';
import { KM_TO_MI } from '@lib/units';

/** Whether the range has what calibrating needs. */
export function canCalibrate(r?: RangeEstimate | null): r is RangeEstimate {
  const min = r?.calibrate?.minRangeKm || 0;
  const max = r?.calibrate?.maxRangeKm || 0;
  return min > 0 && max > min && (r?.usableKwh || 0) > 0;
}

export const isCalibrated = (r?: RangeEstimate | null) =>
  (r?.calibration?.sharePct || 0) > 0;

function Content({
  range,
  units,
  start,
  onPick,
}: {
  range: RangeEstimate;
  units: Units;
  /** In the display unit, like every slider value. */
  start: number;
  onPick: (value: number) => void;
}) {
  const t = useWebTokens();
  const fs = sizes.fs;
  const { busy } = useDialogControl();
  const [value, setValue] = useState(start);
  const unit = distUnit(units);
  const min = Math.ceil(inUnit(range.calibrate!.minRangeKm!, units));
  const max = Math.floor(inUnit(range.calibrate!.maxRangeKm!, units));
  const trips = inUnit(range.calibrate!.tripsRangeKm || 0, units);
  const car = Math.round(inUnit(range.builtInRangeKm || 0, units));
  const small = {
    color: t.onSurfaceVariant,
    fontSize: fs.caption,
    lineHeight: fs.caption * 1.45,
  };
  return (
    <View>
      <Text
        style={{
          color: t.onSurfaceVariant,
          fontSize: fs.label,
          lineHeight: fs.label * 1.45,
        }}
      >
        {tr('trip.range_cal.prompt', {
          soc: Math.round(range.socPercent || 0),
        })}
      </Text>
      <Text style={[styles.value, { color: t.onSurface }]}>
        {value}
        <Text style={[styles.unit, { color: t.onSurfaceVariant }]}>
          {` ${unit}`}
        </Text>
      </Text>
      <Text style={[small, styles.centred]}>
        {`≈ ${num((range.usableKwh! / value) * 100, 1)} kWh/100${unit}`}
      </Text>
      <SliderTrack
        value={value}
        min={min}
        max={max}
        tick={trips >= min && trips <= max ? trips : undefined}
        disabled={busy}
        label={tr('trip.range_cal.aria_slider')}
        onChange={v => {
          setValue(v);
          onPick(v);
        }}
        style={styles.slider}
      />
      <View style={[styles.ends, PLACED]}>
        <Text style={small}>{`${min} ${unit}`}</Text>
        <Text style={small}>{`${max} ${unit}`}</Text>
      </View>
      {trips > 0 && (
        <Text style={[small, styles.trips, { color: t.onSurface }]}>
          {tr('trip.range_cal.your_trips', {
            value: `${Math.round(trips)} ${unit}`,
          })}
        </Text>
      )}
      {car > 0 && (
        <Text style={[small, styles.line]}>
          {tr(
            `trip.range_cal.${
              car >= min && car <= max ? 'car_shows' : 'car_outside'
            }`,
            { value: `${car} ${unit}` },
          )}
        </Text>
      )}
      {(range.liveSharePct || 0) > 0 && (
        <Text style={[small, styles.line]}>
          {tr('trip.range_cal.driving_note')}
        </Text>
      )}
      <Text style={[small, styles.line]}>{tr('trip.range_cal.explain')}</Text>
      {isCalibrated(range) && (
        <Text style={[small, styles.line, { color: t.primary }]}>
          {tr('trip.range_cal.share', {
            pct: Math.round(range.calibration!.sharePct!),
          })}
        </Text>
      )}
    </View>
  );
}

/** onReply gets the car's new range; onStale means the shown one is out of date and must be read again. */
export function calibrateRange(
  range: RangeEstimate,
  units: Units,
  onReply: (reply: RangeReply) => void,
  onStale: () => void,
): Promise<string | null> {
  const active = isCalibrated(range);
  const min = Math.ceil(inUnit(range.calibrate!.minRangeKm!, units));
  const max = Math.floor(inUnit(range.calibrate!.maxRangeKm!, units));
  const from =
    (active ? range.predictedRangeKm : range.calibrate!.tripsRangeKm) ||
    range.predictedRangeKm ||
    0;
  let picked = clamp(Math.round(inUnit(from, units)), min, max);

  const send = async (
    call: ReturnType<typeof removeRangeCalibration>,
    done: string,
  ) => {
    const r = await call.catch(() => null);
    if (r?.ok && r.data?.success) {
      onReply(r.data);
      showToast(tr(`trip.range_cal.${done}`), 'success');
      return true;
    }
    const reason = r?.data?.reason;
    if (
      r?.status === 409 &&
      (reason === 'out_of_band' || reason === 'no_model')
    ) {
      showToast(tr('trip.range_cal.stale'), 'info');
      onStale();
      return true;
    }
    showToast(tr('trip.range_cal.failed'), 'error');
    return false;
  };

  const actions: DialogAction[] = [
    { id: 'cancel', label: tr('common.cancel') },
    {
      id: 'save',
      label: tr('common.save'),
      primary: true,
      onPress: () => {
        const km = units.mi ? picked / KM_TO_MI : picked;
        return send(
          saveRangeCalibration(km, (range.usableKwh! / km) * 100),
          'saved',
        );
      },
    },
  ];
  if (active)
    actions.unshift({
      id: 'remove',
      label: tr('trip.range_cal.remove'),
      start: true,
      onPress: () => send(removeRangeCalibration(), 'removed'),
    });
  return showDialog({
    title: tr('trip.range_cal.title'),
    content: (
      <Content
        range={range}
        units={units}
        start={picked}
        onPick={v => (picked = v)}
      />
    ),
    actions,
  });
}

const styles = StyleSheet.create({
  value: {
    marginTop: 14,
    textAlign: 'center',
    fontSize: 40,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  unit: { fontSize: 16, fontWeight: '400' },
  centred: { textAlign: 'center', marginTop: 2 },
  slider: { marginTop: 14 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  trips: { marginTop: 8, textAlign: 'center', fontWeight: '600' },
  line: { marginTop: 8 },
});
