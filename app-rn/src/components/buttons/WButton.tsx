// Shared: a filled button (.btn .btn-primary / .btn-secondary / .btn-danger).
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';

export default function WButton({
  label,
  hint,
  icon,
  onPress,
  danger = false,
  secondary = false,
  quiet = false,
  bare = false,
  disabled = false,
  full = false,
  large = false,
  height = sizes.button.height,
}: {
  label: string;
  /** What a screen reader says, when it isn't the label. */
  hint?: string;
  /** Before the words. */
  icon?: LineArt;
  onPress: () => void;
  danger?: boolean;
  /** Tonal button (.btn-secondary); with danger, red text on the well. */
  secondary?: boolean;
  /** Grey (.pagination-btn). */
  quiet?: boolean;
  /** Only its words (.btn-ghost). */
  bare?: boolean;
  disabled?: boolean;
  /** Stretches to the row (.surv-block-btn). */
  full?: boolean;
  /** Words as large as the page's text, in the car. */
  large?: boolean;
  height?: number;
}) {
  const t = usePageColors();
  const fontSize =
    large && sizes.button.height > 48 ? sizes.fs.body : sizes.button.font;
  const [bg, fg] = danger
    ? [secondary ? t.wellStrong : t.badSoft, t.bad]
    : bare
    ? ['transparent', t.onSurfaceVariant]
    : quiet
    ? [t.wellStrong, t.onSurface]
    : secondary
    ? [t.secondaryContainer, t.onSecondaryContainer]
    : [t.primary, t.onPrimary];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      // Faded as one, or dark words nearly vanish on it.
      needsOffscreenAlphaCompositing={disabled}
      style={[
        styles.btn,
        {
          minHeight: height,
          paddingHorizontal: height < 48 ? 16 : 20,
          backgroundColor: bg,
        },
        full && styles.full,
        disabled && styles.off,
      ]}
    >
      {icon && <LineIcon icon={icon} size={18} color={fg} />}
      <Text style={[styles.label, { color: fg, fontSize }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  off: { opacity: 0.45 },
  full: { alignSelf: 'stretch' },
  label: { fontWeight: '600' },
});
