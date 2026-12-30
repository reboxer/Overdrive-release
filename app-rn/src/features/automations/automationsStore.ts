// Shared: the automations and action groups on the car, and the one being edited.
import { create } from 'zustand';
import {
  cloudConfigured,
  deleteActionGroup,
  deleteAutomation,
  exportBackup,
  getActionGroups,
  getAutomationNames,
  getAutomations,
  getAutomationSettings,
  getSchema,
  getSignals,
  importBackup,
  runActionGroup,
  runAutomation,
  saveActionGroup,
  saveAutomation,
  setAllowShell,
  setGuard,
  setRunMode,
  type ActionGroup,
  type Automation,
  type AutomationSettings,
  type BackupOf,
  type Guard,
  type LastRun,
  type RunMode,
  type Section,
  type Step,
  type Value,
} from '@api/endpoints/automation';
import { getList } from '@api/endpoints/keymap';
import { getPositions } from '@api/endpoints/positions';
import i18next from '@i18n';
import { compareText } from '@i18n/formats';
import { tr } from '@i18n/useT';
import { pickFile } from '@platform/pickFile';
import { saveText } from '@platform/saveText';
import { remember, remembered } from '@platform/storage';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import { shownName } from './rules/recipe';
import { optionsOf, type Choice } from './rules/schema';
import { savedTab } from '@hooks/savedTab';
import {
  actionsWrong,
  automationWrong,
  clipWrong,
  forCar,
  prepare,
  prepareAutomation,
} from './rules/steps';

export type AutomationsTabId =
  | 'automations'
  | 'add'
  | 'groups'
  | 'safety'
  | 'community';

export const SORTS = [
  'default',
  'name_az',
  'name_za',
  'recent',
  'runs',
  'enabled',
  'disabled',
] as const;
type Sort = (typeof SORTS)[number];
const SORT_KEY = 'automations.listSort';

interface GroupDraft {
  /** Undefined for a new one. */
  id?: string;
  name: string;
  actions: Step[];
}

/** Lists some fields choose from. */
export type ListKind =
  | 'app'
  | 'savedSeatPosition'
  | 'audio'
  | 'actionGroup'
  | 'automationRef';

interface AutomationsState {
  tab: AutomationsTabId;
  /** Null until the car answers; `failed` when its last answer was no use. */
  automations: Record<string, Automation> | null;
  runs: Record<string, LastRun>;
  schema: Section[] | null;
  groups: ActionGroup[] | null;
  settings: AutomationSettings | null;
  failed: Partial<
    Record<'automations' | 'schema' | 'groups' | 'settings', boolean>
  >;
  sort: Sort;
  /** The automation being edited; null for a new one. */
  editing: string | null;
  draft: Automation;
  groupDraft: GroupDraft | null;
  /** A save is under way. */
  busy: boolean;
  lists: Partial<Record<ListKind, Choice[]>>;
  /** Every signal's value now. */
  now: Record<string, Value>;
  /** BYD Cloud isn't set up. */
  noCloud: boolean;
}

const savedSort = remembered(SORT_KEY) as Sort | null;

export const useAutomations = create<AutomationsState>(() => ({
  tab: savedTab('automations', [
    'automations',
    'add',
    'groups',
    'safety',
    'community',
  ]),
  automations: null,
  runs: {},
  schema: null,
  groups: null,
  settings: null,
  failed: {},
  sort: savedSort && SORTS.includes(savedSort) ? savedSort : 'default',
  editing: null,
  draft: {},
  groupDraft: null,
  busy: false,
  lists: {},
  now: {},
  noCloud: false,
}));
const get = useAutomations.getState;
const set = useAutomations.setState;

const say = (key: string) => tr(`automation.${key}`);
const failedToast = (e: unknown, fallback: string) =>
  showToast((e instanceof Error && e.message) || tr(fallback), 'error');

// Reading

type Loaded = keyof AutomationsState['failed'];
const asked: Partial<Record<Loaded, number>> = {};

/** The latest read wins. What was shown stays when a later read fails. */
async function load<K extends Loaded>(
  what: K,
  read: () => Promise<NonNullable<AutomationsState[K]>>,
): Promise<void> {
  const turn = (asked[what] = (asked[what] ?? 0) + 1);
  try {
    const value = await read();
    if (turn !== asked[what]) return;
    set(s => ({ [what]: value, failed: { ...s.failed, [what]: false } }));
  } catch {
    if (turn !== asked[what]) return;
    set(s => ({ failed: { ...s.failed, [what]: true } }));
  }
}

/** How each last ran is kept apart, so a copy or an edit never carries it. */
async function readAutomations() {
  const runs: AutomationsState['runs'] = {};
  const list: Record<string, Automation> = {};
  for (const [id, a] of Object.entries(await getAutomations())) {
    const { lastRun, lastCheck, ...rest } = a;
    if (lastRun || lastCheck) runs[id] = { lastRun, lastCheck };
    list[id] = rest;
  }
  set({ runs });
  return list;
}

export const loadAutomations = () => load('automations', readAutomations);
const loadGroups = () => load('groups', getActionGroups);

/** The guards are only shown while their state is certain. */
export const loadSettings = async () => {
  await load('settings', getAutomationSettings);
  if (get().failed.settings) set({ settings: null });
};

let schemaLang = '';
/** Again after the language changed: the car translates it. */
export async function loadSchema() {
  const lang = i18next.language;
  if (get().schema && schemaLang === lang && !get().failed.schema) return;
  await load('schema', () => getSchema(lang));
  const { schema, failed, draft, groupDraft } = get();
  if (!schema || failed.schema) return;
  schemaLang = lang;
  // A form opened before this was in.
  set({ draft: prepareAutomation(draft, schema) });
  if (groupDraft) set({ groupDraft: prepareGroup(groupDraft) });
}

export function loadAll() {
  loadAutomations();
  loadGroups();
  loadSettings();
  loadSchema();
  // For the names on the cards.
  loadList('savedSeatPosition');
  if (!get().lists.app) loadList('app');
}

/** What the car couldn't answer last time. */
export async function retryFailed() {
  const { failed } = get();
  await Promise.all([
    failed.automations && loadAutomations(),
    failed.groups && loadGroups(),
    failed.settings && loadSettings(),
    failed.schema && loadSchema(),
  ]);
}

async function readList(kind: ListKind): Promise<Choice[]> {
  switch (kind) {
    case 'app':
      return getList('apps');
    case 'audio':
      return getList('audio');
    case 'actionGroup':
      return getList('actionGroup');
    case 'automationRef':
      return (await getAutomationNames(get().editing)).map(a => ({
        value: a.id,
        label: shownName(a.name),
      }));
    case 'savedSeatPosition': {
      const positions = (await getPositions()).positions ?? [];
      const mine = positions.filter(p => p.source === 'user');
      const captured = positions
        .filter(p => p.source === 'captured')
        .sort((a, b) => compareText(a.profile ?? '', b.profile ?? ''));
      return [
        ...mine.map(p => ({
          value: p.id,
          label: p.name || p.id,
          group: say('positions_mine'),
        })),
        ...captured.map(p => ({
          value: p.id,
          label: p.name || p.id,
          group: `${say('positions_from_car')} — ${p.profile ?? ''}`,
        })),
      ];
    }
  }
}

export async function loadList(kind: ListKind) {
  try {
    const list = await readList(kind);
    set(s => ({ lists: { ...s.lists, [kind]: list } }));
  } catch {
    // As it was.
  }
}

/** What a form offers may have changed since; the old names stay up meanwhile. */
const reloadLists = () =>
  (Object.keys(get().lists) as ListKind[]).forEach(loadList);

export const readSignals = async () => set({ now: await getSignals() });

// The page

export function openTab(tab: AutomationsTabId) {
  set({ tab });
  if (tab !== 'groups') return;
  set({ groupDraft: null });
  loadGroups();
}

export function setSort(sort: Sort) {
  remember(SORT_KEY, sort);
  set({ sort });
}

export const modeOf = (a: Automation): RunMode =>
  a.manualOnly ? 'manual' : a.disabled ? 'disabled' : 'automatic';

export function sorted(
  list: Record<string, Automation>,
  sort: Sort,
): [string, Automation][] {
  const entries = Object.entries(list);
  type Entry = (typeof entries)[number];
  const name = (e: Entry) => (e[1].name ?? '').trim();
  /** Those without a name go last either way. */
  const byName =
    (dir = 1) =>
    (a: Entry, b: Entry) =>
      Number(!name(a)) - Number(!name(b)) ||
      dir * compareText(name(a), name(b));
  const last = (e: Entry) => e[1].lastTriggered ?? 0;
  const runs = (e: Entry) => e[1].triggerCount ?? 0;
  const rank = (e: Entry) =>
    ['automatic', 'manual', 'disabled'].indexOf(modeOf(e[1]));
  const orders: Partial<Record<Sort, (a: Entry, b: Entry) => number>> = {
    name_az: byName(),
    name_za: byName(-1),
    recent: (a, b) => last(b) - last(a) || byName()(a, b),
    runs: (a, b) => runs(b) - runs(a) || last(b) - last(a) || byName()(a, b),
    enabled: (a, b) => rank(a) - rank(b) || byName()(a, b),
    disabled: (a, b) => rank(b) - rank(a) || byName()(a, b),
  };
  const order = orders[sort];
  return order ? entries.sort(order) : entries;
}

// The form

const fresh = (a: Automation) => {
  const { schema } = get();
  return schema ? prepareAutomation(a, schema) : a;
};

/** `id` null: a new one, or a copy of `from`. */
export function openForm(id: string | null, from: Automation = {}) {
  set({ editing: id, draft: fresh(from), tab: 'add' });
  reloadLists();
}

export function closeForm() {
  set({ editing: null, draft: fresh({}), tab: 'automations' });
}

export const change = (c: Partial<Automation>) =>
  set(s => ({ draft: { ...s.draft, ...c } }));

export const changeMode = (mode: RunMode) =>
  change({
    disabled: mode !== 'automatic',
    manualOnly: mode === 'manual' ? true : undefined,
  });

export const canSave = ({ draft, schema }: AutomationsState) =>
  !!schema &&
  !automationWrong(draft, schema) &&
  !clipWrong(draft.actions) &&
  !clipWrong(draft.elseActions);

export async function save() {
  const { busy, editing, draft } = get();
  if (busy || !canSave(get())) return;
  set({ busy: true });
  try {
    const name = draft.name?.trim();
    await saveAutomation(
      editing,
      forCar({ ...draft, name: name || undefined }),
    );
    await loadAutomations();
    closeForm();
    showToast(tr('toast.saved'), 'success');
  } catch (e) {
    failedToast(e, 'errors.save_failed');
  } finally {
    set({ busy: false });
  }
}

/** Lock, unlock, flash and find-my-car go through BYD Cloud. */
export async function checkCloud() {
  try {
    set({ noCloud: !(await cloudConfigured()) });
  } catch {
    set({ noCloud: false });
  }
}

// One automation

/** True when it started. */
async function run(
  start: () => Promise<{ success: boolean; error?: string }>,
  started: string,
): Promise<boolean> {
  const r = await start().catch(() => null);
  if (r?.success) showToast(say(started), 'success');
  else showToast(r?.error || tr('errors.generic'), 'error');
  return !!r?.success;
}
export async function runOne(id: string): Promise<boolean> {
  const ok = await run(() => runAutomation(id), 'toast_triggered');
  if (ok) followRun(id);
  return ok;
}

/** The car answers before the actions are done: its card shows how it ended. */
async function followRun(id: string) {
  for (const ms of [2000, 5000, 12000]) {
    await new Promise<void>(done => setTimeout(done, ms));
    await loadAutomations();
    const { status } = get().runs[id]?.lastRun ?? {};
    if (status !== 'running' && status !== 'deferred') return;
  }
}

export const runGroup = (id: string) =>
  run(() => runActionGroup(id), 'toast_group_ran');

export async function setMode(id: string, mode: RunMode) {
  const before = get().automations?.[id];
  const show = (a: Automation) =>
    set(s => ({ automations: { ...s.automations, [id]: a } }));
  if (!before) return;
  show({
    ...before,
    disabled: mode !== 'automatic',
    manualOnly: mode === 'manual',
  });
  const { success } = await setRunMode(id, mode).catch(() => ({
    success: false,
  }));
  if (success) await loadAutomations();
  else show(before);
  showToast(
    tr(success ? 'toast.saved' : 'errors.save_failed'),
    success ? 'success' : 'error',
  );
}

async function askDelete(
  message: string,
  remove: () => Promise<{ success: boolean; error?: string }>,
  reload: () => Promise<void>,
) {
  const sure = await confirm({
    title: tr('confirm.delete'),
    message,
    confirmLabel: tr('common.delete'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!sure) return;
  try {
    const { success, error } = await remove();
    if (!success) throw new Error(error);
    await reload();
    showToast(tr('toast.deleted'), 'success');
  } catch (e) {
    failedToast(e, 'errors.delete_failed');
  }
}

export const removeAutomation = (id: string) =>
  askDelete(
    say('confirm_delete_body'),
    () => deleteAutomation(id),
    loadAutomations,
  );

// Action groups

function prepareGroup(g: GroupDraft): GroupDraft {
  const actions = optionsOf(get().schema, 'actions');
  return { ...g, actions: g.actions.map(a => prepare(a, actions)) };
}

export function openGroup(g: GroupDraft = { name: '', actions: [] }) {
  set({ groupDraft: prepareGroup(g) });
  reloadLists();
}
export const closeGroup = () => set({ groupDraft: null });
export const changeGroup = (c: Partial<GroupDraft>) =>
  set(s => ({ groupDraft: s.groupDraft && { ...s.groupDraft, ...c } }));

export const canSaveGroup = ({ groupDraft: g, schema }: AutomationsState) =>
  !!g &&
  !!g.name.trim() &&
  g.actions.length > 0 &&
  !actionsWrong(g.actions, schema) &&
  !clipWrong(g.actions);

export async function saveGroup() {
  const { busy, groupDraft: g } = get();
  if (!g || busy || !canSaveGroup(get())) return;
  set({ busy: true });
  try {
    await saveActionGroup(g.id, {
      name: g.name.trim(),
      actions: forCar(g.actions),
    });
    await loadGroups();
    closeGroup();
    showToast(tr('toast.saved'), 'success');
  } catch (e) {
    failedToast(e, 'errors.save_failed');
  } finally {
    set({ busy: false });
  }
}

export const removeGroup = (g: ActionGroup) =>
  askDelete(
    tr('automation.confirm_delete_group_body', { name: g.name }),
    () => deleteActionGroup(g.id),
    loadGroups,
  );

// Backups

const BACKUPS = {
  automations: {
    texts: 'backup',
    file: 'overdrive-automations.json',
    reload: loadAutomations,
  },
  groups: {
    texts: 'groups_backup',
    file: 'overdrive-action-groups.json',
    reload: loadGroups,
  },
};

export async function exportAll(of: BackupOf) {
  const { texts, file } = BACKUPS[of];
  try {
    saveText(file, await exportBackup(of));
    showToast(say(`${texts}_exported`), 'success');
  } catch {
    showToast(say(`${texts}_export_failed`), 'error');
  }
}

export async function importAll(of: BackupOf) {
  const { texts, reload } = BACKUPS[of];
  const file = await pickFile('application/json,.json');
  if (!file) return;
  let backup: object;
  try {
    backup = JSON.parse(
      await (file as Blob & { text(): Promise<string> }).text(),
    );
  } catch {
    showToast(say(`${texts}_import_invalid`), 'error');
    return;
  }
  try {
    const { success, imported = 0, error } = await importBackup(of, backup);
    if (!success) throw new Error(error);
    await reload();
    showToast(
      tr(`automation.${texts}_imported`, { count: imported, 0: imported }),
      'success',
    );
  } catch (e) {
    failedToast(e, `automation.${texts}_import_failed`);
  }
}

// Settings

export async function allowShell(on: boolean) {
  const { settings } = get();
  if (!settings) return;
  set({ settings: { ...settings, allowShell: on } });
  const { success, error } = await setAllowShell(on).catch(() => ({
    success: false,
    error: undefined,
  }));
  if (success) return;
  set(s => ({ settings: s.settings && { ...s.settings, allowShell: !on } }));
  showToast(error || say('settings_save_failed'), 'error');
}

/** Turning one off is asked about first. */
export async function switchGuard(guard: Guard, on: boolean) {
  if (get().busy) return;
  const sure =
    on ||
    (await confirm({
      title: tr('common.warning'),
      message: say('safety_disable_confirm'),
      confirmLabel: tr('common.disable'),
      cancelLabel: tr('common.cancel'),
      danger: true,
    }));
  if (!sure) return;
  set({ busy: true });
  try {
    const guards = await setGuard(guard, on);
    set(s => ({ settings: s.settings && { ...s.settings, guards } }));
  } catch {
    await loadSettings();
    showToast(say('settings_save_failed'), 'error');
  } finally {
    set({ busy: false });
  }
}
