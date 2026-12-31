// Browser: the icon of each kind of layer.
import type { LineArt } from '@components/icons/LineIcon';
import {
  CapsuleIcon,
  GaugeRingIcon,
  ProgressBarIcon,
  ShapesIcon,
  TrendIcon,
  WidgetIcon,
} from '@components/icons/lineIcons';
import {
  BatteryFullIcon,
  CarIcon,
  CircleDotIcon,
  CircleQuestionMarkIcon,
  HashIcon,
  RoadIcon,
  SunIcon,
  TypeIcon,
} from '@components/icons/lucide';

const LAYER_ICON: Record<string, LineArt> = {
  widget: WidgetIcon,
  ring: GaugeRingIcon,
  bar: ProgressBarIcon,
  text: TypeIcon,
  reading: HashIcon,
  spark: TrendIcon,
  capsule: CapsuleIcon,
  pulse: SunIcon,
  shape: ShapesIcon,
  car: CarIcon,
  pack: BatteryFullIcon,
  tyres: CircleDotIcon,
  road: RoadIcon,
};

export const layerIcon = (type: string): LineArt =>
  LAYER_ICON[type] ?? CircleQuestionMarkIcon;
