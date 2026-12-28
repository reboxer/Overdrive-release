// Car: pieces the Projection page and its dialogs share.
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import type { IconName } from '@generated/icons';
import { M3Switch } from '@components/forms/M3SwitchRow';
import { useCluster } from './clusterSession';

export const RIPPLE = { color: 'rgba(255, 255, 255, 0.08)' };
export const OFF = 0.38;

export function Overline({ text, color }: { text: string; color?: string }) {
  const t = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[styles.overline, { color: color ?? t.onSurfaceVariant }]}
    >
      {text}
    </Text>
  );
}

/** A title and the line under it. */
export function Words({ title, desc }: { title: string; desc?: string }) {
  const t = useTheme();
  return (
    <View style={styles.words}>
      <Text style={[styles.rowTitle, { color: t.onSurface }]}>{title}</Text>
      {!!desc && (
        <Text style={[styles.rowMeta, { color: t.onSurfaceVariant }]}>
          {desc}
        </Text>
      )}
    </View>
  );
}

export function SwitchLine({
  title,
  desc,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  desc?: string;
  value: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.line}>
      <Words title={title} desc={desc} />
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityState={{ checked: value, disabled }}
        disabled={disabled}
        onPress={() => onChange(!value)}
        style={[styles.switch, disabled && styles.off]}
      >
        <M3Switch key={String(value)} value={value} />
      </Pressable>
    </View>
  );
}

/** A card's row that opens something. */
export function OpenRow({
  icon,
  title,
  desc,
  onPress,
}: {
  icon: IconName;
  title: string;
  desc: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={RIPPLE}
      onPress={onPress}
      style={styles.openRow}
    >
      <Icon name={icon} size={24} color={t.onSurfaceVariant} />
      <Words title={title} desc={desc} />
      <Icon name="chevron_right" size={24} color={t.onSurfaceVariant} />
    </Pressable>
  );
}

/** A button: primary fills it, tonal is the soft one, neither draws an outline. */
export function Btn({
  label,
  icon,
  onPress,
  primary,
  tonal,
  disabled,
  height = 48,
  bare = false,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  primary?: boolean;
  tonal?: boolean;
  disabled?: boolean;
  height?: number;
  /** Only the icon; the label is read out. */
  bare?: boolean;
}) {
  const t = useTheme();
  const ink = primary
    ? t.onPrimary
    : tonal
    ? t.onSecondaryContainer
    : t.primary;
  const look = primary
    ? { backgroundColor: t.primary }
    : tonal
    ? { backgroundColor: t.secondaryContainer }
    : { borderWidth: 1, borderColor: t.outline };
  return (
    <View style={[styles.btnClip, look, disabled && styles.off]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        android_ripple={RIPPLE}
        onPress={onPress}
        style={[styles.btn, { minHeight: height }, bare && styles.btnBare]}
      >
        {icon && <Icon name={icon} size={20} color={ink} />}
        {!bare && (
          <Text numberOfLines={2} style={[m3.labelLarge, { color: ink }]}>
            {label}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

/** A card inside a tools dialog (ProjectionToolsUi.card). */
export function ToolCard({
  children,
  flush = false,
}: {
  children: React.ReactNode;
  /** The content brings its own padding. */
  flush?: boolean;
}) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.toolCard,
        {
          backgroundColor: t.surfaceContainer,
          borderColor: t.outlineVariant,
        },
        flush && styles.flush,
      ]}
    >
      {children}
    </View>
  );
}

export function Title({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <Text style={[m3.titleMedium, { color: t.onSurface }]}>{children}</Text>
  );
}

export function Body({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <Text style={[m3.bodyMedium, { color: t.onSurfaceVariant }]}>
      {children}
    </Text>
  );
}

/** An app's launcher icon; without a package, a layout's. */
export function AppIcon({ pkg, size }: { pkg: string; size: number }) {
  const t = useTheme();
  const uri = useCluster().icons[pkg];
  if (uri)
    return <Image source={{ uri }} style={{ width: size, height: size }} />;
  return (
    <Icon
      name={pkg ? 'projection' : 'dashboard'}
      size={size}
      color={t.onSurfaceVariant}
    />
  );
}

const styles = StyleSheet.create({
  overline: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.96,
    textTransform: 'uppercase',
    ...medium,
  },
  words: { flex: 1 },
  rowTitle: { fontSize: 15, lineHeight: 24, ...medium },
  rowMeta: { fontSize: 13, lineHeight: 17, marginTop: 2 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    gap: 12,
  },
  switch: { minHeight: 48, justifyContent: 'center' },
  off: { opacity: OFF },
  openRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 48,
    padding: 16,
  },
  btnClip: { borderRadius: 8, overflow: 'hidden' },
  btnBare: { width: 56, paddingHorizontal: 0 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  toolCard: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 16,
    gap: 12,
    overflow: 'hidden',
  },
  flush: { padding: 0 },
});
