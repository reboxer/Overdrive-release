// Car: Camera mapping (MainActivity.showCameraMappingDialog): how the camera is read, which camera is which, and
// which part of the 360 picture shows what.
import React, { useImperativeHandle } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cameraMappingApi } from '@api/endpoints/cameraMapping';
import { within } from '@api/within';
import { tr } from '@i18n/useT';
import { cameraMappingNative } from '@platform/cameraMappingNative';
import { onIgnition } from '@platform/ignition';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { openDialog } from '@components/dialog/dialog';
import Icon from '@components/icons/Icon';
import { ManualIds, PairCard, useCameraIds } from './CameraIds';
import { DiLink4Card, ModeCards, RecordingCards } from './ModeCards';
import { readMapping, type Mapping } from './model';
import Roles from './Roles';
import { saveFailed } from './save';

const READ_MS = 7000;

/** What the guide does with the dialog while it walks through it. */
export interface GuidedMapping {
  closed: Promise<unknown>;
  close: () => void;
  /** Saves both camera numbers. */
  save: () => Promise<boolean>;
  /** Unfolds the camera numbers. */
  showIds: () => void;
}
type Controls = Pick<GuidedMapping, 'save' | 'showIds'>;

function CameraMapping({
  m,
  controls,
}: {
  m: Mapping;
  controls: React.RefObject<Controls | null>;
}) {
  const t = useTheme();
  const ids = useCameraIds(m);
  useImperativeHandle(controls, () => ({
    save: ids.saveBoth,
    showIds: () => ids.setOpen(true),
  }));
  return (
    <View style={[styles.page, { backgroundColor: t.surfaceContainerHigh }]}>
      <View style={styles.header}>
        <Icon name="camera_select" size={40} color={t.primary} />
        <View style={styles.flex}>
          <Text style={[m3.headlineSmall, { color: t.onSurface }]}>
            {tr('diagnostics.camera_mapping_title')}
          </Text>
          <Text
            style={[
              m3.bodySmall,
              styles.summary,
              { color: t.onSurfaceVariant },
            ]}
          >
            {m.summary}
          </Text>
        </View>
      </View>
      <PairCard m={m} ids={ids} />
      <ModeCards m={m} />
      <DiLink4Card m={m} />
      <RecordingCards m={m} />
      <ManualIds m={m} ids={ids} />
      <Roles m={m} />
    </View>
  );
}

let open = false;

/**
 * Resolves when it is closed. Reading it can take a few seconds: more taps meanwhile don't open it again.
 * guide: gets the open dialog.
 */
export async function openCameraMapping(
  guide?: (dialog: GuidedMapping) => void,
) {
  if (open) return;
  open = true;
  try {
    const [config, app] = await Promise.all([
      within(READ_MS, cameraMappingApi.config),
      cameraMappingNative.settings(),
    ]);
    const controls = React.createRef<Controls>();
    const dialog = openDialog({
      content: (
        <CameraMapping m={readMapping(config, app)} controls={controls} />
      ),
      wide: true,
      bleed: true,
      actions: [{ id: 'close', label: tr('common.dialog_close') }],
    });
    // The live preview must not stay on the screen when somebody drives off.
    const stopWatching = onIgnition(dialog.close);
    guide?.({
      ...dialog,
      save: async () => !!(await controls.current?.save()),
      showIds: () => controls.current?.showIds(),
    });
    await dialog.closed;
    stopWatching();
  } catch {
    saveFailed();
  } finally {
    open = false;
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { padding: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  summary: { marginTop: 2 },
});
