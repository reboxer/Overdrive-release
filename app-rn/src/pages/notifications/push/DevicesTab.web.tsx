// Browser: every device that gets push notifications from the car.
import React, { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import i18next from '@i18n';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import SettingRow, { SettingDesc } from '@components/rows/SettingRow';
import { useWebTokens } from '@theme/webTokens';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { loadPush, removeDevice, usePush } from './pushStore.web';
import { TabletIcon } from '@components/icons/lucide';

export default function DevicesTab() {
  const t = useWebTokens();
  const { devices, me, busy } = usePush(
    useShallow(s => ({ devices: s.devices, me: s.me, busy: s.busy })),
  );
  useEffect(() => {
    loadPush();
  }, []);
  return (
    <WCard icon={TabletIcon} title={tr('notif.registered_devices')}>
      <SettingDesc text={tr('notif.devices_sub')} />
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
                ? new Date(d.lastSeenAt).toLocaleString(i18next.language)
                : tr('notif.device_never'),
            }),
          ]}
          control={
            <WButton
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
