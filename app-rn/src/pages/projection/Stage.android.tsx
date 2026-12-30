// Car: the live picture of the cluster with its status pill; dragging and taps go to the cluster.
import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Spinner from '@components/feedback/Spinner';
import { tr } from '@i18n/useT';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { useUpright } from '@components/layout/pageSize';
import Icon from '@components/icons/Icon';
import {
  ClusterMirrorView,
  Commands,
  type MirrorRef,
} from './ClusterMirrorView';
import {
  cluster,
  isHosted,
  MIRROR,
  useCluster,
  type ClusterState,
} from './clusterSession';
import { ms } from '@components/motion/motion';

const HOLD_MS = 4000;
const FADE_MS = 300;

type Dot = 'online' | 'starting' | 'offline' | 'neutral';

function pill(s: ClusterState): { text: string; dot: Dot } {
  const say = (name: string, dot: Dot) => ({
    text: tr(`projection.status_${name}`),
    dot,
  });
  if (s.mirror === MIRROR.ACTIVE)
    return say(s.adjusting ? 'adjust' : 'live', 'online');
  const { UNSUPPORTED, SERVICE_DOWN } = MIRROR;
  if (s.adjusting) return say('adjust', 'starting');
  if (s.mirror === UNSUPPORTED || s.mirror === SERVICE_DOWN)
    return say(s.casting ? 'mirror_unavailable' : 'idle', 'offline');
  return s.casting ? say('connecting', 'starting') : say('idle', 'neutral');
}

export default function Stage({
  width,
  active,
  mirror,
}: {
  width: number;
  /** The page is in front. */
  active: boolean;
  mirror: React.RefObject<MirrorRef | null>;
}) {
  const t = useTheme();
  const s = useCluster();
  const { text, dot } = pill(s);
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const view = {
      check: () => mirror.current && Commands.check(mirror.current),
      restart: () => mirror.current && Commands.restart(mirror.current),
    };
    cluster.mirrorView = view;
    return () => {
      if (cluster.mirrorView === view) cluster.mirrorView = null;
    };
  }, [mirror]);

  // The pill comes back with every change; over a live picture it fades again.
  const fades = s.casting && s.mirror === MIRROR.ACTIVE && !s.adjusting;
  useEffect(() => {
    opacity.setValue(1);
    if (!fades) return;
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: ms(FADE_MS),
      delay: HOLD_MS,
      useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [fades, text, dot, opacity]);

  const waiting =
    s.busy ||
    s.castInFlight ||
    (s.casting &&
      (s.mirror === MIRROR.STOPPED || s.mirror === MIRROR.NO_PROJECTION));
  const hosted = isHosted(s);
  const nothing = !s.casting && !s.castInFlight;
  const low = useUpright() && nothing;
  const dots: Record<Dot, string> = {
    online: t.statusSuccess,
    starting: t.statusWarning,
    offline: t.error,
    neutral: t.outline,
  };
  return (
    <View
      style={[
        styles.stage,
        {
          width,
          height: low ? 180 : Math.round((width * s.panel[1]) / s.panel[0]),
          backgroundColor: t.surfaceContainerHighest,
        },
      ]}
    >
      <ClusterMirrorView
        ref={mirror}
        style={StyleSheet.absoluteFill}
        active={active}
        casting={s.casting}
        hosted={hosted}
        scaleMode={s.scaleMode}
        touchMode={
          // The full map's window is fixed, but it takes touches.
          s.adjusting && !hosted
            ? 'adjust'
            : s.mirror === MIRROR.ACTIVE
            ? 'control'
            : 'idle'
        }
        aspectLocked={s.aspectLocked}
        panel={s.panel}
        box={s.box}
        onMirror={e => cluster.mirrorChanged(e.nativeEvent.state)}
        onWindow={({ nativeEvent: w }) =>
          cluster.dragged([w.l, w.t, w.r, w.b], w.commit)
        }
        onTouch={({ nativeEvent: { type, sx, sy, sx2, sy2, ms } }) =>
          cluster.touch(
            type === 'swipe'
              ? { type, sx, sy, sx2: sx2!, sy2: sy2!, ms: ms! }
              : { type, sx, sy },
          )
        }
        onKeyRefused={() =>
          showToast(tr('projection.cluster_control_unavailable'), 'warn')
        }
      />
      {nothing && (
        <View pointerEvents="none" style={[styles.empty, low && styles.line]}>
          <Icon
            name="projection"
            size={low ? 32 : 48}
            color={t.onSurfaceVariant}
          />
          <Text
            style={[
              m3.bodyMedium,
              styles.centred,
              { color: t.onSurfaceVariant },
            ]}
          >
            {tr('projection.status_none')}
          </Text>
        </View>
      )}
      {waiting && (
        <View pointerEvents="none" style={styles.empty}>
          <Spinner instant size="large" />
        </View>
      )}
      {(s.casting || dot !== 'neutral') && (
        <Animated.View pointerEvents="none" style={[styles.pill, { opacity }]}>
          <View style={[styles.dot, { backgroundColor: dots[dot] }]} />
          <Text
            accessibilityLiveRegion="polite"
            numberOfLines={2}
            style={[m3.labelMedium, styles.pillText]}
          >
            {text}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { borderRadius: 8, overflow: 'hidden' },
  empty: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  line: { flexDirection: 'row' },
  centred: { textAlign: 'center' },
  pill: {
    position: 'absolute',
    top: 12,
    start: 12,
    maxWidth: '80%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { flexShrink: 1, color: '#FFFFFF' },
});
