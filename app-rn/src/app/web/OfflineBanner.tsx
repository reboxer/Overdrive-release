// Browser: over the page while it shows what was kept from the car's last answers (core.js).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useOffline } from '@api/offlineCopy';
import { shortWhen } from '@i18n/dateText';
import { tr } from '@i18n/useT';

const DAY_MS = 86_400_000;

export default function OfflineBanner() {
  const { at, connecting } = useOffline();
  if (at === null) return null;
  const days = Math.floor((Date.now() - at) / DAY_MS);
  return (
    <View style={styles.place}>
      <Text
        role="status"
        aria-live="polite"
        style={[styles.card, connecting && styles.connecting]}
      >
        {connecting
          ? tr('offline.connecting', { time: shortWhen(at) })
          : days > 3
          ? tr('offline.banner_old', { days })
          : tr('offline.banner', { time: shortWhen(at) })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // Taps go through to the header under it.
  place: {
    position: 'absolute',
    top: 8,
    start: 10,
    end: 10,
    alignItems: 'center',
    pointerEvents: 'none',
  },
  card: {
    maxWidth: 560,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#fbbf24',
    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.28)',
    color: '#1c1917',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
    textAlign: 'center',
  },
  connecting: { backgroundColor: '#e2e8f0' },
});
