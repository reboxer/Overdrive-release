// Shared: the dock's sounds and system actions.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import {
  playTone,
  rebootScreen,
  stepEngine,
  stopTone,
  switchEngine,
  useSound,
} from '../stores/commands';
import { Note, Readout, RoundButton, Tile, Tiles } from '../parts';
import { useVehicle } from '../stores/vehicleStore';
import { say } from './words';
import { BeepsIcon, EngineIcon, StopIcon } from '@components/icons/lineIcons';
import {
  BellIcon,
  MinusIcon,
  MusicIcon,
  PlusIcon,
  RotateCwIcon,
} from '@components/icons/lucide';

const TONES = [
  [0, BellIcon, 'avas_ding_dong'],
  [2, BeepsIcon, 'avas_triple_beep'],
  [4, MusicIcon, 'avas_chime'],
  [6, BellIcon, 'avas_alarm'],
] as const;

export function Sound() {
  const s = useSound(
    useShallow(s => ({
      engine: s.engine,
      on: s.on,
      preset: s.preset,
      missing: s.missing,
    })),
  );
  return (
    <>
      <Tiles>
        {TONES.map(([pattern, icon, text]) => (
          <Tile
            key={text}
            icon={icon}
            label={say(text)}
            onPress={() => playTone(pattern)}
          />
        ))}
        <Tile icon={StopIcon} label={say('avas_stop')} onPress={stopTone} />
      </Tiles>
      {s.engine && (
        <View style={styles.engine}>
          <Tile
            icon={EngineIcon}
            label={say('engine_sound')}
            on={s.on}
            onPress={switchEngine}
          />
          <RoundButton
            fill
            icon={MinusIcon}
            label={say('engine_prev_preset')}
            onPress={() => stepEngine(-1)}
          />
          <Readout text={String(s.preset)} />
          <RoundButton
            fill
            icon={PlusIcon}
            label={say('engine_next_preset')}
            onPress={() => stepEngine(1)}
          />
        </View>
      )}
      {s.missing && <Note center text={say('avas_unavailable')} />}
    </>
  );
}

export function System() {
  const pending = useVehicle(s => s.pending.reboot);
  return (
    <Tiles>
      <Tile
        icon={RotateCwIcon}
        tone="danger"
        label={say('ivi_reboot')}
        title={say('ivi_reboot_title')}
        pending={pending}
        onPress={rebootScreen}
      />
    </Tiles>
  );
}

const styles = StyleSheet.create({
  engine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
});
