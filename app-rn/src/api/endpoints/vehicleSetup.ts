// Car: what the vehicle setup assistant asks the camera service.
import { apiRaw } from '@api/client';
import { within } from '@api/within';

const ANSWER_MS = 3500;
const SAVE_MS = 11000;
/** The service works out the battery's health again before it answers. */
const MODEL_MS = 33000;

export const vehicleSetupApi = {
  running: async (): Promise<boolean> => {
    const reply = await within(ANSWER_MS, signal =>
      apiRaw('/status', { signal }),
    ).catch(() => null);
    return reply?.status === 200;
  },
  /** The camera system the service runs with; null while it doesn't answer. */
  cameraMode: async (): Promise<string | null> => {
    const reply = await within(ANSWER_MS, signal =>
      apiRaw<{ vehicleMode?: string }>('/api/vehicle/cluster-mirror-status', {
        signal,
      }),
    ).catch(() => null);
    return (reply?.ok && reply.data?.vehicleMode) || null;
  },
  saveCameraMode: async (cameraMode: string): Promise<boolean> => {
    const reply = await within(SAVE_MS, signal =>
      apiRaw<{ success?: boolean }>('/api/surveillance/config', {
        method: 'POST',
        body: { cameraMode },
        signal,
      }),
    ).catch(() => null);
    return !!reply?.ok && !!reply.data && reply.data.success !== false;
  },
  /** error: the service's own words, when it gave any. */
  saveModel: async (
    modelId: string,
    nominalKwh: number | null,
  ): Promise<{ ok: boolean; error?: string }> => {
    const reply = await within(MODEL_MS, signal =>
      apiRaw<{ ok?: boolean; error?: string }>('/api/models/selected', {
        method: 'POST',
        body: nominalKwh ? { modelId, nominalKwh } : { modelId },
        signal,
      }),
    ).catch(() => null);
    if (!reply) return { ok: false };
    if (!reply.ok) return { ok: false, error: `HTTP ${reply.status}` };
    return { ok: reply.data?.ok === true, error: reply.data?.error };
  },
};
