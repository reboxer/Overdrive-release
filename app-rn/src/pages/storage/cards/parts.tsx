// Shared: small parts of the Storage page's cards.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';
import ProgressBar from '@components/feedback/ProgressBar';
import { RotateCcwIcon, RouteIcon, TrashIcon } from '@components/icons/lucide';

export const ICON = {
  trip: RouteIcon,
  trash: TrashIcon,
  recover: RotateCcwIcon,
  sd: '<path d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z"/><path d="M9 6v3M12 6v3M15 7v2"/>',
};

export const fs = () => sizes.fs;

export function Dot({ color }: { color: string }) {
  return <View style={[styles.dot, { backgroundColor: color }]} />;
}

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
  const t = useWebTokens();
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
  end = false,
}: {
  label: string;
  /** Lined up under the slider (.st-no-limit). */
  end?: boolean;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const t = useWebTokens();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={[styles.check, end && styles.checkEnd, disabled && styles.dim]}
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
  dot: { width: 8, height: 8, borderRadius: 4, marginEnd: 8 },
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
  checkEnd: { alignSelf: 'flex-end' },
  box: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
