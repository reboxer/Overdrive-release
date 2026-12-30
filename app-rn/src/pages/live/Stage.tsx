// Shared: the picture, what stands in for it, and the controls over it.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { VIEW } from '@api/endpoints/streaming';
import { tr } from '@i18n/useT';
import LiveStream from '@components/media/LiveStream';
import { sizes } from '@theme/sizes';
import LineIcon from '@components/icons/LineIcon';
import { usePageColors } from '@theme/colors';
import Extras from './Extras';
import Heatmap from './Heatmap';
import { onFail, onFrame, onLost, useLiveSession } from './liveSession';
import { GLASS } from '@theme/glass';
import QualityMenu from './QualityMenu';
import Animated from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';
import Loop from '@components/motion/Loop';
import { LOADER_OUT, STATUS_DOT, STATUS_WAIT } from '@components/motion/motion';
import Spinner from '@components/feedback/Spinner';
import {
  TriangleExclamationPointIcon,
  VideoIcon,
} from '@components/icons/lucide';
import PrivateCover from '@components/privacy/PrivateCover';
const NAMES: Record<number, string> = {
  [VIEW.all]: 'pip.title_all_cameras',
  [VIEW.front]: 'pip.title_front_camera',
  [VIEW.right]: 'pip.title_right_camera',
  [VIEW.rear]: 'pip.title_rear_camera',
  [VIEW.left]: 'pip.title_left_camera',
  [VIEW.dvr]: 'pip.title_oem_dashcam',
  [VIEW.allAndDvr]: 'stream.view_name_9',
};

function Cover() {
  const t = usePageColors();
  const { phase, message } = useLiveSession(
    useShallow(s => ({
      phase: s.phase,
      message: s.message,
    })),
  );
  if (phase === 'live') return null;
  const error = phase === 'error';
  const hint = tr('stream.idle_hint');
  const text =
    phase === 'idle' ? hint : message ?? (error ? '' : tr('pip.connecting'));
  return (
    <Animated.View
      exiting={LOADER_OUT}
      style={[styles.cover, { backgroundColor: t.body }]}
    >
      {phase === 'busy' ? (
        <Spinner size={30} style={styles.spinner} />
      ) : (
        <View
          style={[
            styles.icon,
            { backgroundColor: error ? t.badSoft : t.wellStrong },
          ]}
        >
          <LineIcon
            icon={error ? TriangleExclamationPointIcon : VideoIcon}
            size={32}
            color={error ? t.bad : t.onSurfaceVariant}
            strokeWidth={error ? 1.8 : 1.5}
          />
        </View>
      )}
      <Text
        accessibilityLiveRegion="polite"
        style={[
          styles.text,
          {
            color: error ? t.onSurface : t.onSurfaceVariant,
            fontSize: sizes.fs.body,
          },
        ]}
      >
        {text}
      </Text>
      {error && (
        <Text
          style={[
            styles.hint,
            { color: t.onSurfaceVariant, fontSize: sizes.fs.caption },
          ]}
        >
          {hint}
        </Text>
      )}
    </Animated.View>
  );
}

function StatusDot() {
  const t = usePageColors();
  const { link, error } = useLiveSession(
    useShallow(s => ({
      link: s.link,
      error: s.phase === 'error',
    })),
  );
  const [color, label] =
    link === 'live'
      ? [t.online, 'liveview.live']
      : link === 'connecting'
      ? [t.warning, 'pip.connecting']
      : error
      ? [t.bad, 'stream.disconnected']
      : [t.outline, 'pip.select_camera'];
  return (
    <Loop
      // A new state starts its own pulse.
      key={link}
      accessible
      accessibilityLabel={tr(label)}
      motion={
        link === 'live'
          ? STATUS_DOT
          : link === 'connecting'
          ? STATUS_WAIT
          : undefined
      }
      style={[styles.dot, { backgroundColor: color }]}
    />
  );
}

export default function Stage({ small }: { small: boolean }) {
  const { player, round, aspect, shown } = useLiveSession(
    useShallow(s => ({
      player: s.player,
      round: s.round,
      aspect: s.aspect,
      shown: s.pending ?? s.view,
    })),
  );
  const [room, setRoom] = useState({ width: 0, height: 0 });
  // The part of the stage the picture covers.
  const width = Math.min(room.width, room.height * aspect);
  const height = width / aspect;
  return (
    <View style={styles.stage} onLayout={e => setRoom(e.nativeEvent.layout)}>
      {player !== null && (
        <LiveStream
          key={player}
          round={round}
          onFrame={onFrame}
          onLost={onLost}
          onFail={onFail}
        />
      )}
      <PrivateCover />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (room.width - width) / 2,
          top: (room.height - height) / 2,
          width,
          height,
        }}
      >
        <Heatmap />
      </View>
      <Cover />
      {shown !== null && (
        <View pointerEvents="none" style={styles.nameBox}>
          <Text style={[styles.name, { fontSize: sizes.fs.label }]}>
            {tr(NAMES[shown])}
          </Text>
        </View>
      )}
      <View style={[styles.bar, small && styles.barSmall]}>
        <StatusDot />
        <View style={[styles.controls, small && styles.controlsSmall]}>
          <QualityMenu small={small} />
          <Extras small={small} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, overflow: 'hidden', backgroundColor: '#000000' },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  spinner: { marginBottom: 14 },
  icon: {
    width: 64,
    height: 64,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  text: { fontWeight: '500', textAlign: 'center' },
  hint: { marginTop: 6, textAlign: 'center' },
  nameBox: {
    position: 'absolute',
    top: 70,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  name: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 999,
    overflow: 'hidden',
    fontWeight: '600',
    color: GLASS.text,
    borderColor: GLASS.border,
    backgroundColor: GLASS.pill,
  },
  bar: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  barSmall: { padding: 12 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    boxShadow: '0 0 0 3px rgba(0, 0, 0, 0.5)',
  },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  controlsSmall: { gap: 6 },
});
