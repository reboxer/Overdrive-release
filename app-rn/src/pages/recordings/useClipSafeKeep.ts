// Shared: what SafeKeep has done with the listed clips, asked for again while something is moving.
import { recordingsApi, type SafeKeepState } from '@api/endpoints/recordings';
import { queries } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { inTransit } from '@lib/clip';

const EVERY_MS = 4000;
/** The car answers for this many names at a time. */
const AT_ONCE = 200;
const KEY = ['recordings', 'safeKeep'];
const SETUP = ['recordings', 'safeKeepOn'];

type States = Record<string, SafeKeepState>;
const NONE: States = {};

async function readStates(names: string[]): Promise<States> {
  const states: States = {};
  for (let i = 0; i < names.length; i += AT_ONCE)
    Object.assign(
      states,
      await recordingsApi.safeKeepStates(names.slice(i, i + AT_ONCE)),
    );
  return states;
}

const put = (name: string, state: (now?: SafeKeepState) => SafeKeepState) =>
  queries.setQueriesData<States>(
    { queryKey: KEY },
    s => s && { ...s, [name]: state(s[name]) },
  );

/** Shows a change at once; undo puts the old state back. */
function expect(name: string, change: SafeKeepState) {
  let before: SafeKeepState | undefined;
  put(name, now => {
    before = now;
    return { ...now, ...change };
  });
  return () => void put(name, () => before ?? {});
}
const read = () => queries.invalidateQueries({ queryKey: KEY });

/** Whether it is on, again. */
const readSetup = () => queries.invalidateQueries({ queryKey: SETUP });

export function useClipSafeKeep(names: string[]) {
  /** Off without a storage to send to. */
  const { data: setup } = useRead(SETUP, recordingsApi.safeKeepOn);
  const on = setup?.on === true;
  const { data: states } = useRead([...KEY, names], () => readStates(names), {
    off: !on || !names.length,
    keep: true,
    every: s => (names.some(n => inTransit(s?.[n])) ? EVERY_MS : false),
  });
  return {
    on,
    metered: !!setup?.metered,
    states: states ?? NONE,
    expect,
    read,
    readSetup,
  };
}

export type SafeKeep = ReturnType<typeof useClipSafeKeep>;
