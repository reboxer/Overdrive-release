// Shared: one storage's settings: how long it keeps files, encryption, and new credentials.
import ActionRow from '@components/buttons/ActionRow';
import React from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { safeKeepApi, type Storage } from '@api/endpoints/safeKeep';
import { tr } from '@i18n/useT';
import { copyText } from '@platform/clipboard';
import { saveText } from '@platform/saveText';
import { showToast } from '@platform/toast';
import { confirm, showDialog } from '@components/dialog/dialog';
import { formDialog } from '@components/dialog/formDialog';
import Checkbox from '@components/forms/Checkbox';
import FormField from '@components/forms/FormField';
import WButton from '@components/buttons/WButton';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { Code, ConnectionRow, Sub } from './parts';
import { isNextcloud, sk } from '@features/safeKeep/safeKeepText';
import { loadSafeKeep, refusal } from './safeKeepStore';
import { editConnection, hasServer } from './storageForms';

const days = (n: number) => ({
  value: n,
  label: n ? `${n} ${sk('days')}` : sk('forever'),
});
const EVENT_DAYS = () => [
  ...[30, 90, 180].map(days),
  { value: 365, label: `1 ${sk('year')}` },
  days(0),
];

/** A new key pair. The secret half is shown once: only the public half stays on the car. */
async function newKey(): Promise<string | null> {
  const r = await safeKeepApi.newKey();
  if (!r.success || !r.identity || !r.recipient) {
    showToast(refusal(r), 'error');
    return null;
  }
  const { identity, recipient, qr } = r;
  let saved = false;
  const line = (text: string) => `# ${text.replace(/[\r\n]+/g, ' ')}\n`;
  const kit =
    line(sk('kit_file_title')) +
    line(sk('kit_file_hint', { command: 'age -d -i this-file backup.age' })) +
    `# public key: ${recipient}\n${identity}\n`;
  const copy = async () => {
    if (await copyText(identity)) showToast(tr('network.copied'), 'success');
  };
  await showDialog({
    title: sk('kit_title'),
    wide: true,
    dismissable: false,
    content: (
      <>
        <Note text={sk('kit_intro')} />
        {!!qr && (
          <View style={styles.centre}>
            <Image source={{ uri: qr }} style={styles.qr} />
            <Note text={sk('kit_qr_hint')} />
          </View>
        )}
        <Code text={identity} />
        <ActionRow style={styles.buttons}>
          <WButton full secondary label={sk('copy')} onPress={copy} />
          {Platform.OS === 'web' && (
            <WButton
              full
              secondary
              label={sk('download_kit')}
              onPress={() => saveText('overdrive-safekeep-key.txt', kit)}
            />
          )}
        </ActionRow>
        <Note text={sk('kit_public')} />
        <Code text={recipient} />
        <SavedCheck onChange={on => (saved = on)} />
      </>
    ),
    actions: [
      {
        id: 'done',
        label: sk('done'),
        primary: true,
        onPress: () => {
          if (!saved) showToast(sk('kit_ack_needed'), 'warn');
          return saved;
        },
      },
    ],
  });
  return recipient;
}

function SavedCheck({ onChange }: { onChange: (on: boolean) => void }) {
  const [on, setOn] = React.useState(false);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      onPress={() => {
        setOn(!on);
        onChange(!on);
      }}
      style={styles.check}
    >
      <Checkbox checked={on} />
      <Note text={sk('kit_ack')} />
    </Pressable>
  );
}

export async function editStorage(d: Storage) {
  const { retention: r = {}, encryption: e } = d;
  const [recipient = ''] = (e?.mode === 'age' && e.recipients) || [];
  const hasPassword =
    (d.type === 'webdav' && !isNextcloud(d)) ||
    d.type === 'sftp' ||
    d.type === 'smb';
  const smb = d.type === 'smb';
  const values = {
    name: d.name,
    enabled: d.enabled !== false,
    proxyMode: d.proxyMode || 'auto',
    layout: d.layout || (d.type === 's3' ? 'machine' : 'human'),
    eventsDays: r.eventsDays ?? 90,
    archiveDays: r.archiveDays ?? 14,
    maxQuotaPct: r.maxQuotaPct || 85,
    encrypt: !!recipient,
    recipient,
    password: '',
    privateKey: '',
    accessKeyId: '',
    secretAccessKey: '',
    videosOnly: d.videosOnly === true,
  };
  let server = false;
  let edited = false;
  const ok = await formDialog({
    title: sk('edit_x', { name: d.name }),
    initial: values,
    extra: hasServer(d)
      ? {
          id: 'server',
          label: sk('edit_connection'),
          onPress: () => {
            // It is another dialog: edits here would be lost.
            if (edited) {
              showToast(sk('edit_connection_save_first'), 'warn');
              return false;
            }
            server = true;
          },
        }
      : undefined,
    confirmLabel: sk('save'),
    render: (v, change) => {
      edited = JSON.stringify(v) !== JSON.stringify(values);
      return (
        <>
          <FormField
            inside
            label={sk('name')}
            value={v.name}
            onChangeText={name => change({ name })}
          />
          <View style={styles.rows}>
            <SwitchRow
              name={sk('enabled')}
              value={v.enabled}
              onChange={enabled => change({ enabled })}
            />
            {!smb && (
              <ConnectionRow
                value={v.proxyMode}
                onChange={proxyMode => change({ proxyMode })}
              />
            )}
            <SelectRow
              last
              name={sk('layout')}
              desc={sk('layout_choices_desc')}
              options={['human', 'flat', 'machine'].map(value => ({
                value,
                label: sk(`layout_${value}`),
              }))}
              value={v.layout}
              onChange={layout => change({ layout })}
            />
          </View>
          <Sub text={sk('retention')} />
          <SelectRow
            name={sk('keep_events')}
            options={EVENT_DAYS()}
            value={v.eventsDays}
            onChange={eventsDays => change({ eventsDays })}
          />
          <SelectRow
            name={sk('keep_loop')}
            options={[7, 14, 30, 90, 0].map(days)}
            value={v.archiveDays}
            onChange={archiveDays => change({ archiveDays })}
          />
          <SelectRow
            name={sk('max_quota')}
            desc={sk('max_quota_desc')}
            options={[70, 80, 85, 90, 95].map(value => ({
              value,
              label: sk('quota_pct', { n: value }),
            }))}
            value={v.maxQuotaPct}
            onChange={maxQuotaPct => change({ maxQuotaPct })}
          />
          <SwitchRow
            last
            name={sk('videos_only')}
            desc={sk('videos_only_desc')}
            value={v.videosOnly}
            onChange={videosOnly => change({ videosOnly })}
          />
          <Sub text={sk('encryption')} />
          <SwitchRow
            last
            name={sk('encrypt_uploads')}
            desc={sk('encrypt_desc')}
            value={v.encrypt}
            onChange={encrypt => change({ encrypt })}
          />
          {v.encrypt && (
            <>
              <FormField
                inside
                mono
                label={sk('recipient')}
                value={v.recipient}
                onChangeText={text => change({ recipient: text })}
              />
              <ActionRow style={styles.buttons}>
                <WButton
                  full
                  secondary
                  label={sk('generate_key')}
                  onPress={async () => {
                    const key = await newKey();
                    if (key) change({ recipient: key });
                  }}
                />
              </ActionRow>
            </>
          )}
          {(hasPassword || d.type === 's3') && <Sub text={sk('credentials')} />}
          {d.type === 's3' && (
            <>
              <FormField
                inside
                label={
                  sk('s3_key') +
                  (d.accessKeyHint ? ` (${d.accessKeyHint})` : '')
                }
                autoComplete="off"
                value={v.accessKeyId}
                onChangeText={accessKeyId => change({ accessKeyId })}
              />
              <FormField
                inside
                secret
                label={sk('s3_secret_keep')}
                autoComplete="off"
                value={v.secretAccessKey}
                onChangeText={secretAccessKey => change({ secretAccessKey })}
              />
            </>
          )}
          {hasPassword && (
            <FormField
              inside
              secret
              label={sk('password_keep')}
              autoComplete="off"
              value={v.password}
              onChangeText={password => change({ password })}
            />
          )}
          {d.type === 'sftp' && (
            <FormField
              inside
              mono
              lines={4}
              label={sk('private_key_keep')}
              value={v.privateKey}
              onChangeText={privateKey => change({ privateKey })}
            />
          )}
        </>
      );
    },
    submit: async v => {
      const key = v.recipient.trim();
      if (v.encrypt && !key.startsWith('age1')) {
        showToast(sk('err_recipient'), 'warn');
        return false;
      }
      const secrets = Object.fromEntries(
        Object.entries({
          accessKeyId: v.accessKeyId.trim(),
          secretAccessKey: v.secretAccessKey,
          password: v.password,
          privateKey: v.privateKey.trim(),
        }).filter(([, value]) => value),
      );
      const reply = await safeKeepApi.updateStorage(d.id, {
        name: v.name.trim() || d.name,
        enabled: v.enabled,
        proxyMode: smb ? 'direct' : v.proxyMode,
        layout: v.layout,
        videosOnly: v.videosOnly,
        retention: {
          eventsDays: v.eventsDays,
          archiveDays: v.archiveDays,
          maxQuotaPct: v.maxQuotaPct,
          settingsKeep: r.settingsKeep || 10,
        },
        encryption: v.encrypt
          ? { mode: 'age', recipients: [key] }
          : { mode: 'off' },
        ...(Object.keys(secrets).length > 0 && { secrets }),
      });
      if (!reply.success) showToast(refusal(reply), 'error');
      return reply.success;
    },
  });
  if (server) return editConnection(d);
  if (!ok) return;
  showToast(sk('saved'), 'success');
  await loadSafeKeep();
}

export async function removeStorage(d: Storage) {
  const ok = await confirm({
    title: sk('remove_x', { name: d.name }),
    message: sk('remove_body'),
    confirmLabel: sk('remove'),
    cancelLabel: tr('common.cancel'),
    danger: true,
  });
  if (!ok) return;
  const r = await safeKeepApi.removeStorage(d.id);
  showToast(
    r.success ? sk('removed') : refusal(r),
    r.success ? 'success' : 'error',
  );
  await loadSafeKeep();
}

const styles = StyleSheet.create({
  rows: { marginTop: 12 },
  centre: { alignItems: 'center', marginVertical: 12 },
  qr: { width: 200, height: 200, marginBottom: 8, backgroundColor: '#FFFFFF' },
  buttons: { marginTop: 10 },
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
  },
});
