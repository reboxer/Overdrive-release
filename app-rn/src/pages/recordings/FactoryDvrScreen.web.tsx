// Browser: BYD's own dashcam clips on the car's microSD card (factory-dvr.html). Read-only.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useNavigation } from '@react-navigation/native';
import { useRead } from '@hooks/useRead';
import {
  factoryDvrApi,
  factoryFilePath,
  type FactoryFile,
} from '@api/endpoints/factoryDvr';
import { sizeText } from '@i18n/bytes';
import { dayAndTime } from '@i18n/dateText';
import { tr } from '@i18n/useT';
import { downloadMedia, mediaUrl } from '@platform/media';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';

export default function FactoryDvrScreen({
  header,
}: {
  header?: React.ReactNode;
}) {
  const t = useWebTokens();
  const navigation = useNavigation<any>();
  const list = useRef<FlashListRef<FactoryFile>>(null);
  const {
    data,
    failed,
    reading: busy,
    again,
  } = useRead(['factoryDvr'], factoryDvrApi.list);
  // The list goes while the card is read again.
  const files = (!busy && !failed && data?.videos) || [];
  const [noPlay, setNoPlay] = useState(false);
  const [playing, setPlaying] = useState<{
    file: FactoryFile;
    url: string;
  } | null>(null);

  const load = () => {
    setPlaying(null);
    again();
  };
  const status = busy
    ? tr('factory_dvr.scanning')
    : failed
    ? tr('factory_dvr.unavailable')
    : noPlay
    ? tr('factory_dvr.play_failed')
    : !data?.found
    ? tr('factory_dvr.missing')
    : !files.length
    ? tr('factory_dvr.empty')
    : [
        tr('factory_dvr.videos_count', { count: files.length }),
        ...(data.limited ? [tr('factory_dvr.limited')] : []),
      ].join(' · ');
  // Leaving the page stops the clip.
  useEffect(
    () => navigation.addListener('blur', () => setPlaying(null)),
    [navigation],
  );

  const play = async (file: FactoryFile) => {
    setNoPlay(false);
    setPlaying({ file, url: await mediaUrl(factoryFilePath(file.id)) });
    list.current?.scrollToOffset({ offset: 0, animated: true });
  };
  const soft = { color: t.onSurfaceVariant };
  return (
    <FlashList
      ref={list}
      data={files}
      extraData={t}
      keyExtractor={f => f.id}
      style={{ backgroundColor: t.body }}
      contentContainerStyle={styles.scroll}
      ListHeaderComponent={
        <>
          {header}
          <View style={[styles.page, { paddingHorizontal: sizes.pagePadH }]}>
            <View style={styles.actions}>
              <WButton
                secondary
                label={tr('factory_dvr.back')}
                onPress={() => navigation.navigate('recordings')}
              />
              <WButton
                label={tr('factory_dvr.refresh')}
                disabled={busy}
                onPress={load}
              />
            </View>
            <Text style={[styles.text, soft]}>{tr('factory_dvr.help')}</Text>
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.text, { color: t.onSurface }]}
            >
              {status}
            </Text>
            {playing && (
              <View style={[styles.player, { backgroundColor: t.tile }]}>
                <Text style={[styles.text, { color: t.onSurface }]}>
                  {playing.file.relativePath}
                </Text>
                <video
                  key={playing.url}
                  src={playing.url}
                  controls
                  autoPlay
                  playsInline
                  onError={() => setNoPlay(true)}
                  style={VIDEO}
                />
              </View>
            )}
          </View>
        </>
      }
      renderItem={({ item: f }) => (
        <View style={[styles.page, { paddingHorizontal: sizes.pagePadH }]}>
          <View style={[styles.clip, { backgroundColor: t.tile }]}>
            <View style={styles.name}>
              <Text style={[styles.path, { color: t.onSurface }]}>
                {f.relativePath}
              </Text>
              <Text style={[styles.text, soft]}>
                {`${dayAndTime(f.modified)} · ${sizeText(f.bytes)}`}
              </Text>
            </View>
            <View style={styles.actions}>
              <WButton
                secondary
                label={tr('factory_dvr.play')}
                onPress={() => play(f)}
              />
              <WButton
                secondary
                label={tr('factory_dvr.save_copy')}
                onPress={() =>
                  downloadMedia(factoryFilePath(f.id, true), f.name)
                }
              />
            </View>
          </View>
        </View>
      )}
    />
  );
}

const VIDEO: React.CSSProperties = {
  width: '100%',
  maxHeight: '60vh',
  borderRadius: 12,
  background: '#000000',
};

const styles = StyleSheet.create({
  scroll: { paddingBottom: 32 },
  page: {
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
    paddingTop: 12,
    gap: 12,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  text: { fontSize: 13 },
  player: { padding: 14, borderRadius: 20, gap: 10 },
  clip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 20,
  },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 260, gap: 4 },
  path: { fontSize: 14, fontWeight: '600' },
});
