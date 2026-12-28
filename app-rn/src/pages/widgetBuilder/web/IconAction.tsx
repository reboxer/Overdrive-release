// Browser: a small round button with only an icon.
import React from 'react';
import RoundButton from '@components/buttons/RoundButton';
import { useWebTokens } from '@theme/webTokens';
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
  const t = useWebTokens();
  const [back, color] = {
    plain: [t.cssWell2, t.onSurface],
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
