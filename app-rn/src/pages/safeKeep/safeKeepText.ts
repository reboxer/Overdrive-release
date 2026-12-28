// Shared: SafeKeep's words for what the car reports.
import type {
  CarNetwork,
  Storage,
  StorageState,
} from '@api/endpoints/safeKeep';
import i18next from '@i18n';
import { sizeText } from '@i18n/bytes';
import { tr } from '@i18n/useT';

export const sk = (key: string, vars: Record<string, string | number> = {}) =>
  tr(`safekeep.${key}`, vars);

export function ago(at?: number): string {
  if (!at) return sk('never');
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  if (s < 60) return sk('just_now');
  if (s < 3600) return sk('min_ago', { n: Math.round(s / 60) });
  if (s < 86400) return sk('h_ago', { n: Math.round(s / 3600) });
  return sk('d_ago', { n: Math.round(s / 86400) });
}

export const clock = (at: number) =>
  new Date(at).toLocaleTimeString(i18next.language, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

/** "3 March", from 2026-03-03. */
export function dayText(iso = ''): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(i18next.language, {
    day: 'numeric',
    month: 'long',
  });
}

/** Why something waits; codes that share a text. */
const REASONS: Record<string, string> = {
  hotspot_is_mobile: 'r_hotspot',
  conditions_not_met: 'r_conditions',
  clock_not_set: 'r_clock',
  CLOCK_SKEW: 'r_clock',
  on_only_mode: 'r_on_only',
  parked_time_cap: 'r_parked_cap',
  event_recording: 'r_event',
  paused_by_user: 'r_paused',
  dest_needs_auth: 'r_needs_auth',
  dest_quota_full: 'r_quota_full',
  LOCAL_IO: 'r_local_io',
  paused: 'r_paused_generic',
  stopping: 'r_paused_generic',
  disabled: 'disabled',
  NETWORK: 'r_network',
  SESSION_GONE: 'r_restarting',
  PERMANENT: 'r_refused',
  CONFLICT: 'r_conflict',
  unrouted: 'r_skipped_unrouted',
  empty: 'r_skipped_empty',
  user: 'r_skipped_user',
};

/** Undefined for a code without a text. */
function knownReason(code: string): string | undefined {
  const key = REASONS[code] ?? `r_${code}`;
  return i18next.exists(`safekeep.${key}`) ? sk(key) : undefined;
}
export const reasonText = (code = '') =>
  code && (knownReason(code) ?? code.replace(/_/g, ' '));
export const queueError = (code = '', error = '') =>
  (code && knownReason(code)) || error;

export const isNextcloud = (d: Storage) => d.params?.mode === 'nextcloud';
export const typeName = (d: Storage) =>
  sk(`p_${isNextcloud(d) ? 'nextcloud' : d.type}`);
/** Signed in through the storage's own page, with nothing to type here. */
export const signsInOnline = (d: Storage) =>
  d.type === 'gdrive' || d.type === 'onedrive' || d.type === 'dropbox';

export const quotaText = (q: { used: number; total: number }) =>
  sk('quota_used', { used: sizeText(q.used), total: sizeText(q.total) });

export function storageError(s: StorageState, d?: Storage): string {
  if (s.lastError === 'google_testing_expired')
    return sk('google_testing_expired');
  if (s.state === 'needs_auth' && d?.type !== 's3' && d?.type !== 'sftp')
    return sk('r_needs_auth');
  if (s.state === 'quota_full') return sk('r_quota_full');
  return s.lastError ?? '';
}

export function networkText(n: CarNetwork = {}): string {
  switch (n.transport) {
    case 'wifi':
      return n.phoneHotspot
        ? sk('net_hotspot')
        : sk('net_wifi') + (n.ssid ? ` “${n.ssid}”` : '');
    case 'cellular':
      return sk('net_mobile');
    case 'ethernet':
      return sk('net_ethernet');
    case 'none':
      return sk('net_offline');
    default:
      return sk('net_other');
  }
}
export const routeText = (route?: string) =>
  route ? sk(route === 'proxy' ? 'via_proxy' : 'direct') : '';
