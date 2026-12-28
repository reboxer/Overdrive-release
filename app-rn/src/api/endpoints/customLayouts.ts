// Shared: the full driver cluster (no maker bars); cars and builds without it answer 404.
import { apiChange, apiGet } from '@api/client';

export interface Carrier {
  state?:
    | 'unknown'
    | 'unavailable'
    | 'notInstalled'
    | 'pendingRestart'
    | 'active'
    | 'error';
  busy?: boolean;
  restartRecommended?: boolean;
  config?: { removeOemBars?: boolean; hideVehicleIcons?: boolean };
}
type Reply = { carrier?: Carrier };

export const customLayoutsApi = {
  carrier: () => apiGet<Reply>('/api/custom-layouts/carrier'),
  setCarrier: (config: NonNullable<Carrier['config']>) =>
    apiChange<Reply>('POST', '/api/custom-layouts/carrier/config', config),
  restoreCarrier: () =>
    apiChange<Reply>('POST', '/api/custom-layouts/carrier/restore', {}),
};
