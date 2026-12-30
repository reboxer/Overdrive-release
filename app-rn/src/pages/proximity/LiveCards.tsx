// Shared: the live view and the approved phones, side by side where there is room.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import LiveCard from './LiveCard';
import { useWidth } from './parts';
import PhoneCard from './PhoneCard';

export default function LiveCards() {
  const { stacked } = useWidth();
  return (
    <View style={[styles.cards, !stacked && styles.side]}>
      <View style={!stacked && styles.wide}>
        <LiveCard />
      </View>
      <View style={!stacked && styles.narrow}>
        <PhoneCard />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { gap: 16 },
  side: { flexDirection: 'row' },
  wide: { flex: 1.6, flexBasis: 0, minWidth: 0 },
  narrow: { flex: 1, flexBasis: 0, minWidth: 0 },
});
