// Car: the timeline's sound follows the clip player's choice; its volume is the car's own.
import { useEffect, useState } from 'react';
import { recordingApi } from '@api/endpoints/recordingSettings';
import { MUTED } from '@components/media/VideoPlayer';
import { remembered } from '@platform/storage';
import type { Sound } from './soundTypes';

export function useSound(shown: boolean): Sound {
  const [muted, setMuted] = useState(() => remembered(MUTED) !== 'false');
  useEffect(() => {
    if (!shown) return;
    const chosen = remembered(MUTED);
    if (chosen !== null) return setMuted(chosen !== 'false');
    // Without a choice, as clips are recorded.
    recordingApi
      .audio()
      .then(a => setMuted(!a?.enabled))
      .catch(() => undefined);
  }, [shown]);
  return { muted, volume: 1 };
}
