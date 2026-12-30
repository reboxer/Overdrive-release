// Browser: the timeline's sound, the same choice as the clip player's.
import { useState } from 'react';
import { clamp } from '@lib/values';
import { remember, remembered } from '@platform/storage';
import type { Sound } from './soundTypes';

const VOLUME = 'byd.events.volume';
const UNMUTED = 'byd.events.unmuted';

/** An iPhone has only its buttons for the volume. */
const adjustable = (() => {
  const v = document.createElement('video');
  v.volume = 0.5;
  return Math.abs(v.volume - 0.5) < 0.01;
})();

function start() {
  const volume = Number(remembered(VOLUME) ?? 1);
  return {
    muted: remembered(UNMUTED) !== '1',
    volume: Number.isFinite(volume) ? clamp(volume, 0, 1) : 1,
  };
}

export function useSound(_shown: boolean): Sound {
  const [sound, setSound] = useState(start);
  const setVolume = (volume: number) => {
    remember(UNMUTED, volume > 0 ? '1' : '0');
    if (volume > 0) remember(VOLUME, String(volume));
    setSound({ muted: volume === 0, volume });
  };
  return { ...sound, setVolume: adjustable ? setVolume : undefined };
}
