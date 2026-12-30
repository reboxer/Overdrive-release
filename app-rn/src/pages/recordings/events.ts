// Shared: an event: the 360° video with the windshield videos of the same moment.
import type { Clip, SafeKeepState } from '@api/endpoints/recordings';

export const partnersOf = (c: Clip): Clip[] => c.partners ?? [];
export const isEvent = (c: Clip) => partnersOf(c).length > 0;
/** The 360° one first. */
export const videosOf = (c: Clip): Clip[] => [c, ...partnersOf(c)];
export const alone = (c: Clip): Clip => ({
  ...c,
  partners: undefined,
  eventSize: undefined,
});
export const sizeOf = (c: Clip) => c.eventSize ?? c.size;
export const overlaps = (c: Clip) => videosOf(c).some(v => v.overlapsNext);

export type KeptState = SafeKeepState & {
  /** Only some of its videos are locked. */
  partly?: boolean;
  /** The one of its videos whose state it shows. */
  own?: SafeKeepState;
};
/** The least far one speaks for the event. */
const ORDER = ['failed', 'uploading', 'queued', 'waiting', 'saved'];

/** What SafeKeep has done with a row's videos, as one. A video outside its rules doesn't hold the others back. */
export function keptState(
  clip: Clip,
  states: Record<string, SafeKeepState>,
): KeptState | undefined {
  const main = states[clip.filename];
  if (!main || !isEvent(clip)) return main;
  const known = videosOf(clip).flatMap(v => {
    const s = states[v.filename];
    return s ? [{ s, size: Math.max(1, v.size) }] : [];
  });
  const moving = known.filter(({ s }) => ORDER.includes(s.state ?? ''));
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const sent = sum(
    moving.map(
      ({ s, size }) =>
        size *
        (s.state === 'saved'
          ? 100
          : s.state === 'uploading'
          ? s.progress ?? 0
          : 0),
    ),
  );
  const [worst] = moving
    .map(({ s }) => s)
    .sort((a, b) => ORDER.indexOf(a.state!) - ORDER.indexOf(b.state!));
  const locked = known.filter(({ s }) => s.locked).length;
  return {
    ...(worst ?? main),
    progress: moving.length
      ? Math.floor(sent / sum(moving.map(m => m.size)))
      : 0,
    own: worst ?? main,
    link: main.link,
    locked: locked === known.length,
    partly: locked > 0 && locked < known.length,
  };
}
