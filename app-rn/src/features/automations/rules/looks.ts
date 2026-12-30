// Shared: each kind of step's icon and colour.
import type { SectionId, StepOption } from '@api/endpoints/automation';
import { usePageColors } from '@theme/colors';
import { useColorScheme } from '@theme/scheme';
import {
  ActivityIcon,
  AppWindowIcon,
  BellIcon,
  CarIcon,
  CircleDotIcon,
  CornerDownRightIcon,
  DoorClosedIcon,
  EighthNotesIcon,
  GaugeIcon,
  GitBranchIcon,
  HourglassIcon,
  LayersIcon,
  LightbulbIcon,
  MonitorIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  ShieldExclamationPointIcon,
  SlidersHorizontalIcon,
  ThermometerIcon,
  VariableIcon,
  VideoIcon,
  ZapIcon,
} from '@components/icons/lucide';

const ICONS = {
  when: ZapIcon,
  if: GitBranchIcon,
  wait: HourglassIcon,
  then: PlayIcon,
  else: CornerDownRightIcon,
  loop: RepeatIcon,
  pause: PauseIcon,
  var: VariableIcon,
  group: LayersIcon,
  vehicle: CarIcon,
  climate: ThermometerIcon,
  body: DoorClosedIcon,
  light: LightbulbIcon,
  safety: ShieldExclamationPointIcon,
  drive: GaugeIcon,
  media: EighthNotesIcon,
  display: MonitorIcon,
  system: AppWindowIcon,
  surv: VideoIcon,
  adv: SlidersHorizontalIcon,
  sensor: ActivityIcon,
  other: CircleDotIcon,
  bell: BellIcon,
};
export type IconId = keyof typeof ICONS;
export const icon = (id: IconId) => ICONS[id];

/** [colour, its soft background] */
type Tint = [string, string];
type Tinted = Exclude<IconId, 'pause' | 'bell' | 'system' | 'other'>;
export type Hue = Tinted | 'system' | 'other';
const DARK: Record<Tinted, Tint> = {
  when: ['#5ddbb6', 'rgba(93, 219, 182, 0.14)'],
  if: ['#f5c067', 'rgba(245, 192, 103, 0.14)'],
  wait: ['#85cfff', 'rgba(133, 207, 255, 0.14)'],
  then: ['#7ee08a', 'rgba(126, 224, 138, 0.14)'],
  else: ['#ff9e80', 'rgba(255, 158, 128, 0.14)'],
  loop: ['#c4a7ff', 'rgba(196, 167, 255, 0.16)'],
  var: ['#7fdde8', 'rgba(127, 221, 232, 0.14)'],
  group: ['#a5b4fc', 'rgba(165, 180, 252, 0.16)'],
  vehicle: ['#7ee08a', 'rgba(126, 224, 138, 0.14)'],
  climate: ['#6fd3f5', 'rgba(111, 211, 245, 0.14)'],
  body: ['#a9c1d9', 'rgba(169, 193, 217, 0.16)'],
  light: ['#f7d774', 'rgba(247, 215, 116, 0.14)'],
  safety: ['#ffb37a', 'rgba(255, 179, 122, 0.14)'],
  drive: ['#b9e36a', 'rgba(185, 227, 106, 0.14)'],
  media: ['#ff9ecf', 'rgba(255, 158, 207, 0.14)'],
  display: ['#8db7ff', 'rgba(141, 183, 255, 0.14)'],
  surv: ['#ff8a8a', 'rgba(255, 138, 138, 0.14)'],
  adv: ['#c3b5d9', 'rgba(195, 181, 217, 0.16)'],
  sensor: ['#e0c9a6', 'rgba(224, 201, 166, 0.14)'],
};
const LIGHT: Record<Tinted, Tint> = {
  when: ['#007a62', 'rgba(0, 122, 98, 0.10)'],
  if: ['#8c5a00', 'rgba(140, 90, 0, 0.10)'],
  wait: ['#00658f', 'rgba(0, 101, 143, 0.10)'],
  then: ['#2e7d32', 'rgba(46, 125, 50, 0.10)'],
  else: ['#b23c17', 'rgba(178, 60, 23, 0.10)'],
  loop: ['#6a45c8', 'rgba(106, 69, 200, 0.10)'],
  var: ['#00737f', 'rgba(0, 115, 127, 0.10)'],
  group: ['#4053b8', 'rgba(64, 83, 184, 0.10)'],
  vehicle: ['#2e7d32', 'rgba(46, 125, 50, 0.10)'],
  climate: ['#006b8f', 'rgba(0, 107, 143, 0.10)'],
  body: ['#3e5a73', 'rgba(62, 90, 115, 0.10)'],
  light: ['#7a6200', 'rgba(122, 98, 0, 0.10)'],
  safety: ['#a04e00', 'rgba(160, 78, 0, 0.10)'],
  drive: ['#4f6e00', 'rgba(79, 110, 0, 0.10)'],
  media: ['#a62c6e', 'rgba(166, 44, 110, 0.10)'],
  display: ['#2d5bb8', 'rgba(45, 91, 184, 0.10)'],
  surv: ['#b3261e', 'rgba(179, 38, 30, 0.10)'],
  adv: ['#5e4f78', 'rgba(94, 79, 120, 0.10)'],
  sensor: ['#6e5a3a', 'rgba(110, 90, 58, 0.10)'],
};

export function useTints(): (hue: Hue) => Tint {
  const t = usePageColors();
  const tints = useColorScheme() === 'light' ? LIGHT : DARK;
  return hue =>
    hue === 'other' || hue === 'system'
      ? [t.onSurfaceVariant, t.wellStrong]
      : tints[hue];
}

export const SECTION_HUES: Record<SectionId, Hue> = {
  triggers: 'when',
  conditions: 'if',
  delay: 'wait',
  actions: 'then',
  elseActions: 'else',
};

const CATEGORY_HUES: Record<string, Hue> = {
  vehicle: 'vehicle',
  climate: 'climate',
  windows_body: 'body',
  lighting: 'light',
  adas_safety: 'safety',
  drive: 'drive',
  media: 'media',
  displays: 'display',
  system: 'system',
  surveillance: 'surv',
  advanced: 'adv',
  sensors: 'sensor',
};

const FLOW_HUES: Record<string, Hue> = {
  if: 'if',
  loop: 'loop',
  pause: 'wait',
  waitUntil: 'wait',
  waitUntilState: 'wait',
  setVariable: 'var',
  incrementVariable: 'var',
  computeVariable: 'var',
  captureVariable: 'var',
  variable: 'var',
  actionGroup: 'group',
  automationControl: 'group',
};

export const hueOf = (o: StepOption | undefined): Hue =>
  (o?.category === 'flow'
    ? FLOW_HUES[o.id]
    : CATEGORY_HUES[o?.category ?? '']) ?? 'other';

export function iconOf(o: StepOption | undefined): IconId {
  if (o?.id === 'pause') return 'pause';
  if (['notification', 'showToast', 'showDialog'].includes(o?.id ?? ''))
    return 'bell';
  return hueOf(o);
}
