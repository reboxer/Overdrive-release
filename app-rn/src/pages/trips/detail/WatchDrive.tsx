// Shared: opens the trip's recordings on the Timeline.
import React from 'react';
import { useNavigation } from '@react-navigation/native';
import type { Trip } from '@api/endpoints/trip';
import HeaderButton from '@components/buttons/HeaderButton';
import { tr } from '@i18n/useT';

const PLAY = '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>';

export default function WatchDrive({ trip }: { trip: Trip }) {
  const navigation = useNavigation<any>();
  if (!(trip.startTime > 0)) return null;
  return (
    <HeaderButton
      icon={PLAY}
      label={tr('tlview.watchDrive')}
      onPress={() =>
        navigation.navigate('recordings', {
          view: 'timeline',
          t: trip.startTime,
          end: trip.endTime || undefined,
        })
      }
    />
  );
}
