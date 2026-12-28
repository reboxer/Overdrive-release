// Shared: a settings row (.setting-row): name, badge, description lines, control.
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStateFor } from '@hooks/useStateFor';
import LineIcon from '@components/icons/LineIcon';
import { sizes } from '@theme/sizes';
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';
import { tr } from '@i18n/useT';
import { ChevronDownIcon } from '@components/icons/lucide';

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
}

/** Long descriptions fold to two lines behind More / Less (app-shell.js foldDescriptions). The car
 * measures the laid-out lines; the browser, which reports no text layout, goes by length. */
const FOLD_MIN_CHARS = 140;
const MEASURES = Platform.OS !== 'web';

export function SettingDesc({
  text,
  fold = false,
  hidden = false,
  extra = [],
}: {
  text: string;
  /** Shown only when open, behind this text's own More (the descriptions under a hint). */
  extra?: string[];
  /** Fold even when short (a hint shows above it). */
  fold?: boolean;
  /** Fully hidden until More (the description under a hint). */
  hidden?: boolean;
}) {
  const t = useWebTokens();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useStateFor<number | null>(text, () => null);
  const long = MEASURES
    ? lines != null && lines > 2
    : text.length >= FOLD_MIN_CHARS;
  const folds = hidden || fold || long || extra.length > 0;
  const fs = sizes.fs.label;
  return (
    <>
      {!(hidden && !open) && (
        <Text
          numberOfLines={
            folds && !open && (lines != null || !MEASURES) ? 2 : undefined
          }
          onTextLayout={
            MEASURES && lines == null
              ? e => setLines(e.nativeEvent.lines.length)
              : undefined
          }
          style={[
            styles.desc,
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
              styles.desc,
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
          style={styles.more}
        >
          <Text style={[styles.moreText, { color: t.primary, fontSize: fs }]}>
            {open ? tr('common.less') : tr('common.more')}
          </Text>
          <View style={open ? styles.chevOpen : undefined}>
            <LineIcon icon={ChevronDownIcon} size={14} color={t.primary} />
          </View>
        </Pressable>
      )}
    </>
  );
}

export default function SettingRow({
  name,
  dot,
  badge,
  desc = [],
  control,
  stack = false,
  sub = false,
  last = false,
  children,
  hint,
  dim = false,
}: SettingRowProps) {
  const t = useWebTokens();
  const lines = typeof desc === 'string' ? [desc] : desc;
  const compact = useCompact();
  const column = stack || compact;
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
                    backgroundColor: t.cssWell2,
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
          lines.map((d, i) => !!d && <SettingDesc key={`${i}:${d}`} text={d} />)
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
              : styles.control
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
  desc: { maxWidth: 720 },
  dim: { opacity: 0.45 },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 4,
  },
  moreText: { fontWeight: '600' },
  chevOpen: { transform: [{ rotate: '180deg' }] },
  control: { flexShrink: 0, marginStart: 24 },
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
