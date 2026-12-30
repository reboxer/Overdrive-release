// Shared: the address Muse reaches the car at.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { MuseStatus } from '@api/endpoints/muse';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import InfoNote from '@components/feedback/InfoNote';
import Note from '@components/feedback/Note';
import StatusBadge from '@components/feedback/StatusBadge';
import { LinkInterlockedIcon } from '@components/icons/lucide';
import PrivateCover from '@components/privacy/PrivateCover';
import { SettingDesc } from '@components/rows/SettingRow';
import {
  hostOf,
  linkName,
  mcpUrl,
  say,
  setupText,
} from '@features/muse/museText';
import { copy } from '@features/muse/useMuse';

/** On a patch of its own: an address or a token. */
export function Mono({ text, large }: { text: string; large?: boolean }) {
  const t = usePageColors();
  const fontSize = large ? sizes.fs.body : sizes.fs.label;
  return (
    <View style={[styles.mono, { backgroundColor: large ? t.tile : t.well }]}>
      <Text
        selectable
        style={[
          styles.code,
          { color: t.onSurface, fontSize, lineHeight: fontSize * 1.5 },
        ]}
      >
        {text}
      </Text>
      <PrivateCover />
    </View>
  );
}

export default function CarLinkCard({
  status,
  failed,
}: {
  status: MuseStatus | null;
  failed: boolean;
}) {
  const navigation = useNavigation();
  const link = status?.endpoint;
  const host = hostOf(link?.url);
  // Only one that changes is there: that is said instead of "no link".
  const moving = host
    ? undefined
    : status?.links?.find(l => hostOf(l.url) && !l.stable);
  const changes = host ? !link?.stable : !!moving;
  const kind = host ? linkName(link?.kind) : '';
  return (
    <WCard
      icon={LinkInterlockedIcon}
      title={say('link_title')}
      titleBadge={kind ? <StatusBadge state="inactive" text={kind} /> : null}
    >
      <SettingDesc text={say('link_desc')} />
      {!status && !failed && <Note text={tr('common.loading')} />}
      {!!host && (
        <>
          <Mono text={mcpUrl(host)} />
          <View style={styles.buttons}>
            <WButton
              secondary
              label={say('copy_link')}
              onPress={() => copy(mcpUrl(host), 'endpoint_copied')}
            />
            <WButton
              secondary
              label={say('copy_setup')}
              onPress={() => copy(setupText(host, status), 'setup_copied')}
            />
          </View>
          {!!link?.note && <InfoNote text={link.note} />}
        </>
      )}
      {changes && <InfoNote warning text={say('link_unstable')} />}
      {!!moving?.note && <Note text={moving.note} style={styles.note} />}
      {status && !host && !moving && (
        <InfoNote warning text={say('link_none')} />
      )}
      {status && (changes || !host) && (
        <View style={styles.buttons}>
          <WButton
            secondary
            label={say('open_daemons')}
            onPress={() => navigation.navigate('daemons' as never)}
          />
        </View>
      )}
    </WCard>
  );
}

const styles = StyleSheet.create({
  mono: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    overflow: 'hidden',
  },
  code: { fontFamily: 'monospace' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  note: { marginTop: 6 },
});
