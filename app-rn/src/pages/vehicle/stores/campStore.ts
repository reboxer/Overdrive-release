// Shared: camp mode: what the car switches off while it powers other things (V2L or the tray socket).
import { create } from 'zustand';
import { getCamp, post, type Camp } from '@api/endpoints/vehicleControl';
import { tr } from '@i18n/useT';
import { sendV2l } from './chargingStore';
import { tell } from './vehicleStore';

interface CampState {
  data: Camp | null;
  busy: boolean;
  failed: boolean;
  /** Kept once the car had power out or camp mode in use, so it can always be switched off. */
  seen: boolean;
}
export const useCamp = create<CampState>(() => ({
  data: null,
  busy: false,
  failed: false,
  seen: false,
}));
const get = useCamp.getState;
const set = useCamp.setState;

/** On, in effect, or with something still to put back. */
const inUse = ({ camp }: Camp) =>
  camp.enabled || camp.active === true || !!camp.applied?.length;

export const carOn = ({ source }: Camp['camp']) =>
  source === 'socket' || source === 'both';

function show(data: Partial<Camp> | null): boolean {
  const { camp, v2l } = data ?? {};
  if (
    typeof camp?.enabled !== 'boolean' ||
    typeof camp.minSocPercent !== 'number' ||
    typeof v2l?.state !== 'string'
  )
    return false;
  const whole = data as Camp;
  set(s => ({
    data: whole,
    seen: s.seen || v2l.supported === true || inUse(whole),
  }));
  return true;
}

export async function readCamp() {
  if (get().busy) return;
  const data = await getCamp().catch(() => null);
  // A save started meanwhile: its own answer is newer.
  if (get().busy) return;
  set({ failed: !data?.success || !show(data) });
}

/** While camp mode is off nothing changes by itself, and each reading is a call to the car. */
export async function followCamp() {
  const { data, seen } = get();
  if (seen && data && inUse(data)) await readCamp();
}

export async function saveCamp(patch: Partial<Camp['camp']>) {
  const { data, busy } = get();
  if (busy) return;
  // One tap sets up the camp: its text says V2L starts too.
  const start =
    patch.enabled === true &&
    data?.v2l.state === 'off' &&
    data.v2l.adapterConnected === true &&
    !carOn(data.camp);
  set({ busy: true });
  const r = await post<Camp>('/api/vehicle/camp', patch);
  const saved = r.success === true && show(r as Partial<Camp>);
  set({ busy: false });
  if (!saved)
    tell(
      { ...r, success: false },
      undefined,
      tr('common.settings_save_failed'),
    );
  else if (!start) return;
  else await sendV2l(true);
  await readCamp();
}
