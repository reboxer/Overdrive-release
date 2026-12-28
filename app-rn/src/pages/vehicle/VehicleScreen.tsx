// Shared: vehicle control: the car, its tyres, and everything that can be told to it (vehicle-control.html).
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  useIsFocused,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import { useOnMount } from '@hooks/useOnMount';
import { tr } from '@i18n/useT';
import type { SceneState } from '@components/car/carSceneTypes';
import { showToast } from '@platform/toast';
import { useToastLift } from './useToastLift';
import { useRead } from '@hooks/useRead';
import { loadSettings } from '@features/automations/automationsStore';
import SignInCard from '@auth/SignInCard';
import { signedIn, useSignInGate } from '@auth/signInGate';
import CarStage from './CarStage';
import Dock from './Dock';
import {
  loadModel,
  readSelected,
  setThreeD,
  useModel,
} from './stores/modelStore';
import { setNavigate } from './stores/navigate';
import StatusBar from './StatusBar';
import { closeSurround, openSurround } from './stores/surround';
import TyreStrip from './TyreStrip';
import { readCloud, readCloudLock, readState } from './stores/vehicleStore';
import { usePageWidth } from '@components/layout/pageSize';

const STATE_MS = 3000;
const CLOUD_MS = 30000;
const readAccount = () => Promise.all([readCloud(), readCloudLock()]);

/** A link may open a tab: schedule (in Climate), climate, charging; appearance shows the 3D car. */
function useLink(open: (tab: string) => void) {
  const params = useRoute().params as { tab?: string } | undefined;
  const page = (globalThis as { location?: { hash?: string } }).location;
  const tab = params?.tab ?? page?.hash?.replace(/^#/, '');
  useEffect(() => {
    if (tab === 'appearance') setThreeD(true);
    else if (tab) open(tab === 'schedule' ? 'climate' : tab);
  }, [tab, params, open]);
  return tab === 'schedule';
}

function Page({ header }: { header?: React.ReactNode }) {
  const focused = useIsFocused();
  const navigation = useNavigation();
  const width = usePageWidth();
  const threeD = useModel(s => s.threeD);
  const [tab, setTab] = useState<string | null>(null);
  const [surround, setSurround] = useState<string | null>(null);
  const toEnd = useLink(setTab);
  const liftToasts = useToastLift();
  useRead(['vehicle', 'state'], readState, { every: STATE_MS });
  useRead(['vehicle', 'account'], readAccount, { every: CLOUD_MS });

  useEffect(() => {
    setNavigate(route => navigation.navigate(route as never));
  }, [navigation]);
  useOnMount(() => {
    // The mark on Safety needs them before it is opened.
    loadSettings();
    if (useModel.getState().threeD) loadModel();
    else readSelected();
  });

  if (surround && (!focused || !threeD)) setSurround(null);
  useEffect(() => (surround ? closeSurround : undefined), [surround]);
  const leave = () => setSurround(null);
  const hear = (s: SceneState) => {
    if (s.state === 'error') return leave();
    if (s.state !== 'surround') return;
    const say = (key: string, kind: 'info' | 'success' | 'error') =>
      showToast(tr(`vehicle.${key}`, { message: s.message ?? '' }), kind);
    if (s.is === 'active') return say('surround_view_active', 'info');
    if (s.is === 'connected') return say('stream_3d_connected', 'success');
    if (s.is === 'silent') say('no_camera_stream', 'error');
    if (s.is === 'unsupported') say('requires_webcodecs', 'error');
    if (s.is === 'failed') say('view_3d_failed', 'error');
    if (s.is === 'off') say('view_3d_off', 'info');
    leave();
  };

  const narrow = width <= 768;
  return (
    <View style={styles.page}>
      {header}
      <View style={styles.page}>
        <CarStage still={!focused} surround={surround} onState={hear} />
        <StatusBar
          narrow={narrow}
          surround={!!surround}
          onSurround={async () =>
            setSurround(surround ? null : await openSurround())
          }
        />
        <View
          pointerEvents="box-none"
          onLayout={liftToasts}
          style={[styles.bottom, narrow && styles.edge]}
        >
          {!surround && <TyreStrip />}
          <Dock open={tab} toEnd={toEnd} onOpen={setTab} />
        </View>
      </View>
    </View>
  );
}

export default function VehicleScreen({
  header,
}: {
  header?: React.ReactNode;
}) {
  const signIn = useSignInGate(s => s.needed);
  if (!signIn) return <Page header={header} />;
  return (
    <ScrollView>
      {header}
      <SignInCard onSignedIn={signedIn} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  bottom: { position: 'absolute', left: '3%', right: '3%', bottom: 12 },
  edge: { left: 8, right: 8, bottom: 0 },
});
