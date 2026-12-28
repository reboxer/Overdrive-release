// Shared: the head unit's live numbers, read every second while the System or Live tab is on screen. The car
// measures only while someone is connected.
import { useEffect } from 'react';
import { create } from 'zustand';
import { useInFront } from '@hooks/useInFront';
import { performanceApi, type PerfSnapshot } from '@api/endpoints/performance';
import { askedToSignIn } from '@auth/signInGate';
import { clamp } from '@lib/values';
import { remember } from './gpuHealth';

const SECONDS = 60;
const RETRY_MS = 5000;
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

let visits = 0;

/** Connects, reads and says goodbye; returns what stops it. */
function watch(): () => void {
  const id = `rn-${Date.now()}-${++visits}`;
  let live = true;
  let busy = false;
  let connected: Promise<unknown> = Promise.resolve();
  const timers: ReturnType<typeof setInterval>[] = [];
  const read = async () => {
    if (busy) return;
    busy = true;
    try {
      const now = await performanceApi.now();
      if (live) take(now);
    } catch (e) {
      askedToSignIn(e);
      if (live) useMonitor.setState({ online: false });
    } finally {
      busy = false;
    }
  };
  const join = () => {
    connected = performanceApi.connect(id).then(
      () => {
        if (!live) return;
        read();
        timers.push(
          setInterval(read, 1000),
          setInterval(
            () => performanceApi.heartbeat(id).catch(() => undefined),
            5000,
          ),
        );
      },
      e => {
        if (!askedToSignIn(e) && live) timers.push(setTimeout(join, RETRY_MS));
      },
    );
  };
  join();
  return () => {
    live = false;
    timers.forEach(clearInterval);
    useMonitor.setState({ online: false });
    // Also after a connect that was still on its way.
    connected.then(() => performanceApi.disconnect(id).catch(() => undefined));
  };
}

export function useLiveReadings(wanted: boolean) {
  const front = useInFront();
  const running = wanted && front;
  useEffect(() => (running ? watch() : undefined), [running]);
}
