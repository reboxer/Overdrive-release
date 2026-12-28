// Browser: fetches the file with the session, then hands it to the browser's own download.
import { BASE_URL } from '@api/transport';
import { getSession } from './auth';

export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** 'browser' once the download was handed over (the browser shows it), or '' when it failed. */
export async function saveFile(path: string, name: string): Promise<string> {
  try {
    const jwt = await getSession();
    const resp = await fetch(BASE_URL + path, {
      headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
    });
    if (!resp.ok) return '';
    saveBlob(await resp.blob(), name);
    return 'browser';
  } catch {
    return '';
  }
}
