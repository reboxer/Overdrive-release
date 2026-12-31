// Shared: the dock's seats and windows.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { AREAS, type Area } from '@api/endpoints/vehicleControl';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import {
  moveAllWindows,
  moveWindow,
  onLeft,
  seatMemory,
  stepSeat,
  switchWheelHeat,
} from '../stores/commands';
import { HoldTile, Note, Segments, Tile, Tiles } from '../parts';
import { useVehicle } from '../stores/vehicleStore';
import { usePageWidth } from '@components/layout/pageSize';
import { say } from './words';
import {
  SeatCool1Icon,
  SeatCool2Icon,
  SeatFilledIcon,
  SeatHeat1Icon,
  SeatHeat2Icon,
} from '@components/icons/lineIcons';
import { SteeringWheelIcon } from '@components/icons/lucide';

export function Seats() {
  const v = useVehicle(
    useShallow(s => ({
      rhd: s.rhd,
      heat: s.heat,
      cool: s.cool,
      heatMissing: s.heatMissing,
      coolMissing: s.coolMissing,
      wheel: s.wheel,
      wheelMissing: s.wheelMissing,
      memoryMissing: s.memoryMissing,
    })),
  );
  const seat = (i: number) => {
    const side = onLeft(i, v.rhd) ? 'driver' : 'passenger';
    return (['heat', 'cool'] as const).map(kind => {
      const missing = (kind === 'heat' ? v.heatMissing : v.coolMissing)[i];
      return (
        <Tile
          key={kind + i}
          // The picture faces the way the seat does.
          icon={
            onLeft(i, v.rhd)
              ? kind === 'heat'
                ? SeatHeat1Icon
                : SeatCool1Icon
              : kind === 'heat'
              ? SeatHeat2Icon
              : SeatCool2Icon
          }
          tone={kind}
          label={say(`${side}_${kind}`)}
          title={missing ? say(`seat_${kind}_unavailable`) : undefined}
          level={v[kind][i] || 0}
          disabled={missing}
          onPress={() => stepSeat(kind, i)}
        />
      );
    });
  };
  return (
    <>
      <Tiles>
        {seat(v.rhd ? 1 : 0)}
        {seat(v.rhd ? 0 : 1)}
        <Tile
          icon={SteeringWheelIcon}
          tone="heat"
          label={say('steering_heat_short')}
          title={say(
            v.wheelMissing ? 'steering_heat_unavailable' : 'steering_heat',
          )}
          level={v.wheel ? 1 : 0}
          disabled={v.wheelMissing}
          onPress={switchWheelHeat}
        />
        {[1, 2].map(pos => (
          <HoldTile
            key={pos}
            icon={SeatFilledIcon}
            label={say(`seat_pos_${pos}`)}
            title={say(
              v.memoryMissing
                ? 'seat_memory_unavailable'
                : `seat_pos_${pos}_title`,
            )}
            disabled={v.memoryMissing}
            onPress={() => seatMemory(pos, false)}
            onHold={() => seatMemory(pos, true)}
          />
        ))}
      </Tiles>
      {!v.memoryMissing && <Note center text={say('seat_memory_hint')} />}
    </>
  );
}

const STEPS = [
  { value: 0, label: '0%', key: 'closed' },
  { value: 25, label: '25%', key: '25' },
  { value: 50, label: '50%', key: 'half' },
  { value: 75, label: '75%', key: '75' },
  { value: 100, label: '100%', key: 'full' },
];

const WINDOW_NAMES: Record<Area, string> = {
  lf: 'pos_front_left',
  rf: 'pos_front_right',
  lr: 'pos_rear_left',
  rr: 'pos_rear_right',
  sunroof: 'sunroof',
  sunshade: 'sunshade',
};

/** Only the side windows: "All windows" never moves the roof. One not read is never called closed. */
function useOpenWindows() {
  return useVehicle(s => {
    const known = AREAS.slice(0, 4).map(a =>
      s.windows[a] >= 0 ? s.windows[a] > 0 : s.windowOpen[a] || null,
    );
    const n = known.filter(Boolean).length;
    if (n) return tr('dashboard.glance_windows_open', { n });
    return known.includes(null) ? '—' : tr('dashboard.glance_windows_closed');
  });
}

function WindowRow({ area, wide }: { area: Area; wide: boolean }) {
  const t = usePageColors();
  const { value, open, target } = useVehicle(
    useShallow(s => ({
      value: s.windows[area],
      open: s.windowOpen[area],
      target: s.windowTarget[area],
    })),
  );
  const known = value >= 0;
  return (
    <View
      style={[styles.window, wide && styles.whole, { backgroundColor: t.well }]}
    >
      <View style={styles.between}>
        <Text style={[styles.strong, { color: t.onSurface }]}>
          {say(WINDOW_NAMES[area])}
        </Text>
        <Text style={[styles.strong, { color: t.onSurfaceVariant }]}>
          {known ? `${value}%` : open ? say('open') : '—%'}
        </Text>
      </View>
      <Segments
        fill
        options={STEPS.map(({ key, ...s }) => ({
          ...s,
          title: `${say(WINDOW_NAMES[area])}: ${say(`win_preset_${key}`)}`,
        }))}
        value={
          known
            ? STEPS.find(s => Math.abs(s.value - value) <= 10)?.value ?? null
            : target ?? null
        }
        onChange={v => moveWindow(area, v)}
      />
    </View>
  );
}

export function Windows() {
  const t = usePageColors();
  const one = usePageWidth() <= 768;
  const simple = useUiMode(isSimple);
  const summary = useOpenWindows();
  return (
    <View style={styles.windows}>
      {!simple &&
        AREAS.slice(0, 4).map(a => <WindowRow key={a} area={a} wide={one} />)}
      <View style={[styles.window, styles.whole, { backgroundColor: t.well }]}>
        <View style={styles.between}>
          <Text style={[styles.strong, { color: t.onSurface }]}>
            {say('all_windows')}
          </Text>
          <Text style={[styles.strong, { color: t.onSurfaceVariant }]}>
            {summary}
          </Text>
        </View>
        <Segments<'close' | 'open' | 'vent'>
          options={[
            { value: 'close', label: '0%', title: say('win_all_closed') },
            { value: 'open', label: '100%', title: say('win_all_open') },
            {
              value: 'vent',
              label: say('vent'),
              title: say('vent_all_windows'),
            },
          ]}
          value={null}
          onChange={moveAllWindows}
        />
      </View>
      {AREAS.slice(4).map(a => (
        <WindowRow key={a} area={a} wide={one} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  windows: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  window: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  whole: { flexBasis: '100%' },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  strong: { fontWeight: '600', fontSize: sizes.fs.label },
});
