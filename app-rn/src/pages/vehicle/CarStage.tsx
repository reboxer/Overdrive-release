// Shared: the car behind the controls: its picture, or the 3D one.
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { tr } from '@i18n/useT';
import CarScene from '@components/car/CarScene';
import type { SceneSet, SceneState } from '@components/car/carSceneTypes';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import AuthImage from '@components/media/AuthImage';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import { AREAS } from '@api/endpoints/vehicleControl';
import { onLeft } from './stores/commands';
import {
  artId,
  loadModel,
  note,
  setThreeD,
  useModel,
} from './stores/modelStore';
import { useVehicle } from './stores/vehicleStore';
import { usePageSize } from '@components/layout/pageSize';
import Spinner from '@components/feedback/Spinner';

const RETRY_MS = 1500;
const TRIES = 4;

/** The car as a picture, drawn by the car; it may still be drawing it. */
function Picture() {
  const { height } = usePageSize();
  const selected = useModel(s => s.selected);
  const id = artId(selected);
  const look = `${id}|${selected?.color}|${selected?.interior}`;
  const [tries, setTries] = useState({ look, n: 0 });
  const n = tries.look === look ? tries.n : 0;
  useEffect(() => {
    if (n % 2 === 0) return;
    const timer = setTimeout(() => setTries({ look, n: n + 1 }), RETRY_MS);
    return () => clearTimeout(timer);
  }, [look, n]);
  // Odd: it failed and waits for the next try.
  if (n % 2 || n > TRIES * 2) return null;
  const low = height <= 560;
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          paddingTop: low ? 96 : 112,
          paddingBottom: low ? 150 : 190,
          paddingHorizontal: low ? 16 : 24,
        },
      ]}
    >
      <AuthImage
        key={look + n}
        path={`/api/models/art?id=${encodeURIComponent(id)}`}
        style={styles.picture}
        onError={() => setTries({ look, n: n + 1 })}
      />
    </View>
  );
}

function Loading() {
  const t = usePageColors();
  const said = useModel(s => s.note);
  if (!said) return null;
  return (
    <View style={styles.loading} pointerEvents="box-none">
      {!said.failed && <Spinner size={36} />}
      <Text style={[styles.text, { color: t.onSurfaceVariant }]}>
        {said.text}
      </Text>
      {said.failed && (
        <WButton
          secondary
          label={tr('common.retry')}
          onPress={() => loadModel(useModel.getState().selected?.modelId)}
        />
      )}
    </View>
  );
}

const heatColor = (level: number) => (level === 2 ? '#FF4500' : '#FF8C00');
const coolColor = (level: number) => (level >= 2 ? '#00BFFF' : '#87CEEB');

function Scene({
  still,
  surround,
  onState,
}: {
  still: boolean;
  surround: boolean;
  onState: (s: SceneState) => void;
}) {
  const t = usePageColors();
  const { shown, color } = useModel(
    useShallow(s => ({ shown: s.shown, color: s.color })),
  );
  const v = useVehicle(
    useShallow(s => ({
      rhd: s.rhd,
      heat: s.heat,
      cool: s.cool,
      unlockedDoors: s.unlockedDoors,
      windows: s.windows,
      windowOpen: s.windowOpen,
      acOn: s.acOn,
    })),
  );
  const set = useMemo<SceneSet>(() => {
    const seats: (string | null)[] = [null, null];
    [0, 1].forEach(i => {
      seats[onLeft(i, v.rhd) ? 0 : 1] = v.heat[i]
        ? heatColor(v.heat[i])
        : v.cool[i]
        ? coolColor(v.cool[i])
        : null;
    });
    return {
      model: shown && {
        file: shown.file,
        displayScale: shown.displayScale,
        paintMeshHint: shown.paintMeshHint,
      },
      color,
      background: t.body,
      doors: v.unlockedDoors,
      windows: AREAS.filter(a =>
        v.windows[a] >= 0 ? v.windows[a] > 10 : v.windowOpen[a] === true,
      ),
      ac: v.acOn,
      seats,
      still,
    };
  }, [shown, color, t.body, v, still]);
  const hear = (s: SceneState) => {
    if (s.state === 'loaded') note(null);
    if (s.state === 'progress')
      note(tr('vehicle.loading_model_pct', { pct: s.percent }));
    if (s.state === 'error') {
      if (s.why === 'engine') {
        setThreeD(false);
        showToast(tr('vehicle.engine_load_failed'), 'error');
      } else
        note(
          tr(
            s.why === 'timeout'
              ? 'vehicle.model_load_timeout'
              : 'vehicle.model_load_failed',
          ),
          true,
        );
    }
    onState(s);
  };
  return <CarScene set={set} surround={surround} onState={hear} />;
}

export default function CarStage(props: React.ComponentProps<typeof Scene>) {
  const threeD = useModel(s => s.threeD);
  if (!threeD) return <Picture />;
  return (
    <>
      <Scene {...props} />
      <Loading />
    </>
  );
}

const styles = StyleSheet.create({
  // Never larger than it was drawn.
  picture: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
  loading: {
    position: 'absolute',
    top: '30%',
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: 10,
  },
  text: {
    maxWidth: 280,
    textAlign: 'center',
    lineHeight: 22,
    fontSize: sizes.fs.label,
  },
});
