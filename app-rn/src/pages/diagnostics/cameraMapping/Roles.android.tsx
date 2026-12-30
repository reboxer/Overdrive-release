// Car: gives each role (windshield, cabin, the four 360 views) the camera or part of the 360 picture that shows it,
// picked by looking at it.
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { tr } from '@i18n/useT';
import { useSpot } from '@hooks/spots';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import CarMenu from '@components/buttons/CarMenu';
import { useDialogControl } from '@components/dialog/DialogHost';
import { GAP, RADIUS } from '../layout';
import { previewPath, type Mapping } from './model';
import { Action, Note, Panel } from './parts';
import { restartCamera, saveChange } from './save';
import { useLivePicture } from './usePictures';
import Overline from '@components/feedback/Overline';

const EXPLAINED = ['windshield', 'cabin'];

interface Frame {
  uri: string;
  /** Width by height; 0 until it is drawn. */
  ratio: number;
}

/** The next picture is drawn under the last one before it takes its place, so it doesn't blink. */
function Preview({ path }: { path: string | null }) {
  const t = useTheme();
  const live = useLivePicture(path);
  const [shown, setShown] = useState<Frame | null>(null);
  const frames = !live
    ? []
    : shown && shown.uri !== live
    ? [{ uri: live, ratio: 0 }, shown]
    : [shown ?? { uri: live, ratio: 0 }];
  return (
    <View
      style={[
        styles.preview,
        { backgroundColor: t.surfaceContainer, borderColor: t.outlineVariant },
      ]}
    >
      {live ? (
        <View style={[styles.frame, { aspectRatio: shown?.ratio || 4 / 3 }]}>
          {frames.map(f => (
            <Image
              key={f.uri.length + f.uri.slice(-40)}
              source={{ uri: f.uri }}
              fadeDuration={0}
              resizeMode="contain"
              accessibilityLabel={tr('diagnostics.cd_camera')}
              onLoad={e => {
                const { width, height } = e.nativeEvent.source;
                setShown({ uri: f.uri, ratio: width / height });
              }}
              style={StyleSheet.absoluteFill}
            />
          ))}
        </View>
      ) : (
        <Text
          style={[
            m3.bodyMedium,
            styles.placeholder,
            { color: t.onSurfaceVariant },
          ]}
        >
          {tr('diagnostics.camera_preview_unavailable')}
        </Text>
      )}
    </View>
  );
}

function RoleSelect({
  m,
  at,
  disabled,
  onPick,
}: {
  m: Mapping;
  at: number;
  disabled: boolean;
  onPick: (index: number) => void;
}) {
  const t = useTheme();
  return (
    <CarMenu
      items={m.roles.map(r => ({ id: r.key, label: r.label }))}
      selected={m.roles[at]?.key}
      onPick={key => onPick(m.roles.findIndex(r => r.key === key))}
      trigger={(open, isOpen) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled, expanded: isOpen }}
          disabled={disabled}
          onPress={open}
          android_ripple={t.ripple}
          style={[styles.select, disabled && styles.off]}
        >
          <Text style={[m3.bodyLarge, styles.flex, { color: t.onSurface }]}>
            {m.roles[at]?.label}
          </Text>
          <View
            style={[styles.caret, { borderTopColor: t.onSurfaceVariant }]}
          />
        </Pressable>
      )}
    />
  );
}

export default function Roles({ m }: { m: Mapping }) {
  const t = useTheme();
  const { close } = useDialogControl();
  const browse = useSpot('cameraMapping.browse');
  const mapped = (index: number) =>
    Math.max(
      0,
      m.candidates.findIndex(c => c.id === m.roles[index]?.candidateId),
    );
  const [roleAt, setRoleAt] = useState(0);
  const [at, setAt] = useState(() => mapped(0));
  const [busy, setBusy] = useState(false);
  const role = m.roles[roleAt];
  const candidate = m.candidates[at];
  const count = m.candidates.length;
  const current = m.candidates.find(c => c.id === role?.candidateId);
  const off = busy || !m.legacy || !role;

  const pickRole = (index: number) => {
    setRoleAt(index);
    setAt(mapped(index));
  };
  const step = (by: number) => count && setAt((at + by + count) % count);
  const save = async (clear: boolean) => {
    const { kind, cameraId, slice, view } = candidate ?? { kind: '' };
    setBusy(true);
    const ok = await saveChange(
      {
        cameraRoleMapping: clear
          ? { role: role.key, clear: true }
          : { role: role.key, source: { kind, cameraId, slice, view } },
      },
      clear ? 'diagnostics.camera_mapping_cleared' : undefined,
    );
    setBusy(false);
    if (!ok) return;
    restartCamera();
    close(null);
  };

  return (
    <>
      <View style={styles.heading}>
        <Overline text={tr('diagnostics.camera_section_slice_calibration')} />
      </View>
      <Panel title="diagnostics.camera_role_label" spot="cameraMapping.role">
        <RoleSelect m={m} at={roleAt} disabled={off} onPick={pickRole} />
        <Note
          text={
            current
              ? tr('diagnostics.camera_mapping_current_format', {
                  camera: current.label,
                })
              : tr('diagnostics.camera_mapping_current_none')
          }
        />
        <Note
          text={tr(
            `diagnostics.camera_role_explainer_${
              role && EXPLAINED.includes(role.key) ? role.key : 'slice'
            }`,
          )}
        />
      </Panel>
      <View ref={browse} collapsable={false} style={styles.browse}>
        <View style={styles.steps}>
          <Action
            text
            label="diagnostics.camera_candidate_previous"
            onPress={() => step(-1)}
          />
          <Text style={[m3.bodyMedium, styles.name, { color: t.onSurface }]}>
            {candidate?.label ?? tr('diagnostics.camera_preview_unavailable')}
          </Text>
          <Action
            text
            label="diagnostics.camera_candidate_next"
            onPress={() => step(1)}
          />
        </View>
        <Preview path={previewPath(candidate)} />
      </View>
      <View style={styles.actions}>
        <Action
          text
          label="diagnostics.camera_mapping_clear"
          disabled={off}
          onPress={() => save(true)}
        />
        <Action
          label="diagnostics.camera_mapping_save"
          disabled={off || !candidate}
          onPress={() => save(false)}
        />
      </View>
      <Note text={tr('diagnostics.camera_mapping_hint')} gap={GAP} />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  off: { opacity: 0.38 },
  heading: { marginTop: 16 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginTop: 6,
    paddingHorizontal: 8,
  },
  /** The drop-down's triangle. */
  caret: {
    marginEnd: 10,
    borderTopWidth: 5,
    borderStartWidth: 5,
    borderEndWidth: 5,
    borderStartColor: 'transparent',
    borderEndColor: 'transparent',
  },
  browse: { marginTop: GAP },
  steps: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, textAlign: 'center' },
  preview: {
    marginTop: GAP,
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  frame: { width: '100%', maxHeight: 600 },
  placeholder: {
    minHeight: 280,
    padding: 16,
    textAlign: 'center',
    textAlignVertical: 'center',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: GAP,
  },
});
