// Browser: how the Events page words a clip.
import type { Clip } from '@api/endpoints/recordings';
import { timeOfDay, fullDay } from '@i18n/dateText';
import { dateFormat } from '@i18n/formats';
import { clipSize } from '@i18n/bytes';
import { tr } from '@i18n/useT';

export const typeText = (c: Clip) =>
  tr(
    c.type === 'oemDashcam'
      ? 'events.badge_oem_dashcam'
      : ['sentry', 'proximity', 'replay'].includes(c.type)
      ? `events.badge_${c.type}`
      : 'events.badge_normal',
  );
const TYPE_COLOR: Record<string, string> = {
  sentry: '#FF8A7A',
  proximity: '#85CFFF',
  replay: '#FFB870',
};
export const typeColor = (type: string) => TYPE_COLOR[type] ?? '#5DDBB6';

/** "1:05 PM", or "13:05". */
export const clipTime = (c: Clip) =>
  dateFormat({ hour: 'numeric', minute: '2-digit' }).format(c.timestamp);

export const bytesText = (bytes: number | undefined) =>
  bytes === undefined || !(bytes >= 0) ? '--' : clipSize(bytes);

export function storageText(storage: string | undefined): string {
  const s = (storage ?? '').toUpperCase();
  if (s.includes('SD')) return tr('events.storage_sd_card');
  if (s.includes('USB')) return tr('events.storage_usb');
  return s ? tr('events.storage_internal') : '';
}

const NEAR = ['VERY_CLOSE', 'CLOSE', 'MID', 'FAR'];
export const distanceText = (c: Clip) => {
  const p = c.peakProximity?.toUpperCase() ?? '';
  return NEAR.includes(p) ? tr(`events.prox_${p.toLowerCase()}`) : '';
};

const SEVERITY = ['NOTICE', 'ALERT', 'CRITICAL'];
export const severityOf = (c: Clip) => {
  const s = c.peakSeverity?.toUpperCase() ?? '';
  return SEVERITY.includes(s) ? s : '';
};
export const severityText = (s: string) =>
  tr(`events.severity_${s.toLowerCase()}`);

/** What drove someone off, with how often. */
export function deterrentTexts(c: Clip): string[] {
  const flags = c.deterrentFlags ?? 0;
  const out: string[] = [];
  if (c.cloudDeterrentActions) {
    for (const [action, key] of [
      ['flash_lights', 'surveillance.deterrent_flash_option'],
      ['find_car', 'surveillance.deterrent_horn_option'],
      ['other', 'events.legend_deterrent_cloud'],
    ]) {
      const n = Number(c.cloudDeterrentActions[action]);
      if (Number.isSafeInteger(n) && n > 0) out.push(`${tr(key)} ×${n}`);
    }
  } else if (flags & 1) out.push(tr('events.legend_deterrent_cloud'));
  if (flags & 2) out.push(tr('events.legend_deterrent_screen'));
  return out;
}

export const detailsText = (c: Clip) =>
  [fullDay(c.timestamp), timeOfDay(c.timestamp), bytesText(c.size)].join(' · ');
