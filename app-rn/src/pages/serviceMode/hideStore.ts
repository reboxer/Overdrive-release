// Shared: hiding OverDrive itself during a visit: what stays on, and the keys that end it from the car.
import { create } from 'zustand';
import {
  serviceModeApi,
  type Keep,
  type ServicePreset,
} from '@api/endpoints/serviceMode';
import { getKeymap } from '@api/endpoints/keymap';
import { showToast } from '@platform/toast';
import { message, say } from './texts';

export const USUAL_KEYS = [87, 87, 87, 88, 88, 88];
/** Fewer presses could end a visit by accident; the car takes no more than the most. */
const FEWEST = 3;
export const MOST_KEYS = 16;

interface Hide {
  on: boolean;
  keep: Required<Keep>;
  exitKeys: number[];
  /** Keys the owner mapped in Key Mapping; null until asked for. */
  mapped: number[] | null;
  /** null: not known. */
  ownerPin: boolean | null;
}
export const useHide = create<Hide>(() => ({
  on: false,
  keep: { dashcam: true, cabin_audio: false, alerts: true },
  exitKeys: USUAL_KEYS,
  mapped: null,
  ownerPin: null,
}));
const get = useHide.getState;
const set = useHide.setState;

const isKey = (code: unknown) =>
  Number.isInteger(code) && Number(code) >= 1 && Number(code) <= 1000;

const usable = (keys?: number[]) =>
  Array.isArray(keys) &&
  keys.length >= 1 &&
  keys.length <= MOST_KEYS &&
  keys.every(isKey);

/** Its apps and features are for the page. */
export async function loadPreset(): Promise<ServicePreset> {
  try {
    const { preset = {}, ownerPin } = await serviceModeApi.preset();
    const { hidden, keep = {}, exitKeys } = preset;
    set({
      on: hidden === true,
      keep: {
        dashcam: keep.dashcam !== false,
        cabin_audio: keep.cabin_audio === true,
        alerts: keep.alerts !== false,
      },
      exitKeys: usable(exitKeys) ? exitKeys! : USUAL_KEYS,
      ownerPin: ownerPin ?? null,
    });
    return preset;
  } catch {
    return {};
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;

/** Kept as it changes: a visit started from Telegram uses it too. */
export function changeHide({ on, keep }: { on?: boolean; keep?: Keep }) {
  set(s => ({ on: on ?? s.on, keep: { ...s.keep, ...keep } }));
  clearTimeout(timer);
  timer = setTimeout(() => {
    const now = get();
    serviceModeApi
      .savePreset({ hidden: now.on, keep: now.keep })
      .catch(e => showToast(message(e, say('hide_preset_failed')), 'error'));
  }, 400);
}

/** True once saved. */
export async function saveExitKeys(keys: number[]): Promise<boolean> {
  if (keys.length < FEWEST) {
    showToast(say('hide_combo_too_short'), 'error');
    return false;
  }
  try {
    const { preset } = await serviceModeApi.savePreset({ exitKeys: keys });
    const saved = preset?.exitKeys;
    set({ exitKeys: usable(saved) ? saved! : keys });
    showToast(say('hide_combo_saved'), 'success');
    return true;
  } catch (e) {
    showToast(message(e, say('hide_combo_failed')), 'error');
    return false;
  }
}

/** Only when the editor opens: Key Mapping's reading also checks its service. */
export async function loadMapped() {
  if (get().mapped) return;
  const { bindings = [] } = await getKeymap().catch(() => ({ bindings: [] }));
  const codes = bindings.map(b => Number(b.keycode)).filter(isKey);
  set({ mapped: [...new Set(codes)] });
}
