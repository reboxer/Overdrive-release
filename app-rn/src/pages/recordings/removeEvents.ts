// Shared: deleting events, each with its windshield videos, and one video of an event.
import { recordingsApi, type Clip } from '@api/endpoints/recordings';
import { showDialog } from '@components/dialog/dialog';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { isEvent, overlaps, partnersOf } from './events';

/** The car takes this many events at a time. */
export const MOST_EVENTS = 100;

const ask = async (title: string, message: string, confirm: string) =>
  (await showDialog({
    icon: 'delete',
    title,
    message,
    actions: [
      { id: 'cancel', label: tr('common.cancel') },
      { id: 'delete', label: confirm, danger: true },
    ],
  })) === 'delete';

/** Events mode deletes in one call, so all of them need an id. */
export const asEvents = (clips: Clip[]) =>
  clips.some(isEvent) && clips.every(c => c.id);

/** True when something may have changed. */
export async function removeEvents(events: Clip[]): Promise<boolean> {
  const one = events.length === 1;
  const over = events.some(overlaps);
  const yes = await ask(
    one
      ? tr('events.delete_event_title')
      : tr('events.delete_events_title', { count: events.length }),
    tr(
      one
        ? `events.delete_event_body${over ? '_overlap' : ''}`
        : `events.delete_events_body${over ? '' : '_plain'}`,
    ),
    tr(one ? 'events.delete_event_confirm' : 'common.delete'),
  );
  if (!yes) return false;
  // Only the windshield videos on screen: one that joined since then stays.
  const partners = events.flatMap(e => partnersOf(e).flatMap(p => p.id ?? []));
  const r = await recordingsApi
    .removeEvents(
      events.map(e => e.id!),
      partners,
    )
    .catch(() => null);
  const status = r?.results?.[0]?.status;
  if (!r?.success || (one && status === 'failed')) {
    showToast(tr('events.event_delete_failed'), 'error');
    return false;
  }
  const deleted = (r.deleted ?? 0) + (r.gone ?? 0);
  if (!one && r.failed)
    showToast(
      tr('events.batch_deleted_with_failures', { deleted, failed: r.failed }),
      'warn',
    );
  else if (!one)
    showToast(tr('events.events_deleted', { count: deleted }), 'success');
  else if (status !== 'partial')
    showToast(tr('events.event_deleted'), 'success');
  if (one ? status === 'partial' : r.partial)
    showToast(tr('events.event_front_left'), 'warn');
  return true;
}

/** One video of an event: the 360° one, or its windshield ones. */
export async function removeOneVideo(
  event: Clip,
  front: boolean,
  /** The answer was yes. */
  onYes?: () => void,
): Promise<boolean> {
  const which = front ? 'front' : '360';
  const yes = await ask(
    tr(`events.delete_${which}_only_title`),
    tr(
      `events.delete_${which}_only_body${
        front && overlaps(event) ? '_overlap' : ''
      }`,
    ),
    tr('events.delete_video_confirm'),
  );
  if (!yes) return false;
  onYes?.();
  const partners = partnersOf(event);
  const r = await (!front
    ? recordingsApi.remove(event)
    : partners.length === 1
    ? recordingsApi.remove(partners[0])
    : recordingsApi.removeMany(partners)
  ).catch(() => null);
  const ok = r?.success === true && !('failed' in r && r.failed);
  showToast(
    tr(
      !ok
        ? 'events.alert_delete_failed_generic'
        : front
        ? 'events.toast_front_deleted'
        : 'events.toast_deleted',
    ),
    ok ? 'success' : 'error',
  );
  return r?.success === true;
}
