// Browser: the car's last answers, shown while it can't be reached (sw.js). Only on links whose /status allows it, and
// only while this browser is signed in.
import { create } from 'zustand';
import { tr } from '@i18n/useT';
import { getSession } from '@platform/auth';
import {
  forgetAnswers,
  keepAnswer,
  keptAnswer,
} from '@platform/keptAnswers.web';
import { forget, remember, remembered } from '@platform/storage';
import { queries } from './queries';

/** Which car's answers are kept; missing while the link doesn't allow it. */
const CAR = 'overdrive_offline_car';
const STATUS = '/status';
const PATHS = [
  STATUS,
  '/api/vehicle/state',
  '/api/vehicle/cloud-status',
  '/api/parking/current',
  '/api/parking/status',
  '/api/parking/sessions',
  '/api/recordings/stats',
  '/api/quick-controls',
  '/api/settings/range-display',
  '/api/performance',
  '/api/performance/parking-delta',
  '/api/performance/battery',
  '/api/performance/soh',
  '/api/performance/hv-cells',
  '/api/performance/top',
  '/api/performance/data-usage',
  '/api/trips',
  '/api/charging',
  '/api/genai/insights/dashboard',
];
const BELOW =
  /^\/api\/(parking\/sessions\/|trips\/(?!.*(recover|storage|calibration|config))|charging\/(?!.*(config|tariffs|history\/clear)))/;

/** One that answers often is written this often. */
const WRITE_MS = 30_000;
/** An answer says the car is there for this long, a failure that it isn't. */
const UP_MS = 20_000;
const DOWN_MS = 60_000;
/** With a copy at hand: how long the car gets while it is known to be there, or not known. */
const PATIENCE_MS = 15_000;
const FIRST_MS = 3000;
/** The first one has waited already. */
const SOON_MS = 300;
/** The status keeps being asked for: its answer ends the outage. */
const STATUS_MS = 8000;
/** "Connecting" until then. */
const CONNECTING_MS = 10_000;

export const useOffline = create(() => ({
  /** When what is shown was kept; null while the car answers. */
  at: null as number | null,
  connecting: false,
}));
/** Whether what is shown was kept from before: the car can't be reached. */
export const useSavedCopy = () => useOffline(s => s.at !== null);

let upAt = 0;
let downAt = 0;
const writtenAt = new Map<string, number>();

export const isKept = (path: string) => {
  const name = path.split('?')[0];
  return PATHS.includes(name) || BELOW.test(name);
};

const linkState = () => {
  const now = Date.now();
  if (upAt >= downAt) return now - upAt < UP_MS ? 'up' : 'unknown';
  return now - downAt < DOWN_MS ? 'down' : 'unknown';
};

/** Throws when it is the tunnel's own page: the car marks what it sends. */
export function fromCar(answer: Response): Response {
  const html = /text\/html/i.test(answer.headers.get('Content-Type') ?? '');
  if (!answer.headers.has('X-OverDrive') && (answer.status >= 500 || html))
    throw new Error(tr('offline.car_unreachable'));
  return answer;
}

function heard() {
  upAt = Date.now();
  if (useOffline.getState().at === null) return;
  useOffline.setState({ at: null, connecting: false });
  // What pages show is old.
  queries.invalidateQueries();
}

/** Says nothing new when the car has answered since `asked`. */
function lost(asked: number) {
  if (upAt > asked) return;
  downAt = Date.now();
  if (useOffline.getState().connecting)
    useOffline.setState({ connecting: false });
}

/** When the sign-in ends, in ms; the second part of the token says so. */
export function sessionEnd(jwt: string | null): number {
  try {
    const part = jwt!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(part)).exp ?? 0) * 1000;
  } catch {
    return 0;
  }
}

async function copyOf(path: string) {
  if (!isKept(path) || !remembered(CAR)) return null;
  if (sessionEnd(await getSession()) > Date.now()) return keptAnswer(path);
  await forgetAnswers();
  return null;
}

async function follow(status: {
  deviceId?: string;
  link?: { offlineCopy?: boolean };
}) {
  const car = remembered(CAR);
  const allowed = status.link?.offlineCopy;
  const id = status.deviceId || car || 'car';
  // Left out: the car can't tell yet.
  if (allowed === false || (car && car !== id)) {
    forget(CAR);
    await forgetAnswers();
  }
  if (allowed && car !== id) remember(CAR, id);
}

async function keep(path: string, answer: Response) {
  if (!answer.ok || !isKept(path)) return;
  const due = Date.now() - (writtenAt.get(path) ?? 0) >= WRITE_MS;
  if (path !== STATUS && !due) return;
  const session = await getSession();
  const text = await answer.text();
  if (path === STATUS) await follow(JSON.parse(text));
  // Signed out meanwhile: nothing of it stays.
  if (!due || !remembered(CAR) || session !== (await getSession())) return;
  writtenAt.set(path, Date.now());
  await keepAnswer(path, text);
}

function show(copy: { answer: Response; at: number }, connecting: boolean) {
  if (useOffline.getState().at === null) {
    useOffline.setState({ at: copy.at, connecting });
    if (connecting)
      setTimeout(
        () => useOffline.setState({ connecting: false }),
        CONNECTING_MS,
      );
  }
  return copy.answer;
}

/** What `ask` gets, or the kept answer when the car doesn't give one soon. */
export async function orCopy(
  path: string,
  ask: () => Promise<Response>,
): Promise<Response> {
  const copy = await copyOf(path);
  const state = linkState();
  if (copy && state === 'down' && path !== STATUS) return show(copy, false);
  const since = Date.now();
  const asked = ask().then(
    answer => {
      heard();
      keep(path, answer.clone()).catch(() => {});
      return answer;
    },
    error => {
      // Leaving the page isn't an outage.
      if (error?.name !== 'AbortError') lost(since);
      throw error;
    },
  );
  if (!copy) return asked;
  const patience =
    path === STATUS && state === 'down'
      ? STATUS_MS
      : useOffline.getState().connecting
      ? SOON_MS
      : state === 'up'
      ? PATIENCE_MS
      : FIRST_MS;
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<null>(done => {
    timer = setTimeout(() => done(null), patience);
  });
  try {
    const answer = await Promise.race([asked, late]);
    if (answer) return answer;
    // Still on its way: it is looked at when it comes.
    asked.catch(() => {});
    return show(copy, state !== 'down');
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error;
    return show(copy, false);
  } finally {
    clearTimeout(timer!);
  }
}

/** Throws while the car is known to be out of reach: it is told now, not after a long wait. */
export function changeAllowed(path: string) {
  const { at, connecting } = useOffline.getState();
  if (at !== null && !connecting && !path.startsWith('/auth/'))
    throw new Error(tr('offline.not_sent'));
}
