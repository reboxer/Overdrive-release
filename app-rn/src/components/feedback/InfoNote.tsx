// Shared: a flat hint with a leading icon (.info-box-note), or the tinted warning (.info-box-warning).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';
import {
  InfoIcon,
  TriangleExclamationPointIcon,
} from '@components/icons/lucide';

export default function InfoNote({
  text,
  warning = false,
  /** A warning icon on the flat note (the page's clip-duration note). */
  warnIcon = false,
}: {
  text: string;
  warning?: boolean;
  warnIcon?: boolean;
}) {
  const t = useWebTokens();
  const fs = sizes.button.height > 48 ? sizes.fs.label : 13;
  return (
    <View
      style={[
        styles.row,
        warning
          ? [styles.boxed, { backgroundColor: t.warningSoft }]
          : styles.flat,
      ]}
    >
      <View style={styles.icon}>
        <LineIcon
          icon={warning || warnIcon ? TriangleExclamationPointIcon : InfoIcon}
          size={18}
          color={warning || warnIcon ? t.warning : t.primary}
        />
      </View>
      <Text
        style={[
          styles.text,
          {
            color: warning ? t.warning : t.onSurfaceVariant,
            fontSize: fs,
            lineHeight: fs * 1.55,
          },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 12 },
  flat: { paddingTop: 4 },
  boxed: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12 },
  icon: { marginEnd: 10, marginTop: 1 },
  text: { flex: 1, minWidth: 0 },
});
