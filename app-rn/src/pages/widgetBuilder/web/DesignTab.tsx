// Browser: designing: three columns, or on narrow screens the preview pinned over one panel at a time.
import React, { useEffect, useRef, useState, type RefObject } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useRead } from '@hooks/useRead';
import { useOnFocus } from '@hooks/useOnFocus';
import { usePageColors } from '@theme/colors';
import { useBuilder } from './builderStore';
import DataCard from './DataCard';
import EditCard, { PROPS } from './EditCard';
import LayersCard from './LayersCard';
import PreviewCard from './PreviewCard';
import { loadChannels, readCar, tick } from './readings';
import TemplatesCard from './TemplatesCard';

const WIDE = 1040;
const TICK_MS = 1000;
const CAR_MS = 2000;
const CHANNELS_MS = 60000;

/** The panel just opened starts under the pinned preview, not behind it; for a layer just picked, at its properties. */
function useReveal(
  preview: RefObject<View | null>,
  under: RefObject<View | null>,
  on: boolean,
) {
  const { panel, selected } = useBuilder(
    useShallow(s => ({ panel: s.panel, selected: s.selected })),
  );
  const [first] = useState({ panel, selected });
  useEffect(() => {
    if (!on || (panel === first.panel && selected === first.selected)) return;
    const box = under.current as unknown as HTMLElement | null;
    const over = preview.current as unknown as HTMLElement | null;
    const start =
      (panel === 'edit' && selected >= 0 && document.getElementById(PROPS)) ||
      box;
    if (!start || !over) return;
    const { bottom, height } = over.getBoundingClientRect();
    if (bottom + 16 <= start.getBoundingClientRect().top) return;
    start.style.scrollMarginTop = `${height + 16}px`;
    start.scrollIntoView({ block: 'start' });
  }, [on, panel, selected, first, preview, under]);
}

export default function DesignTab() {
  const { narrow, panel } = useBuilder(
    useShallow(s => ({
      narrow: s.narrow,
      panel: s.panel,
    })),
  );
  const t = usePageColors();
  const { height } = useWindowDimensions();
  useOnFocus(() => {
    tick();
    const timer = setInterval(tick, TICK_MS);
    return () => clearInterval(timer);
  });
  useRead(['builder', 'car'], readCar, { every: CAR_MS });
  useRead(['builder', 'channels'], loadChannels, { every: CHANNELS_MS });
  // On short screens the preview scrolls away instead of covering the page.
  const pinned = height >= (narrow ? 700 : 860);
  const preview = useRef<View>(null);
  const under = useRef<View>(null);
  useReveal(preview, under, narrow && pinned);
  return (
    <View
      onLayout={e => {
        const now = e.nativeEvent.layout.width < WIDE;
        if (now !== narrow) useBuilder.setState({ narrow: now });
      }}
      style={narrow ? styles.stack : styles.columns}
    >
      {(!narrow || panel === 'layers') && (
        <View
          key="layers"
          ref={under}
          style={narrow ? styles.under : styles.left}
        >
          <TemplatesCard />
          <LayersCard />
        </View>
      )}
      <View
        key="preview"
        ref={preview}
        style={
          !narrow
            ? styles.middle
            : pinned && [
                styles.pinned,
                styles.band,
                { backgroundColor: t.body },
              ]
        }
      >
        <View style={!narrow && pinned && styles.pinned}>
          <PreviewCard />
        </View>
        {!narrow && <DataCard />}
      </View>
      {(!narrow || panel === 'edit') && (
        <View
          key="edit"
          ref={under}
          style={narrow ? styles.under : styles.right}
        >
          <EditCard />
        </View>
      )}
      {narrow && panel === 'data' && (
        <View key="data" ref={under} style={styles.under}>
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
  // One block in the page's colour, so nothing scrolls by in the gaps.
  band: { top: 0, margin: -16, padding: 16, marginBottom: 0, paddingBottom: 0 },
});
