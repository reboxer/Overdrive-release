// Shared: automations: when something happens in the car, do something.
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useLinkedTab } from '@hooks/savedTab';
import { tr } from '@i18n/useT';
import { useOnFocus } from '@hooks/useOnFocus';
import { useRead } from '@hooks/useRead';
import TabbedPage from '@components/layout/TabbedPage';
import AddTab from './AddTab';
import AutomationsTab from './AutomationsTab';
import {
  loadAll,
  loadSchema,
  openTab,
  retryFailed,
  useAutomations,
  type AutomationsTabId,
} from '@features/automations/automationsStore';
import CommunityTab from './CommunityTab';
import GroupsTab from './GroupsTab';
import { saveTab } from '@hooks/savedTab';
import SafetyTab from './SafetyTab';

const TABS: Record<AutomationsTabId, [React.ComponentType, string]> = {
  automations: [AutomationsTab, 'automation.tab_automations'],
  add: [AddTab, 'automation.tab_add'],
  groups: [GroupsTab, 'automation.tab_groups'],
  safety: [SafetyTab, 'automation.tab_safety'],
  community: [CommunityTab, 'community.tab_community'],
};

export default function AutomationsScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const tab = useAutomations(s => s.tab);
  const { language } = useTranslation().i18n;
  useLinkedTab(Object.keys(TABS) as AutomationsTabId[], openTab);
  useOnFocus(() => loadAll());
  useRead(['automations', 'failed'], retryFailed, { every: 10000 });
  useEffect(() => {
    loadSchema();
  }, [language]);
  const [Tab] = TABS[tab];
  return (
    <TabbedPage<AutomationsTabId>
      header={header}
      tabs={(Object.keys(TABS) as AutomationsTabId[]).map(id => ({
        id,
        label: tr(TABS[id][1]),
      }))}
      active={tab}
      onChange={id => {
        saveTab('automations', id);
        openTab(id);
      }}
    >
      <Tab />
    </TabbedPage>
  );
}
