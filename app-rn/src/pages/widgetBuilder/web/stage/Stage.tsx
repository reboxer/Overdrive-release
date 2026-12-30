// Browser: the car's screen with the widget on it, drawn as its readings arrive.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { clamp } from '@lib/values';
import { useBuilder } from '../builderStore';
import Backdrop from './Backdrop';
import Glass from './Glass';
import { STAGE_LOOKS } from './stageLook';
import { useArrowKeys } from './useArrowKeys';

/** The room around the glass: beside it, under it the dock, above it the clock and its name. */
const WIDE = { height: 400, left: 30, right: 30, bottom: 82, free: 238 };
const NARROW = { height: 240, left: 14, right: 14, bottom: 48, free: 184 };
const SMALLEST = 0.25;
/** The glass throws its shadow this far. */
const SHADOW = 30;

export default function Stage() {
  const { look, narrow, zoom, saved, w, h } = useBuilder(
    useShallow(s => ({
      look: s.look,
      narrow: s.narrow,
      zoom: s.zoom,
      saved: s.savedJson,
      w: s.widget.w,
      h: s.widget.h,
    })),
  );
  const [width, setWidth] = useState(0);
  const [opened] = useState(saved);
  useArrowKeys();
  const room = narrow ? NARROW : WIDE;
  const scale = clamp(
    Math.min((width - room.left - room.right) / (w + SHADOW), room.free / h),
    SMALLEST,
    narrow ? 1 : zoom,
  );
  const colours = STAGE_LOOKS[look];
  return (
    <View
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={[styles.stage, { height: room.height }]}
    >
      <Backdrop look={colours} narrow={narrow} />
      <View
        style={[
          styles.slot,
          {
            left: room.left,
            bottom: room.bottom,
            transform: [{ scale }],
            opacity: width ? 1 : 0,
          },
        ]}
      >
        {/* It comes in again once the car holds it. */}
        <Glass
          key={saved}
          look={colours}
          scale={scale}
          named={!narrow}
          entering={!!saved && saved !== opened}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The car's screen runs left to right in every language.
  stage: { overflow: 'hidden', direction: 'ltr' },
  slot: { position: 'absolute', transformOrigin: 'left bottom' },
});
