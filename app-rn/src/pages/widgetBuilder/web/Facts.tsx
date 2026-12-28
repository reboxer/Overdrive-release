// Browser: a shared widget's rating, how many cars have it, and what it is about.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SharedWidget } from './customWidgets';
import { sizes } from '@theme/sizes';
import { Rating } from '@components/forms/Stars';
import StatusBadge from '@components/feedback/StatusBadge';
import { useWebTokens } from '@theme/webTokens';
import { shownNumber } from './signals';
import { say } from './text';

export default function Facts({
  item,
  children,
}: {
  item: SharedWidget;
  children?: React.ReactNode;
}) {
  const t = useWebTokens();
  return (
    <View style={styles.facts}>
      <Rating
        average={item.ratingAvg}
        count={item.ratingCount}
        exact={shownNumber(item.ratingAvg.toFixed(1))}
      />
      <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
        {say('cm_added_n', { n: item.downloads })}
      </Text>
      <StatusBadge state="inactive" text={say(`cat_${item.category}`)} />
      {item.mine && <StatusBadge state="active" text={say('cm_mine')} />}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
});
