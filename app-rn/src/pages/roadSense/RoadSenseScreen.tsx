// Shared: RoadSense settings (road-sense.html).
import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { useOnFocus } from '@hooks/useOnFocus';
import { useRead } from '@hooks/useRead';
import InfoNote from '@components/feedback/InfoNote';
import TabbedPage from '@components/layout/TabbedPage';
import BlindSpotTab from './BlindSpotTab';
import DataTab from './DataTab';
import GeneralTab from './GeneralTab';
import MapTab from './MapTab';
import { load, say, stopPreview, useRoadSense } from './roadSenseStore';
import { useSavedTab } from '@hooks/savedTab';
import WarningsTab from './WarningsTab';

const TABS = {
  general: GeneralTab,
  map: MapTab,
  warnings: WarningsTab,
  data: DataTab,
  blindspot: BlindSpotTab,
};
type TabId = keyof typeof TABS;

export default function RoadSenseScreen({
  header,
}: {
  header: React.ReactNode;
}) {
  const [tab, , pressTab] = useSavedTab<TabId>(
    'road-sense',
    Object.keys(TABS) as TabId[],
  );
  const { loaded, failed } = useRoadSense(
    useShallow(s => ({
      loaded: s.loaded,
      failed: s.failed,
    })),
  );
  useRead(['roadSense'], load, { every: false });
  // The preview covers the car's screen: it ends with its tab, the page and the app.
  useOnFocus(() => {
    const app = AppState.addEventListener('change', state => {
      if (state === 'background') stopPreview(true);
    });
    return () => {
      app.remove();
      stopPreview();
    };
  });
  useEffect(() => {
    if (tab === 'blindspot') return () => void stopPreview();
  }, [tab]);
  const Tab = TABS[tab];
  return (
    <TabbedPage<TabId>
      header={header}
      tabs={(Object.keys(TABS) as TabId[]).map(id => ({
        id,
        label: say(`tab_${id}`),
      }))}
      active={tab}
      onChange={pressTab}
    >
      {failed && <InfoNote warning text={tr('errors.load_failed')} />}
      {loaded && <Tab />}
    </TabbedPage>
  );
}
