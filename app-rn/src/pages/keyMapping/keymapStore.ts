// Shared: Key Mapping's data and form. A save sends the whole list, so nothing can be changed before the car's
// own list arrived, or while another save is on its way.
import { create } from 'zustand';
import {
  getKeymap,
  getList,
  getQuickControls,
  saveKeymap,
  saveQuickControls,
  type KeyAction,
  type KeyBinding,
  type KeymapConfig,
  type KeymapReply,
  type ListKind,
  type QuickControl,
} from '@api/endpoints/keymap';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { describe, km, type Lists } from './actionText';
import { savedTab } from '@hooks/savedTab';
import {
  actionOf,
  aloneReason,
  codeOf,
  EMPTY_ACTION,
  EMPTY_FORM,
  formOf,
  wholeAction,
  type ActionForm,
  type KeyForm,
} from './keyForm';

interface KeymapState {
  page: 'loading' | 'ready' | 'error';
  config: KeymapConfig;
  a11yEnabled: boolean;
  a11yBound?: boolean;
  dilink5: boolean;
  exclusive: {
    active: boolean;
    supported: boolean;
    model: string;
    /** Tried on this model, or the owner said yes. */
    known: boolean;
  };
  /** undefined: not known yet. */
  hybrid?: boolean;
  restartRequired: boolean;
  saving: boolean;
  tab: 'bindings' | 'add';
  form: KeyForm;
  lists: Lists;
  /** null: not read. */
  quick: QuickControl[] | null;
  quickFailed: boolean;
  quickSaving: boolean;
}

export const useKeymap = create<KeymapState>(() => ({
  page: 'loading',
  config: {
    enabled: false,
    allowAdvanced: false,
    exclusiveCapture: false,
    doubleTapWindowMs: 450,
    bindings: [],
  },
  a11yEnabled: false,
  dilink5: false,
  exclusive: { active: false, supported: true, model: '', known: false },
  restartRequired: false,
  saving: false,
  tab: savedTab('key-mapping', ['bindings', 'add']),
  form: EMPTY_FORM,
  lists: {},
  quick: null,
  quickFailed: false,
  quickSaving: false,
}));
const { getState: get, setState: set } = useKeymap;

const oops = (key: string) => showToast(km(key), 'error');
const textOf = (e: unknown, key: string) =>
  (e instanceof Error && e.message) || km(key);

// ---- Reading ----

/** Whether keys arrive: running, or on a car that doesn't say, switched on. */
export const keysArrive = (s: KeymapState) => s.a11yBound ?? s.a11yEnabled;

const service = (r: KeymapReply): Partial<KeymapState> => ({
  ...(r.a11yEnabled !== undefined && { a11yEnabled: r.a11yEnabled }),
  ...(typeof r.a11yBound === 'boolean' && { a11yBound: r.a11yBound }),
  ...(typeof r.dilink5 === 'boolean' && { dilink5: r.dilink5 }),
});

export async function loadKeymap() {
  loadQuick();
  loadList('automation');
  try {
    const r = await getKeymap();
    if (get().saving) return;
    set({
      ...service(r),
      page: 'ready',
      config: {
        enabled: !!r.enabled,
        allowAdvanced: !!r.allowAdvanced,
        exclusiveCapture: !!r.exclusiveCapture,
        doubleTapWindowMs: r.doubleTapWindowMs ?? 450,
        bindings: r.bindings ?? [],
      },
      exclusive: {
        active: !!r.exclusiveCaptureActive,
        supported: r.exclusiveSupported !== false,
        model: r.modelId ?? '',
        known: !!r.modelConfirmed || !!r.modelAcknowledged,
      },
      hybrid: r.fuelCapableHybrid,
      restartRequired: !!r.restartRequired,
    });
  } catch {
    if (get().page === 'ready') oops('load_failed');
    else set({ page: 'error' });
  }
}

/** Only the service: the list on screen may hold a change the car doesn't have yet. */
export const refreshService = () =>
  getKeymap().then(
    r => set(service(r)),
    () => undefined,
  );

function loadQuick(): Promise<void> {
  return getQuickControls().then(
    quick => {
      if (!get().quickSaving) set({ quick, quickFailed: false });
    },
    () => set({ quickFailed: true }),
  );
}

export function loadList(kind: ListKind): Promise<void> {
  const put = (items: Lists[ListKind]) =>
    set(s => ({ lists: { ...s.lists, [kind]: items } }));
  return getList(kind).then(put, () => {
    if (!get().lists[kind]) put([]);
  });
}

// ---- Saving ----

/** Shows the change at once and takes it back when the car refuses. */
export async function saveConfig(
  change: Partial<KeymapConfig>,
  ack = false,
): Promise<boolean> {
  const { saving, config: before, page } = get();
  if (saving || page !== 'ready') return false;
  const config = { ...before, ...change };
  set({ saving: true, config });
  try {
    const r = await saveKeymap(config, ack);
    set(service(r));
    // The car says what it kept: it can refuse one of these on its own.
    const kept = {
      ...(typeof r.allowAdvanced === 'boolean' && {
        allowAdvanced: r.allowAdvanced,
      }),
      ...(typeof r.exclusiveCapture === 'boolean' && {
        exclusiveCapture: r.exclusiveCapture,
      }),
    };
    if (r.modelAcknowledged)
      set(s => ({ exclusive: { ...s.exclusive, known: true } }));
    if (!r.success) {
      set({
        config: {
          ...before,
          ...kept,
          ...(typeof r.enabled === 'boolean' && { enabled: r.enabled }),
        },
      });
      showToast(r.error || km('save_failed'), 'error');
      return false;
    }
    set({
      config: { ...config, ...kept },
      restartRequired: !!r.restartRequired,
    });
    if (r.warning) showToast(r.warning, 'error');
    return true;
  } catch {
    set({ config: before });
    oops('save_failed');
    return false;
  } finally {
    set({ saving: false });
  }
}

/** On a car it wasn't tried on, asked about once. */
export async function takeKeys(on: boolean) {
  const { model, known } = get().exclusive;
  const ask = on && !known;
  if (
    ask &&
    !(await confirm({
      title: km('exclusive_capture'),
      message: km('exclusive_unconfirmed', {
        0: model || km('exclusive_no_model'),
      }),
      confirmLabel: tr('common.enable'),
      cancelLabel: tr('common.cancel'),
    }))
  )
    return;
  await saveConfig({ exclusiveCapture: on }, ask);
}

export const toggleBinding = (b: KeyBinding, enabled: boolean) =>
  saveConfig({
    bindings: get().config.bindings.map(x => (x === b ? { ...b, enabled } : x)),
  });

export async function removeBinding(b: KeyBinding) {
  const ok = await confirm({
    title: km('delete'),
    message: km('confirm_delete'),
    confirmLabel: km('delete'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!ok) return;
  const bindings = get().config.bindings.filter(x => x !== b);
  if (await saveConfig({ bindings })) showToast(km('deleted'), 'success');
}

// ---- The form ----

export const editForm = (change: (f: KeyForm) => KeyForm) =>
  set(s => ({ form: change(s.form) }));

export const editAction = (change: Partial<ActionForm>) =>
  editForm(f => ({ ...f, ...change, touched: true }));

/** A fresh form, also when a binding was being edited. */
export function openTab(tab: KeymapState['tab']) {
  set(s => ({
    tab,
    ...(tab === 'add' && s.form.editing && { form: EMPTY_FORM }),
  }));
}

export function editBinding(b: KeyBinding) {
  set({ form: formOf(b), tab: 'add' });
  showToast(km('editing'), 'info');
}

/** The chosen action; says what is missing when there is none. */
function chosen(whole: boolean): KeyAction | null {
  const { form, lists, config } = get();
  const a = (whole ? wholeAction : actionOf)(form, lists, config.allowAdvanced);
  if (typeof a !== 'string') return a;
  oops(a);
  return null;
}

export function addStep() {
  const a = chosen(false);
  if (!a) return;
  const alone = aloneReason(a);
  if (alone) return showToast(km(alone), 'warn');
  editForm(f => ({
    ...f,
    ...EMPTY_ACTION,
    steps: [...f.steps, a],
    touched: false,
  }));
}

export async function saveBinding() {
  const { form, config, lists } = get();
  const keycode = codeOf(form);
  if (keycode <= 0) return oops('need_keycode');
  const action = chosen(true);
  if (!action) return;
  const { press: pressType, editing } = form;
  const is = (b: KeyBinding, k: { keycode: number; pressType: string }) =>
    b.keycode === k.keycode && b.pressType === k.pressType;
  const target = { keycode, pressType };
  const edited = editing && config.bindings.find(b => is(b, editing));
  const slot = edited || config.bindings.find(b => is(b, target));
  const binding: KeyBinding = {
    ...target,
    enabled: edited ? edited.enabled !== false : true,
    label:
      action.kind === 'sequence'
        ? km('sequence_of', { n: action.steps?.length })
        : describe(action, lists),
    action,
    ...(form.blockNative && { blockNativeSingle: true }),
  };
  // One binding per button and press: two would both run.
  const bindings = config.bindings
    .filter(b => b === slot || !is(b, target))
    .map(b => (b === slot ? binding : b));
  if (!slot) bindings.push(binding);
  if (!(await saveConfig({ bindings }))) return;
  showToast(km(slot ? 'updated' : 'added'), 'success');
  set({ form: EMPTY_FORM, tab: 'bindings' });
}

// ---- Dashboard buttons ----

/** False, with the reason shown, while the list can't be changed. */
function quickFree(): boolean {
  const s = get();
  if (s.quickSaving) showToast(km('qc_saving'), 'info');
  else if (!s.quick) oops('qc_not_loaded');
  else return true;
  return false;
}

async function putQuick(buttons: QuickControl[]): Promise<boolean> {
  set({ quickSaving: true });
  try {
    set({ quick: await saveQuickControls(buttons) });
    showToast(km('qc_saved'), 'success');
    return true;
  } catch (e) {
    showToast(textOf(e, 'qc_save_failed'), 'error');
    return false;
  } finally {
    set({ quickSaving: false });
  }
}

/** With an id it replaces that button in its place. */
export async function saveQuick(
  label: string,
  action: KeyAction,
  id?: string,
): Promise<boolean> {
  if (!quickFree()) return false;
  const quick = get().quick ?? [];
  if (!id)
    return putQuick([
      ...quick,
      {
        id: `qc${Date.now()}${Math.floor(Math.random() * 1000)}`,
        label,
        action,
      },
    ]);
  if (!quick.some(q => q.id === id)) {
    oops('climate_preset_edit_missing');
    return false;
  }
  return putQuick(quick.map(q => (q.id === id ? { ...q, label, action } : q)));
}

export async function saveFormAsQuick(label: string): Promise<boolean> {
  if (!quickFree()) return false;
  if (!label.trim()) {
    oops('qc_need_label');
    return false;
  }
  const action = chosen(true);
  if (!action) return false;
  const alone = aloneReason(action);
  if (alone) {
    showToast(km(alone), 'warn');
    return false;
  }
  if (!(await saveQuick(label.trim(), action))) return false;
  set({ form: EMPTY_FORM });
  return true;
}

export async function removeQuick(id: string) {
  if (!quickFree()) return;
  const ok = await confirm({
    title: km('qc_delete'),
    message: km('qc_confirm_delete'),
    confirmLabel: km('qc_delete'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (ok && quickFree()) putQuick((get().quick ?? []).filter(q => q.id !== id));
}
