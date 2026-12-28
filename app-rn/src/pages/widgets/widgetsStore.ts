// Shared: the Widgets page's settings, ported from widgets-settings.js. Edits show at once and are saved a moment
// later, only what changed: arrange mode on the car's screen may be saving the list and layout meanwhile.
import { create } from 'zustand';
import {
  arrangeWidgets,
  getWidgetSettings,
  saveWidgetSettings,
  syncWidgets,
  type SavedWidgets,
} from '@api/endpoints/widgets';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { askedToSignIn } from '@auth/signInGate';
import { makeQueue } from '@lib/queue';

export const CATALOG = [
  'battery',
  'charging',
  'trip',
  'drive',
  'dynamics',
  'roadsense',
  'power',
  'controls',
  'shortcuts',
  'seats',
] as const;
type WidgetId = (typeof CATALOG)[number];

export interface WidgetsConfig {
  enabled: boolean;
  mode: 'home' | 'global';
  widgets: WidgetId[];
  position: string;
  offsetX: number;
  offsetY: number;
  scale: number;
  theme: string;
  tint: number;
  reduceMotion: boolean;
  motors: string;
  chargingOnlyWhenActive: boolean;
  showBlindSpot: boolean;
  floatingShortcuts: boolean;
  terrain: boolean;
}
type Key = keyof WidgetsConfig;

const DEFAULTS: WidgetsConfig = {
  enabled: false,
  mode: 'home',
  widgets: ['battery', 'charging', 'trip', 'power'],
  position: 'bottom-left',
  offsetX: 24,
  offsetY: 24,
  scale: 1,
  theme: 'auto',
  tint: 0.82,
  reduceMotion: false,
  motors: 'auto',
  chargingOnlyWhenActive: true,
  showBlindSpot: true,
  floatingShortcuts: false,
  terrain: true,
};

interface State {
  config: WidgetsConfig;
  loaded: boolean;
  failed: boolean;
  /** The widgets were placed by hand on the car's screen. */
  arranged: boolean;
  /** The main switch's save is on its way. */
  switching: boolean;
}

export const useWidgets = create<State>()(() => ({
  config: DEFAULTS,
  loaded: false,
  failed: false,
  arranged: false,
  switching: false,
}));
const { getState: get, setState: set } = useWidgets;

type ListEdit =
  | { op: 'add' | 'remove'; id: WidgetId }
  | { op: 'move'; id: WidgetId; by: -1 | 1 };

const SAVE_DELAY = 350;
const WATCH_EVERY = 3000;
const WATCH_TIMES = 60;

const say = (key: string) => tr(`widgets.${key}`);
const saveFailed = () => showToast(say('save_failed'), 'error');

/** What changed since it was last saved. */
let dirty = new Set<Key>();
let listEdits: ListEdit[] = [];
/** Bumped by every edit: a load that started before one must not undo it. */
let edits = 0;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let saving = 0;
/** A saved change the running widgets haven't been told about. */
let owesSync = false;
const queue = makeQueue();

const known = (list: unknown): WidgetId[] =>
  Array.isArray(list)
    ? CATALOG.filter(id => list.includes(id)).sort(
        (a, b) => list.indexOf(a) - list.indexOf(b),
      )
    : DEFAULTS.widgets;

const isArranged = (saved: SavedWidgets) =>
  !!saved.layout &&
  typeof saved.layout === 'object' &&
  Object.keys(saved.layout).length > 0;

function readConfig(saved: SavedWidgets): WidgetsConfig {
  const given = Object.entries(saved).filter(
    ([k, v]) => k in DEFAULTS && v != null,
  );
  return {
    ...DEFAULTS,
    ...Object.fromEntries(given),
    widgets: known(saved.widgets),
  };
}

const busy = () => saveTimer !== undefined || saving > 0;

export async function load(): Promise<void> {
  if (busy()) return;
  const before = edits;
  try {
    const saved = await getWidgetSettings();
    if (before !== edits || busy()) return;
    dirty = new Set();
    listEdits = [];
    set({
      config: readConfig(saved),
      arranged: isArranged(saved),
      loaded: true,
      failed: false,
    });
  } catch (e) {
    if (!askedToSignIn(e) && !get().loaded) set({ failed: true });
  }
}

function applyEdit(list: WidgetId[], e: ListEdit): WidgetId[] {
  const at = list.indexOf(e.id);
  if (e.op !== 'move') {
    if (e.op === 'remove') return list.filter(id => id !== e.id);
    return at < 0 ? [...list, e.id] : list;
  }
  const to = at + e.by;
  if (at < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[at], next[to]] = [next[to], next[at]];
  return next;
}

/** One write at a time, in the order they were made. */
function inTurn(write: () => Promise<boolean>): Promise<boolean> {
  saving++;
  return queue(write)
    .catch(() => false)
    .finally(() => saving--);
}

/** Takes what is unsaved when its turn comes, so it also carries what a failed save before it left. */
const save = () =>
  inTurn(async () => {
    const keys = [...dirty];
    const moves = listEdits;
    dirty = new Set();
    listEdits = [];
    if (!keys.length) return true;
    const { config } = get();
    const data: SavedWidgets = Object.fromEntries(
      keys.map(k => [k, config[k]]),
    );
    // Arrange mode can have changed the list: the edits go onto what the car has now.
    let list: WidgetId[] | undefined;
    if (moves.length)
      try {
        const saved = await getWidgetSettings();
        list = moves.reduce(applyEdit, known(saved.widgets));
        data.widgets = list;
      } catch {
        // The page's own list is sent.
      }
    if (!(await saveWidgetSettings(data))) {
      keys.forEach(k => dirty.add(k));
      listEdits = [...moves, ...listEdits];
      return false;
    }
    if (list && !dirty.has('widgets'))
      set(s => ({ config: { ...s.config, widgets: list } }));
    return true;
  });

function saveSoon(sync = false) {
  edits++;
  if (sync) owesSync = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    saveTimer = undefined;
    const sends = owesSync;
    owesSync = false;
    if (!(await save())) {
      if (sends) owesSync = true;
      saveFailed();
    } else if (sends && get().config.enabled) syncWidgets();
  }, SAVE_DELAY);
}

export function change<K extends Key>(key: K, value: WidgetsConfig[K]) {
  if (!get().loaded) return;
  set(s => ({ config: { ...s.config, [key]: value } }));
  dirty.add(key);
  // The car only watches its radar while a widget shows it.
  saveSoon(key === 'showBlindSpot');
}

function editList(e: ListEdit) {
  if (!get().loaded) return;
  set(s => ({
    config: { ...s.config, widgets: applyEdit(s.config.widgets, e) },
  }));
  dirty.add('widgets');
  listEdits.push(e);
  saveSoon(e.op !== 'move');
}

export const pick = (id: WidgetId, on: boolean) =>
  editList({ op: on ? 'add' : 'remove', id });
export const move = (id: WidgetId, by: -1 | 1) =>
  editList({ op: 'move', id, by });

export async function setEnabled(on: boolean): Promise<void> {
  if (!get().loaded || get().switching) return;
  const show = (enabled: boolean) =>
    set(s => ({ config: { ...s.config, enabled } }));
  edits++;
  show(on);
  dirty.add('enabled');
  clearTimeout(saveTimer);
  saveTimer = undefined;
  set({ switching: true });
  const ok = await save();
  set({ switching: false });
  if (!ok) {
    show(!on);
    dirty.add('enabled');
    // It may have landed after all: write the page as it is now.
    saveSoon(true);
    saveFailed();
    return;
  }
  await syncWidgets();
  showToast(say(on ? 'enabled_toast' : 'disabled_toast'), 'success');
}

let watch: ReturnType<typeof setInterval> | undefined;
let watches = 0;

export function stopWatching() {
  clearInterval(watch);
  watches++;
}

/** Done is tapped on the car's screen: follow what it saves for a few minutes. */
function watchArranging() {
  stopWatching();
  const mine = watches;
  let first: boolean | null = null;
  let left = WATCH_TIMES;
  watch = setInterval(async () => {
    if (--left < 0) return stopWatching();
    const before = edits;
    const saved = await getWidgetSettings().catch(() => null);
    if (!saved || mine !== watches) return;
    if (Array.isArray(saved.widgets) && before === edits && !busy())
      set(s => ({ config: { ...s.config, widgets: known(saved.widgets) } }));
    const arranged = isArranged(saved);
    set({ arranged });
    if (first === null) first = arranged;
    else if (arranged !== first) stopWatching();
  }, WATCH_EVERY);
}

export async function arrange(): Promise<void> {
  const off = () => showToast(say('arrange_off'), 'error');
  if (!get().loaded) return;
  if (!get().config.enabled) return off();
  // The car arranges what is saved: the page is saved first.
  edits++;
  clearTimeout(saveTimer);
  saveTimer = undefined;
  if (!(await save())) return saveFailed();
  // A switch whose save failed meanwhile is off again.
  if (!get().config.enabled) return off();
  if (owesSync && saveTimer === undefined) {
    owesSync = false;
    await syncWidgets();
  }
  const r = await arrangeWidgets().catch(() => null);
  if (r?.success) watchArranging();
  else if (r?.enabled === false) off();
  else showToast(say('arrange_failed'), 'error');
}

/** Back to the row or column the placement settings describe. */
export async function resetArrangement(): Promise<void> {
  if (!get().loaded) return;
  edits++;
  const mine = watches;
  if (!(await inTurn(() => saveWidgetSettings({ layout: {} }))))
    return saveFailed();
  if (mine === watches) stopWatching();
  set({ arranged: false });
  showToast(say('arrange_reset_done'), 'success');
}
