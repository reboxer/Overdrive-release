// Shared: the camera pages' and Service mode's status card, with two numbers under it. Recording's words are the
// defaults; Surveillance and Service mode pass their own.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BadgeState } from '@components/feedback/StatusBadge';
import type { LineArt } from '@components/icons/LineIcon';
import Hero from '@components/layout/Hero';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';

export interface HeroView {
  off: boolean;
  badge: { state: BadgeState; text: string };
  state: string;
}

const REC_ICON =
  '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4" fill="currentColor"/>';

function Stat({
  label,
  value,
  color,
  onPress,
}: {
  label: string;
  value: string;
  color?: string;
  onPress?: () => void;
}) {
  const t = usePageColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'link' : 'text'}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.stat, { backgroundColor: t.well }]}
    >
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
        {label}
      </Text>
      <Text
        style={[
          styles.value,
          { color: color ?? t.onSurface, fontSize: sizes.fs.body },
        ]}
      >
        {value}
      </Text>
    </Pressable>
  );
}

export default function RecHero({
  hero,
  summary,
  today,
  onToday,
  title = tr('recording.status_title'),
  icon = REC_ICON,
  stateLabel = tr('recording.current_state'),
  todayLabel = tr('recording.recordings_today'),
  stateColor,
  todayColor,
  showStats = true,
  control,
  notice,
}: {
  hero: HeroView;
  summary?: string;
  today: string;
  /** The second number links there; without it, it is plain text. */
  onToday?: () => void;
  title?: string;
  icon?: LineArt;
  stateLabel?: string;
  todayLabel?: string;
  stateColor?: string;
  todayColor?: string;
  showStats?: boolean;
  /** Surveillance's switch. */
  control?: React.ReactNode;
  /** Between the switch and the numbers. */
  notice?: React.ReactNode;
}) {
  return (
    <Hero
      on={!hero.off}
      icon={icon}
      title={title}
      desc={summary}
      badge={hero.badge}
      badgeByTitle={!!control}
      control={control}
    >
      {notice}
      {showStats && (
        <View style={styles.stats}>
          <Stat label={stateLabel} value={hero.state} color={stateColor} />
          <Stat
            label={todayLabel}
            value={today}
            color={todayColor}
            onPress={onToday}
          />
        </View>
      )}
    </Hero>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  stat: {
    flexGrow: 1,
    flexBasis: 140,
    minWidth: 96,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  value: { marginTop: 2, fontWeight: '600' },
});
