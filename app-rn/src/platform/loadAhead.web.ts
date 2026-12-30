// Browser: fetch what may be opened later, one thing at a time, while nothing else goes on.
type Connection = { saveData?: boolean };

const idle: (go: () => void) => void = window.requestIdleCallback
  ? go => window.requestIdleCallback(go)
  : go => setTimeout(go, 200);

let started = false;

/** `next`: takes the next one from the list, until there is none. */
export function loadAhead(next: () => (() => Promise<void>) | undefined) {
  if (started) return;
  started = true;
  // The visitor asked their browser to save data.
  if ((navigator as { connection?: Connection }).connection?.saveData) return;
  // One that fails (the car went away) ends it; opening a page asks again.
  const step = () => idle(() => next()?.().then(step, () => {}));
  step();
}
