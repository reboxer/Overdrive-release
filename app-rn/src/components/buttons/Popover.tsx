// Shared: a pill over the picture that opens a list under it.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { GLASS } from '@theme/glass';
import DropMenu from './DropMenu';

export default function Popover({
  label,
  style,
  trigger,
  children,
}: {
  label: string;
  style?: object;
  trigger: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
}) {
  return (
    <DropMenu
      width={220}
      trigger={(open, isOpen) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: isOpen }}
          onPress={open}
          style={[styles.pill, style]}
        >
          {trigger}
        </Pressable>
      )}
    >
      {children}
    </DropMenu>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    borderColor: GLASS.border,
    backgroundColor: GLASS.pill,
  },
});
