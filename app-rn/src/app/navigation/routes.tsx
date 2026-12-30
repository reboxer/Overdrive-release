// Every screen of the app, shared by the car and the browser. The car rail (carRail.ts) and the
// browser menu (webNav.ts) each list the ones they show; every screen is reachable on both.
import React from 'react';
import BluetoothBadge from '@pages/proximity/BluetoothBadge';
import TelegramBadge from '@pages/telegram/TelegramBadge';
import BydCloudBadge from '@pages/bydCloud/BydCloudBadge';
import SafeKeepBadge from '@pages/safeKeep/SafeKeepBadge';
import CommunicateBadge from '@pages/communicate/CommunicateBadge';
import AssistantBadge from '@pages/assistant/AssistantBadge';
import ParkingBadge from '@pages/parking/ParkingBadge';
import DashboardBuilderLink from '@pages/widgets/DashboardBuilderLink';
import MonitorBadge from '@pages/performance/live/MonitorBadge';
import { classicPage } from '../classicPage';
import { lazyPage } from '../lazyPage';
import type { RouteDef } from './types';

// Labels here are i18n keys, translated when the screen draws.
export const ROUTES: RouteDef[] = [
  // Pages on both platforms' menus.
  {
    id: 'dashboard',
    webPath: 'index',
    navLabel: 'nav.dashboard',
    body: lazyPage(() => import('@pages/dashboard/DashboardScreen')),
  },
  {
    id: 'assistant',
    webPath: 'assistant',
    webTitle: 'genai.page_title',
    navLabel: 'nav.assistant',
    carWeb: true,
    webBadges: () => <AssistantBadge />,
    body: lazyPage(() => import('@pages/assistant/AssistantScreen')),
  },
  {
    id: 'live',
    webPath: 'live-view',
    navLabel: 'nav.live_view',
    carWeb: true,
    body: lazyPage(() => import('@pages/live/LiveScreen')),
  },
  {
    id: 'recordings',
    webPath: 'events',
    webTitle: 'nav.recordings',
    navLabel: 'nav.recordings',
    body: lazyPage(() => import('@pages/recordings/RecordingsScreen')),
  },
  {
    id: 'factoryDvr',
    webPath: 'factory-dvr',
    webTitle: 'factory_dvr.title',
    navLabel: 'factory_dvr.title',
    carTitle: 'recordings.factory_dvr_title',
    body: lazyPage(() => import('@pages/recordings/FactoryDvrScreen')),
  },
  {
    id: 'parking',
    webPath: 'parking',
    webTitle: 'parking.page_title',
    navLabel: 'nav.parking',
    carWeb: true,
    webBadges: () => <ParkingBadge />,
    body: lazyPage(() => import('@pages/parking/ParkingScreen')),
  },
  {
    id: 'vehicle',
    webPath: 'vehicle-control',
    navLabel: 'nav.vehicle_control',
    carWeb: true,
    body: lazyPage(() => import('@pages/vehicle/VehicleScreen')),
  },
  {
    id: 'proximity',
    webPath: 'remote-access',
    webTitle: 'nav.remote_access',
    navLabel: 'nav.remote_access',
    carWeb: true,
    body: lazyPage(() => import('@pages/proximity/ProximityScreen')),
    webBadges: () => <BluetoothBadge />,
  },
  {
    id: 'seatPositions',
    webPath: 'seat-positions',
    webTitle: 'seatpos.page_title',
    navLabel: 'nav.seat_positions',
    carWeb: true,
    body: lazyPage(() => import('@pages/seatPositions/SeatPositionsScreen')),
  },
  {
    id: 'charging',
    webPath: 'charging',
    webTitle: 'nav.charging',
    webSubtitle: 'charge.subtitle',
    navLabel: 'nav.charging',
    carWeb: true,
    body: lazyPage(() => import('@pages/charging/ChargingScreen')),
  },
  {
    id: 'maintenance',
    webPath: 'maintenance',
    webTitle: 'maintenance.page_title',
    navLabel: 'nav.maintenance',
    carWeb: true,
    body: lazyPage(() => import('@pages/maintenance/MaintenanceScreen')),
  },
  {
    id: 'trips',
    webPath: 'trips',
    webTitle: 'trip.page_title_short',
    navLabel: 'nav.trips',
    carWeb: true,
    body: lazyPage(() => import('@pages/trips/TripsScreen')),
  },
  {
    id: 'roadSense',
    webPath: 'road-sense',
    webTitle: 'road_sense.page_title',
    navLabel: 'nav.road_sense',
    carWeb: true,
    body: lazyPage(() => import('@pages/roadSense/RoadSenseScreen')),
  },
  {
    id: 'widgets',
    webPath: 'widgets',
    webTitle: 'widgets.page_title',
    navLabel: 'nav.widgets',
    carWeb: true,
    body: lazyPage(() => import('@pages/widgets/WidgetsScreen')),
    webBadges: () =>
      routeForHref('dashboard-builder')?.body && <DashboardBuilderLink />,
  },
  {
    id: 'automations',
    webPath: 'automations',
    webTitle: 'automation.page_title',
    navLabel: 'nav.automations',
    carWeb: true,
    body: lazyPage(() => import('@pages/automations/AutomationsScreen')),
  },
  {
    id: 'keyMapping',
    webPath: 'key-mapping',
    webTitle: 'keymap.page_title',
    navLabel: 'nav.key_mapping',
    carWeb: true,
    body: lazyPage(() => import('@pages/keyMapping/KeyMappingScreen')),
  },
  {
    id: 'notifications',
    webPath: 'notifications',
    webTitle: 'notif.page_title',
    navLabel: 'nav.notifications',
    carWeb: true,
    body: lazyPage(() => import('@pages/notifications/NotificationsScreen')),
  },
  {
    id: 'network',
    webPath: 'network',
    webTitle: 'network.page_title',
    navLabel: 'nav.network',
    body: lazyPage(() => import('@pages/network/NetworkScreen')),
  },
  {
    id: 'about',
    webPath: 'about',
    webTitle: 'about.page_title_short',
    navLabel: 'nav.about',
    body: lazyPage(() => import('@pages/about/AboutScreen')),
  },

  // Car rail only; the browser reaches them by URL.
  {
    id: 'projection',
    webPath: 'projection',
    navLabel: 'nav.projection',
    carOnly: true,
    body: lazyPage(() => import('@pages/projection/ProjectionScreen')),
  },
  {
    id: 'customLayouts',
    webPath: 'custom-layouts',
    navLabel: 'nav.custom_layouts',
  },
  {
    id: 'integrations',
    webPath: 'integrations',
    navLabel: 'nav.integrations_group',
    body: lazyPage(() => import('@pages/integrations/IntegrationsScreen')),
  },
  {
    id: 'diagnostics',
    webPath: 'diagnostics',
    navLabel: 'nav.diagnostics_group',
    body: lazyPage(() => import('@pages/diagnostics/DiagnosticsScreen')),
  },
  {
    id: 'settings',
    webPath: 'settings',
    webTitle: 'nav.settings_group',
    navLabel: 'nav.settings_group',
    body: lazyPage(() => import('@pages/settings/SettingsScreen')),
  },

  // Browser menu only; in the car most sit under Integrations, Diagnostics or Settings.
  {
    id: 'communicate',
    webPath: 'communicate',
    webTitle: 'communicate.title',
    navLabel: 'nav.communicate',
    body: lazyPage(() => import('@pages/communicate/CommunicateScreen')),
    webBadges: () => <CommunicateBadge />,
  },
  {
    id: 'telegram',
    webPath: 'telegram',
    webTitle: 'telegram.page_title',
    navLabel: 'nav.telegram',
    carTitle: 'integrations.nav_page_telegram',
    carWeb: true,
    body: lazyPage(() => import('@pages/telegram/TelegramScreen')),
    webBadges: () => <TelegramBadge />,
  },
  {
    id: 'abrp',
    webPath: 'abrp',
    webTitle: 'abrp.page_title',
    navLabel: 'nav.abrp',
    carTitle: 'integrations.nav_page_abrp',
    carWeb: true,
    body: lazyPage(() => import('@pages/abrp/AbrpScreen')),
  },
  {
    id: 'mqtt',
    webPath: 'mqtt',
    webTitle: 'mqtt.page_title',
    navLabel: 'nav.mqtt',
    carTitle: 'integrations.nav_page_mqtt',
    carWeb: true,
    body: lazyPage(() => import('@pages/mqtt/MqttScreen')),
  },
  {
    id: 'wireguard',
    webPath: 'wireguard',
    webTitle: 'wireguard.page_title',
    navLabel: 'wireguard.page_title',
    body: lazyPage(() => import('@pages/wireguard/WireGuardScreen')),
  },
  {
    id: 'bydCloud',
    webPath: 'byd-cloud',
    webTitle: 'byd_cloud.page_title',
    navLabel: 'nav.byd_cloud',
    carTitle: 'integrations.nav_page_byd_cloud',
    carWeb: true,
    body: lazyPage(() => import('@pages/bydCloud/BydCloudScreen')),
    webBadges: () => <BydCloudBadge />,
  },
  {
    id: 'safeKeep',
    webPath: 'safekeep',
    webTitle: 'safekeep.page_title',
    navLabel: 'nav.safekeep',
    carTitle: 'integrations.nav_page_safekeep',
    carWeb: true,
    body: lazyPage(() => import('@pages/safeKeep/SafeKeepScreen')),
    webBadges: () => <SafeKeepBadge />,
  },
  {
    id: 'muse',
    webPath: 'muse',
    webTitle: 'muse.page_title',
    navLabel: 'muse.nav',
    carTitle: 'integrations.nav_page_muse',
    carWeb: true,
    body: lazyPage(() => import('@pages/muse/MuseScreen')),
  },
  {
    id: 'performance',
    webPath: 'performance',
    webTitle: 'performance.page_title',
    navLabel: 'nav.performance',
    carWeb: true,
    body: lazyPage(() => import('@pages/performance/PerformanceScreen')),
    webBadges: () => <MonitorBadge />,
  },
  {
    id: 'moduleFaults',
    webPath: 'module-faults',
    webTitle: 'moduleFaults.page_title',
    navLabel: 'nav.module_faults',
    carTitle: 'diagnostics.section_module_faults',
    carWeb: true,
    body: lazyPage(() => import('@pages/moduleFaults/ModuleFaultsScreen')),
  },
  {
    id: 'adbConsole',
    webPath: 'adb-console',
    navLabel: 'nav.diagnostics_group',
    carTitle: 'diagnostics.section_adb_console',
    body: lazyPage(() => import('@pages/diagnostics/AdbConsoleScreen')),
  },
  {
    id: 'remoteDevView',
    webPath: 'remote-dev-view',
    navLabel: 'nav.remote_dev_view',
    body: lazyPage(() => import('@pages/remoteDevView/RemoteDevViewScreen')),
  },
  {
    id: 'surveillance',
    webPath: 'surveillance',
    webTitle: 'nav.surveillance',
    navLabel: 'nav.surveillance',
    carTitle: 'settings.section_surveillance',
    carWeb: true,
    body: lazyPage(() => import('@pages/surveillance/SurveillanceScreen')),
  },
  {
    id: 'recording',
    webPath: 'recording',
    webTitle: 'surveillance.tab_recording',
    navLabel: 'surveillance.tab_recording',
    carTitle: 'settings.section_recording',
    carWeb: true,
    body: lazyPage(() => import('@pages/recording/RecordingScreen')),
  },
  {
    id: 'storage',
    webPath: 'storage',
    webTitle: 'recording.tab_storage',
    navLabel: 'recording.tab_storage',
    carTitle: 'recordings.filter_section_storage',
    body: lazyPage(() => import('@pages/storage/StorageScreen')),
  },
  {
    id: 'widgetBuilder',
    webPath: 'widget-builder',
    webTitle: 'widgetBuilder.title',
    navLabel: 'widgetBuilder.nav',
    body: lazyPage(() => import('@pages/widgetBuilder/WidgetBuilderScreen')),
  },
  {
    id: 'dashboardBuilder',
    webPath: 'dashboard-builder',
    navLabel: 'dashboardBuilder.nav',
    body: classicPage('dashboard-builder'),
  },
  {
    id: 'serviceMode',
    webPath: 'service-mode',
    webTitle: 'service_mode.page_title',
    navLabel: 'nav.service_mode',
    carTitle: 'settings.section_service_mode',
    body: lazyPage(() => import('@pages/serviceMode/ServiceModeScreen')),
  },
  {
    id: 'daemons',
    webPath: 'daemons',
    webTitle: 'daemons.page_title',
    navLabel: 'nav.daemons',
    carTitle: 'daemons.hero_title',
    body: lazyPage(() => import('@pages/daemons/DaemonsScreen')),
  },
  {
    id: 'sessions',
    webPath: 'sessions',
    webTitle: 'sessions.page_title',
    navLabel: 'nav.sessions',
    body: lazyPage(() => import('@pages/sessions/SessionsScreen')),
  },
];

/** The route a web page href (e.g. "remote-access.html") opens. */
export function routeForHref(href: string): RouteDef | undefined {
  const path = href.replace(/\.html$/, '');
  return ROUTES.find(r => r.webPath === path);
}
