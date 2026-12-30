// Shared: the round buttons beside the message field.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Round, { type RoundButtonProps } from '@components/buttons/RoundButton';
import { usePageColors } from '@theme/colors';

/** Without an icon, a square that means stop. */
export default function RoundButton({
  look,
  ...button
}: RoundButtonProps & { look: 'main' | 'quiet' | 'live' }) {
  const t = usePageColors();
  const [back, ink] = {
    main: [t.primary, t.onPrimary],
    quiet: [t.wellStrong, t.onSurface],
    live: [t.badSoft, t.bad],
  }[look];
  return (
    <Round
      {...button}
      iconSize={22}
      color={ink}
      back={back}
      ring={look === 'live' ? t.bad : undefined}
    >
      {!button.icon && <View style={[styles.stop, { backgroundColor: ink }]} />}
    </Round>
  );
}

const styles = StyleSheet.create({
  stop: { width: 12, height: 12, borderRadius: 2 },
});
