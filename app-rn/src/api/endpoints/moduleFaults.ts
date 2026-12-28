// Shared: /api calls for vehicle module faults.
import { apiGet, apiRaw } from '@api/client';

export type FaultStatus =
  | 'warning'
  | 'clear'
  | 'partial'
  | 'unavailable'
  | 'not_scanned';

export interface FaultReading {
  id?: string;
  label?: string;
  status?: string;
  summary?: string;
  pressureKpa?: number;
  voltage?: number;
  voltageUnit?: string;
}

export interface FaultModule {
  id?: string;
  name?: string;
  status?: string;
  summary?: string;
  /** Where the readings come from. */
  source?: string;
  readings?: FaultReading[];
}

export interface FaultReport {
  success?: boolean;
  error?: string;
  timestamp?: number;
  vehicleDataTimestamp?: number;
  modules?: FaultModule[];
  /** How many modules are in each state. */
  summary?: Partial<
    Record<
      | 'warningModules'
      | 'clearModules'
      | 'partialModules'
      | 'unavailableModules'
      | 'notScannedModules',
      number
    >
  >;
}

const PATH = '/api/diagnostics/module-faults';

export const getModuleFaults = (signal?: AbortSignal) =>
  apiGet<FaultReport>(PATH, signal);

/** The same, throwing what the car says went wrong. */
export async function readModuleFaults(): Promise<FaultReport> {
  const { ok, status, data } = await apiRaw<FaultReport>(PATH);
  if (!ok || data?.success !== true)
    throw new Error(data?.error || `HTTP ${status}`);
  return data;
}
