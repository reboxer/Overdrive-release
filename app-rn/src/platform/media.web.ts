// Browser: clips are read by the browser itself (a video element, a download), which can't send the session as a
// header; the car also takes it from the cookie.
import { BASE_URL } from '@api/transport';
import { getSession, setCookie } from './auth';

export async function mediaUrl(path: string): Promise<string> {
  const jwt = await getSession();
  if (jwt) setCookie(jwt);
  return BASE_URL + path;
}

/** Hands a file to the browser's own download, which streams it: clips are too big to fetch first. */
export async function downloadMedia(path: string, name: string) {
  const a = document.createElement('a');
  a.href = await mediaUrl(path);
  a.download = name;
  a.click();
}
