// Browser: plays the clips as one stream (web/player), with the cameras' names over the picture.
import React, {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Segment } from '@api/endpoints/timeline';
import { useLatest } from '@hooks/useLatest';
import { tr } from '@i18n/useT';
import { downloadMedia } from '@platform/media';
import { medium } from '@theme/fonts';
import { camText, type Cam } from '../moments';
import type { EngineProps } from './engineTypes';
import { Player } from './web/player';
import type { Layout } from './web/playerTypes';

/** Where each camera's corner is, in parts of the picture. */
const CORNERS: Record<Layout['cameras'], [Cam, x: number, y: number][]> = {
  standard: [
    ['front', 0, 0],
    ['right', 0.5, 0],
    ['rear', 0, 0.5],
    ['left', 0.5, 0.5],
  ],
  dashcam: [
    ['front', 0, 0],
    ['left', 0, 0.7],
    ['rear', 1 / 3, 0.7],
    ['right', 2 / 3, 0.7],
  ],
  single: [['front', 0, 0]],
};

const FILL: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  pointerEvents: 'none',
};
const HIDDEN: CSSProperties = { ...FILL, display: 'none' };
// Browsers slow down a video that can't be seen.
const BEHIND: CSSProperties = { ...FILL, opacity: 0.01 };

function Names({ cameras, ratio }: Layout) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  // The picture keeps its shape inside the box.
  const width = Math.min(box.width, box.height * ratio);
  const height = width / ratio;
  return (
    <View
      pointerEvents="none"
      onLayout={e => setBox(e.nativeEvent.layout)}
      style={StyleSheet.absoluteFill}
    >
      {CORNERS[cameras].map(([cam, x, y]) => (
        <Text
          key={cam}
          style={[
            styles.name,
            medium,
            {
              left: (box.width - width) / 2 + x * width + 12,
              top: (box.height - height) / 2 + y * height + 8,
            },
          ]}
        >
          {camText(cam).toUpperCase()}
        </Text>
      ))}
    </View>
  );
}

function Broken({ clip, codec }: { clip: Segment; codec: boolean }) {
  const url = clip.videoUrl;
  return (
    <View style={styles.broken}>
      <Text accessibilityLiveRegion="polite" style={styles.brokenText}>
        {tr(codec ? 'tlview.cantPlayHere' : 'tlview.clipError')}
      </Text>
      {url && (
        <Pressable
          accessibilityRole="button"
          onPress={() => downloadMedia(url, '')}
          style={({ pressed }) => [styles.download, pressed && styles.pressed]}
        >
          <Text style={[styles.brokenText, medium]}>
            {tr('tlview.download')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export default function Engine({
  ref,
  onEvent,
  shown,
  speed,
  skipQuiet,
  continueNext,
  prefer,
  compose,
  composable,
  muted,
  volume,
  names,
  style,
}: EngineProps) {
  const video = useRef<HTMLVideoElement>(null);
  const front = useRef<HTMLVideoElement>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const joined = useRef<HTMLCanvasElement>(null);
  const freeze = useRef<HTMLCanvasElement>(null);
  const player = useRef<Player | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [broken, setBroken] = useState<{
    clip: Segment;
    codec: boolean;
  } | null>(null);
  const tell = useLatest(onEvent);

  // The page's first commands come with the ref: the player is there by then.
  useImperativeHandle(
    ref,
    () => {
      player.current?.close();
      const p = new Player(
        {
          video: video.current!,
          front: front.current!,
          lens: lens.current!,
          joined: joined.current!,
          freeze: freeze.current!,
        },
        {
          onEvent: e => tell.current(e),
          onLayout: setLayout,
          onBroken: setBroken,
        },
      );
      player.current = p;
      return {
        setData: d => p.setData(d),
        seek: t => p.seek(t),
        play: () => p.play(),
        pause: () => p.pause(),
        beginScrub: resume => p.beginScrub(resume),
        endScrub: t => p.endScrub(t),
        follow: (t, inside) => p.follow(t, inside),
        playFrom: t => p.playFrom(t),
      };
    },
    [tell],
  );
  useEffect(
    () => () => {
      player.current?.close();
      player.current = null;
    },
    [],
  );

  useEffect(() => player.current?.setShown(shown), [shown]);
  useEffect(
    () => player.current?.setPace(speed, skipQuiet),
    [speed, skipQuiet],
  );
  useEffect(() => {
    if (player.current) player.current.continueNext = continueNext;
  }, [continueNext]);
  useEffect(
    () => player.current?.setSource(prefer, compose, composable),
    [prefer, compose, composable],
  );
  useEffect(() => player.current?.setSound(muted, volume), [muted, volume]);

  return (
    <View style={style} onPointerDown={() => onEvent({ type: 'touch' })}>
      <video ref={front} muted playsInline preload="auto" style={BEHIND} />
      <video ref={video} playsInline preload="auto" style={FILL} />
      <canvas ref={lens} style={HIDDEN} />
      <canvas ref={joined} style={HIDDEN} />
      <canvas ref={freeze} style={HIDDEN} />
      {names && layout && !broken && <Names {...layout} />}
      {broken && <Broken {...broken} />}
    </View>
  );
}

const INK = '#FFFFFF';
const styles = StyleSheet.create({
  name: {
    position: 'absolute',
    color: INK,
    fontSize: 13,
    letterSpacing: 0.4,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  broken: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
    backgroundColor: 'rgba(14, 19, 17, 0.9)',
  },
  brokenText: { color: INK, fontSize: 15, textAlign: 'center' },
  download: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  pressed: { transform: [{ scale: 0.97 }] },
});
