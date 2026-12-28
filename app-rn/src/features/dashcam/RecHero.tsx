// Shared: the pages' status tile (.r-hero): icon, title, summary line, badge, optional middle row,
// two stats. Recording's labels are the defaults; Surveillance and Service mode pass their own.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useNarrow } from '@components/layout/layout';
import StatusBadge from '@components/feedback/StatusBadge';
import { useWebTokens } from '@theme/webTokens';
import { tr } from '@i18n/useT';

export interface HeroView {
  off: boolean;
  badge: { state: 'active' | 'inactive' | 'errored'; text: string };
  state: string;
}

/** An rgba() token as an SVG stop colour and opacity (Android SVG drops the alpha in rgba stops). */
function stop(color: string): { stopColor: string; stopOpacity: number } {
  const m = /rgba?\(([^)]+)\)/.exec(color);
  if (!m)
    return { stopColor: color, stopOpacity: color === 'transparent' ? 0 : 1 };
  const [r, g, b, a = '1'] = m[1].split(',').map(p => p.trim());
  return { stopColor: `rgb(${r}, ${g}, ${b})`, stopOpacity: Number(a) };
}

const REC_ICON =
  '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4" fill="currentColor"/>';

export default function RecHero({
  hero,
  summary,
  today,
  onToday,
  title = tr('recording.status_title'),
  icon: iconSvg = REC_ICON,
  stateLabel = tr('recording.current_state'),
  todayLabel = tr('recording.recordings_today'),
  stateColor,
  showStats = true,
  children,
}: {
  hero: HeroView;
  summary: string;
  today: string;
  /** The second stat links there; without it the stat is plain text. */
  onToday?: () => void;
  title?: string;
  icon?: LineArt;
  stateLabel?: string;
  todayLabel?: string;
  stateColor?: string;
  showStats?: boolean;
  /** Between the header and the stats (Surveillance's master switch). */
  children?: React.ReactNode;
}) {
  const t = useWebTokens();
  const narrow = useNarrow();
  const car = sizes.button.height > 48;
  const icon = narrow ? 48 : car ? 72 : 60;
  const glyph = narrow ? 24 : car ? 34 : 30;
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: t.tile,
          marginHorizontal: sizes.pagePadH,
          marginTop: sizes.hero.marginTop,
          padding: narrow ? 16 : 20,
        },
      ]}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient
              id="recGlow"
              cx="0"
              cy="0"
              rx="420"
              ry="220"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" {...stop(t.primarySoft)} />
              <Stop
                offset="0.7"
                stopColor={stop(t.primarySoft).stopColor}
                stopOpacity={0}
              />
            </RadialGradient>
            <LinearGradient
              id="recSheen"
              x1="0"
              y1="0"
              x2="0"
              y2="140"
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" {...stop(t.sheen)} />
              <Stop
                offset="1"
                stopColor={stop(t.sheen).stopColor}
                stopOpacity={0}
              />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#recSheen)" />
          {!hero.off && (
            <Rect width="100%" height="100%" fill="url(#recGlow)" />
          )}
        </Svg>
      </View>
      <View style={[styles.top, { gap: narrow ? 14 : 18 }]}>
        <View
          style={[
            styles.icon,
            {
              width: icon,
              height: icon,
              borderRadius: narrow ? 16 : car ? 22 : 20,
              backgroundColor: hero.off ? t.cssWell2 : t.primary,
            },
          ]}
        >
          <LineIcon
            icon={iconSvg}
            size={glyph}
            color={hero.off ? t.onSurfaceVariant : t.onPrimary}
          />
        </View>
        <View style={styles.text}>
          <Text
            style={[
              styles.title,
              { color: t.onSurface, fontSize: sizes.fs.headline },
            ]}
          >
            {title}
          </Text>
          {!!summary && (
            <Text
              style={[
                styles.sub,
                { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
              ]}
            >
              {summary}
            </Text>
          )}
        </View>
        <StatusBadge state={hero.badge.state} text={hero.badge.text} />
      </View>
      {children}
      {showStats && (
        <View style={styles.stats}>
          <View style={[styles.stat, { backgroundColor: t.cssWell }]}>
            <Text
              style={[
                styles.statLabel,
                { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
              ]}
            >
              {stateLabel}
            </Text>
            <Text
              style={[
                styles.statValue,
                { color: stateColor || t.onSurface, fontSize: sizes.fs.body },
              ]}
            >
              {hero.state}
            </Text>
          </View>
          <Pressable
            accessibilityRole={onToday ? 'link' : 'text'}
            disabled={!onToday}
            onPress={onToday}
            style={[styles.stat, { backgroundColor: t.cssWell }]}
          >
            <Text
              style={[
                styles.statLabel,
                { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
              ]}
            >
              {todayLabel}
            </Text>
            <Text
              style={[
                styles.statValue,
                {
                  color: onToday ? t.primary : t.onSurface,
                  fontSize: sizes.fs.body,
                },
              ]}
            >
              {today}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0 },
  title: { fontWeight: '700', lineHeight: 28 },
  sub: { marginTop: 4 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  stat: {
    flexGrow: 1,
    flexBasis: 140,
    minWidth: 96,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  statLabel: {},
  statValue: { marginTop: 2, fontWeight: '600' },
});
