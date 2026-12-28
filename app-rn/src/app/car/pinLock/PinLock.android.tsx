// Car: the PIN lock screen (activity_pin_lock.xml): the lock and the dots, and the keypad beside or below them.
import React, { useEffect } from 'react';
import {
  Animated,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { tr } from '@i18n/useT';
import { onIgnition } from '@platform/ignition';
import { pinLockNative } from '@platform/pinLockNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import { usePinEntry } from './usePinEntry';
import { usePinLock } from './usePinLock';

const { minLength, maxLength, recoveryCommand } = pinLockNative;
const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', 'back'],
];

function waitText(seconds: number): string {
  return seconds < 60
    ? tr('pin_lock.lockout_seconds', { n: seconds })
    : tr('pin_lock.lockout_minutes', {
        minutes: Math.floor(seconds / 60),
        seconds: String(seconds % 60).padStart(2, '0'),
      });
}

/** One more than was typed, so that they don't give away how long the PIN is. */
function Dots({ typed }: { typed: number }) {
  const t = useTheme();
  const count = Math.max(minLength, Math.min(typed + 1, maxLength));
  return (
    <View
      style={styles.dots}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={tr('pin_lock.dot_a11y', { count: typed })}
    >
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={[
            styles.dot,
            i < typed
              ? { backgroundColor: t.primary }
              : { borderWidth: 1.5, borderColor: t.outline },
          ]}
        />
      ))}
    </View>
  );
}

function Key({
  name,
  disabled,
  onPress,
}: {
  name: string;
  disabled: boolean;
  onPress: (key: string) => void;
}) {
  const t = useTheme();
  if (!name) return <View style={styles.key} />;
  const back = name === 'back';
  // The round view around the button keeps its ripple round.
  return (
    <View
      style={[
        styles.key,
        {
          backgroundColor: back ? t.surfaceContainerHigh : t.secondaryContainer,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={back ? tr('pin_lock.backspace_cd') : name}
        disabled={disabled}
        onPressIn={pinLockNative.keyPressed}
        onPress={() => onPress(name)}
        android_ripple={{ color: `${t.onSecondaryContainer}29` }}
        style={styles.press}
      >
        {back ? (
          <Icon name="pin_backspace" size={26} color={t.onSurfaceVariant} />
        ) : (
          <Text style={[styles.digit, { color: t.onSecondaryContainer }]}>
            {name}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

export default function PinLock() {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const told = usePinLock(s => s.told);
  const { typed, phase, wait, shake, press } = usePinEntry();

  useEffect(() => {
    Keyboard.dismiss();
    // The car was switched on: whoever drives needs its home screen, not a keypad.
    return onIgnition(pinLockNative.leave);
  }, []);
  // Two frames later it is on screen, and the native cover can go.
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(pinLockNative.shown);
    });
    return () => cancelAnimationFrame(frame);
  }, [told]);

  const error = wait > 0 || phase === 'wrong';
  const subtitle = () => {
    if (phase === 'unlocked') return '';
    if (wait > 0)
      return tr('pin_lock.subtitle_locked_out_countdown', {
        time: waitText(wait),
      });
    return tr(
      phase === 'wrong'
        ? 'pin_lock.subtitle_wrong'
        : 'pin_lock.subtitle_default',
    );
  };
  const busy = phase === 'checking' || phase === 'unlocked';
  const beside = width > height;
  return (
    <ScrollView
      // Turning the screen back left the content off centre; a new view starts right.
      key={beside ? 'beside' : 'below'}
      style={[StyleSheet.absoluteFill, { backgroundColor: t.background }]}
      contentContainerStyle={beside ? styles.beside : styles.below}
    >
      <View style={beside ? styles.half : styles.whole}>
        <View style={[styles.lock, { backgroundColor: t.primaryContainer }]}>
          <Icon name="security_lock" size={44} color={t.onPrimaryContainer} />
        </View>
        <Text
          accessibilityRole="header"
          style={[m3.headlineMedium, styles.title, { color: t.onSurface }]}
        >
          {tr(
            phase === 'unlocked' ? 'pin_lock.title_unlocked' : 'pin_lock.title',
          )}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={[
            m3.bodyMedium,
            styles.subtitle,
            { color: error ? t.error : t.onSurfaceVariant },
          ]}
        >
          {subtitle()}
        </Text>
        <Animated.View style={{ transform: [{ translateX: shake }] }}>
          <Dots typed={typed} />
        </Animated.View>
        {beside && <Recovery />}
      </View>
      <View
        style={[
          beside ? styles.half : styles.keysBelow,
          { opacity: wait > 0 ? 0.4 : busy ? 0.7 : 1 },
        ]}
      >
        {ROWS.map(row => (
          <View key={row[1]} style={styles.row}>
            {row.map(name => (
              <Key
                key={name}
                name={name}
                disabled={busy || wait > 0}
                onPress={press}
              />
            ))}
          </View>
        ))}
      </View>
      {!beside && <Recovery />}
    </ScrollView>
  );
}

function Recovery() {
  const t = useTheme();
  return (
    <Text
      importantForAccessibility="no"
      style={[m3.labelMedium, styles.recovery, { color: t.onSurfaceVariant }]}
    >
      {tr('pin_lock.recovery_hint_prefix', { recoveryCommand })}
    </Text>
  );
}

const styles = StyleSheet.create({
  beside: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 48,
  },
  below: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 24,
  },
  half: { flex: 1, alignItems: 'center' },
  whole: { alignSelf: 'stretch', alignItems: 'center' },
  keysBelow: { marginTop: 40 },
  lock: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: { fontWeight: 'bold', textAlign: 'center' },
  // Two lines, so that the dots stay where they are.
  subtitle: {
    minHeight: 40,
    marginTop: 6,
    marginBottom: 32,
    textAlign: 'center',
  },
  dots: { flexDirection: 'row', justifyContent: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, marginHorizontal: 7 },
  recovery: {
    marginTop: 40,
    opacity: 0.7,
    textAlign: 'center',
    fontFamily: 'monospace',
    fontWeight: 'normal',
  },
  row: { flexDirection: 'row' },
  key: {
    width: 72,
    height: 72,
    margin: 6,
    borderRadius: 36,
    overflow: 'hidden',
  },
  press: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  digit: { fontSize: 28, fontFamily: 'sans-serif-light' },
});
