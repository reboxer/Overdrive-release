// Shared: app updates (UpdateApiHandler). The car service downloads and installs; the app asks and watches.
import { apiRaw } from '@api/client';
import { within } from '@api/within';

export type UpdateChannel = 'alpha' | 'braveheart';

export interface UpdateCheck {
  available?: boolean;
  channel?: UpdateChannel;
  currentVersion?: string;
  remoteVersion?: string;
  /** Markdown. */
  releaseNotes?: string;
  error?: string;
}

export interface UpdateVersion {
  version?: string;
  tag: string;
  relation?: 'newer' | 'current' | 'older';
  publishedAt?: string;
  releaseNotes?: string;
}

export interface UpdateProgress {
  phase?: string;
  /** 0-100, or below 0 while the size isn't known. */
  percent?: number;
  message?: string;
  error?: string;
}

/** What an install does to the ways to reach the car. */
export interface UpdatePreview {
  /** The car's app can check its auto-start setting again afterwards; the browser can't. */
  recommendInApp?: boolean;
  recommendInAppReason?: string;
  tunnelType?: string;
  tunnelUrlMayChange?: boolean;
  localIpAddresses?: string[];
  estimatedDowntimeSeconds?: number;
  localRecoverySeconds?: number;
}

/** The car service stops with these: losing it afterwards means the install goes on. */
export const stopsService = (phase?: string) =>
  phase === 'stopping_daemons' || phase === 'installing';

/** Rejects when the car service can't be reached; a refusal comes back with its error. */
async function ask<T extends { error?: string }>(
  ms: number,
  path: string,
  method: 'GET' | 'POST' = 'GET',
): Promise<T> {
  const { ok, data, status } = await within(ms, signal =>
    apiRaw<T>(path, { method, signal }),
  );
  if (!data || (!ok && !data.error)) throw new Error(`${path}: HTTP ${status}`);
  return data;
}

interface UpdateSettings {
  enabled?: boolean;
  channel?: UpdateChannel;
  error?: string;
}

export const updateApi = {
  settings: () => ask<UpdateSettings>(5_000, '/api/update/auto'),
  setChannel: (channel: UpdateChannel) =>
    ask<UpdateSettings>(10_000, `/api/update/channel?value=${channel}`, 'POST'),
  setAuto: (enabled: boolean) =>
    ask<UpdateSettings>(10_000, `/api/update/auto?enabled=${enabled}`, 'POST'),
  // The car gives GitHub 12 seconds.
  check: () => ask<UpdateCheck>(16_000, '/api/update/check'),
  versions: () =>
    ask<{
      versions?: UpdateVersion[];
      currentVersion?: string;
      error?: string;
    }>(16_000, '/api/update/versions'),
  preview: () =>
    ask<UpdatePreview & { error?: string }>(10_000, '/api/update/preview'),
  progress: () => ask<UpdateProgress>(5_000, '/api/update/progress'),
  /** tag picks a version of the alpha archive. The car looks the release up first, up to 20 seconds. */
  install: (tag?: string) =>
    ask<{ status?: string; success?: boolean; error?: string }>(
      25_000,
      `/api/update/install?confirm=true${
        tag ? `&version=${encodeURIComponent(tag)}` : ''
      }`,
      'POST',
    ),
};
