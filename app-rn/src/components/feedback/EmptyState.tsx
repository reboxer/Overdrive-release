// Shared: what a list shows while it has nothing: an icon, why, and maybe what to do about it.
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';

export default function EmptyState({
  icon,
  iconSize = 48,
  title,
  big = false,
  quiet = false,
  text,
  style,
  children,
}: {
  icon: LineArt;
  iconSize?: number;
  title: string;
  /** The title in a heading's size. */
  big?: boolean;
  /** Everything in softer colours. */
  quiet?: boolean;
  text?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const t = useWebTokens();
  const fs = sizes.fs;
  return (
    <View style={[styles.box, style]}>
      <LineIcon
        icon={icon}
        size={iconSize}
        strokeWidth={1.5}
        color={t.outline}
      />
      <Text
        style={[
          styles.center,
          !quiet && styles.title,
          {
            color: quiet ? t.onSurfaceVariant : t.onSurface,
            fontSize: big ? fs.title : fs.body,
          },
        ]}
      >
        {title}
      </Text>
      {!!text && (
        <Text
          style={[
            styles.center,
            styles.text,
            {
              color: quiet ? t.outline : t.onSurfaceVariant,
              fontSize: fs.label,
              lineHeight: fs.label * 1.5,
            },
          ]}
        >
          {text}
        </Text>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  center: { textAlign: 'center' },
  title: { fontWeight: '600' },
  text: { maxWidth: 460 },
});
