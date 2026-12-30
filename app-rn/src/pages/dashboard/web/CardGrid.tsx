// Browser: the Dashboard's cards in columns. Cards of a row are as tall as its tallest, and one held by its grip leaves
// a gap where it would land.
import { isRtl } from '@theme/sides';
import React, { createContext, useContext, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { CARD_IN } from '@components/motion/motion';
import { usePageColors } from '@theme/colors';
import { boxes, pack, type Box, type Cell } from './pack';

interface CellInfo {
  /** The row's height: the card fills it. */
  height?: number;
  /** How tall its card is, and how much of that is only there to fill the row. */
  measure: (part: 'card' | 'slack', height: number) => void;
  /** What drags it. */
  grip?: object;
}

const Context = createContext<CellInfo>({ measure: () => undefined });
export const useCell = () => useContext(Context);

/** Takes what is left of a card's height. Every card of the grid has one. */
export function Slack() {
  const { measure } = useCell();
  return (
    <View
      style={styles.slack}
      onLayout={e => measure('slack', e.nativeEvent.layout.height)}
    />
  );
}

interface Held<Id> extends Box {
  id: Id;
  order: Id[];
  /** Where the pointer holds it. */
  grab: { x: number; y: number };
}

export default function CardGrid<Id extends string>({
  cols,
  gap,
  fixed,
  cards,
  onOrder,
  render,
}: {
  cols: number;
  gap: number;
  fixed: Cell<Id>[];
  /** The ones that can be dragged, in their order. */
  cards: Cell<Id>[];
  onOrder: (order: Id[]) => void;
  render: (id: Id) => React.ReactNode;
}) {
  const t = usePageColors();
  const grid = useRef<View>(null);
  const [width, setWidth] = useState(0);
  const [tall, setTall] = useState<Partial<Record<Id, number>>>({});
  const parts = useRef<Partial<Record<Id, { card: number; slack: number }>>>(
    {},
  );
  const [held, setHeld] = useState<Held<Id> | null>(null);

  const order = held?.order ?? cards.map(c => c.id);
  const cells = [
    ...fixed,
    ...[...cards].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
  ];
  const min = new Map(cells.map(c => [c.id, c.min ?? 0]));
  const layout = boxes(
    pack(cells, cols),
    id => Math.max(min.get(id)!, tall[id] ?? 0),
    width,
    cols,
    gap,
  );

  const measure =
    (id: Id): CellInfo['measure'] =>
    (part, height) => {
      // A page behind another one has no size.
      if (part === 'card' && !height) return;
      const own = (parts.current[id] ??= { card: 0, slack: 0 });
      own[part] = height;
      const next = Math.ceil(own.card - own.slack);
      // Rounding alone must not move them again and again.
      setTall(now =>
        Math.abs((now[id] ?? -9) - next) < 2 ? now : { ...now, [id]: next },
      );
    };

  const pointer = (e: GestureResponderEvent) => {
    const box = (
      grid.current as unknown as HTMLElement
    ).getBoundingClientRect();
    const { pageX, pageY } = e.nativeEvent;
    return {
      x: isRtl() ? box.right - pageX : pageX - box.left,
      y: pageY - box.top,
    };
  };
  /** Beside the card whose middle is nearest. */
  const placed = (id: Id, at: { x: number; y: number }): Id[] => {
    const others = order.filter(c => c !== id);
    let best = { d: Infinity, to: 0 };
    others.forEach((c, i) => {
      const b = layout.boxes.get(c)!;
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      const d = (at.x - cx) ** 2 + (at.y - cy) ** 2;
      const before = at.y < cy || (at.y - cy < b.height / 2 && at.x < cx);
      if (d < best.d) best = { d, to: before ? i : i + 1 };
    });
    return [...others.slice(0, best.to), id, ...others.slice(best.to)];
  };
  const drop = () => {
    if (held) onOrder(held.order);
    setHeld(null);
  };
  const grip = (id: Id) => ({
    onStartShouldSetResponder: () => !held,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      const box = layout.boxes.get(id)!;
      const at = pointer(e);
      const grab = { x: at.x - box.x, y: at.y - box.y };
      setHeld({ id, order, grab, ...box });
    },
    onResponderMove: (e: GestureResponderEvent) => {
      if (!held) return;
      const at = pointer(e);
      setHeld({
        ...held,
        order: placed(id, at),
        x: at.x - held.grab.x,
        y: at.y - held.grab.y,
      });
    },
    onResponderRelease: drop,
    onResponderTerminate: drop,
  });

  const gapBox = held && layout.boxes.get(held.id);
  return (
    <View
      ref={grid}
      onLayout={(e: LayoutChangeEvent) =>
        e.nativeEvent.layout.width && setWidth(e.nativeEvent.layout.width)
      }
      style={{ height: layout.height }}
    >
      {gapBox && (
        <View
          style={[
            styles.gap,
            { start: gapBox.x, top: gapBox.y },
            { width: gapBox.width, height: gapBox.height },
            { borderColor: t.primary, backgroundColor: t.primarySoft },
          ]}
        />
      )}
      {/* Always in one order: moving the held one would end its drag. */}
      {width > 0 &&
        [...fixed, ...cards]
          .map(c => c.id)
          .sort()
          .map(id => {
            const mine = held?.id === id;
            const box = mine ? held : layout.boxes.get(id)!;
            return (
              <View
                key={id}
                style={[
                  styles.cell,
                  { start: box.x, top: box.y, width: box.width },
                  tall[id] === undefined && styles.unseen,
                  mine && [
                    styles.held,
                    {
                      boxShadow: `0 0 0 2px ${t.primary}, 0 8px 32px rgba(0, 0, 0, 0.4)`,
                    },
                  ],
                ]}
              >
                <Animated.View style={CARD_IN}>
                  <Context.Provider
                    value={{
                      height: tall[id] === undefined ? undefined : box.height,
                      measure: measure(id),
                      grip: cards.some(c => c.id === id) ? grip(id) : undefined,
                    }}
                  >
                    {render(id)}
                  </Context.Provider>
                </Animated.View>
              </View>
            );
          })}
    </View>
  );
}

const styles = StyleSheet.create({
  slack: { flexGrow: 1 },
  cell: { position: 'absolute' },
  unseen: { opacity: 0 },
  held: { zIndex: 10, borderRadius: 24, opacity: 0.96 },
  gap: {
    position: 'absolute',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 24,
  },
});
