// Shared: the Recording page's line icons (recording.html markup, 24 grid).
import {
  BanIcon,
  GlobeIcon,
  HardDriveIcon,
  MapPinIcon,
  MicIcon,
  PanelsTopLeftIcon,
  PenLineIcon,
  ShieldIcon,
  SteeringWheelIcon,
  VideoIcon,
} from '@components/icons/lucide';

export const ICONS = {
  video: VideoIcon,
  off: BanIcon,
  camcorder:
    '<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2"/><circle cx="9" cy="12" r="1.5" fill="currentColor"/>',
  wheel: SteeringWheelIcon,
  shieldRadar:
    '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12a3 3 0 0 1 3-3"/><path d="M12 15a3 3 0 0 0 3-3"/>',
  shield: ShieldIcon,
  layout: PanelsTopLeftIcon,
  pin: MapPinIcon,
  storage: HardDriveIcon,
  car: '<path d="M3 17h18l-3-9H6l-3 9z"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 8V5a3 3 0 0 1 6 0v3"/>',
  smart:
    '<path d="M12 2v4"/><path d="M12 18v4"/><path d="M4.93 4.93l2.83 2.83"/><path d="M16.24 16.24l2.83 2.83"/><path d="M2 12h4"/><path d="M18 12h4"/><path d="M4.93 19.07l2.83-2.83"/><path d="M16.24 7.76l2.83-2.83"/><circle cx="12" cy="12" r="3"/>',
  dvr: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M7 6V4"/><path d="M17 6V4"/>',
  globe: GlobeIcon,
  pen: PenLineIcon,
  mic: MicIcon,
};
