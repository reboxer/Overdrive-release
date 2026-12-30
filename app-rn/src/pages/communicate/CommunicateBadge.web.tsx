// Browser: whether the car can be talked to right now (#availability).
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { sizes } from '@theme/sizes';
import { usePageColors } from '@theme/colors';
import { PAUSED, carStateOf, say, useCommunicate } from './communicateStore';

export default function CommunicateBadge() {
  const t = usePageColors();
  const s = useCommunicate(state => state.status);
  const look = (): [string, string] => {
    if (!s) return [t.outline, say('checking_car')];
    const car = carStateOf(s);
    if (car === 'off') return [t.outline, say('status_car_off')];
    if (car === 'unreachable') return [t.bad, say('car_unreachable')];
    const name = say(car === 'unknown' ? 'car_reachable' : 'car_online');
    const what = s.audioReady
      ? 'audio_ready'
      : s.audioState === 'busy'
      ? 'talk_busy'
      : s.audioState === PAUSED
      ? 'talk_unavailable'
      : 'setup_required';
    return [s.audioReady ? t.online : t.warning, `${name} • ${say(what)}`];
  };
  const [color, text] = look();
  return (
    <View accessibilityLiveRegion="polite" style={styles.row}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text
        style={[
          styles.text,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { flexShrink: 1, fontWeight: '600' },
});
