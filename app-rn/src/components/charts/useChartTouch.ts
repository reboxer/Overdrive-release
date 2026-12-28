// Shared: a touch or a sideways drag on a chart picks a position; any other drag scrolls the page.
import { useMemo } from 'react';
import {
  PanResponder,
  Platform,
  type GestureResponderEvent,
} from 'react-native';
import { useLatest } from '@hooks/useLatest';

const WEB = Platform.OS === 'web';

/**
 * Spread the result on the chart's view; onPick gets the position from its left edge. With onLeave the
 * browser's mouse picks by moving over the chart, too.
 */
export function useChartTouch(
  onPick: (x: number) => void,
  onLeave?: () => void,
) {
  const latest = useLatest(onPick);
  const left = useLatest(onLeave);
  const hovers = !!onLeave;
  return useMemo(() => {
    let start = 0;
    const begin = (e: GestureResponderEvent) => {
      start = e.nativeEvent.locationX;
      latest.current(start);
    };
    const { panHandlers } = PanResponder.create({
      onStartShouldSetPanResponder: () => WEB,
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: begin,
      onPanResponderMove: (_e, g) => latest.current(start + g.dx),
    });
    if (!WEB) return { ...panHandlers, onTouchStart: begin };
    if (!hovers) return panHandlers;
    const hover = {
      onMouseMove: (e: { nativeEvent: { offsetX: number } }) =>
        latest.current(e.nativeEvent.offsetX),
      onMouseLeave: () => left.current?.(),
    };
    return { ...panHandlers, ...hover };
  }, [hovers, latest, left]);
}
