// Shared: Key Mapping: what the steering-wheel and dash buttons do, and the dashboard's own buttons.
import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useLinkedTab } from '@hooks/savedTab';
import { useInFront } from '@hooks/useInFront';
import { tr } from '@i18n/useT';
import { useOnFocus } from '@hooks/useOnFocus';
import { sizes } from '@theme/sizes';
import Hero from '@components/layout/Hero';
import Icon from '@components/icons/Icon';
import InfoNote from '@components/feedback/InfoNote';
import PageTabs from '@components/layout/PageTabs';
import Toggle from '@components/forms/Toggle';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import SignInCard from '@auth/SignInCard';
import { km } from './actionText';
import AddTab from './AddTab';
import BindingsTab from './BindingsTab';
import { saveTab } from '@hooks/savedTab';
import {
  keysArrive,
  loadKeymap,
  openTab,
  refreshService,
  saveConfig,
  useKeymap,
} from './keymapStore';
import TabPane from '@components/layout/TabPane';
import Skeleton from '@components/feedback/Skeleton';

const CHECK_EVERY = 5500;
/** About 44 seconds: the service can take that long after the car starts. */
const CHECKS = 8;

/** Looks again a few times until the service runs, so the note about it goes away by itself. */
function useServiceCheck() {
  const { waiting, tab, saving } = useKeymap(
    useShallow(s => ({
      waiting: s.page === 'ready' && s.config.enabled && !keysArrive(s),
      tab: s.tab,
      saving: s.saving,
    })),
  );
  const shown = useInFront();
  // Starts over after a save, on another tab and on coming back.
  useEffect(() => {
    if (!waiting || !shown || saving) return;
    let left = CHECKS;
    const timer = setInterval(() => {
      refreshService();
      if (--left === 0) clearInterval(timer);
    }, CHECK_EVERY);
    return () => clearInterval(timer);
  }, [waiting, shown, saving, tab]);
}

export default function KeyMappingScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const t = useWebTokens();
  const { page, enabled, saving, tab } = useKeymap(
    useShallow(s => ({
      page: s.page,
      enabled: s.config.enabled,
      saving: s.saving,
      tab: s.tab,
    })),
  );
  useLinkedTab(['add', 'bindings'], openTab);
  const scroll = useRef<ScrollView>(null);
  const bodyAt = useRef(0);
  useServiceCheck();
  useOnFocus(() => {
    loadKeymap();
  });
  const retry = () => {
    useKeymap.setState({ page: 'loading' });
    loadKeymap();
  };

  const body = () => {
    if (page === 'signin') return <SignInCard onSignedIn={retry} />;
    if (page === 'loading')
      return (
        <Skeleton style={[styles.skeleton, { backgroundColor: t.tile }]} />
      );
    if (page === 'error')
      return (
        <WCard>
          <InfoNote warning text={km('load_failed')} />
          <View style={styles.retry}>
            <WButton secondary label={tr('common.retry')} onPress={retry} />
          </View>
        </WCard>
      );
    return tab === 'bindings' ? (
      <BindingsTab />
    ) : (
      <AddTab
        onPreset={y => scroll.current?.scrollTo({ y: bodyAt.current + y })}
      />
    );
  };
  return (
    <ScrollView
      ref={scroll}
      style={[styles.flex, { backgroundColor: t.body }]}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      {header}
      <Hero
        icon={(size, color) => (
          <Icon name="key_mapping" size={size} color={color} />
        )}
        title={km('enable')}
        badge={km(enabled ? 'badge_on' : 'badge_off')}
        badgeOn={enabled}
        desc={km('enable_desc')}
        toggle={
          <Toggle
            label={km('enable')}
            value={enabled}
            disabled={page !== 'ready' || saving}
            onChange={on => saveConfig({ enabled: on })}
          />
        }
      />
      {page === 'ready' && (
        <PageTabs
          tabs={[
            { id: 'bindings', label: km('tab_bindings') },
            { id: 'add', label: km('tab_add') },
          ]}
          active={tab}
          onChange={id => {
            saveTab('key-mapping', id);
            openTab(id);
          }}
        />
      )}
      <View
        onLayout={e => (bodyAt.current = e.nativeEvent.layout.y)}
        style={[styles.body, { paddingHorizontal: sizes.pagePadH }]}
      >
        <TabPane id={tab}>{body()}</TabPane>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingBottom: 32 },
  body: { gap: 16, paddingTop: 16 },
  skeleton: { height: 280, borderRadius: 20, opacity: 0.6 },
  retry: { alignItems: 'flex-start', marginTop: 12 },
});
