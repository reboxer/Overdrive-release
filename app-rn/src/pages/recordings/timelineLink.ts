// Shared: when a link (view, t, end, file) or the last choice opens the timeline, and at which moment.
import { remember, remembered } from '@platform/storage';
import type { Start } from './timeline/session';

const VIEW = 'byd.events.view';
const MIN_EPOCH = 1420070400000;
const DAY = 86400000;
const NAME =
  /^(cam\d*|event|proximity|replay|dvr(?:_p)?)_(\d{4})(\d\d)(\d\d)_(\d\d)(\d\d)(\d\d)(?:_\d+)?\.mp4$/;

/** The moment a clip's file name says it starts, in the car's local time. */
export function timeOfFile(name: string): number | null {
  const m = NAME.exec(name.trim().split('/').pop() ?? '');
  if (!m) return null;
  const [year, month, day, h, min, s] = m.slice(2, 8).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (h > 23 || min > 59 || s > 59) return null;
  const at = new Date(year, month - 1, day, h, min, s).getTime();
  // A replay's name says when it was saved; a second earlier is still inside it.
  return m[1] === 'replay' ? at - 1000 : at;
}

/** A link's time, ms or seconds: text in an address, a number from another page. */
function linkTime(value: unknown): number | null {
  const n =
    typeof value === 'number' || (typeof value === 'string' && value.trim())
      ? Number(value)
      : NaN;
  if (!Number.isInteger(n)) return null;
  const ms = n >= 1e9 && n < 1e10 ? n * 1000 : n;
  return ms < MIN_EPOCH || ms > Date.now() + DAY ? null : ms;
}

interface Opening {
  timeline: boolean;
  /** Where it starts, playing; without it, where it was left. */
  at?: number;
  /** The end of what the link is about: sets the zoom. */
  end?: number;
}

function opening(
  params: Record<string, unknown> | undefined,
  last: boolean,
): Opening {
  const view = String(params?.view ?? '')
    .trim()
    .toLowerCase();
  const named =
    typeof params?.file === 'string' ? timeOfFile(params.file) : null;
  if (view === 'timeline') {
    const at = linkTime(params?.t) ?? named;
    const end = linkTime(params?.end);
    return {
      timeline: true,
      at: at ?? undefined,
      end: at !== null && end !== null && end > at ? end : undefined,
    };
  }
  if (view === 'list' || params?.parkingSessionId || params?.id)
    return { timeline: false };
  // A clip whose name says no time can only be opened from the list.
  if (params?.file)
    return { timeline: last && named !== null, at: named ?? undefined };
  return { timeline: last };
}

export const keepView = (view: 'list' | 'timeline') => remember(VIEW, view);

/** Where a link, or the last choice, opens the timeline; null: the list. */
export function timelineStart(
  params: Record<string, unknown> | undefined,
): Start | null {
  const { timeline, at, end } = opening(
    params,
    remembered(VIEW) === 'timeline',
  );
  if (!timeline) return null;
  // A file's name is in the car's time, which the timeline knows.
  return typeof params?.file === 'string' && !params.t
    ? { file: params.file }
    : { at, end };
}
