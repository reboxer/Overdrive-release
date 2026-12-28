// Line icons the browser chrome draws (web/shared/app-shell.js and theme.js).
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  FuelIcon,
  GlobeIcon,
  HouseIcon,
  MenuIcon,
  MoonIcon,
  RefreshCwIcon,
  SearchIcon,
  SunIcon,
  WifiIcon,
  WifiOffIcon,
  XIcon,
  ZapIcon,
} from '@components/icons/lucide';

export const WEB_ICONS = {
  search: SearchIcon,
  chevronDown: ChevronDownIcon,
  sun: SunIcon,
  moon: MoonIcon,
  halfSun:
    '<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  check: CheckIcon,
  close: XIcon,
  cell: '<rect x="2" y="17" width="4" height="5"/><rect x="7" y="12" width="4" height="10"/><rect x="12" y="7" width="4" height="15"/><rect x="17" y="2" width="4" height="20"/>',
  netOff: WifiOffIcon,
  home: HouseIcon,
  range: '<path d="M12 2v20M2 12h20"/>',
  bolt: ZapIcon,
  pump: FuelIcon,
  back: ArrowLeftIcon,
  menu: MenuIcon,
  globe: GlobeIcon,
  update: RefreshCwIcon,
  battery12v:
    '<rect x="6" y="7" width="12" height="10" rx="1"/><path d="M6 10H4a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h2"/><path d="M18 10h2a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-2"/>',
  net: WifiIcon,
};
