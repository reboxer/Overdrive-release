// Shared: the dialogs that add a storage: which kind, then its address and sign-in.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  safeKeepApi,
  type Storage,
  type StorageChange,
  type StorageType,
} from '@api/endpoints/safeKeep';
import { openUrl } from '@platform/openUrl';
import { showToast } from '@platform/toast';
import { formDialog } from '@components/dialog/formDialog';
import FormField from '@components/forms/FormField';
import InfoNote from '@components/feedback/InfoNote';
import ModeCards from '@components/forms/ModeCards';
import TextLink from '@components/buttons/TextLink';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { ConnectionRow, Sub } from './parts';
import { isNextcloud, sk } from './safeKeepText';
import {
  linkStorage,
  loadSafeKeep,
  needsOn,
  refusal,
  testStorage,
  useSafeKeep,
} from './safeKeepStore';
import {
  CloudIcon,
  DatabaseIcon,
  ServerIcon,
  TerminalIcon,
} from '@components/icons/lucide';
import type { LineArt } from '@components/icons/LineIcon';
const CONSOLE = 'https://console.cloud.google.com/';

type Provider = StorageType | 'nextcloud';

const ICONS: Record<Provider, LineArt> = {
  gdrive: CloudIcon,
  onedrive: CloudIcon,
  dropbox: CloudIcon,
  nextcloud: ServerIcon,
  webdav: ServerIcon,
  sftp: TerminalIcon,
  s3: DatabaseIcon,
};
const isWeb = (url: string) => /^https?:\/\//.test(url);

export async function addStorage() {
  if (!needsOn()) return;
  // Without a sign-in app of our own, Google needs a long setup, so it is no longer the first choice.
  const google = !!useSafeKeep.getState().apps.gdrive;
  const order: Provider[] = google
    ? ['gdrive', 'onedrive', 'dropbox', 'nextcloud', 'webdav', 'sftp', 's3']
    : ['onedrive', 'dropbox', 'gdrive', 'nextcloud', 'webdav', 'sftp', 's3'];
  let chosen = order[0];
  const ok = await formDialog({
    title: sk('add_storage'),
    initial: { type: chosen },
    confirmLabel: sk('continue'),
    render: (v, change) => (
      <ModeCards
        columns={1}
        options={order.map(p => ({
          value: p,
          name: sk(`p_${p}`),
          desc: sk(p === 'gdrive' && !google ? 'pd_gdrive_own' : `pd_${p}`),
          icon: ICONS[p],
        }))}
        value={v.type}
        onChange={type => change({ type })}
      />
    ),
    submit: v => {
      chosen = v.type;
    },
  });
  if (!ok) return;
  switch (chosen) {
    case 'nextcloud':
      return nextcloudForm();
    case 'webdav':
      return webdavForm();
    case 'sftp':
      return sftpForm();
    case 's3':
      return s3Form();
    default:
      return onlineForm(chosen);
  }
}

export function reconnect(d: Storage) {
  return isNextcloud(d) ? nextcloudForm(d) : onlineForm(d.type, d.id);
}

const connectTitle = (type: string) =>
  sk('connect_x', { name: sk(`p_${type}`) });
const refuse = (key: string) => {
  showToast(sk(key), 'warn');
  return false;
};

/** Google, Microsoft and Dropbox: signed in on a phone. */
async function onlineForm(type: StorageType, relinkId?: string) {
  const needsApp = !useSafeKeep.getState().apps[type] && !relinkId;
  let params: object = {};
  const ok = await formDialog({
    title: connectTitle(type),
    initial: { ownApp: needsApp, clientId: '', secret: '', proxyMode: 'auto' },
    confirmLabel: sk('continue'),
    render: (v, change) => (
      <>
        <Note
          text={sk(type === 'dropbox' ? 'dropbox_intro' : 'device_intro')}
        />
        {type === 'gdrive' && needsApp && (
          <>
            <Sub text={sk('gd_guide_title')} />
            {[1, 2, 3, 4, 5, 6].map(n => (
              <Note
                key={n}
                tone={n === 5 ? 'warning' : 'plain'}
                text={`${n}. ${sk(`gd_step${n}`)}`}
              />
            ))}
            <TextLink
              text="{link}"
              link={`${sk('gd_open_console')} — console.cloud.google.com`}
              onPress={() => openUrl(CONSOLE)}
            />
          </>
        )}
        <SwitchRow
          last
          name={sk('own_app')}
          desc={sk(
            needsApp
              ? 'own_app_needed'
              : relinkId
              ? 'own_app_keep'
              : 'own_app_opt',
          )}
          value={v.ownApp}
          disabled={needsApp}
          onChange={ownApp => change({ ownApp })}
        />
        {v.ownApp && (
          <>
            <FormField
              inside
              label={sk(type === 'dropbox' ? 'app_key' : 'client_id')}
              value={v.clientId}
              onChangeText={clientId => change({ clientId })}
            />
            {type === 'gdrive' && (
              <FormField
                inside
                secret
                label={sk('client_secret')}
                autoComplete="off"
                value={v.secret}
                onChangeText={secret => change({ secret })}
              />
            )}
          </>
        )}
        <ConnectionRow
          value={v.proxyMode}
          onChange={proxyMode => change({ proxyMode })}
        />
      </>
    ),
    submit: v => {
      const clientId = v.ownApp ? v.clientId.trim() : '';
      if (!clientId && needsApp) return refuse('app_required');
      params = {
        proxyMode: v.proxyMode,
        ...(clientId && {
          app: { clientId, clientSecret: v.secret.trim() },
        }),
        ...(relinkId && { relinkId }),
      };
    },
  });
  if (ok) linkStorage(type, params);
}

async function nextcloudForm(d?: Storage) {
  let params: object = {};
  const ok = await formDialog({
    title: connectTitle('nextcloud'),
    initial: {
      server: d?.params?.url?.split('/remote.php')[0] ?? '',
      proxyMode: 'auto',
    },
    confirmLabel: sk('continue'),
    render: (v, change) => (
      <>
        <FormField
          inside
          label={sk('server_url')}
          keyboardType="url"
          value={v.server}
          onChangeText={server => change({ server })}
        />
        <ConnectionRow
          value={v.proxyMode}
          onChange={proxyMode => change({ proxyMode })}
        />
      </>
    ),
    submit: v => {
      if (!isWeb(v.server.trim())) return refuse('err_url');
      params = {
        server: v.server.trim(),
        proxyMode: v.proxyMode,
        ...(d && { relinkId: d.id }),
      };
    },
  });
  if (ok) linkStorage('nextcloud', params);
}

/** Stores it, then tests it. The form stays open when the car refuses. */
function saver() {
  let id = '';
  return {
    async send(storage: StorageChange & { type: StorageType }) {
      const r = await safeKeepApi.addStorage(storage);
      if (!r.success) {
        showToast(refusal(r), 'error');
        return false;
      }
      id = r.id ?? '';
      return true;
    },
    async test(saved: boolean) {
      if (!saved) return;
      await loadSafeKeep();
      if (id) testStorage(id);
    },
  };
}

async function webdavForm() {
  const save = saver();
  const ok = await formDialog({
    title: connectTitle('webdav'),
    initial: { url: '', username: '', password: '', proxyMode: 'auto' },
    confirmLabel: sk('save_test'),
    render: (v, change) => (
      <>
        <FormField
          inside
          label={sk('webdav_url')}
          keyboardType="url"
          value={v.url}
          onChangeText={url => change({ url })}
        />
        <FormField
          inside
          label={sk('username')}
          autoComplete="off"
          value={v.username}
          onChangeText={username => change({ username })}
        />
        <FormField
          inside
          secret
          label={sk('password')}
          autoComplete="off"
          value={v.password}
          onChangeText={password => change({ password })}
        />
        <ConnectionRow
          value={v.proxyMode}
          onChange={proxyMode => change({ proxyMode })}
        />
      </>
    ),
    submit: ({ proxyMode, password, ...v }) => {
      const url = v.url.trim();
      const username = v.username.trim();
      if (!isWeb(url)) return refuse('err_url');
      return save.send({
        type: 'webdav',
        proxyMode,
        params: { url, username },
        secrets: { username, password },
      });
    },
  });
  return save.test(ok);
}

async function sftpForm() {
  const save = saver();
  const ok = await formDialog({
    title: connectTitle('sftp'),
    initial: {
      host: '',
      port: '22',
      username: '',
      password: '',
      privateKey: '',
      passphrase: '',
      rootPath: '',
    },
    confirmLabel: sk('save_test'),
    render: (v, change) => (
      <>
        <FormField
          inside
          label={sk('host')}
          keyboardType="url"
          value={v.host}
          onChangeText={host => change({ host })}
        />
        <FormField
          inside
          label={sk('port')}
          keyboardType="numeric"
          maxLength={5}
          value={v.port}
          onChangeText={port => change({ port })}
        />
        <FormField
          inside
          label={sk('username')}
          autoComplete="off"
          value={v.username}
          onChangeText={username => change({ username })}
        />
        <FormField
          inside
          secret
          label={sk('password_opt')}
          autoComplete="off"
          value={v.password}
          onChangeText={password => change({ password })}
        />
        <FormField
          inside
          mono
          lines={4}
          label={sk('private_key')}
          value={v.privateKey}
          onChangeText={privateKey => change({ privateKey })}
        />
        <FormField
          inside
          secret
          label={sk('passphrase')}
          autoComplete="off"
          value={v.passphrase}
          onChangeText={passphrase => change({ passphrase })}
        />
        <FormField
          inside
          label={sk('root_path')}
          value={v.rootPath}
          onChangeText={rootPath => change({ rootPath })}
        />
      </>
    ),
    submit: v => {
      const key = v.privateKey.trim();
      if (!v.host.trim()) return refuse('err_host');
      return save.send({
        type: 'sftp',
        params: {
          host: v.host.trim(),
          port: parseInt(v.port, 10) || 22,
          rootPath: v.rootPath.trim(),
        },
        secrets: {
          username: v.username.trim(),
          ...(v.password && { password: v.password }),
          ...(key && { privateKey: key, passphrase: v.passphrase }),
        },
      });
    },
  });
  return save.test(ok);
}

/** Capitals in an address stand for what the person fills in. */
const S3_SERVICES: {
  id: string;
  name: string;
  endpoint: string;
  region: string;
  pathStyle: boolean;
}[] = [
  [
    'r2',
    'Cloudflare R2',
    'https://ACCOUNT_ID.r2.cloudflarestorage.com',
    'auto',
  ],
  ['b2', 'Backblaze B2', 'https://s3.REGION.backblazeb2.com', 'us-west-004'],
  ['aws', 'Amazon S3', 'https://s3.REGION.amazonaws.com', 'eu-central-1'],
  ['wasabi', 'Wasabi', 'https://s3.REGION.wasabisys.com', 'eu-central-1'],
  ['idrive', 'IDrive e2', 'https://ENDPOINT.idrivee2.com', 'us-east-1'],
  [
    'hetzner',
    'Hetzner Object Storage',
    'https://fsn1.your-objectstorage.com',
    'fsn1',
  ],
  ['synology', 'Synology C2', 'https://eu-002.s3.synologyc2.net', 'eu-002'],
  [
    'minio',
    'MinIO / Garage (self-hosted)',
    'https://192.168.1.20:9000',
    'us-east-1',
  ],
  ['custom', '', '', 'us-east-1'],
].map(([id, name, endpoint, region]) => ({
  id,
  name,
  endpoint,
  region,
  pathStyle: id !== 'aws',
}));

async function s3Form() {
  const save = saver();
  const [first] = S3_SERVICES;
  const ok = await formDialog({
    title: connectTitle('s3'),
    initial: {
      provider: first.id,
      endpoint: first.endpoint,
      region: first.region,
      pathStyle: first.pathStyle,
      bucket: '',
      prefix: '',
      key: '',
      secret: '',
      writeOnly: false,
      proxyMode: 'auto',
    },
    confirmLabel: sk('save_test'),
    render: (v, change) => (
      <>
        <SelectRow
          last
          name={sk('s3_provider')}
          options={S3_SERVICES.map(s => ({
            value: s.id,
            label: s.name || sk('s3_custom'),
          }))}
          value={v.provider}
          onChange={id => {
            const s = S3_SERVICES.find(x => x.id === id) ?? first;
            change({
              provider: id,
              endpoint: s.endpoint,
              region: s.region,
              pathStyle: s.pathStyle,
            });
          }}
        />
        <FormField
          inside
          label={sk('s3_endpoint')}
          keyboardType="url"
          value={v.endpoint}
          onChangeText={endpoint => change({ endpoint })}
        />
        <FormField
          inside
          label={sk('s3_region')}
          value={v.region}
          onChangeText={region => change({ region })}
        />
        <FormField
          inside
          label={sk('s3_bucket')}
          value={v.bucket}
          onChangeText={bucket => change({ bucket })}
        />
        <FormField
          inside
          label={sk('s3_prefix')}
          value={v.prefix}
          onChangeText={prefix => change({ prefix })}
        />
        <FormField
          inside
          label={sk('s3_key')}
          autoComplete="off"
          value={v.key}
          onChangeText={key => change({ key })}
        />
        <FormField
          inside
          secret
          label={sk('s3_secret')}
          autoComplete="off"
          value={v.secret}
          onChangeText={secret => change({ secret })}
        />
        <View style={styles.rows}>
          <SwitchRow
            name={sk('s3_path')}
            value={v.pathStyle}
            onChange={pathStyle => change({ pathStyle })}
          />
          <SwitchRow
            last
            name={sk('s3_writeonly')}
            desc={sk('s3_writeonly_desc')}
            value={v.writeOnly}
            onChange={writeOnly => change({ writeOnly })}
          />
        </View>
        <InfoNote text={sk('s3_least_priv')} />
        <ConnectionRow
          value={v.proxyMode}
          onChange={proxyMode => change({ proxyMode })}
        />
      </>
    ),
    submit: v => {
      const endpoint = v.endpoint.trim();
      if (!isWeb(endpoint) || /ACCOUNT_ID|REGION|ENDPOINT/.test(endpoint))
        return refuse('err_endpoint');
      if (!v.bucket.trim()) return refuse('err_bucket');
      return save.send({
        type: 's3',
        proxyMode: v.proxyMode,
        params: {
          endpoint,
          region: v.region.trim() || 'us-east-1',
          bucket: v.bucket.trim(),
          prefix: v.prefix.trim(),
          pathStyle: v.pathStyle,
          writeOnly: v.writeOnly,
          provider: v.provider,
        },
        secrets: { accessKeyId: v.key.trim(), secretAccessKey: v.secret },
      });
    },
  });
  return save.test(ok);
}

const styles = StyleSheet.create({ rows: { marginTop: 12 } });
