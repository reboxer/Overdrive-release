// Shared: notes under each other in one box, each with its icon (.upd-warn). An important one is tinted.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import LineIcon, { type LineArt } from '@components/icons/LineIcon';
import { useWebTokens } from '@theme/webTokens';

export interface Notice {
  id: string;
  icon: LineArt;
  text: React.ReactNode;
  /** The icon in the warning colour. */
  warn?: boolean;
  tinted?: boolean;
}

export default function NoticeRows({ notices }: { notices: Notice[] }) {
  const t = useWebTokens();
  return (
    <View style={[styles.box, { backgroundColor: t.cssWell }]}>
      {notices.map(({ id, icon, text, warn, tinted }, i) => (
        <View
          key={id}
          style={[
            styles.row,
            i > 0 && styles.line,
            { borderTopColor: t.hairline },
            tinted && [styles.tinted, { backgroundColor: t.warningSoft }],
          ]}
        >
          <LineIcon
            icon={icon}
            size={20}
            color={warn || tinted ? t.warning : t.onSurfaceVariant}
          />
          <Text style={[styles.text, { color: t.onSurface }]}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingVertical: 4, paddingHorizontal: 16, borderRadius: 20 },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  line: { borderTopWidth: 1 },
  tinted: { marginHorizontal: -16, paddingHorizontal: 16, borderRadius: 14 },
  text: { flex: 1, fontSize: 13, lineHeight: 19.5 },
});
