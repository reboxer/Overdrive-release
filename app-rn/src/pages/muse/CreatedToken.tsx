// Shared: a new token, shown this once: as a QR code and as text, with what to tell Muse.
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import type { MuseScope, MuseStatus, NewMuseToken } from '@api/endpoints/muse';
import { tr } from '@i18n/useT';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import WButton from '@components/buttons/WButton';
import InfoNote from '@components/feedback/InfoNote';
import Note from '@components/feedback/Note';
import { useNarrow } from '@components/layout/layout';
import PrivateCover from '@components/privacy/PrivateCover';
import { Mono } from './CarLinkCard';
import { hostOf, say, setupText } from '@features/muse/museText';
import { copy } from '@features/muse/useMuse';

/** Kept by the page only while it is on screen. */
export interface Created extends NewMuseToken {
  label: string;
  scope: MuseScope;
}

export default function CreatedToken({
  made,
  status,
  onDone,
}: {
  made: Created;
  status: MuseStatus | null;
  onDone: () => void;
}) {
  const t = usePageColors();
  const narrow = useNarrow();
  const link = hostOf(made.endpoint?.url) ? made.endpoint : status?.endpoint;
  const host = hostOf(link?.url);
  const size = sizes.button.height > 48 ? 264 : 216;
  const head = [styles.head, { color: t.onSurface, fontSize: sizes.fs.body }];
  return (
    <View style={[styles.box, { backgroundColor: t.well }]}>
      <Text
        accessibilityRole="header"
        style={[head, { fontSize: sizes.fs.title }]}
      >
        {say('created_title', { label: made.label })}
      </Text>
      <InfoNote warning text={say('shown_once')} />
      <View style={[styles.parts, narrow && styles.under]}>
        <View style={{ width: size }}>
          <View
            accessible
            accessibilityLabel={say('qr_label')}
            style={styles.qr}
          >
            <QRCode value={made.token} size={size} quietZone={16} ecl="M" />
            <PrivateCover />
          </View>
          <Note text={say('qr_caption')} style={styles.caption} />
        </View>
        <View style={styles.main}>
          <Text style={head}>{say('token_title')}</Text>
          <Mono large text={made.token} />
          <View style={styles.buttons}>
            <WButton
              label={say('copy_token')}
              onPress={() => copy(made.token, 'token_copied')}
            />
          </View>
          <Text style={[head, styles.next]}>{say('setup_title')}</Text>
          {host ? (
            <>
              <Note text={say('setup_desc')} />
              <ScrollView
                nestedScrollEnabled
                style={[styles.prompt, { backgroundColor: t.tile }]}
                contentContainerStyle={styles.promptText}
              >
                <Note selectable text={setupText(host, status)} />
                <PrivateCover />
              </ScrollView>
              <View style={styles.buttons}>
                <WButton
                  secondary
                  label={say('copy_setup')}
                  onPress={() => copy(setupText(host, status), 'setup_copied')}
                />
              </View>
              {!link?.stable && (
                <InfoNote warning text={say('link_unstable')} />
              )}
            </>
          ) : (
            <InfoNote warning text={say('setup_no_link')} />
          )}
          {!status?.enabled && <InfoNote text={say('created_off')} />}
          {made.scope === 'control' && !status?.allowControl && (
            <InfoNote text={say('created_read_only')} />
          )}
        </View>
      </View>
      <View style={styles.buttons}>
        <WButton secondary label={tr('common.done')} onPress={onDone} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 16, padding: 16, borderRadius: 14 },
  head: { fontWeight: '600' },
  parts: { flexDirection: 'row', gap: 16, marginTop: 12 },
  under: { flexDirection: 'column' },
  qr: { borderRadius: 14, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  caption: { marginTop: 8 },
  main: { flexShrink: 1, flexGrow: 1 },
  next: { marginTop: 16 },
  prompt: {
    maxHeight: 280,
    marginTop: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  promptText: { paddingVertical: 12 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
