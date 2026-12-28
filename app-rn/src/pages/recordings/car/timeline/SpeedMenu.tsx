// Car: the playback speed card over the player's speed button (SpeedMenu, popup_timeline_speed).
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Portal } from 'react-native-paper';
import { useBackKey } from '@hooks/useBackKey';
import { tr } from '@i18n/useT';
import { useTheme } from '@theme/colors';
import Toggle from '@components/forms/Toggle';
import { Segments } from '../parts';
import { timeline, useTimeline } from './native';
import { ms } from '@components/motion/motion';

const WIDTH = 344;
const MARGIN = 12;
/** Under the status bar. */
const MARGIN_TOP = 44;
const GAP = 8;
const RATES = [1, 2, 4, 8].map(n => ({ id: String(n), label: `${n}×` }));

export interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

function Option({
  name,
  value,
  onChange,
}: {
  name: string;
  value: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useTheme();
  const label = tr(`recordings.timeline_${name}`);
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={[styles.option, { borderTopColor: t.outlineVariant }]}
    >
      <View style={styles.words}>
        <Text style={[styles.label, { color: t.onSurface }]}>{label}</Text>
        <Text style={[styles.note, { color: t.onSurfaceVariant }]}>
          {tr(`recordings.timeline_${name}_desc`)}
        </Text>
      </View>
      <Toggle value={value} onChange={onChange} label={label} />
    </Pressable>
  );
}

export default function SpeedMenu({
  anchor,
  onClose,
}: {
  anchor: Anchor;
  onClose: () => void;
}) {
  const t = useTheme();
  const screen = useWindowDimensions();
  const speed = useTimeline(s => s.speed);
  const [height, setHeight] = useState(0);
  const [enter] = useState(() => new Animated.Value(0));

  useEffect(() => {
    timeline.setMenuOpen(true);
    return () => timeline.setMenuOpen(false);
  }, []);
  useBackKey(true, onClose);
  useEffect(() => {
    if (!height) return;
    Animated.timing(enter, {
      toValue: 1,
      duration: ms(200),
      easing: Easing.bezier(0.23, 1, 0.32, 1),
      useNativeDriver: true,
    }).start();
  }, [height, enter]);

  const left = Math.min(
    Math.max(MARGIN, anchor.x + anchor.width / 2 - WIDTH / 2),
    screen.width - WIDTH - MARGIN,
  );
  // Over the button; taller than the room there, it covers it.
  const top = Math.max(MARGIN_TOP, anchor.y - height - GAP);
  return (
    <Portal>
      <Pressable
        accessibilityLabel={tr('common.action_cancel')}
        onPress={onClose}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        onLayout={e => setHeight(e.nativeEvent.layout.height)}
        style={[
          styles.card,
          {
            left,
            top,
            backgroundColor: t.surfaceContainerHigh,
            borderColor: t.outlineVariant,
            opacity: enter,
            transform: [
              {
                scale: enter.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.96, 1],
                }),
              },
            ],
          },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: t.onSurfaceVariant }]}
        >
          {tr('recordings.timeline_speed_title').toUpperCase()}
        </Text>
        <Segments
          tall
          fill
          items={RATES}
          value={String(speed.rate)}
          onChange={id => timeline.setSpeed(Number(id))}
        />
        <Text
          style={[styles.note, styles.under, { color: t.onSurfaceVariant }]}
        >
          {tr('recordings.timeline_speed_note')}
        </Text>
        <Option
          name="skip_quiet"
          value={speed.skipQuiet}
          onChange={timeline.setSkipQuiet}
        />
        <Option
          name="continue"
          value={speed.continueNext}
          onChange={timeline.setContinueNext}
        />
        {speed.dashcamOffered && (
          <Option
            name="dashcam_view"
            value={speed.dashcam}
            onChange={timeline.setDashcamDefault}
          />
        )}
      </Animated.View>
    </Portal>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    width: WIDTH,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    borderWidth: 1,
    borderRadius: 20,
    elevation: 8,
  },
  title: { marginBottom: 12, fontSize: 13, letterSpacing: 0.5 },
  under: { marginTop: 8, marginBottom: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  words: { flex: 1 },
  label: { fontSize: 16 },
  note: { marginTop: 2, fontSize: 13 },
});
