// Shared: what a folding card holds. Closed, it stays mounted (nothing typed is lost) but out of reach.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { FOLD, FOLD_MS, ms } from './motion';

export default function Foldable({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  const full = useRef(0);
  const [was, setWas] = useState(open);
  // Only while it moves has it a height: at rest its content decides.
  const [height, setHeight] = useState<number | null>(null);
  if (was !== open) {
    setWas(open);
    if (full.current) setHeight(open ? 0 : full.current);
  }
  const moving = height !== null;
  useEffect(() => {
    if (!moving) return;
    const start = requestAnimationFrame(() =>
      setHeight(open ? full.current : 0),
    );
    const end = setTimeout(() => setHeight(null), ms(FOLD_MS));
    return () => {
      cancelAnimationFrame(start);
      clearTimeout(end);
    };
  }, [open, moving]);
  return (
    <Animated.View
      aria-hidden={!open}
      style={[
        styles.clip,
        moving ? [{ height }, FOLD] : !open && styles.closed,
      ]}
    >
      <View
        collapsable={false}
        style={moving && styles.free}
        onLayout={e => {
          if (open) full.current = e.nativeEvent.layout.height;
        }}
      >
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  closed: { display: 'none' },
  free: { position: 'absolute', top: 0, left: 0, right: 0 },
});
