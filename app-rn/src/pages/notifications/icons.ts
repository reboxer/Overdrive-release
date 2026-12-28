// Shared: the Notifications page's icons (24-grid markup).
import {
  CarFrontIcon,
  LockIcon,
  ShieldIcon,
  ZapIcon,
} from '@components/icons/lucide';
import type { LineArt } from '@components/icons/LineIcon';

/** By the category's group. */
export const GROUP_ICON: Record<string, LineArt> = {
  Surveillance: ShieldIcon,
  Charging: ZapIcon,
  Security: LockIcon,
  Vehicle: CarFrontIcon,
};
