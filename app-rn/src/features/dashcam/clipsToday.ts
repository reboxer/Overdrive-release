// Shared: how many clips of some kinds were made today, for the status tile.
import { recordingApi } from '@api/endpoints/recordingSettings';

/** Reads the count; while the car's index warms up it reads again by itself, ever less often. */
export function countClips(
  kinds: string[],
  page: {
    alive: () => boolean;
    /** null: the car can't count them now. `anyDashcam` is unknown while the index is being built. */
    show: (count: number | null, anyDashcam?: boolean) => void;
  },
) {
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let down = false;
  let ticks = 0;

  async function load(): Promise<void> {
    const data = await recordingApi.stats();
    if (!data || !page.alive()) return;
    down = !!data.indexUnavailable;
    if (down) return page.show(null);
    if (!data.success) return;
    // Old daemons give the counts as flat fields.
    const count = kinds.reduce(
      (sum, kind) =>
        sum +
        (Number(
          data.byType
            ? data.byType[kind]?.todayCount
            : data[`${kind}TodayCount`],
        ) || 0),
      0,
    );
    page.show(count, data.hasDashcamClips);
    clearTimeout(timer);
    if (!data.indexState?.warming) {
      attempt = 0;
      return;
    }
    timer = setTimeout(load, Math.min(2000 * 2 ** attempt, 10000));
    attempt++;
  }

  return {
    load,
    /** Each refresh of the page; with the index down, only every third one reads. */
    tick: () => {
      ticks++;
      if (!down || ticks % 3 === 0) load();
    },
    stop: () => clearTimeout(timer),
  };
}
