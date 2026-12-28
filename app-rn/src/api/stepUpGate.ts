// Shared: the car's answers about its Face ID or fingerprint lock (auth.js). One that asks for a confirmation is
// confirmed here and the request sent once more; the others get their text in the app's language.
import { tr } from '@i18n/useT';
import { canConfirm, confirmWithPasskey } from '@platform/passkey';
import type { StepUpRequest } from '@platform/passkeyTypes';

const TEXT: Record<string, string> = {
  step_up_cancelled: 'cancelled',
  step_up_busy: 'waiting',
  step_up_failed: 'prompt_failed',
  step_up_needs_secure_link: 'needs_secure_link_action',
  step_up_car_only: 'car_only',
  step_up_remote_view: 'remote_view_action',
  step_up_wrong_code: 'wrong_code',
  step_up_too_many_codes: 'too_many_codes',
  step_up_code_expired: 'pair_expired',
  step_up_already_added: 'already_added',
  step_up_no_phone: 'enable_needs_phone',
  step_up_store_unreadable: 'store_unreadable',
  step_up_too_many: 'too_many_phones',
  step_up_unknown_phone: 'unknown_phone',
  step_up_link_checking: 'link_checking',
  step_up_error: 'error_generic',
  step_up_save_failed: 'error_generic',
};
/** Said while adding a phone, these are not about an action. */
const REGISTERING: Record<string, string> = {
  step_up_needs_secure_link: 'need_secure_link',
  step_up_failed: 'error_generic',
};

const reply = (status: number, body: object) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const refuse = (code: string, text = TEXT[code]) => {
  const message = tr(`stepup.${text}`);
  return reply(403, { success: false, code, error: message, message });
};

let asking = false;

async function confirmAndRetry(
  info: StepUpRequest | undefined,
  retry: (confirmation: string) => Promise<Response>,
): Promise<Response> {
  if (!info?.challengeId || !info.publicKey) return refuse('step_up_failed');
  if (!canConfirm()) return refuse('step_up_failed', 'not_supported');
  if (asking) return refuse('step_up_busy');
  asking = true;
  try {
    const confirmation = await confirmWithPasskey(info);
    return confirmation === null
      ? refuse('step_up_cancelled')
      : await retry(confirmation);
  } catch (e) {
    const name = (e as Error)?.name;
    if (name === 'NotAllowedError' || name === 'AbortError')
      return refuse('step_up_cancelled');
    if (name === 'NotSupportedError')
      return refuse('step_up_failed', 'not_supported');
    return refuse('step_up_failed');
  } finally {
    asking = false;
  }
}

export async function passStepUp(
  path: string,
  resp: Response,
  /** Absent once it was confirmed: it is never asked twice. */
  retry?: (confirmation: string) => Promise<Response>,
): Promise<Response> {
  if (resp.ok) return resp;
  type Refusal = {
    code?: unknown;
    error?: unknown;
    message?: string;
    stepUp?: StepUpRequest;
  };
  const data: Refusal | null = await resp
    .clone()
    .json()
    .catch(() => null);
  const code = typeof data?.code === 'string' ? data.code : data?.error;
  if (typeof code !== 'string' || !code.startsWith('step_up_')) return resp;
  if (resp.status === 428 && code === 'step_up_required') {
    if (!canConfirm.secure) return refuse('step_up_needs_secure_link');
    return retry
      ? passStepUp(path, await confirmAndRetry(data?.stepUp, retry))
      : refuse('step_up_failed');
  }
  let text =
    (path.startsWith('/api/stepup/register/') && REGISTERING[code]) ||
    TEXT[code];
  if (code === 'step_up_wrong_code' && /too many/i.test(data?.message ?? ''))
    text = 'too_many_codes';
  const message = text ? tr(`stepup.${text}`) : data?.message || code;
  return reply(resp.status, { ...data, code, error: message, message });
}
