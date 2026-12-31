// Car: Settings → Status overlay (SettingsOverlayFragment): which floating indicators show, their opacity and
// size, and the Remote communication card (RemoteCommunicationSettingsBinder). A failed save puts the control
// back, as the classic pane does.
import React, { useEffect, useRef } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRead } from '@hooks/useRead';
import { useStateFor } from '@hooks/useStateFor';
import { readAgain, showNow } from '@api/queries';
import { tr } from '@i18n/useT';
import {
  overlayNative,
  type OverlayFlag,
  type OverlayInt,
  type OverlayState,
} from '@platform/overlayNative';
import { useTheme } from '@theme/colors';
import { m3 } from '@theme/m3type';
import type { IconName } from '@components/icons/Icon';
import Card from '@components/cards/Card';
import M3Slider from '@components/forms/M3Slider';
import CardSwitchRow from '@components/rows/CardSwitchRow';
import { paneStyles } from '@components/layout/paneStyles';
import { clamp } from '@lib/values';
import RemoteCard from './RemoteCard';

const FLAGS: {
  key: OverlayFlag;
  field: 'camera' | 'replay' | 'trip' | 'wireless';
  icon: IconName;
  name: string;
}[] = [
  { key: 'cameraVisible', field: 'camera', icon: 'recording', name: 'camera' },
  {
    key: 'replayVisible',
    field: 'replay',
    icon: 'overlay_replay_active',
    name: 'replay',
  },
  {
    key: 'tripVisible',
    field: 'trip',
    icon: 'overlay_trip_active',
    name: 'trip',
  },
  {
    key: 'wirelessVisible',
    field: 'wireless',
    icon: 'overlay_trip_active',
    name: 'wireless',
  },
];

/**
 * One appearance slider. Opacity sliders show transparency (100 minus the stored opacity); the indicator
 * previews while dragging and the value is saved on release.
 */
function AppearanceSlider({
  k,
  title,
  stored,
  min,
  max,
  step,
  toSlider,
  fromSlider,
  label,
  onSaved,
}: {
  k: OverlayInt;
  title: string;
  stored: number;
  min: number;
  max: number;
  step: number;
  toSlider: (stored: number) => number;
  fromSlider: (v: number) => number;
  label: (v: number) => string;
  onSaved: (stored: number) => void;
}) {
  const t = useTheme();
  const [v, setV] = useStateFor(stored, () => toSlider(stored));
  const generation = useRef(0);
  return (
    <View>
      <View style={styles.sliderHead}>
        <Text style={[m3.titleMedium, styles.flex, { color: t.onSurface }]}>
          {title}
        </Text>
        <Text style={[m3.labelLarge, styles.value, { color: t.primary }]}>
          {label(v)}
        </Text>
      </View>
      <M3Slider
        value={v}
        min={min}
        max={max}
        step={step}
        label={title}
        onChange={next => {
          setV(next);
          overlayNative.preview(k, fromSlider(next));
        }}
        onRelease={next => {
          const value = fromSlider(next);
          if (value === stored) {
            overlayNative.clearPreview(k);
            return;
          }
          const g = ++generation.current;
          overlayNative
            .setInt(k, value)
            .catch(() => false)
            .then(ok => {
              if (g !== generation.current) return;
              if (ok) onSaved(value);
              else setV(toSlider(stored));
              overlayNative.clearPreview(k);
            });
        }}
      />
    </View>
  );
}

const transparency = (stored: number) => Math.floor((100 - stored) / 5) * 5;
const opacityFrom = (v: number) => clamp(100 - v, 20, 100);
const sizeTo = (dp: number) => 12 + Math.floor((dp - 12) / 2) * 2;
const same = (v: number) => v;

const STATE = ['overlay'];

export default function OverlayPane() {
  const t = useTheme();
  // RoadSense can change on its own page.
  const { data: s } = useRead<OverlayState>(STATE, overlayNative.state, {
    every: false,
  });
  const setS = (next: (now: OverlayState) => OverlayState) =>
    showNow(STATE, next);
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st !== 'active') overlayNative.clearPreview('all');
    });
    return () => {
      sub.remove();
      overlayNative.clearPreview('all');
    };
  }, []);

  const flip = (f: (typeof FLAGS)[number]) => {
    if (!s) return;
    const next = !s[f.field];
    setS(now => ({ ...now, [f.field]: next }));
    overlayNative
      .setFlag(f.key, next)
      .catch(() => false)
      .then(ok => {
        if (!ok) setS(now => ({ ...now, [f.field]: !next }));
      });
  };
  const flipRoadSense = () => {
    if (!s?.roadSenseMaster) return;
    const next = !s.roadSense;
    setS(now => ({ ...now, roadSense: next }));
    overlayNative
      .setRoadSense(next)
      .catch(() => false)
      .then(ok => {
        if (!ok) readAgain(STATE);
      });
  };
  const saved =
    (field: 'chipOpacity' | 'iconOpacity' | 'iconSizeDp') => (v: number) =>
      setS(prev => (prev ? { ...prev, [field]: v } : prev));

  return (
    <ScrollView contentContainerStyle={paneStyles.page}>
      <Text style={[paneStyles.headline, { color: t.onSurface }]}>
        {tr('settings.section_overlay')}
      </Text>
      <Text style={[m3.bodyMedium, styles.mt4, { color: t.onSurfaceVariant }]}>
        {tr('settings.overlay_subtitle')}
      </Text>

      <Card style={styles.cardTop}>
        <View style={styles.listPad}>
          {FLAGS.map(f => (
            <React.Fragment key={f.key}>
              <CardSwitchRow
                icon={f.icon}
                title={tr(`settings.overlay_${f.name}_title`)}
                desc={tr(`settings.overlay_${f.name}_subtitle`)}
                value={!!s?.[f.field]}
                disabled={!s}
                onChange={() => flip(f)}
              />
              <View
                style={[styles.divider, { backgroundColor: t.outlineVariant }]}
              />
            </React.Fragment>
          ))}
          <CardSwitchRow
            icon="roadsense"
            title={tr('settings.overlay_roadsense_title')}
            desc={tr('settings.overlay_roadsense_subtitle')}
            value={!!s?.roadSense}
            disabled={!s?.roadSenseMaster}
            onChange={flipRoadSense}
          />
        </View>
      </Card>

      {s && (
        <Card style={styles.card}>
          <View style={styles.pad}>
            <AppearanceSlider
              k="chipOpacity"
              title={tr('settings.overlay_chip_opacity')}
              stored={s.chipOpacity}
              min={0}
              max={80}
              step={5}
              toSlider={transparency}
              fromSlider={opacityFrom}
              label={v => tr('settings.overlay_chip_opacity_value', { n: v })}
              onSaved={saved('chipOpacity')}
            />
            <AppearanceSlider
              k="iconOpacity"
              title={tr('settings.overlay_icon_opacity')}
              stored={s.iconOpacity}
              min={0}
              max={80}
              step={5}
              toSlider={transparency}
              fromSlider={opacityFrom}
              label={v => tr('settings.overlay_icon_opacity_value', { n: v })}
              onSaved={saved('iconOpacity')}
            />
            <AppearanceSlider
              k="iconSizeDp"
              title={tr('settings.overlay_icon_size')}
              stored={s.iconSizeDp}
              min={12}
              max={32}
              step={2}
              toSlider={sizeTo}
              fromSlider={same}
              label={v => tr('settings.overlay_icon_size_value', { n: v })}
              onSaved={saved('iconSizeDp')}
            />
          </View>
        </Card>
      )}

      <RemoteCard />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cardTop: { marginTop: 20 },
  card: { marginTop: 16 },
  listPad: { paddingVertical: 4 },
  pad: { padding: 20 },
  divider: { height: 1, marginHorizontal: 20, opacity: 0.5 },
  sliderHead: { flexDirection: 'row', alignItems: 'center' },
  value: { minWidth: 44, textAlign: 'right' },
  mt4: { marginTop: 4 },
});
