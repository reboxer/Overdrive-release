// Shared: a rating: out of five stars, to read or to give.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { tr } from '@i18n/useT';
import { sizes } from '@theme/sizes';
import { useWebTokens } from '@theme/webTokens';

const GOLD = '#f5b301';
const FIVE = [1, 2, 3, 4, 5];

function Star({ full, size }: { full: boolean; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Polygon
        points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
        fill={full ? GOLD : 'none'}
        stroke={GOLD}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function Rating({
  average,
  count,
  exact,
}: {
  average: number;
  count: number;
  /** The average in words, before the count. */
  exact?: string;
}) {
  const t = useWebTokens();
  return (
    <View style={styles.row}>
      {FIVE.map(n => (
        <Star key={n} size={16} full={n <= Math.round(average)} />
      ))}
      <Text
        style={[
          styles.count,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
        ]}
      >
        {count
          ? `${exact ? `${exact} ` : ''}(${count})`
          : tr('community.no_ratings')}
      </Text>
    </View>
  );
}

export function RateStars({
  average,
  onRate,
}: {
  average: number;
  /** Sends the stars given; false when they weren't taken. */
  onRate: (stars: number) => Promise<boolean>;
}) {
  const [stars, setStars] = useState(Math.round(average));
  const give = async (n: number) => {
    const before = stars;
    setStars(n);
    if (!(await onRate(n))) setStars(before);
  };
  return (
    <View style={styles.row}>
      {FIVE.map(n => (
        <Pressable
          key={n}
          accessibilityRole="button"
          accessibilityLabel={`${tr('community.rate_this')}: ${n}`}
          onPress={() => give(n)}
          style={styles.button}
        >
          <Star size={24} full={n <= stars} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  count: { marginStart: 6 },
  button: { padding: 6 },
});
