// Browser: designing: three columns, or on narrow screens the preview pinned over one panel at a time.
import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useRead } from '@hooks/useRead';
import { useOnFocus } from '@hooks/useOnFocus';
import { useBuilder } from './builderStore';
import DataCard from './DataCard';
import EditCard from './EditCard';
import LayersCard from './LayersCard';
import PreviewCard from './PreviewCard';
import { loadChannels, readCar, tick } from './readings';
import TemplatesCard from './TemplatesCard';

const WIDE = 1040;
const TICK_MS = 1000;
const CAR_MS = 2000;
const CHANNELS_MS = 60000;

export default function DesignTab() {
  const { narrow, panel } = useBuilder(
    useShallow(s => ({
      narrow: s.narrow,
      panel: s.panel,
    })),
  );
  const { height } = useWindowDimensions();
  useOnFocus(() => {
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  });
  useRead(['builder', 'car'], readCar, { every: CAR_MS });
  useRead(['builder', 'channels'], loadChannels, { every: CHANNELS_MS });
  // On short screens the preview scrolls away instead of covering the page.
  const pin = height >= (narrow ? 700 : 860) && styles.pinned;
  return (
    <View
      onLayout={e => {
        const now = e.nativeEvent.layout.width < WIDE;
        if (now !== narrow) useBuilder.setState({ narrow: now });
      }}
      style={narrow ? styles.stack : styles.columns}
    >
      {(!narrow || panel === 'layers') && (
        <View key="layers" style={narrow ? styles.under : styles.left}>
          <TemplatesCard />
          <LayersCard />
        </View>
      )}
      <View key="preview" style={narrow ? pin : styles.middle}>
        <View style={!narrow && pin}>
          <PreviewCard />
        </View>
        {!narrow && <DataCard />}
      </View>
      {(!narrow || panel === 'edit') && (
        <View key="edit" style={narrow ? styles.under : styles.right}>
          <EditCard />
        </View>
      )}
      {narrow && panel === 'data' && (
        <View key="data" style={styles.under}>
          <DataCard />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  columns: { flexDirection: 'row', alignItems: 'stretch', gap: 16 },
  left: { width: 296, gap: 16 },
  middle: { flex: 1, minWidth: 0, gap: 16 },
  right: { width: 336, gap: 16 },
  // After the preview, whatever the order they are written in.
  under: { order: 1, gap: 16 } as object,
  pinned: { position: 'sticky' as 'relative', top: 16, zIndex: 3 },
});
