// Car: a list of words at the button that opens it (PopupMenu, exposed drop-down).
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import DropMenu from './DropMenu';

export interface CarMenuItem {
  id: string;
  label: string;
}

export default function CarMenu({
  items,
  selected,
  maxHeight,
  onPick,
  trigger,
}: {
  items: CarMenuItem[];
  selected?: string | null;
  maxHeight?: number;
  onPick: (id: string) => void;
  trigger: (open: () => void, isOpen: boolean) => React.ReactNode;
}) {
  const t = useTheme();
  return (
    <DropMenu
      width={WIDTH}
      maxHeight={maxHeight}
      trigger={trigger}
      style={[styles.menu, { backgroundColor: t.surfaceContainerHigh }]}
    >
      {close =>
        items.map(i => (
          <Pressable
            key={i.id}
            accessibilityRole="menuitem"
            accessibilityState={{ selected: i.id === selected }}
            onPress={() => {
              close();
              onPick(i.id);
            }}
            android_ripple={{ color: t.outlineVariant }}
            style={[
              styles.item,
              i.id === selected && { backgroundColor: t.secondaryContainer },
            ]}
          >
            <Text style={[m3.bodyLarge, { color: t.onSurface }]}>
              {i.label}
            </Text>
          </Pressable>
        ))
      }
    </DropMenu>
  );
}

const WIDTH = 220;

const styles = StyleSheet.create({
  menu: {
    paddingVertical: 8,
    paddingHorizontal: 0,
    borderWidth: 0,
    borderRadius: 4,
  },
  item: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
});
