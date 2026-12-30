// Car: a list of words at the button that opens it (PopupMenu, exposed drop-down).
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import DropMenu from './DropMenu';

export interface CarMenuItem {
  id: string;
  label: string;
  /** These take the list's place when it is pressed. */
  items?: CarMenuItem[];
}

/** Gone with the menu, so it opens on its first list. */
function List({
  items,
  selected,
  onPick,
}: {
  items: CarMenuItem[];
  selected?: string | null;
  onPick: (id: string) => void;
}) {
  const t = useTheme();
  const [inside, setInside] = useState<CarMenuItem[] | null>(null);
  return (inside ?? items).map(i => (
    <Pressable
      key={i.id}
      accessibilityRole="menuitem"
      accessibilityState={{ selected: i.id === selected }}
      onPress={() => (i.items ? setInside(i.items) : onPick(i.id))}
      android_ripple={t.ripple}
      style={[
        styles.item,
        i.id === selected && { backgroundColor: t.secondaryContainer },
      ]}
    >
      <Text style={[m3.bodyLarge, styles.label, { color: t.onSurface }]}>
        {i.label}
      </Text>
      {i.items && (
        <Icon name="chevron_right" size={20} color={t.onSurfaceVariant} />
      )}
    </Pressable>
  ));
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
      {close => (
        <List
          items={items}
          selected={selected}
          onPick={id => {
            close();
            onPick(id);
          }}
        />
      )}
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
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 16,
  },
  label: { flex: 1 },
});
