// Car: the Recordings page's small parts (rec_* drawables and dimens).
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Chip as PaperChip } from 'react-native-paper';
import { tr } from '@i18n/useT';
import { useSpot } from '@hooks/spots';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import Icon from '@components/icons/Icon';
import type { IconName } from '@components/icons/Icon';
import CarMenu, { type CarMenuItem } from '@components/buttons/CarMenu';
import IconButton from '@components/buttons/IconButton';

/** A 48-high tonal or filled pill with words. */
export function Pill({
  label,
  icon,
  onPress,
  filled,
  accessibilityLabel,
  children,
}: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  filled?: boolean;
  accessibilityLabel?: string;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const ink = filled ? t.onPrimary : t.onSecondaryContainer;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      android_ripple={t.ripple}
      style={[
        styles.pill,
        { backgroundColor: filled ? t.primary : t.secondaryContainer },
      ]}
    >
      {icon && <Icon name={icon} size={20} color={ink} />}
      <Text style={[styles.pillText, medium, { color: ink }]}>{label}</Text>
      {children}
    </Pressable>
  );
}

/** One choice of several, in a rounded track. */
export function Segments<T extends string>({
  items,
  value,
  onChange,
  spot,
  fill,
}: {
  items: { id: T; label: string; disabled?: boolean }[];
  /** Null when none is the current one. */
  value: T | null;
  onChange: (id: T) => void;
  /** The guide's name for it. */
  spot?: string;
  /** The choices share the width there is. */
  fill?: boolean;
}) {
  const t = useTheme();
  const ref = useSpot(spot);
  return (
    <View
      ref={ref}
      accessibilityRole="tablist"
      style={[
        styles.track,
        fill && styles.fill,
        { backgroundColor: t.surfaceContainerHigh },
      ]}
    >
      {items.map(i => {
        const on = i.id === value;
        return (
          <Pressable
            key={i.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on, disabled: i.disabled }}
            disabled={i.disabled}
            onPress={() => onChange(i.id)}
            style={[
              styles.segment,
              fill && styles.fill,
              i.disabled && styles.waits,
            ]}
          >
            <View
              // Flattened away while not picked, it comes back without its corners.
              collapsable={false}
              style={[
                styles.segmentFace,
                on && { backgroundColor: t.primaryContainer },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.segmentText,
                  medium,
                  { color: on ? t.onPrimaryContainer : t.onSurfaceVariant },
                ]}
              >
                {i.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** An M3 filter chip; with `closes`, a tap or its cross takes it off. */
export function Chip({
  label,
  icon,
  on,
  onPress,
  closes,
  plain,
}: {
  label: string;
  icon?: IconName;
  on: boolean;
  onPress: () => void;
  closes?: boolean;
  /** No check mark while on. */
  plain?: boolean;
}) {
  const t = useTheme();
  const ink = on ? t.onSecondaryContainer : t.onSurfaceVariant;
  const glyph = (name: IconName) => () =>
    <Icon name={name} size={18} color={ink} />;
  const start = icon ?? (on && !closes && !plain ? 'check' : undefined);
  return (
    <View style={styles.chipTouch}>
      <PaperChip
        mode={on ? 'flat' : 'outlined'}
        selected={on}
        showSelectedCheck={false}
        icon={start && glyph(start)}
        closeIcon={glyph('clear')}
        closeIconAccessibilityLabel={tr('recordings.cd_clear_filter')}
        onClose={closes ? onPress : undefined}
        onPress={onPress}
        hitSlop={{ top: 7, bottom: 7 }}
        style={styles.chip}
        textStyle={[styles.chipText, { color: ink }]}
      >
        {label}
      </PaperChip>
    </View>
  );
}

export function Badge({
  text,
  icon,
  color,
  background,
  small,
}: {
  text: string;
  icon?: IconName;
  color: string;
  background: string;
  small?: boolean;
}) {
  return (
    <View
      style={[
        styles.badge,
        small && styles.badgeSmall,
        { backgroundColor: background },
      ]}
    >
      {icon && <Icon name={icon} size={14} color={color} />}
      <Text
        numberOfLines={1}
        style={[
          styles.badgeText,
          medium,
          small && styles.badgeTextSmall,
          { color },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

export interface MenuEntry extends CarMenuItem {
  onPress?: () => void;
  /** More to choose from, in its place. */
  items?: MenuEntry[];
}

/** The ⋮ button and its menu. */
export function MoreMenu({ entries }: { entries: MenuEntry[] }) {
  return (
    <CarMenu
      items={entries}
      onPick={id =>
        entries
          .flatMap(e => e.items ?? e)
          .find(e => e.id === id)
          ?.onPress?.()
      }
      trigger={open => (
        <IconButton
          icon="more_vert"
          label={tr('recordings.cd_recording_more_actions')}
          onPress={open}
        />
      )}
    />
  );
}

/** A tile with an icon, words under it, and maybe a button: what a pane shows without content. */
export function EmptyPane({
  icon,
  title,
  body,
  children,
}: {
  icon: IconName;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <View
        style={[
          styles.emptyTile,
          {
            backgroundColor: t.surfaceContainerHigh,
            borderColor: t.outlineVariant,
          },
        ]}
      >
        <Icon name={icon} size={40} color={t.onSurfaceVariant} />
      </View>
      <Text style={[styles.emptyTitle, medium, { color: t.onSurface }]}>
        {title}
      </Text>
      <Text style={[styles.emptyBody, { color: t.onSurfaceVariant }]}>
        {body}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  pillText: { fontSize: 14 },
  track: {
    flexDirection: 'row',
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 5,
    gap: 2,
  },
  segment: { justifyContent: 'center' },
  waits: { opacity: 0.38 },
  fill: { flexGrow: 1 },
  segmentFace: {
    height: 34,
    borderRadius: 17,
    paddingHorizontal: 13,
    justifyContent: 'center',
  },
  segmentText: { fontSize: 14, textAlign: 'center' },
  chipTouch: { height: 48, justifyContent: 'center' },
  chip: { maxWidth: 260 },
  chipText: { marginVertical: 7 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 20,
    borderRadius: 6,
    paddingHorizontal: 7,
  },
  badgeSmall: { height: 16, borderRadius: 4, paddingHorizontal: 5 },
  badgeText: { fontSize: 12, lineHeight: 16 },
  badgeTextSmall: { fontSize: 11, lineHeight: 14 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTile: {
    width: 80,
    height: 80,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { marginTop: 14, fontSize: 16, textAlign: 'center' },
  emptyBody: {
    maxWidth: 360,
    marginTop: 6,
    marginBottom: 16,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
