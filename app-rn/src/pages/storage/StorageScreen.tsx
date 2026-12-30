// Shared: the Storage page (storage.html): free space per volume, a card per category with its location
// and limit, SD card format, factory dashcam clean-up and trip recovery; Apply in the bottom bar.
import FooterBar, { FOOTER_ROOM } from '@components/layout/FooterBar';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import { ConfirmHost } from '@components/dialog/ConfirmDialog';
import { useCompact, usePagePad } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import { CategoryCard } from './cards/CategoryCard';
import { CdrCard } from './cards/CdrCard';
import { RecoverCard } from './cards/RecoverCard';
import { SdFormatCard } from './cards/SdFormatCard';
import { StorageHero } from './cards/StorageHero';
import { anyDirty, cdrWanted, useStorage } from './store/state';
import { storage } from './store/storage';
import OnePage, { type PageSection } from '@components/layout/OnePage';
import { useUiMode } from '@hooks/uiMode';
import { SdRestartCard } from './cards/SdRestartCard';
import SimplePage from './SimplePage';
import { changedOf } from './store/simple';
import { useRead } from '@hooks/useRead';

export default function StorageScreen() {
  const onePage = useUiMode(s => s.newInterface);
  useEffect(() => {
    storage.start();
    return () => storage.stop();
  }, []);
  const off = !useStorage(s => s.hydrated);
  useRead(['storage', 'page'], async () => storage.tick(), {
    every: 10000,
    off,
  });
  // Another page's switch can change it.
  useRead(['storage', 'usbPower'], storage.loadKeepUsbPower, {
    every: false,
    off,
  });
  return onePage ? <OneStorage /> : <Classic />;
}

function useShown() {
  return useStorage(
    useShallow(s => ({
      dirty: anyDirty(s),
      applying: s.applying,
      showCdr: cdrWanted(s),
      restart: s.sdRestart.supported,
      // The page has nothing to say about a card before the first read.
      format: s.loaded.settings || s.loaded.trips,
    })),
  );
}

function OneStorage() {
  const { dirty, applying, showCdr, restart, format } = useShown();
  const changed = useStorage(useShallow(changedOf));
  const cards: PageSection[] = [
    {
      id: 'surveillance',
      title: tr('storage.simple_group_types'),
      holds: ['surveillanceLimit'],
      body: <CategoryCard section="surveillance" />,
    },
    {
      id: 'recordings',
      holds: ['recordingsLimit'],
      body: <CategoryCard section="recordings" />,
    },
    {
      id: 'trips',
      holds: ['tripsType', 'tripsLimit'],
      body: <CategoryCard section="trips" />,
    },
    restart && { id: 'restart', holds: ['sdRestart'], body: <SdRestartCard /> },
    format && { id: 'format', body: <SdFormatCard /> },
    showCdr && {
      id: 'dashcam',
      holds: ['protectedHours', 'minFilesKeep'],
      body: <CdrCard />,
    },
    { id: 'recover', body: <RecoverCard /> },
  ].filter(c => !!c);
  // Over the first of the tools, whichever this car has.
  cards[3] = { ...cards[3], title: tr('storage.simple_group_tools') };
  return (
    <OnePage
      top={<SimplePage />}
      changed={changed}
      sections={cards}
      apply={{ enabled: dirty, saving: applying, onPress: storage.apply }}
    />
  );
}

function Classic() {
  const padH = usePagePad();
  const t = usePageColors();
  const compact = useCompact();
  const { dirty, applying, showCdr, restart } = useShown();
  return (
    <View style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <StorageHero />
        <View
          style={[
            { paddingHorizontal: padH },
            compact ? styles.bodyCompact : styles.bodyWide,
          ]}
        >
          <CategoryCard section="surveillance" />
          <CategoryCard section="recordings" />
          <CategoryCard section="trips" />
          {restart && <SdRestartCard />}
          <SdFormatCard />
          {showCdr && <CdrCard />}
          <RecoverCard />
        </View>
      </ScrollView>
      <FooterBar
        label={applying ? tr('common.saving') : tr('common.apply_changes')}
        disabled={!dirty || applying}
        onPress={() => storage.apply()}
      >
        {dirty && !applying && (
          <Text
            style={[
              styles.hint,
              { color: t.warning, fontSize: sizes.fs.caption },
            ]}
          >
            {tr('surveillance.unsaved')}
          </Text>
        )}
      </FooterBar>
      <ConfirmHost />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: FOOTER_ROOM },
  bodyCompact: { paddingTop: 12, gap: 16 },
  bodyWide: { paddingTop: 16, gap: 20 },
  hint: { fontWeight: '600' },
});
