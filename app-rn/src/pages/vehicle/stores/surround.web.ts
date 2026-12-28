// Browser: the four cameras around the 3D car, from the live stream.
import { carSocketUrl } from '@api/carSocket';
import { apiRaw } from '@api/client';

export const SURROUND = true;
const quality = (id: string) =>
  apiRaw(`/api/stream/quality/${id}`, { method: 'POST', body: {} });

/** All cameras in one sharp picture; answers with the stream's address. */
export async function openSurround(): Promise<string | null> {
  await Promise.all([apiRaw('/api/stream/view/0'), quality('HIGH')]).catch(
    () => undefined,
  );
  return carSocketUrl('/ws');
}
export const closeSurround = () => {
  quality('LOW').catch(() => undefined);
};
