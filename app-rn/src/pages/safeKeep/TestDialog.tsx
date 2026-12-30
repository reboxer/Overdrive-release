// Shared: writes a test file to a storage and says how it went. A server the car doesn't know yet is shown
// first, to be trusted by its fingerprint.
import React, { useState } from 'react';
import { useOnMount } from '@hooks/useOnMount';
import {
  safeKeepApi,
  type Reply,
  type Storage,
  type TestResult,
} from '@api/endpoints/safeKeep';
import { tr } from '@i18n/useT';
import { DialogView } from '@components/dialog/DialogHost';
import Note from '@components/feedback/Note';
import { Code, Waiting } from './parts';
import {
  quotaText,
  routeText,
  sk,
  storageError,
} from '@features/safeKeep/safeKeepText';
import {
  closeDialog,
  loadSafeKeep,
  refreshStatus,
  refusal,
  storages,
} from './safeKeepStore';

type TestReply = Reply & { result?: TestResult };

const FAILURES: Record<string, string> = {
  network: 'test_failed_network',
  timeout: 'test_failed_timeout',
  auth_expired: 'r_needs_auth',
  auth_retry: 'r_auth_retry',
  quota_full: 'r_quota_full',
  rate_limited: 'test_failed_rate_limited',
  permanent: 'test_failed_refused',
  clock_skew: 'test_failed_clock',
  destination_unavailable: 'r_dest_unavailable',
};
const UNTRUSTED =
  /SSLHandshake|Trust anchor|CertPath|certificate|PKIX|hostname/i;

export function TestOutcome({ reply }: { reply: TestReply }) {
  if (!reply.success) {
    const code = reply.error ?? '';
    const detail =
      reply.message && reply.httpStatus !== 400
        ? storageError({ id: '', lastError: reply.message })
        : '';
    return (
      <>
        <Note tone="bad" text={sk(FAILURES[code] ?? 'test_failed')} />
        {!!detail && detail !== code && <Note text={detail} />}
      </>
    );
  }
  const x = reply.result ?? {};
  const facts = [
    x.account && sk('account', { a: x.account }),
    x.quota?.total && quotaText(x.quota),
    x.latencyMs && sk('latency', { ms: x.latencyMs }),
    routeText(x.route),
    x.note,
  ].filter(Boolean);
  return (
    <>
      <Note tone="good" text={`✓ ${sk('test_ok')}`} />
      <Note text={facts.join(' · ')} />
    </>
  );
}

type Shown =
  | { step: 'wait'; text: string }
  | { step: 'done'; reply: TestReply }
  | { step: 'failed'; text: string }
  | {
      step: 'trust';
      text: string;
      warning?: boolean;
      code: string;
      label: string;
      params: Record<string, string>;
    };

export default function TestDialog({ id }: { id: string }) {
  const [shown, setShown] = useState<Shown>({
    step: 'wait',
    text: sk('testing'),
  });
  const [storage] = useState<Storage | undefined>(() =>
    storages().find(d => d.id === id),
  );

  const run = async () => {
    setShown({ step: 'wait', text: sk('testing') });
    const reply = await safeKeepApi.testStorage(id);
    const { result } = reply;
    if (reply.success && result?.hostKey && !result.hostKeyPinned)
      return setShown({
        step: 'trust',
        text: sk(result.hostKeyChanged ? 'hostkey_changed' : 'hostkey_confirm'),
        warning: result.hostKeyChanged,
        code: result.hostKey,
        label: sk('trust_key'),
        params: {
          hostKeySha256: result.hostKey,
          hostKeyBlob: result.hostKeyBlob ?? '',
        },
      });
    const url = storage?.params?.url || storage?.params?.endpoint;
    if (!reply.success && url && UNTRUSTED.test(reply.message ?? '')) {
      setShown({ step: 'wait', text: sk('reading_cert') });
      const c = await safeKeepApi.certificate(
        url,
        storage?.proxyMode || 'auto',
      );
      return setShown(
        c.success && c.sha256
          ? {
              step: 'trust',
              text: sk('cert_untrusted'),
              code: `${c.subject ?? ''}\nSHA-256 ${c.sha256}`,
              label: sk('trust'),
              params: { certSha256: c.sha256 },
            }
          : { step: 'failed', text: refusal(c) },
      );
    }
    setShown({ step: 'done', reply });
    refreshStatus();
  };
  useOnMount(() => {
    run();
  });

  const trust = async (params: Record<string, string>) => {
    const r = await safeKeepApi.updateStorage(id, { params });
    if (!r.success) return setShown({ step: 'failed', text: refusal(r) });
    await loadSafeKeep();
    await run();
  };
  return (
    <DialogView
      visible
      wide
      title={sk('test_x', { name: storage?.name ?? id })}
      onDismiss={closeDialog}
      actions={
        shown.step === 'trust'
          ? [
              {
                id: 'cancel',
                label: tr('common.cancel'),
                onPress: closeDialog,
              },
              {
                id: 'trust',
                label: shown.label,
                primary: true,
                onPress: () => trust(shown.params),
              },
            ]
          : [{ id: 'close', label: tr('common.close'), onPress: closeDialog }]
      }
      content={
        shown.step === 'wait' ? (
          <Waiting text={shown.text} />
        ) : shown.step === 'done' ? (
          <TestOutcome reply={shown.reply} />
        ) : shown.step === 'failed' ? (
          <Note tone="bad" text={shown.text} />
        ) : (
          <>
            <Note tone={shown.warning ? 'bad' : 'plain'} text={shown.text} />
            <Code text={shown.code} />
          </>
        )
      }
    />
  );
}
