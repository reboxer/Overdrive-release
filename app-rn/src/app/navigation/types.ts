import type React from 'react';
import type { IconName } from '@generated/icons';

/** One screen of the app. The same screen runs in the car and in the browser. */
export interface RouteDef {
  id: string;
  /** Web page it replaces (without .html); also its browser URL path. */
  webPath: string;
  /** i18n key of the title in the browser's page header and phone header; none on pages without one. */
  webTitle?: string;
  /** i18n key of a line under that title. */
  webSubtitle?: string;
  /** i18n key of the label in the browser menu and phone header. */
  navLabel: string;
  /** The car shows it as a daemon web page (web background) rather than a native screen. */
  carWeb?: boolean;
  /** Its name over the page in the car, when another page opens it; the menu's label otherwise. */
  carTitle?: string;
  /** Its address in the browser opens the dashboard. */
  carOnly?: boolean;
  /** What is under the page's header; none on pages that aren't ported. */
  body?: React.ComponentType;
  /** Badges at the right of the browser page header. */
  webBadges?: () => React.ReactNode;
}

/** A row of the car's navigation rail. */
interface CarRailRow {
  /** A page's id, or 'map': the map is a native screen of its own. */
  route: string;
  icon: IconName;
  /** Android string resource name, as the classic rail. */
  label: string;
  /** Only in the new interface's simple menu, where the row that leads to this page is left out. */
  simpleOnly?: boolean;
}

/** section: Android string resource name of a rail header. */
export type CarRailEntry = CarRailRow | { section: string };

/** An entry of the browser menu, as app-shell.js defines it. */
export interface WebNavEntry {
  href?: string;
  label?: string;
  group?: string;
  i18n?: string;
  svg?: string;
  browserOnly?: boolean;
  /** Left out of the new interface's simple menu. */
  advanced?: boolean;
}

/** A tab of a page, or a setting on it (with its tab's name in tabKey). */
export interface SearchEntry {
  href: string;
  tab?: string;
  key: string;
  tabKey?: string;
  setting?: true;
  /** Not in the new interface's Simple mode. */
  adv?: true;
  /** Only in this interface. */
  ui?: 'new' | 'classic';
}
