// Shared: the head unit's live numbers, read every second while the System or Live tab is on screen. The car
// measures only while someone is connected.
import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { queries } from '@api/queries';
import { useInFront } from '@hooks/useInFront';
import { useLatest } from '@hooks/useLatest';
import { useRead } from '@hooks/useRead';
import { performanceApi, type PerfSnapshot } from '@api/endpoints/performance';
import { clamp } from '@lib/values';
import { remember } from './gpuHealth';

const SECONDS = 60;
const flat = () => Array<number>(SECONDS).fill(0);

/** The last minute, a value each second, all in percent of the whole device. */
interface LiveHistory {
  cpuSystem: number[];
  cpuApp: number[];
  memSystem: number[];
  memApp: number[];
  gpu: number[];
}

interface LiveState {
  online: boolean;
  now: PerfSnapshot | null;
  history: LiveHistory;
  /** The latest graphics loads, for gpuHealth. */
  gpuRecent: number[];
}

export const useMonitor = create<LiveState>(() => ({
  online: false,
  now: null,
  history: {
    cpuSystem: flat(),
    cpuApp: flat(),
    memSystem: flat(),
    memApp: flat(),
    gpu: flat(),
  },
  gpuRecent: [],
}));

const push = (list: number[], value: number | undefined) => [
  ...list.slice(1),
  clamp(value || 0, 0, 100),
];

function take(now: PerfSnapshot) {
  if (now.error) return useMonitor.setState({ online: false });
  useMonitor.setState(s => {
    const { cpu, memory, gpu } = now;
    const h = { ...s.history };
    if (cpu) {
      h.cpuSystem = push(h.cpuSystem, cpu.system);
      h.cpuApp = push(h.cpuApp, (cpu.app ?? 0) / (cpu.cores || 1));
    }
    if (memory) {
      h.memSystem = push(h.memSystem, memory.usagePercent);
      h.memApp = push(
        h.memApp,
        ((memory.appTotalMb ?? 0) / (memory.totalMb || 1)) * 100,
      );
    }
    if (gpu) h.gpu = push(h.gpu, gpu.usage);
    return {
      online: true,
      now: { ...s.now, ...now },
      history: h,
      gpuRecent: gpu ? remember(s.gpuRecent, gpu.usage || 0) : s.gpuRecent,
    };
  });
}

/**
 * Connects under a name of this visit, then tells the car every few seconds that somebody still looks.
 * Returns that name once connected.
 */
function useConnection(wanted: boolean): string {
  const [id, setId] = useState('');
  const key = ['performance', 'visit', id];
  const { data: connected } = useRead(
    key,
    async () => {
      const again = queries.getQueryData(key);
      await (again ? performanceApi.heartbeat(id) : performanceApi.connect(id));
      return true;
    },
    { every: 5000, off: !id },
  );
  useEffect(() => {
    if (!wanted) return;
    const visit = `rn-${Date.now()}`;
    setId(visit);
    return () => {
      setId('');
      useMonitor.setState({ online: false });
      // Also after a connect that is still on its way.
      const last = queries
        .getQueryCache()
        .find({ queryKey: ['performance', 'visit', visit] })?.promise;
      Promise.resolve(last)
        .catch(() => undefined)
        .then(() => performanceApi.disconnect(visit))
        .catch(() => undefined);
    };
  }, [wanted]);
  return connected ? id : '';
}

export function useLiveReadings(wanted: boolean) {
  const front = useInFront();
  const id = useConnection(wanted && front);
  const last = useLatest(id);
  useRead(
    ['performance', 'now', id],
    async () => {
      const show = (run: () => void) => last.current === id && run();
      try {
        const now = await performanceApi.now();
        show(() => take(now));
      } catch {
        show(() => useMonitor.setState({ online: false }));
      }
    },
    { every: 1000, off: !id },
  );
}
