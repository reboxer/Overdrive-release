// Shared: the room a page really has. The car's pages sit beside the menu (and in Settings beside its sections), so
// they measure their own area; in the browser it is the window, as for the web pages' media queries.
import React, { createContext, useContext, useState } from 'react';
import {
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewProps,
} from 'react-native';

interface Size {
  width: number;
  height: number;
}

const Area = createContext<Size | null>(null);

export function usePageSize(): Size {
  const screen = useWindowDimensions();
  return useContext(Area) ?? screen;
}

/** The car's screen stands upright; classic has its own layouts for that. The browser goes by width alone. */
export function useUpright(): boolean {
  const { width, height } = useWindowDimensions();
  return Platform.OS === 'android' && height >= width;
}

export const usePageWidth = () => usePageSize().width;

/** Holds a page. `beside`: what stands next to it, for the first frame, before it is measured. */
export function PageArea({
  beside,
  style,
  ...rest
}: ViewProps & { beside: number }) {
  const { width, height } = usePageSize();
  const [size, setSize] = useState<Size | null>(null);
  return (
    <Area.Provider value={size ?? { width: width - beside, height }}>
      <View
        {...rest}
        style={[styles.area, style]}
        onLayout={e => {
          const next = e.nativeEvent.layout;
          if (next.width > 0 && next.height > 0)
            setSize({ width: next.width, height: next.height });
        }}
      />
    </Area.Provider>
  );
}

const styles = StyleSheet.create({ area: { flex: 1 } });
