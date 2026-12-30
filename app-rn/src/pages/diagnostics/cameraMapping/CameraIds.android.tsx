// Car: which camera is the 360 one and which the forward dashcam: the pair side by side with a swap, and the
// pickers behind "Manual camera IDs".
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { cameraMappingApi } from '@api/endpoints/cameraMapping';
import { tr } from '@i18n/useT';
import { cameraMappingNative } from '@platform/cameraMappingNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import Icon from '@components/icons/Icon';
import { GAP, RADIUS } from '../layout';
import {
  AUTO,
  CAMERA_IDS,
  dashcamFor,
  isCameraId,
  previewPath,
  type Mapping,
} from './model';
import { EndAction, Note, Panel, Radios, SwitchNote } from './parts';
import { saveChange, saveFailed } from './save';
import { useSnapshot } from './usePictures';
import Overline from '@components/feedback/Overline';

const currentCamera = (id: number) =>
  tr('diagnostics.camera_mapping_current_format', {
    camera: tr('diagnostics.camera_value_camera_n', { n: id }),
  });

function currentDashcam(chosen: number, resolved: number, panoId: number) {
  if (chosen >= 0) return currentCamera(chosen);
  return resolved >= 0
    ? tr('diagnostics.camera_oem_dashcam_auto_resolved', {
        camera: resolved,
        pano: panoId,
      })
    : tr('diagnostics.camera_oem_dashcam_auto_unavailable', { n: panoId });
}

const options = (named: string[]) => [
  { value: AUTO, label: tr('diagnostics.camera_option_auto') },
  ...CAMERA_IDS.map(id => ({
    value: id,
    label: tr(named[id] ?? `diagnostics.camera_option_${id}`),
  })),
];

/** The two choices, and saving them. The camera service isn't restarted; the 360 one counts from its next start. */
export function useCameraIds(m: Mapping) {
  const [pano, setPano] = useState(m.manualPanoId);
  const [dashcam, setDashcam] = useState(
    m.app.dashcamManual ? m.app.dashcamId : AUTO,
  );
  const [probe, setProbe] = useState(m.app.concurrentProbe);
  const [panoNow, setPanoNow] = useState(
    m.manualPanoId >= 0
      ? currentCamera(m.manualPanoId)
      : tr('diagnostics.camera_current_auto'),
  );
  const [dashcamNow, setDashcamNow] = useState(
    m.app.dashcamManual && m.app.dashcamId < 0
      ? tr('diagnostics.camera_current_auto')
      : currentDashcam(dashcam, m.app.resolvedDashcamId, m.panoId),
  );
  const [busy, setBusy] = useState(false);
  // Open from the start where something was chosen by hand.
  const [open, setOpen] = useState(m.manualPano || m.app.dashcamManual);

  const savePano = async (id: number) => {
    const ok = await saveChange(
      id >= 0 ? { manualCameraId: id } : { clearManualCameraId: true },
    );
    if (ok)
      setPanoNow(
        id >= 0 ? currentCamera(id) : tr('diagnostics.camera_current_auto'),
      );
    return ok;
  };
  const saveDashcam = async (id: number) => {
    try {
      const resolved = await cameraMappingNative.saveDashcam(id, probe);
      // Saved either way: without this it counts from the recorder's next start.
      cameraMappingApi.restartDashcam().catch(() => undefined);
      setDashcamNow(currentDashcam(id, resolved, m.panoId));
      showToast(tr('diagnostics.camera_mapping_saved'), 'success');
      return true;
    } catch {
      saveFailed();
      return false;
    }
  };
  const locked = async (save: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await save();
    setBusy(false);
    return ok;
  };

  // What the choices come down to.
  const panoId = pano >= 0 ? pano : m.panoId;
  const dashcamId = dashcamFor(dashcam, panoId);
  return {
    pano,
    setPano,
    dashcam,
    setDashcam,
    probe,
    setProbe,
    panoNow,
    dashcamNow,
    busy,
    open,
    setOpen,
    panoId,
    dashcamId,
    savePano: () => locked(() => savePano(pano)),
    saveDashcam: () => locked(() => saveDashcam(dashcam)),
    /** The other ways of reading the camera have no numbers to save. */
    saveBoth: async () =>
      !m.legacy ||
      locked(async () => (await savePano(pano)) && saveDashcam(dashcam)),
    canSwap:
      m.legacy &&
      isCameraId(panoId) &&
      isCameraId(dashcamId) &&
      panoId !== dashcamId,
    swap: () => {
      setPano(dashcamId);
      setDashcam(panoId);
      // Not the second when the first failed: both would be the same camera.
      return locked(
        async () => (await savePano(dashcamId)) && saveDashcam(panoId),
      );
    },
  };
}

type Ids = ReturnType<typeof useCameraIds>;

function Slot({
  label,
  chosen,
  cameraId,
  m,
}: {
  label: string;
  chosen: number;
  cameraId: number;
  m: Mapping;
}) {
  const t = useTheme();
  const picture = useSnapshot(
    previewPath(
      m.candidates.find(c => c.kind === 'direct' && c.cameraId === cameraId),
    ),
  );
  const value =
    chosen >= 0
      ? tr('diagnostics.camera_pair_value_manual', { n: cameraId })
      : cameraId >= 0
      ? tr('diagnostics.camera_pair_value_auto', { n: cameraId })
      : tr('diagnostics.camera_option_auto');
  return (
    <View style={styles.flex}>
      <View style={[styles.thumb, { backgroundColor: t.surfaceContainerHigh }]}>
        {picture ? (
          <Image
            source={{ uri: picture }}
            accessibilityLabel={tr(label)}
            resizeMode="cover"
            style={styles.picture}
          />
        ) : (
          <View style={styles.faint}>
            <Icon name="camera_select" size={36} color={t.onSurfaceVariant} />
          </View>
        )}
      </View>
      <Text style={[m3.labelLarge, styles.slot, { color: t.onSurface }]}>
        {tr(label)}
      </Text>
      <Note text={value} gap={1} />
    </View>
  );
}

export function PairCard({ m, ids }: { m: Mapping; ids: Ids }) {
  const t = useTheme();
  const off = !ids.canSwap || ids.busy;
  return (
    <Panel title="diagnostics.camera_pair_title" spot="cameraMapping.pair">
      <View style={styles.pair}>
        <Slot
          label="diagnostics.camera_pair_pano_label"
          chosen={ids.pano}
          cameraId={ids.panoId}
          m={m}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr('diagnostics.cd_camera_pair_swap')}
          accessibilityState={{ disabled: off }}
          disabled={off}
          onPress={ids.swap}
          android_ripple={t.ripple}
          style={[
            styles.swap,
            { backgroundColor: t.secondaryContainer },
            off && styles.off,
          ]}
        >
          <Icon name="swap_horiz" size={18} color={t.onSecondaryContainer} />
          <Text style={[m3.labelLarge, { color: t.onSecondaryContainer }]}>
            {tr('diagnostics.camera_pair_swap')}
          </Text>
        </Pressable>
        <Slot
          label="diagnostics.camera_pair_dashcam_label"
          chosen={ids.dashcam}
          cameraId={ids.dashcamId}
          m={m}
        />
      </View>
      <Note text={tr('diagnostics.camera_pair_hint')} gap={10} />
    </Panel>
  );
}

/** Saved as soon as it is flipped; it counts from the camera's next start. */
function EncoderLane({ m }: { m: Mapping }) {
  const [on, setOn] = useState(m.app.encoderLane);
  const [busy, setBusy] = useState(false);
  const flip = async (to: boolean) => {
    setOn(to);
    setBusy(true);
    const ok = await cameraMappingNative.saveEncoderLane(to).catch(() => false);
    setBusy(false);
    if (ok) return showToast(tr('diagnostics.camera_mapping_saved'), 'success');
    setOn(!to);
    saveFailed();
  };
  return (
    <SwitchNote
      label="diagnostics.camera_decoupled_lane_label"
      about="diagnostics.camera_decoupled_lane_subtitle"
      value={on}
      onChange={flip}
      disabled={busy || m.mode !== 'default'}
    />
  );
}

export function ManualIds({ m, ids }: { m: Mapping; ids: Ids }) {
  const t = useTheme();
  const { open, setOpen } = ids;
  const off = !m.legacy;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open, disabled: off }}
        disabled={off}
        onPress={() => setOpen(!open)}
        android_ripple={t.ripple}
        style={styles.toggle}
      >
        <View style={styles.flex}>
          <Overline text={tr('diagnostics.camera_advanced_ids_toggle')} />
        </View>
        <View style={open && styles.turned}>
          <Icon name="expand" size={20} color={t.onSurfaceVariant} />
        </View>
      </Pressable>
      {open && (
        <>
          <Panel
            title="diagnostics.camera_ids_pano_title"
            current={ids.panoNow}
            about="diagnostics.camera_ids_pano_caption"
            spot="cameraMapping.panoId"
          >
            <Radios
              options={options([])}
              value={ids.pano}
              onChange={ids.setPano}
              disabled={off}
            />
            <EndAction
              label="diagnostics.camera_mapping_save"
              onPress={ids.savePano}
              disabled={off || ids.busy}
            />
            <Note text={tr('diagnostics.camera_selection_hint')} />
          </Panel>
          <Panel
            title="diagnostics.camera_ids_oem_title"
            current={ids.dashcamNow}
            about="diagnostics.camera_ids_oem_caption"
            spot="cameraMapping.dashcamId"
          >
            <Radios
              options={options([
                'diagnostics.camera_oem_option_0',
                'diagnostics.camera_oem_option_1',
              ])}
              value={ids.dashcam}
              onChange={ids.setDashcam}
              disabled={off}
            />
            <SwitchNote
              label="diagnostics.camera_concurrent_probe_label"
              about="diagnostics.camera_concurrent_probe_subtitle"
              value={ids.probe}
              onChange={ids.setProbe}
              disabled={off}
            />
            <EncoderLane m={m} />
            <EndAction
              label="diagnostics.camera_oem_dashcam_save"
              onPress={ids.saveDashcam}
              disabled={off || ids.busy}
            />
            <Note text={tr('diagnostics.camera_oem_dashcam_hint')} />
          </Panel>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  off: { opacity: 0.38 },
  pair: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  thumb: {
    height: 110,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  picture: { width: '100%', height: '100%' },
  faint: { opacity: 0.5 },
  slot: { marginTop: 6 },
  swap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    marginHorizontal: 10,
    paddingStart: 16,
    paddingEnd: 24,
    borderRadius: 20,
    overflow: 'hidden',
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    marginTop: GAP,
    paddingHorizontal: 4,
  },
  turned: { transform: [{ rotate: '180deg' }] },
});
