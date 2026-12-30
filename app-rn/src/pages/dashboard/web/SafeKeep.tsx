// Browser: what SafeKeep is doing; the card shows only while it is on.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { SafeKeepStatus } from '@api/endpoints/safeKeep';
import WButton from '@components/buttons/WButton';
import Dot from '@components/feedback/Dot';
import {
  needsLook,
  sk,
  speedText,
  statusReason,
} from '@features/safeKeep/safeKeepText';
import { sizeText } from '@i18n/bytes';
import { num } from '@i18n/number';
import { tr } from '@i18n/useT';
import { usePageColors, type PageColors } from '@theme/colors';
import { Bar, CardHead, DashCard, Grip } from './parts';

function summary(s: SafeKeepStatus | null, t: PageColors) {
  const plain = { label: '', dot: t.outline, reason: '', queue: '' };
  if (!s) return { ...plain, label: sk('load_failed'), dot: t.warning };
  if (!s.destinations?.length)
    return { ...plain, label: sk('badge_on'), reason: sk('setup_empty') };
  let count = 0;
  let bytes = 0;
  let failed = 0;
  for (const lane of Object.values(s.backlog ?? {})) {
    count += lane?.count ?? 0;
    bytes += lane?.bytes ?? 0;
    failed += lane?.failed ?? 0;
  }
  const bad = s.destinations.find(needsLook);
  const [label, dot] =
    failed || bad
      ? ['badge_attention', t.warning]
      : s.state === 'uploading'
      ? ['st_uploading', t.primary]
      : s.state === 'paused'
      ? ['st_paused', t.outline]
      : s.state === 'waiting' || count
      ? ['st_waiting', t.warning]
      : ['st_idle', t.online];
  return {
    label: sk(label),
    dot,
    reason: statusReason(s, bad?.state ?? s.reason, bad),
    queue: [
      `${sk('queue_title')}: ${num(count, 0)}`,
      count > 0 && sk('to_upload', { size: sizeText(bytes) }),
      failed > 0 && sk('n_failed', { n: num(failed, 0) }),
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

/** null: the car doesn't answer. Old progress isn't shown as if it were now. */
export default function SafeKeep({
  status,
}: {
  status: SafeKeepStatus | null;
}) {
  const t = usePageColors();
  const navigation = useNavigation();
  const { label, dot, reason, queue } = summary(status, t);
  const soft = [styles.soft, { color: t.onSurfaceVariant }];
  const nameOf = (id: string) =>
    status?.destinations?.find(d => d.id === id)?.name;
  return (
    <DashCard>
      <CardHead
        kicker={sk('status_title')}
        title={tr('nav.safekeep')}
        end={<Grip />}
      />
      <View aria-live="polite">
        <View style={styles.state}>
          <Dot size={8} color={dot} />
          <Text style={[styles.label, { color: t.onSurface }]}>{label}</Text>
        </View>
        {!!reason && <Text style={soft}>{reason}</Text>}
        {!!queue && <Text style={soft}>{queue}</Text>}
      </View>
      {status?.current?.map(({ name, dest, sent, size, kbps }) => {
        const percent = size > 0 && Math.min(100, (sent * 100) / size);
        return (
          <View key={name + dest} style={styles.transfer}>
            <Text style={[styles.name, { color: t.onSurface }]}>
              {[name, nameOf(dest)].filter(Boolean).join(' → ')}
            </Text>
            {percent !== false && (
              <Bar
                percent={percent}
                height={6}
                face={{ backgroundColor: t.primary }}
                style={styles.bar}
              />
            )}
            <Text style={soft}>
              {[
                sizeText(sent) + (size > 0 ? ` / ${sizeText(size)}` : ''),
                !!kbps && speedText(kbps),
                percent !== false && `${num(percent, 0)}%`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
        );
      })}
      <View style={styles.more}>
        <WButton
          label={tr('nav.safekeep')}
          onPress={() => navigation.navigate('safeKeep' as never)}
        />
      </View>
    </DashCard>
  );
}

const styles = StyleSheet.create({
  state: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  label: { fontSize: 15, fontWeight: '600' },
  soft: { fontSize: 13, lineHeight: 18.2 },
  name: { fontSize: 14, lineHeight: 19.6 },
  transfer: { marginTop: 10 },
  bar: { marginVertical: 4 },
  more: { flexDirection: 'row', marginTop: 14 },
});
