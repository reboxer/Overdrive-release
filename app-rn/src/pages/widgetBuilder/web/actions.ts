// Browser: what can be done with the open widget: open another, change its layers, save it to the car.
import { deleteOwn, saveOwn } from './customWidgets';
import { remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';
import { alert, confirm } from '@components/dialog/dialog';
import {
  useBuilder,
  type BuilderState,
  type EditTab,
  type Panel,
  type Section,
} from './builderStore';
import type { Layer, Look, WidgetDoc } from './engine/types';
import { SIZES, TYPES } from './engine/layerTypes';
import { MAX_LAYERS } from './engine/widget';
import { MAX_NAME, MAX_OBJECTS, cleanDoc } from './engine/checks';
import { FIRST, newLayer, templates, type LibraryItem } from './library';
import { carWords, loadMine, setShown, useMine } from './mine';
import { blockers } from './problems';
import { rebuild } from './readings';
import { say } from './text';

const { getState: get, setState: set } = useBuilder;

const DRAFT_KEY = 'odw.builder.draft.v1';
const PREFS_KEY = 'odw.builder.prefs.v1';
const DRAFT_DELAY = 400;

const savePrefs = () => {
  const { simple, look } = get();
  remember(PREFS_KEY, JSON.stringify({ simple, theme: look }));
};
export function setSimple(simple: boolean) {
  set({ simple });
  savePrefs();
}
export function setLook(look: Look) {
  rebuild({ look });
  savePrefs();
}
export const openSection = (section: Section) => set({ section });
export const openPanel = (panel: Panel) => set({ panel });
export const openEditTab = (editTab: EditTab) => set({ editTab });

// ── the open file ──

let nextKey = 1;

/** `saved`: the file as the car holds it. */
function openDoc(
  file: WidgetDoc,
  from: { id?: string | null; saved?: string | null; template?: string } = {},
) {
  const doc = cleanDoc(file);
  if (!Array.isArray(doc.layers)) doc.layers = [];
  if (!doc.size || !SIZES[doc.size]) doc.size = 'small';
  rebuild({
    doc,
    keys: doc.layers.map(() => nextKey++),
    hidden: [],
    // The first gauge is the most telling place to start.
    selected: doc.layers.findIndex(
      l => typeof (l?.value || l?.level) === 'string',
    ),
    docId: from.id ?? null,
    pendingId: null,
    template: from.template ?? null,
    baseJson: JSON.stringify(doc),
    savedJson: from.saved ?? null,
  });
}

const isUntouched = () => JSON.stringify(get().doc) === get().baseJson;

/** False when the person keeps the widget they are on. */
const mayLeave = async () =>
  isUntouched() ||
  confirm({
    title: say('discard_title'),
    message: say('discard_body'),
    confirmLabel: say('discard_ok'),
    cancelLabel: say('cancel'),
    danger: true,
  });

export async function openTemplate(id: string) {
  const found = templates().find(x => x.id === id);
  if (found && (await mayLeave())) openDoc(found.doc, { template: id });
}

export async function openFile(doc: WidgetDoc) {
  if (!(await mayLeave())) return;
  openDoc(doc);
  showToast(say('file_opened'), 'success');
}

export async function openMine(id: string) {
  const w = useMine.getState().list.find(x => x.id === id);
  if (!w) return;
  if (id !== get().docId || !isUntouched()) {
    if (!(await mayLeave())) return;
    openDoc(w.doc, { id, saved: JSON.stringify(cleanDoc(w.doc)) });
  }
  set({ section: 'design', panel: 'edit' });
}

/** Opens it as a new widget, not saved yet. */
export async function openCopy(file: WidgetDoc, name: string) {
  if (!(await mayLeave())) return;
  openDoc({ ...file, name: say('copy_name', { name }).slice(0, MAX_NAME) });
  set({ section: 'design', panel: 'layers' });
  showToast(say('copy_opened'), 'info');
}

// ── layers ──

export const changeDoc = (patch: Partial<WidgetDoc>) =>
  rebuild({ doc: { ...get().doc, ...patch } });

/** Changes the selected layer; `undefined` takes a property out of the file. */
export function changeLayer(patch: Partial<Layer>) {
  const { doc, selected } = get();
  const layer = doc.layers[selected];
  if (!layer) return;
  const kept = Object.entries({ ...layer, ...patch }).filter(
    ([, v]) => v !== undefined,
  );
  changeDoc({
    layers: doc.layers.map((l, i) =>
      i === selected ? (Object.fromEntries(kept) as Layer) : l,
    ),
  });
}

export function select(selected: number) {
  const { narrow, panel } = get();
  set({ selected, panel: narrow && selected >= 0 ? 'edit' : panel });
}

/** The two properties a layer is placed by. */
const placeKeys = (layer: Layer) =>
  TYPES[layer.type]?.props.cx ? (['cx', 'cy'] as const) : (['x', 'y'] as const);

/** A place worked out by a formula counts from 0. */
const placeOf = (layer: Layer | undefined, key: string) => {
  const v = layer?.[key];
  return typeof v === 'number' ? v : 0;
};

/** Puts the selected layer this far from where `from` has it; `snap` to half a step. */
export function shiftLayer(from: Layer, dx: number, dy: number, snap = false) {
  const [kx, ky] = placeKeys(from);
  const round = (v: number) => (snap ? Math.round(v * 2) / 2 : v);
  const x = round(placeOf(from, kx) + dx);
  const y = round(placeOf(from, ky) + dy);
  const now = get().doc.layers[get().selected];
  if (now && (placeOf(now, kx) !== x || placeOf(now, ky) !== y))
    changeLayer({ [kx]: x, [ky]: y });
}

function setLayers(rows: { layer: Layer; key: number }[], selected: number) {
  rebuild({
    doc: { ...get().doc, layers: rows.map(r => r.layer) },
    keys: rows.map(r => r.key),
    selected,
  });
}
const rowsOf = ({ doc, keys }: BuilderState) =>
  doc.layers.map((layer, i) => ({ layer, key: keys[i] }));

const isObject = (type: string) => !!TYPES[type]?.object;
export const objectsFull = (doc: WidgetDoc) =>
  doc.layers.filter(l => isObject(l?.type)).length >= MAX_OBJECTS;

/** Says why when the widget takes no more. */
function hasRoom(type: string): boolean {
  const { doc } = get();
  const full =
    doc.layers.length >= MAX_LAYERS
      ? say('max_layers', { n: MAX_LAYERS })
      : isObject(type) && objectsFull(doc)
      ? say('lib_objects_full', { n: MAX_OBJECTS })
      : null;
  if (full) showToast(full, 'warn');
  return !full;
}

export function addLayer(item: LibraryItem) {
  if (!hasRoom(item.type)) return;
  const s = get();
  const layer = newLayer(item, s.doc.size);
  setLayers([...rowsOf(s), { layer, key: nextKey++ }], s.doc.layers.length);
  set({ panel: 'edit' });
}

export function duplicateLayer(i: number) {
  const rows = rowsOf(get());
  if (!hasRoom(rows[i].layer.type)) return;
  rows.splice(i + 1, 0, { layer: { ...rows[i].layer }, key: nextKey++ });
  setLayers(rows, i + 1);
}

export const deleteLayer = (i: number) =>
  setLayers(
    rowsOf(get()).filter((_, j) => j !== i),
    -1,
  );

export function moveLayer(i: number, by: 1 | -1) {
  const s = get();
  const rows = rowsOf(s);
  const to = i + by;
  if (!rows[to]) return;
  [rows[i], rows[to]] = [rows[to], rows[i]];
  setLayers(rows, s.selected === i ? to : s.selected === to ? i : s.selected);
}

export function toggleHidden(key: number) {
  const { hidden } = get();
  rebuild({
    hidden: hidden.includes(key)
      ? hidden.filter(k => k !== key)
      : [...hidden, key],
  });
}

// ── the draft this browser keeps ──

interface Draft {
  doc: WidgetDoc;
  docId?: string | null;
  pendingId?: string | null;
  baseJson?: string;
  savedJson?: string | null;
  tpl?: string | null;
}

let draftTimer: ReturnType<typeof setTimeout> | undefined;
useBuilder.subscribe((s, was) => {
  if (
    !s.ready ||
    (s.doc === was.doc &&
      s.docId === was.docId &&
      s.pendingId === was.pendingId &&
      s.savedJson === was.savedJson)
  )
    return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    const { doc, docId, pendingId, baseJson, savedJson, template } = get();
    const draft: Draft = {
      doc,
      docId,
      pendingId,
      baseJson,
      savedJson,
      tpl: template,
    };
    remember(DRAFT_KEY, JSON.stringify(draft));
  }, DRAFT_DELAY);
});

function readDraft(): Draft | null {
  try {
    const d = JSON.parse(remembered(DRAFT_KEY) ?? 'null') as Draft | null;
    return Array.isArray(d?.doc?.layers) ? d : null;
  } catch {
    return null;
  }
}

/** What the page opens on: the draft, or the first ready-made widget. */
export function openLast() {
  const draft = readDraft();
  if (draft)
    try {
      openDoc(draft.doc, {
        id: draft.docId,
        saved: draft.savedJson,
        template: draft.tpl ?? undefined,
      });
      set(s => ({
        pendingId: draft.pendingId ?? null,
        baseJson: draft.baseJson ?? s.baseJson,
      }));
      return;
    } catch {
      showToast(say('draft_broken'), 'warn');
    }
  const first = templates().find(x => x.id === FIRST);
  if (first) openDoc(first.doc, { template: FIRST });
}

export function readPrefs(dark: boolean) {
  let prefs: { simple?: boolean; theme?: string } | null = null;
  try {
    prefs = JSON.parse(remembered(PREFS_KEY) ?? 'null');
  } catch {
    // starts as new
  }
  const look = prefs?.theme ?? (dark ? 'night' : 'day');
  set({
    simple: prefs?.simple !== false,
    look: look === 'day' ? 'day' : 'night',
  });
}

// ── the copy on the car ──

function newId(): string {
  const random = crypto.getRandomValues(new Uint8Array(6));
  const tail = [...random].map(b => (b % 36).toString(36)).join('');
  return `w-${Date.now().toString(36)}-${tail}`;
}

export const isSaved = (s: BuilderState) =>
  JSON.stringify(cleanDoc(s.doc)) === s.savedJson;

/** True once the car holds it. */
export async function save(): Promise<boolean> {
  if (get().saving) return false;
  if (blockers(get()).length) {
    showToast(say('save_fix_first'), 'error');
    set({ editTab: 'checks', panel: 'edit' });
    return false;
  }
  if (!get().doc.name?.trim()) changeDoc({ name: say('untitled') });
  const { docId, pendingId, doc } = get();
  const id = docId ?? pendingId ?? newId();
  const { list, state, limits } = useMine.getState();
  if (
    state === 'ready' &&
    !list.some(w => w.id === id) &&
    list.length >= limits.maxWidgets
  ) {
    alert({
      title: say('full_title'),
      message: say('err_full', { n: limits.maxWidgets }),
      closeLabel: say('close'),
    });
    return false;
  }
  // A save without an answer is tried again under the same id.
  set({ saving: true, ...(!docId && { pendingId: id }) });
  const r = await saveOwn(id, cleanDoc(doc));
  set({ saving: false });
  if (!r.ok) {
    showToast(carWords(r, 'save_failed'), 'error');
    // The car may have kept it anyway.
    if (r.status === 0 || r.status >= 500) loadMine();
    return false;
  }
  if (get().doc === doc) {
    const kept = cleanDoc(r.data.doc ?? doc);
    const json = JSON.stringify(kept);
    rebuild({
      doc: kept,
      docId: r.data.id ?? id,
      pendingId: null,
      baseJson: json,
      savedJson: json,
    });
  } else if (get().docId === docId && get().pendingId === (docId ? null : id))
    // Edited while it was being saved: those edits stay, unsaved.
    set({
      docId: r.data.id ?? id,
      pendingId: null,
      savedJson: JSON.stringify(cleanDoc(r.data.doc ?? doc)),
    });
  await loadMine();
  const name = doc.name ?? '';
  const mine = useMine.getState().list.find(w => w.id === (r.data.id ?? id));
  if (mine?.shown) showToast(say('saved_shown', { name }), 'success');
  else if (mine && !docId) {
    const show = await confirm({
      title: say('saved_title'),
      message: say('saved_ask_show', { name }),
      confirmLabel: say('show_on_car'),
      cancelLabel: say('not_now'),
    });
    if (show) await setShown(mine, true);
  } else showToast(say('saved', { name }), 'success');
  return true;
}

const askToSave = () =>
  confirm({
    title: say('share_save_title'),
    message: say('share_save_body'),
    confirmLabel: say('save'),
    cancelLabel: say('cancel'),
  });

/** True once the car holds the latest edits of the widget `id`; asks before it saves them. */
export async function ensureSaved(id: string | null): Promise<boolean> {
  const s = get();
  if (id !== s.docId || (id && isSaved(s))) return true;
  return (await askToSave()) && save();
}

/** Removes it from the car; one that is open stays open, unsaved. */
export async function removeFromCar(id: string, name: string) {
  const r = await deleteOwn(id);
  if (!r.ok && r.status !== 404) {
    showToast(carWords(r, 'delete_failed'), 'error');
    return;
  }
  useMine.setState(s => ({ list: s.list.filter(w => w.id !== id) }));
  if (get().docId === id) {
    set({ docId: null, savedJson: null, pendingId: null });
    showToast(say('deleted_still_open', { name }), 'info');
  } else showToast(say('deleted', { name }), 'success');
}
