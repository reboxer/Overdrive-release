// What is read about each clip besides its video: how its lens is straightened and where its cameras are.
import { apiGet } from '@api/client';
import { recordingsApi, type Sidecar } from '@api/endpoints/recordings';
import { lensSpec, type LensSpec } from '@components/media/lensDewarp';
import { clipKey, type Clip } from './footage';

const KEEP = 200;
const REFRESH = 10_000;
const ROLES = ['front', 'right', 'rear', 'left'];

/** How the dashcam view is put together from a 360° clip; parts of the picture. */
export interface Grid {
  width: number;
  height: number;
  aspect: number;
  /** Still to be straightened. */
  raw: boolean;
  /** The telemetry strip's height, and the windshield camera's. */
  strip: number;
  split: number;
  /** Where the cameras below come from. */
  cells: [x: number, y: number][];
}

/** Null: the clip isn't recorded in a way the dashcam view can use. */
function gridOf({ grid }: Sidecar): Grid | null {
  if (grid?.v !== 1) return null;
  const { frame, tiles, dashcam } = grid;
  const [width, height] = [Number(frame?.width), Number(frame?.height)];
  const [aspect, split] = [Number(grid.aspect), Number(dashcam?.split)];
  if (!(width >= 2 && height >= 2 && aspect >= 0.25 && aspect <= 1))
    return null;
  if (!(split > 0 && split < 1) || dashcam?.cells?.length !== 3) return null;
  if (tiles?.length !== 4 || !ROLES.every(r => tiles.includes(r))) return null;
  const places = dashcam.cells.map(c => tiles.indexOf(c));
  if (places.includes(-1)) return null;
  const rows = Number(grid.strip);
  return {
    width,
    height,
    aspect,
    raw: grid.raw === true,
    strip: rows > 0 && rows * 2 < height ? rows / height : 0,
    split,
    cells: places.map(i => [(i % 2) / 2, Math.floor(i / 2) / 2]),
  };
}

interface Details {
  sidecar: Sidecar;
  grid: Grid | null;
}

export class ClipDetails {
  /** Null while it isn't known. */
  strength: number | null = null;
  private strengthAt = -Infinity;
  private known = new Map<string, Details | 'reading'>();
  private gone = false;

  constructor(private onChange: () => void) {}

  /** The car's setting may have been changed meanwhile. */
  refresh() {
    if (performance.now() - this.strengthAt < REFRESH) return;
    this.strengthAt = performance.now();
    recordingsApi
      .lensStrength()
      .catch(() => this.strength ?? 0)
      .then(s => {
        if (s === this.strength || this.gone) return;
        this.strength = s;
        this.onChange();
      });
  }

  /** Undefined while it is being read. */
  of(clip: Clip): Details | undefined {
    const key = clipKey(clip);
    const known = this.known.get(key);
    if (known) return known === 'reading' ? undefined : known;
    this.known.set(key, 'reading');
    apiGet<Sidecar>(
      clip.eventUrl ?? `/api/events/id/${encodeURIComponent(String(clip.id))}`,
    )
      .then(s => s ?? {})
      .catch((): Sidecar => ({}))
      .then(sidecar => {
        this.known.set(key, { sidecar, grid: gridOf(sidecar) });
        if (this.known.size > KEEP)
          this.known.delete([...this.known.keys()][0]);
        if (!this.gone) this.onChange();
      });
    return undefined;
  }

  lens(clip: Clip): LensSpec | null {
    this.refresh();
    const known = this.of(clip);
    return known && this.strength !== null
      ? lensSpec(known.sidecar, this.strength)
      : null;
  }

  close() {
    this.gone = true;
  }
}
