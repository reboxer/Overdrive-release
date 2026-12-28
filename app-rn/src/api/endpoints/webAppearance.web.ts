// Browser: the look and language the car remembers for browsers, for when its address changes. The car app has its own.
import type { ThemeChoice } from '@platform/appearanceTypes';
import { apiGet, apiPost } from '@api/client';

const PATH = '/api/settings/appearance';

/** locale 'auto': none was picked. */
export interface WebAppearance {
  theme: ThemeChoice;
  locale: string;
  newInterface: boolean;
  advanced: boolean;
}

export const getWebAppearance = () => apiGet<Partial<WebAppearance>>(PATH);
export const saveWebAppearance = (change: Partial<WebAppearance>) =>
  apiPost<Partial<WebAppearance>>(PATH, change);
