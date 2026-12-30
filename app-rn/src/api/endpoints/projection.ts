// Shared: the driver cluster: casting an app, its window, layouts, app density and navigation guidance.
import { apiChange, apiRaw } from '@api/client';
import type { Window } from '@lib/windowGeometry';
import { within } from '@api/within';

const API = '/api/vehicle/cluster-';

/** The reply, or null when there is none or it says it failed. */
async function read<T extends { success?: boolean }>(
  path: string,
): Promise<T | null> {
  try {
    const { ok, data } = await within(8000, signal =>
      apiRaw<T>(path, { signal }),
    );
    return ok && data?.success === true ? data : null;
  } catch {
    return null;
  }
}

/** The reply with success, false also when the car could not be reached. */
async function change<T extends object = object>(
  path: string,
  body: unknown,
  { ms = 8000, method = 'POST' as 'POST' | 'DELETE' } = {},
): Promise<Partial<T> & { success: boolean; error?: string }> {
  try {
    return await within(ms, signal => apiChange<T>(method, path, body, signal));
  } catch {
    return { success: false } as Partial<T> & { success: boolean };
  }
}

export interface ClusterApp {
  package: string;
  label: string;
}

export interface LayoutStatus {
  success: boolean;
  supported?: boolean;
  active?: boolean;
  busy?: boolean;
  phase?: string;
  presetId?: string;
  failure?: string;
  reason?: string;
  platform?: string;
  generation?: number;
  width?: number;
  height?: number;
}

export interface Pane {
  id: string;
  package: string;
  /** Of 10000 across and down. */
  x: number;
  y: number;
  width: number;
  height: number;
  dpi: number;
}

export interface Preset {
  id: string;
  name: string;
  slots: Pane[];
}

export interface ClusterStatus {
  success: boolean;
  casting?: boolean;
  castPackage?: string;
  castSessionGeneration?: number;
  panelW?: number;
  panelH?: number;
  dilink5Hardware?: boolean;
  vehicleMode?: string;
  clusterTransport?: string;
  clusterTransportSource?: string;
  clusterTransportConfigured?: string;
  sealion7FullHdmiSupported?: boolean;
  di5HdmiExperimentAvailable?: boolean;
  sealion7FullHdmiProjection?: boolean;
  di5HdmiClusterExperiment?: boolean;
  d50fClusterDisplayAvailable?: boolean;
  d50fClusterDisplay?: boolean;
  projectionPathConfigured?: string;
  projectionTargetConfigured?: string;
  projectionPathActive?: string;
  physicalDisplayId?: number;
  contentDisplayId?: number;
  di5HostedWidthPercent?: number;
  di5HostedHeightPercent?: number;
  di5HostedXOffsetPercent?: number;
  di5HostedYOffsetPercent?: number;
  di5HostedContentScalePercent?: number;
  di5DirectScalePercent?: number;
  factoryMiniMap?: boolean;
  miniMapProjectionBounds?: Edges;
  hostedProjectionBounds?: Edges;
  layouts?: LayoutStatus;
  layoutActive?: boolean;
  layoutBusy?: boolean;
  layoutGeneration?: number;
}

export interface Edges {
  l: number;
  t: number;
  r: number;
  b: number;
}

const edges = ([l, t, r, b]: Window): Edges => ({ l, t, r, b });

interface UnifiedProjection {
  autoStartOnAcc?: boolean;
  windows?: Record<string, Partial<Edges>>;
}

export const projectionApi = {
  apps: () => read<{ success: boolean; apps?: ClusterApp[] }>(`${API}apps`),
  status: () => read<ClusterStatus>(`${API}mirror-status`),

  /** The car only answers once the app is seen running on the cluster, up to a minute. */
  cast: (pkg: string) =>
    change<{ reason: string }>(`${API}cast`, { package: pkg }, { ms: 72000 }),
  stop: () => change(`${API}stop`, {}),

  /** commit: the finger is up, the car checks the window took; otherwise a frame of a drag. */
  resize: (
    window: Window,
    commit: boolean,
    pkg: string,
    sessionGeneration: number,
  ) =>
    change<{
      applied: boolean;
      retryable: boolean;
      deferred: boolean;
      reason: string;
      bounds: Partial<Edges>;
    }>(`${API}resize`, {
      ...edges(window),
      commit,
      package: pkg,
      sessionGeneration,
    }),
  /** Where the app opens on its next cast, as parts of the cluster. */
  saveWindow: (pkg: string, parts: Window) =>
    change(`${API}window`, { package: pkg, ...edges(parts) }),

  touch: (touch: object) => change(`${API}touch`, touch),
  /** The car hands the app its mirror connection again. */
  publishMirror: () => change(`${API}mirror-publish`, {}),

  transport: (transport: string) =>
    change<{
      restartRequired: boolean;
      clusterTransport: string;
      clusterTransportSource: string;
    }>(`${API}transport`, { transport }),

  config: () =>
    read<{
      success: boolean;
      config?: {
        projection?: UnifiedProjection;
        navMap?: { autoProjectCluster?: boolean };
        surveillance?: Record<string, unknown>;
      };
    }>('/api/settings/unified'),
  saveConfig: async (section: string, data: object) =>
    (await change('/api/settings/unified', { section, data })).success,
};

export const clusterToolsApi = {
  density: (pkg: string) =>
    read<{
      success: boolean;
      dpi?: number;
      density?: {
        lastApplication?: {
          package?: string;
          requestedDpi?: number;
          state?: string;
          reason?: string;
        };
      };
    }>(`/api/cluster/apps/density?package=${encodeURIComponent(pkg)}`),
  saveDensity: async (pkg: string, dpi: number) =>
    (await change('/api/cluster/apps/density', { package: pkg, dpi })).success,

  guidance: () =>
    read<{
      success: boolean;
      enabled?: boolean;
      di5StripEnabled?: boolean;
      windshieldHudSupported?: boolean;
      di5StripExperimental?: boolean;
      di5HudEnabled?: boolean;
      di5HudSupported?: boolean;
    }>('/api/cluster/guidance'),
  saveGuidance: async (settings: {
    enabled: boolean;
    di5StripEnabled: boolean;
    di5HudEnabled: boolean;
  }) => (await change('/api/cluster/guidance/settings', settings)).success,
  /** Lets OverDrive see Google Maps' and Waze's turns, on cars without an Android screen for it. */
  setNotificationAccess: async (allowed: boolean) =>
    (
      await change(
        '/api/cluster/apps/notification-access',
        { allowed },
        { ms: 14000 },
      )
    ).success,

  layouts: () =>
    read<LayoutStatus & { presets?: Preset[] }>('/api/cluster/layouts'),
  layoutStatus: () => read<LayoutStatus>('/api/cluster/layouts/status'),
  startLayout: (presetId: string) =>
    change<LayoutStatus>('/api/cluster/layouts/start', { presetId }),
  stopLayout: () => change<LayoutStatus>('/api/cluster/layouts/stop', {}),
  saveLayout: (preset: Preset) =>
    change<LayoutStatus>('/api/cluster/layouts/presets', preset),
  deleteLayout: (id: string) =>
    change<LayoutStatus>(
      `/api/cluster/layouts/presets?id=${encodeURIComponent(id)}`,
      undefined,
      { method: 'DELETE' },
    ),
};
