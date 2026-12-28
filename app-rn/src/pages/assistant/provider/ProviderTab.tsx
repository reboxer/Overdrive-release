// Shared: the Provider tab: the AI provider, and the hands-free voice assistant.
import React from 'react';
import { View } from 'react-native';
import HandsFreeCard from '../voice/HandsFreeCard';
import ProviderCard from './ProviderCard';

export default function ProviderTab({
  onSetUp,
  onVoiceAt,
}: {
  onSetUp: () => void;
  /** Where the voice assistant's card starts, below the page's other parts. */
  onVoiceAt: (y: number) => void;
}) {
  return (
    <>
      <ProviderCard />
      <View onLayout={e => onVoiceAt(e.nativeEvent.layout.y)}>
        <HandsFreeCard onSetUp={onSetUp} />
      </View>
    </>
  );
}
