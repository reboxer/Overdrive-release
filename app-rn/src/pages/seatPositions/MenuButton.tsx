// Shared: a three-dot button that opens a small menu under it (.sp-menu), or above when there is no room.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import DropMenu from '@components/buttons/DropMenu';
import RoundButton from '@components/buttons/RoundButton';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import { EllipsisVerticalIcon } from '@components/icons/lucide';

export interface MenuItem {
  id: string;
  label: string;
  icon: LineArt;
  danger?: boolean;
  /** A line above it. */
  divider?: boolean;
  onPress: () => void;
}

export default function MenuButton({
  label,
  items,
}: {
  label: string;
  items: MenuItem[];
}) {
  const t = useWebTokens();
  const size = sizes.button.height;
  return (
    <DropMenu
      width={MENU_WIDTH}
      style={{ backgroundColor: t.cssWell }}
      trigger={(open, isOpen) => (
        <RoundButton
          icon={EllipsisVerticalIcon}
          label={label}
          color={t.onSurface}
          expanded={isOpen}
          onPress={open}
        />
      )}
    >
      {close =>
        items.map(i => {
          const color = i.danger ? t.bad : t.onSurface;
          return (
            <Pressable
              key={i.id}
              accessibilityRole="menuitem"
              onPress={() => {
                close();
                i.onPress();
              }}
              style={({ pressed }) => [
                styles.item,
                { minHeight: size },
                i.divider && {
                  borderTopWidth: 1,
                  borderTopColor: t.outlineVariant,
                },
                pressed && { backgroundColor: t.cssWell2 },
              ]}
            >
              <LineIcon icon={i.icon} size={18} color={color} />
              <Text style={[styles.label, { color, fontSize: sizes.fs.label }]}>
                {i.label}
              </Text>
            </Pressable>
          );
        })
      }
    </DropMenu>
  );
}

const MENU_WIDTH = 270;

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  label: { flex: 1 },
});
