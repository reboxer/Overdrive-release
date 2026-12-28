// Shared: Apply on the Storage page.
import { SignInRequired } from '@api/client';
import {
  storageApi as api,
  type StorageType,
} from '@api/endpoints/externalStorage';
import { showToast } from '@platform/toast';
import { tr } from '@i18n/useT';
import { trOr } from '@lib/storageFormat';
import {
  SECTIONS,
  isDirty,
  get,
  set,
  rt,
  type Section,
  revert,
  FIELDS,
  usbOffTitle,
  type Picks,
  commit,
} from './state';
import { syncCdr } from './cdr';
import { loadStats, loadSettings, loadTrips, loadKeepUsbPower } from './read';

export async function applyNow() {
  const sections = SECTIONS.filter(sec => isDirty(get(), sec));
  if (!sections.length || get().applying) return;
  set({ applying: true });
  rt.applyVersion++;
  const errors: { section: Section; error: unknown }[] = [];
  let rejected: { field: string }[] | null = null;
  let deleting: string | null = null;
  try {
    for (const section of sections) {
      try {
        if (section === 'trips') rejected = await commitTrips();
        else {
          const data = await commitSettings(section);
          const c = data.cleanup;
          if (c && section === 'surveillance' && c.surveillanceToDelete)
            deleting = tr('surveillance.settings_applied_deleting', {
              files: c.surveillanceFilesEstimate,
              size: c.surveillanceToDelete,
            });
          else if (c && section === 'recordings' && c.recordingsToDelete)
            deleting = tr('recording.settings_applied_deleting', {
              files: c.recordingsFilesEstimate,
              size: c.recordingsToDelete,
            });
        }
      } catch (error) {
        if (error instanceof SignInRequired) throw error;
        errors.push({ section, error });
      }
    }
  } finally {
    set({ applying: false });
  }
  syncCdr();
  // Clean-up may run after a limit change: read what the car now holds.
  setTimeout(() => rt.alive && loadStats().catch(() => {}), 1000);
  if (sections.some(s => s !== 'trips')) loadSettings().catch(() => {});
  if (sections.includes('trips')) loadTrips().catch(() => {});

  if (errors.length) {
    const first = errors[0];
    const message = first.error instanceof Error ? first.error.message : '';
    showToast(
      first.section === 'surveillance'
        ? tr('surveillance.save_failed', {
            error: message || tr('errors.generic'),
          })
        : tr('recording.save_settings_failed'),
      'error',
    );
  } else if (rejected) {
    const labels: Record<string, string> = {
      storageType: 'trip.settings.storage_location',
      storageLimitMb: 'trip.settings.storage_limit',
    };
    const fields = rejected
      .map(r =>
        labels[r.field] ? trOr(labels[r.field], null, r.field) : r.field,
      )
      .join(', ');
    showToast(
      trOr(
        'trip.values_rejected',
        { fields },
        `Some values rejected: ${fields}`,
      ),
      'warn',
    );
  } else {
    showToast(deleting || tr('recording.settings_applied'), 'success');
  }
}

/** POSTs the reply's `success` or throws its error, restoring the section's saved picks. */
async function postSection<T extends { success?: boolean; error?: string }>(
  section: Section,
  send: () => Promise<{ ok: boolean; data: T | null }>,
): Promise<T> {
  let reply: { ok: boolean; data: T | null };
  try {
    reply = await send();
  } catch (e) {
    if (e instanceof SignInRequired) throw e;
    throw new Error(
      trOr(
        'offline.car_unreachable',
        null,
        "Can't reach the car. The command may not have been delivered.",
      ),
    );
  }
  const data = reply.data;
  if (!reply.ok || !data || data.success !== true) {
    revert(section);
    throw new Error(
      data?.error || trOr('errors.generic', null, 'Something went wrong'),
    );
  }
  return data;
}

async function commitSettings(section: Section) {
  const s = get();
  const [typeKey, limitKey] = FIELDS[section];
  const body: Record<string, unknown> = {};
  if (s.config[typeKey] !== s.saved[typeKey]) body[typeKey] = s.config[typeKey];
  if (s.config[limitKey] !== s.saved[limitKey])
    body[limitKey] = s.config[limitKey];
  // USB power may have been turned off on another page since the pick.
  if (
    section === 'surveillance' &&
    body[typeKey] &&
    body[typeKey] !== 'INTERNAL'
  ) {
    await loadKeepUsbPower();
    const off = usbOffTitle(get());
    if (off) {
      revert(section);
      throw new Error(off);
    }
  }
  const data = await postSection(section, () => api.saveSettings(body));
  const reply = data as Record<string, unknown>;
  const config = { ...get().config } as Record<string, unknown>;
  if (typeof reply[limitKey] === 'number') config[limitKey] = reply[limitKey];
  if (reply[typeKey]) config[typeKey] = reply[typeKey];
  set({ config: config as unknown as Picks });
  commit(section);
  const active = reply[`${typeKey}Active`] as StorageType | undefined;
  const path = reply[
    section === 'surveillance' ? 'surveillancePath' : 'recordingsPath'
  ] as string | undefined;
  const infoKey = section === 'surveillance' ? 'survInfo' : 'recInfo';
  set(st => ({
    [infoKey]: {
      ...st[infoKey],
      ...(active ? { activeType: active } : {}),
      ...(path ? { path } : {}),
    },
  }));
  return data;
}

async function commitTrips() {
  const s = get();
  const body: Record<string, unknown> = {};
  if (s.config.tripsStorageType !== s.saved.tripsStorageType)
    body.storageType = s.config.tripsStorageType;
  if (s.config.tripsLimitMb !== s.saved.tripsLimitMb)
    body.storageLimitMb = s.config.tripsLimitMb;
  const data = await postSection('trips', () => api.saveTrips(body));
  // An unavailable volume keeps the old type and a limit may be clamped: adopt what the car kept.
  set(st => ({
    config: {
      ...st.config,
      ...(data.appliedType ? { tripsStorageType: data.appliedType } : {}),
      ...(typeof data.appliedLimitMb === 'number'
        ? { tripsLimitMb: data.appliedLimitMb }
        : {}),
    },
  }));
  commit('trips');
  return data.rejected?.length ? data.rejected : null;
}
