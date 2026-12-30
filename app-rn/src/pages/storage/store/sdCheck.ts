// Shared: whether the SD card can be formatted.
import { storageApi as api } from '@api/endpoints/externalStorage';
import { tr } from '@i18n/useT';
import { trOr } from '@lib/storageFormat';
import { get, rt, patchSd } from './state';

interface Refusal {
  reasonCode?: string;
  code?: string;
  error?: string;
}

/** What the car says is for its log; a refused Face ID or fingerprint check comes in the app's language. */
export const sdReason = (d: Refusal | null) =>
  d?.error && d.code?.startsWith('step_up_')
    ? d.error
    : trOr(
        `storage.sd_format_reason_${d?.reasonCode || 'generic'}`,
        null,
        tr('storage.sd_format_failed'),
      );

/** A read-only identity check before the format control becomes usable. */
export async function checkSdFormat() {
  const sd = get().sd;
  if (sd.checking || sd.polling) return;
  const seq = ++rt.sdSeq;
  patchSd({
    checking: true,
    eligible: false,
    retryable: false,
    eligibility: tr('storage.sd_format_checking'),
  });
  try {
    const reply = await api.formatTarget();
    if (seq !== rt.sdSeq) return;
    const t = reply.data;
    const eligible = !!(
      get().volumes.sdCardAvailable &&
      reply.ok &&
      t?.success === true &&
      t.identityVerifiable === true &&
      t.uuid &&
      t.identityToken &&
      (t.capacityBytes ?? 0) > 0
    );
    const code = t?.reasonCode;
    patchSd({
      eligible,
      retryable:
        !eligible &&
        (!t ||
          !code ||
          code === 'storage_busy' ||
          code === 'generic' ||
          code === 'changed'),
      eligibility: eligible
        ? ''
        : t
        ? sdReason(t)
        : tr('storage.sd_format_preview_failed'),
    });
  } catch {
    if (seq === rt.sdSeq)
      patchSd({
        retryable: true,
        eligibility: tr('storage.sd_format_preview_failed'),
      });
  } finally {
    if (seq === rt.sdSeq) patchSd({ checking: false });
  }
}
