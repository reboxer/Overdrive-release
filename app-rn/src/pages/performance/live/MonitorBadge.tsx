// Shared: whether the live numbers are coming in, and the time (the browser's page header).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNow } from '@hooks/useNow';
import { timeOfDay } from '@i18n/dateText';
import { useWebTokens } from '@theme/webTokens';
import LineIcon from '@components/icons/LineIcon';
import { ICON } from '../icons';
import { useMonitor } from './liveStore';
import { say } from '../perfText';

export default function MonitorBadge() {
  const t = useWebTokens();
  const online = useMonitor(s => s.online);
  const now = useNow(true, 5000);
  const pill = [styles.pill, { backgroundColor: t.cssWell }];
  const text = [styles.text, { color: t.onSurface }];
  return (
    <>
      <View style={pill}>
        <View
          style={[
            styles.dot,
            { backgroundColor: online ? t.online : t.outline },
          ]}
        />
        <Text style={text}>
          {say(online ? 'monitoring_active' : 'monitoring_offline')}
        </Text>
      </View>
      <View style={pill}>
        <LineIcon icon={ICON.clock} size={16} color={t.outline} />
        <Text style={text}>{timeOfDay(now)}</Text>
      </View>
    </>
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
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'] },
});
