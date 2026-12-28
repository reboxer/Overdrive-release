// Shared: /api calls for the car's 3D model, its paint and its interior.
import { tr } from '@i18n/useT';
import { apiChange, apiGet, apiRaw } from '@api/client';
import { within } from '@api/within';

export interface CarModel {
  id: string;
  name: string;
  file: string;
  bundled?: boolean;
  displayScale?: number[];
  paintMeshHint?: string;
}
export interface Manifest {
  version?: number;
  default?: string;
  models: CarModel[];
}
export interface Selected {
  modelId?: string;
  selectedModelId?: string | null;
  /** unset: nobody chose one yet. */
  modelSource?: string;
  color?: string;
  /** Empty: the model's own. */
  interior?: string;
}

const API = '/api/models';

export const getSelected = () => apiGet<Selected>(`${API}/selected`);

export async function saveSelected(
  patch: Pick<Selected, 'color' | 'interior' | 'modelId'>,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const r = await apiChange<{ ok: boolean }>(
      'POST',
      `${API}/selected`,
      patch,
    );
    return { ok: r.ok === true, error: r.error };
  } catch {
    return { ok: false };
  }
}

export const getManifest = () => apiGet<Manifest>(`${API}/manifest`);

/** The newest list, or null when it couldn't be fetched. */
export async function refreshManifest(): Promise<Manifest | null> {
  try {
    const { ok, data } = await within(15000, signal =>
      apiRaw<{ stale?: boolean; manifest?: Manifest }>(
        `${API}/manifest/refresh`,
        { method: 'POST', body: {}, signal },
      ),
    );
    return ok && data && !data.stale && data.manifest ? data.manifest : null;
  } catch {
    return null;
  }
}

interface Status {
  state?: string;
  downloaded?: boolean;
  percent?: number;
  errorCode?: string;
  error?: string;
}
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const WHY = ['storage', 'corrupt', 'network'];

/** Has the car fetch the model's file if it has to; rejects with what to tell the user. */
export async function ensureModel(
  model: CarModel,
  onProgress: (text: string) => void,
  wanted: () => boolean,
): Promise<void> {
  if (model.bundled) return;
  const id = encodeURIComponent(model.id);
  const read = () =>
    apiRaw<Status>(`${API}/status?id=${id}`).then(r => r.data ?? {});
  const known = await read().catch((): Status => ({}));
  if (known.state === 'done' || known.downloaded) return;
  const started = await apiRaw<Status>(`${API}/download?id=${id}`, {
    method: 'POST',
    body: {},
  }).catch(() => {
    throw new Error(tr('vehicle.network_starting_download'));
  });
  if (!started.ok)
    throw new Error(
      tr('vehicle.download_request_failed', { status: started.status }),
    );
  for (let i = 0; i < 240 && wanted(); i++) {
    const s = await read().catch((): Status => ({}));
    if (s.state === 'done' || s.downloaded) return;
    if (s.state === 'error')
      throw new Error(
        WHY.includes(s.errorCode ?? '')
          ? tr(`vehicle.download_failed_${s.errorCode}`)
          : s.error
          ? tr('vehicle.download_failed_with_detail', { detail: s.error })
          : tr('vehicle.download_failed'),
      );
    onProgress(
      tr('vehicle.downloading_model', {
        name: model.name,
        pct: Math.max(0, Math.round(s.percent ?? 0)),
      }),
    );
    await wait(500);
  }
  if (wanted()) throw new Error(tr('vehicle.download_timed_out'));
}
