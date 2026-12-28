// Shared: signing in to a storage on a phone: a QR code to scan, then waiting until it is approved.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { safeKeepApi, type Link, type Reply } from '@api/endpoints/safeKeep';
import { tr } from '@i18n/useT';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import { DialogView } from '@components/dialog/DialogHost';
import AuthImage from '@components/media/AuthImage';
import FormField from '@components/forms/FormField';
import TextLink from '@components/buttons/TextLink';
import Note from '@components/feedback/Note';
import { Code, Waiting } from './parts';
import { sk } from './safeKeepText';
import { closeDialog, loadSafeKeep, refreshStatus } from './safeKeepStore';
import { TestOutcome } from './TestDialog';

const POLL_MS = 3000;
const ERRORS: Record<string, string> = {
  oauth_app_missing: 'err_app_missing',
  access_denied: 'err_denied',
  link_commit_started: 'err_cancel_late',
  link_in_progress: 'err_link_busy',
  link_expired: 'err_link_expired',
  code_required: 'err_code_required',
  timeout: 'test_failed_timeout',
  server_url_required: 'err_server',
  internal: 'err_generic',
};

function linkError(r: { error?: string; message?: string }): string {
  const e = r.error || r.message || '';
  if (ERRORS[e]) return sk(ERRORS[e]);
  const http = /^nextcloud_http_(\d+)$/.exec(e);
  if (http) return sk('err_nextcloud_http', { code: http[1] });
  if (e.startsWith('provider_error:')) return e.slice(15);
  return r.message || e || sk('err_generic');
}

const isWeb = (url = '') => /^https?:\/\//i.test(url);

/** What to do on the phone. */
function Steps({ link }: { link: Link }) {
  const { mode, verifyUrl = '' } = link;
  const known = mode === 'device' || mode === 'paste';
  return (
    <View style={styles.centre}>
      <View style={styles.qrFrame}>
        <AuthImage path={safeKeepApi.linkQr(link.linkId)} style={styles.qr} />
      </View>
      <Note text={sk(known ? `${mode}_steps` : 'browser_steps')} />
      {mode === 'device' && <Code big text={link.userCode ?? ''} />}
      {isWeb(verifyUrl) && (
        <TextLink
          text="{link}"
          link={
            mode === 'device'
              ? verifyUrl
              : sk(mode === 'paste' ? 'open_dropbox' : 'open_login')
          }
          onPress={() => openUrl(verifyUrl)}
        />
      )}
    </View>
  );
}

export default function LinkDialog({
  type,
  params,
}: {
  type: string;
  params: object;
}) {
  const [link, setLink] = useState<Link | null>(null);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [tested, setTested] = useState<Reply | 'running' | null>(null);
  const pending = useRef<string | null>(null);
  const alive = useRef(true);
  const cancelFailed = useRef(false);

  const linked = async (destId?: string) => {
    pending.current = null;
    setTested('running');
    await loadSafeKeep();
    if (!destId) return closeDialog();
    const reply = await safeKeepApi.testStorage(destId);
    if (alive.current) setTested(reply);
    refreshStatus();
  };

  useEffect(() => {
    alive.current = true;
    safeKeepApi.startLink(type, params).then(async r => {
      if (!alive.current) {
        // Closed before it started. A sign-in the car already took may still add the storage.
        if (r.success && r.linkId) {
          const c = await safeKeepApi.cancelLink(r.linkId);
          if (!c.success) loadSafeKeep();
        }
        return;
      }
      if (!r.success || !r.linkId) return setError(linkError(r));
      pending.current = r.linkId;
      setLink(r as Link);
    });
    return () => {
      alive.current = false;
    };
    // Started once: a new sign-in is a new dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A pasted code finishes it from here, so then the status only matters once an attempt went wrong.
  const [watching, setWatching] = useState(false);
  const watch = !!link && (link.mode !== 'paste' || watching) && !tested;
  useEffect(() => {
    if (!watch) return;
    let busy = false;
    const timer = setInterval(async () => {
      const id = pending.current;
      if (busy || !id) return;
      busy = true;
      const s = await safeKeepApi.linkStatus(id);
      busy = false;
      if (!alive.current || pending.current !== id) return;
      if (s.state === 'done') return linked(s.destId);
      if (s.httpStatus === 0 || s.state === 'pending') return;
      pending.current = null;
      setError(s.state === 'expired' ? sk('code_expired') : linkError(s));
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [watch]);

  const finish = async () => {
    const id = pending.current;
    if (!id) return;
    const r = await safeKeepApi.finishLink(id, code.trim());
    if (!alive.current || pending.current !== id) return;
    if (r.success) {
      // Not awaited: the buttons come back while the new storage is tested.
      linked(r.destId);
      return;
    }
    showToast(r.httpStatus ? linkError(r) : sk('err_link_status'), 'error');
    setWatching(true);
  };
  const cancel = async () => {
    const id = pending.current;
    if (id && !cancelFailed.current) {
      const r = await safeKeepApi.cancelLink(id);
      if (!r.success && pending.current === id) {
        // It may be going through right now: keep looking, and let a second press leave.
        cancelFailed.current = true;
        setWatching(true);
        showToast(r.httpStatus ? linkError(r) : sk('err_cancel'), 'warn');
        return;
      }
    }
    if (cancelFailed.current) loadSafeKeep();
    closeDialog();
  };

  const over = !!error || !!tested;
  return (
    <DialogView
      visible
      wide
      dismissable={false}
      title={sk('connect_x', { name: sk(`p_${type}`) })}
      onDismiss={cancel}
      actions={[
        {
          id: 'cancel',
          label: tr(over ? 'common.close' : 'common.cancel'),
          onPress: cancel,
        },
        ...(link?.mode === 'paste' && !over
          ? [
              {
                id: 'connect',
                label: sk('connect'),
                primary: true,
                onPress: finish,
              },
            ]
          : []),
      ]}
      content={
        error ? (
          <Note tone="bad" text={error} />
        ) : tested === 'running' ? (
          <Waiting text={sk('connected')} />
        ) : tested ? (
          <TestOutcome reply={tested} />
        ) : !link ? (
          <Waiting text={sk('starting')} />
        ) : (
          <>
            <Steps link={link} />
            {link.mode === 'paste' ? (
              <FormField
                label={sk('code')}
                autoComplete="off"
                value={code}
                onChangeText={setCode}
              />
            ) : (
              <Waiting text={sk('waiting_approval')} />
            )}
          </>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', gap: 10 },
  qrFrame: { padding: 10, borderRadius: 12, backgroundColor: '#FFFFFF' },
  qr: { width: 200, height: 200 },
});
