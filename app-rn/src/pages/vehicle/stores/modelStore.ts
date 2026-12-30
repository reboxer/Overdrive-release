// Shared: which car is drawn, its paint and interior, and whether it is drawn in 3D.
import { create } from 'zustand';
import {
  ensureModel,
  getManifest,
  getSelected,
  refreshManifest,
  saveSelected,
  type CarModel,
  type Manifest,
  type Selected,
} from '@api/endpoints/models';
import { tr } from '@i18n/useT';
import { remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';

export const PAINTS = [
  { hex: '#E8E8EC', key: 'paint_aurora_white' },
  { hex: '#1A1A1E', key: 'paint_cosmos_black' },
  { hex: '#1E3A5F', key: 'paint_atlantic_blue' },
  { hex: '#1B4D3E', key: 'paint_deepsea_green' },
  { hex: '#C8102E', key: 'paint_cherry_red' },
  { hex: '#5C5C66', key: 'paint_storm_grey' },
];
export const INTERIORS = [
  { hex: '', key: 'interior_default' },
  { hex: '#2B2B2E', key: 'interior_black' },
  { hex: '#8C8F94', key: 'interior_grey' },
  { hex: '#93633F', key: 'interior_tan' },
  { hex: '#5B6B7D', key: 'interior_blue_grey' },
  { hex: '#D9CFBD', key: 'interior_beige' },
];

const VIEW_KEY = 'vc.viewMode';

interface Model {
  threeD: boolean;
  models: CarModel[];
  selected: Selected | null;
  /** Its file is on the car: the scene may draw it. */
  shown: CarModel | null;
  color: string;
  interior: string;
  /** The newest list couldn't be fetched. */
  stale: boolean;
  /** How often a choice was saved: other pictures of the car follow. */
  saves: number;
  /** Loading, or why it can't be drawn. */
  note: { text: string; failed: boolean } | null;
}
export const useModel = create<Model>(() => ({
  threeD: remembered(VIEW_KEY) === 'immersive',
  models: [],
  selected: null,
  shown: null,
  color: PAINTS[0].hex,
  interior: '',
  stale: false,
  saves: 0,
  note: null,
}));
const get = useModel.getState;
const set = useModel.setState;

/** The picture of the car nobody chose yet is the general one. */
export const artId = (s: Selected | null) =>
  s?.selectedModelId || (s?.modelSource === 'unset' ? '' : s?.modelId) || '';

export const note = (text: string | null, failed = false) =>
  set({ note: text === null ? null : { text, failed } });

export function setThreeD(threeD: boolean) {
  remember(VIEW_KEY, threeD ? 'immersive' : 'lite');
  set({ threeD, note: null });
  if (threeD) loadModel();
}

const adopt = (selected: Selected) =>
  set({
    selected,
    color: selected.color || get().color,
    interior: selected.interior ?? '',
  });

export async function readSelected() {
  try {
    adopt(await getSelected());
  } catch {
    // The general picture stays.
  }
}

let loads = 0;
let refreshed = false;

/** Finds the chosen car's 3D file and has the car fetch it when it isn't there yet. */
export async function loadModel(id?: string) {
  const mine = ++loads;
  const wanted = () => mine === loads && get().threeD;
  set({ shown: null });
  note(tr('vehicle.loading_model'));
  try {
    if (!get().selected) await readSelected();
    let list: Manifest | null = get().models.length
      ? { models: get().models }
      : await getManifest().catch(() => null);
    const wantedId = id ?? (get().selected?.modelId || list?.default || 'seal');
    let model = list?.models.find(m => m.id === wantedId);
    if (!model) {
      list = (await refreshManifest()) ?? list;
      model = list?.models.find(m => m.id === wantedId);
    }
    if (!wanted()) return;
    if (list) set({ models: list.models });
    if (!model) throw new Error(tr('vehicle.unknown_model', { id: wantedId }));
    await ensureModel(model, note, wanted);
    if (wanted()) set({ shown: { ...model } });
  } catch (e) {
    if (wanted()) note((e as Error).message, true);
    return;
  }
  // Newer cars are looked up behind the picture, once.
  if (refreshed) return;
  refreshed = true;
  const list = await refreshManifest();
  if (list) set({ models: list.models, stale: false });
  else {
    refreshed = false;
    set({ stale: true });
  }
}

const kept = async (patch: Parameters<typeof saveSelected>[0]) => {
  const r = await saveSelected(patch);
  if (r.ok) set(s => ({ saves: s.saves + 1 }));
  else showToast(r.error || tr('errors.save_failed'), 'error');
  return r.ok;
};

export function pickModel(id: string) {
  const { selected } = get();
  const same = id === selected?.modelId;
  // Tapping the car the app guessed makes it the owner's choice.
  const guessed = selected?.modelSource && selected.modelSource !== 'user';
  if (same && !guessed) return;
  set({
    selected: {
      ...selected,
      modelId: id,
      selectedModelId: id,
      modelSource: 'user',
    },
  });
  if (!same) loadModel(id);
  kept({ modelId: id });
}
export function pickColor(color: string) {
  set({ color });
  kept({ color });
}
export function pickInterior(interior: string) {
  set({ interior });
  kept({ interior });
}
