// Browser page header badge: whether Parking Intelligence is on and running (#pkHeaderBadge).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { useParking } from '@features/parking/parkingStore';
import { SquareLetterPIcon } from '@components/icons/lucide';

export default function ParkingBadge() {
  const t = useWebTokens();
  const status = useParking(s => s.status);
  if (!status) return null;
  const color = !status.enabled
    ? t.onSurface
    : status.running
    ? t.primary
    : t.warning;
  return (
    <View style={[styles.badge, { backgroundColor: t.cssWell }]}>
      <LineIcon icon={SquareLetterPIcon} size={16} color={color} />
      <Text style={[styles.text, { color }]}>
        {!status.enabled
          ? tr('status.off')
          : status.running
          ? tr('status.on')
          : tr('parking.status_paused')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 35,
    paddingHorizontal: 14,
    borderRadius: 18,
  },
  text: { fontSize: 13, fontWeight: '600' },
});
