// Shared: deleting and exporting a trip, from the list or its detail page.
import {
  deleteTrip,
  tripExportPath,
  type ExportFormat,
  type Trip,
} from '@api/endpoints/trip';
import { tr } from '@i18n/useT';
import { saveAndTell } from '@hooks/saveAndTell';
import { showToast } from '@platform/toast';
import { showDialog } from '@components/dialog/dialog';

/** Asks first; true when the trip is gone. */
export async function askDeleteTrip(id: Trip['id']): Promise<boolean> {
  let gone = false;
  await showDialog({
    title: tr('trip.delete_trip_title'),
    message: tr('trip.delete_confirm'),
    actions: [
      { id: 'cancel', label: tr('common.cancel') },
      {
        id: 'delete',
        label: tr('common.delete'),
        primary: true,
        danger: true,
        onPress: async () => {
          gone = await deleteTrip(id).catch(() => false);
          if (!gone) showToast(tr('trip.delete_failed'), 'error');
        },
      },
    ],
  });
  return gone;
}

export async function askExportTrip(id: Trip['id']): Promise<void> {
  const save = async (format: ExportFormat) => {
    await saveAndTell(
      tripExportPath(id, format),
      `trip-${id}.${format}`,
      'trip.detail',
    );
  };
  await showDialog({
    title: tr('trip.detail.export_title'),
    message: tr('trip.detail.export_desc'),
    actions: [
      { id: 'close', label: tr('common.close'), start: true },
      { id: 'csv', label: 'CSV', onPress: () => save('csv') },
      { id: 'kml', label: 'KML', onPress: () => save('kml') },
      {
        id: 'gpx',
        label: 'GPX',
        primary: true,
        onPress: () => save('gpx'),
      },
    ],
  });
}
