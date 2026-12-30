// Shared: with Settings > Privacy > "Screenshot privacy" on, hides what it lies over: maps, pictures, QR codes,
// addresses. What is under it still works.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useCarSettings } from '@hooks/carSettings';

export const PRIVATE = { backgroundColor: '#1E242B' };

export default function PrivateCover() {
  const on = useCarSettings(s => s.privacy);
  return on ? (
    <View pointerEvents="none" style={[styles.cover, PRIVATE]} />
  ) : null;
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    elevation: 10,
  },
});
