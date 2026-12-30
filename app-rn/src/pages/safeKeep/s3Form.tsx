// Shared: the dialog for a bucket on an S3-compatible service.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Storage } from '@api/endpoints/safeKeep';
import { formDialog } from '@components/dialog/formDialog';
import InfoNote from '@components/feedback/InfoNote';
import FormField from '@components/forms/FormField';
import { SelectRow, SwitchRow } from '@components/rows/controlRows';
import { ConnectionRow } from './parts';
import { sk } from '@features/safeKeep/safeKeepText';
import { connectTitle, EditNote, isWeb, refuse, saver } from './saveServer';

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

export async function s3Form(d?: Storage) {
  const p = d?.params ?? {};
  const save = saver(d);
  const [first] = S3_SERVICES;
  const ok = await formDialog({
    title: connectTitle('s3', d),
    initial: {
      provider: d ? p.provider || 'custom' : first.id,
      endpoint: d ? p.endpoint ?? '' : first.endpoint,
      region: d ? p.region || 'us-east-1' : first.region,
      pathStyle: d ? p.pathStyle !== false : first.pathStyle,
      bucket: p.bucket ?? '',
      prefix: p.prefix ?? '',
      key: '',
      secret: '',
      writeOnly: !!p.writeOnly,
      proxyMode: d?.proxyMode || 'auto',
    },
    confirmLabel: sk('save_test'),
    render: (v, change) => (
      <>
        <EditNote d={d} />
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
