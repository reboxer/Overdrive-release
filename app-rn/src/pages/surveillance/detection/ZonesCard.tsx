// Shared: the part of each camera's picture that counts.
import Unsaved from '@components/feedback/Unsaved';
import React, { useRef, useState } from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useShallow } from 'zustand/react/shallow';
import { useLatest } from '@hooks/useLatest';
import { sizes } from '@theme/sizes';
import AuthImage from '@components/media/AuthImage';
import BtnGroup from '@components/buttons/BtnGroup';
import WButton from '@components/buttons/WButton';
import WCard from '@components/cards/WCard';
import { usePageColors } from '@theme/colors';
import { tr } from '@i18n/useT';
import {
  camNames,
  GRID_COLS,
  GRID_ROWS,
  roi,
  roiDirty,
  useRoi,
} from '../survDetection';
import { PLACED } from '@theme/sides';
import { SwitchRow } from '@components/rows/controlRows';
import { Grid3x3Icon } from '@components/icons/lucide';

/** Rows are 32 px of a 240 px frame, so the eighth is half height. */
const ROW_FRACTIONS = Array.from(
  { length: GRID_ROWS },
  (_, r) => Math.min(32, 240 - r * 32) / 240,
);

const ROW_TOPS = ROW_FRACTIONS.map((_, r) =>
  ROW_FRACTIONS.slice(0, r).reduce((a, b) => a + b, 0),
);

function ZoneGrid() {
  const { q, blocks, snapRev } = useRoi(
    useShallow(s => ({ q: s.q, blocks: s.blocks[s.q], snapRev: s.snapRev })),
  );
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [noPreview, setNoPreview] = useState<string | null>(null);
  const sizeRef = useLatest(size);
  const paintValue = useRef(1);

  const blockAt = (x: number, y: number) => {
    const { w, h } = sizeRef.current;
    if (!w || !h) return -1;
    const nx = x / w;
    const ny = y / h;
    if (nx < 0 || nx >= 1 || ny < 0 || ny >= 1) return -1;
    const bx = Math.floor(nx * GRID_COLS);
    const by = Math.floor((ny * 240) / 32);
    if (bx >= GRID_COLS || by >= GRID_ROWS) return -1;
    return by * GRID_COLS + bx;
  };

  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        if (!roi.canPaint()) return;
        const idx = blockAt(e.nativeEvent.locationX, e.nativeEvent.locationY);
        if (idx < 0) return;
        const s = useRoi.getState();
        paintValue.current = s.blocks[s.q][idx] ? 0 : 1;
        roi.paint(idx, paintValue.current);
      },
      onPanResponderMove: e => {
        const idx = blockAt(e.nativeEvent.locationX, e.nativeEvent.locationY);
        if (idx >= 0) roi.paint(idx, paintValue.current);
      },
    }),
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.min(e.nativeEvent.layout.width, 640);
    setSize({ w, h: (w * 3) / 4 });
  };
  const key = `${q}:${snapRev}`;

  return (
    <View onLayout={onLayout} style={styles.gridWrap}>
      {size.w > 0 && (
        <View
          style={[
            styles.grid,
            PLACED,
            { width: size.w, height: size.h, backgroundColor: '#0d1117' },
          ]}
          {...responder.panHandlers}
        >
          {noPreview === key ? (
            <View
              style={[StyleSheet.absoluteFill, styles.center]}
              pointerEvents="none"
            >
              <Text style={{ color: '#3a5a7a', fontSize: sizes.fs.label }}>
                {`${camNames()[q]} — ${tr('roi.no_preview')}`}
              </Text>
            </View>
          ) : (
            <AuthImage
              key={key}
              path={`/api/surveillance/snapshot/${q}?t=${snapRev}`}
              style={StyleSheet.absoluteFill}
              onError={() => setNoPreview(key)}
            />
          )}
          {blocks.map((on, i) => {
            const col = i % GRID_COLS;
            const row = Math.floor(i / GRID_COLS);
            return (
              <View
                key={i}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: (col / GRID_COLS) * size.w,
                  top: ROW_TOPS[row] * size.h,
                  width: size.w / GRID_COLS,
                  height: ROW_FRACTIONS[row] * size.h,
                  backgroundColor: on
                    ? 'rgba(59,130,246,0.08)'
                    : 'rgba(0,0,0,0.5)',
                  borderWidth: 0.5,
                  borderColor: on
                    ? 'rgba(59,130,246,0.25)'
                    : 'rgba(255,255,255,0.08)',
                }}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

export function ZonesCard() {
  const t = usePageColors();
  const s = useRoi();
  const on = s.enabled[s.q];
  const dirty = roiDirty(s);
  const active = s.blocks[s.q].filter(Boolean).length;
  const status = on
    ? tr('roi.blocks_active', {
        cam: camNames()[s.q],
        active,
        total: GRID_COLS * GRID_ROWS,
      })
    : tr('roi.full_frame_off', { cam: camNames()[s.q] });
  return (
    <WCard
      icon={Grid3x3Icon}
      title={tr('surveillance.detection_zones_title')}
      headerEnd={dirty ? <Unsaved /> : undefined}
    >
      <Text
        style={[
          styles.hint,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {tr('surveillance.detection_zones_hint')}
      </Text>
      <BtnGroup
        options={[
          { value: 0, label: tr('surveillance.camera_front') },
          { value: 1, label: tr('surveillance.camera_right') },
          { value: 2, label: tr('surveillance.camera_rear') },
          { value: 3, label: tr('surveillance.camera_left') },
        ]}
        value={s.q}
        onChange={v => roi.select(v)}
      />
      <SwitchRow
        mark="roiZones"
        last={!on}
        name={tr('surveillance.roi_enable')}
        desc={tr('surveillance.roi_enable_desc')}
        value={on}
        disabled={s.saving}
        onChange={v => roi.toggle(v)}
      />
      {on && (
        <>
          <ZoneGrid />
          <View style={styles.btnRow}>
            <WButton
              label={tr('surveillance.roi_save')}
              disabled={s.saving}
              onPress={() => roi.save()}
            />
            <WButton
              secondary
              label={tr('surveillance.roi_all')}
              onPress={() => roi.all()}
            />
            <WButton
              secondary
              label={tr('surveillance.roi_none')}
              onPress={() => roi.none()}
            />
          </View>
        </>
      )}
      <Text
        style={[
          styles.hint,
          { color: t.onSurfaceVariant, fontSize: sizes.fs.label },
        ]}
      >
        {status}
      </Text>
    </WCard>
  );
}

const styles = StyleSheet.create({
  hint: { lineHeight: 20, marginVertical: 8 },
  gridWrap: { marginTop: 8, alignItems: 'center' },
  grid: { borderRadius: 8, overflow: 'hidden' },
  center: { alignItems: 'center', justifyContent: 'center' },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
