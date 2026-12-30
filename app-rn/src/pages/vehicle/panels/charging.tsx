// Shared: the dock's charging: limits, the schedule and power for other devices.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import SliderTrack from '@components/forms/SliderTrack';
import TimePicker from '@components/forms/TimePicker';
import { usePageColors } from '@theme/colors';
import {
  dragCap,
  editSchedule,
  saveSchedule,
  setCurrent,
  startCharging,
  switchCap,
  switchSchedule,
  switchV2l,
  useCarCharging,
  v2lKnown,
  type Repeat,
} from '../stores/chargingStore';
import { Block, PillButton, Readout, Segments } from '../parts';
import { lacksCloud, useVehicle } from '../stores/vehicleStore';
import { clock, hhmm } from './climate';
import { useHidden } from '../stores/customStore';
import { Camp } from './Camp';
import { vc, say } from './words';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const AMPS = ['6 A', '8 A', '10 A', '16 A'];

export function Labelled({
  text,
  children,
}: {
  text: string;
  children: React.ReactNode;
}) {
  const t = usePageColors();
  return (
    <View style={styles.labelled}>
      <Text
        style={[
          styles.strong,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
        ]}
      >
        {text}
      </Text>
      {children}
    </View>
  );
}

function Schedule() {
  const t = usePageColors();
  const { schedule: s, busy } = useCarCharging(
    useShallow(s => ({ schedule: s.schedule, busy: s.busy })),
  );
  const muted = useVehicle(lacksCloud);
  const off = !s.supported || !!busy;
  const [sh, sm] = clock(s.start);
  const [eh, em] = clock(s.end);
  return (
    <Block
      title={vc('section_schedule')}
      aside={
        <PillButton
          label={say('switch_on')}
          title={vc('smart_charging')}
          on={s.enabled === true}
          muted={muted}
          disabled={off}
          pending={busy === 'toggle'}
          onPress={switchSchedule}
        />
      }
    >
      <View style={styles.rowTop}>
        <Labelled text={vc('window')}>
          <View style={styles.span}>
            <TimePicker
              everyMinute
              label={vc('start_time')}
              hour={sh}
              min={sm}
              disabled={off}
              onChange={(h, m) => editSchedule({ start: hhmm(h, m) })}
            />
            <Text style={{ color: t.onSurfaceVariant }}>–</Text>
            <TimePicker
              everyMinute
              label={vc('end_time')}
              hour={eh}
              min={em}
              disabled={off || s.untilFull}
              onChange={(h, m) => editSchedule({ end: hhmm(h, m) })}
            />
            <PillButton
              label={vc('until_full')}
              title={vc('until_full_title')}
              on={s.untilFull}
              disabled={off}
              onPress={() => editSchedule({ untilFull: !s.untilFull })}
            />
          </View>
        </Labelled>
        <Labelled text={vc('repeat')}>
          <Segments
            options={(['once', 'daily', 'custom'] as Repeat[]).map(r => ({
              value: r,
              label: vc(`repeat_${r}`),
              title: vc(`repeat_${r}_title`),
            }))}
            value={s.repeat}
            disabled={off}
            onChange={repeat => editSchedule({ repeat })}
          />
        </Labelled>
      </View>
      {s.repeat === 'custom' && (
        <View style={styles.span}>
          {DAYS.map((d, i) => (
            <PillButton
              key={d}
              label={vc(`day_${d}`)}
              on={s.days.includes(i)}
              disabled={off}
              onPress={() =>
                editSchedule({
                  days: s.days.includes(i)
                    ? s.days.filter(x => x !== i)
                    : [...s.days, i].sort(),
                })
              }
            />
          ))}
        </View>
      )}
      <View style={styles.actions}>
        <PillButton
          label={vc('start_charge')}
          muted={muted}
          disabled={off}
          pending={busy === 'start'}
          onPress={startCharging}
        />
        <PillButton
          main
          label={vc('save')}
          title={vc('save_schedule')}
          muted={muted}
          disabled={off}
          pending={busy === 'save'}
          onPress={saveSchedule}
        />
      </View>
    </Block>
  );
}

function V2l() {
  const { v2l, v2lBusy, v2lSeen, v2lOn } = useCarCharging(
    useShallow(s => ({
      v2l: s.v2l,
      v2lBusy: s.v2lBusy,
      v2lSeen: s.v2lSeen,
      v2lOn: s.v2lOn,
    })),
  );
  if (!v2lSeen) return null;
  const start = v2l.state === 'off';
  const minutes = v2l.remainingMinutes;
  const text =
    v2l.state === 'running' && typeof minutes === 'number'
      ? vc('v2l_running_left', { h: Math.floor(minutes / 60), m: minutes % 60 })
      : start && v2l.adapterConnected === false
      ? vc('v2l_no_adapter')
      : v2lKnown(v2l)
      ? vc(`v2l_${v2l.state}`)
      : '—';
  return (
    <Block
      divider
      title={vc('section_v2l')}
      aside={
        <>
          <Readout small text={text} />
          <PillButton
            label={say('switch_on')}
            title={vc('v2l_title')}
            on={!start && v2lOn}
            disabled={v2lBusy || (start && v2l.adapterConnected !== true)}
            onPress={switchV2l}
          />
        </>
      }
    />
  );
}

export function Charging() {
  const { cap, capDrag, current, currentBusy } = useCarCharging(
    useShallow(s => ({
      cap: s.cap,
      capDrag: s.capDrag,
      current: s.current,
      currentBusy: s.currentBusy,
    })),
  );
  const shown = capDrag ?? cap.percent;
  const min = cap.minimumPercent ?? 50;
  const hidden = useHidden('acCurrent');
  return (
    <>
      <Schedule />
      {cap.supported !== false && (
        <Block
          divider
          title={vc('section_charge_cap')}
          aside={
            <>
              <Readout small text={shown ? `${shown}%` : '—'} />
              <PillButton
                label={say('switch_on')}
                title={vc('section_charge_cap')}
                on={cap.enabled === true}
                disabled={cap.supported !== true}
                onPress={switchCap}
              />
            </>
          }
        >
          <SliderTrack
            label={vc('section_charge_cap')}
            min={min}
            max={cap.maximumPercent ?? 100}
            step={5}
            value={shown ?? min}
            onChange={dragCap}
          />
        </Block>
      )}
      {!hidden && (
        <Block divider title={vc('section_ac_current')}>
          <Segments
            fill
            label={say('ac_charge_current_limit')}
            options={[...AMPS, vc('ac_max')].map((label, i) => ({
              value: i + 1,
              label,
            }))}
            value={current.state ?? null}
            disabled={
              currentBusy || current.supported !== true || !current.available
            }
            onChange={setCurrent}
          />
        </Block>
      )}
      <V2l />
      <Camp />
    </>
  );
}

const styles = StyleSheet.create({
  rowTop: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  labelled: { gap: 6 },
  span: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  strong: { fontWeight: '600', fontSize: sizes.fs.label },
});
