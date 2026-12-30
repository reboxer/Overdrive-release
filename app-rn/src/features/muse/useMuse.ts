// Shared: what the car says about Muse, and how a change to it is sent.
import { museApi, type MuseStatus, type MuseToken } from '@api/endpoints/muse';
import { readAgain, showNow } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { copyText } from '@platform/clipboard';
import { showToast } from '@platform/toast';
import { say } from './museText';

export const STATUS = ['muse', 'status'];
const TOOLS = ['muse', 'tools'];
export const CALLS = ['muse', 'calls'];
const EVERY = { every: 30_000 };

export const useMuseStatus = () => useRead(STATUS, museApi.status, EVERY);
export const useMuseTools = () => useRead(TOOLS, museApi.tools);
export const useMuseCalls = () => useRead(CALLS, museApi.calls, EVERY);

/** Shows this until the car is asked again. */
export const showStatus = (next: (now: MuseStatus) => MuseStatus) =>
  showNow<MuseStatus>(STATUS, next);
export const showTokens = (next: (now: MuseToken[]) => MuseToken[]) =>
  showStatus(s => ({ ...s, tokens: next(s.tokens ?? []) }));

/** The car's own reason if it gave one. The status is read again either way. */
export async function attempt<T>(
  send: () => Promise<T>,
  failed: string,
): Promise<T | null> {
  try {
    return await send();
  } catch (e) {
    showToast((e as Error).message || say(failed), 'error');
    return null;
  } finally {
    readAgain(STATUS);
  }
}

export async function copy(text: string, done: string) {
  const ok = await copyText(text);
  showToast(say(ok ? done : 'copy_failed'), ok ? 'success' : 'error');
}
