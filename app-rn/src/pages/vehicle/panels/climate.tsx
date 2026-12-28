// Shared: the dock's climate: the temperature wheel, battery heating and the climate timer.
import React, { useEffect, useState } from 'react';
import { Modal, PanResponder, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useLatest } from '@hooks/useLatest';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import TimePicker from '@components/forms/TimePicker';
import { useWebTokens } from '@theme/webTokens';
import { two, clamp } from '@lib/values';
import {
  BOOKING_TEMP,
  clearBooking,
  editBooking,
  MINUTES,
  saveBooking,
  setTemp,
  stepFan,
  stepTemp,
  switchAc,
  TEMP,
  useBooking,
} from '../stores/climateStore';
import { ICON } from '../icons';
import {
  Block,
  Note,
  PillButton,
  Readout,
  Segments,
  Stepper,
  Tile,
} from '../parts';
import { askBatteryHeat, lacksCloud, useVehicle } from '../stores/vehicleStore';
import { vc, say } from './words';
import { Labelled } from './charging';

const ITEM = 44;

const WHEEL = 220;

const temps = Array.from(
  { length: TEMP.max - TEMP.min + 1 },
  (_, i) => TEMP.min + i,
);

const FADE = [1, 0.72, 0.48, 0.28];

/** The temperature; held, it opens a wheel that follows the finger until it is let go. */
function TempWheel() {
  const temp = useVehicle(s => s.temp);
  const t = useWebTokens();
  const [at, setAt] = useState<number | null>(null);
  const live = useLatest({ temp, at });
  const [drag] = useState(() => ({ from: 0, timer: 0 as unknown as Timer }));
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => live.current.at === null,
      onPanResponderGrant: () => {
        drag.from = live.current.temp;
        drag.timer = setTimeout(() => setAt(live.current.temp), 580);
      },
      onPanResponderMove: (_, g) => {
        if (live.current.at === null) {
          if (Math.abs(g.dx) > 12 || Math.abs(g.dy) > 12)
            clearTimeout(drag.timer);
          return;
        }
        const next = drag.from + Math.round(-g.dy / ITEM);
        setAt(clamp(next, TEMP.min, TEMP.max));
      },
      onPanResponderRelease: () => end(true),
      onPanResponderTerminate: () => end(false),
    }),
  );
  function end(keep: boolean) {
    clearTimeout(drag.timer);
    const { at: chosen, temp: now } = live.current;
    setAt(null);
    if (keep && chosen !== null && chosen !== now) setTemp(chosen);
  }
  useEffect(() => () => clearTimeout(drag.timer), [drag]);
  return (
    <View {...pan.panHandlers} style={styles.tempHit}>
      <Readout text={`${temp}°`} />
      {at !== null && (
        <Modal transparent visible statusBarTranslucent animationType="fade">
          <View style={styles.wheelBack} pointerEvents="none">
            <View style={[styles.wheel, { backgroundColor: t.tileRaised }]}>
              <View
                style={[
                  styles.wheelMark,
                  { borderColor: t.outlineVariant, backgroundColor: t.cssWell },
                ]}
              />
              <View
                style={{
                  transform: [
                    {
                      translateY: (WHEEL - ITEM) / 2 - (at - TEMP.min) * ITEM,
                    },
                  ],
                }}
              >
                {temps.map(v => (
                  <Text
                    key={v}
                    style={[
                      styles.wheelItem,
                      {
                        color: t.onSurface,
                        fontSize: sizes.fs.title,
                        opacity: FADE[Math.abs(v - at)] ?? 0.14,
                      },
                    ]}
                  >
                    {`${v}°`}
                  </Text>
                ))}
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

type Timer = ReturnType<typeof setTimeout>;

function BatteryHeat() {
  const { muted, ...v } = useVehicle(
    useShallow(s => ({
      batteryHeat: s.batteryHeat,
      batteryHeatPending: s.batteryHeatPending,
      muted: lacksCloud(s),
    })),
  );
  const text = v.batteryHeatPending
    ? tr('status.waiting_vehicle')
    : {
        on: tr('keymap.on'),
        off: tr('keymap.off'),
        completed: tr('common.done'),
        unknown: tr('common.unknown'),
      }[v.batteryHeat];
  return (
    <Block
      divider
      title={vc('battery_heat_label')}
      aside={
        <>
          <Readout small text={text} />
          <PillButton
            label={tr('keymap.on')}
            title={`${vc('battery_heat_label')}: ${tr('keymap.on')}`}
            muted={muted}
            disabled={v.batteryHeatPending}
            onPress={() => askBatteryHeat(true)}
          />
          <PillButton
            label={tr('keymap.off')}
            title={`${vc('battery_heat_label')}: ${tr('keymap.off')}`}
            muted={muted}
            disabled={v.batteryHeatPending}
            onPress={() => askBatteryHeat(false)}
          />
        </>
      }
    />
  );
}

export const clock = (time: string): [number, number] => {
  const [h, m] = time.split(':').map(Number);
  return time ? [h, m] : [-1, -1];
};

export const hhmm = (h: number, m: number) => `${two(h)}:${two(m)}`;

function Booking() {
  const b = useBooking(
    useShallow(s => ({
      supported: s.supported,
      time: s.time,
      reported: s.reported,
      temp: s.temp,
      minutes: s.minutes,
      busy: s.busy,
      id: s.id,
      unconfirmed: s.unconfirmed,
    })),
  );
  const { cloud, muted } = useVehicle(
    useShallow(s => ({
      cloud: s.cloud,
      muted: lacksCloud(s),
    })),
  );
  if (b.supported === false || (!b.supported && cloud !== 'connected'))
    return null;
  const [h, m] = clock(b.time);
  const said = b.reported.time
    ? say('precondition_booked', {
        time: b.reported.time,
        temp: b.reported.temp ?? b.temp,
        minutes: b.reported.minutes ?? b.minutes,
      })
    : say('precondition_booked_unknown');
  return (
    <Block divider title={say('precondition')}>
      <View style={styles.rowTop}>
        <Labelled text={say('precondition_time')}>
          <TimePicker
            everyMinute
            label={say('precondition_time_label')}
            hour={h}
            min={m}
            disabled={!!b.busy}
            onChange={(hh, mm) => editBooking({ time: hhmm(hh, mm) })}
          />
        </Labelled>
        <Labelled text={tr('common.duration')}>
          <Segments
            label={say('remote_session_length')}
            options={MINUTES.map(v => ({ value: v, label: String(v) }))}
            value={b.minutes}
            disabled={!!b.busy}
            onChange={minutes => editBooking({ minutes })}
          />
        </Labelled>
        <Stepper
          title={say('temperature')}
          less={say('precondition_temp_down')}
          more={say('precondition_temp_up')}
          disabled={!!b.busy}
          onStep={by =>
            editBooking({
              temp: Math.min(
                BOOKING_TEMP.max,
                Math.max(BOOKING_TEMP.min, b.temp + by),
              ),
            })
          }
        >
          <Readout text={`${b.temp}°`} />
        </Stepper>
      </View>
      {b.id ? (
        <Note text={said} />
      ) : (
        b.unconfirmed && <Note text={say('precondition_saved_unconfirmed')} />
      )}
      <View style={styles.actions}>
        {!!b.id && (
          <PillButton
            label={tr('common.clear')}
            title={say('precondition_clear')}
            muted={muted}
            disabled={!!b.busy}
            pending={b.busy === 'clear'}
            onPress={clearBooking}
          />
        )}
        <PillButton
          main
          label={vc('save')}
          title={say('precondition_save')}
          muted={muted}
          disabled={!!b.busy}
          pending={b.busy === 'save'}
          onPress={saveBooking}
        />
      </View>
    </Block>
  );
}

export function Climate() {
  const { acOn, fan, pending } = useVehicle(
    useShallow(s => ({ acOn: s.acOn, fan: s.fan, pending: s.pending })),
  );
  return (
    <>
      <View style={styles.climate}>
        <Tile
          icon={ICON.acOn}
          label={say('ac_on')}
          on={acOn}
          pending={pending.acOn}
          onPress={() => switchAc(true)}
        />
        <Tile
          icon={ICON.acOff}
          label={say('ac_off')}
          on={!acOn}
          pending={pending.acOff}
          onPress={() => switchAc(false)}
        />
        <Stepper
          title={say('temperature')}
          less={say('temp_down')}
          more={say('temp_up')}
          onStep={stepTemp}
        >
          <TempWheel />
        </Stepper>
        <Stepper
          title={say('fan')}
          less={say('fan_down')}
          more={say('fan_up')}
          onStep={stepFan}
        >
          <Readout text={String(fan)} />
        </Stepper>
      </View>
      <BatteryHeat />
      <Booking />
    </>
  );
}

const styles = StyleSheet.create({
  climate: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  rowTop: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  tempHit: { minWidth: 56, minHeight: 48, justifyContent: 'center' },
  wheelBack: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.38)',
  },
  wheel: {
    width: 120,
    height: WHEEL,
    borderRadius: 20,
    overflow: 'hidden',
  },
  wheelMark: {
    position: 'absolute',
    left: 8,
    right: 8,
    top: (WHEEL - ITEM) / 2,
    height: ITEM,
    borderRadius: 14,
    borderWidth: 1,
  },
  wheelItem: {
    height: ITEM,
    lineHeight: ITEM,
    textAlign: 'center',
    fontWeight: '700',
  },
});
