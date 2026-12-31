// Shared: the dialogs that add a storage: which kind, then its address and sign-in.
import React from 'react';
import { type Storage, type StorageType } from '@api/endpoints/safeKeep';
import { s3Form } from './s3Form';
import {
  connectTitle,
  EditNote,
  isWeb,
  portOf,
  refuse,
  saver,
} from './saveServer';
import { openUrl } from '@platform/openUrl';
import { formDialog } from '@components/dialog/formDialog';
import FormField from '@components/forms/FormField';
import ModeCards from '@components/forms/ModeCards';
import TextLink from '@components/buttons/TextLink';
import { SwitchRow } from '@components/rows/controlRows';
import Note from '@components/feedback/Note';
import { ConnectionRow, Sub } from './parts';
import { isNextcloud, sk } from '@features/safeKeep/safeKeepText';
import { linkStorage, needsOn, useSafeKeep } from './safeKeepStore';
import type { LineArt } from '@components/icons/LineIcon';
import {
  CloudIcon,
  DatabaseIcon,
  ServerIcon,
  TerminalIcon,
} from '@components/icons/lucide';
const CONSOLE = 'https://console.cloud.google.com/';

type Provider = StorageType | 'nextcloud';

const ICONS: Record<Provider, LineArt> = {
  gdrive: CloudIcon,
  onedrive: CloudIcon,
  dropbox: CloudIcon,
  nextcloud: ServerIcon,
  webdav: ServerIcon,
  sftp: TerminalIcon,
  smb: ServerIcon,
  s3: DatabaseIcon,
};

export async function addStorage() {
  if (!needsOn()) return;
  // Without a sign-in app of our own, Google needs a long setup, so it is no longer the first choice.
  const google = !!useSafeKeep.getState().apps.gdrive;
  const order: Provider[] = [
    ...(google
      ? (['gdrive', 'onedrive', 'dropbox'] as const)
      : (['onedrive', 'dropbox', 'gdrive'] as const)),
    'nextcloud',
    'webdav',
    'sftp',
    'smb',
    's3',
  ];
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
    case 'smb':
      return smbForm();
    case 's3':
      return s3Form();
    default:
      return onlineForm(chosen);
  }
}

/** A server whose address and sign-in are typed here. */
export const hasServer = (d: Storage) =>
  ['smb', 'sftp', 's3'].includes(d.type) ||
  (d.type === 'webdav' && !isNextcloud(d));

/** The same storage on another address, or with another sign-in. */
export function editConnection(d: Storage) {
  switch (d.type) {
    case 'smb':
      return smbForm(d);
    case 'sftp':
      return sftpForm(d);
    case 's3':
      return s3Form(d);
    default:
      return webdavForm(d);
  }
}

export function reconnect(d: Storage) {
  return isNextcloud(d) ? nextcloudForm(d) : onlineForm(d.type, d.id);
}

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

async function webdavForm(d?: Storage) {
  const p = d?.params ?? {};
  const save = saver(d);
  const ok = await formDialog({
    title: connectTitle('webdav', d),
    initial: {
      url: p.url ?? '',
      username: d?.username || p.username || '',
      password: '',
      proxyMode: d?.proxyMode || 'auto',
    },
    confirmLabel: sk('save_test'),
    render: (v, change) => (
      <>
        <EditNote d={d} />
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

async function sftpForm(d?: Storage) {
  const p = d?.params ?? {};
  const save = saver(d);
  const ok = await formDialog({
    title: connectTitle('sftp', d),
    initial: {
      host: p.host ?? '',
      port: String(p.port || 22),
      username: d?.username ?? '',
      password: '',
      privateKey: '',
      passphrase: '',
      rootPath: p.rootPath ?? '',
    },
    confirmLabel: sk('save_test'),
    render: (v, change) => (
      <>
        <EditNote d={d} />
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
      const port = d ? portOf(v.port) : parseInt(v.port, 10) || 22;
      if (!v.host.trim()) return refuse('err_host');
      if (!port) return refuse('invalid_port');
      return save.send({
        type: 'sftp',
        proxyMode: d?.proxyMode || 'auto',
        params: {
          host: v.host.trim(),
          port,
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

const SMB_FIELDS = [
  ['host', 'host'],
  ['port', 'port'],
  ['share', 'smb_share'],
  ['rootPath', 'smb_root'],
  ['domain', 'smb_domain'],
  ['username', 'username'],
  ['password', 'smb_password'],
] as const;

/** A Windows or Samba share. */
async function smbForm(d?: Storage) {
  const p = d?.params ?? {};
  const save = saver(d);
  const ok = await formDialog({
    title: connectTitle('smb', d),
    initial: {
      host: p.host ?? '',
      port: String(p.port || 445),
      share: p.share ?? '',
      rootPath: p.rootPath ?? '',
      domain: d?.domain ?? '',
      username: d?.username ?? '',
      password: '',
    },
    confirmLabel: sk('save_test'),
    render: (v, change) => (
      <>
        <EditNote d={d} />
        {SMB_FIELDS.map(([key, label]) => (
          <FormField
            key={key}
            inside
            secret={key === 'password'}
            label={sk(label)}
            keyboardType={
              key === 'port' ? 'numeric' : key === 'host' ? 'url' : undefined
            }
            autoComplete="off"
            value={v[key]}
            onChangeText={text => change({ [key]: text })}
          />
        ))}
      </>
    ),
    submit: ({ password, ...v }) => {
      const [host, share, username] = [v.host, v.share, v.username].map(x =>
        x.trim(),
      );
      const port = portOf(v.port);
      if (!host || !share || !username || !port) return refuse('smb_required');
      return save.send({
        type: 'smb',
        proxyMode: 'direct',
        params: { host, port, share, rootPath: v.rootPath.trim() },
        secrets: { username, domain: v.domain.trim(), password },
      });
    },
  });
  return save.test(ok);
}
