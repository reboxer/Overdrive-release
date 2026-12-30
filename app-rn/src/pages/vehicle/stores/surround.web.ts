// Browser: the four cameras around the 3D car, from the live stream.
import { apiRaw } from '@api/client';

export const SURROUND = true;
const quality = (id: string) =>
  apiRaw(`/api/stream/quality/${id}`, { method: 'POST', body: {} });

/** All cameras in one sharp picture. */
export async function openSurround(): Promise<void> {
  await Promise.all([apiRaw('/api/stream/view/0'), quality('HIGH')]).catch(
    () => undefined,
  );
}
export const closeSurround = () => {
  quality('LOW').catch(() => undefined);
};
