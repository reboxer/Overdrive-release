import type React from 'react';
import type { IconName } from '@generated/icons';

/** One screen of the app. The same screen runs in the car and in the browser. */
export interface RouteDef {
  id: string;
  /** Web page it replaces (without .html); also its browser URL path. */
  webPath: string;
  /** i18n key of the title in the browser's page header and phone header; none on pages without one. */
  webTitle?: string;
  /** i18n key of the label in the browser menu and phone header. */
  navLabel: string;
  /** The car shows it as a daemon web page (web background) rather than a native screen. */
  carWeb?: boolean;
  /** Top block of the page, shared by both platforms. */
  top?: () => React.ReactNode;
  /** A page that scrolls itself (a long list); it shows the page header and top block first. */
  body?: React.ComponentType<{ header: React.ReactNode }>;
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
}
