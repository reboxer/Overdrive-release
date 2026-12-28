// Shared: the slower reports (battery and data usage) and the ranges chosen for them, kept while moving between the tabs.
import { create } from 'zustand';
import { performanceApi, type DataUsage } from '@api/endpoints/performance';
import { readAgain, showNow } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { askedToSignIn } from '@auth/signInGate';

const MINUTE = 60000;

interface Ranges {
  socHours: number;
  voltHours: number;
  tempHours: number;
  days: number;
}

export const useRanges = create<Ranges>(() => ({
  socHours: 72,
  voltHours: 72,
  tempHours: 72,
  days: 30,
}));

// Another range keeps the chart on screen until the new one is in.
const HOW = { every: MINUTE, keep: true };

export function useSoc() {
  const hours = useRanges(s => s.socHours);
  const {
    data: soc,
    failed,
    at,
  } = useRead(
    ['performance', 'soc', hours],
    () => performanceApi.socHistory(hours),
    HOW,
  );
  /** Not read for three minutes: the shown level counts as old. */
  const stale = failed && !!at && Date.now() - at > 2.9 * MINUTE;
  return { soc, stale };
}

export function useBattery() {
  const hours = useRanges(s => Math.max(s.voltHours, s.tempHours));
  return useRead(
    ['performance', 'battery', hours],
    () => performanceApi.battery(hours),
    HOW,
  ).data;
}

export const useCells = () =>
  useRead(['performance', 'cells'], performanceApi.cells, HOW).data;

const HEALTH = ['performance', 'health'];
export const useHealth = () =>
  useRead(HEALTH, performanceApi.batteryHealth, HOW).data;
export const readHealth = () => readAgain(HEALTH);

const USAGE = ['performance', 'usage'];
export function useUsage() {
  const days = useRanges(s => s.days);
  return useRead([...USAGE, days], () => performanceApi.dataUsage(days), HOW)
    .data;
}

/** Shows the choice at once, then what the car really has. */
export async function setUsageEnabled(enabled: boolean) {
  await showNow<DataUsage>([...USAGE, useRanges.getState().days], now => ({
    ...now,
    enabled,
  }));
  try {
    await performanceApi.setDataUsage(enabled);
  } catch (e) {
    askedToSignIn(e);
  }
  await readAgain(USAGE);
}
