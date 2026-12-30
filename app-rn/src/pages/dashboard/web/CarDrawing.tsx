// Browser: the car from above, with its doors, tyres, lock and lights (index.html glance car).
import React, { useEffect, useId, useState } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text,
  TSpan,
} from 'react-native-svg';
import Loop from '@components/motion/Loop';
import {
  CAR_GLOW,
  DOOR,
  findRing,
  LIGHTS,
  PORT_RING,
  STILL,
} from '@components/motion/motion';
import { useDashColors, useDashSize, type DashColors } from './look';
import { CORNERS, type Corner } from '@api/endpoints/vehicleControl';
import type { CarState } from '@api/endpoints/browserDashboard.web';
import {
  climateOn,
  doorLook,
  doorsFact,
  hoodOpen,
  trunkOpen,
  type Side,
  type TyreView,
} from './carGlance';
import { useDash } from './dashStore';
import type { DriveMode } from './driveState';
import { pressure, pressureUnit, type Units } from './format';

/** The drawing's own size. */
const W = 150;
const H = 260;
const MOST = 440;
export const carHeight = (width: number) => Math.min(MOST, (width * H) / W);

const DOORS: [Side, x: number, y: number][] = [
  ['lf', 27, 98],
  ['lr', 27, 148],
  ['rf', 118, 98],
  ['rr', 118, 148],
];
const TYRES: Record<Corner, [x: number, y: number, textX: number]> = {
  fl: [18, 46, 24],
  fr: [119, 46, 126],
  rl: [18, 186, 24],
  rr: [119, 186, 126],
};
const FONT = 'system-ui, sans-serif';
const CUE_MS = 1900;
const PAINT = {
  dark: {
    edge: '#1F2523',
    mid: '#3A4440',
    line: 'rgba(255, 255, 255, 0.1)',
    glass: ['#0A1412', '#1C2B30'],
    roof: '#121917',
    tyre: '#060908',
  },
  light: {
    edge: '#BFC8C4',
    mid: '#F4F7F5',
    line: 'rgba(24, 28, 26, 0.12)',
    glass: ['#8EA4AD', '#C3D3DA'],
    roof: '#9DB0B8',
    tyre: '#2E3431',
  },
};

/** The car's outline tells what it is doing. */
function outline(mode: DriveMode, t: DashColors, plain: string) {
  switch (mode) {
    case 'ready':
    case 'driving':
      return t.primary;
    case 'reverse':
    case 'neutral':
    case 'plugged':
      return t.warning;
    case 'charging':
      return t.tertiary;
    case 'fault':
      return t.bad;
    default:
      return plain;
  }
}

function Tyre({
  corner,
  view,
  units,
}: {
  corner: Corner;
  view: TyreView;
  units: Units;
}) {
  const t = useDashColors();
  const { phone, tight } = useDashSize();
  const [x, y, textX] = TYRES[corner];
  const front = corner[0] === 'f';
  const loud =
    view.look === 'alert' ? t.bad : view.look === 'warn' ? t.warning : null;
  const size = phone ? 19 : tight ? 11 : 10;
  return (
    <>
      <Text
        x={textX}
        y={front ? 25 : 240}
        textAnchor="middle"
        fill={loud ?? t.onSurfaceVariant}
        fontFamily={FONT}
        fontSize={size}
        fontWeight="600"
      >
        {view.kPa === null ? '--' : pressure(view.kPa, units)}
        {!phone && <TSpan fontSize={size * 0.6}> {pressureUnit(units)}</TSpan>}
      </Text>
      <Text
        x={textX}
        y={front ? 42 : 255}
        textAnchor="middle"
        fill={t.onSurfaceVariant}
        fontFamily={FONT}
        fontSize={9}
        fontWeight="600"
      >
        {view.warmth}
      </Text>
      <Rect
        x={x}
        y={y}
        width={13}
        height={34}
        rx={5}
        fill={loud ?? PAINT[t.light ? 'light' : 'dark'].tyre}
      />
    </>
  );
}

const MovingPath = Animated.createAnimatedComponent(Path);

/** The charging cable, its dashes running to the car. */
function Cable({ color }: { color: string }) {
  const at = useSharedValue(0);
  useEffect(() => {
    if (!STILL)
      at.value = withRepeat(
        withTiming(-20, { duration: 900, easing: Easing.linear }),
        -1,
      );
  }, [at]);
  const run = useAnimatedProps(() => ({ strokeDashoffset: at.value }));
  return (
    <MovingPath
      d="M122 206C137 210 147 222 165 234"
      fill="none"
      stroke={color}
      strokeWidth={3}
      strokeLinecap="round"
      strokeDasharray="3 7"
      animatedProps={run}
    />
  );
}

/** Tapping it, while the car is locked, asks to unlock. */
function Lock({
  car,
  scale,
  onUnlock,
}: {
  car: CarState;
  scale: number;
  onUnlock: () => void;
}) {
  const t = useDashColors();
  const overall = car.doors?.overall;
  const locked = overall === 1;
  const open = overall === 2;
  const ink = locked ? t.primary : open ? t.warning : t.onSurface;
  const side = 40 * scale;
  return (
    <Pressable
      role={locked ? 'button' : 'img'}
      aria-label={doorsFact(car).text}
      disabled={!locked}
      onPress={onUnlock}
      style={[
        styles.over,
        {
          left: 55 * scale,
          top: 120 * scale,
          width: side,
          height: side,
          borderRadius: 8 * scale,
        },
      ]}
    >
      <Svg width={side} height={side} viewBox="-20 -22 40 40">
        <G transform={open ? 'translate(3 0) rotate(14)' : undefined}>
          <Path
            d="M-4 -3v-3a4 4 0 0 1 8 0v3"
            fill="none"
            stroke={ink}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </G>
        <Rect x={-7} y={-3} width={14} height={11} rx={2.5} fill={ink} />
      </Svg>
    </Pressable>
  );
}

export default function CarDrawing({
  car,
  tyres,
  units,
  mode,
  width,
  onUnlock,
}: {
  car: CarState;
  tyres: Record<Corner, TyreView>;
  units: Units;
  mode: DriveMode;
  width: number;
  onUnlock: () => void;
}) {
  const t = useDashColors();
  const paint = PAINT[t.light ? 'light' : 'dark'];
  // Every drawing on a web page shares one set of names.
  const id = `car${useId().replace(/\W/g, '')}`;
  const cue = useDash(s => s.cue);
  const [seen, setSeen] = useState(cue?.id ?? 0);
  const answering = cue !== null && cue.id !== seen;
  useEffect(() => {
    if (!cue) return;
    const timer = setTimeout(() => setSeen(cue.id), CUE_MS);
    return () => clearTimeout(timer);
  }, [cue]);
  const charging = mode === 'charging';

  const height = carHeight(width);
  const k = height / H;
  const layer = { width: W * k, height, viewBox: `0 0 ${W} ${H}` };
  const box = (x: number, y: number, w: number, h: number): ViewStyle => ({
    position: 'absolute',
    left: x * k,
    top: y * k,
    width: w * k,
    height: h * k,
    borderRadius: (Math.min(w, h) * k) / 2,
  });
  const doorColor = {
    locked: t.primary,
    unlocked: t.warning,
    open: t.bad,
    '': t.outline,
  };
  const glass = climateOn(car)
    ? { fill: t.tertiary, fillOpacity: 0.45 }
    : { fill: `url(#${id}glass)` };
  const pane = (open: boolean) =>
    open ? { ...glass, stroke: t.bad, strokeWidth: 2.5 } : glass;
  const light = {
    fill: 'none',
    strokeWidth: 2.4,
    strokeLinecap: 'round',
  } as const;
  const front = answering ? t.warning : t.onSurface;
  return (
    <View style={[styles.car, { width: W * k, height }]}>
      <Loop motion={CAR_GLOW} style={styles.over}>
        <Svg {...layer} style={[styles.spill]}>
          <Defs>
            <RadialGradient id={`${id}glow`}>
              <Stop offset={0} stopColor={t.primary} stopOpacity={0.3} />
              <Stop offset={1} stopColor={t.primary} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={75} cy={131} rx={86} ry={128} fill={`url(#${id}glow)`} />
        </Svg>
      </Loop>
      {charging && (
        <Loop
          motion={PORT_RING}
          style={[box(109, 194, 24, 24), { backgroundColor: t.primary }]}
        />
      )}
      <Svg {...layer} style={[styles.spill]}>
        <Defs>
          <LinearGradient id={`${id}body`} x1={0} y1={0} x2={1} y2={0}>
            <Stop offset={0} stopColor={paint.edge} />
            <Stop offset={0.5} stopColor={paint.mid} />
            <Stop offset={1} stopColor={paint.edge} />
          </LinearGradient>
          <LinearGradient id={`${id}glass`} x1={0} y1={0} x2={0} y2={1}>
            <Stop offset={0} stopColor={paint.glass[0]} />
            <Stop offset={1} stopColor={paint.glass[1]} />
          </LinearGradient>
        </Defs>
        {charging && <Cable color={t.primary} />}
        {CORNERS.map(c => (
          <Tyre key={c} corner={c} view={tyres[c]} units={units} />
        ))}
        <Path
          fill={`url(#${id}body)`}
          stroke={outline(mode, t, paint.line)}
          d="M75 12C51 12 37 24 35 50L31 92V196C31 228 47 248 75 248S119 228 119 196V92L115 50C113 24 99 12 75 12Z"
        />
        <Path
          {...pane(hoodOpen(car))}
          d="M48 62C58 54 92 54 102 62L98 88C84 82 66 82 52 88Z"
        />
        <Path
          {...pane(trunkOpen(car))}
          d="M52 202C66 208 84 208 98 202L102 222C92 230 58 230 48 222Z"
        />
        <Rect
          x={46}
          y={98}
          width={58}
          height={96}
          rx={16}
          fill={paint.roof}
          stroke={paint.line}
        />
        {charging && <Circle cx={121} cy={206} r={3.5} fill={t.primary} />}
      </Svg>
      {DOORS.map(([side, x, y]) => {
        const look = doorLook(car, side);
        const out = look === 'open' ? (side[0] === 'l' ? -6 : 6) * k : 0;
        return (
          <Animated.View
            key={side}
            style={[
              box(x, y, 5, 44),
              {
                backgroundColor: doorColor[look],
                opacity: look ? 1 : 0.5,
                transform: [{ translateX: out }],
              },
              DOOR,
            ]}
          />
        );
      })}
      <Loop
        key={answering ? cue.id : 'lights'}
        motion={answering ? LIGHTS : undefined}
        style={[styles.over, styles.lights]}
      >
        <Svg {...layer}>
          <Path {...light} stroke={front} d="M44 30Q52 20 64 17" />
          <Path {...light} stroke={front} d="M106 30Q98 20 86 17" />
          <Path
            {...light}
            stroke={answering ? t.warning : t.bad}
            d="M50 238Q75 246 100 238"
          />
        </Svg>
      </Loop>
      <Lock car={car} scale={k} onUnlock={onUnlock} />
      {answering &&
        cue.find &&
        [0, 300].map(delay => (
          <Animated.View
            key={`${cue.id}/${delay}`}
            style={[
              styles.ripple,
              {
                left: (W * k) / 2 - 75,
                top: height / 2 - 75,
                borderColor: t.primary,
              },
              findRing(delay),
            ]}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // A drawing has a left and a right in every language.
  car: { alignSelf: 'center', ...({ direction: 'ltr' } as object) },
  over: { position: 'absolute', left: 0, top: 0 },
  // Placed too, or the glow would cover it.
  spill: { overflow: 'visible', position: 'relative' },
  lights: { opacity: 0.55, pointerEvents: 'none' },
  ripple: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderWidth: 2,
    borderRadius: 75,
    pointerEvents: 'none',
  },
});
