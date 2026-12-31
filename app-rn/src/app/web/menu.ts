// Browser: the menu's groups and pages, in order. A page's name comes from its route.
import type { LineArt } from '@components/icons/LineIcon';
import {
  AboutIcon,
  AbrpIcon,
  AssistantIcon,
  AutomationsIcon,
  BydCloudIcon,
  ChargingIcon,
  CommunicateIcon,
  DaemonsIcon,
  DashboardBuilderIcon,
  DashboardIcon,
  EventsIcon,
  GroupIntegrationsIcon,
  GroupSettingsIcon,
  KeyMappingIcon,
  LiveViewIcon,
  MaintenanceIcon,
  ModuleFaultsIcon,
  MqttIcon,
  MuseIcon,
  NetworkIcon,
  NotificationsIcon,
  ParkingIcon,
  PerformanceIcon,
  RecordingIcon,
  RemoteAccessIcon,
  RemoteDevViewIcon,
  RoadSenseIcon,
  SafekeepIcon,
  SeatPositionsIcon,
  ServiceModeIcon,
  SessionsIcon,
  StorageIcon,
  SurveillanceIcon,
  TelegramIcon,
  TripsIcon,
  VehicleControlIcon,
  WidgetBuilderIcon,
  WidgetsIcon,
  WireguardIcon,
} from '@components/icons/lineIcons';

export interface MenuLink {
  /** The page's id in navigation/routes. */
  route: string;
  icon: LineArt;
  /** Left out of the new interface's simple menu. */
  advanced?: true;
}

export interface MenuGroup {
  /** Text key. */
  title: string;
  /** plain: always open. fold: closed unless it holds the open page. divider: a line instead of a title. */
  kind: 'plain' | 'fold' | 'divider';
  icon?: LineArt;
  links: MenuLink[];
}

export const MENU: MenuGroup[] = [
  {
    title: 'nav.overview_group',
    kind: 'plain',
    links: [
      { route: 'dashboard', icon: DashboardIcon },
      { route: 'assistant', icon: AssistantIcon, advanced: true },
      { route: 'live', icon: LiveViewIcon },
      { route: 'communicate', icon: CommunicateIcon },
      { route: 'recordings', icon: EventsIcon },
      { route: 'parking', icon: ParkingIcon },
    ],
  },
  {
    title: 'nav.vehicle_group',
    kind: 'plain',
    links: [
      { route: 'vehicle', icon: VehicleControlIcon },
      { route: 'proximity', icon: RemoteAccessIcon },
      { route: 'trips', icon: TripsIcon },
      { route: 'charging', icon: ChargingIcon },
      { route: 'maintenance', icon: MaintenanceIcon },
      { route: 'seatPositions', icon: SeatPositionsIcon },
      { route: 'automations', icon: AutomationsIcon, advanced: true },
      { route: 'keyMapping', icon: KeyMappingIcon, advanced: true },
    ],
  },
  {
    title: 'nav.integrations_group',
    kind: 'fold',
    icon: GroupIntegrationsIcon,
    links: [
      { route: 'telegram', icon: TelegramIcon },
      { route: 'abrp', icon: AbrpIcon, advanced: true },
      { route: 'mqtt', icon: MqttIcon, advanced: true },
      { route: 'wireguard', icon: WireguardIcon, advanced: true },
      { route: 'bydCloud', icon: BydCloudIcon },
      { route: 'safeKeep', icon: SafekeepIcon },
      { route: 'muse', icon: MuseIcon },
    ],
  },
  {
    title: 'nav.diagnostics_group',
    kind: 'fold',
    icon: PerformanceIcon,
    links: [
      { route: 'performance', icon: PerformanceIcon, advanced: true },
      { route: 'moduleFaults', icon: ModuleFaultsIcon },
      { route: 'network', icon: NetworkIcon, advanced: true },
      { route: 'remoteDevView', icon: RemoteDevViewIcon, advanced: true },
    ],
  },
  {
    title: 'nav.settings_group',
    kind: 'fold',
    icon: GroupSettingsIcon,
    links: [
      { route: 'surveillance', icon: SurveillanceIcon },
      { route: 'recording', icon: RecordingIcon },
      { route: 'storage', icon: StorageIcon },
      { route: 'roadSense', icon: RoadSenseIcon, advanced: true },
      { route: 'widgets', icon: WidgetsIcon },
      { route: 'widgetBuilder', icon: WidgetBuilderIcon, advanced: true },
      { route: 'dashboardBuilder', icon: DashboardBuilderIcon },
      { route: 'notifications', icon: NotificationsIcon },
      { route: 'serviceMode', icon: ServiceModeIcon },
      { route: 'daemons', icon: DaemonsIcon, advanced: true },
      { route: 'sessions', icon: SessionsIcon },
    ],
  },
  {
    title: 'nav.about_group',
    kind: 'divider',
    links: [{ route: 'about', icon: AboutIcon }],
  },
];

/** The phone's bottom bar: these four, then More. */
export const BOTTOM_ROUTES = ['dashboard', 'live', 'recordings', 'trips'];
