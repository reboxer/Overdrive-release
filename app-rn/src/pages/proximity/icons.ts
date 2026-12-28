// Shared: icon markup of the Proximity page (24-grid lines).
import {
  BellIcon,
  BluetoothIcon,
  ChartLineIcon,
  CheckIcon,
  ClockIcon,
  CloudIcon,
  FlaskConicalIcon,
  KeyIcon,
  LockIcon,
  LockKeyholeIcon,
  LockOpenIcon,
  PhoneOffIcon,
  PowerIcon,
  SendIcon,
  SmartphoneIcon,
  XIcon,
} from '@components/icons/lucide';

export const ICON = {
  power: PowerIcon,
  bluetooth: BluetoothIcon,
  chart: ChartLineIcon,
  unlock: LockOpenIcon,
  lock: LockIcon,
  check: CheckIcon,
  cloud: CloudIcon,
  key: KeyIcon,
  flask: FlaskConicalIcon,
  smallUnlock:
    '<rect x="6" y="11" width="12" height="10" rx="2"/><path d="M9 11V7a3 3 0 0 1 5.8-1"/>',
  smallLock:
    '<rect x="6" y="11" width="12" height="10" rx="2"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/>',
  clock: ClockIcon,
  phone: SmartphoneIcon,
  keyhole: LockKeyholeIcon,
  callOff: PhoneOffIcon,
  bell: BellIcon,
  send: SendIcon,
  near: '<path d="M12 3v18M3 12h18M6 6l12 12M6 18 18 6"/><circle cx="12" cy="12" r="6"/>',
  away: '<circle cx="12" cy="12" r="2"/><path d="M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  close: XIcon,
};
