// Shared: the car's Bluetooth radio (#raBluetoothStatus): in the browser's page header, above the page in the car.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { isSimple, useUiMode } from '@hooks/uiMode';
import { useTheme } from '@theme/colors';
import LineIcon from '@components/icons/LineIcon';
import { say } from './proximityDraft';
import { useProximity } from './proximityStore';
import { radioView } from './view/radio';
import { BluetoothIcon } from '@components/icons/lucide';

export default function BluetoothBadge() {
  const simple = useUiMode(isSimple);
  const theme = useTheme();
  const t = theme.page;
  const { radio, receivedAt, unreachable } = useProximity(
    useShallow(s => ({
      radio: s.status?.bluetooth,
      receivedAt: s.receivedAt,
      unreachable: s.failures > 0,
    })),
  );
  const { state, label, detail } = radioView(
    radio,
    receivedAt ? Math.max(0, Date.now() - receivedAt) : 0,
    unreachable,
  );
  if (simple) return null;
  const look = {
    on: { color: theme.primary, back: theme.primaryContainer },
    off: { color: t.onSurfaceVariant, back: t.well },
    turning_on: { color: t.tertiary, back: t.tertiarySoft },
    turning_off: { color: t.tertiary, back: t.tertiarySoft },
    stale: { color: t.bad, back: t.badSoft },
    unavailable: { color: t.bad, back: t.badSoft },
    unknown: { color: t.onSurface, back: t.well },
  }[state];
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={say('bluetooth_status_aria', { label, detail })}
      style={[styles.badge, { backgroundColor: look.back }]}
    >
      <LineIcon
        icon={BluetoothIcon}
        size={16}
        color={look.color}
        strokeWidth={1.8}
      />
      <Text style={[styles.label, { color: look.color }]}>
        {say('bluetooth_label')}
      </Text>
      <Text style={[styles.value, { color: look.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    height: 35,
    paddingHorizontal: 14,
    borderRadius: 18,
  },
  label: { marginStart: 8, fontSize: 13, fontWeight: '500' },
  value: { marginStart: 6, fontSize: 13, fontWeight: '600' },
});
