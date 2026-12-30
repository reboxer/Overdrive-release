// Browser: what the player draws from: its icons, where each camera is, and the colours of what happened.
import type { Sidecar } from '@api/endpoints/recordings';
import { tr } from '@i18n/useT';
import {
  ArrowDownToLineIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  KeyboardIcon,
  MaximizeIcon,
  ScissorsIcon,
  SwitchCameraIcon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from '@components/icons/lucide';
import type { Mark } from '../ScrubBar';

export const CAMERAS = ['all', 'front', 'right', 'rear', 'left'] as const;
export type Camera = (typeof CAMERAS)[number];

/** Where each camera is in the recorded picture, in parts of it: x, y, width, height. */
export const TILE: Record<'standard' | 'dashcam', Record<Camera, number[]>> = {
  standard: {
    all: [0, 0, 1, 1],
    front: [0, 0, 0.5, 0.5],
    right: [0.5, 0, 0.5, 0.5],
    rear: [0, 0.5, 0.5, 0.5],
    left: [0.5, 0.5, 0.5, 0.5],
  },
  dashcam: {
    all: [0, 0, 1, 1],
    front: [0, 0, 1, 0.7],
    left: [0, 0.7, 1 / 3, 0.3],
    rear: [1 / 3, 0.7, 1 / 3, 0.3],
    right: [2 / 3, 0.7, 1 / 3, 0.3],
  },
};

export const ICON = {
  prev: ChevronLeftIcon,
  next: ChevronRightIcon,
  close: XIcon,
  play: '<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>',
  pause:
    '<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" stroke="none"/>',
  sound: Volume2Icon,
  silent: VolumeXIcon,
  full: MaximizeIcon,
  picture:
    '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 9V8h2M17 9V8h-2M7 15v1h2M17 15v1h-2"/>',
  download: ArrowDownToLineIcon,
  keys: KeyboardIcon,
  source: SwitchCameraIcon,
  excerpt: ScissorsIcon,
};

const LEGEND = [
  { kind: 'motion', label: 'events.legend_motion' },
  { kind: 'person', label: 'events.actor_person' },
  { kind: 'car', label: 'events.actor_vehicle' },
  { kind: 'bike', label: 'events.actor_bike' },
  { kind: 'animal', label: 'events.actor_animal' },
];
export const KIND_COLOR: Record<string, string> = {
  motion: 'rgba(148, 163, 184, 0.6)',
  person: 'rgba(239, 68, 68, 0.85)',
  car: 'rgba(59, 130, 246, 0.85)',
  bike: 'rgba(251, 146, 60, 0.85)',
  animal: 'rgba(168, 85, 247, 0.85)',
};
const DETERRENT_COLOR = { cloud: '#14B8A6', screen: '#EAB308' };

/** The single moments on the bar, and what every colour means. */
export function legendOf(sidecar: Sidecar | null, length: number, ink: string) {
  const kinds = new Set(sidecar?.events?.map(e => e.type.toLowerCase()));
  const legend = LEGEND.filter(l => kinds.has(l.kind)).map(l => ({
    label: tr(l.label),
    color: KIND_COLOR[l.kind],
    short: false,
  }));
  const marks: Mark[] = [];
  for (const type of ['cloud', 'screen'] as const) {
    const fired = (sidecar?.deterrents ?? []).filter(
      d => d.type === type && d.tMs >= 0 && d.tMs <= length,
    );
    if (!fired.length) continue;
    const color = DETERRENT_COLOR[type];
    marks.push(...fired.map(d => ({ at: d.tMs, color })));
    legend.push({
      label: tr(`events.legend_deterrent_${type}`),
      color,
      short: false,
    });
  }
  const before = sidecar?.preRecordMs ?? -1;
  const asked = sidecar?.requestedPreRecordMs ?? 0;
  if (before >= 0 && asked > 0 && before <= length) {
    const seconds = (ms: number) => `${Math.round(ms / 1000)} s`;
    // Close enough to what was asked for counts as all of it.
    const short = before + 2000 < asked;
    marks.push({ at: before, color: ink });
    legend.unshift({
      label: tr(
        short ? 'events.legend_trigger_short' : 'events.legend_trigger',
        { pre: seconds(before), requested: seconds(asked) },
      ),
      color: ink,
      short,
    });
  }
  return { marks, legend };
}
