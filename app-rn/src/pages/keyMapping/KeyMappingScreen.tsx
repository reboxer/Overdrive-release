// Shared: Key Mapping: what the steering-wheel and dash buttons do, and the dashboard's own buttons.
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useLinkedTab } from '@hooks/savedTab';
import { useOnFocus } from '@hooks/useOnFocus';
import Hero from '@components/layout/Hero';
import LoadFailed from '@components/feedback/LoadFailed';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import WCard from '@components/cards/WCard';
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
import Skeleton from '@components/feedback/Skeleton';
import TabbedPage from '@components/layout/TabbedPage';
import { useRead } from '@hooks/useRead';
import { KeyboardIcon } from '@components/icons/lucide';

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
  // Starts over after a save and on another tab.
  useRead(['keyMapping', 'service', tab], async () => refreshService(), {
    every: (_, seen) => seen.reads < CHECKS && CHECK_EVERY,
    off: !waiting || saving,
  });
}

export default function KeyMappingScreen() {
  const t = usePageColors();
  const { page, enabled, saving, tab } = useKeymap(
    useShallow(s => ({
      page: s.page,
      enabled: s.config.enabled,
      saving: s.saving,
      tab: s.tab,
    })),
  );
  useLinkedTab(['add', 'bindings'], openTab);
  const [preset, setPreset] = useState<{ y: number; key: number }>();
  useServiceCheck();
  useOnFocus(() => {
    loadKeymap();
  });
  const retry = () => {
    useKeymap.setState({ page: 'loading' });
    loadKeymap();
  };

  const body = () => {
    if (page === 'loading')
      return (
        <Skeleton style={[styles.skeleton, { backgroundColor: t.tile }]} />
      );
    if (page === 'error')
      return (
        <WCard>
          <LoadFailed text={km('load_failed')} onRetry={retry} />
        </WCard>
      );
    return tab === 'bindings' ? (
      <BindingsTab />
    ) : (
      <AddTab onPreset={y => setPreset({ y, key: Date.now() })} />
    );
  };
  return (
    <TabbedPage
      hero={
        <Hero
          on={enabled}
          icon={KeyboardIcon}
          title={km('enable')}
          badgeByTitle
          asRow
          badge={{
            state: enabled ? 'active' : 'inactive',
            text: km(enabled ? 'badge_on' : 'badge_off'),
          }}
          desc={km('enable_desc')}
          control={
            <Toggle
              label={km('enable')}
              value={enabled}
              disabled={page !== 'ready' || saving}
              onChange={on => saveConfig({ enabled: on })}
            />
          }
        />
      }
      tabs={
        page === 'ready'
          ? [
              { id: 'bindings', label: km('tab_bindings') },
              { id: 'add', label: km('tab_add') },
            ]
          : undefined
      }
      active={tab}
      onChange={id => {
        saveTab('key-mapping', id);
        openTab(id);
      }}
      scrollTo={preset}
    >
      {body()}
    </TabbedPage>
  );
}

const styles = StyleSheet.create({
  skeleton: { height: 280, borderRadius: 20, opacity: 0.6 },
});
