// Shared: /api calls for automations and action groups.
import { apiChange, apiGet, apiRaw } from '@api/client';
import { within } from '@api/within';

const API = '/api/automations';
const GROUPS = '/api/action-groups';
const at = (path: string, id: string) => `${path}/${encodeURIComponent(id)}`;

/** A field's value. Numbers are kept as typed while they aren't valid. */
export type Value = string | number | boolean | null | undefined;

/** One field, as the car describes it. */
export interface FieldSpec {
  id: string;
  label: string;
  type: string;
  /** swatch: an accent's colour. */
  options?: { id: string; label: string; swatch?: string }[];
  min?: number;
  max?: number;
  maxLength?: number;
  warning?: string;
  colourCodes?: string[];
  /** What those colours are called (an accent). */
  coloursLabel?: string;
  /** A saved position: any of them will do too. */
  any?: boolean;
  /** A variable or a signal may stand in for the value. */
  dynamic?: boolean;
  /** Holds which signal to read. */
  signalAddress?: boolean;
  /** Only the listed options will do (set here, not by the car). */
  strict?: boolean;
  /** Text that can't be left empty (set here too). */
  required?: boolean;
}

/** A trigger, condition or action one can pick. */
export interface StepOption {
  id: string;
  label: string;
  category?: string;
  description?: string;
  mqtt?: string;
  variables?: FieldSpec[];
  comparator?: FieldSpec;
  value?: FieldSpec;
  hasChildActions?: boolean;
  hasElseActions?: boolean;
  /** It can read a variable, by this name. */
  nameField?: FieldSpec;
}

export type SectionId =
  | 'triggers'
  | 'conditions'
  | 'delay'
  | 'actions'
  | 'elseActions';

export interface Section
  extends Omit<FieldSpec, 'id' | 'options' | 'type' | 'required'> {
  id: SectionId;
  type?: string;
  description?: string;
  options?: StepOption[];
  required?: number;
  groups?: boolean;
  logic?: {
    field: 'conditionLogic';
    default?: string;
    options?: { value: string; label: string }[];
  };
  maxActionDepth?: number;
}

/** A chosen trigger, condition or action. */
export interface Step {
  type?: string;
  variables?: Record<string, Value>;
  comparator?: Value;
  value?: Value;
  childActions?: Step[];
  elseActions?: Step[];
}

export interface ConditionGroup {
  logic?: string;
  conditions?: Step[];
  /** Groups inside the group: kept, though nothing here edits them. */
  groups?: ConditionGroup[];
}

export interface Automation {
  name?: string;
  disabled?: boolean;
  manualOnly?: boolean;
  triggers?: Step[];
  conditions?: Step[];
  conditionLogic?: string;
  conditionGroups?: ConditionGroup[];
  delay?: Value;
  actions?: Step[];
  elseActions?: Step[];
  triggerCount?: number;
  lastTriggered?: number;
}

/** One run of an automation, or a trigger that didn't run it (several alike are one). */
export interface RunEntry {
  /** It ran its actions. */
  run?: boolean;
  status: string;
  at: number;
  lastAt?: number;
  count?: number;
  durationMs?: number;
  source?: string;
  trigger?: string;
  branch?: string;
  message?: string;
  reason?: string;
  failedAction?: string;
  steps?: RunStep[];
  moreSteps?: number;
}

export interface RunStep {
  type?: string;
  status?: string;
  message?: string;
  reason?: string;
  failedAction?: string;
}

/** The last time it ran, and what a trigger since then came to. */
export interface LastRun {
  lastRun?: RunEntry | null;
  lastCheck?: RunEntry | null;
}

export type RunMode = 'automatic' | 'manual' | 'disabled';

export interface ActionGroup {
  id: string;
  name: string;
  actions: Step[];
}

export const GUARDS = [
  'doorLocks',
  'hornLights',
  'trunk',
  'mirrorFold',
  'positioning',
  'headlightOff',
  'displayBrightness',
  'displayPower',
  'screenMedia',
  'clusterAppWindow',
] as const;
export type Guard = (typeof GUARDS)[number];
type Guards = Record<Guard, boolean>;

export interface AutomationSettings {
  allowShell: boolean;
  guards: Guards;
}

type SettingsReply = {
  success?: boolean;
  allowShell?: boolean;
  drivingSafety?: Partial<Guards>;
};

function guardsOf(reply: SettingsReply | null): Guards {
  const guards = reply?.drivingSafety;
  if (!guards || GUARDS.some(g => typeof guards[g] !== 'boolean'))
    throw new Error('A driving guard is missing');
  return guards as Guards;
}

/** Rejects unless the state of every guard is known. */
export async function getAutomationSettings(): Promise<AutomationSettings> {
  const { ok, data } = await within(10000, signal =>
    apiRaw<SettingsReply>(`${API}/settings`, { signal }),
  );
  if (!ok || data?.success !== true) throw new Error('No settings');
  return { allowShell: !!data.allowShell, guards: guardsOf(data) };
}

export const setAllowShell = (allowShell: boolean) =>
  apiChange('POST', `${API}/settings`, { allowShell });

/** Resolves every guard as the car stored it. */
export async function setGuard(guard: Guard, on: boolean): Promise<Guards> {
  const reply = await apiChange<SettingsReply>('POST', `${API}/settings`, {
    drivingSafety: { [guard]: on },
  });
  if (!reply.success) throw new Error(reply.error);
  return guardsOf(reply);
}

type ById<T> = Record<string, T>;

async function byId<T>(path: string): Promise<ById<T>> {
  const reply = await apiGet<ById<T> & { success?: boolean }>(path);
  if (!reply || reply.success === false) throw new Error(path);
  return reply;
}

export const getAutomations = () => byId<Automation & LastRun>(`${API}/list`);

export async function getRuns(id: string): Promise<RunEntry[]> {
  const reply = await apiGet<{ success?: boolean; entries?: RunEntry[] }>(
    `${at(`${API}/history`, id)}?limit=20`,
  );
  if (!reply?.success || !reply.entries) throw new Error('No history');
  return reply.entries;
}

export async function getSchema(lang: string): Promise<Section[]> {
  const reply = await apiGet<Section[]>(
    `${API}/schema?lang=${encodeURIComponent(lang)}`,
  );
  if (!Array.isArray(reply)) throw new Error('No schema');
  return reply;
}

/** Every signal's value now, by its address. */
export async function getSignals(): Promise<ById<Value>> {
  const reply = await apiGet<{ success?: boolean; state?: ById<Value> }>(
    `${API}/state`,
  );
  if (!reply?.success || !reply.state) throw new Error('No signals');
  return reply.state;
}

/** Rejects with the car's words, or none. */
async function save(method: 'POST' | 'PUT', path: string, body: unknown) {
  const { ok, data, text } = await apiRaw<{
    success?: boolean;
    error?: string;
    message?: string;
  }>(path, { method, body });
  if (ok && data?.success !== false) return;
  throw new Error(data ? data.error || data.message || '' : text.trim());
}

export const saveAutomation = (id: string | null, automation: Automation) =>
  id === null
    ? save('POST', `${API}/automation`, automation)
    : save('PUT', at(`${API}/automation`, id), automation);

export const deleteAutomation = (id: string) =>
  apiChange('DELETE', at(`${API}/automation`, id));
export const runAutomation = (id: string) =>
  apiChange('POST', at(`${API}/test`, id));
export const setRunMode = (id: string, mode: RunMode) =>
  apiChange('POST', at(`${API}/mode`, id), { mode });

/** The automations another one can switch; not itself. */
export async function getAutomationNames(
  self: string | null,
): Promise<{ id: string; name: string }[]> {
  const reply = await apiGet<{ id: string; name: string }[]>(
    `${API}/picker${self === null ? '' : `?self=${encodeURIComponent(self)}`}`,
  );
  return Array.isArray(reply) ? reply : [];
}

export async function getActionGroups(): Promise<ActionGroup[]> {
  const groups = await byId<Partial<ActionGroup>>(GROUPS);
  return Object.entries(groups).map(([id, g]) => ({
    id,
    name: g?.name || id,
    actions: g?.actions ?? [],
  }));
}

export const saveActionGroup = (
  id: string | undefined,
  group: { name: string; actions: Step[] },
) =>
  id === undefined
    ? save('POST', GROUPS, group)
    : save('PUT', at(GROUPS, id), group);
export const deleteActionGroup = (id: string) =>
  apiChange('DELETE', at(GROUPS, id));
export const runActionGroup = (id: string) =>
  apiChange('POST', `${at(GROUPS, id)}/run`);

/** A backup, as text. */
export type BackupOf = 'automations' | 'groups';
const backupPath = (of: BackupOf) => (of === 'groups' ? GROUPS : API);

export async function exportBackup(of: BackupOf): Promise<string> {
  const { ok, text } = await apiRaw(`${backupPath(of)}/export`);
  if (!ok) throw new Error('No backup');
  return text;
}

export const importBackup = (of: BackupOf, backup: object) =>
  apiChange<{ imported: number }>('POST', `${backupPath(of)}/import`, backup);

/** Whether BYD Cloud is set up. */
export async function cloudConfigured(): Promise<boolean> {
  const reply = await apiGet<{ configured?: boolean }>(
    '/api/vehicle/cloud-status',
  );
  return !!reply?.configured;
}
