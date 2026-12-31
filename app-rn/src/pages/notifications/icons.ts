// Shared: the Notifications page's icons.
import type { LineArt } from '@components/icons/LineIcon';
import {
  CarFrontIcon,
  LockIcon,
  ShieldIcon,
  ZapIcon,
} from '@components/icons/lucide';

/** By the category's group. */
export const GROUP_ICON: Record<string, LineArt> = {
  Surveillance: ShieldIcon,
  Charging: ZapIcon,
  Security: LockIcon,
  Vehicle: CarFrontIcon,
};
