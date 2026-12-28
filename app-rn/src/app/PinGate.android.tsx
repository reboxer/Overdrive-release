// Car: nothing of the app is loaded before the first unlock. Locked again later, the lock lies over the app and its
// dialogs, so that everything is where it was after unlocking.
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import PinLock from './car/pinLock/PinLock';
import { usePinLock, watchPinLock } from './car/pinLock/usePinLock';

export default function PinGate({ children }: { children: React.ReactNode }) {
  const { locked, opened } = usePinLock(
    useShallow(s => ({ locked: s.locked, opened: s.opened })),
  );
  useEffect(watchPinLock, []);
  return (
    <>
      {opened && (
        <View
          style={styles.app}
          pointerEvents={locked ? 'none' : 'auto'}
          importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        >
          {children}
        </View>
      )}
      {locked && <PinLock />}
    </>
  );
}

const styles = StyleSheet.create({ app: { flex: 1 } });
