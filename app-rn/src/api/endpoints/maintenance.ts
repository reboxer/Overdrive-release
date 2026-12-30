// Shared: /api/maintenance: what has to be done to the car again after some distance or time.
import { apiAsk } from '@api/client';

/** Distances in km; 0 for an interval that doesn't count, -1 or 0 for what was never done. */
export interface NewReminder {
  name: string;
  intervalKm: number;
  intervalMonths: number;
  lastDoneKm: number;
  lastDoneMs: number;
}
export interface Reminder extends NewReminder {
  id: string;
  /** -1: not by distance. */
  nextDueKm: number;
  /** 0: not by date. */
  nextDueMs: number;
  state: 'due' | 'soon' | 'ok';
}
export interface Maintenance {
  items: Reminder[];
  /** -1 until the car has said it. */
  odometerKm: number;
  distanceUnit: 'km' | 'mi';
}

export const maintenanceApi = {
  read: () => apiAsk<Maintenance>('/api/maintenance'),
  /** The whole list. */
  save: (items: (Reminder | NewReminder)[]) =>
    apiAsk<Maintenance>('/api/maintenance', { items }),
  /** At today's date and distance. */
  done: (id: string) => apiAsk<Maintenance>('/api/maintenance/done', { id }),
};
