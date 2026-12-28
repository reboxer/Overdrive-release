// Shared: the Google Maps key, its limits and its features, as road-sense.js handles them.
import { useState } from 'react';
import { dropReads, readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import {
  navMapApi,
  type GoogleApi,
  type GoogleProbe,
  type GoogleSettings,
  type GoogleSku,
  type GoogleStatus,
} from '@api/endpoints/navMap';
import { showToast } from '@platform/toast';
import { inTurn, say, toastFailed, toastSaved } from './roadSenseStore';

export const APIS: GoogleApi[] = ['tiles', 'routes', 'places', 'geocode'];

const ERRORS: Record<string, string> = {
  terms_required: 'google_terms_required',
  invalid_format: 'google_key_format',
  invalid_key: 'google_key_rejected',
  no_key: 'google_no_key',
  budget_required: 'google_budget_required',
  budget_min: 'google_budget_min',
};
export function toastGoogle(code?: string) {
  if (code && ERRORS[code]) showToast(say(ERRORS[code]), 'error');
  else toastFailed();
}

const needsAttention = (p?: GoogleProbe | null) =>
  APIS.some(a => /^(disabled|denied)$/.test(p?.apiState?.[a] ?? ''));

/** The day the usage was counted for has ended. */
export const dayOver = (s: GoogleStatus) => {
  const reset = Number(s.usage?.resetAtMs);
  return reset > 0 && reset <= Date.now();
};
export const apiOf = (sku: GoogleSku): GoogleApi =>
  sku === 'autocomplete' || sku === 'placeDetails' || sku === 'textSearch'
    ? 'places'
    : sku === 'routesTraffic'
    ? 'routes'
    : sku;
/** Google features are paused for this one until its limit resets. */
export function paused(s: GoogleStatus, api: GoogleApi) {
  const latch = s.usage?.latches?.[api];
  if (!latch || latch.reason !== 'quota' || dayOver(s)) return false;
  const until = Number(latch.untilMs);
  return !(until > 0) || until > Date.now();
}

export function badge(s: GoogleStatus | null) {
  if (!s?.hasKey) return 'unset';
  if (!s.enabled) return 'off';
  if (needsAttention(s)) return 'attention';
  return APIS.some(a => paused(s, a)) ? 'limit' : 'active';
}

/** Dollars typed, in cents. */
export function toCents(text: string): number | null {
  const dollars = Number(text.trim().replace(',', '.'));
  if (!(dollars > 0) || !Number.isFinite(dollars)) return null;
  return Math.min(1_000_000, Math.round(dollars * 100));
}

const GOOGLE = ['googleMaps'];

export function useGoogle() {
  const { data, failed } = useRead(GOOGLE, navMapApi.google);
  const status: GoogleStatus | null = !failed && data?.success ? data : null;
  /** What the last Save or Test found. */
  const [probe, setProbe] = useState<GoogleProbe | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async <T extends { success: boolean; error?: string }>(
    write: () => Promise<T>,
    done: (reply: T) => void,
  ) => {
    setBusy(true);
    await dropReads(GOOGLE);
    const reply = await inTurn(write);
    if (reply?.success) done(reply);
    else toastGoogle(reply?.error);
    await readAgain(GOOGLE);
    setBusy(false);
    return !!reply?.success;
  };
  const checked = (reply: GoogleProbe, good: string, attention: string) => {
    if (reply.apiState) setProbe(reply);
    if (needsAttention(reply)) showToast(say(attention), 'error');
    else showToast(say(good), 'success');
  };

  return {
    status,
    probe:
      probe ??
      (status?.hasKey && Number(status.validatedMs) > 0 ? status : null),
    busy,
    set: (settings: GoogleSettings) =>
      run(() => navMapApi.setGoogle(settings), toastSaved),
    async save(
      apiKey: string,
      acceptTerms: boolean,
      pricing: 'global' | 'india',
    ) {
      if (!apiKey) {
        showToast(say('google_key_required'), 'error');
        return false;
      }
      if (!/^AIza[A-Za-z0-9_-]{35}$/.test(apiKey)) {
        toastGoogle('invalid_format');
        return false;
      }
      if (!status?.termsAccepted && !acceptTerms) {
        toastGoogle('terms_required');
        return false;
      }
      return run(
        () => navMapApi.setupGoogle({ apiKey, acceptTerms, pricing }),
        r => checked(r, 'google_saved', 'google_saved_attention'),
      );
    },
    test: () =>
      run(navMapApi.testGoogle, r =>
        checked(r, 'google_test_done', 'google_test_attention'),
      ),
    clear: () =>
      run(navMapApi.clearGoogle, () => {
        setProbe(null);
        showToast(say('google_cleared'), 'success');
      }),
  };
}
