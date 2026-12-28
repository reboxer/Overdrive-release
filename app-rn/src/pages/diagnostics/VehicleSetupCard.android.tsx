// Car: what the head unit looks like beside what is configured (VehicleSetupCard); a tap shows the full report.
import React, { useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { readAgain } from '@api/queries';
import { useRead } from '@hooks/useRead';
import { copyText } from '@platform/clipboard';
import {
  diagnosticsNative,
  type VehicleSetup,
} from '@platform/diagnosticsNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { medium } from '@theme/fonts';
import { m3 } from '@theme/m3type';
import { showDialog } from '@components/dialog/dialog';
import Icon from '@components/icons/Icon';
import { vehicleArt } from '@lib/dashboardModel';
import { StatusDot } from './HealthTiles';
import { GAP, RADIUS } from './layout';
import { openVehicleSetup } from './vehicleSetup';
import {
  configuredLine,
  detectedLine,
  report,
  statusLook,
} from './vehicleSetupText';

const RETRY_MS = 3000;
const MAX_RETRY_MS = 30000;
const MAX_RETRIES = 6;
const SETUP = ['vehicleSetup'];

/** Read on every visit and when the camera service changes state; again while a started service does not answer yet. */
function useVehicleSetup(cameraService: string | null | undefined) {
  const { data } = useRead<VehicleSetup>(
    [...SETUP, cameraService],
    async () => {
      const s = await diagnosticsNative.vehicleSetup();
      if (!s) throw new Error('no answer');
      return s;
    },
    {
      off: cameraService === undefined,
      keep: true,
      every: (s, { reads }) =>
        s?.runningCameraMode === null &&
        cameraService === 'RUNNING' &&
        reads <= MAX_RETRIES
          ? Math.min(RETRY_MS * 2 ** (reads - 1), MAX_RETRY_MS)
          : false,
    },
  );
  return data;
}

function Report({ text }: { text: string }) {
  const t = useTheme();
  return (
    <Text selectable style={[styles.report, { color: t.onSurface }]}>
      {text}
    </Text>
  );
}

export default function VehicleSetupCard({
  cameraService,
}: {
  /** The camera service's state; undefined until it is known. */
  cameraService: string | null | undefined;
}) {
  const t = useTheme();
  const setup = useVehicleSetup(cameraService);
  const open = useRef(false);
  const status = setup && statusLook(setup);
  const art = setup?.modelId ?? setup?.modelHint;

  const showDetails = async () => {
    if (!setup || open.current) return;
    open.current = true;
    const text = report(setup);
    const pressed = await showDialog({
      title: tr('diagnostics.vehicle_setup_details_title'),
      wide: true,
      content: <Report text={text} />,
      actions: [
        { id: 'run', label: tr('diagnostics.vehicle_setup_run'), start: true },
        { id: 'close', label: tr('common.dialog_close') },
        {
          id: 'copy',
          label: tr('diagnostics.vehicle_setup_copy'),
          primary: true,
        },
      ],
    });
    open.current = false;
    if (pressed === 'run') {
      await openVehicleSetup();
      readAgain(SETUP);
    }
    if (pressed === 'copy' && (await copyText(text)))
      showToast(tr('diagnostics.vehicle_setup_copied'), 'success');
  };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={showDetails}
      android_ripple={{ color: t.outlineVariant }}
      style={[styles.card, { backgroundColor: t.surfaceContainerHigh }]}
    >
      <View style={styles.flex}>
        <View style={styles.head}>
          <Icon name="directions_car" color={t.onSurfaceVariant} />
          <Text style={[styles.title, { color: t.onSurface }]}>
            {tr('diagnostics.vehicle_setup_title')}
          </Text>
          <StatusDot dot={status?.dot ?? 'neutral'} />
        </View>
        <Text style={[m3.bodyMedium, styles.detected, { color: t.onSurface }]}>
          {setup
            ? detectedLine(setup)
            : tr('diagnostics.vehicle_setup_checking')}
        </Text>
        {setup && (
          <Text
            style={[m3.bodyMedium, styles.line, { color: t.onSurfaceVariant }]}
          >
            {configuredLine(setup)}
          </Text>
        )}
        {!!status?.text && (
          <Text
            style={[m3.bodySmall, styles.line, { color: t.onSurfaceVariant }]}
          >
            {status.text}
          </Text>
        )}
      </View>
      {art && (
        <Image
          source={{ uri: vehicleArt({ modelId: art }) }}
          resizeMode="contain"
          style={styles.art}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: GAP,
    padding: 20,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
    ...medium,
  },
  detected: { marginTop: 10 },
  line: { marginTop: 2 },
  art: { width: 120, height: 68 },
  report: { fontFamily: 'monospace', fontSize: 14, lineHeight: 19 },
});
