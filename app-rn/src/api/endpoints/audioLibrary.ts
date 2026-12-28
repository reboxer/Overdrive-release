// Shared: /api calls for the sounds uploaded to the car.
import { apiChange, apiRaw } from '@api/client';

const API = '/api/audio/library';

export interface Sound {
  name: string;
  size: number;
}

export async function getSounds(): Promise<Sound[]> {
  const { ok, data } = await apiRaw<{ success?: boolean; sounds?: Sound[] }>(
    API,
  );
  if (!ok || !data?.success || !Array.isArray(data.sounds))
    throw new Error('No sounds');
  return data.sounds;
}

/** `dataUrl`: the whole file, as a data URL. */
export const uploadSound = (filename: string, dataUrl: string) =>
  apiChange<{ replaced: boolean }>('POST', API, {
    filename,
    dataBase64: dataUrl,
  });

export const deleteSound = (name: string) =>
  apiChange('DELETE', `${API}?name=${encodeURIComponent(name)}`);

/** Plays it in the car. */
export const playSound = (name: string) =>
  apiChange('POST', `${API}/play`, { name, channel: 'media' });
