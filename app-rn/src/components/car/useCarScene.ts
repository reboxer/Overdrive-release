// Shared: tells the 3D car what changed, once it is ready to hear it.
import { useEffect, useRef, useState } from 'react';
import { useLatest } from '@hooks/useLatest';
import { onEffect } from './effects';
import type {
  CarSceneProps,
  SceneMessage,
  SceneSet,
  SceneState,
} from './carSceneTypes';

/** Returns what takes the scene's answers. */
export function useCarScene(
  { picture, set, surround, onState }: CarSceneProps,
  post: (m: SceneMessage) => void,
) {
  const [ready, setReady] = useState(false);
  const told = useRef<Record<string, string>>({});
  const live = useLatest({ onState, post });

  useEffect(() => {
    if (!ready) return;
    const changed: Record<string, unknown> = {};
    (Object.keys(set) as (keyof SceneSet)[]).forEach(k => {
      const text = JSON.stringify(set[k]);
      if (told.current[k] === text) return;
      told.current[k] = text;
      changed[k] = set[k];
    });
    if (Object.keys(changed).length) live.current.post({ set: changed });
  }, [live, ready, set]);
  useEffect(() => {
    if (ready && surround !== undefined) live.current.post({ surround });
  }, [live, ready, surround]);
  useEffect(() => {
    if (!ready || picture) return;
    return onEffect(effect => live.current.post({ effect }));
  }, [ready, picture, live]);

  return useLatest((s: SceneState) => {
    if (s.state === 'ready') {
      told.current = {};
      setReady(true);
    }
    onState?.(s);
  });
}
