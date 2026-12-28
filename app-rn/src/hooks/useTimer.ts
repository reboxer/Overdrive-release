// Shared: one timeout. A new start replaces the one that waits, and it never fires after its component is gone.
import { useEffect, useState } from 'react';

function newTimer() {
  let id: ReturnType<typeof setTimeout> | undefined;
  const stop = () => clearTimeout(id);
  return {
    stop,
    start: (run: () => void, ms: number) => {
      stop();
      id = setTimeout(run, ms);
    },
  };
}

export function useTimer() {
  const [timer] = useState(newTimer);
  useEffect(() => timer.stop, [timer]);
  return timer;
}
