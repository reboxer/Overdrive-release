// Shared: a settings row (.setting-row): name, badge, description lines, control.
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStateFor } from '@hooks/useStateFor';
import Toggle from '@components/forms/Toggle';
import LineIcon from '@components/icons/LineIcon';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import { ChevronDownIcon } from '@components/icons/lucide';
import { useChanged } from '@components/cards/changed';

export interface SettingRowProps {
  name?: string;
  /** A coloured dot before the name. */
  dot?: string;
  /** Small pill after the name (.setting-badge). */
  badge?: string;
  /** Description lines (.setting-desc), each its own block. */
  desc?: string | (string | false | null | undefined)[];
  control?: React.ReactNode;
  /** The control goes under the text, full width (.rec-row-stack / .r-choice-row). */
  stack?: boolean;
  /** Indented under the row above with a connector (.rec-sub-row); no divider. */
  sub?: boolean;
  /** No divider under it. */
  last?: boolean;
  /** Name in the row (status rows use a plain name line). */
  children?: React.ReactNode;
  /** Helper text shown as the row's description; the long description then folds behind More. */
  hint?: string | null;
  /** Greyed out and not touchable (the page's dimmed rows). */
  dim?: boolean;
  /** Descriptions go as far as the row does, not 72 characters. */
  wide?: boolean;
  /** What the page calls this setting when it lists those that differ from their default. */
  mark?: string;
}

/** Long descriptions fold to two lines behind More / Less (app-shell.js foldDescriptions), when they need more. */
const FOLD_MIN_CHARS = 100;
const WEB = Platform.OS === 'web';
/** 72 characters (72ch), in font sizes. */
const MEASURE = WEB ? 39 : 40.5;

interface Box {
  scrollHeight: number;
  clientHeight: number;
}

export function SettingDesc({
  text,
  fold = false,
  hidden = false,
  narrow = false,
  extra = [],
}: {
  text: string;
  /** Shown only when open, behind this text's own More (the descriptions under a hint). */
  extra?: string[];
  /** Fold even when short (a hint shows above it). */
  fold?: boolean;
  /** Fully hidden until More (the description under a hint). */
  hidden?: boolean;
  /** 72 characters at most. */
  narrow?: boolean;
}) {
  const t = usePageColors();
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useStateFor<boolean | null>(text, () => null);
  const mayFold = text.length >= FOLD_MIN_CHARS;
  const long = mayFold && !!cut;
  const folds = hidden || fold || long || extra.length > 0;
  const fs = sizes.fs.label;
  const car = sizes.button.height > 48;
  const longest = narrow && { maxWidth: Math.round(fs * MEASURE) };
  return (
    <>
      {!(hidden && !open) && (
        <Text
          numberOfLines={!open && (folds || (WEB && mayFold)) ? 2 : undefined}
          onTextLayout={
            !WEB && mayFold && cut === null
              ? e => setCut(e.nativeEvent.lines.length > 2)
              : undefined
          }
          // The browser reports no lines: what the two lines cut off is taller than them.
          onLayout={
            WEB && mayFold && !open
              ? e => {
                  const { target: box } = e.nativeEvent as unknown as {
                    target: Box;
                  };
                  setCut(box.scrollHeight > box.clientHeight + 2);
                }
              : undefined
          }
          style={[
            longest,
            {
              color: t.onSurfaceVariant,
              fontSize: fs,
              lineHeight: fs * 1.45,
            },
          ]}
        >
          {text}
        </Text>
      )}
      {open &&
        extra.map((x, i) => (
          <Text
            key={`${i}:${x}`}
            style={[
              longest,
              {
                color: t.onSurfaceVariant,
                fontSize: fs,
                lineHeight: fs * 1.45,
              },
            ]}
          >
            {x}
          </Text>
        ))}
      {folds && (
        <Pressable
          onPress={() => setOpen(!open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          hitSlop={8}
          style={[styles.more, { minHeight: car ? 44 : 32 }]}
        >
          <Text
            style={[
              styles.moreText,
              { color: t.primary, fontSize: car ? sizes.fs.body : fs },
            ]}
          >
            {open ? tr('common.less') : tr('common.more')}
          </Text>
          <View style={open ? styles.chevOpen : undefined}>
            <LineIcon icon={ChevronDownIcon} size={16} color={t.primary} />
          </View>
        </Pressable>
      )}
    </>
  );
}

export default function SettingRow({
  name,
  dot,
  badge: ownBadge,
  desc = [],
  control,
  stack = false,
  sub = false,
  last = false,
  children,
  hint,
  dim = false,
  wide = false,
  mark,
}: SettingRowProps) {
  const t = usePageColors();
  const badge = useChanged(mark) ? tr('ui_mode.custom_tag') : ownBadge;
  const lines = typeof desc === 'string' ? [desc] : desc;
  const compact = useCompact();
  // On a phone a control goes under the text, but a switch stays beside it.
  const isSwitch = React.isValidElement(control) && control.type === Toggle;
  const column = stack || (compact && !isSwitch);
  return (
    <View
      pointerEvents={dim ? 'none' : 'auto'}
      style={[
        styles.row,
        dim && styles.dim,
        column ? styles.column : styles.inline,
        sub && { paddingStart: compact ? 28 : 32 },
        !last &&
          !sub && {
            borderBottomWidth: StyleSheet.hairlineWidth * 2,
            borderBottomColor: t.hairline,
          },
      ]}
    >
      {sub && (
        <View
          style={[
            styles.connector,
            { start: compact ? 8 : 10, borderColor: t.outlineVariant },
          ]}
        />
      )}
      <View style={column ? styles.infoColumn : styles.info}>
        {name !== undefined && (
          <View style={styles.nameRow}>
            {dot && <View style={[styles.dot, { backgroundColor: dot }]} />}
            <Text
              style={[
                styles.name,
                { color: t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {name}
            </Text>
            {badge && (
              <Text
                style={[
                  styles.badge,
                  {
                    color: t.onSurfaceVariant,
                    backgroundColor: t.wellStrong,
                    fontSize: sizes.fs.caption,
                  },
                ]}
              >
                {badge}
              </Text>
            )}
          </View>
        )}
        {hint ? (
          <SettingDesc
            text={hint}
            extra={lines.filter((d): d is string => !!d)}
          />
        ) : (
          lines.map(
            (d, i) =>
              !!d && <SettingDesc narrow={!wide} key={`${i}:${d}`} text={d} />,
          )
        )}
        {children}
      </View>
      {control !== undefined && (
        <View
          style={
            column
              ? stack
                ? styles.controlStack
                : styles.controlCompact
              : [styles.control, compact && styles.controlNear]
          }
        >
          {control}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 16 },
  inline: { flexDirection: 'row', alignItems: 'center' },
  column: { flexDirection: 'column', alignItems: 'stretch' },
  info: { flex: 1, minWidth: 0 },
  infoColumn: { minWidth: 0 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 2,
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginEnd: 8 },
  name: { fontWeight: '600' },
  badge: {
    marginStart: 8,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '600',
  },
  dim: { opacity: 0.45 },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 2,
  },
  moreText: { fontWeight: '600' },
  chevOpen: { transform: [{ rotate: '180deg' }] },
  control: { flexShrink: 0, marginStart: 24 },
  controlNear: { marginStart: 16 },
  controlCompact: { marginTop: 12, alignSelf: 'stretch' },
  controlStack: { marginTop: 12 },
  connector: {
    position: 'absolute',
    top: 0,
    width: 12,
    height: 26,
    borderBottomWidth: 2,
    borderStartWidth: 2,
    borderBottomStartRadius: 8,
  },
});
