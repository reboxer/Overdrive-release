// Shared: the route planner link's settings and what it last sent.
import { useState } from 'react';
import {
  deleteAbrpToken,
  getAbrpConfig,
  getAbrpStatus,
  saveAbrp,
  type AbrpConfig,
} from '@api/endpoints/abrp';
import { readAgain, showNow } from '@api/queries';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { useRead } from '@hooks/useRead';
import type { StatusMessage } from '@components/rows/StatusLine';
import { askedToSignIn } from '@auth/signInGate';

const POLL_MS = 5000;
const KEYS = { config: ['abrp', 'config'], status: ['abrp', 'status'] };

export function useAbrp() {
  const { data: config, failed } = useRead(KEYS.config, getAbrpConfig, {
    // Once; after a failure again until it is in.
    every: known => (known ? false : POLL_MS),
  });
  const { data: status } = useRead(KEYS.status, getAbrpStatus, {
    every: POLL_MS,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<StatusMessage | null>(null);

  /** Runs one change, then shows what the car kept. Null when the car can't be reached. */
  const change = async (send: () => ReturnType<typeof saveAbrp>) => {
    setSaving(true);
    try {
      return await send();
    } catch (e) {
      askedToSignIn(e);
      return null;
    } finally {
      await readAgain(KEYS.config);
      setSaving(false);
    }
  };

  const save = async (values: AbrpConfig) => {
    await showNow<AbrpConfig>(KEYS.config, c => ({ ...c, ...values }));
    const r = await change(() => saveAbrp(values));
    if (!r?.success) showToast(tr('common.error'), 'error');
  };

  const say = (kind: StatusMessage['kind'], text: string) => {
    setMessage({ kind, text });
    showToast(text, kind === 'error' ? 'error' : 'success');
  };
  /** True when it was stored; the link is switched on with it. */
  const saveToken = async (typed: string): Promise<boolean> => {
    const token = typed.trim();
    if (!token) {
      say('error', tr('abrp.err_enter_token'));
      return false;
    }
    const r = await change(() => saveAbrp({ token, enabled: true }));
    if (r?.success) say('success', tr('abrp.token_saved'));
    else
      say(
        'error',
        r
          ? r.error || tr('abrp.token_save_failed')
          : tr('abrp.token_network_save'),
      );
    return !!r?.success;
  };
  const removeToken = async () => {
    const r = await change(deleteAbrpToken);
    if (r?.success) say('success', tr('abrp.token_deleted'));
    else
      say(
        'error',
        r
          ? r.error || tr('abrp.token_delete_failed')
          : tr('abrp.token_network_delete'),
      );
  };

  return {
    config,
    status,
    failed,
    saving,
    message,
    save,
    saveToken,
    removeToken,
    retry: () => readAgain(KEYS.config),
  };
}

export type Abrp = ReturnType<typeof useAbrp>;
