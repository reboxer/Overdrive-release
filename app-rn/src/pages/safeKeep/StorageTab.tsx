// Shared: the storages SafeKeep uploads to.
import { useCardFold } from '@components/cards/fold';
import ActionRow from '@components/buttons/ActionRow';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Storage } from '@api/endpoints/safeKeep';
import InfoNote from '@components/feedback/InfoNote';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import Note from '@components/feedback/Note';
import { editStorage, removeStorage } from './editStorage';
import { RoundButton } from './parts';
import {
  ago,
  isNextcloud,
  quotaText,
  reasonText,
  retryText,
  signsInOnline,
  sk,
  storageError,
  typeName,
} from '@features/safeKeep/safeKeepText';
import { testStorage, useSafeKeep } from './safeKeepStore';
import { addStorage, reconnect } from './storageForms';
import {
  CheckIcon,
  CloudIcon,
  PenLineIcon,
  TrashIcon,
} from '@components/icons/lucide';

function Row({ d }: { d: Storage }) {
  const t = usePageColors();
  const s = useSafeKeep(state =>
    state.status.destinations?.find(x => x.id === d.id),
  ) ?? { id: d.id };
  const good = d.enabled !== false && (!s.state || s.state === 'ok');
  const now =
    d.enabled === false
      ? sk('disabled')
      : s.state === 'needs_auth'
      ? sk('needs_auth')
      : s.state === 'auth_retry'
      ? reasonText('auth_retry')
      : s.state === 'quota_full'
      ? sk('full')
      : s.lastOkAt && sk('last_upload', { ago: ago(s.lastOkAt) });
  const facts = [
    typeName(d),
    !!s.quota?.total && quotaText(s.quota),
    d.encryption?.mode === 'age' && sk('encrypted'),
    now,
    retryText(s),
  ].filter(Boolean);
  return (
    <View style={[styles.row, { borderColor: t.hairline }]}>
      <View style={styles.info}>
        <View style={[styles.halo, good && { backgroundColor: t.successSoft }]}>
          <View
            style={[
              styles.dot,
              { backgroundColor: good ? t.online : t.outline },
            ]}
          />
        </View>
        <View style={[styles.flex, !good && styles.off]}>
          <Text numberOfLines={1} style={[styles.name, { color: t.onSurface }]}>
            {d.name}
          </Text>
          <Text style={[styles.facts, { color: t.outline }]}>
            {facts.join(' · ')}
          </Text>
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
    <WCard
      icon={CloudIcon}
      fold={useCardFold('never')}
      title={sk('storage_title')}
    >
      {list?.length ? (
        list.map(d => <Row key={d.id} d={d} />)
      ) : (
        <Note text={sk('no_storage')} />
      )}
      <ActionRow style={styles.add}>
        <WButton full label={sk('add_storage')} onPress={addStorage} />
      </ActionRow>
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
    minHeight: 64,
    paddingVertical: 8,
    borderBottomWidth: 1,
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
  name: { fontSize: 14, fontWeight: '600' },
  facts: { marginTop: 2, fontSize: 12 },
  off: { opacity: 0.62 },
  // The dot itself stays on the card's edge.
  halo: { margin: -3, padding: 3, borderRadius: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  add: { marginVertical: 12 },
});
