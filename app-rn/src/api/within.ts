// Shared: waiting, and a request that is given up on after a while.
export const wait = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

interface Limit {
  /** The user is asked for something first: that time doesn't count. */
  pause: () => void;
  goOn: () => void;
}
/** Signals that already have a limit of their own. */
export const limited = new WeakMap<AbortSignal, Limit>();

export async function within<T>(
  ms: number,
  job: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pause = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const goOn = () => (timer ??= setTimeout(() => abort.abort(), ms));
  limited.set(abort.signal, { pause, goOn });
  goOn();
  try {
    return await job(abort.signal);
  } finally {
    pause();
  }
}
