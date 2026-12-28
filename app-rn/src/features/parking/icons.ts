// Shared: the parking page's line icons (parking.js ICON), on a 24 grid.
import {
  BatteryIcon,
  CalendarIcon,
  CameraIcon,
  CarFrontIcon,
  ChevronRightIcon,
  ClockIcon,
  MapIcon,
  MapPinIcon,
  PawPrintIcon,
  PersonCyclingIcon,
  RadioIcon,
  ShieldIcon,
  TrashIcon,
  UserIcon,
  VideoIcon,
} from '@components/icons/lucide';

export const ICON = {
  pin: MapPinIcon,
  car: CarFrontIcon,
  shield: ShieldIcon,
  satellite: RadioIcon,
  video: VideoIcon,
  camera: CameraIcon,
  battery: BatteryIcon,
  trash: TrashIcon,
  map: MapIcon,
  calendar: CalendarIcon,
  chevron: ChevronRightIcon,
  clock: ClockIcon,
  person: UserIcon,
  bike: PersonCyclingIcon,
  paw: PawPrintIcon,
};
export type ParkingIcon = keyof typeof ICON;
