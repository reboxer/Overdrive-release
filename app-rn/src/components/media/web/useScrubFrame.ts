// Browser: the picture under the finger while a clip's bar is dragged. Seeking the video that often is too much for a slow
// connection.
import { useEffect, useRef, useState } from 'react';
import { recordingsApi, versionOf, type Clip } from '@api/endpoints/recordings';
import { mediaUrl } from '@platform/media';

const DELAY = 160;

export function useScrubFrame(file: Clip) {
  const [frame, setFrame] = useState<string | null>(null);
  const asked = useRef<{ at: number; timer: ReturnType<typeof setTimeout> }>(
    null,
  );
  const strength = useRef<Promise<number | null>>(null);

  /** No other picture comes; the one shown stays. */
  const stop = () => {
    clearTimeout(asked.current?.timer);
    asked.current = null;
  };
  const show = (ms: number) => {
    const version = versionOf(file);
    const at = Math.floor(ms / 1000) * 1000;
    if (!version || asked.current?.at === at) return;
    stop();
    const load = async () => {
      // The car straightens it as it is set now.
      strength.current ??= recordingsApi.lensStrength().catch(() => null);
      const ls = await strength.current;
      const url = await mediaUrl(
        `/api/timeline/frame?id=${file.id}&fp=${version}&at=${at}&w=480${
          ls === null ? '' : `&ls=${ls}`
        }`,
      );
      if (asked.current !== mine) return;
      const image = new Image();
      image.onload = () => asked.current === mine && setFrame(url);
      image.src = url;
    };
    const mine = { at, timer: setTimeout(load, DELAY) };
    asked.current = mine;
  };
  const clear = () => {
    stop();
    setFrame(null);
  };
  useEffect(() => stop, []);
  return { frame, show, stop, clear };
}
