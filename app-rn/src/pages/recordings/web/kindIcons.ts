// Browser: the icon of what a clip shows, and of where it is kept.
import {
  BikeIcon,
  InternalStorageIcon,
  SdCardIcon,
  UsbIcon,
} from '@components/icons/lineIcons';
import { CarIcon, PawPrintIcon, UserIcon } from '@components/icons/lucide';

export const ACTOR_ICON = {
  person: UserIcon,
  vehicle: CarIcon,
  bike: BikeIcon,
  animal: PawPrintIcon,
};
export const STORAGE_ICON = {
  SD_CARD: SdCardIcon,
  USB: UsbIcon,
  INTERNAL: InternalStorageIcon,
};
