// Shared: buttons (each full) that share the row's width, one under another where they don't fit (.byd-action-row).
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import AutoGrid from '@components/cards/AutoGrid';
import { useNarrow } from '@components/layout/layout';

export default function ActionRow({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <View style={style}>
      <AutoGrid min={useNarrow() ? Infinity : 160} gap={10}>
        {children}
      </AutoGrid>
    </View>
  );
}
