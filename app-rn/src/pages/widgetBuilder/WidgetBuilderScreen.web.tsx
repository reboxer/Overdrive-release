// Browser: the Widget Builder: design a widget on the car's screen, the ones saved on the car, and shared ones.
import React, { useEffect } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useShallow } from 'zustand/react/shallow';
import { getSignals } from './web/customWidgets';
import { Waiting } from '@features/automations/shared';
import { useCompact } from '@components/layout/layout';
import { useToastArea } from '@components/toast/toastArea';
import TabbedPage from '@components/layout/TabbedPage';
import { useOnFocus } from '@hooks/useOnFocus';
import { useRead } from '@hooks/useRead';
import {
  openLast,
  openMine,
  openSection,
  openTemplate,
  readPrefs,
} from './web/actions';
import { useBuilder, type Section } from './web/builderStore';
import CommunityTab, { useCommunityList } from './web/CommunityTab';
import DesignTab from './web/DesignTab';
import { loadFaces } from './web/engine/measure';
import type { Units } from './web/engine/types';
import { loadMine } from './web/mine';
import MineTab from './web/MineTab';
import { rebuild, startHistory } from './web/readings';
import { startingData } from './web/simulation';
import { say } from './web/text';
import { useColorScheme } from '@theme/scheme';

const SECTIONS: Record<Section, [React.ComponentType, string]> = {
  design: [DesignTab, 'mode_design'],
  mine: [MineTab, 'tab_mine'],
  community: [CommunityTab, 'mode_community'],
};
const RETRY_MS = 3000;
const NO_LIST = { rows: [] };

function readUnits(u: Partial<Record<keyof Units, string>> = {}): Units {
  const tyre = u.tyre?.toLowerCase();
  return {
    distance: u.distance === 'mi' ? 'mi' : 'km',
    tyre: tyre === 'bar' || tyre === 'kpa' ? tyre : 'psi',
  };
}

/** Waits for the car's list of readings; nothing can be drawn without it. */
function Opening() {
  const dark = useColorScheme() !== 'light';
  const failed = useBuilder(s => s.failed);
  const open = async () => {
    if (useBuilder.getState().ready) return;
    const r = await getSignals();
    const signals = r.data.signals;
    if (!r.ok || !signals?.length) return useBuilder.setState({ failed: true });
    const units = readUnits(r.data.units);
    useBuilder.setState({
      signals,
      units,
      carUnits: units,
      data: startingData(signals),
      failed: false,
    });
    readPrefs(dark);
    startHistory();
    // Words measured before the car's font is here are measured again.
    loadFaces().then(ok => ok && rebuild({}));
    openLast();
    await loadMine();
    useBuilder.setState({ ready: true });
  };
  useRead(['builder', 'open', dark], open, { every: RETRY_MS });
  return <Waiting failed={failed} />;
}

/** Links may name a section, a ready-made widget or one saved on the car. */
function useLink(ready: boolean) {
  const params = useRoute().params as Record<string, string> | undefined;
  const navigation = useNavigation();
  const { mode, tab, tpl, edit } = params ?? {};
  const section = mode ?? tab;
  useEffect(() => {
    if (section && section in SECTIONS) openSection(section as Section);
  }, [section]);
  useEffect(() => {
    if (!ready) return;
    if (tpl) openTemplate(tpl);
    else if (edit) openMine(edit);
    // Once: a reload shouldn't open it over newer work.
    if (tpl || edit)
      navigation.setParams({ tpl: undefined, edit: undefined } as never);
  }, [ready, tpl, edit, navigation]);
}

/** On a phone messages show over the tabs, not over the controls under the preview. */
const TABS_TOP = 84;

export default function WidgetBuilderScreen() {
  const { ready, section } = useBuilder(
    useShallow(s => ({
      ready: s.ready,
      section: s.section,
    })),
  );
  useLink(ready);
  const compact = useCompact();
  useOnFocus(() => {
    useToastArea.setState({ top: compact ? TABS_TOP : null });
    return () => useToastArea.setState({ top: null });
  }, [compact]);
  const community = useCommunityList();
  const Body = SECTIONS[section][0];
  return (
    <TabbedPage<Section>
      tabs={(Object.keys(SECTIONS) as Section[]).map(id => ({
        id,
        label: say(SECTIONS[id][1]),
      }))}
      active={section}
      onChange={openSection}
      long={ready && section === 'community' ? community : NO_LIST}
    >
      {ready ? <Body /> : <Opening />}
    </TabbedPage>
  );
}
