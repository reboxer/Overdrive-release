// Shared: how the last push or test went, over the page.
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { usePageColors } from '@theme/colors';
import { sizes } from '@theme/sizes';
import { useNotifPage } from './notifPage';

export default function StatusBanner() {
  const t = usePageColors();
  const banner = useNotifPage(s => s.banner);
  if (!banner) return null;
  const look = {
    ok: { backgroundColor: t.primarySoft, color: t.primary },
    warn: { backgroundColor: t.warningSoft, color: t.warning },
    error: { backgroundColor: t.badSoft, color: t.bad },
  }[banner.kind];
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        look,
        { fontSize: sizes.fs.label, lineHeight: sizes.fs.label * 1.5 },
      ]}
    >
      {banner.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  banner: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    overflow: 'hidden',
  },
});
