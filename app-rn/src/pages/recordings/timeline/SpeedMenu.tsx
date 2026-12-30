// The playback speed card over the player's speed button.
import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Portal } from 'react-native-paper';
import Toggle from '@components/forms/Toggle';
import { ms } from '@components/motion/motion';
import { useBackKey } from '@hooks/useBackKey';
import { tr } from '@i18n/useT';
import Choices from './Choices';
import { useTimelineColours } from './look';
import { useView, type Session } from './session';
import { SPEEDS } from './state';

const WIDTH = 344;
const MARGIN = 12;
/** Under the car's status bar. */
const MARGIN_TOP = Platform.OS === 'web' ? MARGIN : 44;
const GAP = 8;
const RATES = SPEEDS.map(n => ({ id: String(n), label: `${n}×` }));

export interface Anchor {
  x: number;
  y: number;
  width: number;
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
  const t = useTimelineColours();
  const label = tr(`tlview.${name}`);
  return (
    <Pressable
      onPress={() => onChange(!value)}
      style={[styles.option, { borderTopColor: t.hairline }]}
    >
      <View style={styles.words}>
        <Text style={[styles.label, { color: t.text }]}>{label}</Text>
        <Text style={[styles.note, { color: t.textSoft }]}>
          {tr(`tlview.${name}Desc`)}
        </Text>
      </View>
      <Toggle value={value} onChange={onChange} label={label} />
    </Pressable>
  );
}

export default function SpeedMenu({
  anchor,
  session,
  onClose,
}: {
  anchor: Anchor;
  session: Session;
  onClose: () => void;
}) {
  const t = useTimelineColours();
  const screen = useWindowDimensions();
  const v = useView(session, x => ({
    speed: x.speed,
    skipQuiet: x.skipQuiet,
    continueNext: x.continueNext,
    composable: x.composable,
    composeSupported: x.composeSupported,
  }));
  const [height, setHeight] = useState(0);
  const [enter] = useState(() => new Animated.Value(0));
  useBackKey(true, onClose);
  useEffect(() => {
    if (!height) return;
    Animated.timing(enter, {
      toValue: 1,
      duration: ms(200),
      easing: Easing.bezier(0.23, 1, 0.32, 1),
      useNativeDriver: Platform.OS !== 'web',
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
        accessibilityLabel={tr('common.cancel')}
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
            backgroundColor: t.raised,
            borderColor: t.hairline,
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
          style={[styles.title, { color: t.textSoft }]}
        >
          {tr('tlview.speedTitle').toUpperCase()}
        </Text>
        <Choices
          fill
          items={RATES}
          value={String(v.speed)}
          onChange={id => session.choose({ speed: Number(id) })}
        />
        <Text style={[styles.note, styles.under, { color: t.textSoft }]}>
          {tr('tlview.speedNote')}
        </Text>
        <Option
          name="skipQuiet"
          value={v.skipQuiet}
          onChange={skipQuiet => session.choose({ skipQuiet })}
        />
        <Option
          name="continueNext"
          value={v.continueNext}
          onChange={continueNext => session.choose({ continueNext })}
        />
        {v.composeSupported && (
          <Option
            name="dashView"
            value={v.composable}
            onChange={on => session.source.setComposable(on)}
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
