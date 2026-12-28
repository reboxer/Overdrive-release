// Shared: the Storage page (storage.html): free space per volume, a card per category with its location
// and limit, SD card format, factory dashcam clean-up and trip recovery; Apply in the bottom bar.
import React, { useEffect } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { sizes } from '@theme/sizes';
import { ConfirmHost } from '@components/dialog/ConfirmDialog';
import WButton from '@components/buttons/WButton';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import { tr } from '@i18n/useT';
import { CategoryCard } from './cards/CategoryCard';
import { CdrCard } from './cards/CdrCard';
import { RecoverCard } from './cards/RecoverCard';
import { SdFormatCard } from './cards/SdFormatCard';
import { StorageHero } from './cards/StorageHero';
import { anyDirty, cdrWanted, useStorage } from './store/state';
import { storage } from './store/storage';

export default function StorageScreen({
  header,
}: {
  header?: React.ReactNode;
}) {
  const t = useWebTokens();
  const compact = useCompact();
  useEffect(() => {
    storage.start();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') storage.resume();
    });
    return () => {
      sub.remove();
      storage.stop();
    };
  }, []);
  const { dirty, applying, showCdr } = useStorage(
    useShallow(s => ({
      dirty: anyDirty(s),
      applying: s.applying,
      showCdr: cdrWanted(s),
    })),
  );
  return (
    <View style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {header}
        <StorageHero />
        <View
          style={[
            { paddingHorizontal: sizes.pagePadH },
            compact ? styles.bodyCompact : styles.bodyWide,
          ]}
        >
          <CategoryCard section="surveillance" />
          <CategoryCard section="recordings" />
          <CategoryCard section="trips" />
          <SdFormatCard />
          {showCdr && <CdrCard />}
          <RecoverCard />
        </View>
      </ScrollView>
      <View
        style={[
          styles.footer,
          { backgroundColor: t.card, borderTopColor: t.hairline },
        ]}
      >
        <WButton
          label={applying ? tr('common.saving') : tr('common.apply_changes')}
          disabled={!dirty || applying}
          onPress={() => storage.apply()}
        />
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
      </View>
      <ConfirmHost />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  bodyCompact: { paddingTop: 12, gap: 16 },
  bodyWide: { paddingTop: 16, gap: 20 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  hint: { fontWeight: '600' },
});
