// Shared: the bin at the end of a list card. With a mouse it shows on hover; on a touch screen it is always there.
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import LineIcon from '@components/icons/LineIcon';
import { TrashIcon } from '@components/icons/lucide';
import { usePageColors } from '@theme/colors';

const page = globalThis as unknown as {
  matchMedia: (query: string) => { matches: boolean };
};
const TOUCH = Platform.OS !== 'web' || page.matchMedia('(hover: none)').matches;

/** The pointer reaching it ends the card's own hover, so it keeps count itself. */
export default function CardDelete({
  label,
  size,
  cardHovered,
  onPress,
}: {
  label: string;
  size: number;
  cardHovered: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  const [over, setOver] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.button,
        {
          width: size,
          height: size,
          opacity: over || focused || cardHovered ? 1 : TOUCH ? 0.7 : 0,
        },
        over && { backgroundColor: t.badSoft },
      ]}
    >
      <LineIcon
        icon={TrashIcon}
        size={18}
        color={over ? t.bad : t.onSurfaceVariant}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
});
