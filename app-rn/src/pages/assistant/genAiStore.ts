// Shared: the Assistant's settings on the car: provider, insights, local routines and evidence packs. Each reply of
// the car fills the forms anew.
import { create } from 'zustand';
import i18next from 'i18next';
import {
  genAi,
  type EvidencePack,
  type GenAiStatus,
  type InsightMode,
  type InsightSettings,
  type Provider,
  type Routine,
  type RoutineReply,
} from '@api/endpoints/genAi';
import { showToast } from '@platform/toast';
import { confirm } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { askedToSignIn } from '@auth/signInGate';
import { gt, reasonOf } from './assistantText';
import { DEFAULT_URLS, TEXT_MODELS } from './provider/providerModels';

export type AssistantTab = 'assistant' | 'briefing' | 'provider' | 'privacy';

interface ProviderForm {
  enabled: boolean;
  provider: Provider;
  baseUrl: string;
  model: string;
  realtimeModel: string;
  maxTokens: string;
  key: string;
  /** Another provider was chosen: it needs its own key. */
  switched: boolean;
}

interface InsightForm extends InsightSettings {
  nowMode: InsightMode;
  nowPrompt: string;
  nowNotify: boolean;
}

interface GenAiState {
  status: GenAiStatus | null;
  /** Why the status could not be read. */
  error: string | null;
  form: ProviderForm;
  insight: InsightForm;
  saving: boolean;
  testing: boolean;
  insightBusy: boolean;
  /** null: not read yet. */
  routines: RoutineReply | null;
  routinesError: string | null;
  learnRoutines: boolean;
  routinesBusy: 'save' | 'reset' | 'decide' | null;
  packs: EvidencePack[];
  packsError: string | null;
}

export const useGenAi = create<GenAiState>(() => ({
  status: null,
  error: null,
  form: {
    enabled: false,
    provider: 'openai',
    baseUrl: '',
    model: '',
    realtimeModel: '',
    maxTokens: '1200',
    key: '',
    switched: false,
  },
  insight: {
    insightSchedule: 'off',
    insightHour: 20,
    insightMinute: 0,
    insightDay: 7,
    insightMode: 'overview',
    insightDashboard: false,
    insightNotifications: false,
    nowMode: 'overview',
    nowPrompt: '',
    nowNotify: false,
  },
  saving: false,
  testing: false,
  insightBusy: false,
  routines: null,
  routinesError: null,
  learnRoutines: false,
  routinesBusy: null,
  packs: [],
  packsError: null,
}));

const { getState: get, setState: set } = useGenAi;

/** Set by the chat, which stops when its provider changes or goes. */
let stopTalking = () => {};
export const onProviderChange = (stop: () => void) => {
  stopTalking = stop;
};

export const editForm = (patch: Partial<ProviderForm>) =>
  set(s => ({ form: { ...s.form, ...patch } }));
export const editInsight = (patch: Partial<InsightForm>) =>
  set(s => ({ insight: { ...s.insight, ...patch } }));

function show(status: GenAiStatus) {
  const provider = status.provider || 'openai';
  set(s => ({
    status,
    error: null,
    learnRoutines: !!status.routineLearningEnabled,
    form: {
      enabled: status.enabled,
      provider,
      baseUrl: status.baseUrl || DEFAULT_URLS[provider],
      model: status.model || TEXT_MODELS[provider][0] || '',
      realtimeModel: status.realtimeModel || '',
      maxTokens: String(status.maxOutputTokens || 1200),
      key: '',
      switched: false,
    },
    insight: {
      ...s.insight,
      insightSchedule: status.insightSchedule || 'off',
      insightHour: status.insightHour ?? 20,
      insightMinute: status.insightMinute ?? 0,
      insightDay: status.insightDay || 7,
      insightMode: status.insightMode || 'overview',
      insightDashboard: !!status.insightDashboard,
      insightNotifications: !!status.insightNotifications,
      nowMode: status.insightMode || 'overview',
    },
  }));
}

// A later read or save wins over an earlier one that answers late.
let turn = 0;

/** After an answer only the status is wanted: what is being typed in the forms stays. */
export async function loadStatus(keepForms = false): Promise<void> {
  const mine = ++turn;
  try {
    const status = await genAi.status();
    if (mine !== turn) return;
    if (keepForms && get().status) set({ status, error: null });
    else show(status);
  } catch (e) {
    if (mine !== turn || askedToSignIn(e)) return;
    set({ error: reasonOf(e) });
  }
}

async function save(
  call: () => Promise<GenAiStatus>,
  done: string,
): Promise<boolean> {
  if (get().saving) return false;
  const mine = ++turn;
  set({ saving: true });
  try {
    const status = await call();
    if (mine === turn) show(status);
    showToast(gt(done), 'success');
    return true;
  } catch (e) {
    if (!askedToSignIn(e)) showToast(reasonOf(e), 'error');
    return false;
  } finally {
    set({ saving: false });
  }
}

/** On is only kept once saved; off is a kill switch and goes at once. */
export async function switchEnabled(on: boolean) {
  editForm({ enabled: on });
  if (on || !get().status?.enabled) return;
  stopTalking();
  if (!(await save(() => genAi.save({ enabled: false }), 'disabled_toast')))
    loadStatus();
}

export function pickProvider(provider: Provider) {
  editForm({
    provider,
    baseUrl: DEFAULT_URLS[provider],
    model: TEXT_MODELS[provider][0] ?? '',
    realtimeModel: '',
    key: '',
    switched: provider !== get().status?.provider,
  });
}

export async function saveProvider() {
  const { form, status } = get();
  stopTalking();
  const ok = await save(
    () =>
      genAi.save({
        enabled: form.enabled,
        provider: form.provider,
        baseUrl: form.baseUrl.trim(),
        model: form.model.trim(),
        realtimeModel: form.realtimeModel.trim(),
        maxOutputTokens: Number(form.maxTokens) || 1200,
        ...(form.key.trim() && { apiKey: form.key.trim() }),
      }),
    'saved_toast',
  );
  if (!ok) editForm({ enabled: !!status?.enabled });
}

export async function testProvider() {
  if (get().testing) return;
  set({ testing: true });
  try {
    await genAi.test();
    showToast(gt('test_ok'), 'success');
    loadStatus(true);
  } catch (e) {
    if (!askedToSignIn(e)) showToast(reasonOf(e), 'error');
  } finally {
    set({ testing: false });
  }
}

/** True once GenAI is off and its key gone. */
export async function clearProvider(): Promise<boolean> {
  const sure = await confirm({
    title: gt('clear'),
    message: gt('confirm_clear'),
    confirmLabel: gt('clear'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!sure) return false;
  stopTalking();
  return save(genAi.clear, 'cleared_toast');
}

async function insightCall(run: () => Promise<unknown>, done: string) {
  if (get().insightBusy) return;
  set({ insightBusy: true });
  try {
    await run();
    showToast(gt(done), 'success');
  } catch (e) {
    if (!askedToSignIn(e)) showToast(reasonOf(e), 'error');
  } finally {
    set({ insightBusy: false });
  }
}

export const generateInsight = () =>
  insightCall(() => {
    const { nowMode, nowPrompt, nowNotify } = get().insight;
    return genAi.generateInsight({
      mode: nowMode,
      prompt: nowPrompt.trim(),
      language: i18next.language,
      notify: nowNotify,
    });
  }, 'insight_generated');

export const saveInsights = () =>
  insightCall(async () => {
    const i = get().insight;
    const mine = ++turn;
    const status = await genAi.saveInsights({
      insightSchedule: i.insightSchedule,
      insightHour: i.insightHour,
      insightMinute: i.insightMinute,
      insightDay: i.insightDay,
      insightMode: i.insightMode,
      insightDashboard: i.insightDashboard,
      insightNotifications: i.insightNotifications,
    });
    if (mine === turn) set({ status });
  }, 'insight_saved');

export async function loadRoutines() {
  try {
    set({ routines: await genAi.routines(), routinesError: null });
  } catch (e) {
    if (!askedToSignIn(e)) set({ routinesError: reasonOf(e) });
  }
}

async function routineCall(
  busy: 'save' | 'reset' | 'decide',
  run: () => Promise<RoutineReply>,
  done: string,
) {
  if (get().routinesBusy) return;
  set({ routinesBusy: busy });
  try {
    const reply = await run();
    showToast(reply.message || gt(done), 'success');
    await loadRoutines();
  } catch (e) {
    if (!askedToSignIn(e)) showToast(reasonOf(e), 'error');
  } finally {
    set({ routinesBusy: null });
  }
}

export const toggleLearnRoutines = (learnRoutines: boolean) =>
  set({ learnRoutines });

export const saveRoutineLearning = () => {
  const on = get().learnRoutines;
  return routineCall(
    'save',
    () => genAi.setRoutineLearning(on),
    on ? 'routine_enabled_toast' : 'routine_disabled_toast',
  );
};

export async function resetRoutines() {
  const sure = await confirm({
    title: gt('routine_reset_confirm_title'),
    message: gt('routine_reset_confirm_body'),
    confirmLabel: gt('routine_reset_confirm'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (sure) routineCall('reset', genAi.resetRoutines, 'routine_reset_toast');
}

export async function decideRoutine(
  id: Routine['id'],
  decision: 'save' | 'snooze' | 'dismiss',
) {
  if (decision === 'save') {
    const sure = await confirm({
      title: gt('routine_save_confirm_title'),
      message: gt('routine_save_confirm_body'),
      confirmLabel: gt('routine_save_review'),
      cancelLabel: tr('common.cancel'),
    });
    if (!sure) return;
  }
  routineCall(
    'decide',
    () => genAi.decideRoutine(id, decision),
    'routine_pref_saved',
  );
}

const PACK_ID = /^[a-f0-9-]{36}$/i;

export async function loadPacks() {
  try {
    const { packs = [] } = await genAi.packs();
    set({
      packs: packs.filter(p => PACK_ID.test(p.id ?? '')).slice(0, 5),
      packsError: null,
    });
  } catch (e) {
    if (!askedToSignIn(e)) set({ packsError: reasonOf(e) });
  }
}

export async function deletePack(id: string) {
  const sure = await confirm({
    title: gt('pack_delete_confirm_title'),
    message: gt('pack_delete_confirm_body'),
    confirmLabel: gt('pack_delete_confirm'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!sure) return;
  try {
    await genAi.deletePack(id);
    showToast(gt('pack_deleted'), 'success');
    loadPacks();
  } catch (e) {
    if (!askedToSignIn(e)) showToast(reasonOf(e), 'error');
  }
}
