// Shared: the performance monitor: battery reports, the head unit's load, data usage, live charts and resets.
import React, { useEffect, useState } from 'react';
import { useRoute } from '@react-navigation/native';
import TabbedPage from '@components/layout/TabbedPage';
import BatteryTab from './battery/BatteryTab';
import DataTab from './DataTab';
import { useLiveReadings } from './live/liveStore';
import LiveTab from './live/LiveTab';
import { say } from './perfText';
import ResetTab from './ResetTab';
import { useSavedTab } from '@hooks/savedTab';
import SystemTab from './live/SystemTab';

const TABS = ['battery', 'system', 'data', 'live', 'reset'] as const;
type TabId = (typeof TABS)[number];

/** The link in the notification about a pack capacity that doesn't fit. */
const SOH_LINK = 'soh-fix';
/** Diagnostics' 12 V tile. */
const VOLTS_LINK = 'batt12v';

export default function PerformanceScreen() {
  const link = useRoute().params as { tab?: string } | undefined;
  const [tab, setTab, pressTab] = useSavedTab<TabId>('performance', TABS);
  const [asked, setAsked] = useState<string | null>(null);
  const [scrollTo, setScrollTo] = useState<{ y: number; key: number }>();
  useLiveReadings(tab === 'system' || tab === 'live');

  // The whole link, so the same one can be opened twice.
  useEffect(() => {
    if (link?.tab === SOH_LINK || link?.tab === VOLTS_LINK) {
      setTab('battery');
      setAsked(link.tab);
    }
  }, [link, setTab]);
  const found = (y: number) => {
    setAsked(null);
    setScrollTo({ y, key: Date.now() });
  };

  return (
    <TabbedPage
      tabs={TABS.map(id => ({ id, label: say(`tab_${id}`) }))}
      active={tab}
      onChange={pressTab}
      scrollTo={scrollTo}
    >
      {tab === 'battery' && (
        <BatteryTab
          onHealthCard={asked === SOH_LINK ? found : undefined}
          onVoltCard={asked === VOLTS_LINK ? found : undefined}
        />
      )}
      {tab === 'system' && <SystemTab />}
      {tab === 'data' && <DataTab />}
      {tab === 'live' && <LiveTab />}
      {tab === 'reset' && <ResetTab />}
    </TabbedPage>
  );
}
