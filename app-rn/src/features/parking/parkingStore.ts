// Shared: whether Parking Intelligence runs, the open session and its settings, for the Parking page and
// the Surveillance card (parking-settings.js). Every setting saves at once.
import { create } from 'zustand';
import {
  getParkingGeocoding,
  getParkingStatus,
  saveParkingConfig,
  saveParkingGeocoding,
  type ParkingConfig,
  type ParkingGeocoding,
  type ParkingStatus,
} from '@api/endpoints/parking';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';

interface ParkingState {
  /** Null until it was read. */
  status: ParkingStatus | null;
  geo: ParkingGeocoding | null;
}

export const useParking = create<ParkingState>(() => ({
  status: null,
  geo: null,
}));

const { getState, setState } = useParking;

// A read started before a save would bring the old value back, so it is dropped.
let writes = 0;
let reads = 0;

/** False when the car didn't answer; what was read before stays. */
export async function loadParkingStatus(): Promise<boolean> {
  const seen = writes;
  const read = ++reads;
  try {
    const status = await getParkingStatus();
    if (seen === writes && read === reads) setState({ status });
    return true;
  } catch {
    return false;
  }
}

export async function loadGeo(): Promise<void> {
  const seen = writes;
  const geo = await getParkingGeocoding().catch(() => null);
  if (geo && seen === writes) setState({ geo });
}

export async function loadParking(): Promise<void> {
  await Promise.all([loadParkingStatus(), loadGeo()]);
}

const patchConfig = (config: ParkingConfig) =>
  setState(({ status }) => ({
    status: {
      ...status,
      enabled: config.enabled ?? status?.enabled,
      config: { ...status?.config, ...config },
    },
  }));

/** Shows the value straight away and puts the old one back when the car refuses it. */
export async function saveParking<K extends keyof ParkingConfig>(
  key: K,
  value: ParkingConfig[K],
): Promise<boolean> {
  const before = getState().status?.config?.[key];
  const write = ++writes;
  patchConfig({ [key]: value });
  const saved = await saveParkingConfig({ [key]: value }).catch(() => null);
  const newest = write === writes;
  writes++;
  if (!saved) {
    if (getState().status?.config?.[key] === value)
      patchConfig({ [key]: before });
    showToast(tr('parking.enable_failed'), 'error');
    return false;
  }
  // The reply holds every setting; an older one would undo a newer press.
  if (newest) patchConfig(saved);
  showToast(tr('parking.settings_saved'), 'success');
  // The service starts or stops a moment after the switch.
  if (key === 'enabled') setTimeout(loadParkingStatus, 600);
  return true;
}

/** Both values are always sent, so parking's own first choice keeps the online setting it was following. */
export async function saveParkingGeo(
  key: 'enabled' | 'allowOnline',
  value: boolean,
): Promise<void> {
  const before = getState().geo;
  if (!before) return;
  const next = {
    enabled: before.enabled,
    allowOnline: before.allowOnline,
    [key]: value,
  };
  if (!next.enabled) next.allowOnline = false;
  const write = ++writes;
  setState({ geo: { ...next, inherited: false } });
  const saved = await saveParkingGeocoding(next).catch(() => null);
  const newest = write === writes;
  writes++;
  if (newest) setState({ geo: saved ?? before });
  if (saved) showToast(tr('parking.settings_saved'), 'success');
  else showToast(tr('parking.enable_failed'), 'error');
}
