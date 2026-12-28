// Shared: /api calls for the live camera stream.
import { apiGet, apiPost } from '@api/client';
import { within } from '@api/within';

/** Views by the car's numbers. DVR is the windshield camera; 5 is a debug view that isn't offered. */
export const VIEW = {
  all: 0,
  front: 1,
  right: 2,
  rear: 3,
  left: 4,
  dvr: 6,
  allAndDvr: 9,
} as const;

export interface ViewReply {
  success?: boolean;
  /** Still warming up: ask again. */
  starting?: boolean;
  /** A newer choice of this page reached the car first. */
  cancelled?: boolean;
  errorCode?: string;
  error?: string;
}

/** Which page asks, and its how-manieth choice this is: the car ignores one that arrives late. */
interface Pick {
  client: string;
  selection: number;
  /** The browser decodes on the processor, so the car sends a lighter picture. */
  software: boolean;
}

/** No request may hold up the ones queued behind it for good. */
const TIMEOUT_MS = 20000;

const timed = <T>(path: string): Promise<T> =>
  within(TIMEOUT_MS, signal => apiGet<T>(path, signal));

const query = (p: Pick) =>
  `?client=${p.client}&selection=${p.selection}` +
  (p.software ? '&decoder=broadway' : '');

export const setView = (view: number, pick: Pick) =>
  timed<ViewReply>(`/api/stream/view/${view}${query(pick)}`);

/** Only looks, where the car finishes warming up by itself. */
export const viewStatus = (view: number, pick: Pick) =>
  timed<ViewReply>(`/api/stream/view-status/${view}${query(pick)}`);

export const enableStream = (software: boolean) =>
  apiPost<{ success?: boolean }>(
    `/api/stream/enable${software ? '?decoder=broadway' : ''}`,
    {},
  ).then(r => r.success === true);

export const disableStream = () => apiPost('/api/stream/disable', {});

interface QualityReply {
  success?: boolean;
  quality?: string;
  displayName?: string;
}

export const getQuality = () =>
  apiGet<{ success?: boolean; current?: string }>('/api/stream/quality').then(
    r => (r.success && r.current) || null,
  );

/** Kept by the car; used from the next connection on. */
export const setQuality = (id: string) =>
  apiPost<QualityReply>(`/api/stream/quality/${id}`, {});

/** Whether the car has a windshield camera, and can show it with the others at once. */
export type Combined = 'hidden' | 'ready' | 'unverified' | 'single' | 'no';

export async function getDvr(): Promise<{ dvr: boolean; combined: Combined }> {
  const { oemDashcam: o } = await apiGet<{
    oemDashcam?: {
      oemDashcamCameraId?: number;
      concurrentAvmSupported?: number;
      concurrentAvmProbeAvailable?: boolean;
    };
  }>('/api/settings/quality');
  const dvr = (o?.oemDashcamCameraId ?? -1) >= 0;
  const both = o?.concurrentAvmSupported;
  // Unverified on a car that can never check it stays hidden.
  if (!dvr || (both === -1 && o?.concurrentAvmProbeAvailable === false))
    return { dvr, combined: 'hidden' };
  if (both === 1) return { dvr, combined: 'ready' };
  return {
    dvr,
    combined: both === -1 ? 'unverified' : both === 0 ? 'single' : 'no',
  };
}

export interface HeatQuadrant {
  /** 0 front, 1 right, 2 rear, 3 left. */
  id: number;
  enabled?: boolean;
  suppressed?: boolean;
  threatLevel?: number;
  confidence?: number[];
}

export interface Heat {
  gridCols?: number;
  gridRows?: number;
  blockSize?: number;
  quadrantWidth?: number;
  quadrantHeight?: number;
  quadrants?: HeatQuadrant[];
}

export const getHeat = () => apiGet<Heat>('/api/surveillance/heatmap');

export const heatmapOn = () =>
  apiGet<{ success?: boolean; config?: { motionHeatmap?: boolean } }>(
    '/api/surveillance/config',
  ).then(r => r.success === true && r.config?.motionHeatmap === true);
