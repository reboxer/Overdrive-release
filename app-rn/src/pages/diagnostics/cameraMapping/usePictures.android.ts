// Car: pictures from a camera, one request at a time.
import { cameraMappingApi } from '@api/endpoints/cameraMapping';
import { useRead } from '@hooks/useRead';
import { within } from '@api/within';

const PICTURE_MS = 6500;

const dataUri = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** A data URI: the pictures never end up in the image cache on disk. null when there is none. */
const read = (path: string) =>
  within(PICTURE_MS, signal => cameraMappingApi.picture(path, signal))
    .then(blob => blob && dataUri(blob))
    .catch(() => null);

/** A new one every two seconds; null while there is none. The last one stays until the next camera's arrives. */
export const useLivePicture = (path: string | null) =>
  useRead(['camera', 'live', path], () => read(path!), {
    every: 2000,
    off: !path,
    keep: true,
  }).data;

/** One picture, tried three times: the car opens one camera at a time and refuses the other meanwhile. */
export const useSnapshot = (path: string | null) =>
  useRead(['camera', 'shot', path], () => read(path!), {
    every: (shot, { reads }) => (!shot && reads < 3 ? 2500 : false),
    off: !path,
  }).data;
