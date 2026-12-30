// Shared: whether the live numbers are coming in (the browser's page header).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { usePageColors } from '@theme/colors';
import { useMonitor } from './liveStore';
import { say } from '../perfText';
import Dot from '@components/feedback/Dot';
import { CALM_DOT } from '@components/motion/motion';

export default function MonitorBadge() {
  const t = usePageColors();
  const online = useMonitor(s => s.online);
  const pill = [styles.pill, { backgroundColor: t.well }];
  const text = [styles.text, { color: t.onSurface }];
  return (
    <View style={pill}>
      <Dot
        color={online ? t.online : t.outline}
        motion={online ? CALM_DOT : undefined}
      />
      <Text style={text}>
        {say(online ? 'monitoring_active' : 'monitoring_offline')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  text: { fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'] },
});
