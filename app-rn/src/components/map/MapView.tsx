// Shared: a street map drawn with plain images and SVG: OSM.de tiles (the ones the classic pages use) under
// coloured lines and markers. Drag, pinch or the buttons move it; it opens fitted to its lines.
import React, {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tr } from '@i18n/useT';
import { useLatest } from '@hooks/useLatest';
import { openUrl } from '@platform/openUrl';
import { PHONE_TOUCH, useHeldTouch } from '@platform/phoneTouch';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { useColorScheme } from '@theme/scheme';
import { PLACED } from '@theme/sides';
import { clamp } from '@lib/values';
import { MinusIcon, PlusIcon } from '@components/icons/lucide';
import PrivateCover from '@components/privacy/PrivateCover';
import { usePageColors } from '@theme/colors';

export type LatLon = [number, number];

export interface MapLine {
  points: LatLon[];
  /** One colour, or one per point: each stretch takes the colour of the point it ends at. */
  color: string | string[];
  width: number;
  opacity?: number;
  dash?: string;
  /** How strongly the closed line is filled with its colour. */
  fill?: number;
}

export interface MapMarker {
  id: string;
  at: LatLon;
  size: number;
  node: React.ReactNode;
  /** Shown over it when tapped: a name, and a line below. */
  label?: string;
  about?: string;
}

/** Where the map is taken: a place (at the zoom it has, unless given), or all of these places. */
export type MapAim = { at: LatLon; zoom?: number } | { fit: LatLon[] };

interface Props {
  lines: MapLine[];
  markers?: MapMarker[];
  height: number;
  /** Kept free around the lines when fitting them. */
  padding: number;
  onPress?: (at: LatLon) => void;
  /** Each new one moves the map there. */
  aim?: MapAim;
  /** The user starts moving the map. */
  onTake?: () => void;
  /** Without zoom buttons: a small preview. */
  bare?: boolean;
  /** It has the screen to itself: on a phone too, one finger moves it. */
  whole?: boolean;
  /** Above the zoom buttons, which are then in the lower corner. */
  corner?: React.ReactNode;
}

/** A circle of so many metres around a place, as a line. */
export function ringAround([lat, lon]: LatLon, metres: number): LatLon[] {
  const north = metres / 111320;
  const east = north / Math.max(0.01, Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: 65 }, (_, i) => {
    const a = (i / 32) * Math.PI;
    return [lat + north * Math.sin(a), lon + east * Math.cos(a)];
  });
}

/** The map's centre in world units (0–256 at zoom 0) and its zoom. */
interface Camera {
  x: number;
  y: number;
  zoom: number;
}

const TILE = 256;
const AIM_ZOOM = 18;
const MIN_ZOOM = 2;
const MAX_ZOOM = 19;
/** Drawn beyond each edge, so a drag shows map until it is redrawn. */
const MARGIN = 160;
const TILE_TIMEOUT_MS = 20000;
// React Native 0.86 on Android applies colour filters last to first (FilterHelper.parseColorMatrixFilters).
const inOrder = (steps: string[]) =>
  (Platform.OS === 'android' ? [...steps].reverse() : steps).join(' ');
// theme.js tileFilterForTheme(): day and night from the same tiles.
const DARK_FILTER = inOrder([
  'invert(0.91)',
  'hue-rotate(180deg)',
  'brightness(0.66)',
  'contrast(0.92)',
  'saturate(0.68)',
]);
const LIGHT_FILTER = inOrder([
  'saturate(0.62)',
  'brightness(1.04)',
  'contrast(0.93)',
]);

function project([lat, lon]: LatLon): { x: number; y: number } {
  const s = clamp(Math.sin((lat * Math.PI) / 180), -0.9999, 0.9999);
  return {
    x: ((lon + 180) / 360) * TILE,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE,
  };
}

function unproject(x: number, y: number): LatLon {
  const n = Math.PI * (1 - (2 * y) / TILE);
  return [(Math.atan(Math.sinh(n)) * 180) / Math.PI, (x / TILE) * 360 - 180];
}

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

function fit(
  lines: MapLine[],
  width: number,
  height: number,
  pad: number,
): Camera | null {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const line of lines)
    for (const at of line.points) {
      const p = project(at);
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
  if (x0 === Infinity) return null;
  const room = (px: number, span: number) =>
    Math.log2(Math.max(1, px - pad * 2) / Math.max(span, 1e-9));
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    zoom: clampZoom(
      Math.min(
        17,
        Math.floor(Math.min(room(width, x1 - x0), room(height, y1 - y0))),
      ),
    ),
  };
}

interface LayerProps {
  camera: Camera;
  width: number;
  height: number;
}

type TileState = 'waiting' | 'late' | 'loaded';
/** One tile is enough to know there is internet. */
const nextTiles = (now: TileState, next: TileState) =>
  now === 'loaded' ? now : next;

const Tiles = memo(function TileLayer({
  camera,
  width,
  height,
  filter,
  onTile,
}: LayerProps & {
  filter: string;
  onTile: (state: TileState) => void;
}) {
  const z = Math.min(MAX_ZOOM, Math.round(camera.zoom));
  const size = TILE * 2 ** (camera.zoom - z);
  const count = 2 ** z;
  // The view's top left corner, in tiles of this level.
  const left = (camera.x / TILE) * count - width / 2 / size;
  const top = (camera.y / TILE) * count - height / 2 / size;
  const edge = MARGIN / size;
  const out: React.ReactNode[] = [];
  for (
    let ty = Math.max(0, Math.floor(top - edge));
    ty <= Math.min(count - 1, Math.floor(top + height / size + edge));
    ty++
  )
    for (
      let tx = Math.floor(left - edge);
      tx <= Math.floor(left + width / size + edge);
      tx++
    ) {
      const wrapped = ((tx % count) + count) % count;
      const url = `https://tile.openstreetmap.de/${z}/${wrapped}/${ty}.png`;
      out.push(
        <Image
          key={`${z}/${tx}/${ty}`}
          source={{ uri: url }}
          fadeDuration={0}
          onLoad={() => onTile('loaded')}
          onError={() => onTile('late')}
          style={[
            styles.tile,
            {
              left: (tx - left) * size,
              top: (ty - top) * size,
              // A hair over, so scaled tiles leave no seams.
              width: size + 0.5,
              height: size + 0.5,
            },
          ]}
        />,
      );
    }
  return <View style={[StyleSheet.absoluteFill, { filter }]}>{out}</View>;
});

const Lines = memo(function LineLayer({
  camera,
  width,
  height,
  lines,
}: LayerProps & { lines: MapLine[] }) {
  const k = 2 ** camera.zoom;
  const paths: React.ReactNode[] = [];
  lines.forEach((line, n) => {
    const px = line.points.map(at => {
      const p = project(at);
      return `${((p.x - camera.x) * k + width / 2 + MARGIN).toFixed(1)} ${(
        (p.y - camera.y) * k +
        height / 2 +
        MARGIN
      ).toFixed(1)}`;
    });
    const colorAt = (i: number) =>
      typeof line.color === 'string' ? line.color : line.color[i];
    // Neighbouring stretches of one colour share a path.
    let i = 1;
    while (i < px.length) {
      const color = colorAt(i);
      let d = `M${px[i - 1]}L${px[i]}`;
      const from = i;
      i++;
      while (i < px.length && colorAt(i) === color) d += ` ${px[i++]}`;
      paths.push(
        <Path
          key={`${n}-${from}`}
          d={d}
          stroke={color}
          strokeWidth={line.width}
          strokeOpacity={line.opacity ?? 1}
          strokeDasharray={line.dash}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={line.fill ? color : 'none'}
          fillOpacity={line.fill}
        />,
      );
    }
  });
  return (
    <Svg
      width={width + MARGIN * 2}
      height={height + MARGIN * 2}
      style={[styles.lines]}
    >
      {paths}
    </Svg>
  );
});

type Touches = { pageX: number; pageY: number }[];
const middle = (t: Touches) => ({
  x: (t[0].pageX + t[1].pageX) / 2,
  y: (t[0].pageY + t[1].pageY) / 2,
});
const isTwo = (e: { touches: ArrayLike<unknown> }) => e.touches.length > 1;
const HINT_MS = 1500;

const spread = (t: Touches) =>
  Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);

export default function MapView({
  lines,
  markers = [],
  height,
  padding,
  onPress,
  aim,
  onTake,
  bare = false,
  whole = false,
  corner,
}: Props) {
  const t = usePageColors();
  const dark = useColorScheme() !== 'light';
  const [named, setNamed] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  // null until the user moves the map: it stays fitted to its lines.
  const [moved, setMoved] = useState<Camera | null>(null);
  const fitted = useMemo(
    () => (width > 0 ? fit(lines, width, height, padding) : null),
    [lines, width, height, padding],
  );
  const [aimed, setAimed] = useState<MapAim>();
  if (aim && aim !== aimed && width > 0 && height > 0) {
    setAimed(aim);
    if ('fit' in aim)
      setMoved(
        fit([{ points: aim.fit, color: '', width: 0 }], width, height, padding),
      );
    else
      setMoved(c => ({
        ...project(aim.at),
        zoom: aim.zoom ?? c?.zoom ?? AIM_ZOOM,
      }));
  }
  const camera = moved ?? fitted;

  // The drag or pinch under the fingers, applied to the drawn layers until it is committed.
  const [shift] = useState(() => new Animated.ValueXY());
  const [scale] = useState(() => new Animated.Value(1));
  // On a phone one finger scrolls the page, as anywhere else on it.
  const twoFingers = PHONE_TOUCH && !whole;
  const [hint, setHint] = useState(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hintTimer.current), []);
  const box = useRef<View>(null);
  useHeldTouch(box, isTwo, twoFingers);
  const live = useLatest({
    camera,
    height,
    width,
    onPress,
    onTake,
    twoFingers,
    tellHint: (on: boolean) => {
      clearTimeout(hintTimer.current);
      setHint(on);
      if (on) hintTimer.current = setTimeout(() => setHint(false), HINT_MS);
    },
  });
  useLayoutEffect(() => {
    shift.setValue({ x: 0, y: 0 });
    scale.setValue(1);
  }, [camera, shift, scale]);

  const zoomBy = (step: number) => {
    if (camera)
      setMoved({ ...camera, zoom: clampZoom(Math.round(camera.zoom) + step) });
  };

  const pan = useMemo(() => {
    const g = { dx: 0, dy: 0, pinch: 0, ratio: 1, far: false, x: 0, y: 0 };
    /** Redraws the map where the fingers have taken it. */
    const commit = () => {
      const c = live.current.camera;
      if (!c || (g.dx === 0 && g.dy === 0 && g.ratio === 1)) return;
      const zoom = clampZoom(c.zoom + Math.log2(g.ratio));
      // The layers scale about the middle, so the shift is in the scaled map's pixels.
      const k = 2 ** zoom;
      setMoved({ x: c.x - g.dx / k, y: c.y - g.dy / k, zoom });
      g.dx = g.dy = 0;
      g.ratio = 1;
    };
    /** The gesture is more than a tap. */
    const take = () => {
      if (g.far) return;
      g.far = true;
      live.current.onTake?.();
    };
    // Gesture distance already committed while the finger is still down.
    let base = { x: 0, y: 0 };
    /** The middle of two fingers, less what they had already moved. */
    let mid = { x: 0, y: 0 };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        Object.assign(g, { dx: 0, dy: 0, pinch: 0, ratio: 1, far: false });
        g.x = e.nativeEvent.locationX;
        g.y = e.nativeEvent.locationY;
        base = { x: 0, y: 0 };
      },
      onPanResponderMove: (e, s) => {
        const touches = e.nativeEvent.touches;
        if (touches.length >= 2) {
          const d = spread(touches);
          if (!g.pinch) {
            g.pinch = d / g.ratio;
            const m = middle(touches);
            mid = { x: m.x - g.dx, y: m.y - g.dy };
            live.current.tellHint(false);
            take();
          }
          g.ratio = clamp(d / g.pinch, 1 / 8, 8);
          scale.setValue(g.ratio);
          const m = middle(touches);
          g.dx = m.x - mid.x;
          g.dy = m.y - mid.y;
          shift.setValue({ x: g.dx, y: g.dy });
          return;
        }
        if (g.pinch) {
          // One finger left after a pinch: finish it, then drag on from here.
          g.pinch = 0;
          commit();
          base = { x: s.dx, y: s.dy };
          return;
        }
        if (live.current.twoFingers) {
          if (Math.hypot(s.dx, s.dy) > 6) {
            g.far = true;
            live.current.tellHint(true);
          }
          return;
        }
        g.dx = s.dx - base.x;
        g.dy = s.dy - base.y;
        if (Math.hypot(s.dx, s.dy) > 6) take();
        if (Math.abs(g.dx) > MARGIN * 0.8 || Math.abs(g.dy) > MARGIN * 0.8) {
          base = { x: s.dx, y: s.dy };
          commit();
          return;
        }
        shift.setValue({ x: g.dx, y: g.dy });
      },
      onPanResponderRelease: () => {
        const { camera: c, width: w, height: h, onPress: press } = live.current;
        if (!g.far && c && press) {
          const k = 2 ** c.zoom;
          press(unproject(c.x + (g.x - w / 2) / k, c.y + (g.y - h / 2) / k));
          g.dx = g.dy = 0;
          shift.setValue({ x: 0, y: 0 });
          return;
        }
        commit();
      },
      onPanResponderTerminate: commit,
    });
  }, [live, shift, scale]);

  // Tiles come from the internet: say why the map is blank until the first one arrives.
  const [tiles, tellTiles] = useReducer(nextTiles, 'waiting');
  const offline = tiles === 'late';
  useEffect(() => {
    const timer = setTimeout(() => tellTiles('late'), TILE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  const k = camera ? 2 ** camera.zoom : 1;
  const btn = sizes.button.height > 48 ? 48 : 36;
  return (
    <View
      onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={[styles.box, { height, backgroundColor: t.well }]}
    >
      {camera && (
        <View
          ref={box}
          {...pan.panHandlers}
          style={[StyleSheet.absoluteFill, PLACED, twoFingers && SCROLLS]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { transform: [...shift.getTranslateTransform(), { scale }] },
            ]}
          >
            <Tiles
              camera={camera}
              width={width}
              height={height}
              filter={dark ? DARK_FILTER : LIGHT_FILTER}
              onTile={tellTiles}
            />
            <Lines
              camera={camera}
              width={width}
              height={height}
              lines={lines}
            />
            {markers.map(m => {
              const p = project(m.at);
              return (
                <View
                  key={m.id}
                  style={[
                    styles.marker,
                    {
                      left: (p.x - camera.x) * k + width / 2 - m.size / 2,
                      top: (p.y - camera.y) * k + height / 2 - m.size / 2,
                      width: m.size,
                      height: m.size,
                    },
                  ]}
                >
                  {named === m.id && (
                    <View
                      style={[
                        styles.bubble,
                        { bottom: m.size + 6, backgroundColor: t.tile },
                      ]}
                    >
                      <Text style={[styles.bubbleName, { color: t.onSurface }]}>
                        {m.label}
                      </Text>
                      {!!m.about && (
                        <Text
                          style={[styles.bubbleText, { color: t.onSurface }]}
                        >
                          {m.about}
                        </Text>
                      )}
                    </View>
                  )}
                  {m.label ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={m.label}
                      onPress={() => setNamed(n => (n === m.id ? null : m.id))}
                      style={styles.markerPress}
                    >
                      {m.node}
                    </Pressable>
                  ) : (
                    m.node
                  )}
                </View>
              );
            })}
          </Animated.View>
        </View>
      )}
      <PrivateCover />
      {offline && (
        <View pointerEvents="none" style={styles.offline}>
          <Text style={[styles.offlineText, { fontSize: sizes.fs.caption }]}>
            {tr('map.tiles_unavailable')}
          </Text>
        </View>
      )}
      {hint && (
        <View pointerEvents="none" style={styles.offline}>
          <Text style={[styles.offlineText, { fontSize: sizes.fs.caption }]}>
            {tr('map.two_finger_hint')}
          </Text>
        </View>
      )}
      {!bare && (
        <View style={[styles.zoom, corner ? styles.low : styles.high]}>
          {corner}
          {[1, -1].map(step => (
            <Pressable
              key={step}
              accessibilityRole="button"
              accessibilityLabel={tr(step > 0 ? 'map.zoom_in' : 'map.zoom_out')}
              onPress={() => zoomBy(step)}
              style={[
                styles.zoomBtn,
                { width: btn, height: btn, backgroundColor: t.tile },
              ]}
            >
              <LineIcon
                icon={step > 0 ? PlusIcon : MinusIcon}
                size={18}
                color={t.onSurface}
              />
            </Pressable>
          ))}
        </View>
      )}
      <Pressable
        accessibilityRole="link"
        onPress={() => openUrl('https://www.openstreetmap.org/copyright')}
        style={[styles.credit, { backgroundColor: t.tile }]}
      >
        <Text style={[styles.creditText, { color: t.onSurfaceVariant }]}>
          © {tr('map.osm_contributors')}
        </Text>
      </Pressable>
    </View>
  );
}

const SCROLLS: object = { touchAction: 'pan-x pan-y' };

const styles = StyleSheet.create({
  box: { overflow: 'hidden', width: '100%' },
  tile: { position: 'absolute' },
  lines: { position: 'absolute', left: -MARGIN, top: -MARGIN },
  marker: { position: 'absolute', alignItems: 'center' },
  markerPress: { width: '100%', height: '100%' },
  bubble: {
    position: 'absolute',
    width: 'max-content' as never,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    boxShadow: '0 3px 14px rgba(0, 0, 0, 0.4)',
  },
  bubbleName: { fontSize: 13, fontWeight: '700' },
  bubbleText: { fontSize: 12 },
  zoom: { position: 'absolute', gap: 6 },
  high: { top: 10, start: 10 },
  low: { bottom: 32, end: 16 },
  zoomBtn: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  credit: {
    position: 'absolute',
    end: 0,
    bottom: 0,
    paddingHorizontal: 6,
    paddingVertical: 2,
    opacity: 0.8,
  },
  creditText: { fontSize: 11 },
  offline: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineText: {
    maxWidth: '80%',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    overflow: 'hidden',
    textAlign: 'center',
    color: '#FFFFFF',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
  },
});
