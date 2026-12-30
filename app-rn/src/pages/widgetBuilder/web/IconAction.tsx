// Browser: a small round button with only an icon.
import React from 'react';
import RoundButton from '@components/buttons/RoundButton';
import { usePageColors } from '@theme/colors';
import type { LineArt } from '@components/icons/LineIcon';

export default function IconAction({
  icon,
  label,
  size = 40,
  look = 'plain',
  disabled,
  onPress,
}: {
  icon: LineArt;
  label: string;
  size?: number;
  look?: 'plain' | 'main' | 'danger';
  disabled?: boolean;
  onPress: () => void;
}) {
  const t = usePageColors();
  const [back, color] = {
    plain: [t.wellStrong, t.onSurface],
    main: [t.primarySoft, t.primary],
    danger: [t.badSoft, t.bad],
  }[look];
  return (
    <RoundButton
      icon={icon}
      label={label}
      size={size}
      iconSize={17}
      color={color}
      back={back}
      disabled={disabled}
      onPress={onPress}
    />
  );
}
