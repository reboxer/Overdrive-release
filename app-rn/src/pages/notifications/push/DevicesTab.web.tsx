// Browser: every device that gets push notifications from the car.
import React, { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import SettingRow from '@components/rows/SettingRow';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { useCardFold } from '@components/cards/fold';
import WCard from '@components/cards/WCard';
import { loadPush, removeDevice, usePush } from './pushStore.web';
import { TabletIcon } from '@components/icons/lucide';
import { dayAndTime } from '@i18n/dateText';

export default function DevicesTab() {
  const fold = useCardFold('never');
  const t = usePageColors();
  const { devices, me, busy } = usePush(
    useShallow(s => ({ devices: s.devices, me: s.me, busy: s.busy })),
  );
  useEffect(() => {
    loadPush();
  }, []);
  return (
    <WCard
      icon={TabletIcon}
      fold={fold}
      title={tr('notif.registered_devices')}
      desc={tr('notif.devices_sub')}
    >
      {!devices.length && (
        <Text
          style={[
            styles.empty,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
          ]}
        >
          {tr('notif.no_devices')}
        </Text>
      )}
      {devices.map((d, i) => (
        <SettingRow
          wide
          key={d.id}
          last={i === devices.length - 1}
          name={
            // The browser registers itself with this English word.
            d.label === 'Browser'
              ? tr('notif.device_browser')
              : d.label || tr('notif.unnamed_device')
          }
          badge={d.id === me ? tr('notif.device_this_device') : undefined}
          desc={[
            tr('notif.device_last_seen', {
              time: d.lastSeenAt
                ? dayAndTime(d.lastSeenAt)
                : tr('notif.device_never'),
            }),
          ]}
          control={
            <WButton
              height={40}
              danger
              label={tr(
                d.id === me
                  ? 'notif.device_remove_this'
                  : 'notif.device_remove',
              )}
              disabled={busy}
              onPress={() => removeDevice(d)}
            />
          }
        />
      ))}
    </WCard>
  );
}

const styles = StyleSheet.create({
  empty: { paddingVertical: 24, textAlign: 'center' },
});
