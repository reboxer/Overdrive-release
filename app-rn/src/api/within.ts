// Shared: waiting, and a request that is given up on after a while.
export const wait = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

/** Signals that already have a limit of their own. */
export const limited = new WeakSet<AbortSignal>();

export async function within<T>(
  ms: number,
  job: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const abort = new AbortController();
  limited.add(abort.signal);
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    return await job(abort.signal);
  } finally {
    clearTimeout(timer);
  }
}
