// Shared: how things move, with the classic app's times. All of it is off when the system turns animations off.
import {
  Platform,
  Pressable,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cubicBezier,
  Easing,
  FadeIn,
  FadeOut,
  useReducedMotion as readReducedMotion,
  type CSSAnimationKeyframes,
  type CSSStyle,
} from 'react-native-reanimated';

/** The system's setting: Reanimated has it from the app's start, useStill from then on. */
export let STILL = readReducedMotion();
export const setStill = (still: boolean) => {
  STILL = still;
};

/** A duration for React Native's own Animated, which doesn't follow the setting. */
export const ms = (duration: number) => (STILL ? 0 : duration);

/** A style that is only there while things may move, asked at every drawing: `STILL` can change. */
export const moving = <S extends object>(style: S): S =>
  Object.defineProperties(
    {},
    Object.fromEntries(
      Object.entries(style).map(([name, value]) => [
        name,
        { enumerable: true, get: () => (STILL ? undefined : value) },
      ]),
    ),
  ) as S;

const css = <S extends ViewStyle = ViewStyle>(
  style: CSSStyle<S>,
): CSSStyle<S> => moving(style);

const enter = (
  from: object,
  duration: number,
  easing: CSSStyle['animationTimingFunction'],
  delay = 0,
) =>
  css({
    animationName: { from },
    animationDuration: duration,
    animationTimingFunction: easing,
    animationDelay: delay,
    animationFillMode: 'backwards',
  });

const pulse = (low: number, duration: number) =>
  css<ViewStyle>({
    animationName: { from: { opacity: 1 }, to: { opacity: low } },
    // There and back.
    animationDuration: duration / 2,
    animationDirection: 'alternate',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  });

const change = (
  property: 'backgroundColor' | 'height' | 'transform' | 'opacity',
  duration: number,
  easing: CSSStyle['transitionTimingFunction'],
) =>
  css<ViewStyle>({
    transitionProperty: property,
    transitionDuration: duration,
    transitionTimingFunction: easing,
  });

/** A placeholder while its data loads (Skeleton.kt). */
export const SKELETON = pulse(0.45, 1240);
export const LIVE_DOT = pulse(0.35, 1600);
/** The camera picture's status light. */
export const STATUS_DOT = pulse(0.5, 1500);
export const CALM_DOT = pulse(0.5, 2000);
export const BUSY_DOT = pulse(0.25, 700);
export const RECORDING_DOT = css<ViewStyle>({
  animationName: {
    '0%, 100%': { opacity: 1, transform: [{ scale: 1 }] },
    '50%': { opacity: 0.4, transform: [{ scale: 0.7 }] },
  },
  animationDuration: 1200,
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
});

/** The same while it connects. */
export const STATUS_WAIT = pulse(0.5, 600);

const loop = (
  from: ViewStyle,
  to: ViewStyle,
  duration: number,
  easing: 'ease-out' | 'ease-in-out' = 'ease-out',
) =>
  css<ViewStyle>({
    animationName: { from, to },
    animationDuration: duration,
    animationTimingFunction: easing,
    animationIterationCount: 'infinite',
  });
const ripple = (
  [small, large]: [number, number],
  opacity: number,
  duration: number,
): CSSStyle<ViewStyle> =>
  // Unseen when nothing moves.
  Object.defineProperty(
    loop(
      { transform: [{ scale: small }], opacity },
      { transform: [{ scale: large }], opacity: 0 },
      duration,
    ),
    'opacity',
    { enumerable: true, value: 0 },
  );
/** The rings that spread from the open camera, the car and you on the map, and a phone near the car. */
export const CAMERA_RING = ripple([1, 2.5], 0.6, 1500);
export const CAR_RING = ripple([0.5, 2.5], 1, 2000);
export const ME_RING = ripple([0.8, 2], 1, 2000);
export const NEAR_RING = ripple([0.85, 1.75], 0.32, 3500);

/** An automation being tried: a light runs along its card, then the button tells how it went. */
export const RUN_SWEEP = loop(
  { left: '-40%' },
  { left: '100%' },
  1100,
  'ease-in-out',
);
const once = (
  animationName: CSSAnimationKeyframes<ViewStyle>,
  animationDuration: number,
) =>
  css<ViewStyle>({
    animationName,
    animationDuration,
    animationTimingFunction: 'ease-out',
  });
export const RUN_DONE = once(
  {
    from: { transform: [{ scale: 0.8 }] },
    '60%': { transform: [{ scale: 1.12 }] },
    to: { transform: [{ scale: 1 }] },
  },
  400,
);
export const RUN_FAILED = once(
  {
    from: { transform: [{ translateX: 0 }] },
    '25%': { transform: [{ translateX: -4 }] },
    '50%': { transform: [{ translateX: 4 }] },
    '75%': { transform: [{ translateX: -2 }] },
    to: { transform: [{ translateX: 0 }] },
  },
  400,
);
/** Its steps light up one after the other. */
export const runStep = (color: string, index: number) =>
  css<ViewStyle>({
    animationName: {
      from: {
        boxShadow: '0 0 0 0 transparent',
        transform: [{ translateY: 0 }],
      },
      '35%': {
        boxShadow: `0 0 0 2px ${color}`,
        transform: [{ translateY: -1 }],
      },
      to: { boxShadow: '0 0 0 0 transparent', transform: [{ translateY: 0 }] },
    },
    animationDuration: 500,
    animationTimingFunction: 'ease-out',
    animationDelay: index * 70,
  });
export const glow = (color: string) =>
  once(
    {
      from: { boxShadow: `0 0 0 0 ${color}` },
      to: { boxShadow: '0 0 0 14px transparent' },
    },
    900,
  );

/** A tab's cards when it opens (ot-tab-fade-in). */
export const TAB_IN = enter(
  { opacity: 0, transform: [{ translateY: 8 }] },
  240,
  cubicBezier(0, 0, 0.2, 1),
);
/** Another list in the place of the last one. */
export const LIST_IN = enter({ opacity: 0 }, 120, 'ease');
/** A loading circle: a fast page never shows it. */
export const LOADER_IN = enter({ opacity: 0 }, 150, 'linear', 300);

/** A chosen tab, pill or button takes its colour. */
export const PICK_FACE = change('backgroundColor', 160, 'ease-out');
export const PICK_TEXT = css<TextStyle>({
  transitionProperty: 'color',
  transitionDuration: 160,
  transitionTimingFunction: 'ease-out',
});

/** A switch turns: its thumb slides and grows while the colours change (MaterialSwitch; .toggle-slider). */
export const SWITCH = css<ViewStyle>({
  transitionProperty: ['backgroundColor', 'borderColor', 'transform'],
  transitionDuration: Platform.OS === 'web' ? 300 : 250,
  transitionTimingFunction: Platform.OS === 'web' ? 'ease' : 'ease-in-out',
});

const EXPAND = cubicBezier(0.2, 0.9, 0.25, 1);
export const EXPAND_HEIGHT = change('height', 320, EXPAND);
export const EXPAND_TURN = change('transform', 320, EXPAND);
export const EXPAND_IN = FadeIn.duration(320);
export const EXPAND_OUT = FadeOut.duration(160);
/** A card that folds (app-collapse.css). */
export const FOLD_MS = 280;
export const FOLD = change('height', FOLD_MS, cubicBezier(0.2, 0, 0.2, 1));
/** The mark of the chosen Settings section. */
export const SECTION_MOVE = change('transform', 220, 'ease-in-out');

/** res/anim fade_in and fade_out. */
export const FADE_IN = FadeIn.duration(300).easing(Easing.out(Easing.quad));
export const FADE_OUT = FadeOut.duration(200).easing(Easing.in(Easing.quad));
export const LOADER_OUT = FadeOut.duration(120);

export const MovingPressable = Animated.createAnimatedComponent(Pressable);

/** A clip whose recording just ended. */
export const savedGlow = (color: string) =>
  css<ViewStyle>({
    animationName: {
      from: { boxShadow: `0 0 0 3px ${color}` },
      to: { boxShadow: '0 0 0 0 transparent' },
    },
    animationDuration: 1600,
    animationTimingFunction: 'ease-out',
  });

/** The browser Dashboard: its cards come up one time, then what tells that something is under way. */
export const CARD_IN = enter(
  { opacity: 0, transform: [{ translateY: 12 }] },
  420,
  cubicBezier(0.2, 0, 0, 1),
);
export const CHARGING_DOT = pulse(0.45, 1800);
export const CLIP_DOT = pulse(0.45, 1400);
export const CAR_GLOW = pulse(0.55, 3200);
export const SOC_FILL = css<ViewStyle>({
  transitionProperty: 'width',
  transitionDuration: 600,
  transitionTimingFunction: cubicBezier(0.2, 0, 0, 1),
});
export const SOC_SWEEP = loop(
  { left: '-40%' },
  { left: '100%' },
  2400,
  'ease-in-out',
);
/** A chip's dot sends out a ring. */
export const liveRing = (color: string) =>
  css<ViewStyle>({
    animationName: {
      from: { boxShadow: `0 0 0 0 ${color}` },
      '70%': { boxShadow: '0 0 0 6px transparent' },
      to: { boxShadow: '0 0 0 6px transparent' },
    },
    animationDuration: 2000,
    animationTimingFunction: 'ease-out',
    animationIterationCount: 'infinite',
  });
export const DOOR = css<ViewStyle>({
  transitionProperty: ['backgroundColor', 'transform'],
  transitionDuration: 250,
  transitionTimingFunction: 'ease',
});
/** The charging port, and the car's answers: its lights, and the rings of Find. */
export const PORT_RING = ripple([0.33, 1], 0.8, 1800);
export const LIGHTS = css<ViewStyle>({
  animationName: { '50%': { opacity: 1 } },
  animationDuration: 450,
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 4,
});
export const findRing = (delay: number): CSSStyle<ViewStyle> => ({
  opacity: 0,
  ...css<ViewStyle>({
    animationName: {
      from: { opacity: 0.9, transform: [{ scale: 0.5 }] },
      to: { opacity: 0, transform: [{ scale: 1.9 }] },
    },
    animationDuration: 1300,
    animationDelay: delay,
    animationTimingFunction: cubicBezier(0.2, 0, 0, 1),
    animationIterationCount: 2,
  }),
});

/** The player goes from one camera's part of the picture to another's. */
export const CAMERA_ZOOM = css<ViewStyle>({
  transitionProperty: 'transform',
  transitionDuration: 240,
  transitionTimingFunction: cubicBezier(0.05, 0.7, 0.1, 1),
});

/** The Widget Builder's glass: it comes in once the car holds the widget, a light runs over it, and it fogs up when
 * its readings are old. */
export const GLASS_IN = enter(
  { opacity: 0, transform: [{ translateY: 10 }, { scale: 0.985 }] },
  420,
  cubicBezier(0.2, 0.8, 0.2, 1),
);
export const GLASS_LIGHT = css<ViewStyle>({
  animationName: {
    from: { transform: [{ translateX: '-140%' }, { skewX: '-16deg' }] },
    to: { transform: [{ translateX: '340%' }, { skewX: '-16deg' }] },
  },
  animationDuration: 950,
  animationTimingFunction: cubicBezier(0.35, 0.1, 0.25, 1),
  animationDelay: 100,
  animationFillMode: 'both',
});
export const GLASS_FOG = change('opacity', 500, 'ease');
