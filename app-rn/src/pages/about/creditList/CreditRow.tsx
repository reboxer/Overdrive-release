// Shared: one person in a credits list: avatar, name, medal, ×N and a chevron when it links to GitHub.
// A row with a GitHub user opens the profile: a link in the browser, the car's browser on the car.
// CreditList (per platform) supplies the look.
import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { openUrl } from '@platform/openUrl';
import Avatar from './Avatar';
import MedalPip from './MedalPip';
import { tr } from '@i18n/useT';
import { countOf, medalColor, medalLabel, medalOf } from './medals';
import { useColorScheme } from '@theme/scheme';

export interface CreditLook {
  padV: number;
  padH: number;
  /** Space between the avatar and the name. */
  gap: number;
  nameSize: number;
  nameWeight: '400' | '500';
  text: string;
  sub: string;
  surface: string;
  /** Line between rows; none on the car. */
  divider: string | null;
  countMono: string;
  /** Row background under the pointer (browser). */
  hover?: string;
  /** Rows render as <a> to the profile (browser); otherwise a tap opens it. */
  profileLinks?: boolean;
}

interface Props {
  name: string;
  github?: string;
  tier?: string;
  count?: number;
  look: CreditLook;
  last: boolean;
}

function CreditRow({ name, github, tier, count, look: L, last }: Props) {
  const dark = useColorScheme() !== 'light';
  const medal = medalOf(tier);
  const ring = medal ? medalColor(medal, dark) : null;
  const n = countOf(count);
  const profile = github
    ? `https://github.com/${encodeURIComponent(github)}`
    : null;
  // react-native-web renders a View with href as <a>; RN's types don't know these props.
  const link =
    profile && L.profileLinks
      ? {
          href: profile,
          hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' },
        }
      : {};
  return (
    <Pressable
      disabled={!profile}
      accessibilityRole={profile ? 'link' : undefined}
      onPress={profile && !L.profileLinks ? () => openUrl(profile) : undefined}
      {...(link as object)}
      style={state => {
        // react-native-web adds `hovered` to the state.
        const hovered = (state as { hovered?: boolean }).hovered;
        return [
          styles.row,
          { paddingVertical: L.padV, paddingHorizontal: L.padH },
          L.divider &&
            !last && { borderBottomWidth: 1, borderBottomColor: L.divider },
          !!github && hovered && L.hover && { backgroundColor: L.hover },
          state.pressed && {
            backgroundColor: L.divider ?? 'rgba(127,127,127,0.12)',
          },
        ];
      }}
    >
      <Avatar
        // The list uses its rows again for other people.
        key={github ?? name}
        name={name}
        github={github}
        ring={ring}
        star={medal === 'halloffame'}
        surface={L.surface}
      />
      <Text
        numberOfLines={1}
        style={[
          styles.name,
          {
            marginStart: L.gap,
            color: L.text,
            fontSize: L.nameSize,
            fontWeight: L.nameWeight,
          },
        ]}
      >
        {name}
      </Text>
      {medal && ring && (
        <View style={styles.medal}>
          <MedalPip medal={medal} color={ring} />
          <Text style={[styles.medalText, { color: L.sub }]}>
            {medalLabel(medal).toUpperCase()}
          </Text>
        </View>
      )}
      {n > 0 && (
        <Text
          accessibilityLabel={tr('about.support_count', { n })}
          style={[
            styles.count,
            {
              color: L.sub,
              fontFamily: L.countMono,
              backgroundColor: L.divider ?? 'rgba(127,127,127,0.12)',
            },
          ]}
        >
          {`×${n}`}
        </Text>
      )}
      {github && (
        <View style={styles.chev}>
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Polyline
              points="9 18 15 12 9 6"
              fill="none"
              stroke={L.sub}
              strokeWidth={2}
            />
          </Svg>
        </View>
      )}
    </Pressable>
  );
}

export default memo(CreditRow);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, minWidth: 0 },
  medal: { flexDirection: 'row', alignItems: 'center', gap: 5, marginStart: 8 },
  medalText: { fontSize: 11, fontWeight: '600', letterSpacing: 0.44 },
  count: {
    marginStart: 10,
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 999,
    overflow: 'hidden',
    fontSize: 11,
    fontWeight: '700',
  },
  chev: { marginStart: 8 },
});
