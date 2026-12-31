// Shared: the Bindings tab: whether keys arrive, the general settings, and the list of bindings.
import { num } from '@i18n/number';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useRead } from '@hooks/useRead';
import {
  CLUSTER_SIZES,
  getClusterSize,
  saveClusterSize,
  type KeyBinding,
} from '@api/endpoints/keymap';
import { change } from '@api/queries';
import { tr } from '@i18n/useT';
import { openAccessibilitySettings } from '@platform/hardwareKeys';
import { showToast } from '@platform/toast';
import { sizes } from '@theme/sizes';
import InfoNote from '@components/feedback/InfoNote';
import Toggle from '@components/forms/Toggle';
import { usePageColors } from '@theme/colors';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { describe, km, pressText } from './actionText';
import {
  editBinding,
  keysArrive,
  openTab,
  removeBinding,
  saveConfig,
  takeKeys,
  toggleBinding,
  useKeymap,
} from './keymapStore';
import { RoundButton, Tile } from './parts';
import { usePageWidth } from '@components/layout/pageSize';
import { SelectRow, SliderRow, SwitchRow } from '@components/rows/controlRows';
import EmptyState from '@components/feedback/EmptyState';
import { KeyboardIcon, PenLineIcon, TrashIcon } from '@components/icons/lucide';

/** Bindings do nothing until the accessibility service runs. */
function ServiceNote() {
  const { waiting, starting } = useKeymap(
    useShallow(s => ({
      waiting: s.config.enabled && !keysArrive(s),
      starting: s.a11yEnabled,
    })),
  );
  if (!waiting) return null;
  return (
    <WCard>
      <InfoNote
        warning={!starting}
        text={km(starting ? 'a11y_pending' : 'a11y_needed')}
      />
      {!starting && (
        <View style={styles.open}>
          <WButton
            full
            label={km('open_a11y')}
            onPress={() => {
              openAccessibilitySettings();
              showToast(km('a11y_hint'), 'info');
            }}
          />
        </View>
      )}
    </WCard>
  );
}

const SIZE_TEXT: Record<number, string> = {
  31: 'bs_layout_1025',
  30: 'bs_layout_123',
  29: 'bs_layout_88',
};

const SIZE = ['clusterSize'];
function ClusterSize() {
  const { data: size } = useRead(SIZE, getClusterSize);
  const save = async (v: number) => {
    if (size === null)
      return showToast(tr('road_sense.cluster_size_not_loaded'), 'error');
    const ok = await change<number>(
      SIZE,
      () => v,
      () => saveClusterSize(v).then(() => true),
    );
    showToast(
      tr(ok ? 'road_sense.saved' : 'road_sense.save_failed'),
      ok ? 'success' : 'error',
    );
  };
  return (
    <SelectRow
      last
      name={tr('road_sense.map_cluster_layout')}
      desc={tr('road_sense.map_cluster_layout_desc')}
      value={size ?? 31}
      onChange={save}
      options={CLUSTER_SIZES.map(value => ({
        value,
        label: tr(`road_sense.${SIZE_TEXT[value]}`),
      }))}
    />
  );
}

function BindingTile({ b }: { b: KeyBinding }) {
  const t = usePageColors();
  const width = usePageWidth();
  const { lists, saving } = useKeymap(
    useShallow(s => ({
      lists: s.lists,
      saving: s.saving,
    })),
  );
  const off = b.enabled === false;
  const text = describe(b.action, lists) || b.label || '';
  const what = (
    <>
      <View
        style={[
          styles.key,
          { backgroundColor: off ? t.wellStrong : t.primarySoft },
        ]}
      >
        <Text
          style={[
            styles.code,
            {
              color: off ? t.onSurfaceVariant : t.primary,
              fontSize: sizes.fs.body,
            },
          ]}
        >
          {b.keycode}
        </Text>
      </View>
      <View style={styles.flex}>
        <Text
          style={[
            styles.action,
            {
              color: off ? t.onSurfaceVariant : t.onSurface,
              fontSize: sizes.fs.body,
            },
          ]}
        >
          {text}
        </Text>
        <Text style={{ color: t.onSurfaceVariant, fontSize: sizes.fs.caption }}>
          {[
            pressText(b.pressType),
            b.pressType === 'double' &&
              b.blockNativeSingle &&
              km('block_native_single_tag'),
            off && km('disabled_tag'),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
    </>
  );
  const controls = (
    <>
      <Toggle
        label={text}
        value={!off}
        disabled={saving}
        onChange={on => toggleBinding(b, on)}
      />
      <RoundButton
        icon={PenLineIcon}
        label={km('edit')}
        disabled={saving}
        onPress={() => editBinding(b)}
      />
      <RoundButton
        danger
        icon={TrashIcon}
        label={km('delete')}
        disabled={saving}
        onPress={() => removeBinding(b)}
      />
    </>
  );
  // Narrow: the controls go on a second line.
  return (
    <Tile off={off}>
      {width >= 768 ? (
        <>
          {what}
          {controls}
        </>
      ) : (
        <View style={styles.stack}>
          <View style={styles.line}>{what}</View>
          <View style={[styles.line, styles.end]}>{controls}</View>
        </View>
      )}
    </Tile>
  );
}

const Empty = () => (
  <EmptyState
    icon={KeyboardIcon}
    title={km('empty_p')}
    text={km('empty_hint')}
    style={styles.empty}
  >
    <WButton label={km('add_binding')} onPress={() => openTab('add')} />
  </EmptyState>
);

export default function BindingsTab() {
  const { config, saving, restart, exclusive } = useKeymap(
    useShallow(s => ({
      config: s.config,
      saving: s.saving,
      restart: s.restartRequired,
      exclusive: s.exclusive,
    })),
  );
  const taken = !exclusive.supported
    ? 'exclusive_unsupported'
    : config.exclusiveCapture &&
      (exclusive.active
        ? 'exclusive_capture_active'
        : 'exclusive_capture_waiting');
  const [wait, setWait] = useState<number | null>(null);
  return (
    <>
      <ServiceNote />
      {restart && (
        <WCard>
          <InfoNote warning text={km('clip_restart_required')} />
        </WCard>
      )}
      <WCard>
        <SwitchRow
          name={km('allow_advanced')}
          desc={km('allow_advanced_desc')}
          value={config.allowAdvanced}
          disabled={saving}
          onChange={allowAdvanced => saveConfig({ allowAdvanced })}
        />
        <SwitchRow
          name={
            taken
              ? `${km('exclusive_capture')} (${km(taken)})`
              : km('exclusive_capture')
          }
          desc={km('exclusive_capture_desc')}
          value={config.exclusiveCapture}
          disabled={saving || !exclusive.supported}
          onChange={takeKeys}
        />
        <SliderRow
          name={km('double_tap_window')}
          desc={km('double_tap_window_desc')}
          label={km('clip_seconds', {
            n: num((wait ?? config.doubleTapWindowMs) / 1000, 2, 3),
          })}
          valueAfter
          min={250}
          max={1500}
          step={50}
          value={wait ?? config.doubleTapWindowMs}
          disabled={saving}
          onChange={setWait}
          onRelease={async v => {
            await saveConfig({ doubleTapWindowMs: v });
            setWait(null);
          }}
        />
        <ClusterSize />
      </WCard>
      <WCard icon={KeyboardIcon} title={km('list_title')}>
        {config.bindings.length ? (
          <View style={styles.list}>
            {config.bindings.map(b => (
              <BindingTile key={`${b.keycode}/${b.pressType}`} b={b} />
            ))}
          </View>
        ) : (
          <Empty />
        )}
      </WCard>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  open: { marginTop: 12 },
  list: { gap: 8 },
  stack: { flex: 1, gap: 8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  end: { justifyContent: 'flex-end' },
  key: {
    minWidth: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  code: { fontFamily: 'monospace', fontWeight: '700' },
  action: { fontWeight: '600' },
  empty: { paddingVertical: 32 },
});
