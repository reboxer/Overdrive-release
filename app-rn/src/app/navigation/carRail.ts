// The car's navigation rail, in MainActivity.setupCustomRail order, with its section headers.
// Labels are text keys (i18n/locales).
import type { CarRailEntry } from './types';

export const CAR_RAIL: CarRailEntry[] = [
  { route: 'dashboard', icon: 'dashboard', label: 'rail.dashboard' },
  { route: 'assistant', icon: 'smart_toy', label: 'rail.assistant' },
  { section: 'rail.section_cameras' },
  { route: 'live', icon: 'live', label: 'rail.live' },
  { route: 'recordings', icon: 'recording', label: 'rail.recordings' },
  { route: 'parking', icon: 'parking', label: 'rail.parking' },
  { section: 'rail.section_controls' },
  { route: 'vehicle', icon: 'vehicle_control', label: 'rail.vehicle' },
  {
    route: 'proximity',
    icon: 'overlay_mode_proximity',
    label: 'integrations.nav_page_remote_access',
  },
  {
    route: 'seatPositions',
    icon: 'seat_positions',
    label: 'rail.seat_positions',
  },
  { route: 'projection', icon: 'projection', label: 'rail.projection' },
  {
    route: 'customLayouts',
    icon: 'custom_layouts',
    label: 'rail.custom_layouts',
  },
  { route: 'charging', icon: 'charging', label: 'rail.charging' },
  { route: 'maintenance', icon: 'maintenance', label: 'rail.maintenance' },
  { section: 'rail.section_driving' },
  { route: 'trips', icon: 'trips', label: 'rail.trips' },
  { route: 'roadSense', icon: 'roadsense', label: 'rail.roadsense' },
  { route: 'map', icon: 'roadsense_map', label: 'rail.hazard_map' },
  { route: 'widgets', icon: 'widgets', label: 'rail.widgets' },
  { section: 'rail.section_automation' },
  { route: 'automations', icon: 'automations', label: 'rail.automations' },
  { route: 'keyMapping', icon: 'key_mapping', label: 'rail.key_mapping' },
  { route: 'integrations', icon: 'integrations', label: 'rail.integrations' },
  { section: 'rail.section_system' },
  {
    route: 'notifications',
    icon: 'notifications',
    label: 'rail.notifications',
  },
  {
    route: 'moduleFaults',
    icon: 'diagnostics',
    label: 'diagnostics.section_module_faults',
    simpleOnly: true,
  },
  { route: 'network', icon: 'hotspot', label: 'rail.network' },
  { route: 'diagnostics', icon: 'diagnostics', label: 'rail.diagnostics' },
  { route: 'settings', icon: 'settings', label: 'rail.settings' },
  { route: 'about', icon: 'update', label: 'rail.settings_section_about' },
];

/** Pages without a row of their own, and the row they light up. */
export const RAIL_OWNER: Record<string, string> = {
  recording: 'recordings',
  surveillance: 'recordings',
  factoryDvr: 'recordings',
  telegram: 'integrations',
  abrp: 'integrations',
  mqtt: 'integrations',
  bydCloud: 'integrations',
  safeKeep: 'integrations',
  muse: 'integrations',
  moduleFaults: 'diagnostics',
  adbConsole: 'diagnostics',
  daemons: 'settings',
  serviceMode: 'settings',
};
