// Car: what the Projection page needs of the app itself (OverDriveProjection): its saved choices, app icons,
// two native screens and the parked check of the fixed map area.
import { NativeModules } from 'react-native';
import type { Edges } from '@api/endpoints/projection';

const native = NativeModules.OverDriveProjection;

export interface SavedProjection {
  scaleMode: number;
  aspectLock: boolean;
  picked: string;
  favorites: string[];
  /** Each app's window, as parts of the cluster. */
  windows: Record<string, Edges>;
}

export type MapAreaId = 'center' | 'right';
export type MapLayout = 'full' | 'small';
type MapCheck =
  | 'shown'
  | 'askOwner'
  | 'park'
  | 'map'
  | 'unavailable'
  | 'cancelled';

export interface MapArea {
  /** The cluster with a fixed map area is connected. */
  available: boolean;
  /** Allowed to display over other apps. */
  permission: boolean;
  selected: MapAreaId;
  /** Confirmed by the driver in this layout of the factory map. */
  full: boolean;
  small: boolean;
}

export const projectionNative = {
  saved: () => native.saved() as Promise<SavedProjection>,
  saveScale: (mode: number) => void native.saveScale(mode),
  saveAspectLock: (on: boolean) => void native.saveAspectLock(on),
  savePicked: (pkg: string) => void native.savePicked(pkg),
  saveFavorites: (packages: string[]) => void native.saveFavorites(packages),
  saveWindow: (pkg: string, at: Edges) => void native.saveWindow(pkg, at),
  /** package -> image address. */
  appIcons: (packages: string[]) =>
    native.appIcons(packages) as Promise<Record<string, string>>,
  openKeyboard: () => void native.openKeyboard(),
  /** Resolves false when the car has no Android screen for it. */
  openNotificationAccess: (): Promise<boolean> =>
    native.openNotificationAccess(),
  hasNotificationAccess: (): Promise<boolean> => native.hasNotificationAccess(),

  mapArea: () => native.mapArea() as Promise<MapArea>,
  selectMapArea: (id: MapAreaId) => void native.selectMapArea(id),
  checkMapArea: (layout: MapLayout, confirmed: boolean) =>
    native.checkMapArea(layout, confirmed) as Promise<MapCheck>,
  confirmMapArea: (layout: MapLayout) =>
    native.confirmMapArea(layout) as Promise<boolean>,
  cancelMapArea: () => void native.cancelMapArea(),
};
