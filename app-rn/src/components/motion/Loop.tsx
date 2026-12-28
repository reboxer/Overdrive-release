// Shared: a view whose animation never ends. Pages stay open behind the one that shows, so it rests on those.
import React, { createContext, useContext } from 'react';
import type { StyleProp, ViewProps, ViewStyle } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, { type CSSStyle } from 'react-native-reanimated';

const PageShown = createContext(true);

function Page({ children }: { children: React.ReactElement }) {
  return (
    <PageShown.Provider value={useIsFocused()}>{children}</PageShown.Provider>
  );
}

/** Both shells' screenLayout. The navigator calls it as a plain function, and not every time: no hooks in here. */
export const inPage = ({ children }: { children: React.ReactElement }) => (
  <Page>{children}</Page>
);

const REST = { animationPlayState: 'paused' } as const;

export default function Loop({
  style,
  motion,
  ...rest
}: Omit<ViewProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  motion?: CSSStyle<ViewStyle>;
}) {
  const shown = useContext(PageShown);
  return <Animated.View {...rest} style={[style, motion, !shown && REST]} />;
}
