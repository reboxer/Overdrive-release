// Shared: TanStack Query over our api functions: it keeps their answers, polls them and drops outdated ones.
// Pages use it through hooks/useRead; stores and changes through the functions below.
import { AppState, Platform } from 'react-native';
import {
  focusManager,
  QueryCache,
  QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { askedToSignIn, useSignInGate } from '@auth/signInGate';

export const queries = new QueryClient({
  queryCache: new QueryCache({ onError: askedToSignIn }),
  defaultOptions: {
    // The car is on this device or its network: reachable without internet. A page that polls asks again by itself.
    queries: { networkMode: 'always', retry: false },
    mutations: { networkMode: 'always' },
  },
});

/** Reads it again now if a page shows it, else the next time one does. Done once the answer is in. */
export const readAgain = (key: QueryKey) =>
  queries.invalidateQueries({ queryKey: key });

/** An answer that came back with a change. */
export async function put<T>(key: QueryKey, answer: T) {
  await dropReads(key);
  queries.setQueryData<T>(key, answer);
}

/** What is being read right now is from before a change: its answer is dropped. */
export const dropReads = (key: QueryKey) =>
  queries.cancelQueries({ queryKey: key });

/** Shows this until the next answer. Nothing happens before the first one. */
export async function showNow<T>(key: QueryKey, next: (now: T) => T) {
  await dropReads(key);
  const at = queries.getQueryState(key)?.dataUpdatedAt;
  queries.setQueryData<T>(key, now => (now == null ? now : next(now)), {
    // Still as old as the car's last answer.
    updatedAt: at,
  });
}

/** Shows a change at once and sends it. What was there comes back if `send` says no; then the car is asked again. */
export async function change<T>(
  key: QueryKey,
  next: (now: T) => T,
  send: () => Promise<boolean>,
): Promise<boolean> {
  const before = queries.getQueryData<T>(key);
  await showNow(key, next);
  const ok = await send().catch(e => {
    askedToSignIn(e);
    return false;
  });
  if (!ok) await showNow<T>(key, now => before ?? now);
  readAgain(key);
  return ok;
}

// Signed in again: what was refused meanwhile is asked for now.
useSignInGate.subscribe((now, before) => {
  if (before.needed && !now.needed) queries.invalidateQueries();
});

// The browser's tab is watched already.
if (Platform.OS !== 'web')
  focusManager.setEventListener(setFocused => {
    const sub = AppState.addEventListener('change', s =>
      setFocused(s !== 'background'),
    );
    return () => sub.remove();
  });
