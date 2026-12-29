// Shared: a settings card (.card with .card-header / .card-body; revamp tile look).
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
import { useCompact } from '@components/layout/layout';
import { useWebTokens } from '@theme/webTokens';

interface Props {
  /** Card title icon (24-grid markup). */
  icon?: LineArt;
  title?: string;
  /** Beside the title (a status badge). */
  titleBadge?: React.ReactNode;
  /** At the end of the header row. */
  headerEnd?: React.ReactNode;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** One card over several rows of a list (LongPage): its start, a row, its end. */
  part?: 'top' | 'middle' | 'bottom';
}

export default function WCard({
  icon,
  title,
  titleBadge,
  headerEnd,
  children,
  style,
  part,
}: Props) {
  const t = useWebTokens();
  const compact = useCompact();
  const pad = compact ? 16 : 20;
  return (
    <View
      style={[
        styles.card,
        part && styles[part],
        { backgroundColor: t.tile },
        style,
      ]}
    >
      {title !== undefined && (
        <View
          style={[
            styles.header,
            compact
              ? { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 6 }
              : { paddingTop: 16, paddingHorizontal: 20, paddingBottom: 8 },
          ]}
        >
          <View style={styles.title}>
            {icon && (
              <View style={[styles.iconTile, { backgroundColor: t.cssWell }]}>
                <LineIcon icon={icon} size={20} color={t.onSurfaceVariant} />
              </View>
            )}
            <Text
              style={[
                styles.titleText,
                { color: t.onSurface, fontSize: sizes.fs.title },
              ]}
            >
              {title}
            </Text>
            {titleBadge}
          </View>
          {headerEnd}
        </View>
      )}
      {children !== undefined && (
        <View
          style={{
            paddingHorizontal: pad,
            paddingBottom: part && part !== 'bottom' ? 0 : pad,
            paddingTop:
              part && part !== 'top' ? 0 : title !== undefined ? 4 : 8,
          }}
        >
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden' },
  top: { borderBottomStartRadius: 0, borderBottomEndRadius: 0 },
  middle: { borderRadius: 0 },
  bottom: { borderTopStartRadius: 0, borderTopEndRadius: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: { flexShrink: 1, fontWeight: '600' },
});
