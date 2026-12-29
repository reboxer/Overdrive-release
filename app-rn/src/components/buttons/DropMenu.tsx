// Shared: a menu at the button that opens it. Paper places it.
import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Menu } from 'react-native-paper';
import { useEscape } from '@components/dialog/useEscape';
import { useWebTokens } from '@theme/webTokens';

const EDGE = 8;
/** Its padding and border, top and bottom. */
const FRAME = 14;

/** Back and Escape close only the menu, not the dialog or page under it. */
function WhileOpen({ close }: { close: () => void }) {
  useEscape(close);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => back.remove();
  });
  return null;
}

export default function DropMenu({
  trigger,
  width,
  maxHeight = Infinity,
  ownScroll = false,
  style,
  children,
}: {
  trigger: (open: () => void, isOpen: boolean) => React.ReactNode;
  /** At least as wide as its button. */
  width: number;
  /** A long list scrolls from here on, so it fits under its button. */
  maxHeight?: number;
  /** The children are a long list that scrolls by itself: it gets all the room there is. */
  ownScroll?: boolean;
  style?: StyleProp<ViewStyle>;
  children: (close: () => void) => React.ReactNode;
}) {
  const t = useWebTokens();
  const screen = useWindowDimensions();
  const button = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState({ width: 0, bar: 0, room: 0 });
  const close = () => setOpen(false);
  const show = () =>
    button.current?.measure((_x, _y, w, h, _left, inApp) =>
      button.current?.measureInWindow((_wx, inWindow) => {
        // Paper measures from below the status bar, but is drawn from the top of the app.
        const bar = inApp - inWindow;
        // Near the middle of the screen Paper lets a long menu run off it.
        const below = screen.height - inWindow - h - bar;
        const room = Math.max(below, inWindow) - EDGE - FRAME;
        setAt({ width: w, bar, room });
        setOpen(true);
      }),
    );
  const anchor = (
    <View ref={button} collapsable={false}>
      {trigger(show, open)}
    </View>
  );
  // Paper's menu takes the focus to its button as soon as it exists, so it waits for the first opening.
  if (!at.width) return anchor;
  const height = Math.min(at.room, maxHeight);
  return (
    <Menu
      visible={open}
      onDismiss={close}
      anchorPosition="bottom"
      statusBarHeight={at.bar}
      anchor={anchor}
      style={{
        width: Math.min(Math.max(width, at.width), screen.width - EDGE * 2),
      }}
      contentStyle={[
        styles.menu,
        { backgroundColor: t.tileRaised, borderColor: t.outlineVariant },
        style,
      ]}
    >
      {open && <WhileOpen close={close} />}
      {ownScroll ? (
        <View style={{ height }}>{children(close)}</View>
      ) : (
        <ScrollView style={[styles.list, { maxHeight: height }]}>
          {children(close)}
        </ScrollView>
      )}
    </Menu>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 0 },
  menu: {
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 16,
  },
});
