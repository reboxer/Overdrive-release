// Car: how the camera is read (the mode, and the order of the views where the mode has one), DiLink 4's options,
// and the recording switches. All of them restart the camera service.
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { CameraChange, CameraMode } from '@api/endpoints/cameraMapping';
import { tr } from '@i18n/useT';
import { cameraMappingNative } from '@platform/cameraMappingNative';
import { showToast } from '@platform/toast';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import { useDialogControl } from '@components/dialog/DialogHost';
import M3SwitchRow from '@components/forms/M3SwitchRow';
import type { Mapping } from './model';
import { EndAction, Note, Panel, Radios, SwitchNote } from './parts';
import { restartCamera, saveChange, saveFailed } from './save';

/** Saves, then closes the dialog while the camera service restarts; busy until then. */
function useSaveAndRestart() {
  const { close } = useDialogControl();
  const [busy, setBusy] = useState(false);
  const run = async (save: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await save();
    setBusy(false);
    if (ok) {
      restartCamera();
      close(null);
    }
    return ok;
  };
  return { busy, run };
}

function Choice<T extends string>({
  options,
  saved,
  unchanged,
  hint,
  change,
  ...panel
}: {
  title: string;
  current: string;
  about: string;
  options: [value: T, label: string][];
  saved: T;
  /** Said when the choice is the saved one already. */
  unchanged: string;
  hint: string;
  change: (value: T) => CameraChange;
}) {
  const { busy, run } = useSaveAndRestart();
  // An order set some other way matches none of the options.
  const known = options.some(([v]) => v === saved);
  const [value, setValue] = useState<T | null>(known ? saved : null);
  const apply = () => {
    if (value === saved) showToast(tr(unchanged), 'info');
    else run(() => saveChange(change(value!)));
  };
  return (
    <Panel {...panel}>
      <Radios
        options={options.map(([v, label]) => ({
          value: v,
          label: tr(label),
        }))}
        value={value}
        onChange={setValue}
      />
      <EndAction
        label="diagnostics.camera_mode_save"
        onPress={apply}
        disabled={busy || value === null}
      />
      <Note text={tr(hint)} />
    </Panel>
  );
}

const MODES: [CameraMode, string][] = [
  ['default', 'diagnostics.camera_mode_option_default'],
  ['dilink4', 'diagnostics.camera_mode_option_dilink4'],
  ['dilink5', 'diagnostics.camera_mode_option_dilink5'],
  ['camera2', 'diagnostics.camera_mode_option_camera2'],
  ['surfacetexture', 'diagnostics.camera_mode_option_surfacetexture'],
];
const DILINK5_ORDERS: [string, string][] = [
  ['', 'diagnostics.camera_dilink5_mapping_auto'],
  ['0,1,2,3', 'diagnostics.camera_dilink5_mapping_standard'],
  ['2,3,0,1', 'diagnostics.camera_dilink5_mapping_opposite'],
  ['8,9,5,4', 'diagnostics.camera_dilink5_mapping_shark'],
];
const CAMERA2_ORDERS: [string, string][] = [
  ['', 'diagnostics.camera2_order_auto'],
  ['F;R;L;B', 'diagnostics.camera2_order_standard'],
  ['B;L;R;F', 'diagnostics.camera2_order_opposite'],
];

const currentOrder = (prefix: string, order: string) =>
  order
    ? tr(`diagnostics.${prefix}_current_format`, { camera: order })
    : tr(`diagnostics.${prefix}_current_auto`);

export function ModeCards({ m }: { m: Mapping }) {
  return (
    <>
      <Choice
        title="diagnostics.camera_mode_title"
        current={tr(`diagnostics.camera_mode_current_${m.mode}`)}
        about="diagnostics.camera_mode_subtitle"
        options={MODES}
        saved={m.mode}
        unchanged="diagnostics.camera_mode_save"
        hint="diagnostics.camera_mode_hint"
        change={cameraMode => ({ cameraMode })}
      />
      {m.mode === 'dilink5' && (
        <Choice
          title="diagnostics.camera_dilink5_mapping_title"
          current={currentOrder('camera_dilink5_mapping', m.dilink5Order)}
          about="diagnostics.camera_dilink5_mapping_subtitle"
          options={DILINK5_ORDERS}
          saved={m.dilink5Order}
          unchanged="diagnostics.camera_dilink5_mapping_unchanged"
          hint="diagnostics.camera_dilink5_mapping_hint"
          change={dilink5CameraMapping => ({ dilink5CameraMapping })}
        />
      )}
      {m.mode === 'camera2' && (
        <Choice
          title="diagnostics.camera2_order_title"
          current={currentOrder('camera2_order', m.camera2Order)}
          about="diagnostics.camera2_order_subtitle"
          options={CAMERA2_ORDERS}
          saved={m.camera2Order}
          unchanged="diagnostics.camera_dilink5_mapping_unchanged"
          hint="diagnostics.camera2_order_hint"
          change={camera2SliceOrder => ({ camera2SliceOrder })}
        />
      )}
    </>
  );
}

export function DiLink4Card({ m }: { m: Mapping }) {
  const { busy, run } = useSaveAndRestart();
  const [passiveApa, setPassiveApa] = useState(m.passiveApa);
  const [redMask, setRedMask] = useState(m.redMask);
  return (
    <Panel
      title="diagnostics.camera_dilink4_tweaks_title"
      about="diagnostics.camera_dilink4_tweaks_subtitle"
    >
      <SwitchNote
        label="diagnostics.camera_dilink4_passive_apa_label"
        about="diagnostics.camera_dilink4_passive_apa_subtitle"
        value={passiveApa}
        onChange={setPassiveApa}
        disabled={!m.legacy}
      />
      <SwitchNote
        label="diagnostics.camera_dilink4_red_mask_label"
        about="diagnostics.camera_dilink4_red_mask_subtitle"
        value={redMask}
        onChange={setRedMask}
        disabled={!m.legacy}
      />
      <EndAction
        label="diagnostics.camera_dilink4_save"
        disabled={busy || !m.legacy}
        onPress={() =>
          run(() =>
            saveChange({
              dilink4PassiveApaMode: passiveApa,
              dilink4RedMask: redMask,
            }),
          )
        }
      />
      <Note text={tr('diagnostics.camera_dilink4_hint')} />
    </Panel>
  );
}

/** A switch that is saved as soon as it is flipped, and flips back when it wasn't. */
function RestartingSwitch({
  name,
  initial,
  save,
  children,
}: {
  /** Its strings start with this. */
  name: string;
  initial: boolean;
  save: (on: boolean) => Promise<boolean>;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const { busy, run } = useSaveAndRestart();
  const [on, setOn] = useState(initial);
  const flip = async (to: boolean) => {
    setOn(to);
    if (await run(() => save(to).catch(() => false))) return;
    setOn(!to);
    saveFailed();
  };
  return (
    <Panel title={`${name}_title`}>
      <View style={styles.switch}>
        <M3SwitchRow
          label={tr(`${name}_label`)}
          value={on}
          onChange={flip}
          disabled={busy}
        />
      </View>
      <Text style={[m3.bodyMedium, { color: t.onSurface }]}>
        {tr(`${name}_hint`)}
      </Text>
      <Note text={tr(`${name}_subtitle`)} gap={4} />
      {children}
    </Panel>
  );
}

export function RecordingCards({ m }: { m: Mapping }) {
  const t = useTheme();
  return (
    <>
      <RestartingSwitch
        name="camera_recording_engine"
        initial={m.app.recordOnCpu}
        save={cameraMappingNative.saveRecordOnCpu}
      >
        <Text style={[m3.bodySmall, { marginTop: 6, color: t.primary }]}>
          {m.engine}
        </Text>
      </RestartingSwitch>
      <RestartingSwitch
        name="camera_fast_ai_copy"
        initial={m.app.fastAiCopy}
        save={cameraMappingNative.saveFastAiCopy}
      />
    </>
  );
}

const styles = StyleSheet.create({
  switch: { marginTop: 8, marginBottom: 4 },
});
