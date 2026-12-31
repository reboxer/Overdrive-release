// Shared: Proximity in the new interface: the Simple cards, then the classic ones behind "Show advanced options".
import React, { useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import WCard from '@components/cards/WCard';
import OnePage, { type PageSection } from '@components/layout/OnePage';
import ActivityCard from './ActivityCard';
import BleProbeCard from './BleProbeCard';
import BluetoothBadge from './BluetoothBadge';
import { ErrorBox } from './parts';
import { say } from './proximityDraft';
import { saveRules, useProximity } from './proximityStore';
import LiveCards from './LiveCards';
import ModeRow from './ModeRow';
import RulesCard from './RulesCard';
import { ChartCard, SignalSettings } from './SignalCards';
import { changedOf, factsOf } from './simple/facts';
import SimpleCards from './simple/SimpleCards';
import { ActivityIcon, RadioIcon } from '@components/icons/lucide';

const HOLDS = [
  'cloudFallback',
  'keyFobLock',
  'phonePriority',
  'lockWithKeyInside',
  'awayFirst',
  'lockOutsideZones',
  'unlockOutsideZones',
  'bluetoothOffInZones',
  'audioOnPhone',
  'd50f',
  'di5Probe',
  'notifyPush',
  'notifyTelegram',
];

export default function OnePageProximity() {
  const { page, error, status, devices, advanced } = useProximity(
    useShallow(s => ({
      page: s.page,
      error: s.error,
      status: s.status,
      devices: s.devices,
      advanced: !!s.draft?.advanced,
    })),
  );
  /** Where the safe locations are in the rules card. */
  const zones = useRef(0);
  const ready = page === 'ready' && !!status;
  const sections: PageSection[] = !ready
    ? []
    : [
        {
          id: 'signal',
          title: say('group_signal'),
          holds: ['advanced'],
          body: <ModeRow own />,
        },
        {
          id: 'live',
          title: say('group_live'),
          body: (
            <WCard icon={RadioIcon} title={say('fold_live')}>
              <View style={styles.cards}>
                <LiveCards />
                {advanced && <ChartCard />}
              </View>
            </WCard>
          ),
        },
        ...(advanced
          ? [
              {
                id: 'tuning',
                title: say('group_rules'),
                body: <SignalSettings />,
              },
            ]
          : []),
        {
          id: 'rules',
          title: advanced ? undefined : say('group_rules'),
          holds: HOLDS,
          body: toTop => (
            <RulesCard
              onSave={async () => {
                if ((await saveRules()) === 'zones') toTop(zones.current);
              }}
              onZones={y => (zones.current = y)}
            />
          ),
        },
        ...(advanced ? [{ id: 'ble', body: <BleProbeCard /> }] : []),
        {
          id: 'activity',
          title: say('group_activity'),
          body: (
            <WCard icon={ActivityIcon} title={say('fold_events')}>
              <ActivityCard />
            </WCard>
          ),
        },
      ];
  return (
    <OnePage
      top={
        <>
          {Platform.OS !== 'web' && <BluetoothBadge />}
          {/* No connection is said in the card, with Try again. */}
          {!!error && page !== 'error' && <ErrorBox text={error} />}
          <SimpleCards />
        </>
      }
      changed={
        ready ? changedOf(status, factsOf(status, devices, 0, false)) : []
      }
      sections={sections}
    />
  );
}

const styles = StyleSheet.create({ cards: { gap: 16 } });
