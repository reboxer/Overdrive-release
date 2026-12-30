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
import { ICON } from '../icons';
import { Note, Readout, RoundButton, Tile, Tiles } from '../parts';
import { useVehicle } from '../stores/vehicleStore';
import { say } from './words';

const TONES = [
  [0, 'dingDong', 'avas_ding_dong'],
  [2, 'beeps', 'avas_triple_beep'],
  [4, 'chime', 'avas_chime'],
  [6, 'alarm', 'avas_alarm'],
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
            icon={ICON[icon]}
            label={say(text)}
            onPress={() => playTone(pattern)}
          />
        ))}
        <Tile icon={ICON.stop} label={say('avas_stop')} onPress={stopTone} />
      </Tiles>
      {s.engine && (
        <View style={styles.engine}>
          <Tile
            icon={ICON.engine}
            label={say('engine_sound')}
            on={s.on}
            onPress={switchEngine}
          />
          <RoundButton
            fill
            icon={ICON.minus}
            label={say('engine_prev_preset')}
            onPress={() => stepEngine(-1)}
          />
          <Readout text={String(s.preset)} />
          <RoundButton
            fill
            icon={ICON.plus}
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
        icon={ICON.reboot}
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
