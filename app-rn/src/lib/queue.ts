// Shared: one thing after the other, in the order they were asked for.
/** Each queue is its own; a task that fails doesn't hold back the next. */
export function makeQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let last: Promise<unknown> = Promise.resolve();
  return task => {
    const next = last.then(task);
    last = next.catch(() => undefined);
    return next;
  };
}
