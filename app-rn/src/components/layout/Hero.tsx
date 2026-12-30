// Shared: a page's status card (.r-hero): icon, title, line, badge or switch. Lit in green while what it is about is on.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import StatusBadge, { type BadgeState } from '@components/feedback/StatusBadge';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { SettingDesc } from '@components/rows/SettingRow';
import { sizes } from '@theme/sizes';
import { useTile } from '@theme/surface';
import { usePageColors } from '@theme/colors';
import { useCompact, useNarrow, usePagePad } from './layout';

interface Props {
  icon: LineArt;
  title: string;
  desc?: string;
  on: boolean;
  /** Green on a soft green tile, or its own colour, instead of the solid one. */
  iconColor?: string;
  /** That tile's colour. */
  iconFace?: string;
  badge?: { state: BadgeState; text: string };
  /** The badge follows the title instead of standing at the end. */
  badgeByTitle?: boolean;
  /** Its text goes as a settings row's: a smaller title on phones, a long line folds. 'wide': not at 72 characters. */
  asRow?: boolean | 'wide';
  /** Without margins, between the cards of a tab. */
  flush?: boolean;
  /** A switch or a button at the end. */
  control?: React.ReactNode;
  /** Under them (the page's numbers). */
  children?: React.ReactNode;
}

export default function Hero({
  icon,
  title,
  desc,
  on,
  iconColor,
  iconFace,
  badge,
  badgeByTitle = false,
  asRow = false,
  flush = false,
  control,
  children,
}: Props) {
  const padH = usePagePad();
  const t = usePageColors();
  const tile = useTile(on);
  const h = sizes.hero;
  const narrow = useNarrow();
  const compact = useCompact();
  const size = narrow ? 48 : h.icon;
  const [face, ink] = iconColor
    ? [iconFace ?? t.primarySoft, iconColor]
    : on
    ? [t.primary, t.onPrimary]
    : [t.wellStrong, t.onSurfaceVariant];
  const titleSize =
    narrow && asRow === true ? sizes.fs.title : sizes.fs.headline;
  return (
    <View
      style={[
        styles.card,
        tile,
        {
          padding: narrow ? 16 : 20,
          marginTop: flush ? 0 : compact ? 12 : h.marginTop,
          marginHorizontal: flush ? 0 : padH,
        },
      ]}
    >
      <View style={[styles.top, { gap: narrow ? 14 : 18 }]}>
        <View
          style={[
            styles.icon,
            {
              width: size,
              height: size,
              borderRadius: narrow ? 16 : h.iconRadius,
              backgroundColor: face,
            },
          ]}
        >
          <LineIcon icon={icon} size={narrow ? 24 : h.glyph} color={ink} />
        </View>
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <Text
              style={[
                styles.title,
                {
                  color: t.onSurface,
                  fontSize: titleSize,
                  lineHeight: titleSize * 1.2,
                },
              ]}
            >
              {title}
            </Text>
            {badge && badgeByTitle && <StatusBadge {...badge} />}
          </View>
          {!!desc && asRow && (
            <View style={styles.lines}>
              <SettingDesc narrow={asRow !== 'wide'} text={desc} />
            </View>
          )}
          {!!desc && !asRow && (
            <Text
              style={[
                styles.desc,
                {
                  color: t.onSurfaceVariant,
                  fontSize: sizes.fs.label,
                  lineHeight: sizes.fs.label * 1.45,
                },
              ]}
            >
              {desc}
            </Text>
          )}
        </View>
        {badge && !badgeByTitle && <StatusBadge {...badge} />}
        {control}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20 },
  top: { flexDirection: 'row', alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 10,
  },
  title: { flexShrink: 1, fontWeight: '700' },
  lines: { marginTop: 4 },
  desc: { marginTop: 4, maxWidth: 720 },
});
