// Shared: small parts of the Storage page's cards.
import SharedDot from '@components/feedback/Dot';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import ProgressBar from '@components/feedback/ProgressBar';
import { RotateCcwIcon, RouteIcon, TrashIcon } from '@components/icons/lucide';

export const ICON = {
  trip: RouteIcon,
  trash: TrashIcon,
  recover: RotateCcwIcon,
  sd: '<path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M9 6v3M12 6v3M15 7v2"/>',
};

export const fs = () => sizes.fs;

export const Dot = ({ color }: { color: string }) => (
  <SharedDot color={color} style={styles.dot} />
);

/** A thin usage bar (.storage-bar / .st-vol-bar). */
export const Bar = ({ pct, thin = false }: { pct: number; thin?: boolean }) => (
  <ProgressBar
    percent={pct}
    height={thin ? 6 : 10}
    style={thin ? styles.barThin : styles.bar}
  />
);

/** The amber note with a dot (.storage-fallback-banner). */
export function Banner({ text }: { text: string }) {
  const t = usePageColors();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: t.warningSoft }]}
    >
      <Dot color={t.warning} />
      <Text style={[styles.flex, { color: t.onSurface, fontSize: fs().label }]}>
        {text}
      </Text>
    </View>
  );
}

/** A labelled checkbox (.st-no-limit). */
export function CheckRow({
  label,
  value,
  onChange,
  disabled,
  beside = false,
}: {
  label: string;
  /** After a slider, in line with its track. */
  beside?: boolean;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={[styles.check, beside && styles.beside, disabled && styles.dim]}
    >
      <View
        style={[
          styles.box,
          value
            ? { backgroundColor: t.primary, borderColor: t.primary }
            : { borderColor: t.outline },
        ]}
      >
        {value && (
          <Svg width={14} height={14} viewBox="0 0 24 24">
            <Path
              d="M20 6 9 17l-5-5"
              fill="none"
              stroke={t.onPrimary}
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        )}
      </View>
      <Text style={{ color: t.onSurfaceVariant, fontSize: fs().caption }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  dim: { opacity: 0.45 },
  dot: { marginEnd: 8 },
  bar: { marginTop: 12, marginBottom: 8 },
  barThin: { marginTop: 10 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginTop: 12,
  },
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  beside: { height: sizes.button.height > 48 ? 56 : 44, marginTop: 0 },
  box: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
