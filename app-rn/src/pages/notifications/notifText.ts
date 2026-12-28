// Shared: names for categories and severities. The car sends English; the app's text goes by the category's id.
import type { NotifCategory } from '@api/endpoints/notification';
import i18next from '@i18n';
import { timeOfDay, shortDay } from '@i18n/dateText';
import { tr } from '@i18n/useT';

const slug = (id: string) => id.replace(/[^A-Za-z0-9]+/g, '_');
const known = (key: string, fallback: string) =>
  i18next.exists(key) ? tr(key) : fallback;

export const categoryLabel = (c: NotifCategory) =>
  known(`notif.category_labels.${slug(c.id)}`, c.label || c.id);

/** What it is about, or what sets it off when the car sends no note. */
export const categoryNote = (c: NotifCategory) =>
  known(`notif.category_notes.${slug(c.id)}`, c.note ?? '') ||
  known(`notif.category_descriptions.${slug(c.id)}`, '');

export const groupLabel = (group?: string) =>
  known(
    `notif.category_groups.${slug(group || 'other').toLowerCase()}`,
    group || tr('notiflog.group_other'),
  );

export const severityName = (severity?: string) =>
  known(`notif.severity_names.${slug(severity || 'info')}`, severity || 'info');

export const severityHelp = (severity?: string) =>
  tr(
    `notif.sev_${
      ['critical', 'warn', 'auto'].includes(severity ?? '') ? severity : 'info'
    }`,
  );

/** Today only the time, else the day too. */
export function notifTime(ms: number): string {
  const time = timeOfDay(ms);
  return new Date(ms).toDateString() === new Date().toDateString()
    ? time
    : `${shortDay(ms)} · ${time}`;
}
