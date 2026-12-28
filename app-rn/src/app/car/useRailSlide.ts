// Car: the rail's movement between compact and expanded: classic's spring, and the finger that drags it.
import { useEffect, useRef, useState } from 'react';
import { I18nManager, PanResponder } from 'react-native';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useLatest } from '@hooks/useLatest';
import { railDims as dims } from './railDims';

/** Without a bounce. */
const SPRING = {
  stiffness: 500,
  damping: 2 * Math.sqrt(500),
  mass: 1,
  overshootClamping: true,
  // Done within half a dp of its end; the last bit would hold up the page's new layout.
  energyThreshold: 1.5e-5,
};
const ARM = 10;
/** dp per second. */
const FLING = 800;
const RUBBER = 0.55;
const SIDE = I18nManager.isRTL ? -1 : 1;

/** About half the finger's way at first, never past the limit. */
const stretch = (past: number, limit: number) =>
  (past * limit * RUBBER) / (limit + RUBBER * past);

function dragged(width: number): number {
  if (width > dims.expanded)
    return dims.expanded + stretch(width - dims.expanded, dims.stretchAbove);
  if (width < dims.compact)
    return dims.compact - stretch(dims.compact - width, dims.stretchBelow);
  return width;
}

export function useRailSlide(
  expanded: boolean,
  onChoose: (expanded: boolean) => void,
) {
  const width = useSharedValue<number>(expanded ? dims.expanded : dims.compact);
  // The page is laid out once per slide: it makes room for the open rail only when that has arrived.
  const [arrived, setArrived] = useState(expanded);
  if (arrived && !expanded) setArrived(false);

  const settle = (open: boolean, velocity = 0) => {
    width.value = withSpring(
      open ? dims.expanded : dims.compact,
      { ...SPRING, velocity },
      finished => {
        'worklet';
        if (finished) scheduleOnRN(setArrived, open);
      },
    );
  };
  useEffect(() => {
    settle(expanded);
    // Only a new target moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  const start = useRef(0);
  // Where the finger has it: the shared value may not have its last moves yet.
  const at = useRef(0);
  const release = (velocity: number) => {
    const open =
      Math.abs(velocity) > FLING
        ? velocity > 0
        : at.current > (dims.compact + dims.expanded) / 2;
    settle(open, velocity);
    if (open !== expanded) onChoose(open);
  };
  const latest = useLatest(release);
  // One for good: a new one would lose the finger.
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_e, g) =>
        Math.abs(g.dx) >= ARM && Math.abs(g.dx) > Math.abs(g.dy) * 1.25,
      onPanResponderGrant: () => {
        start.current = width.value;
        at.current = start.current;
        width.value = start.current;
        setArrived(false);
      },
      onPanResponderMove: (_e, g) => {
        at.current = dragged(start.current + g.dx * SIDE);
        width.value = at.current;
      },
      onPanResponderRelease: (_e, g) => latest.current(g.vx * 1000 * SIDE),
      onPanResponderTerminate: () => latest.current(0),
    }),
  );
  return { width, arrived, drag: pan.panHandlers };
}
