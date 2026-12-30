// Browser: a widget drawn once with sample readings, on the car screen's night or day background.
import React, { useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Rect } from 'react-native-svg';
import { useShallow } from 'zustand/react/shallow';
import { gradient } from '@theme/surface';
import { useBuilder } from './builderStore';
import Drawing from './drawing/Drawing';
import { Shade, spread } from './drawing/paint';
import { stillWidget } from './engine/still';
import type { WidgetDoc } from './engine/types';
import { howShown } from './signals';
import { GLASS_RADIUS } from './stage/Glass';

const LOOKS = {
  night: {
    back: gradient(
      'linear-gradient(160deg, #13212A 0%, #0B141A 55%, #070D10 100%)',
    ),
    glass: spread(0xf224302b, 0xf2010a07),
    edge: 'rgba(255, 255, 255, 0.18)',
  },
  day: {
    back: gradient(
      'linear-gradient(160deg, #E9EEEA 0%, #D9E2DD 55%, #C9D4CE 100%)',
    ),
    glass: spread(0xfaffffff, 0xfae9f0eb),
    edge: 'rgba(24, 48, 38, 0.18)',
  },
};

function Picture({ doc, pad }: { doc: WidgetDoc; pad: number }) {
  const { look, units } = useBuilder(
    useShallow(s => ({ look: s.look, units: s.units })),
  );
  const widget = useMemo(
    () => stillWidget(doc, { look, units, ...howShown() }),
    [doc, look, units],
  );
  const { w, h } = widget;
  const { glass, edge } = LOOKS[look];
  const plate = { width: w, height: h, rx: GLASS_RADIUS };
  const clip = useId();
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`${-pad / 2} ${-pad / 2} ${w + pad} ${h + pad}`}
    >
      <Defs>
        <ClipPath id={clip}>
          <Rect {...plate} />
        </ClipPath>
      </Defs>
      <Shade from={[0, 0]} to={[w * 0.3, h]} stops={glass}>
        {paint => <Rect {...plate} fill={paint} />}
      </Shade>
      <G clipPath={`url(#${clip})`}>
        <Drawing widget={widget} />
      </G>
      <Rect {...plate} fill="none" stroke={edge} strokeWidth={2} />
    </Svg>
  );
}

export default function WidgetStill({
  doc,
  label,
  width,
  height,
  radius = 8,
  pad = 12,
}: {
  /** null leaves the background empty. */
  doc: WidgetDoc | null;
  /** Read aloud; without one it is decoration. */
  label?: string;
  /** Fills the row unless set. */
  width?: number;
  height: number;
  radius?: number;
  pad?: number;
}) {
  const look = useBuilder(s => s.look);
  return (
    <View
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={!label}
      style={[
        styles.still,
        LOOKS[look].back,
        { width: width ?? '100%', height, borderRadius: radius },
      ]}
    >
      {doc && <Picture doc={doc} pad={pad} />}
    </View>
  );
}

const styles = StyleSheet.create({
  still: { flexShrink: 0, overflow: 'hidden' },
});
