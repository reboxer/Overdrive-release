// Car: draws the guide's card over the dimmed screen (OnboardingOverlayView): a hole over the control it is about,
// which glides to the next one with the card beside it.
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Button, Portal } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import { onboardingNative, type Place } from '@platform/onboardingNative';
import { placeOf, useGuide, type OpenCard } from './guide';
import { ms, STILL } from '@components/motion/motion';
import { PLACED, READING } from '@theme/sides';

const PAD = 8;
const MARGIN = 16;
/** Between the hole and the card. */
const GAP = 27;
const RADIUS = 16;
/** Wide enough to dim the whole screen from any hole. */
const DIM = 4000;
const FOLLOW_MS = 500;
const EMPHASIZED = Easing.bezier(0.05, 0.7, 0.1, 1);
/** SpringForce's low stiffness and low bounciness. */
const SPRING = { stiffness: 200, damping: 21, mass: 1, useNativeDriver: true };

const same = (a: Place, b: Place) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

const around = (p: Place): Place => ({
  x: p.x - PAD,
  y: p.y - PAD,
  width: p.width + 2 * PAD,
  height: p.height + 2 * PAD,
});

/** The dimmed screen with the hole, and one ring around it as it arrives. */
function Dim({ hole, ring }: { hole: Place; ring: boolean }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [from, setFrom] = useState(hole);
  const [to, setTo] = useState(hole);
  const [glide] = useState(() => new Animated.Value(1));
  const [pulse] = useState(() => new Animated.Value(1));
  if (!same(to, hole)) {
    setFrom(to);
    setTo(hole);
  }
  useEffect(() => {
    const far =
      Math.hypot(
        to.x + to.width / 2 - from.x - from.width / 2,
        to.y + to.height / 2 - from.y - from.height / 2,
      ) >
      width * 0.4;
    glide.setValue(0);
    pulse.setValue(1);
    const moves = Animated.sequence([
      Animated.timing(glide, {
        toValue: 1,
        duration: ms(far ? 360 : 240),
        easing: EMPHASIZED,
        useNativeDriver: false,
      }),
      // Gone (1) until the hole has arrived.
      Animated.timing(pulse, {
        toValue: ring ? 0 : 1,
        duration: 0,
        useNativeDriver: false,
      }),
      Animated.timing(pulse, {
        toValue: 1,
        duration: ms(420),
        easing: EMPHASIZED,
        useNativeDriver: false,
      }),
    ]);
    moves.start();
    return () => moves.stop();
    // The window's width only sets the pace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, ring, glide, pulse]);
  const between = (a: number, b: number) =>
    glide.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  const grow = (from0: number, to0: number) =>
    pulse.interpolate({ inputRange: [0, 1], outputRange: [from0, to0] });
  return (
    <>
      <Animated.View
        style={[
          styles.dim,
          {
            left: between(from.x - DIM, to.x - DIM),
            top: between(from.y - DIM, to.y - DIM),
            width: between(from.width + 2 * DIM, to.width + 2 * DIM),
            height: between(from.height + 2 * DIM, to.height + 2 * DIM),
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ring,
          {
            borderColor: t.primary,
            opacity: grow(1, 0),
            left: grow(to.x, to.x - PAD),
            top: grow(to.y, to.y - PAD),
            width: grow(to.width, to.width + 2 * PAD),
            height: grow(to.height, to.height + 2 * PAD),
          },
        ]}
      />
    </>
  );
}

/** Takes every press but those in the hole. */
function Shield({ hole, locked }: { hole: Place | null; locked?: boolean }) {
  if (!hole || locked)
    return (
      <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={yes} />
    );
  const bottom = hole.y + hole.height;
  return (
    <>
      <View
        style={[styles.above, { height: hole.y }]}
        onStartShouldSetResponder={yes}
      />
      <View
        style={[styles.below, { top: bottom }]}
        onStartShouldSetResponder={yes}
      />
      <View
        style={[
          styles.before,
          { top: hole.y, height: hole.height, width: hole.x },
        ]}
        onStartShouldSetResponder={yes}
      />
      <View
        style={[
          styles.after,
          { top: hole.y, height: hole.height, left: hole.x + hole.width },
        ]}
        onStartShouldSetResponder={yes}
      />
    </>
  );
}
const yes = () => true;

function Progress({ ms }: { ms: number }) {
  const t = useTheme();
  const [filled] = useState(() => new Animated.Value(0));
  useEffect(() => {
    filled.setValue(0);
    const fill = Animated.timing(filled, {
      toValue: 1,
      duration: ms,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    fill.start();
    return () => fill.stop();
  }, [ms, filled]);
  return (
    <View style={[styles.track, { backgroundColor: t.surfaceVariant }]}>
      <Animated.View
        style={[
          styles.bar,
          { backgroundColor: t.primary, transform: [{ scaleX: filled }] },
        ]}
      />
    </View>
  );
}

function Card({ card, hole }: { card: OpenCard; hole: Place | null }) {
  const t = useTheme();
  const win = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const [size, setSize] = useState<{ width: number; height: number }>();
  const [at] = useState(() => new Animated.ValueXY());
  const placed = useRef(false);

  const top = safe.top + MARGIN;
  const maxHeight = win.height - safe.top - safe.bottom - 2 * MARGIN;
  const clamp = (v: number, min: number, max: number) =>
    Math.max(min, Math.min(v, Math.max(min, max)));
  const spot = (h: Place | null, s: { width: number; height: number }) => {
    if (!h)
      return {
        x: (safe.left + win.width - safe.right - s.width) / 2,
        y: (safe.top + win.height - safe.bottom - s.height) / 2,
      };
    const below = h.y + h.height / 2 < win.height / 2;
    return {
      x: clamp(
        h.x + h.width / 2 - s.width / 2,
        safe.left + MARGIN,
        win.width - safe.right - MARGIN - s.width,
      ),
      y: clamp(
        below ? h.y + h.height + GAP : h.y - s.height - GAP,
        top,
        win.height - safe.bottom - MARGIN - s.height,
      ),
    };
  };
  const target = size && spot(hole, size);
  const x = target?.x;
  const y = target?.y;
  useEffect(() => {
    if (!size || x === undefined || y === undefined) return;
    // It comes from the middle of the screen.
    if (!placed.current) at.setValue(spot(null, size));
    placed.current = true;
    if (STILL) return at.setValue({ x, y });
    const move = Animated.spring(at, { ...SPRING, toValue: { x, y } });
    move.start();
    return () => move.stop();
    // Only where it goes matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x, y, at]);

  return (
    <Animated.View
      onLayout={e => {
        const { width, height } = e.nativeEvent.layout;
        setSize(s =>
          s?.width === width && s.height === height ? s : { width, height },
        );
      }}
      style={[
        styles.card,
        READING,
        {
          width: Math.min(404, win.width * 0.7),
          maxHeight,
          backgroundColor: t.surfaceContainer,
          opacity: size ? 1 : 0,
          transform: at.getTranslateTransform(),
        },
      ]}
    >
      <ScrollView style={styles.scroll}>
        {!!card.step && (
          <Text style={[styles.step, { color: t.primary }]}>{card.step}</Text>
        )}
        <Text
          accessibilityRole="header"
          style={[m3.titleMedium, styles.title, { color: t.onSurface }]}
        >
          {card.title}
        </Text>
        <Text
          style={[m3.bodyMedium, styles.body, { color: t.onSurfaceVariant }]}
        >
          {card.body}
        </Text>
        {!!card.fills && <Progress ms={card.fills} />}
      </ScrollView>
      <View style={styles.actions}>
        {!!card.secondary && (
          <Button
            mode="text"
            textColor={t.primary}
            style={styles.button}
            onPress={() => card.answer('secondary')}
            labelStyle={[m3.labelLarge, medium]}
          >
            {card.secondary}
          </Button>
        )}
        {!!card.primary && (
          <Button
            mode="contained"
            buttonColor={t.primary}
            textColor={t.onPrimary}
            style={styles.button}
            onPress={() => card.answer('primary')}
            labelStyle={[m3.labelLarge, medium]}
          >
            {card.primary}
          </Button>
        )}
      </View>
    </Animated.View>
  );
}

function Open({ card }: { card: OpenCard }) {
  const [moved, setMoved] = useState({ card, place: card.place });
  const [quiet, setQuiet] = useState(true);
  const place = moved.card === card ? moved.place : card.place;
  // The page can still move under the hole: its data arrives, somebody scrolls it, or leaves it.
  useEffect(() => {
    if (!card.spot || !card.place) return;
    const spot = card.spot;
    let live = true;
    const timer = setInterval(async () => {
      const now = await placeOf(spot);
      if (!live) return;
      setMoved(m => {
        const last = m.card === card ? m.place : card.place;
        const still = now && last ? same(last, now) : now === last;
        return still ? m : { card, place: now };
      });
    }, FOLLOW_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [card]);
  // The ring is only decoration: not while the cameras are being encoded.
  useEffect(() => {
    onboardingNative.serviceRunning().then(setQuiet, () => undefined);
  }, [card]);
  const hole = place && around(place);
  return (
    <View style={[StyleSheet.absoluteFill, PLACED]} pointerEvents="box-none">
      <View style={styles.clip} pointerEvents="none">
        {hole ? (
          <Dim hole={hole} ring={!quiet} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.flat]} />
        )}
      </View>
      <Shield hole={hole} locked={card.locked} />
      <Card card={card} hole={hole} />
    </View>
  );
}

export default function GuideOverlay() {
  const card = useGuide(s => s.card);
  // The portal comes and goes with the card: one that opens later lies over the dialogs that are already open.
  return (
    card && (
      <Portal>
        <Open card={card} />
      </Portal>
    )
  );
}

const styles = StyleSheet.create({
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  flat: { backgroundColor: '#000000B8' },
  dim: {
    position: 'absolute',
    borderWidth: DIM,
    borderRadius: DIM + RADIUS,
    borderColor: '#000000B8',
  },
  ring: { position: 'absolute', borderWidth: 3, borderRadius: RADIUS },
  above: { position: 'absolute', top: 0, left: 0, right: 0 },
  below: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  before: { position: 'absolute', left: 0 },
  after: { position: 'absolute', right: 0 },
  card: {
    position: 'absolute',
    left: 0,
    top: 0,
    padding: 24,
    borderRadius: 20,
    elevation: 6,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  step: {
    marginBottom: 6,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 0.72,
  },
  title: { marginBottom: 8 },
  body: { marginBottom: 20 },
  track: {
    height: 4,
    marginBottom: 16,
    borderRadius: 2,
    overflow: 'hidden',
  },
  bar: { height: 4, borderRadius: 2, transformOrigin: 'left' },
  button: { borderRadius: 20, minWidth: 88 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 8,
  },
});
