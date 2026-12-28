// Shared: /api calls for Key Mapping: the bindings, the dashboard's quick controls, and what they can start.
import { apiGet, apiPost, apiRaw } from '@api/client';

/** What a press does. Which fields it has depends on kind. */
export interface KeyAction {
  kind: string;
  /** vehicle */
  action?: string;
  /** catalog */
  key?: string;
  sub?: string;
  payload?: string;
  /** api; also the target of automation and actionGroup */
  id?: string;
  method?: string;
  path?: string;
  body?: string;
  name?: string;
  /** radio */
  radio?: string;
  state?: string;
  /** openApp */
  package?: string;
  label?: string;
  split?: boolean;
  /** shell */
  cmd?: string;
  /** manualClip */
  beforeSeconds?: number;
  afterSeconds?: number;
  /** sequence */
  steps?: KeyAction[];
}

export type PressType = 'single' | 'double' | 'long';

export interface KeyBinding {
  keycode: number;
  pressType: PressType;
  enabled?: boolean;
  /** As it read when saved. */
  label?: string;
  action: KeyAction;
  /** Double presses only: the button's own single click doesn't run first. */
  blockNativeSingle?: boolean;
}

export interface KeymapConfig {
  enabled: boolean;
  allowAdvanced: boolean;
  doubleTapWindowMs: number;
  bindings: KeyBinding[];
}

export interface KeymapReply extends Partial<KeymapConfig> {
  success?: boolean;
  error?: string;
  warning?: string;
  /** The accessibility service is switched on. */
  a11yEnabled?: boolean;
  /** It is running: keys arrive. An older car leaves it out. */
  a11yBound?: boolean;
  /** Left out until the car knows. */
  fuelCapableHybrid?: boolean;
  /** Instant replay needs the camera service restarted. */
  restartRequired?: boolean;
}

export async function getKeymap(): Promise<KeymapReply> {
  const r = await apiGet<KeymapReply>('/api/keymap/config');
  // An error reply is not the car's list.
  if (r?.success !== true) throw new Error(r?.error ?? '');
  return r;
}

/** The whole config each time; the reply also comes back when it is refused. */
export const saveKeymap = async (c: KeymapConfig): Promise<KeymapReply> =>
  (await apiRaw<KeymapReply>('/api/keymap/config', { method: 'POST', body: c }))
    .data ?? {};

export interface QuickControl {
  id: string;
  label: string;
  icon?: string;
  action: KeyAction;
}

interface QuickControlsReply {
  success?: boolean;
  error?: string;
  buttons?: QuickControl[];
}

export async function getQuickControls(): Promise<QuickControl[]> {
  const r = await apiGet<QuickControlsReply>('/api/quick-controls');
  if (!r?.success) throw new Error(r?.error ?? '');
  return r.buttons ?? [];
}

/** Resolves the list as the car stored it; rejects with the car's text, or none. */
export async function saveQuickControls(
  buttons: QuickControl[],
): Promise<QuickControl[]> {
  const { data } = await apiRaw<QuickControlsReply>('/api/quick-controls', {
    method: 'POST',
    body: { buttons },
  });
  if (!data?.success) throw new Error(data?.error ?? '');
  return data.buttons ?? buttons;
}

export type ListKind = 'audio' | 'automation' | 'actionGroup' | 'apps';
export interface ListItem {
  value: string;
  label: string;
}

type Named = { id?: string; name?: string }[];
const named = (list: unknown): ListItem[] =>
  Array.isArray(list)
    ? (list as Named).flatMap(x =>
        x?.id ? [{ value: x.id, label: x.name || x.id }] : [],
      )
    : [];

export async function getList(kind: ListKind): Promise<ListItem[]> {
  switch (kind) {
    case 'audio': {
      const r = await apiGet<{ sounds?: { name: string }[] }>(
        '/api/audio/library',
      );
      return (r?.sounds ?? []).map(s => ({ value: s.name, label: s.name }));
    }
    case 'apps': {
      const r = await apiGet<{ apps?: { package?: string; label?: string }[] }>(
        '/api/apps/list',
      );
      return (r?.apps ?? []).flatMap(a =>
        a?.package ? [{ value: a.package, label: a.label || a.package }] : [],
      );
    }
    case 'automation':
      return named(await apiGet('/api/automations/picker'));
    case 'actionGroup':
      return named(await apiGet('/api/action-groups/list'));
  }
}

export const CLUSTER_SIZES = [31, 30, 29];

/** The instrument cluster's size, shared with the map and the blind-spot view. */
export async function getClusterSize(): Promise<number> {
  const r = await apiGet<{
    success?: boolean;
    config?: { blindspot?: { clusterSizeProfile?: number | string } };
  }>('/api/settings/unified');
  if (r?.success === false || !r?.config) throw new Error();
  const size = Number(r.config.blindspot?.clusterSizeProfile);
  return CLUSTER_SIZES.includes(size) ? size : 31;
}

export async function saveClusterSize(size: number): Promise<void> {
  const r = await apiPost<{ success?: boolean }>('/api/settings/unified', {
    section: 'blindspot',
    data: { clusterSizeProfile: size },
  });
  if (!r?.success) throw new Error();
}
