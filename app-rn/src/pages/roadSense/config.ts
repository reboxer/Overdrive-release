// Shared: the RoadSense page's settings, read from the car's file with the classic page's limits and fallbacks.
import type { Raw, Section } from '@api/endpoints/roadSense';
import { clamp } from '@lib/values';

export type Side = 'left' | 'right';
export type Angle = 0 | 40 | 90 | 180 | 270 | 310 | 'auto';
export type Corner = 'tl' | 'tr' | 'bl' | 'br' | 'center';
type Target = 'head_unit' | 'cluster';
export type Cameras = 'both' | 'side' | 'rear';
export type WarnMode = 'visual' | 'audio' | 'both';
export type Channel = 'navigation' | 'media' | 'voice' | 'alarm';
type PerSide<T> = Record<Side, T>;

export interface Framing {
  mirror: boolean;
  angle: number;
  zoom: number;
  panX: number;
  panY: number;
}
export type FramingKey = Exclude<keyof Framing, 'mirror'>;

interface Placement {
  size: number;
  corner: PerSide<Corner>;
}
export interface Display {
  target: Target;
  clusterLayout: number;
  places: Record<Target, Placement>;
}

/** The blend's sliders, in the order the live endpoint takes them where it does. */
export interface Blend {
  rearFov: number;
  sideFov: number;
  yaw: number;
  roll: number;
  pitch: number;
  feather: number;
  projExp: number;
  rearRoll: number;
  rearPitch: number;
}
export const BLEND_DEFAULTS: Blend = {
  rearFov: 1.66,
  sideFov: 1.98,
  yaw: 1.23,
  roll: 0.25,
  pitch: -0.275,
  feather: 0.38,
  projExp: 1,
  rearRoll: 0,
  rearPitch: 0,
};
/** [min, max, step] */
export const BLEND_RANGE: Record<keyof Blend, [number, number, number]> = {
  rearFov: [1, 2.2, 0.02],
  sideFov: [1, 2.2, 0.02],
  yaw: [0, 1.4, 0.01],
  roll: [-0.4, 0.4, 0.005],
  pitch: [-0.4, 0.4, 0.005],
  feather: [0, 1, 0.02],
  projExp: [0.4, 1.6, 0.02],
  rearRoll: [-0.4, 0.4, 0.005],
  rearPitch: [-0.4, 0.4, 0.005],
};

export const FRAMING_NEUTRAL: Framing = {
  mirror: false,
  angle: 0,
  zoom: 1,
  panX: 0,
  panY: 0,
};
export const FRAMING_RANGE: Record<FramingKey, [number, number, number]> = {
  angle: [-180, 180, 1],
  zoom: [0.5, 2, 0.05],
  panX: [-0.5, 0.5, 0.01],
  panY: [-0.5, 0.5, 0.01],
};

export const SPEED_MAX = 300;
const CLUSTER_LAYOUTS = [31, 30, 29];

/** The whole rear camera, small, over the car's own reverse view. */
export interface RearView {
  /** Only some head units can have it. */
  supported: boolean;
  enabled: boolean;
  /** Percent of the screen. */
  size: number;
  corner: 'tl' | 'tr';
}
export const REAR_SIZES = [20, 25, 35];

export interface Config {
  enabled: boolean;
  warnEnabled: boolean;
  warnMode: WarnMode;
  warnChannel: Channel;
  warnVolume: number;
  warnLead: number;
  /** Percent. */
  warnConfidence: number;
  /** Percent, 50 is the default tuning; the car keeps a threshold multiplier. */
  sensitivity: number;
  severityMinor: boolean;
  severityModerate: boolean;
  severitySevere: boolean;
  calibration: boolean;
  overlay: boolean;
  crowdUpload: boolean;
  crowdDownload: boolean;
  workerUrl: string;

  bsEnabled: boolean;
  bsPreview: boolean;
  bsPreviewSide: Side;
  cameras: Cameras;
  rotation: PerSide<Angle>;
  rotationBase: PerSide<number>;
  blend: Blend;
  fisheye: number;
  /** Framing of the slanted presets (310° / 40°) and of the plain camera, kept apart. */
  framing: PerSide<Framing>;
  framingCam: PerSide<Framing>;
  display: Display;
  minSpeed: number;
  maxSpeed: number;
  hideInReverse: boolean;

  rearView: RearView;

  autoProject: boolean;
  /** Projection casts an app to the cluster at start-up, which autoProject would fight. */
  projectionAuto: boolean;
  clusterSpeed: boolean;
  clusterAdasHide: boolean;
}

const bothSides = <T>(v: T): PerSide<T> => ({ left: v, right: v });

export const DEFAULTS: Config = {
  enabled: false,
  warnEnabled: true,
  warnMode: 'both',
  warnChannel: 'navigation',
  warnVolume: 75,
  warnLead: 4,
  warnConfidence: 0,
  sensitivity: 50,
  severityMinor: true,
  severityModerate: true,
  severitySevere: true,
  calibration: false,
  overlay: true,
  crowdUpload: false,
  crowdDownload: false,
  workerUrl: '',
  bsEnabled: false,
  bsPreview: false,
  bsPreviewSide: 'left',
  cameras: 'both',
  rotation: bothSides<Angle>(0),
  rotationBase: bothSides(0),
  blend: BLEND_DEFAULTS,
  fisheye: 0,
  framing: bothSides(FRAMING_NEUTRAL),
  framingCam: bothSides(FRAMING_NEUTRAL),
  display: {
    target: 'head_unit',
    clusterLayout: 31,
    places: {
      head_unit: { size: 40, corner: bothSides<Corner>('tr') },
      cluster: { size: 80, corner: bothSides<Corner>('tr') },
    },
  },
  minSpeed: 0,
  maxSpeed: 0,
  hideInReverse: false,
  rearView: { supported: false, enabled: false, size: 25, corner: 'tr' },
  autoProject: false,
  projectionAuto: false,
  clusterSpeed: false,
  clusterAdasHide: false,
};

/** 0.30000000000000004 -> 0.3 */
export const tidy = (v: number) => Number(v.toFixed(3));

const flag = (v: unknown, or: boolean) =>
  typeof v === 'boolean'
    ? v
    : typeof v === 'string' && /^(true|false)$/i.test(v)
    ? v.toLowerCase() === 'true'
    : or;
const num = (v: unknown, lo: number, hi: number, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : or;
const one = <T>(v: unknown, of: readonly T[], or: T) =>
  of.includes(v as T) ? (v as T) : or;

// The car's multiplier runs the other way: 0.7 (more sensitive) to 1.3 (less).
export const toMultiplier = (percent: number) =>
  tidy(1.3 - (percent / 100) * 0.6);
const toPercent = (multiplier: number) =>
  Math.round(((1.3 - multiplier) / 0.6) * 20) * 5;

const ANGLES: readonly Angle[] = [0, 40, 90, 180, 270, 310, 'auto'];
const BASES = [0, 90, 180, 270] as const;
const CORNERS: readonly Corner[] = ['tl', 'tr', 'bl', 'br', 'center'];
const CHANNELS: readonly Channel[] = ['navigation', 'media', 'voice', 'alarm'];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The two slanted presets keep a framing of their own. */
export const isPreset = (a: Angle) => a === 40 || a === 310;
export const framingField = (a: Angle): 'framing' | 'framingCam' =>
  isPreset(a) ? 'framing' : 'framingCam';
export const framingKey = (a: Angle, key: keyof Framing, side: Side) =>
  framingField(a) + cap(key) + cap(side);

function readFraming(
  bs: Raw,
  set: 'framing' | 'framingCam',
  side: Side,
): Framing {
  const raw = (key: keyof Framing) => bs[set + cap(key) + cap(side)];
  const part = (key: FramingKey) => {
    const v = raw(key);
    const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
    const [lo, hi] = FRAMING_RANGE[key];
    return num(n, lo, hi, FRAMING_NEUTRAL[key]);
  };
  return {
    mirror: flag(raw('mirror'), false),
    angle: part('angle'),
    zoom: part('zoom'),
    panX: part('panX'),
    panY: part('panY'),
  };
}

function readPlacement(raw: unknown, was: Placement): Placement {
  const g = (raw ?? {}) as Raw;
  const both = one(g.corner, CORNERS, was.corner.left);
  return {
    size: num(g.sizePct, 15, 90, was.size),
    corner: {
      left: one(g.cornerLeft, CORNERS, both),
      right: one(g.cornerRight, CORNERS, both),
    },
  };
}

const speed = (v: unknown) => {
  const n = Math.trunc(Number(v));
  return n > 0 && n <= SPEED_MAX ? n : 0;
};

/** What the car has, over `was` where it says nothing (or nonsense). */
export function readConfig(
  car: Partial<Record<Section, Raw>>,
  was: Config,
  rearViewSupported: boolean,
  /** The cluster size the car goes by while none is saved. */
  clusterSize?: number,
): Config {
  const c: Config = { ...was };
  const rs = car.roadSense;
  if (rs) {
    c.enabled = flag(rs.enabled, was.enabled);
    c.warnEnabled = flag(rs.warnEnabled, was.warnEnabled);
    c.warnMode = one(
      String(rs.warnMode).toLowerCase() as WarnMode,
      ['visual', 'audio', 'both'],
      was.warnMode,
    );
    c.warnChannel = one(
      String(rs.warnAudioChannel).toLowerCase() as Channel,
      CHANNELS,
      was.warnChannel,
    );
    c.warnVolume = Math.round(num(rs.warnAudioVolume, 10, 100, was.warnVolume));
    c.warnLead = Math.round(num(rs.warnLeadSeconds, 2, 8, was.warnLead));
    c.warnConfidence = Math.round(
      num(rs.warnConfidenceThreshold, 0, 1, was.warnConfidence / 100) * 100,
    );
    c.sensitivity = toPercent(
      num(rs.detectionSensitivity, 0.7, 1.3, toMultiplier(was.sensitivity)),
    );
    c.severityMinor = flag(rs.warnSeverityMinor, was.severityMinor);
    c.severityModerate = flag(rs.warnSeverityModerate, was.severityModerate);
    c.severitySevere = flag(rs.warnSeveritySevere, was.severitySevere);
    c.calibration = flag(rs.calibrationMode, was.calibration);
    c.overlay = flag(rs.overlayVisible, was.overlay);
    c.crowdUpload = flag(rs.crowdUpload, was.crowdUpload);
    c.crowdDownload = flag(rs.crowdDownload, was.crowdDownload);
    if (typeof rs.syncWorkerUrl === 'string') c.workerUrl = rs.syncWorkerUrl;
  }
  const bs = car.blindspot;
  if (bs) {
    c.bsEnabled = flag(bs.enabled, was.bsEnabled);
    c.bsPreview = flag(bs.debugPreview, false);
    c.bsPreviewSide = Number(bs.debugView) === 8 ? 'right' : 'left';
    c.cameras = one(bs.mergeMode, ['both', 'side', 'rear'], was.cameras);
    const angle = one(bs.rotation, [0, 90, 180, 270, 'auto'] as Angle[], 0);
    const base = one<number>(bs.rotationBase, BASES, 0);
    c.rotation = {
      left: one(bs.rotationLeft, ANGLES, angle),
      right: one(bs.rotationRight, ANGLES, angle),
    };
    c.rotationBase = {
      left: one<number>(bs.rotationBaseLeft, BASES, base),
      right: one<number>(bs.rotationBaseRight, BASES, base),
    };
    c.blend = { ...was.blend };
    for (const key of Object.keys(BLEND_RANGE) as (keyof Blend)[]) {
      const [lo, hi] = BLEND_RANGE[key];
      c.blend[key] = num(bs[key], lo, hi, was.blend[key]);
    }
    c.fisheye = num(bs.rectifyStrength, 0, 100, was.fisheye);
    const framing = (set: 'framing' | 'framingCam') => ({
      left: readFraming(bs, set, 'left'),
      right: readFraming(bs, set, 'right'),
    });
    c.framing = framing('framing');
    c.framingCam = framing('framingCam');
    c.minSpeed = speed(bs.minSpeedKmh);
    c.maxSpeed = speed(bs.maxSpeedKmh);
    // A range that can never match means any speed.
    if (c.maxSpeed && c.minSpeed > c.maxSpeed) c.minSpeed = c.maxSpeed = 0;
    c.hideInReverse = flag(bs.suppressInReverse, was.hideInReverse);
    c.display = {
      target: one<Target>(
        bs.target,
        ['head_unit', 'cluster'],
        was.display.target,
      ),
      clusterLayout: one(
        bs.clusterSizeProfile,
        CLUSTER_LAYOUTS,
        one(clusterSize, CLUSTER_LAYOUTS, was.display.clusterLayout),
      ),
      places: {
        head_unit: readPlacement(bs.geometry, was.display.places.head_unit),
        cluster: readPlacement(bs.geometryCluster, was.display.places.cluster),
      },
    };
  }
  const rear = car.reverseView ?? {};
  c.rearView = {
    supported: rearViewSupported,
    enabled: rear.enabled === true,
    size: num(rear.sizePct, 15, 40, 25),
    corner: rear.corner === 'tl' ? 'tl' : 'tr',
  };
  c.autoProject = flag(car.navMap?.autoProjectCluster, was.autoProject);
  c.projectionAuto = flag(car.projection?.autoStartOnAcc, was.projectionAuto);
  c.clusterSpeed = flag(car.surveillance?.clusterSpeedEnabled, false);
  c.clusterAdasHide = flag(car.surveillance?.clusterAdasHideEnabled, false);
  return c;
}
