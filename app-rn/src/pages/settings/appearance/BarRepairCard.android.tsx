// Car: Settings > Appearance > Repair BYD bar (BarRepairCard), on Android 10 head units.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { tr } from '@i18n/useT';
import { bydBar } from '@platform/bydBarNative';
import { useTheme } from '@theme/colors';
import { paneStyles as ps } from '@components/layout/paneStyles';

type Status = 'idle' | 'running' | 'nothing' | 'fixed' | 'failed';

export default function BarRepairCard() {
  const t = useTheme();
  const [status, setStatus] = useState<Status>('idle');
  const meta = [ps.rowMeta, { color: t.onSurfaceVariant }];
  const repair = async () => {
    setStatus('running');
    setStatus(await bydBar.repair().catch(() => 'failed' as const));
  };
  return (
    <Pressable
      accessibilityRole="button"
      disabled={status === 'running'}
      onPress={repair}
      android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
      style={[ps.card, styles.card, { backgroundColor: t.surfaceContainer }]}
    >
      <Text style={[ps.rowTitle, { color: t.onSurface }]}>
        {tr('settings.bar_repair_title')}
      </Text>
      <Text style={[meta, styles.desc]}>{tr('settings.bar_repair_desc')}</Text>
      <Text accessibilityLiveRegion="polite" style={[meta, styles.status]}>
        {tr(`settings.bar_repair_status_${status}`)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 64, paddingVertical: 2, justifyContent: 'center' },
  desc: { marginTop: 1 },
  status: { marginTop: 2 },
});
