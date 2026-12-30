// Shared: the RoadSense page's calls: its settings, the chime, stored hazards and the blind-spot view.
import { apiChange, apiGet, apiRaw } from '@api/client';

export type Section =
  | 'roadSense'
  | 'blindspot'
  | 'navMap'
  | 'projection'
  | 'reverseView'
  | 'surveillance';
export type Raw = Record<string, unknown>;

/** Sent and forgotten: a live adjustment that the next one replaces. */
const send = (path: string) =>
  apiRaw(path, { method: 'POST' }).catch(() => undefined);

export const roadSenseApi = {
  settings: () =>
    apiGet<{
      success?: boolean;
      config?: Partial<Record<Section, Raw>>;
      rearViewSupported?: boolean;
    }>('/api/settings/unified'),
  save: (section: Section, data: Raw) =>
    apiChange('POST', '/api/settings/unified', { section, data }),
  testChime: (channel: string, volumePercent: number) =>
    apiChange<{ dispatched: boolean }>('POST', '/api/roadsense/test-chime', {
      severity: 'severe',
      channel,
      volumePercent,
    }),
  deleteLocal: () => apiChange('POST', '/api/roadsense/delete-local', {}),
  deleteCloud: () => apiChange('POST', '/api/roadsense/delete-cloud', {}),
  /** Which side the blind-spot view shows: 7 left, 8 right. */
  view: (view: 7 | 8) => send(`/api/bs/view/${view}`),
  /** Shows values without saving them; none goes back to the saved ones. */
  live: (values?: Record<string, number>) =>
    send(
      '/api/bs/live' +
        (values
          ? '?' +
            Object.entries(values)
              .map(([k, v]) => `${k}=${v}`)
              .join('&')
          : ''),
    ),
  align: (values: number[]) => send(`/api/stream/bs/${values.join('/')}`),
};
