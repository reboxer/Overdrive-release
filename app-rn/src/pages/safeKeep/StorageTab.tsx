// Shared: the storages SafeKeep uploads to.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Storage } from '@api/endpoints/safeKeep';
import { sizes } from '@theme/sizes';
import InfoNote from '@components/feedback/InfoNote';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import Note from '@components/feedback/Note';
import { editStorage, removeStorage } from './editStorage';
import { RoundButton } from './parts';
import {
  ago,
  isNextcloud,
  quotaText,
  signsInOnline,
  sk,
  storageError,
  typeName,
} from './safeKeepText';
import { testStorage, useSafeKeep } from './safeKeepStore';
import { addStorage, reconnect } from './storageForms';
import {
  CheckIcon,
  DatabaseIcon,
  PenLineIcon,
  TrashIcon,
} from '@components/icons/lucide';

function Row({ d }: { d: Storage }) {
  const t = useWebTokens();
  const s = useSafeKeep(state =>
    state.status.destinations?.find(x => x.id === d.id),
  ) ?? { id: d.id };
  const good = d.enabled !== false && (!s.state || s.state === 'ok');
  const now =
    d.enabled === false
      ? sk('disabled')
      : s.state === 'needs_auth'
      ? sk('needs_auth')
      : s.state === 'quota_full'
      ? sk('full')
      : s.lastOkAt && sk('last_upload', { ago: ago(s.lastOkAt) });
  const facts = [
    typeName(d),
    !!s.quota?.total && quotaText(s.quota),
    d.encryption?.mode === 'age' && sk('encrypted'),
    now,
  ].filter(Boolean);
  return (
    <View style={[styles.row, { backgroundColor: t.cssWell2 }]}>
      <View style={styles.info}>
        <View
          style={[styles.dot, { backgroundColor: good ? t.online : t.outline }]}
        />
        <View style={styles.flex}>
          <Text
            style={[
              styles.name,
              { color: t.onSurface, fontSize: sizes.fs.body },
            ]}
          >
            {d.name}
          </Text>
          <Note text={facts.join(' · ')} />
          {!good && !!s.lastError && (
            <Note tone="bad" text={storageError(s, d)} />
          )}
        </View>
      </View>
      <View style={styles.actions}>
        {s.state === 'needs_auth' && (signsInOnline(d) || isNextcloud(d)) && (
          <WButton label={sk('reconnect')} onPress={() => reconnect(d)} />
        )}
        <RoundButton
          icon={CheckIcon}
          label={`${sk('test')}: ${d.name}`}
          onPress={() => testStorage(d.id)}
        />
        <RoundButton
          icon={PenLineIcon}
          label={sk('edit_x', { name: d.name })}
          onPress={() => editStorage(d)}
        />
        <RoundButton
          danger
          icon={TrashIcon}
          label={sk('remove_x', { name: d.name })}
          onPress={() => removeStorage(d)}
        />
      </View>
    </View>
  );
}

export default function StorageTab() {
  const list = useSafeKeep(s => s.config.destinations);
  return (
    <WCard icon={DatabaseIcon} title={sk('storage_title')}>
      {list?.length ? (
        list.map(d => <Row key={d.id} d={d} />)
      ) : (
        <Note text={sk('no_storage')} />
      )}
      <View style={styles.add}>
        <WButton label={sk('add_storage')} onPress={addStorage} />
      </View>
      <InfoNote text={sk('storage_note')} />
    </WCard>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    marginBottom: 8,
    padding: 14,
    borderRadius: 14,
  },
  info: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 240,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { fontWeight: '600' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  add: { alignItems: 'flex-start', marginVertical: 12 },
});
