// Shared: the stay that followed a trip, at the foot of its card.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import type { ParkingSession } from '@api/endpoints/parking';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { levelOf } from '@lib/parkingFormat';
import { stayDuration } from './parkingStays';
import { SquareLetterPIcon } from '@components/icons/lucide';

export default function ParkingStrip({
  stay,
  onPress,
}: {
  stay: ParkingSession;
  onPress: () => void;
}) {
  const t = useWebTokens();
  const car = sizes.button.height > 48;
  const place = stay.safeZone || stay.place?.short || stay.place?.displayName;
  const signage = levelOf(stay);
  const events = stay.eventCount || 0;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={[
        styles.strip,
        { minHeight: car ? 56 : 44, backgroundColor: t.cssWell },
      ]}
    >
      <LineIcon icon={SquareLetterPIcon} size={16} color={t.primary} />
      <Text
        style={[
          styles.text,
          {
            color: t.onSurfaceVariant,
            fontSize: car ? sizes.fs.label : sizes.fs.caption,
          },
        ]}
      >
        {stayDuration(stay)}
        {place ? ` · ${place}` : ''}
        {signage !== '' && ' · '}
        {signage !== '' && (
          <Text style={[styles.signage, { color: t.primary }]}>{signage}</Text>
        )}
        {events > 0 ? ` · ${tr('parking.events_n', { n: events })}` : ''}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  text: { flex: 1 },
  signage: { fontWeight: '600' },
});
