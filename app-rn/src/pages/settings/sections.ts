// Car: the Settings sub-rail, in SettingsFragment.Section order.
import type { IconName } from '@components/icons/Icon';

export type SectionKey =
  | 'appearance'
  | 'recording'
  | 'surveillance'
  | 'storage'
  | 'overlay'
  | 'adb'
  | 'security'
  | 'daemons'
  | 'serviceMode'
  | 'privacy';

export interface Section {
  key: SectionKey;
  /** A text key. */
  label: string;
  icon: IconName;
  /** The classic rail shows a chevron on sections that used to open their own page. */
  navigates?: boolean;
}

export const SECTIONS: Section[] = [
  {
    key: 'appearance',
    label: 'settings.section_appearance',
    icon: 'dashboard',
  },
  {
    key: 'recording',
    label: 'settings.section_recording',
    icon: 'recording_settings',
    navigates: true,
  },
  {
    key: 'surveillance',
    label: 'settings.section_surveillance',
    icon: 'sentry',
    navigates: true,
  },
  {
    key: 'storage',
    label: 'recordings.filter_section_storage',
    icon: 'recording_storage',
    navigates: true,
  },
  {
    key: 'overlay',
    label: 'settings.section_overlay',
    icon: 'overlay_rec_active',
  },
  { key: 'adb', label: 'settings.section_adb', icon: 'diagnostics' },
  {
    key: 'security',
    label: 'settings.section_security',
    icon: 'security_lock',
  },
  { key: 'daemons', label: 'daemons.hero_title', icon: 'services' },
  {
    key: 'serviceMode',
    label: 'settings.section_service_mode',
    icon: 'directions_car',
    navigates: true,
  },
  { key: 'privacy', label: 'settings.section_privacy', icon: 'delete' },
];
