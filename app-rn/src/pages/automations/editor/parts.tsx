// Shared: the small buttons of the form and of the cards.
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import RoundButton, {
  type RoundButtonProps,
} from '@components/buttons/RoundButton';
import type { LineArt } from '@components/icons/LineIcon';

const car = () => sizes.button.height > 48;

export function RoundIcon({
  svg,
  danger = false,
  colors,
  ...button
}: Omit<RoundButtonProps, 'icon' | 'color' | 'back'> & {
  svg: LineArt;
  danger?: boolean;
  /** [icon, background] instead of the plain ones. */
  colors?: [string, string];
}) {
  const t = useWebTokens();
  const [color, back] =
    colors ??
    (danger ? [t.danger, t.badSoft] : [t.onSurfaceVariant, t.cssWell]);
  return (
    <RoundButton
      {...button}
      icon={svg}
      size={car() ? 56 : 40}
      iconSize={car() ? 22 : 18}
      color={color}
      back={back}
    />
  );
}

/** The dashed button under a list. */
export function AddButton({
  label,
  color,
  onPress,
}: {
  label: string;
  color: string;
  onPress: () => void;
}) {
  const t = useWebTokens();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.add, { minHeight: car() ? 56 : 40, borderColor: color }]}
    >
      <Text
        style={[
          styles.addText,
          { color: t.onSurface, fontSize: sizes.fs.label },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  add: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    marginTop: 8,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 999,
  },
  addText: { fontWeight: '600' },
});
